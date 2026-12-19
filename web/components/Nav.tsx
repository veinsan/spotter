"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconArrow } from "./Icons";

export default function Nav() {
  const path = usePathname();
  const home = path === "/";
  return (
    <nav className="topnav" aria-label="Utama">
      {home ? (
        <>
          <a href="#skor" className="hide-sm">Contoh hasil</a>
          <a href="#cara-kerja" className="hide-sm">Cara kerja</a>
          <a href="#batas" className="hide-sm">Batasan</a>
        </>
      ) : (
        <Link href="/" className="hide-sm">Beranda</Link>
      )}
      {path === "/monitoring" ? (
        <a href="#ruang" aria-current="page">Monitoring</a>
      ) : (
        <Link href="/monitoring" className="btn btn-small">
          Buka monitoring <IconArrow size={14} />
        </Link>
      )}
    </nav>
  );
}
