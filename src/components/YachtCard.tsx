import Image from "next/image";
import Link from "next/link";
import type { YachtType } from "@prisma/client";
import { pln } from "@/lib/domain/pricing";
import { plural } from "@/lib/domain/yacht-specs";

export function YachtSilhouette({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true" className={className} preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="100" fill="#e7f3f4" />
      <path d="M0 78 Q40 72 80 78 T160 78 V100 H0Z" fill="#b9dde0" />
      <path d="M78 14v56H36z" fill="#10253D" />
      <path d="M84 24v46h30z" fill="#0B6B74" />
      <path d="M30 72h100l-10 12H42z" fill="#10253D" />
    </svg>
  );
}

/** Pojemność: najważniejsza informacja przy wyborze jachtu, dlatego zawsze na wierzchu. */
export function Capacity({ type, size = "sm" }: { type: Pick<YachtType, "maxPeople" | "berths">; size?: "sm" | "lg" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-navy font-semibold text-white ${size === "lg" ? "px-3 py-1.5 text-base" : "px-2.5 py-1 text-sm"}`}>
      <svg viewBox="0 0 24 24" className={size === "lg" ? "size-5" : "size-4"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M19 15c2 .6 3 2.4 3 5" />
      </svg>
      do {type.maxPeople} osób
      <span className="font-normal text-white/70">· {type.berths} koi</span>
    </span>
  );
}

/** Zdjęcie typu jachtu (albo sylwetka, gdy zdjęcia jeszcze nie ma). Rodzic ustala rozmiar i `relative`. */
export function YachtPhoto({ type, sizes, preload }: { type: Pick<YachtType, "photo" | "model">; sizes: string; preload?: boolean }) {
  return type.photo ? (
    <Image src={type.photo} alt={type.model} fill sizes={sizes} preload={preload} className="object-cover" />
  ) : (
    <YachtSilhouette className="absolute inset-0 size-full" />
  );
}

export function YachtCard({ type, priceLabel, priceNote, href, extra, units }: { type: YachtType; priceLabel: string; priceNote?: string; href: string; extra?: React.ReactNode; units?: number }) {
  return (
    <Link href={href} className="card group flex overflow-hidden transition hover:shadow-md sm:flex-col">
      <div className="relative w-28 shrink-0 sm:aspect-[16/9] sm:w-full">
        <YachtPhoto type={type} sizes="(max-width: 640px) 112px, (max-width: 1024px) 50vw, 33vw" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <h3 className="text-base leading-tight font-bold group-hover:text-lake sm:text-lg">
          {type.model} <span className="font-normal text-muted">· {type.yearLabel}</span>
        </h3>
        <div><Capacity type={type} /></div>
        {type.lead && <p className="hidden text-sm text-muted sm:line-clamp-2">{type.lead}</p>}
        <p className="text-xs text-muted">
          {type.category === "MOTOR" ? "motorowy" : "żaglowy"}{type.licenseRequired ? " · patent wymagany" : " · bez patentu"}
          {units ? ` · ${units} ${plural(units, "jacht", "jachty", "jachtów")} we flocie` : ""}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <span className="text-xs font-semibold text-option">{extra}</span>
          <span className="text-right">
            <span className="block font-display text-lg leading-tight font-bold text-navy">{priceLabel}</span>
            {priceNote && <span className="block text-xs text-muted">{priceNote}</span>}
          </span>
        </div>
      </div>
    </Link>
  );
}

export const fromPrice = (min: number) => `od ${pln(min)}`;
