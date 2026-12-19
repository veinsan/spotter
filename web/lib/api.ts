// Mirrors the result schema in docs/ARCHITECTURE.md and spotter/pipeline.py build_result.
export type Box = [number, number, number, number];
export type SecondResult = {
  t: number;
  box: Box;
  p: number;
  flag: boolean;
  calm: boolean;
  behavior: string | null;
  source: "teacher" | "yowo";
};
export type Track = { id: number; seconds: SecondResult[]; max_p: number; flagged_seconds: number; calm_flagged_seconds: number };
export type Result = {
  backend: "option1" | "yowo" | "hybrid";
  threshold: number;
  hysteresis: { on_s: number; off_s: number };
  video: { width: number; height: number; fps: number; seconds: number };
  tracks: Track[];
  timing: { compute_s: number; compute_ms_per_video_second: number };
};
export type Job = {
  status: "queued" | "running" | "done" | "failed";
  backend: string;
  progress: { done: number; total: number };
  result: Result | null;
  error: string | null;
};
export type Health = {
  status: string;
  available: Record<string, boolean>;
  loaded: string[];
  queued: number;
  limits: { max_mb: number; min_seconds: number; max_seconds: number };
};

const BUILD_SERVER = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const SERVER_KEY = "spotter-server";

/** The build's API, or a Cloudflare quick tunnel: the team's GPU PC gets a new tunnel address every time it starts. */
export function allowedServer(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && u.hostname.endsWith(".trycloudflare.com")) return true;
    return BUILD_SERVER !== "" && u.origin === new URL(BUILD_SERVER).origin;
  } catch {
    return false;
  }
}

/** Server for uploads: the `?server=` link printed by scripts/serve-gpu.ps1 (kept for later visits), else the build's API. */
export function analysisServer(): string | null {
  const link = new URLSearchParams(window.location.search).get("server");
  if (link && allowedServer(link)) localStorage.setItem(SERVER_KEY, new URL(link).origin);
  const kept = localStorage.getItem(SERVER_KEY);
  if (kept && allowedServer(kept)) return kept;
  return BUILD_SERVER || null;
}

/** What failed and what to do next, by API status code (api/main.py). */
const ERRORS: Record<number, string> = {
  401: "Kode akses salah. Minta kode yang benar ke Tim KOICA.",
  404: "Hasil analisis tidak ditemukan atau sudah dihapus setelah 1 jam. Upload ulang videonya.",
  413: "Video lebih besar dari batas server. Potong atau kompres videonya dulu.",
  415: "Berkas ini tidak bisa dibaca sebagai video. Pakai MP4, MOV, WebM, AVI, atau MKV.",
  422: "Durasi video di luar batas server. Potong videonya dulu.",
  429: "Server sedang sibuk atau kode salah terlalu sering. Coba lagi dalam 10 menit.",
  503: "Model ini belum terpasang di server. Pilih model lain.",
};

async function call<T>(server: string, path: string, init: RequestInit = {}, code?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (code) headers.set("X-Access-Code", code);
  let res: Response;
  try {
    res = await fetch(`${server}${path}`, { ...init, headers });
  } catch {
    throw new Error("Server analisis tidak bisa dihubungi. Periksa koneksi, lalu coba lagi.");
  }
  if (!res.ok) throw new Error(ERRORS[res.status] ?? `Server analisis menolak permintaan (kode ${res.status}). Coba lagi nanti.`);
  return res.json() as Promise<T>;
}

export const health = (server: string) => call<Health>(server, "/v1/health");

export function createJob(server: string, file: File, backend: string, code: string) {
  const form = new FormData();
  form.append("file", file);
  form.append("backend", backend);
  return call<{ job_id: string }>(server, "/v1/jobs", { method: "POST", body: form }, code);
}

export const getJob = (server: string, id: string, code: string) => call<Job>(server, `/v1/jobs/${id}`, {}, code);

/** The per-second entry of a track at second t, if the track was scored then. */
export function at(track: Track, t: number): SecondResult | undefined {
  return track.seconds.find((s) => s.t === t);
}

/** Cheat classes of the teacher, CHEAT_IDX in spotter/config.py. */
const CHEAT = new Set(["Looking_Under_the_Desk", "Reading_Hidden_Notes", "Repeated_Peeking", "Using_Smartwatch"]);

export type Check = { track: Track; entry: SecondResult; since: number; seconds: number; behavior: string | null };

/** People to check at second t: flagged by the calm display, longest-flagged first, so the order holds still while the video plays. */
export function checkList(result: Result, t: number): Check[] {
  const out: Check[] = [];
  for (const track of result.tracks) {
    const entry = at(track, t);
    if (!entry?.calm) continue;
    let since = t;
    while (at(track, since - 1)?.calm) since--;
    // the commonest cheat behavior of this flagged stretch: the top class of a single second can be a normal one
    const counts = new Map<string, number>();
    for (const s of track.seconds) {
      if (s.t >= since && s.t <= t && s.behavior && CHEAT.has(s.behavior)) counts.set(s.behavior, (counts.get(s.behavior) ?? 0) + 1);
    }
    const behavior = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    out.push({ track, entry, since, seconds: t - since + 1, behavior });
  }
  return out.sort((a, b) => a.since - b.since || a.track.id - b.track.id);
}

export const BEHAVIOR_ID: Record<string, string> = {
  Checking_Smartwatch: "Mengecek jam tangan",
  Looking_Around: "Melihat sekitar",
  Thinking: "Berpikir",
  Writing_Answers: "Menulis jawaban",
  Looking_Under_the_Desk: "Melihat ke bawah meja",
  Reading_Hidden_Notes: "Membaca contekan",
  Repeated_Peeking: "Mengintip berulang",
  Using_Smartwatch: "Memakai jam pintar",
  Neutral: "Netral",
};

export const fmt = (p: number) => p.toFixed(2);
