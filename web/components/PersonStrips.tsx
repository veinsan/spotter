import type { CSSProperties } from "react";
import type { Result, SecondResult, Track } from "@/lib/api";

type Props = { result: Result; current?: number; selected?: number | null; onSelect?: (id: number) => void };

/** Runs of consecutive seconds that pass `keep`, as [first, last]. */
function runs(track: Track, keep: (s: SecondResult) => boolean): [number, number][] {
  const out: [number, number][] = [];
  for (const s of [...track.seconds].sort((a, b) => a.t - b.t)) {
    if (!keep(s)) continue;
    const last = out[out.length - 1];
    if (last && last[1] === s.t - 1) last[1] = s.t;
    else out.push([s.t, s.t]);
  }
  return out;
}

/** One row per person across the whole recording: red while flagged, light blue while seen, empty while out of view. Most flagged first. */
export default function PersonStrips({ result, current, selected, onSelect }: Props) {
  const n = Math.max(result.video.seconds, 1);
  const tracks = [...result.tracks].sort((a, b) => b.calm_flagged_seconds - a.calm_flagged_seconds || a.id - b.id);
  const span = ([a, b]: [number, number]): CSSProperties => ({ left: `${(100 * a) / n}%`, width: `${(100 * (b - a + 1)) / n}%` });
  const ticks = Array.from({ length: Math.floor((n - 1) / 5) + 1 }, (_, i) => i * 5);
  return (
    <div className="strips" style={current === undefined ? undefined : ({ "--now": (current + 0.5) / n } as CSSProperties)}>
      <ul className="strips-legend" aria-label="Keterangan warna">
        <li><i className="on" />Perlu dicek</li>
        <li><i className="seen" />Normal</li>
        <li><i />Tidak terlihat</li>
      </ul>
      <div className="strips-rows" role="list" aria-label="Detik saat setiap orang ditandai">
        {tracks.map((tr) => {
          const body = (
            <>
              <span className="strip-id">#{tr.id}</span>
              <span className="strip-track">
                {runs(tr, () => true).map((r) => <i key={`s${r[0]}`} className="seen" style={span(r)} />)}
                {runs(tr, (s) => s.calm).map((r) => <i key={`f${r[0]}`} className="on" style={span(r)} />)}
              </span>
              <span className={`strip-total${tr.calm_flagged_seconds ? " flag" : ""}`}>{tr.calm_flagged_seconds} detik</span>
            </>
          );
          const label = `Orang #${tr.id}, ditandai ${tr.calm_flagged_seconds} detik`;
          return onSelect ? (
            <button key={tr.id} role="listitem" className={`strip${tr.id === selected ? " selected" : ""}`} onClick={() => onSelect(tr.id)}
              aria-pressed={tr.id === selected} aria-label={label}>
              {body}
            </button>
          ) : (
            <div key={tr.id} role="listitem" className="strip" aria-label={label}>{body}</div>
          );
        })}
        {current !== undefined && <span className="strips-now" aria-hidden="true" />}
      </div>
      <div className="strip-axis" aria-hidden="true">
        <span />
        <span className="strip-ticks">
          {ticks.map((t) => <b key={t} style={{ left: `${(100 * (t + 0.5)) / n}%` }}>{t ? t : "detik 0"}</b>)}
        </span>
        <span className="r">Ditandai</span>
      </div>
    </div>
  );
}
