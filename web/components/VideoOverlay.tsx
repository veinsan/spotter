"use client";

import { useEffect, useRef } from "react";
import { at, type Result } from "@/lib/api";

type Props = {
  src: string;
  result: Result | null;
  mode: "calm" | "ids";
  selected: number | null;
  onSecond?: (t: number) => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  /** Start muted and loop, for the monitoring wall. */
  autoPlay?: boolean;
};

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Video with one box per tracked person at the current second, colored by status. */
export default function VideoOverlay({ src, result, mode, selected, onSecond, videoRef, autoPlay = false }: Props) {
  const ownRef = useRef<HTMLVideoElement | null>(null);
  const video = videoRef ?? ownRef;
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const v = video.current;
    const c = canvas.current;
    if (!v || !c) return;
    // tag fills and text keep 4.5:1 contrast: white on dark red or navy, navy ink on light blue
    const colors = { flag: css("--color-flag"), flagTag: css("--color-flag-ink"), normal: css("--color-below-threshold"), ids: css("--color-primary"), ink: css("--color-text") };
    let raf = 0;
    let last = -1;
    const draw = () => {
      const w = v.clientWidth;
      const h = v.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const g = c.getContext("2d");
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const t = Math.floor(v.currentTime);
      if (t !== last) {
        last = t;
        onSecond?.(t);
      }
      if (!result) return;
      // the video keeps its aspect inside the frame (object-fit: contain), so boxes follow the drawn picture, not the frame
      const s = Math.min(w / result.video.width, h / result.video.height);
      const ox = (w - result.video.width * s) / 2;
      const oy = (h - result.video.height * s) / 2;
      g.font = "600 12px Poppins, sans-serif";
      for (const tr of result.tracks) {
        const e = at(tr, t);
        if (!e) continue;
        const on = mode === "calm" && e.calm;
        const col = mode === "ids" ? colors.ids : on ? colors.flag : colors.normal;
        const [x1, x2] = [e.box[0] * s + ox, e.box[2] * s + ox];
        const [y1, y2] = [e.box[1] * s + oy, e.box[3] * s + oy];
        g.strokeStyle = col;
        g.lineWidth = tr.id === selected ? 4 : on ? 3 : 2;
        g.strokeRect(x1, y1, x2 - x1, y2 - y1);
        // the number only: scores that change every second are hard to follow while the video plays
        const label = `#${tr.id}`;
        const tw = g.measureText(label).width + 8;
        g.fillStyle = col === colors.flag ? colors.flagTag : col;
        g.fillRect(x1, Math.max(0, y1 - 18), tw, 18);
        g.fillStyle = col === colors.normal ? colors.ink : "#FFFFFF";
        g.fillText(label, x1 + 4, Math.max(13, y1 - 5));
      }
    };
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [video, result, mode, selected, onSecond]);

  return (
    <div className="video-wrap">
      <video ref={video} src={src} controls playsInline preload="metadata" autoPlay={autoPlay} muted={autoPlay} loop={autoPlay} />
      <canvas ref={canvas} />
    </div>
  );
}
