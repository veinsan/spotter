import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import Link from "next/link";
import { LogoMark } from "@/components/Icons";
import Nav from "@/components/Nav";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });

const TITLE = "SPOTTER: asisten pengawas untuk video ruang ujian";
const SHARE = "Tahu siapa yang perlu dicek lebih dulu: skor per orang, setiap detik, pada video ruang ujian.";

export const metadata: Metadata = {
  metadataBase: new URL("https://spotter-koica.vercel.app"),
  title: TITLE,
  description: "SPOTTER memberi setiap orang di video ruang ujian kotak, nomor, dan skor setiap detik, lalu menunjukkan siapa yang perlu dicek pengawas lebih dulu.",
  openGraph: { title: TITLE, description: SHARE, siteName: "SPOTTER", images: ["/share.jpg"], locale: "id_ID", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: SHARE, images: ["/share.jpg"] },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#f4f6fb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={poppins.className}>
        <a href="#isi" className="skip">Lompat ke isi</a>
        <header className="topbar">
          <div className="wrap">
            <Link href="/" className="brand" aria-label="SPOTTER, beranda">
              <LogoMark />
              SPOTTER
            </Link>
            <Nav />
          </div>
        </header>
        <main id="isi">{children}</main>
        <footer className="footer">
          <div className="wrap">
            <p>
              <strong>Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas.</strong> Tim KOICA, final Data Slayer 4.0.
            </p>
            <p>
              <a className="src" href="https://github.com/veinsan/spotter">Kode sumber</a>
            </p>
            <p>
              Video contoh: ExamCheat-MultiV oleh rimmajeed di{" "}
              <a href="https://www.kaggle.com/datasets/rimmajeed/examcheating-multiv-video-based-dataset">Kaggle</a>, CC BY-SA 4.0, dipotong dan
              diberi kotak, dibagikan dengan lisensi yang sama. Pose: Ultralytics YOLO26 (AGPL-3.0). Encoder: V-JEPA 2 (Meta).
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
