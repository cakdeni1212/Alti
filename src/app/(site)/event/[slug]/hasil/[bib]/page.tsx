import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { computeResults, formatDuration, formatPace, statusLabelResult } from "@/lib/results";
import { tanggal } from "@/lib/format";
import { resultsVisible, site } from "@/content/site";
import { PrintButton } from "@/app/admin/bib/PrintButton";
import logo from "@/../public/logo-alti.png";
import { CustomCertificate, DownloadCertButtons, type CertData } from "@/components/Certificate";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/event/[slug]/hasil/[bib]">): Promise<Metadata> {
  const { slug, bib } = await params;
  const e = await getEventBySlug(slug);
  return { title: e ? `Sertifikat ${bib.toUpperCase()} · ${e.title}` : "Sertifikat" };
}

export default async function CertificatePage({ params }: PageProps<"/event/[slug]/hasil/[bib]">) {
  const { slug, bib } = await params;
  const event = await getEventBySlug(slug);
  if (!event || !resultsVisible(event)) notFound();
  const [regs, records] = await Promise.all([db.list(event.slug), db.listTiming(event.slug)]);
  const r = computeResults(event, regs, records).find((x) => x.bib === bib.toUpperCase());
  if (!r) notFound();
  // finisher: waktu & peringkat; over COT / DNF: sertifikat peserta; DNS/DQ/belum selesai: tidak ada
  const kind = r.status === "FINISHED" ? "finisher" : r.status === "OVER_COT" || r.status === "DNF" ? "peserta" : null;
  const finished = kind === "finisher";
  const design = event.certificate?.bg ? event.certificate : null;
  const data: CertData = {
    name: r.name,
    kind: kind ?? "peserta",
    category: r.categoryName,
    time: formatDuration(r.chipMs),
    rank: r.rank ? `${r.rank}` : undefined,
    genderRank: r.genderRank ? `${r.genderRank} (${r.gender === "L" ? "putra" : "putri"})` : undefined,
    pace: r.paceSecPerKm ? formatPace(r.paceSecPerKm) : undefined,
    bib: r.bib,
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 print:p-0">
      <style>{`@page { size: A4 landscape; margin: 0 } @media print { header, footer { display: none !important } body { background: #fff } }`}</style>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/event/${slug}/hasil`} className="text-sm text-ink/60 hover:text-ink">← Hasil lomba</Link>
        {kind && (design ? (
          <DownloadCertButtons design={design} data={data} filename={`Sertifikat-${event.slug}-${r.bib}`} fileUrl={`/event/${slug}/hasil/${r.bib}/file`} />
        ) : (
          <PrintButton label="⬇ Simpan PDF / Cetak" />
        ))}
      </div>

      {!kind ? (
        <div className="card p-10 text-center">
          <h1 className="text-3xl font-bold">{r.name}</h1>
          <p className="mt-2 text-ink/60">
            Status: {statusLabelResult[r.status]} —{" "}
            {r.status === "RACING" || r.status === "NOT_STARTED"
              ? "sertifikat tersedia setelah peserta finish / hasil resmi diumumkan."
              : "peserta ini tidak mendapat sertifikat."}
          </p>
        </div>
      ) : design ? (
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
              <p className="font-display text-[clamp(14px,2.4vw,28px)] font-bold uppercase tracking-[0.25em] text-white/85">{finished ? "Sertifikat Finisher" : "Sertifikat Peserta"}</p>
              <p className="mt-[1.5%] text-[clamp(9px,1.3vw,15px)] text-white/75">diberikan kepada</p>
              <h1 className="font-display mt-[1%] text-[clamp(26px,6.5vw,76px)] font-extrabold uppercase leading-none">{r.name}</h1>
              <p className="mt-[2%] text-[clamp(9px,1.4vw,16px)] text-white/85">
                {finished ? "telah menyelesaikan" : "telah berpartisipasi dalam"} <b>{r.categoryName}</b> ({r.distanceKm} km) pada <b>{event.title}</b>
                <br />
                {event.location} · {event.date ? tanggal(event.date) : event.dateLabel}
              </p>
            </div>
            {finished ? <div className="grid w-full max-w-[80%] grid-cols-4 divide-x divide-white/25 rounded-xl bg-black/25 py-[2%]">
              <Cell label="BIB" value={r.bib} />
              <Cell label="Waktu" value={formatDuration(r.chipMs)} />
              <Cell label="Overall rank" value={r.rank ? `${r.rank}` : "-"} sub={r.genderRank ? `gender rank #${r.genderRank} ${r.gender === "L" ? "putra" : "putri"}` : ""} />
              <Cell label="Pace" value={formatPace(r.paceSecPerKm)} />
            </div> : <div className="rounded-xl bg-black/25 px-[4%] py-[1.5%]"><Cell label="BIB" value={r.bib} /></div>}
          </div>
        </div>
      )}
    </div>
  );
}

function Cell({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="px-2">
      <div className="text-[clamp(7px,1vw,11px)] font-semibold uppercase tracking-widest text-white/65">{label}</div>
      <div className="font-display text-[clamp(14px,2.8vw,32px)] font-bold leading-tight">{value}</div>
      {sub && <div className="text-[clamp(7px,1vw,11px)] text-white/65">{sub}</div>}
    </div>
  );
}
