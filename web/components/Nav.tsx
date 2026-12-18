"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", name: "Beranda" },
  { href: "/analisis", name: "Analisis" },
  { href: "/label", name: "Label" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className={path === i.href ? "active" : undefined}>
          {i.name}
        </Link>
      ))}
    </nav>
  );
}
