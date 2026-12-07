"use client";

import { startTransition, useActionState, useState } from "react";
import { submitAthleteAction, type AthleteSignupState } from "@/app/actions";
import { shrinkImage } from "@/lib/shrink-image";
import { initials } from "@/lib/athlete";

export function AthleteSignupForm() {
  const [state, action, pending] = useActionState<AthleteSignupState, FormData>(submitAthleteAction, {});
  const v = state.values ?? {};
  const [photo, setPhoto] = useState<File | null>(null);
  const [name, setName] = useState(v.name ?? "");
  const [preparing, setPreparing] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("photoFile");
    if (photo) {
      setPreparing(true);
      fd.set("photoFile", await shrinkImage(photo, 800));
      setPreparing(false);
    }
    startTransition(() => action(fd));
  }
  const busy = pending || preparing;

  return (
    <form onSubmit={submit} className="card space-y-5 p-6 md:p-8">
      {/* jebakan bot: disembunyikan dari manusia */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <div className="flex items-center gap-4">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-kaldera font-display text-2xl font-bold text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={URL.createObjectURL(photo)} alt="" className="h-full w-full object-cover" /> : initials(name || "?")}
        </span>
        <label className="btn-ghost cursor-pointer">
          {photo ? "Ganti foto" : "Upload foto (opsional)"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
      </div>

      <Field label="Nama lengkap *">
        <input name="name" required maxLength={80} defaultValue={v.name} onChange={(e) => setName(e.target.value)} className="input" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jenis kelamin *">
          <select name="gender" required defaultValue={v.gender ?? ""} className="input">
            <option value="">Pilih…</option>
            <option value="L">Putra</option>
            <option value="P">Putri</option>
          </select>
        </Field>
        <Field label="Tahun lahir">
          <input name="birthYear" inputMode="numeric" maxLength={4} placeholder="mis. 1995" defaultValue={v.birthYear} className="input" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kecamatan / kota *">
          <input name="city" required maxLength={80} placeholder="mis. Kraksaan" defaultValue={v.city} className="input" />
        </Field>
        <Field label="Komunitas / klub">
          <input name="community" maxLength={80} placeholder="mis. Kraksaan Runners" defaultValue={v.community} className="input" />
        </Field>
      </div>

      <Field
        label="ITRA ID *"
        hint={
          <>
            Cara cari: buka <a href="https://itra.run/Runners/FindARunner" target="_blank" rel="noreferrer" className="underline">itra.run → Find a Runner</a>, ketik namamu, buka profil — ITRA ID ada di bawah nama (mis. ITRA-2485569).
          </>
        }
      >
        <input name="itraId" required maxLength={20} placeholder="mis. ITRA-2485569" defaultValue={v.itraId} className="input font-mono" />
      </Field>

      <Field label="Nomor WhatsApp *" hint="Tidak ditampilkan di website. Untuk dihubungi pengurus & mencocokkan hasil lomba event ALTI.">
        <input name="phone" required inputMode="tel" maxLength={20} placeholder="08xxxxxxxxxx" defaultValue={v.phone} className="input" />
      </Field>

      <Field label="Bio singkat (opsional)">
        <textarea name="bio" rows={3} maxLength={1000} placeholder="mis. Spesialis ultra 50K+, juara 1 Alas Semeru 2026." defaultValue={v.bio} className="input" />
      </Field>

      <label className="flex items-start gap-3 rounded-xl bg-sand/70 p-4 text-sm">
        <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 accent-ember" />
        <span>
          Saya setuju nama, foto, kecamatan, komunitas, serta poin & riwayat race ITRA saya <b>ditampilkan di website ALTI Probolinggo</b>. Nomor WhatsApp tidak ditampilkan.
        </span>
      </label>

      {state.error && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900 ring-1 ring-red-200">
          <p className="font-semibold">{state.error}</p>
          {state.errors && <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      <button disabled={busy} className="btn-primary w-full py-3 text-base disabled:opacity-60">
        {busy ? "Mengirim…" : "Kirim data atlet"}
      </button>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}
