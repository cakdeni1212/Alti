"use client";

import { useActionState, useState } from "react";
import { deleteRegistrationAction } from "@/app/actions";

export function DeleteRegistration({ code, name, bib }: { code: string; name: string; bib: string | null }) {
  const [state, action, pending] = useActionState(deleteRegistrationAction, {});
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-full text-right text-sm font-medium text-red-600 hover:underline">
        Hapus data peserta
      </button>
    );

  return (
    <section className="rounded-2xl border border-red-200 bg-red-50/60 p-5">
      <h2 className="text-lg font-bold text-red-800">Hapus {name}?</h2>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-red-900/80">
        <li>Data pendaftaran &amp; bukti transfer dihapus permanen</li>
        {bib && <li>BIB {bib} dan catatan waktunya ikut dihapus</li>}
        <li>Slot kuota kembali tersedia</li>
        <li className="font-semibold">Tidak bisa dikembalikan</li>
      </ul>
      {state.error && <p className="mt-2 text-sm font-medium text-red-700">{state.error}</p>}
      <form action={action} className="mt-3 space-y-2">
        <input type="hidden" name="code" value={code} />
        <label className="block text-sm">
          Ketik <b>HAPUS</b> untuk konfirmasi
          <input name="confirm" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} className="input mt-1" autoComplete="off" />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={() => { setOpen(false); setTyped(""); }} className="btn-ghost flex-1">Batal</button>
          <button disabled={typed !== "HAPUS" || pending} className="btn flex-1 bg-red-600 text-white hover:bg-red-700 disabled:opacity-40">
            {pending ? "Menghapus…" : "Hapus permanen"}
          </button>
        </div>
      </form>
    </section>
  );
}
