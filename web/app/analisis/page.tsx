"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import TrackTimeline from "@/components/TrackTimeline";
import VideoOverlay from "@/components/VideoOverlay";
import { at, BEHAVIOR_ID, createJob, fmt, getJob, health, type Job, type Result } from "@/lib/api";
import { download } from "@/lib/labels";

type Sample = { name: string; video: string; result: string };
const BACKENDS: { id: string; name: string }[] = [
  { id: "option1", name: "Opsi 1: pose + teacher per orang" },
  { id: "hybrid", name: "Hibrida: YOWO + teacher untuk orang besar" },
  { id: "yowo", name: "YOWOv3: satu tahap, biaya hampir tetap" },
];

export default function Analisis() {
  const [code, setCode] = useState("");
  const [available, setAvailable] = useState<Record<string, boolean> | null>(null);
  const [apiDown, setApiDown] = useState(false);
  const [backend, setBackend] = useState("option1");
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [calm, setCalm] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [second, setSecond] = useState(0);
  const [samples, setSamples] = useState<Sample[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCode(sessionStorage.getItem("spotter-code") ?? "");
    health().then((h) => setAvailable(h.available)).catch(() => setApiDown(true));
    fetch("/samples/index.json").then((r) => (r.ok ? r.json() : [])).then(setSamples).catch(() => setSamples([]));
  }, []);

  const pick = (f: File | null) => {
    if (videoUrl?.startsWith("blob:")) URL.revokeObjectURL(videoUrl);
    setFile(f);
    setVideoUrl(f ? URL.createObjectURL(f) : null);
    setResult(null);
    setJob(null);
    setSelected(null);
  };

  const start = async () => {
    if (!file) return;
    setError(null);
    sessionStorage.setItem("spotter-code", code);
    try {
      const { job_id } = await createJob(file, backend, code);
      const poll = async () => {
        try {
          const j = await getJob(job_id, code);
          setJob(j);
          if (j.status === "done" && j.result) setResult(j.result);
          else if (j.status === "failed") setError(j.error ?? "Analisis gagal.");
          else setTimeout(poll, 1000);
        } catch (e) {
          setError((e as Error).message);
        }
      };
      poll();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const openSaved = async (json: File | null) => {
    if (!json) return;
    try {
      setResult(JSON.parse(await json.text()) as Result);
      setError(null);
    } catch {
      setError("Berkas JSON tidak bisa dibaca.");
    }
  };

  const openSample = async (s: Sample) => {
    pick(null);
    setVideoUrl(s.video);
    try {
      setResult((await (await fetch(s.result)).json()) as Result);
    } catch {
      setError("Hasil contoh tidak bisa dimuat.");
    }
  };

  const mode = calm ? "calm" : "raw";
  const tracks = useMemo(() => [...(result?.tracks ?? [])].sort((a, b) => b.max_p - a.max_p), [result]);
  const flaggedPeople = tracks.filter((t) => (calm ? t.calm_flagged_seconds : t.flagged_seconds) > 0).length;
  const chosen = tracks.find((t) => t.id === selected) ?? null;
  const seek = (t: number) => {
    if (videoRef.current) videoRef.current.currentTime = t + 0.5;
  };
  const progress = job && job.progress.total ? Math.min(100, (100 * job.progress.done) / job.progress.total) : 0;

  return (
    <>
      <div className="stack">
        <h1>Analisis</h1>
        <p className="muted">Skor curang per orang setiap 1 detik. Sistem hanya menandai, keputusan akhir di tangan pengawas.</p>
      </div>

      <section className="card stack">
        <h2>Unggah video kelas</h2>
        {apiDown && <p className="error">API tidak bisa dihubungi. Buka hasil tersimpan atau contoh di bawah.</p>}
        <div className="row">
          <label className="field">
            Kode akses
            <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </label>
          <label className="field">
            Model
            <select value={backend} onChange={(e) => setBackend(e.target.value)}>
              {BACKENDS.map((b) => (
                <option key={b.id} value={b.id} disabled={available ? !available[b.id] : false}>
                  {b.name}{available && !available[b.id] ? " (bobot belum terpasang)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Video 1 sampai 60 detik
            <input type="file" accept="video/*" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <div className="row">
          <button className="btn" disabled={!file || !code || apiDown || (job !== null && !["done", "failed"].includes(job.status))} onClick={start}>
            Analisis
          </button>
          {job && job.status !== "done" && (
            <span className="muted">
              {job.status === "queued" ? "Menunggu antrean" : `Memproses detik ${job.progress.done} dari ${job.progress.total}`}
            </span>
          )}
        </div>
        {job && job.status === "running" && <div className="progress"><div style={{ width: `${progress}%` }} /></div>}
        {error && <p className="error">{error}</p>}
        <details>
          <summary className="muted clickable">Buka hasil tersimpan (video + JSON dari python -m ml run)</summary>
          <div className="row" style={{ marginTop: 8 }}>
            <label className="field">Video<input type="file" accept="video/*" onChange={(e) => pick(e.target.files?.[0] ?? null)} /></label>
            <label className="field">Hasil JSON<input type="file" accept="application/json" onChange={(e) => openSaved(e.target.files?.[0] ?? null)} /></label>
          </div>
        </details>
        {samples.length > 0 && (
          <div className="row">
            {samples.map((s) => (
              <button key={s.name} className="btn btn-secondary" onClick={() => openSample(s)}>{s.name}</button>
            ))}
          </div>
        )}
      </section>

      {!result && !videoUrl && <p className="muted">Belum ada hasil analisis. Unggah video kelas 1 sampai 60 detik atau buka hasil tersimpan.</p>}

      {videoUrl && (
        <div className="grid2">
          <div className="stack">
            <VideoOverlay src={videoUrl} result={result} mode={mode} selected={selected} onSecond={setSecond} videoRef={videoRef} />
            {chosen && result && (
              <section className="card">
                <h2>P(cheat) per detik, orang #{chosen.id}</h2>
                <TrackTimeline track={chosen} seconds={result.video.seconds} thr={result.threshold} mode={mode} current={second} onSeek={seek} />
              </section>
            )}
          </div>
          {result && (
            <div className="stack">
              <div className="kpis">
                <div className="kpi"><span className="muted">Orang terlacak</span><b>{tracks.length}</b></div>
                <div className="kpi"><span className="muted">Ditandai</span><b className="flag">{flaggedPeople}</b></div>
                <div className="kpi"><span className="muted">Detik</span><b>{result.video.seconds}</b></div>
                <div className="kpi"><span className="muted">Biaya per detik video</span><b>{Math.round(result.timing.compute_ms_per_video_second)} ms</b></div>
              </div>
              <div className="row">
                <span className="chip">{BACKENDS.find((b) => b.id === result.backend)?.name ?? result.backend}</span>
                <span className="chip">threshold {result.threshold.toFixed(2)}</span>
                <label className="chip clickable">
                  <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} /> Tampilan tenang
                </label>
              </div>
              <p className="muted">
                Tampilan tenang: ditandai setelah {result.hysteresis.on_s} detik berturut di atas threshold, kembali normal setelah{" "}
                {result.hysteresis.off_s} detik di bawahnya. Skor tidak berubah.
              </p>
              <section className="card">
                <h2>Orang di video</h2>
                <table>
                  <thead>
                    <tr><th>Orang</th><th>Detik {second}</th><th>P maks</th><th>Detik ditandai</th></tr>
                  </thead>
                  <tbody>
                    {tracks.map((t) => {
                      const e = at(t, second);
                      const n = calm ? t.calm_flagged_seconds : t.flagged_seconds;
                      return (
                        <tr key={t.id} className={`clickable${t.id === selected ? " selected" : ""}`} onClick={() => setSelected(t.id)}>
                          <td>#{t.id}{n > 0 && <> <span className="badge-review">Perlu dicek</span></>}</td>
                          <td className={e && (calm ? e.calm : e.flag) ? "flag-text" : undefined}>
                            {e ? `${fmt(e.p)}${e.behavior ? `, ${BEHAVIOR_ID[e.behavior] ?? e.behavior}` : ""}` : "tidak terlacak"}
                          </td>
                          <td>{fmt(t.max_p)}</td>
                          <td>{n}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
              <button className="btn btn-secondary" onClick={() => download("hasil_spotter.json", JSON.stringify(result), "application/json")}>
                Unduh hasil (JSON) untuk label
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
