"use client";

import { useActionState } from "react";
import { timingLoginAction, type FormState } from "@/app/actions";

export function TimingLogin({ slug, hasPin }: { slug: string; hasPin: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(timingLoginAction, {});
  if (!hasPin)
    return <p className="mt-4 text-sm text-ink/65">PIN timing belum diatur. Admin bisa mengaturnya di Admin → Event → Edit → Timing.</p>;
  return (
    <form action={action} className="mt-5 space-y-4">
      <input type="hidden" name="slug" value={slug} />
      {state.error && <p role="alert" className="rounded-lg bg-ember/5 px-3 py-2 text-sm text-ember-dark">{state.error}</p>}
      <div>
        <label htmlFor="pin" className="label">PIN petugas</label>
        <input id="pin" name="pin" inputMode="numeric" autoComplete="off" required autoFocus className="input text-center font-mono text-2xl tracking-[0.4em]" />
      </div>
      <button disabled={pending} className="btn-primary w-full py-3">{pending ? "Memeriksa…" : "Masuk"}</button>
    </form>
  );
}
