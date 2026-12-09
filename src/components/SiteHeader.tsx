import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-navy text-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="font-display text-lg font-bold">
          Czartery <span className="text-[#7fc4ca]">Szatanek</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <a href="tel:[TELEFON]" className="hidden hover:underline sm:inline">[TELEFON]</a>
          <Link href="/jachty" className="hover:underline">Flota</Link>
          <Link href="/#szukaj" className="rounded-lg bg-lake px-3 py-2 font-semibold">Rezerwuj</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-navy text-sm text-white/80">
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-display text-base font-bold text-white">Czartery Szatanek</p>
          <p>Port Bocianie Gniazdo, Ryn</p>
        </div>
        <div>
          <p>Przekazanie jachtu: 17:00–21:00</p>
          <p>Zwrot jachtu: 08:00–11:00</p>
        </div>
        <div>
          <p>[TELEFON] · [E-MAIL]</p>
          <p>[Regulamin i polityka prywatności]</p>
        </div>
      </div>
    </footer>
  );
}
