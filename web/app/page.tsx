import Link from "next/link";
import card from "@/content/model-card.json";

export default function Beranda() {
  return (
    <>
      <div className="stack">
        <h1>{card.title}</h1>
        <p>{card.summary}</p>
        <div className="row">
          <Link className="btn" href="/analisis">Coba Analisis</Link>
          <Link className="btn btn-secondary" href="/label">Label video kelas</Link>
        </div>
      </div>
      <div className="kpis">
        {card.kpis.map((k) => (
          <div className="kpi" key={k.label} title={`Sumber: ${k.source}`}>
            <span className="muted">{k.label}</span>
            <b className="accent">{k.value}</b>
            {"note" in k && <span className="muted">{k.note}</span>}
          </div>
        ))}
      </div>
      {card.tables.map((t) => (
        <section className="card" key={t.title}>
          <h2>{t.title}</h2>
          <table>
            <thead>
              <tr>{t.header.map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r) => (
                <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <p className="muted">Sumber: {t.source}</p>
        </section>
      ))}
      <section className="card">
        <h2>Batas yang sudah diketahui</h2>
        <ul className="stack" style={{ paddingLeft: 18 }}>
          {card.limits.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="muted">Sumber: {card.limitsSource}</p>
      </section>
    </>
  );
}
