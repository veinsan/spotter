import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import Nav from "@/components/Nav";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "SPOTTER: asisten pengawas ujian",
  description: "Skor curang per orang per detik untuk video ruang ujian. Sistem hanya menandai, pengawas tetap memutuskan.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={poppins.className}>
        <div className="shell">
          <aside className="sidebar">
            <div className="logo">
              SPOT<span>TER</span>
            </div>
            <div className="subtitle">Asisten pengawas ujian</div>
            <Nav />
          </aside>
          <main className="main">
            {children}
            <footer className="footer">
              Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas. Deteksi pose memakai Ultralytics YOLO26
              (AGPL-3.0).
            </footer>
          </main>
        </div>
      </body>
    </html>
  );
}
