"use client";

import { useEffect, useState } from "react";
import { createJob, getJob, health, type Job, type Result } from "@/lib/api";

const BACKENDS: { id: string; name: string }[] = [
  { id: "option1", name: "Opsi 1: pose + teacher per orang" },
  { id: "hybrid", name: "Hibrida: YOWO + teacher untuk orang besar" },
  { id: "yowo", name: "YOWOv3: satu tahap, biaya hampir tetap" },
];

/** Upload to the jobs API. Shown only when NEXT_PUBLIC_API_URL is set. */
export default function UploadPanel({ onResult }: { onResult: (result: Result, videoUrl: string) => void }) {
  const [code, setCode] = useState("");
  const [available, setAvailable] = useState<Record<string, boolean> | null>(null);
  const [apiDown, setApiDown] = useState(false);
  const [backend, setBackend] = useState("option1");
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCode(sessionStorage.getItem("spotter-code") ?? "");
    health().then((h) => setAvailable(h.available)).catch(() => setApiDown(true));
  }, []);

  const start = async () => {
    if (!file) return;
    setError(null);
    sessionStorage.setItem("spotter-code", code);
    try {
      const { job_id } = await createJob(file, backend, code);
      const url = URL.createObjectURL(file);
      const poll = async () => {
        try {
          const j = await getJob(job_id, code);
          setJob(j);
          if (j.status === "done" && j.result) onResult(j.result, url);
          else if (j.status === "failed") setError("Analisis gagal di server. Coba video lain, atau kirim waktu kejadiannya ke Tim KOICA.");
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

  const busy = job !== null && !["done", "failed"].includes(job.status);
  const progress = job && job.progress.total ? Math.min(100, (100 * job.progress.done) / job.progress.total) : 0;

  return (
    <details className="panel o-upload">
      <summary className="clickable"><b>Unggah video kelas</b> <span className="muted">1 sampai 60 detik, butuh kode akses</span></summary>
      <div className="stack" style={{ marginTop: 16 }}>
        {apiDown && <p className="error">Server analisis tidak bisa dihubungi. Rekaman contoh di atas tetap bisa diputar.</p>}
        <label className="field">Kode akses<input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" /></label>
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
        <label className="field">Video<input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <button className="btn" disabled={!file || !code || apiDown || busy} onClick={start}>Analisis video</button>
        {job && busy && (
          <>
            <span className="muted">{job.status === "queued" ? "Menunggu antrean" : `Memproses detik ${job.progress.done} dari ${job.progress.total}`}</span>
            <div className="progress"><div style={{ width: `${progress}%` }} /></div>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </details>
  );
}
