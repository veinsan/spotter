"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CheckList from "@/components/CheckList";
import PersonStrips from "@/components/PersonStrips";
import TrackTimeline, { GUTTER } from "@/components/TrackTimeline";
import UploadPanel from "@/components/UploadPanel";
import VideoOverlay from "@/components/VideoOverlay";
import { at, BEHAVIOR_ID, checkList, fmt, type Result } from "@/lib/api";
import { download } from "@/lib/labels";
import type { Sample } from "@/lib/samples";

/** Width of an element, so the timeline is drawn at its real size and its labels stay legible. */
function useWidth() {
  const [width, setWidth] = useState(600);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

type Recording = { id: string; name: string; detail: string; video: string; result: Result };

const mostFlagged = (r: Result) =>
  [...r.tracks].sort((a, b) => b.calm_flagged_seconds - a.calm_flagged_seconds || b.max_p - a.max_p)[0]?.id ?? null;

export default function Monitoring() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [uploaded, setUploaded] = useState<Recording | null>(null);
  const [active, setActive] = useState<Recording | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [second, setSecond] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [lineRef, lineWidth] = useWidth();

  const show = useCallback((r: Recording) => {
    setActive(r);
    setSecond(0);
    setSelected(mostFlagged(r.result));
  }, []);

  const open = useCallback(
    async (s: Sample) => {
      try {
        const result = (await (await fetch(s.result)).json()) as Result;
        show({ id: s.id, name: s.name, detail: s.detail, video: s.video, result });
        setError(null);
        const url = new URL(window.location.href);
        url.searchParams.set("ruang", s.id);
        window.history.replaceState(null, "", url);
      } catch {
        setError("Hasil rekaman ini tidak bisa dimuat. Muat ulang halaman.");
      }
    },
    [show],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("server")) setUploadOpen(true); // whoever opens the team's server link came to upload a video
    fetch("/samples/index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Sample[]) => {
        setSamples(list);
        const first = list.find((s) => s.id === params.get("ruang")) ?? list[0];
        if (first) open(first);
      })
      .catch(() => setError("Daftar rekaman tidak bisa dimuat. Muat ulang halaman."));
  }, [open]);

  const onUploaded = (result: Result, video: string, name: string) => {
    const rec = { id: `upload-${Date.now()}`, name: "Hasil upload", detail: name, video, result };
    setUploaded((prev) => {
      if (prev) URL.revokeObjectURL(prev.video);
      return rec;
    });
    show(rec);
    setUploadOpen(false);
  };

  const result = active?.result ?? null;
  const onSecond = useCallback((t: number) => setSecond(t), []);
  const seek = (t: number) => {
    if (videoRef.current) videoRef.current.currentTime = t + 0.5;
  };
  const checks = useMemo(() => (result ? checkList(result, second) : []), [result, second]);
  const seen = result ? result.tracks.filter((t) => at(t, second)).length : 0;
  const everFlagged = result ? result.tracks.filter((t) => t.calm_flagged_seconds > 0).length : 0;
  const chosen = result?.tracks.find((t) => t.id === selected) ?? null;
  const chosenNow = chosen ? at(chosen, second) : undefined;

  return (
    <div className="wrap">
      <div className="mon-head">
        <div>
          <h1>Monitoring ruang ujian</h1>
          <p>
            {active && result
              ? `SPOTTER memantau ${result.tracks.length} orang di ${active.id.startsWith("upload") ? "video yang diupload" : active.name}. Kalau gerakan seseorang mirip orang menyontek selama ${result.hysteresis.on_s} detik berturut-turut, nomornya masuk daftar Perlu dicek. Cek orang paling atas di daftar itu lebih dulu.`
              : "SPOTTER menunjukkan orang mana di video yang perlu dicek pengawas lebih dulu."}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" aria-expanded={uploadOpen} aria-controls="upload" onClick={() => setUploadOpen((o) => !o)}>
          {uploadOpen ? "Tutup upload" : "Upload video"}
        </button>
      </div>

      <div id="upload" className="mon-upload" hidden={!uploadOpen}>
        <UploadPanel onResult={onUploaded} />
      </div>

      <div className="tabs" role="group" aria-label="Rekaman">
        {samples.map((s) => (
          <button key={s.id} type="button" className="tab" aria-pressed={active?.id === s.id} onClick={() => open(s)}>
            {s.name}
          </button>
        ))}
        {uploaded && (
          <button type="button" className="tab" aria-pressed={active?.id === uploaded.id} onClick={() => show(uploaded)}>
            {uploaded.name}
          </button>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="mon">
        <div className="mon-main">
          <div className="o-video">
            {active ? (
              <VideoOverlay key={active.id} src={active.video} result={result} mode="calm" selected={selected} onSecond={onSecond} videoRef={videoRef} autoPlay />
            ) : (
              <div className="video-wrap" aria-busy="true" />
            )}
          </div>
          {active && result && (
            <div className="mon-summary o-summary">
              <p>
                <b>{active.name}</b> · {active.detail}
              </p>
              <ul className="legend" aria-label="Arti warna kotak di video">
                <li><i className="on" />Kotak merah: perlu dicek</li>
                <li><i className="seen" />Kotak biru: normal</li>
                <li>Angka di atas kotak adalah nomor orang</li>
              </ul>
              <p className="muted num">
                {result.tracks.length} orang terpantau. {everFlagged} di antaranya pernah ditandai selama video {result.video.seconds} detik ini.
              </p>
              <p className="review-note">Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas.</p>
            </div>
          )}
          {result && (
            <section className="panel o-history" aria-labelledby="h-riwayat">
              <div className="panel-head">
                <h2 id="h-riwayat">Riwayat per orang</h2>
              </div>
              <p className="panel-sub">Kapan setiap orang ditandai sepanjang video. Klik satu baris untuk melihat skor orang itu per detik.</p>
              <PersonStrips result={result} current={second} selected={selected} onSelect={setSelected} />
            </section>
          )}
          {active && result && chosen && (
            <section className="panel o-person" aria-labelledby="h-orang">
              <div className="panel-head">
                <h2 id="h-orang">Skor orang #{chosen.id} per detik</h2>
                <span className="muted num">
                  Detik {second}:{" "}
                  {chosenNow
                    ? `skor ${fmt(chosenNow.p)}${chosenNow.behavior ? `, ${BEHAVIOR_ID[chosenNow.behavior] ?? chosenNow.behavior}` : ""}`
                    : "tidak terlihat"}
                </span>
              </div>
              <p className="panel-sub">
                Tinggi batang adalah skor dari 0 sampai 1: makin tinggi, makin mirip orang menyontek. Garis putus-putus adalah threshold{" "}
                {result.threshold.toFixed(2)}. Batang merah berarti saat itu orang ini ditandai.
              </p>
              <div ref={lineRef}>
                <TrackTimeline track={chosen} seconds={result.video.seconds} thr={result.threshold} current={second} onSeek={seek}
                  w={Math.max(200, lineWidth - GUTTER)} h={lineWidth < 500 ? 96 : 120} />
              </div>
              <p className="muted">
                Klik sebuah batang untuk memutar video di detik itu.{" "}
                <button type="button" className="link" onClick={() => download(`spotter-${active.id}.json`, JSON.stringify(result), "application/json")}>
                  Unduh hasil (JSON)
                </button>
              </p>
            </section>
          )}
        </div>
        <aside className="mon-side">
          {result && (
            <CheckList checks={checks} result={result} second={second} seen={seen} selected={selected} onSelect={setSelected} videoRef={videoRef} />
          )}
        </aside>
      </div>
    </div>
  );
}
