import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { AdminBar } from "../../AdminBar";
import { EventForm } from "../EventForm";
import { DeleteEvent } from "./DeleteEvent";

export const dynamic = "force-dynamic";

export default async function EditEventPage({ params, searchParams }: PageProps<"/admin/event/[slug]">) {
  await requireAdmin();
  const { slug } = await params;
  const { baru, tersimpan } = await searchParams;
  const event = await getEventBySlug(slug, true);
  if (!event) notFound();
  const regs = await db.list(slug);
  const locked = [...new Set(regs.map((r) => r.category_id))];

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-4xl px-5 pt-8">
        <Link href="/admin/event" className="text-sm text-ink/60 hover:text-ink">← Daftar event</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-4xl font-bold">Edit event</h1>
          <div className="flex gap-2">
            <Link href={`/admin?event=${slug}`} className="btn-ghost py-2 text-sm">Lihat peserta ({regs.length})</Link>
            <Link href={`/event/${slug}`} target="_blank" className="btn-ghost py-2 text-sm">Buka di website ↗</Link>
          </div>
        </div>
        {baru && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            Event berhasil dibuat 🎉 {event.published === false ? "Event masih draft — centang \"Tampilkan di website\" kalau sudah siap." : "Event sudah tampil di website."}
          </div>
        )}
        {tersimpan && !baru && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            Perubahan tersimpan ✓{" "}
            <Link href={`/event/${slug}`} target="_blank" className="font-semibold underline">Lihat di website</Link>
          </div>
        )}
        <div className="mt-6">
          <EventForm key={JSON.stringify(event)} event={event} lockedCategoryIds={locked} />
        </div>
        <div className="mb-10 mt-8">
          <DeleteEvent slug={slug} title={event.title} registrations={regs.length} />
        </div>
      </div>
    </>
  );
}
