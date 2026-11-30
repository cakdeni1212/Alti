import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { bloodTypes, eventStatus, getCategory, jerseySizes, priceFor } from "@/content/site";
import { getEventBySlug } from "@/lib/events";
import { quotaFor } from "@/lib/quota";
import { rupiah } from "@/lib/format";
import { RegistrationForm } from "./RegistrationForm";
import { Steps } from "@/components/Steps";

export const metadata: Metadata = { title: "Formulir Pendaftaran" };
export const dynamic = "force-dynamic";

export default async function DaftarPage({ params, searchParams }: PageProps<"/event/[slug]/daftar">) {
  const { slug } = await params;
  const { kategori } = await searchParams;
  const e = await getEventBySlug(slug);
  if (!e) notFound();
  if (eventStatus(e) !== "open") redirect(`/event/${slug}`);
  const cat = typeof kategori === "string" ? getCategory(e, kategori) : undefined;
  if (!cat) redirect(`/event/${slug}#rute`);
  const quota = await quotaFor(e);
  const left = quota.left[cat.id] ?? 0;
  const waitlist = left <= 0 && quota.canWait[cat.id];

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Link href={`/event/${slug}#rute`} className="text-sm text-ink/60 hover:text-ink">← Ganti kategori</Link>
      <Steps current={2} />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <h1 className="text-4xl font-bold">Data peserta</h1>
          <p className="mt-1 text-ink/60">Isi sesuai identitas asli. Data dipakai untuk BIB, asuransi, dan keadaan darurat.</p>
          {waitlist && (
            <div className="mt-6 rounded-2xl bg-violet-50 p-5 text-sm text-violet-950 ring-1 ring-violet-200">
              <p className="text-base font-semibold">Kuota {cat.name} sudah penuh — kamu akan masuk waiting list</p>
              <p className="mt-1">
                Isi data seperti biasa. <b>Tidak perlu membayar sekarang.</b> Kamu akan dapat nomor antrean
                <b> #{(quota.waiting[cat.id] ?? 0) + 1}</b>, dan panitia menghubungi via WhatsApp jika ada slot kosong.
              </p>
            </div>
          )}
          {left <= 0 && !waitlist ? (
            <p className="card mt-6 p-6 text-ink/70">Maaf, kuota {cat.name}{quota.waiting[cat.id] ? " dan waiting list" : ""} sudah penuh.</p>
          ) : (
            <RegistrationForm
              eventSlug={e.slug}
              categoryId={cat.id}
              jerseySizes={jerseySizes}
              bloodTypes={bloodTypes}
              rules={e.rules}
              form={e.form}
              wna={e.wna}
              waitlist={waitlist}
              prices={{ WNI: priceFor(cat, "WNI"), WNA: priceFor(cat, "WNA") }}
            />
          )}
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="bg-kaldera contour p-5 text-white">
              <div className="text-xs uppercase tracking-wider text-white/75">Ringkasan</div>
              <div className="font-display mt-1 text-2xl font-bold leading-tight">{e.title}</div>
              <div className="mt-1 text-sm text-white/80">{e.dateLabel}</div>
            </div>
            <dl className="space-y-3 p-5 text-sm">
              <Row k="Kategori" v={cat.name} />
              <Row k="Jarak" v={`${cat.distanceKm} km · ${cat.elevationM} m`} />
              <Row k="Cut-off" v={`${cat.cutoffHours} jam`} />
              <Row k="Sisa kuota" v={waitlist ? `Penuh · ${quota.waiting[cat.id] ?? 0} antre` : `${left} slot`} />
              <div className="border-t border-ink/10 pt-3">
                {e.wna && priceFor(cat, "WNA") !== cat.price ? (
                  <>
                    <Row k="Biaya WNI" v={rupiah(cat.price)} bold />
                    <div className="mt-2"><Row k="Biaya WNA" v={rupiah(priceFor(cat, "WNA"))} bold /></div>
                  </>
                ) : (
                  <Row k="Biaya" v={rupiah(cat.price)} bold />
                )}
                <p className="mt-2 text-xs text-ink/50">+ kode unik 3 digit untuk memudahkan verifikasi transfer.</p>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink/55">{k}</dt>
      <dd className={bold ? "font-display text-xl font-bold" : "font-medium"}>{v}</dd>
    </div>
  );
}
