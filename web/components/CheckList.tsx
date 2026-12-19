"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BEHAVIOR_ID, checkList, type Box, type Check, type Result } from "@/lib/api";

type Props = {
  checks: Check[];
  result: Result;
  second: number;
  seen: number;
  selected: number | null;
  onSelect: (id: number) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
};

/** A 4:5 crop around one person from the frame on screen, so the proctor can find them in the room. */
function Crop({ videoRef, box, result, tick }: { videoRef: Props["videoRef"]; box: Box; result: Result; tick: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const video = videoRef.current;
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g || !video || video.readyState < 2) return;
    // boxes are in the analyzed frame's pixels; the playing file may be scaled (the samples are 1280 px wide)
    const kx = video.videoWidth / result.video.width;
    const ky = video.videoHeight / result.video.height;
    const [x1, y1, x2, y2] = box;
    let w = (x2 - x1) * 1.2;
    let h = (y2 - y1) * 1.2;
    if (w / h > 0.8) h = w / 0.8;
    else w = h * 0.8;
    g.fillStyle = "#0f1530";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(video, ((x1 + x2) / 2 - w / 2) * kx, ((y1 + y2) / 2 - h / 2) * ky, w * kx, h * ky, 0, 0, c.width, c.height);
  }, [videoRef, box, result, tick]);
  return <canvas ref={ref} width={96} height={120} className="check-crop" aria-hidden="true" />;
}

/** People flagged at the current second, longest-flagged first. */
export default function CheckList({ checks, result, second, seen, selected, onSelect, videoRef }: Props) {
  // redraw the crops once the video has a frame, and after a seek
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const bump = () => setFrame((f) => f + 1);
    v.addEventListener("loadeddata", bump);
    v.addEventListener("seeked", bump);
    return () => {
      v.removeEventListener("loadeddata", bump);
      v.removeEventListener("seeked", bump);
    };
  }, [videoRef, result]);
  // room for the longest list of this recording, so nothing below jumps as people join and leave it
  const rows = useMemo(() => Math.max(1, ...Array.from({ length: result.video.seconds }, (_, t) => checkList(result, t).length)), [result]);

  return (
    <section className="panel checks" aria-labelledby="h-cek">
      <div className="panel-head">
        <h2 id="h-cek">Perlu dicek sekarang</h2>
        <span className={`checks-count num${checks.length ? " flag" : ""}`}>{checks.length} dari {seen} orang</span>
      </div>
      <p className="panel-sub">Urutannya dari yang paling lama ditandai, jadi cek orang paling atas lebih dulu. Klik satu orang untuk menyorot kotaknya di video.</p>
      <div className="check-slots" style={{ "--rows": rows } as CSSProperties}>
        {checks.length ? (
          <ol className="check-list">
            {checks.map((c) => (
              <li key={c.track.id}>
                <button className={`check${c.track.id === selected ? " selected" : ""}`} aria-pressed={c.track.id === selected} onClick={() => onSelect(c.track.id)}>
                  <Crop videoRef={videoRef} box={c.entry.box} result={result} tick={`${second}:${frame}`} />
                  <span className="check-who">
                    <b>Orang #{c.track.id}</b>
                    <span>{c.behavior ? BEHAVIOR_ID[c.behavior] ?? c.behavior : "Skor tinggi, jenis gerakannya belum jelas"}</span>
                  </span>
                  <span className="check-time num"><small>ditandai</small>{c.seconds} detik</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="checks-empty">Belum ada yang perlu dicek pada detik ini. Semua orang yang terlihat masih normal.</p>
        )}
      </div>
      <p className="muted checks-rule">
        SPOTTER memberi setiap orang skor 0 sampai 1 setiap detik. Orang masuk daftar ini kalau skornya {result.hysteresis.on_s} detik berturut-turut
        di atas threshold {result.threshold.toFixed(2)}, dan keluar lagi setelah {result.hysteresis.off_s} detik di bawahnya.
      </p>
    </section>
  );
}
