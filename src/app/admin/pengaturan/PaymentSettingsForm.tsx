"use client";

import { startTransition, useActionState, useState } from "react";
import { savePaymentSettingsAction, type EventFormState } from "@/app/actions";
import type { PaymentInfo } from "@/content/site";
import { PaymentEditor, emptyAccount, type PaymentDraft } from "@/components/PaymentEditor";
import { shrinkImage } from "@/lib/shrink-image";

export function PaymentSettingsForm({ initial, saved }: { initial?: PaymentInfo; saved: boolean }) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(savePaymentSettingsAction, {});
  const [draft, setDraft] = useState<PaymentDraft>({
    accounts: initial?.accounts.length ? initial.accounts : [emptyAccount()],
    qris: initial?.qris ?? "",
    note: initial?.note ?? "",
  });
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);

  async function submit(fd: FormData) {
    setPreparing(true);
    fd.set("data", JSON.stringify(draft));
    if (qrisFile) fd.set("qrisFile", await shrinkImage(qrisFile, 1200));
    setPreparing(false);
    startTransition(() => action(fd));
  }

  return (
    <form action={submit} className="space-y-4">
      {saved && !state.error && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">Rekening tersimpan ✓</p>
      )}
      {state.error && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">
          <p className="font-semibold">{state.error}</p>
          {state.errors?.length ? <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      )}
      <PaymentEditor value={draft} onChange={setDraft} qrisFile={qrisFile} onQrisFile={setQrisFile} />
      <button disabled={pending || preparing} className="btn-primary w-full sm:w-auto sm:px-8">
        {pending || preparing ? "Menyimpan…" : "Simpan rekening"}
      </button>
    </form>
  );
}
