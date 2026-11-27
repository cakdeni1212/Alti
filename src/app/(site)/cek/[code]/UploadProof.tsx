"use client";

import { useActionState, useState } from "react";
import { uploadProofAction, type FormState } from "@/app/actions";

export function UploadProof({ code }: { code: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(uploadProofAction, {});
  const [name, setName] = useState("");
  const [tooBig, setTooBig] = useState(false);

  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="code" value={code} />
      <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/15 bg-sand/60 px-4 py-6 text-center text-sm transition hover:border-dusk/50">
        <span className="text-2xl">📎</span>
        <span className="font-medium">{name || "Pilih file bukti transfer"}</span>
        <span className="text-xs text-ink/50">Ketuk untuk memilih</span>
        <input
          type="file"
          name="proof"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setName(f?.name ?? "");
            setTooBig(Boolean(f && f.size > 5 * 1024 * 1024));
          }}
        />
      </label>
      {tooBig && <p className="text-xs text-ember">File lebih dari 5 MB. Kompres atau pakai screenshot.</p>}
      {state.error && <p role="alert" className="text-sm text-ember">{state.error}</p>}
      {state.ok && <p className="text-sm text-emerald-700">Bukti transfer berhasil diupload ✓</p>}
      <button disabled={pending || tooBig} className="btn-primary w-full py-3">
        {pending ? "Mengupload…" : "Upload bukti"}
      </button>
    </form>
  );
}
