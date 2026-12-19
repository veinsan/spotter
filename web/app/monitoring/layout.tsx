import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Monitoring ruang ujian | SPOTTER",
  description: "Rekaman ExamCheat-MultiV dengan kotak, nomor, dan skor curang setiap orang di setiap detik.",
  alternates: { canonical: "/monitoring" },
};

export default function MonitoringLayout({ children }: { children: React.ReactNode }) {
  return children;
}
