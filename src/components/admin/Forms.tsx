"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/admin/actions";

/** Formularz z komunikatem o wyniku akcji serwerowej. */
export function ActionForm({ action, children, className, submit, danger }: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>; children: React.ReactNode; className?: string; submit: string; danger?: boolean;
}) {
  const [state, act, pending] = useActionState(action, {});
  return (
    <form action={act} className={className}>
      {children}
      {state.error && <p role="alert" className="rounded-lg bg-option-50 p-3 text-sm text-option">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-lg bg-lake-50 p-3 text-sm text-lake">{state.ok}</p>}
      <button className={danger ? "btn-ghost text-option" : "btn-primary"} disabled={pending}>{pending ? "Zapisuję…" : submit}</button>
    </form>
  );
}
