import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAthletes } from "@/lib/athletes";
import { byPi, fmtNum, initials, isStale, STALE_DAYS } from "@/lib/athlete";
import { tanggal } from "@/lib/format";
import { AdminBar } from "../AdminBar";
import { CopyLink } from "./CopyLink";

export const dynamic = "force-dynamic";

export default async function AdminAtletPage({ searchParams }: PageProps<"/admin/atlet">) {
  await requireAdmin();
  const { q, dihapus } = await searchParams;
  // kiriman baru dari atlet di paling atas
  const all = (await getAthletes()).sort((a, b) => Number(!!b.pending) - Number(!!a.pending) || byPi(a, b));
  const fresh = all.filter((a) => a.pending).length;
  const query = typeof q === "string" ? q.trim().toLowerCase() : "";
  const list = query
    ? all.filter((a) => [a.name, a.community, a.city, a.itraId ?? ""].some((s) => s.toLowerCase().includes(query)))
    : all;
  const year = String(new Date().getFullYear());
  const stale = all.filter((a) => !a.pending && isStale(a)).length;
  const hidden = all.filter((a) => !a.published).length;

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Database</p>
            <h1 className="mt-1 text-4xl font-bold">Atlet Probolinggo</h1>
            <p className="mt-1 text-ink/60">
              {all.length} atlet · {all.length - hidden} tampil di website{hidden ? ` · ${hidden} disembunyikan` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {all.length > 0 && (
              // file unduhan (CSV), bukan halaman — sengaja pakai <a download>
              <a href="/admin/atlet/export" download className="btn-ghost">⬇ Download Excel</a>
            )}
            <Link href="/admin/atlet/baru" className="btn-primary">+ Tambah atlet</Link>
          </div>
        </div>

        {typeof dihapus === "string" && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">Atlet “{dihapus}” sudah dihapus.</p>
        )}
        {fresh > 0 && (
          <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-950 ring-1 ring-sky-200">
            🆕 <b>{fresh} atlet baru</b> mendaftar sendiri lewat form (baris biru, paling atas). Buka → tempel profil ITRA → centang Tampilkan → Simpan.
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-ink/10">
          <span className="text-ink/60">Link form untuk atlet (bagikan ke grup WA):</span>
          <a href="/atlet/daftar" target="_blank" className="font-mono font-semibold text-ember hover:underline">/atlet/daftar ↗</a>
          <CopyLink path="/atlet/daftar" />
        </div>
        {stale > 0 && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            🟡 {stale} atlet data ITRA-nya belum diperbarui lebih dari {STALE_DAYS} hari (baris kuning). Buka atlet → tempel ulang profil ITRA.
          </p>
        )}

        <form className="mt-6 flex gap-2">
          <input name="q" defaultValue={query} placeholder="Cari nama, komunitas, kota, ITRA ID…" className="input max-w-md" />
          <button className="btn-ghost">Cari</button>
        </form>

        {all.length === 0 ? (
          <div className="card mt-6 p-10 text-center">
            <p className="text-4xl">🏃</p>
            <h2 className="mt-2 text-2xl font-bold">Belum ada atlet</h2>
            <p className="mt-1 text-ink/60">Mulai dengan menambahkan atlet pertama, lalu tempel profil ITRA-nya.</p>
            <Link href="/admin/atlet/baru" className="btn-primary mt-5">+ Tambah atlet</Link>
          </div>
        ) : (
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink/50">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Atlet</th>
                  <th className="px-4 py-3">ITRA ID</th>
                  <th className="px-4 py-3 text-right">Poin ITRA</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3 text-right">Rank Indonesia</th>
                  <th className="px-4 py-3 text-right">Race {year}</th>
                  <th className="px-4 py-3">Update ITRA</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {list.map((a, i) => {
                  const old = isStale(a);
                  const races = a.itra?.results.filter((r) => r.date.startsWith(year)).length ?? 0;
                  return (
                    <tr key={a.slug} className={a.pending ? "bg-sky-50" : old ? "bg-amber-50/70" : "hover:bg-sand/60"}>
                      <td className="px-4 py-3 text-ink/40">{i + 1}</td>
                      <td className="px-4 py-3">
                        <Link href={`/admin/atlet/${a.slug}`} className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-kaldera text-xs font-bold text-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {a.photo ? <img src={a.photo} alt="" className="h-full w-full object-cover" /> : initials(a.name)}
                          </span>
                          <span>
                            <span className="block font-semibold hover:underline">{a.name}</span>
                            <span className="block text-xs text-ink/50">
                              {a.gender === "L" ? "Putra" : "Putri"}
                              {a.community ? ` · ${a.community}` : ""}
                              {a.city ? ` · ${a.city}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{a.itraId ? `ITRA-${a.itraId}` : <span className="text-ink/35">–</span>}</td>
                      <td className="px-4 py-3 text-right font-display text-lg font-bold">{a.itra?.pi ?? <span className="text-ink/35">–</span>}</td>
                      <td className="px-4 py-3">{a.itra?.level ?? <span className="text-ink/35">–</span>}</td>
                      <td className="px-4 py-3 text-right">{a.itra?.rankNational ? fmtNum(a.itra.rankNational.rank) : <span className="text-ink/35">–</span>}</td>
                      <td className="px-4 py-3 text-right">{races || <span className="text-ink/35">0</span>}</td>
                      <td className="px-4 py-3 text-xs">
                        {a.itra?.updatedAt ? tanggal(a.itra.updatedAt, { month: "short" }) : a.itraId ? <span className="text-amber-700">Belum pernah</span> : <span className="text-ink/35">–</span>}
                      </td>
                      <td className="px-4 py-3">
                        {a.pending ? (
                          <span className="chip bg-sky-200 text-sky-950">🆕 Baru dari form</span>
                        ) : (
                          <span className={`chip ${a.published ? "bg-emerald-100 text-emerald-900" : "bg-ink/10 text-ink/60"}`}>
                            {a.published ? "Tampil" : "Disembunyikan"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {list.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-ink/50">Tidak ada atlet yang cocok dengan “{query}”.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
