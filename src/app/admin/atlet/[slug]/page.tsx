import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { altiResultsFor } from "@/lib/athletes";
import { deleteAthleteAction } from "@/app/actions";
import { statusLabelResult } from "@/lib/results";
import { tanggal } from "@/lib/format";
import { AdminBar } from "../../AdminBar";
import { AthleteForm } from "./AthleteForm";

export const dynamic = "force-dynamic";

export default async function AdminAtletDetail({ params, searchParams }: PageProps<"/admin/atlet/[slug]">) {
  await requireAdmin();
  const { slug } = await params;
  const { tersimpan, konfirmasi } = await searchParams;
  const isNew = slug === "baru";
  const athlete = isNew ? null : await db.getAthlete(slug);
  if (!isNew && !athlete) notFound();
  const alti = athlete ? await altiResultsFor(athlete) : [];

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-5xl px-5 py-8">
        <Link href="/admin/atlet" className="text-sm text-ink/60 hover:text-ink">← Daftar atlet</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-4xl font-bold">{isNew ? "Tambah atlet" : athlete!.name}</h1>
          {athlete?.published && (
            <Link href={`/atlet/${athlete.slug}`} target="_blank" className="btn-ghost">Lihat di website ↗</Link>
          )}
        </div>
        {tersimpan === "1" && (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">Data atlet tersimpan ✓</p>
        )}

        {athlete?.pending && (
          <div className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-950 ring-1 ring-sky-200">
            <p className="font-semibold">🆕 Didaftarkan sendiri oleh atlet{athlete.consentAt ? ` · ${tanggal(athlete.consentAt)}` : ""} — sudah setuju profilnya ditampilkan.</p>
            <p className="mt-1">
              Tugas admin: klik <b>Buka profil ITRA ↗</b>, salin halamannya (Pilih semua → Salin), tempel di kotak ITRA lalu klik <b>Baca teks ITRA</b>.
              Cek datanya, centang <b>Tampilkan di website</b>, lalu <b>Simpan</b>.
            </p>
          </div>
        )}

        <div className="mt-6">
          <AthleteForm athlete={athlete} />
        </div>

        {athlete && (
          <>
            <section className="card mt-6 p-6">
              <h2 className="text-2xl font-bold">Hasil di event ALTI</h2>
              <p className="mt-1 text-sm text-ink/60">
                Otomatis dari sistem timing — dicocokkan lewat nomor WA atau nama lengkap saat mendaftar. Tampil setelah hasil event ditampilkan.
              </p>
              {alti.length === 0 ? (
                <p className="mt-3 text-sm text-ink/50">Belum ada hasil event ALTI yang cocok.</p>
              ) : (
                <ul className="mt-3 divide-y divide-ink/10 text-sm">
                  {alti.map((r) => (
                    <li key={`${r.eventSlug}-${r.bib}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <b>{r.eventTitle}</b> <span className="text-ink/55">· {r.category} · BIB {r.bib}{r.date ? ` · ${tanggal(r.date)}` : ""}</span>
                      </span>
                      <span className="font-mono">
                        {statusLabelResult[r.status]} {r.time ?? ""} {r.genderRank ? `· #${r.genderRank} ${athlete.gender === "L" ? "putra" : "putri"}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card mt-6 border-red-200 p-6">
              <h2 className="text-xl font-bold text-red-700">Hapus atlet</h2>
              <p className="mt-1 text-sm text-ink/60">Data atlet dihapus permanen dari database dan website. Hasil lomba di event tidak ikut terhapus.</p>
              <form action={deleteAthleteAction} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="slug" value={athlete.slug} />
                <label className="block">
                  <span className="label">Ketik HAPUS untuk konfirmasi</span>
                  <input name="confirm" autoComplete="off" className={`input w-48 ${konfirmasi ? "border-ember" : ""}`} placeholder="HAPUS" />
                </label>
                <button className="btn bg-red-600 text-white hover:bg-red-700">Hapus permanen</button>
              </form>
              {konfirmasi && <p className="mt-2 text-xs text-ember">Ketik HAPUS (huruf besar) untuk menghapus.</p>}
            </section>
          </>
        )}
      </div>
    </>
  );
}
