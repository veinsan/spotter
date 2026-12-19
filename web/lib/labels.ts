// Label ranges for real classroom video (handoff idea 1), exported per second as
// video,track,second,label,behavior,labeler, the format spotter/labels.py reads.
export const LABEL_BEHAVIORS: { code: string; name: string }[] = [
  { code: "lihat_bawah_meja", name: "Lihat bawah meja" },
  { code: "baca_contekan", name: "Baca contekan" },
  { code: "intip", name: "Intip" },
  { code: "jam_pintar", name: "Jam pintar" },
  { code: "ponsel", name: "Ponsel" },
  { code: "lainnya", name: "Lainnya" },
];

export type LabelRange = { id: string; track: number; start: number; end: number; label: 0 | 1; behavior: string; labeler: string };

export function toCsv(video: string, ranges: LabelRange[]): string {
  const rows = ["video,track,second,label,behavior,labeler"];
  // RFC 4180 quoting, so a file name with a comma still matches the video column of predictions.csv
  const q = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  for (const r of [...ranges].sort((a, b) => a.track - b.track || a.start - b.start)) {
    for (let s = r.start; s <= r.end; s++) {
      rows.push([q(video), r.track, s, r.label, r.label ? r.behavior : "normal", q(r.labeler.trim())].join(","));
    }
  }
  return rows.join("\n") + "\n";
}

export function download(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
