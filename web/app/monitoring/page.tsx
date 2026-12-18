"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Width of an element, so the timeline is drawn at its real size and its labels stay legible. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  });
  return [ref, width] as const;
}
import PersonStrips from "@/components/PersonStrips";
import TrackTimeline from "@/components/TrackTimeline";
import UploadPanel from "@/components/UploadPanel";
import VideoOverlay from "@/components/VideoOverlay";
import { API_CONFIGURED, at, BEHAVIOR_ID, fmt, type Result } from "@/lib/api";
import type { Sample } from "@/lib/samples";

type Active = { id: string; name: string; detail: string; video: string; result: Result };

export default function Monitoring() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [active, setActive] = useState<Active | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [calm, setCalm] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [second, setSecond] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [lineRef, lineWidth] = useWidth<HTMLDivElement>();

  const open = useCallback(async (s: Sample) => {
    try {
      const result = (await (await fetch(s.result)).json()) as Result;
      setActive({ id: s.id, name: s.name, detail: s.detail, video: s.video, result });
      setSecond(0);
      setSelected([...result.tracks].sort((a, b) => b.calm_flagged_seconds - a.calm_flagged_seconds || b.max_p - a.max_p)[0]?.id ?? null);
      setError(null);
      const url = new URL(window.location.href);
      url.searchParams.set("ruang", s.id);
      window.history.replaceState(null, "", url);
    } catch {
      setError("Hasil rekaman ini tidak bisa dimuat. Coba muat ulang halaman.");
    }
  }, []);

  useEffect(() => {
    fetch("/samples/index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Sample[]) => {
        setSamples(list);
        const want = new URLSearchParams(window.location.search).get("ruang");
        const first = list.find((s) => s.id === want) ?? list[0];
        if (first) open(first);
      })
      .catch(() => setError("Daftar rekaman tidak bisa dimuat. Coba muat ulang halaman."));
  }, [open]);

  const result = active?.result ?? null;
  const mode = calm ? "calm" : "raw";
  const onSecond = useCallback((t: number) => setSecond(t), []);
  const seek = (t: number) => {
    if (videoRef.current) videoRef.current.currentTime = t + 0.5;
  };
  const now = useMemo(
    () => (result?.tracks ?? [])
      .map((t) => ({ t, e: at(t, second) }))
      .filter((x) => x.e)
      .sort((a, b) => (b.e?.p ?? 0) - (a.e?.p ?? 0)),
    [result, second],
  );
  const flaggedPeople = (result?.tracks ?? []).filter((t) => (calm ? t.calm_flagged_seconds : t.flagged_seconds) > 0).length;
  const chosen = result?.tracks.find((t) => t.id === selected) ?? null;
  const chosenNow = chosen ? at(chosen, second) : undefined;
  const activeSample = samples.find((s) => s.id === active?.id);

  return (
    <div className="wrap">
      <div className="mon-head">
        <div>
          <h1>Monitoring ruang ujian</h1>
          <p>
            {samples.length > 0 ? `${samples.length} rekaman ExamCheat-MultiV` : "Rekaman ExamCheat-MultiV"} yang sudah dianalisis dengan opsi 1:
            pose dan teacher per orang. Kotak merah berarti perlu dicek, bukan bukti curang.
          </p>
        </div>
        <label className="switch">
          <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} />
          Tampilan tenang
        </label>
      </div>

      {error && <p className="error" style={{ marginTop: 16 }}>{error}</p>}

      <div className="mon" id="ruang">
        <div className="mon-main">
          {active && (
            <div className="o-video"><VideoOverlay key={active.id} src={active.video} result={result} mode={mode} selected={selected} onSecond={onSecond} videoRef={videoRef} autoPlay /></div>
          )}
          {!active && !error && <div className="video-wrap o-video" aria-busy="true" />}
          {result && (
            <>
              <div className="row o-note" style={{ justifyContent: "space-between" }}>
                <p className="review-note">Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas.</p>
                <p className="muted num">
                  Ambang {result.threshold.toFixed(2)}.{" "}
                  {calm
                    ? `Ditandai setelah ${result.hysteresis.on_s} detik di atas ambang, normal lagi setelah ${result.hysteresis.off_s} detik di bawahnya.`
                    : "Skor mentah per detik."}
                </p>
              </div>
              <section className="panel o-strips" aria-labelledby="h-semua">
                <div className="panel-head">
                  <h2 id="h-semua">Semua orang, setiap detik</h2>
                  <span className="muted">Pilih baris untuk melihat satu orang</span>
                </div>
                <PersonStrips result={result} mode={mode} current={second} selected={selected} onSelect={setSelected} />
              </section>
              {chosen && (
                <section className="panel o-person" aria-labelledby="h-orang">
                  <div className="panel-head">
                    <h2 id="h-orang">Orang #{chosen.id}</h2>
                    <span className="muted num">
                      Detik {second}: {chosenNow ? `${fmt(chosenNow.p)}${chosenNow.behavior ? `, ${BEHAVIOR_ID[chosenNow.behavior] ?? chosenNow.behavior}` : ""}` : "tidak terlacak"}
                    </span>
                  </div>
                  <div ref={lineRef}>
                    <TrackTimeline track={chosen} seconds={result.video.seconds} thr={result.threshold} mode={mode} current={second} onSeek={seek}
                      w={Math.max(200, lineWidth - 92)} h={lineWidth < 500 ? 96 : 120} />
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="mon-side">
          <section className="panel o-rooms" aria-labelledby="h-ruang">
            <div className="panel-head"><h2 id="h-ruang">Rekaman</h2></div>
            <div className="rooms">
              {samples.map((s) => (
                <button key={s.id} className="room" aria-pressed={active?.id === s.id} onClick={() => open(s)}>
                  <img src={s.poster} alt="" width={112} height={63} loading="lazy" />
                  <span>
                    <b>{s.name}</b>
                    <span>{s.detail}</span>
                    <span>{s.people} orang, {s.flagged} perlu dicek</span>
                  </span>
                </button>
              ))}
            </div>
            {result && (
              <div className="stats" style={{ marginTop: 16 }} aria-label={`Ringkasan ${active?.name}`}>
                <div className="stat"><span>Terlacak</span><b>{result.tracks.length}</b></div>
                <div className="stat"><span>Ditandai</span><b className="flag">{flaggedPeople}</b></div>
                <div className="stat"><span>Durasi</span><b>{result.video.seconds} dtk</b></div>
              </div>
            )}
          </section>

          {result && (
            <section className="panel o-now" aria-labelledby="h-detik">
              <div className="panel-head">
                <h2 id="h-detik">Orang di detik {second}</h2>
                <span className="muted">{active?.name}</span>
              </div>
              <table>
                <thead>
                  <tr><th>Orang</th><th className="r">Skor</th><th>Perilaku</th></tr>
                </thead>
                <tbody>
                  {now.map(({ t, e }) => {
                    const on = e ? (calm ? e.calm : e.flag) : false;
                    return (
                      <tr key={t.id} className={`clickable${t.id === selected ? " selected" : ""}`} onClick={() => setSelected(t.id)}>
                        <td>#{t.id}{on && <> <span className="badge-review">Perlu dicek</span></>}</td>
                        <td className={`r${on ? " flag-text" : ""}`}>{e ? fmt(e.p) : ""}</td>
                        <td className="muted">{e?.behavior ? BEHAVIOR_ID[e.behavior] ?? e.behavior : ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {activeSample && (
                <p className="muted" style={{ marginTop: 12 }}>
                  <a href={activeSample.result} download>Unduh hasil JSON</a> untuk dilabel tim di halaman Label.
                </p>
              )}
            </section>
          )}

          {API_CONFIGURED && (
            <UploadPanel
              onResult={(r, url) => {
                setActive({ id: "unggahan", name: "Video unggahan", detail: "Dianalisis oleh server", video: url, result: r });
                setSecond(0);
                setSelected(r.tracks[0]?.id ?? null);
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
