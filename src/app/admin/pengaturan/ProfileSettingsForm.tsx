"use client";

import { startTransition, useActionState, useState } from "react";
import { saveProfileSettingsAction, type EventFormState } from "@/app/actions";
import type { OrgProfile, PengurusItem } from "@/content/site";
import { shrinkImage } from "@/lib/shrink-image";

type Row = PengurusItem & { key: string; file?: File; preview?: string };
let seq = 0;
const newKey = () => `p${seq++}`;

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

export function ProfileSettingsForm({ initial, saved, example }: { initial: OrgProfile; saved: boolean; example: boolean }) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(saveProfileSettingsAction, {});
  const [c, setC] = useState({
    ...initial.contact,
    whatsapp: example ? "" : initial.contact.whatsappLabel,
  });
  const [rows, setRows] = useState<Row[]>(() => initial.pengurus.map((p) => ({ ...p, key: newKey() })));
  const [about, setAbout] = useState(initial.about);
  const [vision, setVision] = useState(initial.vision);
  const [missions, setMissions] = useState(initial.missions.join("\n"));
  const [preparing, setPreparing] = useState(false);

  const setRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const n = [...r];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  async function submit(fd: FormData) {
    setPreparing(true);
    fd.set(
      "data",
      JSON.stringify({
        contact: c,
        about,
        vision,
        missions: missions.split("\n"),
        pengurus: rows.map(({ name, role, photo }) => ({ name, role, photo })),
      }),
    );
    for (const [i, r] of rows.entries()) if (r.file) fd.set(`pengurusFile${i}`, await shrinkImage(r.file, 600));
    setPreparing(false);
    startTransition(() => action(fd));
  }

  const input = (key: keyof typeof c, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={`c_${key}`} className="label">{label}</label>
      <input id={`c_${key}`} value={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.value })} className="input" {...props} />
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );

  return (
    <form action={submit} className="space-y-6">
      {saved && !state.error && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">Kontak & pengurus tersimpan ✓</p>
      )}
      {state.error && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">
          <p className="font-semibold">{state.error}</p>
          {state.errors?.length ? <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      )}

      <section className="card space-y-4 p-6">
        <h3 className="text-2xl font-bold">Kontak</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("whatsapp", "Nomor WhatsApp admin / panitia", { required: true, inputMode: "tel", placeholder: "0812xxxxxxxx" }, "Tombol “Chat panitia” di website & halaman cek pendaftaran mengarah ke nomor ini.")}
          {input("instagram", "Instagram", { placeholder: "alti_kabupatenprobolinggo" }, "Cukup username, tanpa @.")}
          {input("email", "Email", { type: "email", placeholder: "nama@gmail.com" })}
          {input("strava", "Link Strava Club", { placeholder: "https://www.strava.com/clubs/…" })}
        </div>
        {input("address", "Alamat sekretariat", { placeholder: "mis. Jl. …, Kraksaan" })}
      </section>

      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-2xl font-bold">Pengurus cabang</h3>
            <p className="text-sm text-ink/60">Tampil di halaman Profil, urut dari atas. Foto opsional — kalau kosong tampil inisial nama.</p>
          </div>
          <span className="text-sm text-ink/50">{rows.length} orang</span>
        </div>
        <ul className="space-y-3">
          {rows.map((r, i) => {
            const img = r.preview ?? r.photo;
            return (
              <li key={r.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink/10 bg-sand/60 p-3 sm:flex-nowrap">
                <label className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-kaldera font-display text-lg font-bold text-white" title="Ganti foto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : initials(r.name)}
                  <span className="absolute inset-x-0 bottom-0 bg-ink/55 text-center text-[9px] font-sans font-medium leading-4">FOTO</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setRow(i, { file: f, preview: URL.createObjectURL(f) });
                    }}
                  />
                </label>
                <input value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} placeholder="Nama" aria-label={`Nama pengurus ${i + 1}`} className="input min-w-0 flex-1 basis-40" />
                <input value={r.role} onChange={(e) => setRow(i, { role: e.target.value })} placeholder="Jabatan" aria-label={`Jabatan pengurus ${i + 1}`} className="input min-w-0 flex-1 basis-40" />
                <div className="flex items-center gap-1">
                  {(r.photo || r.file) && (
                    <button type="button" onClick={() => setRow(i, { photo: undefined, file: undefined, preview: undefined })} className="rounded-lg px-2 py-1 text-xs text-ink/55 hover:bg-ink/5">
                      Hapus foto
                    </button>
                  )}
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg px-2 py-1 text-ink/60 hover:bg-ink/5 disabled:opacity-30" aria-label="Naikkan">↑</button>
                  <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="rounded-lg px-2 py-1 text-ink/60 hover:bg-ink/5 disabled:opacity-30" aria-label="Turunkan">↓</button>
                  <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="rounded-lg px-2.5 py-1 text-sm font-medium text-red-600 hover:bg-red-50">Hapus</button>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => setRows((r) => [...r, { name: "", role: "", key: newKey() }])} className="btn-ghost text-sm">
          + Tambah pengurus
        </button>
      </section>

      <section className="card space-y-4 p-6">
        <h3 className="text-2xl font-bold">Tentang, visi & misi</h3>
        <div>
          <label htmlFor="about" className="label">Tentang ALTI Kab. Probolinggo</label>
          <textarea id="about" rows={4} value={about} onChange={(e) => setAbout(e.target.value)} className="input" />
          <p className="mt-1 text-xs text-ink/50">Tampil di beranda & halaman Profil.</p>
        </div>
        <div>
          <label htmlFor="vision" className="label">Visi</label>
          <textarea id="vision" rows={2} value={vision} onChange={(e) => setVision(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="missions" className="label">Misi</label>
          <textarea id="missions" rows={5} value={missions} onChange={(e) => setMissions(e.target.value)} className="input" />
          <p className="mt-1 text-xs text-ink/50">Satu misi per baris.</p>
        </div>
      </section>

      <button disabled={pending || preparing} className="btn-primary w-full sm:w-auto sm:px-8">
        {pending || preparing ? "Menyimpan…" : "Simpan kontak & pengurus"}
      </button>
    </form>
  );
}
