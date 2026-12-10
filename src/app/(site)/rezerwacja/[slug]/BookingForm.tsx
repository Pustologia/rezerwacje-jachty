"use client";

import { useActionState, useState } from "react";
import { submitBooking, type FormState } from "./actions";
import { pln } from "@/lib/domain/pricing";

interface AddonView { id: string; name: string; pricing: string; price: number | null; mandatory: boolean; total: number }

export function BookingForm(props: {
  yachtTypeId: string; start: string; end: string; maxPeople: number; base: number; addons: AddonView[]; advancePercent: number; licenseRequired: boolean; defaultPeople?: number;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitBooking, {});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const total = props.base + props.addons.filter((a) => !a.mandatory && picked.has(a.id)).reduce((s, a) => s + a.total, 0);
  const fe = state.fieldErrors ?? {};
  const err = (k: string) => fe[k] && <p className="mt-1 text-sm text-option">{fe[k]}</p>;

  return (
    <form action={action} className="grid gap-6">
      <input type="hidden" name="yachtTypeId" value={props.yachtTypeId} />
      <input type="hidden" name="start" value={props.start} />
      <input type="hidden" name="end" value={props.end} />

      <fieldset className="card grid gap-3 p-4">
        <legend className="px-1 font-display text-lg font-bold">Dodatki</legend>
        {props.addons.map((a) => (
          <label key={a.id} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name={a.mandatory ? undefined : "addon"} value={a.id} className="size-5 accent-lake"
              checked={a.mandatory || picked.has(a.id)} disabled={a.mandatory}
              onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(a.id); else n.delete(a.id); return n; })} />
            <span className="flex-1">{a.name}{a.mandatory && <span className="text-muted"> (obowiązkowe)</span>}</span>
            <span className="text-sm font-semibold">{a.pricing === "ON_REQUEST" ? "do ustalenia" : pln(a.total)}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="card grid gap-3 p-4 sm:grid-cols-2">
        <legend className="px-1 font-display text-lg font-bold">Twoje dane</legend>
        <div><label className="label" htmlFor="firstName">Imię</label><input id="firstName" name="firstName" className="field" autoComplete="given-name" required />{err("firstName")}</div>
        <div><label className="label" htmlFor="lastName">Nazwisko</label><input id="lastName" name="lastName" className="field" autoComplete="family-name" required />{err("lastName")}</div>
        <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" className="field" autoComplete="email" required />{err("email")}</div>
        <div><label className="label" htmlFor="phone">Telefon</label><input id="phone" name="phone" type="tel" className="field" autoComplete="tel" required />{err("phone")}</div>
        <div><label className="label" htmlFor="people">Liczba osób</label>
          <select id="people" name="people" className="field" defaultValue={Math.min(props.defaultPeople ?? 4, props.maxPeople)}>
            {Array.from({ length: props.maxPeople }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="licenseNumber">Nr patentu {props.licenseRequired ? "(żeglarz jachtowy)" : "(opcjonalnie)"}</label><input id="licenseNumber" name="licenseNumber" className="field" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="address">Adres (do umowy)</label><input id="address" name="address" className="field" autoComplete="street-address" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="notes">Uwagi</label><textarea id="notes" name="notes" rows={2} className="field" /></div>
      </fieldset>

      <div className="card grid gap-3 p-4">
        <label className="flex items-start gap-3"><input type="checkbox" name="terms" className="mt-1 size-5 accent-lake" required />
          <span className="text-sm">Akceptuję <a href="#" className="text-lake underline">warunki umowy czarteru i regulamin</a> [PLACEHOLDER] oraz politykę prywatności.</span></label>
        {err("terms")}
        <label className="flex items-start gap-3"><input type="checkbox" name="marketing" className="mt-1 size-5 accent-lake" />
          <span className="text-sm text-muted">Chcę dostawać oferty first minute (opcjonalnie).</span></label>
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-white/95 p-4 backdrop-blur sm:static sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex items-end justify-between">
          <span className="text-sm text-muted">Razem do zapłaty</span>
          <span className="font-display text-2xl font-bold">{pln(total)}</span>
        </div>
        <p className="mt-1 text-xs text-muted">Teraz nic nie płacisz. Trzymamy termin 48 h na wpłatę zaliczki ({props.advancePercent}% [PLACEHOLDER]).</p>
        {state.error && <p role="alert" className="mt-3 rounded-lg bg-option-50 p-3 text-sm text-option">{state.error}</p>}
        <button className="btn-primary mt-3 w-full" disabled={pending}>{pending ? "Rezerwuję…" : "Rezerwuję termin"}</button>
      </div>
    </form>
  );
}
