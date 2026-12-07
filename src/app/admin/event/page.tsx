import Link from "next/link";
import { eventStatus } from "@/content/site";
import { requireAdmin } from "@/lib/auth";
import { getAllEvents } from "@/lib/events";
import { rupiah } from "@/lib/format";
import { togglePublishAction } from "@/app/actions";
import { statusBadge } from "@/components/EventCard";
import { quotaFor } from "@/lib/quota";
import { AdminBar } from "../AdminBar";

export const dynamic = "force-dynamic";

export default async function AdminEventList() {
  await requireAdmin();
  const events = await getAllEvents();
  const counts = await Promise.all(events.map(async (e) => (await quotaFor(e)).used));

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-6xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Kelola</p>
            <h1 className="mt-1 text-4xl font-bold">Event</h1>
          </div>
          <Link href="/admin/event/baru" className="btn-primary">+ Tambah event</Link>
        </div>

        {events.length === 0 ? (
          <div className="card mt-6 p-12 text-center">
            <p className="font-display text-2xl font-bold">Belum ada event</p>
            <Link href="/admin/event/baru" className="btn-primary mt-4">+ Buat event pertama</Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {events.map((e, i) => {
              const st = eventStatus(e);
              const filled = Object.values(counts[i]).reduce((a, b) => a + b, 0);
              const quota = e.categories.reduce((a, c) => a + c.quota, 0);
              const draft = e.published === false;
              return (
                <div key={e.slug} className="card flex flex-col gap-4 p-4 md:flex-row md:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div
                      className={`h-16 w-24 shrink-0 rounded-lg bg-cover bg-center ${e.poster ? "" : "bg-kaldera"}`}
                      style={e.poster ? { backgroundImage: `url("${e.poster}")` } : undefined}
                    />
                    <div className="min-w-0">
                      <Link href={`/admin/event/${e.slug}`} className="font-display block text-xl font-bold leading-tight hover:text-ember">{e.title}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {draft ? (
                          <span className="chip bg-ink/10 text-ink/70">Draft (disembunyikan)</span>
                        ) : (
                          <span className={`chip ${statusBadge[st].cls}`}>{statusBadge[st].label}</span>
                        )}
                        <span className="text-sm text-ink/60">{e.dateLabel}</span>
                      </div>
                      <div className="mt-0.5 text-sm text-ink/60">
                        {e.categories.map((c) => `${c.distanceKm}K · ${rupiah(c.price)}`).join(" / ")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-ink/10 pt-3 md:border-0 md:pt-0">
                    <div className="text-sm md:text-right">
                      <span className="font-display text-2xl font-bold">{filled}</span>
                      <span className="text-ink/45"> / {quota} pendaftar</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Link href={`/admin?event=${e.slug}`} className="btn-ghost px-3 py-2 text-xs">Peserta</Link>
                      <Link href={`/admin/hasil?event=${e.slug}`} className="btn-ghost px-3 py-2 text-xs">⏱️ Hasil</Link>
                      <form action={togglePublishAction}>
                        <input type="hidden" name="slug" value={e.slug} />
                        <button className="btn-ghost px-3 py-2 text-xs">{draft ? "Tampilkan" : "Sembunyikan"}</button>
                      </form>
                      <Link href={`/admin/event/${e.slug}`} className="btn-primary px-4 py-2 text-xs">Edit</Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
