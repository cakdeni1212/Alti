"use client";

import { useActionState } from "react";
import { loginAction, type FormState } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="mt-5 space-y-4">
      {state.error && <p role="alert" className="rounded-lg bg-ember/5 px-3 py-2 text-sm text-ember-dark">{state.error}</p>}
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" required autoFocus className="input" autoComplete="current-password" />
      </div>
      <button disabled={pending} className="btn-primary w-full py-3">{pending ? "Masuk…" : "Masuk"}</button>
    </form>
  );
}
