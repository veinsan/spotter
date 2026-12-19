"use client";

import { useEffect, useState } from "react";
import { analysisServer, createJob, getJob, health, type Health, type Result } from "@/lib/api";

const BACKENDS: Record<string, string> = {
  option1: "Option 1: pose + teacher per orang, paling teliti",
  hybrid: "Hybrid: YOWOv3, lalu teacher untuk orang yang terlihat besar",
  yowo: "YOWOv3: satu tahap, paling cepat",
};

const mb = (bytes: number) => (bytes / 1048576).toFixed(1);

/** Length of a local video in seconds, or null when the browser cannot read it (the server still checks). */
function duration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.preload = "metadata";
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}

/** Upload a classroom video to the analysis server on the team's GPU PC and hand back its result. */
export default function UploadPanel({ onResult }: { onResult: (result: Result, videoUrl: string, name: string) => void }) {
  const [server, setServer] = useState<string | null | undefined>(undefined);
  const [info, setInfo] = useState<Health | null>(null);
  const [down, setDown] = useState(false);
  const [code, setCode] = useState("");
  const [backend, setBackend] = useState("option1");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const s = analysisServer();
    setServer(s);
    setCode(sessionStorage.getItem("spotter-code") ?? "");
    if (!s) return;
    health(s)
      .then((h) => {
        setInfo(h);
        setBackend(Object.keys(BACKENDS).find((b) => h.available[b]) ?? "option1");
      })
      .catch(() => setDown(true));
  }, []);

  const models = info ? Object.keys(BACKENDS).filter((b) => info.available[b]) : [];

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!server || !info || !file) return;
    setError(null);
    const lim = info.limits;
    if (file.size > lim.max_mb * 1048576) return setError(`Video ini ${mb(file.size)} MB, lebih besar dari batas ${lim.max_mb} MB. Kompres atau potong dulu.`);
    const d = await duration(file);
    if (d !== null && (d < lim.min_seconds || d >= lim.max_seconds + 1)) {
      return setError(`Video ini ${Math.round(d)} detik. Potong menjadi ${lim.min_seconds} sampai ${lim.max_seconds} detik dulu.`);
    }
    sessionStorage.setItem("spotter-code", code);
    setPct(0);
    setStage(`Mengupload video (${mb(file.size)} MB)`);
    try {
      const { job_id } = await createJob(server, file, backend, code);
      const url = URL.createObjectURL(file);
      // pace from the progress changes seen while running, so model loading and the wait between updates do not skew it
      let first = { at: 0, done: -1 };
      let last = first;
      const poll = async () => {
        try {
          const j = await getJob(server, job_id, code);
          if (j.status === "done" && j.result) {
            setStage(null);
            return onResult(j.result, url, file.name);
          }
          if (j.status === "failed") {
            setStage(null);
            URL.revokeObjectURL(url);
            return setError("Analisis gagal di server. Coba video lain, atau kabari Tim KOICA.");
          }
          const { done, total } = j.progress;
          setPct(total ? (100 * done) / total : 0);
          if (j.status === "queued") setStage("Menunggu giliran di server");
          else {
            const now = Date.now();
            if (first.done < 0) first = last = { at: now, done };
            else if (done > last.done) last = { at: now, done };
            const pace = last.done > first.done ? (last.at - first.at) / (last.done - first.done) : 0;
            const leftMs = (total - done) * pace - (now - last.at);
            const eta = !pace ? "" : leftMs < 60000 ? ", kurang dari 1 menit lagi" : `, sekitar ${Math.ceil(leftMs / 60000)} menit lagi`;
            setStage(`Menganalisis detik ${done} dari ${total}${eta}`);
          }
          setTimeout(poll, 1000);
        } catch (err) {
          setStage(null);
          setError((err as Error).message);
        }
      };
      poll();
    } catch (err) {
      setStage(null);
      setError((err as Error).message);
    }
  };

  return (
    <section className="panel upload" aria-labelledby="h-upload">
      <div className="panel-head">
        <h2 id="h-upload">Upload video kelas</h2>
        {server && info && <span className="muted">Server siap: {new URL(server).host}</span>}
      </div>
      {server === null && (
        <p className="upload-note">
          Video baru dianalisis di PC GPU milik Tim KOICA, dan PC itu hanya menyala saat sesi demo. Saat demo, tim membagikan link server dan kode
          akses. Buka link itu, lalu upload video di sini.
        </p>
      )}
      {server && down && (
        <p className="error">Server tidak bisa dihubungi. Mungkin PC GPU tim sedang mati. Minta link yang baru ke Tim KOICA.</p>
      )}
      {server && !info && !down && <p className="muted">Menghubungi server</p>}
      {info && !models.length && <p className="error">Server belum punya bobot model. Kabari Tim KOICA.</p>}
      {info && models.length > 0 && (
        <form className="upload-form" onSubmit={start}>
          <label className="field">
            Pilih video
            <input type="file" accept="video/*,.avi,.mkv" disabled={!!stage} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {models.length > 1 && (
            <label className="field">
              Model
              <select value={backend} disabled={!!stage} onChange={(e) => setBackend(e.target.value)}>
                {models.map((b) => <option key={b} value={b}>{BACKENDS[b]}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            Kode akses dari tim
            <input type="password" value={code} disabled={!!stage} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </label>
          <button className="btn" disabled={!file || !code || !!stage}>Mulai analisis</button>
          <p className="hint">
            Pakai video {info.limits.min_seconds} sampai {info.limits.max_seconds} detik, paling besar {info.limits.max_mb} MB. Setelah selesai, hasilnya
            langsung tampil di halaman ini.
          </p>
        </form>
      )}
      {stage && (
        <div className="upload-progress" role="status">
          <span>{stage}</span>
          <div className="progress"><div style={{ width: `${pct}%` }} /></div>
          <span className="muted">Biarkan halaman ini terbuka sampai selesai.</span>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
