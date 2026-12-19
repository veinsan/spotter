import { at, type Track } from "@/lib/api";

type Props = { track: Track; seconds: number; thr: number; current?: number; onSeek?: (t: number) => void; w?: number; h?: number };

/** One bar per second, height P(cheat), red while the person is flagged, with the threshold line. */
export default function TrackTimeline({ track, seconds, thr, current, onSeek, w = 600, h = 80 }: Props) {
  const W = w;
  const H = h;
  const bw = W / Math.max(seconds, 1);
  const every = [1, 2, 5, 10, 15, 30].find((k) => k * bw >= 24) ?? 60; // labels at least 24 px apart
  return (
    <svg viewBox={`0 0 ${W + 92} ${H + 22}`} width={W + 92} height={H + 22} className="timeline" role="img" aria-label={`P(cheat) per detik, orang #${track.id}`}>
      {Array.from({ length: seconds }, (_, t) => {
        const e = at(track, t);
        const p = e?.p ?? 0;
        const on = e?.calm ?? false;
        return (
          <g key={t} onClick={onSeek && (() => onSeek(t))} className={onSeek ? "clickable" : undefined}>
            <rect x={t * bw} y={0} width={bw} height={H} fill="transparent" />
            {t === current && <rect x={t * bw} y={0} width={bw} height={H} rx={4} className="bar-current" />}
            {e && (
              <rect x={t * bw + 1} y={H - p * H} width={Math.max(bw - 2, 1)} height={Math.max(p * H, 1)} rx={Math.min(4, bw / 3)}
                className={on ? "bar-flag" : "bar-below"} />
            )}
            {t % every === 0 && (
              <text x={t * bw + bw / 2} y={H + 16} textAnchor="middle" className="tick">{t}</text>
            )}
          </g>
        );
      })}
      <line x1={0} x2={W} y1={H - thr * H} y2={H - thr * H} className="threshold" />
      <text x={W + 6} y={H - thr * H + 4} className="tick">ambang {thr.toFixed(2)}</text>
    </svg>
  );
}
