import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { BibQr } from "@/components/BibQr";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

/** Halaman cetak BIB + QR untuk semua peserta lunas */
export default async function BibPrintPage({ searchParams }: PageProps<"/admin/bib">) {
  await requireAdmin();
  const { event: slug } = await searchParams;
  const event = typeof slug === "string" ? await getEventBySlug(slug, true) : undefined;
  if (!event) notFound();
  const rows = (await db.list(event.slug))
    .filter((r) => r.status === "paid" && r.bib)
    .sort((a, b) => a.bib!.localeCompare(b.bib!));

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 print:hidden">
        <Link href={`/admin/hasil?event=${event.slug}`} className="text-sm text-ink/60 hover:text-ink">← Kembali</Link>
        <div className="text-sm text-ink/60">{rows.length} BIB · {event.title}</div>
        <PrintButton />
      </div>
      {rows.length === 0 ? (
        <p className="p-10 text-center text-ink/60">Belum ada peserta lunas yang punya BIB.</p>
      ) : (
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 px-5 pb-10 print:max-w-none print:gap-0 print:px-0">
          {rows.map((r) => (
            <div key={r.code} className="flex break-inside-avoid items-center justify-between gap-4 rounded-xl border-2 border-ink p-5 print:rounded-none print:border">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-ink/60">{event.title}</div>
                <div className="font-display text-7xl font-extrabold leading-none">{r.bib}</div>
                <div className="mt-1 truncate text-lg font-semibold uppercase">{r.bib_name || r.full_name}</div>
                <div className="text-xs text-ink/60">{event.categories.find((c) => c.id === r.category_id)?.name}</div>
              </div>
              <BibQr bib={r.bib!} size={120} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
