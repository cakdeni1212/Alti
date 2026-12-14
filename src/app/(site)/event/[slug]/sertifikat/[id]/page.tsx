import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/events";
import { tanggal } from "@/lib/format";
import { site } from "@/content/site";
import { PrintButton } from "@/app/admin/bib/PrintButton";
import logo from "@/../public/logo-alti.png";
import { CustomCertificate, DownloadCertButtons, type CertData } from "@/components/Certificate";

export const dynamic = "force-dynamic";

async function load(slug: string, id: string) {
  const event = await getEventBySlug(slug);
  const m = event?.crew?.find((c) => c.id === id);
  return event && m ? { event, m } : null;
}

export async function generateMetadata({ params }: PageProps<"/event/[slug]/sertifikat/[id]">): Promise<Metadata> {
  const { slug, id } = await params;
  const x = await load(slug, id);
  return { title: x ? `Sertifikat ${x.m.role} · ${x.event.title}` : "Sertifikat", robots: { index: false } };
}

/** E-sertifikat panitia / sweeper (bukan peserta lomba) */
export default async function CrewCertificatePage({ params }: PageProps<"/event/[slug]/sertifikat/[id]">) {
  const { slug, id } = await params;
  const x = await load(slug, id);
  if (!x) notFound();
  const { event, m } = x;
  const cat = m.category ? event.categories.find((c) => c.id === m.category) : undefined;
  const design = event.certificate?.bg ? event.certificate : null;
  const data: CertData = { name: m.name, kind: "crew", role: m.role, category: cat?.name ?? "" };

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 print:p-0">
      <style>{`@page { size: A4 landscape; margin: 0 } @media print { header, footer { display: none !important } body { background: #fff } }`}</style>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/event/${slug}`} className="text-sm text-ink/60 hover:text-ink">← {event.title}</Link>
        {design ? (
          <DownloadCertButtons design={design} data={data} filename={`Sertifikat-${event.slug}-${m.role}-${m.name}`.replace(/[^\w-]+/g, "-")} fileUrl={`/event/${slug}/sertifikat/${m.id}/file`} />
        ) : (
          <PrintButton label="⬇ Simpan PDF / Cetak" />
        )}
      </div>

      {design ? (
        <CustomCertificate design={design} data={data} className="rounded-2xl shadow-2xl print:rounded-none print:shadow-none" />
      ) : (
        <div className="relative mx-auto aspect-[297/210] w-full overflow-hidden rounded-2xl bg-ink text-white shadow-2xl print:rounded-none print:shadow-none">
          <div className="bg-kaldera absolute inset-0 opacity-90" />
          <div className="contour absolute inset-0" />
          <div className="absolute inset-[3%] rounded-xl border-2 border-white/40" />
          <div className="relative flex h-full flex-col items-center justify-between px-[8%] py-[6%] text-center">
            <div className="flex flex-col items-center">
              <span className="rounded-2xl bg-ink/80 p-[0.6vw]"><Image src={logo} alt="" className="h-[clamp(48px,10vw,110px)] w-auto" /></span>
              <p className="mt-2 text-[clamp(8px,1.2vw,13px)] font-semibold uppercase tracking-[0.3em] text-white/80">{site.name}</p>
            </div>
            <div>
              <p className="font-display text-[clamp(14px,2.4vw,28px)] font-bold uppercase tracking-[0.25em] text-white/85">Sertifikat Apresiasi</p>
              <p className="mt-[1.5%] text-[clamp(9px,1.3vw,15px)] text-white/75">diberikan kepada</p>
              <h1 className="font-display mt-[1%] text-[clamp(26px,6.5vw,76px)] font-extrabold uppercase leading-none">{m.name}</h1>
              <p className="mt-[2%] text-[clamp(9px,1.4vw,16px)] text-white/85">
                atas dedikasinya sebagai <b>{m.role}</b>
                {cat ? <> {" "}kategori <b>{cat.name}</b></> : null} pada <b>{event.title}</b>
                <br />
                {event.location} · {event.date ? tanggal(event.date) : event.dateLabel}
              </p>
            </div>
            <div className="rounded-xl bg-black/25 px-[4%] py-[1.5%] font-display text-[clamp(14px,2.8vw,32px)] font-bold uppercase tracking-widest">{m.role}</div>
          </div>
        </div>
      )}
    </div>
  );
}
