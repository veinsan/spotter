import { at, fmt, type Result } from "@/lib/api";

type Props = {
  result: Result;
  mode: "raw" | "calm";
  current?: number;
  selected?: number | null;
  onSelect?: (id: number) => void;
  limit?: number;
};

/** One row per tracked person, one cell per second: a cell's strength is P(cheat), red when the person is flagged. */
export default function PersonStrips({ result, mode, current, selected, onSelect, limit }: Props) {
  const tracks = [...result.tracks].sort((a, b) => a.id - b.id).slice(0, limit);
  const n = result.video.seconds;
  return (
    <div className="strips" role="list" aria-label="Skor curang per orang per detik">
      {tracks.map((tr) => {
        const flagged = (mode === "calm" ? tr.calm_flagged_seconds : tr.flagged_seconds) > 0;
        const cells = Array.from({ length: n }, (_, t) => {
          const e = at(tr, t);
          const on = e ? (mode === "calm" ? e.calm : e.flag) : false;
          const alpha = e ? 0.18 + 0.82 * Math.min(1, e.p / result.threshold) : 0;
          return (
            <i
              key={t}
              className={`${on ? "on" : ""}${t === current ? " now" : ""}`}
              style={e && !on ? { background: `rgba(157, 180, 232, ${alpha.toFixed(2)})` } : undefined}
              title={e ? `Detik ${t}: ${fmt(e.p)}` : `Detik ${t}: tidak terlacak`}
            />
          );
        });
        const body = (
          <>
            <span className="strip-id">#{tr.id}</span>
            <span className="strip-cells">{cells}</span>
            <span className={`strip-max${flagged ? " flag" : ""}`}>{fmt(tr.max_p)}</span>
          </>
        );
        return onSelect ? (
          <button key={tr.id} role="listitem" className={`strip${tr.id === selected ? " selected" : ""}`} onClick={() => onSelect(tr.id)}
            aria-pressed={tr.id === selected} aria-label={`Orang #${tr.id}, P maks ${fmt(tr.max_p)}${flagged ? ", perlu dicek" : ""}`}>
            {body}
          </button>
        ) : (
          <div key={tr.id} role="listitem" className="strip">{body}</div>
        );
      })}
      <div className="strip-axis" aria-hidden="true">
        <span>Orang</span>
        <span><b>0 dtk</b><b>{n - 1} dtk</b></span>
        <span style={{ textAlign: "right" }}>P maks</span>
      </div>
    </div>
  );
}
