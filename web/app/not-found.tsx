import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Halaman tidak ditemukan | SPOTTER", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="wrap page">
      <h1>Halaman ini tidak ada</h1>
      <p className="muted" style={{ fontSize: 16, maxWidth: "52ch" }}>
        Alamatnya mungkin salah ketik, atau halamannya sudah dipindah. Rekaman ruang ujian yang sudah dianalisis ada di halaman monitoring.
      </p>
      <div className="row">
        <Link href="/monitoring" className="btn">Buka monitoring</Link>
        <Link href="/" className="btn btn-secondary">Kembali ke beranda</Link>
      </div>
    </section>
  );
}
