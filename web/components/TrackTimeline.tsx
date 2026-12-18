import { at, type Track } from "@/lib/api";

type Props = { track: Track; seconds: number; thr: number; mode: "raw" | "calm"; current: number; onSeek: (t: number) => void };

/** One bar per second, height P(cheat), with the threshold line. */
export default function TrackTimeline({ track, seconds, thr, mode, current, onSeek }: Props) {
  const W = 600;
  const H = 80;
  const bw = W / Math.max(seconds, 1);
  const every = seconds > 30 ? 5 : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="timeline" role="img" aria-label={`P(cheat) per detik, orang #${track.id}`}>
      {Array.from({ length: seconds }, (_, t) => {
        const e = at(track, t);
        const p = e?.p ?? 0;
        const on = e ? (mode === "calm" ? e.calm : e.flag) : false;
        return (
          <g key={t} onClick={() => onSeek(t)} className="clickable">
            <rect x={t * bw} y={0} width={bw} height={H} fill="transparent" />
            {e && (
              <rect x={t * bw + 1} y={H - p * H} width={Math.max(bw - 2, 1)} height={Math.max(p * H, 1)} rx={Math.min(4, bw / 3)}
                className={on ? "bar-flag" : "bar-below"} />
            )}
            {t === current && <rect x={t * bw} y={0} width={bw} height={H} className="bar-current" />}
            {t % every === 0 && (
              <text x={t * bw + bw / 2} y={H + 16} textAnchor="middle" className="tick">{t}</text>
            )}
          </g>
        );
      })}
      <line x1={0} x2={W} y1={H - thr * H} y2={H - thr * H} className="threshold" />
      <text x={4} y={H - thr * H - 5} className="tick">threshold {thr.toFixed(2)}</text>
    </svg>
  );
}
