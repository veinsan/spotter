"use client";

import { useEffect, useRef, useState } from "react";
import VideoOverlay from "@/components/VideoOverlay";
import type { Result } from "@/lib/api";
import { download, LABEL_BEHAVIORS, toCsv, type LabelRange } from "@/lib/labels";

export default function Label() {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [ranges, setRanges] = useState<LabelRange[]>([]);
  const [second, setSecond] = useState(0);
  const [track, setTrack] = useState<number | null>(null);
  const [startS, setStartS] = useState(0);
  const [endS, setEndS] = useState(0);
  const [cheat, setCheat] = useState(true);
  const [behavior, setBehavior] = useState(LABEL_BEHAVIORS[0].code);
  const [labeler, setLabeler] = useState("");
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const key = `spotter-labels:${videoName}`;

  useEffect(() => setLabeler(localStorage.getItem("spotter-labeler") ?? ""), []);
  useEffect(() => {
    // ranges saved before ids existed get one now, so rows keep a stable key
    if (videoName) setRanges((JSON.parse(localStorage.getItem(key) ?? "[]") as LabelRange[]).map((r) => (r.id ? r : { ...r, id: crypto.randomUUID() })));
  }, [videoName, key]);
  const save = (next: LabelRange[]) => {
    setRanges(next);
    localStorage.setItem(key, JSON.stringify(next));
  };

  const openVideo = (f: File | null) => {
    if (!f) return;
    setVideoUrl(URL.createObjectURL(f));
    setVideoName(f.name);
  };
  const openResult = async (f: File | null) => {
    if (!f) return;
    try {
      const r = JSON.parse(await f.text()) as Result;
      setResult(r);
      setTrack(r.tracks[0]?.id ?? null);
      setError(null);
    } catch {
      setError("Berkas JSON tidak bisa dibaca.");
    }
  };

  const add = () => {
    const max = (result?.video.seconds ?? 1) - 1;
    if (track === null || !labeler.trim()) return setError("Pilih track dan isi nama pelabel.");
    if (startS < 0 || endS < startS || endS > max) return setError(`Rentang detik harus 0 sampai ${max}, mulai tidak lebih dari selesai.`);
    localStorage.setItem("spotter-labeler", labeler.trim());
    save([...ranges, { id: crypto.randomUUID(), track, start: startS, end: endS, label: cheat ? 1 : 0, behavior: cheat ? behavior : "normal", labeler: labeler.trim() }]);
    setError(null);
  };

  const stem = videoName.replace(/\.[^.]+$/, "") || "video";
  const behaviorName = (code: string) => LABEL_BEHAVIORS.find((b) => b.code === code)?.name ?? "Normal";

  return (
    <>
      <div className="stack">
        <h1>Label per orang</h1>
        <p className="muted">
          Pilih nomor track, isi detik mulai dan selesai, lalu pilih label dan perilakunya. Kotak dan nomor track berasal dari hasil option 1.
        </p>
      </div>

      <section className="card stack">
        <div className="row">
          <label className="field">Video kelas<input type="file" accept="video/*" onChange={(e) => openVideo(e.target.files?.[0] ?? null)} /></label>
          <label className="field">Hasil JSON option 1<input type="file" accept="application/json" onChange={(e) => openResult(e.target.files?.[0] ?? null)} /></label>
          <label className="field">Pelabel<input value={labeler} onChange={(e) => setLabeler(e.target.value)} /></label>
        </div>
        <details>
          <summary className="muted clickable">Aturan label</summary>
          <ul className="muted" style={{ paddingLeft: 18, marginTop: 8 }}>
            <li>&quot;Lihat bawah meja&quot; dihitung sejak kepala mulai menunduk sebagai bagian dari gerakan itu.</li>
            <li>Tangan di bawah meja tanpa aktivitas menyontek bukan curang.</li>
            <li>Dua pelabel mengerjakan 20% data yang sama untuk menghitung Cohen's kappa (python -m ml kappa).</li>
          </ul>
        </details>
      </section>

      {videoUrl && (
        <div className="grid2">
          <VideoOverlay src={videoUrl} result={result} mode="ids" selected={track} onSecond={setSecond} videoRef={videoRef} />
          <div className="stack">
            <section className="card stack">
              <h2>Tambah rentang, detik {second}</h2>
              {error && <p className="error">{error}</p>}
              <div className="row">
                <label className="field">
                  Track
                  <select value={track ?? ""} onChange={(e) => setTrack(Number(e.target.value))}>
                    {result?.tracks.map((t) => <option key={t.id} value={t.id}>#{t.id}</option>)}
                  </select>
                </label>
                <label className="field">Mulai<input type="number" min={0} value={startS} onChange={(e) => setStartS(Number(e.target.value))} /></label>
                <label className="field">Selesai<input type="number" min={0} value={endS} onChange={(e) => setEndS(Number(e.target.value))} /></label>
              </div>
              <div className="row">
                <button className="btn btn-secondary" onClick={() => setStartS(second)}>Mulai = detik ini</button>
                <button className="btn btn-secondary" onClick={() => setEndS(second)}>Selesai = detik ini</button>
              </div>
              <div className="row">
                <label className="chip clickable"><input type="radio" checked={cheat} onChange={() => setCheat(true)} /> Curang</label>
                <label className="chip clickable"><input type="radio" checked={!cheat} onChange={() => setCheat(false)} /> Normal</label>
                <select value={behavior} disabled={!cheat} onChange={(e) => setBehavior(e.target.value)}>
                  {LABEL_BEHAVIORS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                </select>
              </div>
              <button className="btn" disabled={!result} onClick={add}>Tambah</button>
            </section>
            <section className="card stack">
              <h2>Rentang tersimpan</h2>
              <table>
                <thead><tr><th>Track</th><th>Detik</th><th>Label</th><th>Pelabel</th><th /></tr></thead>
                <tbody>
                  {ranges.map((r) => (
                    <tr key={r.id}>
                      <td className="clickable" onClick={() => videoRef.current && (videoRef.current.currentTime = r.start + 0.5)}>#{r.track}</td>
                      <td>{r.start} sampai {r.end}</td>
                      <td className={r.label ? "flag-text" : undefined}>{r.label ? behaviorName(r.behavior) : "Normal"}</td>
                      <td>{r.labeler}</td>
                      <td><button className="btn btn-secondary" onClick={() => save(ranges.filter((x) => x.id !== r.id))}>Hapus</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn" disabled={!ranges.length} onClick={() => download(`${stem}_label_${labeler.trim() || "pelabel"}.csv`, toCsv(videoName, ranges))}>
                Unduh CSV
              </button>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
