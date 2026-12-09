"use client";

import { useActionState } from "react";
import { loginAction, type ActionState } from "../actions";

export default function Login() {
  const [state, action, pending] = useActionState<ActionState, FormData>(loginAction, {});
  return (
    <main className="grid min-h-dvh place-items-center bg-navy px-4">
      <form action={action} className="card w-full max-w-sm p-6">
        <h1 className="text-xl font-bold">Panel rezerwacji</h1>
        <p className="mt-1 text-sm text-muted">Czartery Szatanek</p>
        <label className="label mt-5" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" className="field" required />
        <label className="label mt-3" htmlFor="password">Hasło</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" required />
        {state.error && <p role="alert" className="mt-3 text-sm text-option">{state.error}</p>}
        <button className="btn-dark mt-5 w-full" disabled={pending}>Zaloguj</button>
      </form>
    </main>
  );
}
