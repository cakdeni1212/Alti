"use client";

import { useActionState } from "react";
import { lookupAction, type FormState } from "@/app/actions";

export function LookupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(lookupAction, {});
  return (
    <form action={action} className="card space-y-4 p-6" key={JSON.stringify(state.values ?? {})}>
      {state.error && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">{state.error}</div>
      )}
      <div>
        <label htmlFor="code" className="label">Kode registrasi</label>
        <input id="code" name="code" required defaultValue={state.values?.code} placeholder="KB-XXXXXX" className="input font-mono uppercase" />
      </div>
      <div>
        <label htmlFor="phone" className="label">Nomor WhatsApp saat daftar</label>
        <input id="phone" name="phone" required defaultValue={state.values?.phone} inputMode="tel" placeholder="08xxxxxxxxxx" className="input" />
      </div>
      <button disabled={pending} className="btn-primary w-full py-3">{pending ? "Mencari…" : "Cek status"}</button>
    </form>
  );
}
