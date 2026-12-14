"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Dziś", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/admin/jachty", label: "Jachty", icon: "M12 3v14M12 4l7 11h-7M4 18h16l-2 3H6z" },
  { href: "/admin/kalendarz", label: "Kalendarz", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/admin/rezerwacje", label: "Rezerwacje", icon: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" },
  { href: "/admin/klienci", label: "Klienci", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6" },
  { href: "/admin/dashboard", label: "Raporty", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2", owner: true },
  { href: "/admin/poczta", label: "Poczta", icon: "M3 6h18v12H3zM3 6l9 7 9-7", top: true },
];

export function AdminNav({ role, variant }: { role: "OWNER" | "STAFF"; variant: "top" | "bottom" }) {
  const path = usePathname();
  const items = ITEMS.filter((i) => (!i.owner || role === "OWNER") && (variant === "top" || !i.top));
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  if (variant === "top") {
    return (
      <nav className="flex gap-1 text-sm">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={`rounded-md px-3 py-2 ${active(i.href) ? "bg-white/15" : "text-white/75 hover:text-white"}`}>{i.label}</Link>
        ))}
      </nav>
    );
  }
  return (
    <nav className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${active(i.href) ? "text-lake" : "text-muted"}`}>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={i.icon} /></svg>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
