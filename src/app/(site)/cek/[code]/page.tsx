import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategory, resultsVisible } from "@/content/site";
import { paymentFor } from "@/lib/payment";
import { isExpired, payDeadline, quotaFor, waitlistPosition } from "@/lib/quota";
import { Countdown } from "./Countdown";
import { getEventBySlug } from "@/lib/events";
import { getProfile } from "@/lib/profile";
import { db, statusLabel, type RegStatus } from "@/lib/db";
import { rupiah, tanggal, tanggalJam, waLink } from "@/lib/format";
import { Steps } from "@/components/Steps";
import { UploadProof } from "./UploadProof";
import { CopyButton } from "./CopyButton";
import { BibQr } from "@/components/BibQr";
import { BibCard } from "@/components/BibCard";

export const metadata: Metadata = { title: "Status Pendaftaran", robots: { index: false } };
export const dynamic = "force-dynamic";

const statusStyle: Record<RegStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  uploaded: "bg-sky-100 text-sky-900",
  paid: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
  waitlist: "bg-violet-100 text-violet-900",
};

export default async function StatusPage({ params, searchParams }: PageProps<"/cek/[code]">) {
  const { code } = await params;
  const { baru } = await searchParams;
  const reg = await db.getByCode(decodeURIComponent(code).toUpperCase());
  if (!reg) notFound();
  const event = await getEventBySlug(reg.event_slug, true);
  const cat = event && getCategory(event, reg.category_id);
  const payment = await paymentFor(event);
  const { contact } = await getProfile();
  const fill = (t?: string) =>
    (t ?? "")
      .replaceAll("{nama}", reg.bib_name || reg.full_name)
      .replaceAll("{kategori}", cat?.name ?? "")
      .replaceAll("{bib}", reg.bib ?? "-")
      .replaceAll("{kumpul}", event ? [event.gatherTime, event.meetingPoint].filter(Boolean).join(" di ") : "");
  const needsPayment = reg.status === "pending" || reg.status === "rejected";
  const deadline = event ? payDeadline(reg, event) : null;
  const expired = event ? isExpired(reg, event) : false;
  const slotGone = expired && event ? ((await quotaFor(event)).left[reg.category_id] ?? 0) <= 0 : false;
  const isWait = reg.status === "waitlist";
  const queueNo = isWait ? waitlistPosition(reg, await db.list(reg.event_slug)) : 0;
  const maskedPhone = reg.phone.slice(0, 4) + "••••" + reg.phone.slice(-3);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      {baru && isWait && (
        <div className="mb-6 rounded-2xl bg-violet-50 p-5 ring-1 ring-violet-200">
          <p className="font-semibold text-violet-900">Kamu masuk waiting list 🙌</p>
          <p className="mt-1 text-sm text-violet-800">
            Kuota sudah penuh, tapi datamu tersimpan. Screenshot halaman ini — panitia akan menghubungi via WhatsApp jika ada slot kosong.
          </p>
        </div>
      )}
      {baru && !isWait && (
        <div className="mb-6 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <p className="font-semibold text-emerald-900">Pendaftaran tersimpan! 🎉</p>
          <p className="mt-1 text-sm text-emerald-800">
            Simpan kode registrasi di bawah (screenshot halaman ini). Slot kamu aman setelah pembayaran diverifikasi panitia.
          </p>
        </div>
      )}
      {!isWait && <Steps current={reg.status === "paid" ? 4 : 3} />}

      {deadline && !expired && (
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200">
          <span>⏰ Upload bukti transfer sebelum <b>{tanggalJam(deadline.toISOString())} WIB</b></span>
          <span className="text-amber-800">(<Countdown until={deadline.toISOString()} />)</span>
          <span className="w-full text-xs text-amber-800">Lewat dari itu, slot kamu dilepas untuk peserta lain.</span>
        </div>
      )}
      {expired && (
        <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-900 ring-1 ring-red-200">
          <p className="font-semibold">Batas waktu pembayaran sudah lewat</p>
          <p className="mt-1">
            {slotGone
              ? "Slot kamu sudah dilepas dan kuota kategori ini sudah habis. Hubungi panitia jika kamu sudah transfer."
              : "Slot kamu sudah dilepas, tapi kuota masih tersedia. Segera transfer dan upload bukti di bawah untuk mengamankan slot lagi."}
          </p>
        </div>
      )}

      <div className="card mt-6 overflow-hidden">
        <div className="bg-kaldera contour flex flex-wrap items-end justify-between gap-4 p-6 text-white">
          <div>
            <div className="text-xs uppercase tracking-wider text-white/75">Kode registrasi</div>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-3xl font-bold tracking-wider">{reg.code}</span>
              <CopyButton text={reg.code} light />
            </div>
          </div>
          <span className={`chip px-3 py-1.5 text-sm ${statusStyle[reg.status]}`}>{statusLabel[reg.status]}</span>
        </div>
        <dl className="grid gap-x-6 gap-y-3 p-6 text-sm sm:grid-cols-2">
          <Item k="Nama" v={reg.full_name} />
          {reg.bib_name && <Item k="Nama BIB" v={reg.bib_name} />}
          <Item k="Event" v={event?.title ?? reg.event_slug} />
          <Item k="Kategori" v={cat?.name ?? reg.category_id} />
          {reg.jersey_size && <Item k="Jersey" v={reg.jersey_size} />}
          <Item k="WhatsApp" v={maskedPhone} />
          <Item k="Terdaftar" v={tanggalJam(reg.created_at)} />
          {event && <Item k="Tanggal event" v={event.date ? tanggal(event.date) : event.dateLabel} />}
        </dl>
      </div>

      {reg.status === "rejected" && reg.admin_note && (
        <div className="mt-6 rounded-2xl bg-red-50 p-5 text-sm text-red-900 ring-1 ring-red-200">
          <p className="font-semibold">Bukti transfer ditolak panitia</p>
          <p className="mt-1">Catatan: {reg.admin_note}</p>
          <p className="mt-1">Silakan upload ulang bukti yang benar.</p>
        </div>
      )}

      {reg.status === "paid" && reg.bib && (
        <div className="card mt-6 p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-ink/55">Nomor BIB kamu</div>
          <div className="mt-3">
            <BibCard
              bib={reg.bib}
              name={reg.bib_name || reg.full_name.split(" ")[0]}
              category={cat?.name ?? ""}
              eventTitle={event?.title ?? ""}
              design={event?.bibDesign}
              sponsors={event?.sponsors}
              qr={<BibQr bib={reg.bib} fluid />}
              className="shadow-lg"
            />
          </div>
          <p className="mt-4 text-sm text-ink/65">
            Simpan / screenshot BIB ini. Panitia akan men-scan QR code di start, checkpoint, dan finish untuk mencatat waktumu.
          </p>
        </div>
      )}

      {isWait ? (
        <div className="card mt-6 overflow-hidden">
          <div className="grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="rounded-2xl bg-ink px-8 py-6 text-center text-white">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Nomor antrean</div>
              <div className="font-display text-7xl font-extrabold leading-none text-ember">#{queueNo}</div>
              <div className="mt-1 text-xs text-white/60">{cat?.name}</div>
            </div>
            <div>
              <h2 className="text-3xl font-bold">Kamu di waiting list</h2>
              <ul className="mt-3 space-y-2 text-sm text-ink/70">
                <li>• <b>Belum perlu membayar.</b> Jangan transfer apa pun sekarang.</li>
                <li>• Jika ada peserta batal / tidak membayar, slot ditawarkan berurutan mulai antrean #1.</li>
                <li>• Panitia akan menghubungi WhatsApp kamu ({maskedPhone}). Setelah dapat slot, halaman ini menampilkan cara pembayaran.</li>
              </ul>
              {queueNo > 1 && <p className="mt-3 text-xs text-ink/50">Ada {queueNo - 1} orang di depanmu.</p>}
            </div>
          </div>
        </div>
      ) : reg.status === "paid" ? (
        <div className="card mt-6 p-6">
          {event && resultsVisible(event) && reg.bib && (
            <Link
              href={`/event/${event.slug}/hasil/${reg.bib}`}
              className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              <span>🏅 Hasil lomba sudah keluar — lihat waktumu &amp; download e-sertifikat</span>
              <span aria-hidden>→</span>
            </Link>
          )}
          <h2 className="text-3xl font-bold">{fill(event?.paidMessage?.title) || "Kamu resmi terdaftar ✅"}</h2>
          {event?.paidMessage?.body ? (
            <div className="mt-2 space-y-3 text-ink/70">
              {fill(event.paidMessage.body)
                .split(/\n{2,}/)
                .map((para, i) => (
                  <p key={i} className="whitespace-pre-line">{linkify(para)}</p>
                ))}
            </div>
          ) : (
            <>
              <p className="mt-2 text-ink/70">
                Pembayaran sudah diverifikasi{reg.verified_at ? ` pada ${tanggalJam(reg.verified_at)}` : ""}. Info pengambilan race pack dan
                technical meeting akan dikabarkan via WhatsApp{contact.instagram ? ` dan Instagram @${contact.instagram}` : ""}.
              </p>
              {event && (
                <p className="mt-4 text-sm text-ink/60">
                  Kumpul {event.gatherTime} di {event.meetingPoint}. Sampai jumpa di jalur!
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="text-2xl font-bold">1. Transfer pembayaran</h2>
            <div className="mt-4 rounded-xl bg-sand p-4">
              <div className="text-xs text-ink/55">Total transfer</div>
              <div className="flex items-center gap-3">
                <span className="font-display text-4xl font-bold">{rupiah(reg.amount)}</span>
                <CopyButton text={String(reg.amount)} />
              </div>
              {reg.unique_code > 0 && (
                <div className="mt-1 text-xs text-ink/55">
                  {rupiah(reg.price)} + kode unik <b className="text-ember">{reg.unique_code}</b>
                </div>
              )}
            </div>
            {payment.accounts.length > 1 && <p className="mt-4 text-xs text-ink/55">Transfer ke salah satu rekening berikut:</p>}
            {payment.accounts.map((a, i) => (
              <dl key={i} className={`space-y-2 text-sm ${i === 0 ? "mt-4" : "mt-3 border-t border-ink/10 pt-3"}`}>
                <div className="flex justify-between"><dt className="text-ink/55">Bank</dt><dd className="font-semibold">{a.bank}</dd></div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="shrink-0 text-ink/55">No. rekening</dt>
                  <dd className="flex items-center gap-2 whitespace-nowrap font-mono text-[13px] font-semibold">{a.number}<CopyButton text={a.number.replace(/\D/g, "")} /></dd>
                </div>
                <div className="flex justify-between gap-3"><dt className="text-ink/55">Atas nama</dt><dd className="text-right font-semibold">{a.name}</dd></div>
              </dl>
            ))}
            {payment.qris && (
              <div className="mt-4 text-center">
                {payment.accounts.length > 0 && <p className="text-xs text-ink/55">atau scan QRIS</p>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={payment.qris} alt="QRIS pembayaran" className="mx-auto mt-2 w-52 rounded-lg border border-ink/10 bg-white" />
              </div>
            )}
            <p className="mt-4 text-xs text-ink/55">{payment.note}</p>
          </div>

          <div className="card p-6">
            <h2 className="text-2xl font-bold">2. Upload bukti transfer</h2>
            {reg.status === "uploaded" && reg.proof_uploaded_at ? (
              <div className="mt-4 rounded-xl bg-sky-50 p-4 text-sm text-sky-900">
                Bukti diterima {tanggalJam(reg.proof_uploaded_at)}. Panitia akan memverifikasi maksimal 2×24 jam. Salah upload? Kirim ulang di bawah.
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink/60">Foto/screenshot bukti transfer (JPG, PNG, WEBP, atau PDF, maks. 5 MB).</p>
            )}
            {(needsPayment && !slotGone) || reg.status === "uploaded" ? <UploadProof code={reg.code} /> : null}
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link href="/cek" className="text-ink/60 hover:text-ink">← Cek kode lain</Link>
        <a
          href={waLink(contact.whatsapp, `Halo panitia, saya ${reg.full_name} (kode ${reg.code}) mau bertanya.`)}
          target="_blank"
          rel="noreferrer"
          className="btn-ghost"
        >
          Hubungi panitia via WhatsApp
        </a>
      </div>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-ink/5 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-ink/55">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}

/** Ubah teks https://… menjadi link yang bisa diklik */
function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all font-semibold text-ember underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}
