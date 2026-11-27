"use client";

import { useActionState, useState } from "react";
import { deleteEventAction, type EventFormState } from "@/app/actions";

export function DeleteEvent({ slug, title, registrations }: { slug: string; title: string; registrations: number }) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(deleteEventAction, {});
  const [confirm, setConfirm] = useState(false);

  return (
    <section className="rounded-2xl border border-red-200 bg-red-50/50 p-6">
      <h2 className="text-xl font-bold text-red-800">Hapus event</h2>
      {registrations > 0 ? (
        <p className="mt-1 text-sm text-red-900/80">
          Event ini sudah punya {registrations} pendaftar, jadi tidak bisa dihapus. Kalau tidak ingin tampil lagi, hilangkan centang
          &quot;Tampilkan di website&quot; lalu simpan.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-red-900/80">Event &quot;{title}&quot; akan dihapus permanen dan tidak bisa dikembalikan.</p>
          {state.error && <p className="mt-2 text-sm font-medium text-red-700">{state.error}</p>}
          <form action={action} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="slug" value={slug} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="h-4 w-4 accent-red-600" />
              Saya yakin ingin menghapus event ini
            </label>
            <button disabled={!confirm || pending} className="btn bg-red-600 text-white hover:bg-red-700">
              {pending ? "Menghapus…" : "Hapus permanen"}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
