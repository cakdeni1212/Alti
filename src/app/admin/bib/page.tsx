import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { BibQr } from "@/components/BibQr";
import { BibCard } from "@/components/BibCard";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

/** Halaman cetak BIB berwarna (A5, 2 per kertas A4) untuk semua peserta lunas */
export default async function BibPrintPage({ searchParams }: PageProps<"/admin/bib">) {
  await requireAdmin();
  const { event: slug } = await searchParams;
  const event = typeof slug === "string" ? await getEventBySlug(slug, true) : undefined;
  if (!event) notFound();
  const rows = (await db.list(event.slug))
    .filter((r) => r.status === "paid" && r.bib)
    .sort((a, b) => a.bib!.localeCompare(b.bib!));

  return (
    <div className="min-h-screen bg-sand-2 print:bg-white">
      <style>{`
        @page { size: A4 portrait; margin: 0 }
        @media print {
          .bib-sheet { width: 210mm; height: 297mm; padding: 6mm 8mm; display: flex; flex-direction: column; justify-content: space-between; break-after: page; }
          .bib-sheet:last-child { break-after: auto; }
          .bib-slot { width: 194mm; }
        }
      `}</style>
      <div className="sticky top-0 z-10 border-b border-ink/10 bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link href={`/admin/hasil?event=${event.slug}`} className="text-sm text-ink/60 hover:text-ink">← Kembali</Link>
          <div className="text-sm text-ink/60">
            {rows.length} BIB · {event.title} ·{" "}
            <Link href={`/admin/event/${event.slug}`} className="font-semibold text-ember hover:underline">Ubah desain</Link>
          </div>
          <PrintButton />
        </div>
        <p className="mx-auto max-w-5xl px-5 pb-3 text-xs text-ink/50">
          Saat mencetak: pilih kertas A4, skala 100%, dan aktifkan <b>Background graphics / Grafis latar</b> agar warna ikut tercetak. Potong jadi 2 (ukuran A5).
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="p-10 text-center text-ink/60">Belum ada peserta lunas yang punya BIB.</p>
      ) : (
        <div className="mx-auto max-w-5xl px-5 py-6 print:max-w-none print:p-0">
          {chunk(rows, 2).map((pair, i) => (
            <div key={i} className="bib-sheet mb-6 grid gap-6 md:grid-cols-2 print:mb-0 print:gap-0">
              {pair.map((r) => (
                <div key={r.code} className="bib-slot">
                  <BibCard
                    bib={r.bib!}
                    name={r.bib_name || r.full_name.split(" ")[0]}
                    category={event.categories.find((c) => c.id === r.category_id)?.name ?? ""}
                    eventTitle={event.title}
                    design={event.bibDesign}
              sponsors={event.sponsors}
                    qr={<BibQr bib={r.bib!} fluid />}
                    className="shadow-lg print:rounded-none print:shadow-none"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
