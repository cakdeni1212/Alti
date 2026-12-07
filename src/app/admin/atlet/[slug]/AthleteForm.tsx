"use client";

import { startTransition, useActionState, useState } from "react";
import { saveAthleteAction, type AthleteFormState } from "@/app/actions";
import { fmtNum, initials, itraUrl, type Athlete, type ItraData } from "@/lib/athlete";
import { mergeResults, parseItraText } from "@/lib/itra-parse";
import { shrinkImage } from "@/lib/shrink-image";
import { tanggal } from "@/lib/format";

type Draft = {
  name: string;
  gender: "L" | "P" | "";
  birthYear: string;
  city: string;
  community: string;
  bio: string;
  photo: string;
  itraId: string;
  phone: string;
  note: string;
  published: boolean;
};

const emptyItra = (): ItraData => ({ results: [] });

export function AthleteForm({ athlete }: { athlete: Athlete | null }) {
  const [state, action, pending] = useActionState<AthleteFormState, FormData>(saveAthleteAction, {});
  const [f, setF] = useState<Draft>({
    name: athlete?.name ?? "",
    gender: athlete?.gender ?? "",
    birthYear: athlete?.birthYear ? String(athlete.birthYear) : "",
    city: athlete?.city ?? "",
    community: athlete?.community ?? "",
    bio: athlete?.bio ?? "",
    photo: athlete?.photo ?? "",
    itraId: athlete?.itraId ?? "",
    phone: athlete?.phone ?? "",
    note: athlete?.note ?? "",
    published: athlete?.published ?? false,
  });
  const [itra, setItra] = useState<ItraData>(athlete?.itra ?? emptyItra());
  const [touched, setTouched] = useState(false);
  const [paste, setPaste] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string; warn?: string } | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setF((p) => ({ ...p, [k]: v }));
  const setI = (patch: Partial<ItraData>) => {
    setItra((p) => ({ ...p, ...patch }));
    setTouched(true);
  };

  function readPaste() {
    const p = parseItraText(paste);
    if (!p.found.length) {
      setFeedback({
        ok: false,
        msg: "Tidak ada data ITRA yang terbaca. Pastikan menyalin halaman profil ITRA (bahasa Inggris / EN) dengan Pilih semua → Salin.",
      });
      return;
    }
    const cleanId = f.itraId.replace(/^ITRA-?/i, "");
    const warn = p.itraId && cleanId && p.itraId !== cleanId ? `Perhatian: teks ini milik ITRA-${p.itraId}, bukan ITRA-${cleanId}. Cek lagi sebelum simpan.` : undefined;
    setF((d) => ({
      ...d,
      itraId: d.itraId || p.itraId || "",
      name: d.name || toTitle(p.name ?? ""),
      gender: d.gender || p.gender || "",
    }));
    setItra((old) => ({ ...old, ...p.data, results: mergeResults(old.results, p.results) }));
    setTouched(true);
    setPaste("");
    setFeedback({ ok: true, msg: `Terbaca: ${p.found.join(", ")}. Cek hasilnya di bawah, lalu klik Simpan.`, warn });
  }

  async function submit(fd: FormData) {
    setPreparing(true);
    fd.set("data", JSON.stringify({ ...f, originalSlug: athlete?.slug, itra, itraTouched: touched }));
    if (photoFile) fd.set("photoFile", await shrinkImage(photoFile, 800));
    setPreparing(false);
    startTransition(() => action(fd));
  }

  const photoPreview = photoFile ? URL.createObjectURL(photoFile) : f.photo;
  const id = f.itraId.replace(/^ITRA-?/i, "");

  return (
    <form action={submit} className="space-y-6 pb-24">
      {state.error && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">
          <p className="font-semibold">{state.error}</p>
          {state.errors?.length ? <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      )}

      {/* DATA DIRI */}
      <section className="card space-y-4 p-6">
        <h2 className="text-2xl font-bold">Data atlet</h2>
        <div className="flex items-center gap-4">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-kaldera font-display text-2xl font-bold text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photoPreview ? <img src={photoPreview} alt="" className="h-full w-full object-cover" /> : initials(f.name)}
          </span>
          <div className="flex flex-col gap-1 text-sm">
            <label className="btn-ghost cursor-pointer py-1.5">
              {photoPreview ? "Ganti foto" : "Upload foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
            </label>
            {photoPreview && (
              <button type="button" onClick={() => { set("photo", ""); setPhotoFile(null); }} className="text-left text-xs text-red-600 hover:underline">
                Hapus foto
              </button>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap *">
            <input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={80} />
          </Field>
          <Field label="Jenis kelamin *">
            <select className="input" value={f.gender} onChange={(e) => set("gender", e.target.value as Draft["gender"])}>
              <option value="">Pilih…</option>
              <option value="L">Putra</option>
              <option value="P">Putri</option>
            </select>
          </Field>
          <Field label="Tahun lahir">
            <input className="input" inputMode="numeric" maxLength={4} value={f.birthYear} onChange={(e) => set("birthYear", e.target.value.replace(/\D/g, ""))} placeholder="mis. 1995" />
          </Field>
          <Field label="Kecamatan / kota">
            <input className="input" value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="mis. Kraksaan" maxLength={80} />
          </Field>
          <Field label="Komunitas / klub">
            <input className="input" value={f.community} onChange={(e) => set("community", e.target.value)} placeholder="mis. Kraksaan Runners" maxLength={80} />
          </Field>
        </div>
        <Field label="Bio singkat (opsional)">
          <textarea className="input" rows={2} value={f.bio} onChange={(e) => set("bio", e.target.value)} maxLength={1000} placeholder="mis. Spesialis ultra 50K+, juara 1 Alas Semeru 2026." />
        </Field>
        <label className="flex items-start gap-3 rounded-xl bg-sand/60 p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.published} onChange={(e) => set("published", e.target.checked)} />
          <span>
            <b>Tampilkan di website</b>
            <br />
            <span className="text-ink/55">Centang setelah atlet setuju profilnya dipajang di halaman publik.</span>
          </span>
        </label>
      </section>

      {/* ITRA */}
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl font-bold">Data ITRA</h2>
          {itra.updatedAt && <span className="text-xs text-ink/50">Terakhir diperbarui {tanggal(itra.updatedAt)}</span>}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="ITRA ID">
            <input className="input font-mono" value={f.itraId} onChange={(e) => set("itraId", e.target.value.trim())} placeholder="mis. 2485569 atau ITRA-2485569" maxLength={20} />
          </Field>
          {/^\d{3,10}$/.test(id) && (
            <a href={itraUrl(id)} target="_blank" rel="noreferrer" className="btn-ghost">Buka profil ITRA ↗</a>
          )}
        </div>

        <div className="rounded-xl border-2 border-dashed border-ink/15 p-4">
          <p className="font-semibold">📋 Tempel dari ITRA</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-ink/65">
            <li>Klik <b>Buka profil ITRA</b> (bahasa EN). Kalau ada kotak verifikasi, selesaikan dulu.</li>
            <li>Tekan <b>Pilih semua → Salin</b> (laptop: Ctrl/Cmd + A lalu Ctrl/Cmd + C).</li>
            <li>Tempel di kotak ini lalu klik <b>Baca</b>. Tab <i>Overview</i> berisi poin &amp; peringkat; tab <i>Results</i> berisi semua race — boleh tempel keduanya bergantian.</li>
          </ol>
          <textarea
            className="input mt-3 font-mono text-xs"
            rows={4}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder="Tempel teks profil ITRA di sini…"
          />
          <button type="button" onClick={readPaste} disabled={!paste.trim()} className="btn-primary mt-2">Baca teks ITRA</button>
          {feedback && (
            <div className={`mt-3 rounded-lg px-3 py-2 text-sm ${feedback.ok ? "bg-emerald-50 text-emerald-900" : "bg-ember/10 text-ember-dark"}`}>
              {feedback.msg}
              {feedback.warn && <p className="mt-1 font-semibold text-amber-800">⚠️ {feedback.warn}</p>}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Poin ITRA (PI)">
            <input className="input" inputMode="numeric" value={itra.pi ?? ""} onChange={(e) => setI({ pi: e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 4)) : undefined })} placeholder="mis. 690" />
          </Field>
          <Field label="Level">
            <input className="input" value={itra.level ?? ""} onChange={(e) => setI({ level: e.target.value || undefined })} placeholder="mis. Advanced 2" maxLength={40} />
          </Field>
          <Field label="Rank Indonesia">
            <input
              className="input"
              inputMode="numeric"
              value={itra.rankNational?.rank ?? ""}
              onChange={(e) => {
                const v = Number(e.target.value.replace(/\D/g, ""));
                setI({ rankNational: v ? { ...itra.rankNational, rank: v } : undefined });
              }}
              placeholder="mis. 41"
            />
          </Field>
          <Field label="Top dunia (%)">
            <input
              className="input"
              inputMode="decimal"
              value={itra.worldTop ?? ""}
              onChange={(e) => setI({ worldTop: e.target.value ? Number(e.target.value.replace(",", ".")) || undefined : undefined })}
              placeholder="mis. 1.22"
            />
          </Field>
        </div>
        {(itra.finishedRaces !== undefined || itra.rankWorld || itra.rankContinent) && (
          <p className="text-sm text-ink/60">
            {itra.finishedRaces !== undefined && <>Race finish <b>{itra.finishedRaces}</b> · </>}
            {itra.totalDistanceKm !== undefined && <>{fmtNum(itra.totalDistanceKm)} km · </>}
            {itra.totalElevationM !== undefined && <>+{fmtNum(itra.totalElevationM)} m · </>}
            {itra.rankWorld && <>Rank dunia {fmtNum(itra.rankWorld.rank)} · </>}
            {itra.rankContinent && <>Rank {itra.rankContinent.name ?? "benua"} {fmtNum(itra.rankContinent.rank)}</>}
          </p>
        )}

        <div>
          <div className="flex items-end justify-between">
            <span className="label mb-0">Riwayat race ITRA ({itra.results.length})</span>
            {itra.results.length > 0 && (
              <button type="button" onClick={() => setI({ results: [] })} className="text-xs text-red-600 hover:underline">Kosongkan semua</button>
            )}
          </div>
          {itra.results.length === 0 ? (
            <p className="mt-2 text-sm text-ink/45">Belum ada — tempel profil ITRA untuk mengisi otomatis.</p>
          ) : (
            <div className="mt-2 max-h-96 overflow-auto rounded-xl border border-ink/10">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-sand text-left text-xs uppercase tracking-wide text-ink/50">
                  <tr>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Race</th>
                    <th className="px-3 py-2 text-right">Jarak</th>
                    <th className="px-3 py-2 text-right">Rank</th>
                    <th className="px-3 py-2 text-right">Waktu</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/5">
                  {itra.results.map((r, i) => (
                    <tr key={`${r.date}-${r.race}`}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{r.date}</td>
                      <td className="px-3 py-2">{r.race}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-xs">
                        {r.distanceKm !== undefined ? `${r.distanceKm} km` : "–"}
                        {r.elevationM !== undefined ? ` · +${fmtNum(r.elevationM)}` : ""}
                      </td>
                      <td className="px-3 py-2 text-right">{r.genderRank ?? (r.dnf ? "DNF" : "–")}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs">{r.time ?? "–"}</td>
                      <td className="px-2 py-2 text-right">
                        <button type="button" onClick={() => setI({ results: itra.results.filter((_, j) => j !== i) })} className="text-xs text-red-600 hover:underline" aria-label={`Hapus ${r.race}`}>
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* PRIVAT */}
      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-2xl font-bold">Khusus admin</h2>
          <p className="text-sm text-ink/55">Tidak pernah tampil di website.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nomor WhatsApp" hint="Dipakai untuk menyambungkan hasil lomba event ALTI (nomor yang dipakai saat daftar).">
            <input className="input" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="08xxxxxxxxxx" maxLength={30} />
          </Field>
          <Field label="Catatan admin">
            <textarea className="input" rows={2} value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={1000} />
          </Field>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3">
          <span className="text-xs text-ink/50">{touched ? "Data ITRA berubah — jangan lupa simpan." : ""}</span>
          <button disabled={pending || preparing} className="btn-primary px-8">
            {pending || preparing ? "Menyimpan…" : athlete ? "Simpan perubahan" : "Simpan atlet"}
          </button>
        </div>
      </div>
    </form>
  );
}

function toTitle(s: string) {
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}
