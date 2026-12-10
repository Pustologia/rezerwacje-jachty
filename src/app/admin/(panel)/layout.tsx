import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../actions";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel rezerwacji" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="min-h-dvh bg-[#f4f6f8] pb-20 md:pb-0">
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <Link href="/admin" className="font-display font-bold">Rezerwacje</Link>
          <div className="hidden md:block"><AdminNav role={s.role} variant="top" /></div>
          <form action={logoutAction}><button className="text-sm text-white/70 hover:text-white">{s.name} · wyloguj</button></form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4">{children}</div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden"><AdminNav role={s.role} variant="bottom" /></div>
    </div>
  );
}
