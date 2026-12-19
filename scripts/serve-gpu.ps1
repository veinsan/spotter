<#
SPOTTER analysis server for the team's GPU PC (RTX 5060 Ti).

Run from the repository root, in Windows PowerShell or PowerShell 7:
    powershell -ExecutionPolicy Bypass -File scripts\serve-gpu.ps1

It starts the jobs API on this PC (localhost only), opens it to the web app through a Cloudflare quick tunnel, and
prints the link to share with judges together with the access code. The first run creates .venv and installs
PyTorch for CUDA 12.8 and the API, several GB. Needs Python 3.11 or newer, an NVIDIA driver 570 or newer,
cloudflared, and models\teacher.safetensors. Stop with Ctrl+C; the link dies with the server.

Options:
    -Code <text>    access code (default: SPOTTER_ACCESS_CODE, else a new random code)
    -Python <path>  a Python that already has the packages, for example the env of the handoff runs (skips .venv)
    -Cpu            test run on a machine without an NVIDIA GPU, about 15 times slower
#>
param(
    [string]$Code = $env:SPOTTER_ACCESS_CODE,
    [string]$Python = "",
    [string]$Site = "https://spotter-koica.vercel.app",
    [int]$Port = 8000,
    [switch]$Cpu
)
$ErrorActionPreference = "Stop"
# Windows PowerShell 5.1 may default to TLS 1.0, which Cloudflare refuses
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
Set-Location (Split-Path -Parent $PSScriptRoot)

function Stop-Setup([string]$Message) {
    Write-Host ""
    Write-Host "Berhenti: $Message" -ForegroundColor Red
    exit 1
}

# 1. What this PC needs
if (-not $Cpu -and -not (Get-Command nvidia-smi -ErrorAction SilentlyContinue)) {
    Stop-Setup "nvidia-smi tidak ditemukan. Pasang driver NVIDIA 570 atau lebih baru, lalu jalankan lagi."
}
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Stop-Setup "cloudflared belum terpasang. Jalankan: winget install --id Cloudflare.cloudflared, buka PowerShell baru, lalu jalankan lagi."
}
if (-not (Test-Path "models\teacher.safetensors")) {
    Stop-Setup "models\teacher.safetensors belum ada. Salin bobot teacher KOICA fold 0 (hd0_s42_f0.safetensors) ke sana."
}

# 2. Python with PyTorch, transformers, ultralytics, and the API
if ($Python) {
    $py = $Python
} else {
    $py = ".venv\Scripts\python.exe"
    if (-not (Test-Path $py)) {
        if (-not (Get-Command python -ErrorAction SilentlyContinue)) { Stop-Setup "Python tidak ditemukan. Pasang Python 3.11 atau lebih baru dari python.org." }
        & python -c "import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)"
        if ($LASTEXITCODE -ne 0) { Stop-Setup "Butuh Python 3.11 atau lebih baru." }
        Write-Host "Menyiapkan .venv. Ini hanya sekali dan mengunduh beberapa GB."
        & python -m venv .venv
        if ($LASTEXITCODE -ne 0) { Stop-Setup "Gagal membuat .venv." }
        $index = if ($Cpu) { "https://download.pytorch.org/whl/cpu" } else { "https://download.pytorch.org/whl/cu128" }
        & $py -m pip install --upgrade pip
        & $py -m pip install torch torchvision --index-url $index
        if ($LASTEXITCODE -ne 0) { Remove-Item -Recurse -Force .venv; Stop-Setup "PyTorch gagal dipasang. Periksa koneksi, lalu jalankan lagi." }
        & $py -m pip install -e ".[models,api]"
        if ($LASTEXITCODE -ne 0) { Remove-Item -Recurse -Force .venv; Stop-Setup "Paket SPOTTER gagal dipasang. Baca pesan pip di atas." }
    }
}
if (-not $Cpu) {
    $gpu = & $py -c "import torch; print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else '')"
    if (-not $gpu) { Stop-Setup "PyTorch tidak melihat GPU. Pastikan driver NVIDIA 570 atau lebih baru dan PyTorch versi CUDA terpasang di $py." }
    Write-Host "GPU: $gpu"
}

# 3. Settings read by api/main.py
if (-not $Code) {
    $bytes = New-Object byte[] 8
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
    $Code = -join ($bytes | ForEach-Object { $alphabet[$_ % $alphabet.Length] })
}
$env:SPOTTER_ACCESS_CODE = $Code
$env:SPOTTER_CORS_ORIGINS = $Site
$env:SPOTTER_DEVICE = if ($Cpu) { "cpu" } else { "cuda" }
$env:SPOTTER_MAX_MB = "95"        # Cloudflare quick tunnels refuse request bodies over 100 MB
$env:SPOTTER_PRELOAD = "option1"  # the first upload does not wait for the model download
$env:SPOTTER_TEACHER_WEIGHTS = "models\teacher.safetensors"
if (Test-Path "models\yolo26m-pose.pt") { $env:SPOTTER_POSE_WEIGHTS = "models\yolo26m-pose.pt" }

# 4. The API on localhost, and the tunnel that gives it a public https address
$log = Join-Path $env:TEMP "spotter-tunnel.log"
Remove-Item $log -ErrorAction SilentlyContinue
$api = Start-Process -FilePath $py -ArgumentList "-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", "$Port", "--no-access-log" -NoNewWindow -PassThru
$tunnel = Start-Process -FilePath "cloudflared" -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:$Port" -NoNewWindow -PassThru -RedirectStandardError $log
$failed = $null
try {
    Write-Host "Membuka tunnel Cloudflare..."
    $url = $null
    for ($i = 0; $i -lt 90 -and -not $url; $i++) {
        Start-Sleep -Seconds 1
        if ($tunnel.HasExited) { throw "cloudflared berhenti. Baca $log" }
        $hit = Select-String -Path $log -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($hit) { $url = $hit.Matches[0].Value }
    }
    if (-not $url) { throw "Tunnel tidak memberi alamat dalam 90 detik. Baca $log" }

    Write-Host "Memuat model. Pada run pertama V-JEPA 2 diunduh dulu, sekitar 1.3 GB."
    $ready = $false
    for ($i = 0; $i -lt 600 -and -not $ready; $i++) {
        Start-Sleep -Seconds 2
        if ($api.HasExited) { throw "Server API berhenti. Baca pesan di atas." }
        try { $ready = (Invoke-RestMethod "http://127.0.0.1:$Port/v1/health" -TimeoutSec 5).loaded -contains "option1" } catch { }
    }
    if (-not $ready) { throw "Model belum termuat setelah 20 menit. Baca pesan preload_failed di atas." }

    Write-Host "Menunggu alamat publik aktif..."
    $public = $false
    for ($i = 0; $i -lt 60 -and -not $public; $i++) {
        try { Invoke-RestMethod "$url/v1/health" -TimeoutSec 10 | Out-Null; $public = $true } catch { Start-Sleep -Seconds 2 }
    }
    if (-not $public) { throw "Alamat $url belum bisa dibuka dari internet. Jalankan skrip ini lagi." }

    Write-Host ""
    Write-Host "Server analisis siap." -ForegroundColor Green
    Write-Host "Tautan untuk juri : $Site/monitoring?server=$url"
    Write-Host "Kode akses        : $Code"
    Write-Host "Biarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti."
    Wait-Process -Id $api.Id
} catch {
    $failed = $_.Exception.Message
} finally {
    if (-not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force -ErrorAction SilentlyContinue }
    if (-not $api.HasExited) { Stop-Process -Id $api.Id -Force -ErrorAction SilentlyContinue }
}
if ($failed) { Stop-Setup $failed }
