import Link from "next/link";
import { notFound } from "next/navigation";
import { bloodTypes, citizenOf, getCategory, jerseySizes, showField } from "@/content/site";
import { getEventBySlug } from "@/lib/events";
import { db, EDIT_LOG_KEY, statusLabel, type EditLogEntry, type RegStatus } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isExpired, payDeadline, quotaFrom, waitlistPosition } from "@/lib/quota";
import { headers } from "next/headers";
import { ageOn, rupiah, tanggal, tanggalJam, waLink } from "@/lib/format";
import { offerSlotAction, setStatusAction } from "@/app/actions";
import { AdminBar } from "../AdminBar";
import { DeleteRegistration } from "./DeleteRegistration";
import { EditRegistration } from "./EditRegistration";

export const dynamic = "force-dynamic";

const statusStyle: Record<RegStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  uploaded: "bg-sky-100 text-sky-900",
  paid: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
  waitlist: "bg-violet-100 text-violet-900",
};

export default async function AdminDetail({ params, searchParams }: PageProps<"/admin/[code]">) {
  await requireAdmin();
  const { code } = await params;
  const sp = await searchParams;
  const r = await db.getByCode(decodeURIComponent(code));
  if (!r) notFound();
  const event = await getEventBySlug(r.event_slug, true);
  const cat = event && getCategory(event, r.category_id);
  const isPdf = r.proof_path?.endsWith(".pdf");
  const cz = citizenOf(r.answers);
  const regs = r.status === "waitlist" || sp.ditawarkan ? await db.list(r.event_slug) : [];
  const queueNo = r.status === "waitlist" ? waitlistPosition(r, regs) : 0;
  const slotsLeft = event && regs.length ? (quotaFrom(event, regs).free[r.category_id] ?? 0) : 0;
  const h = await headers();
  const statusUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/cek/${r.code}`;
  const deadline = event ? payDeadline(r, event) : null;
  const offerMsg =
    `Halo ${r.full_name}! Kabar baik dari panitia ${event?.title} 🎉\n\n` +
    `Ada slot kosong untuk kamu dari waiting list (${cat?.name}). Silakan transfer ${rupiah(r.amount)} dan upload bukti` +
    `${deadline ? ` sebelum ${tanggalJam(deadline.toISOString())} WIB` : ""} lewat link berikut:\n${statusUrl}\n\n` +
    `Lewat batas waktu, slot akan ditawarkan ke antrean berikutnya. Terima kasih!`;
  const age = ageOn(r.birth_date, event?.date ? new Date(event.date) : new Date());
  let editLog: EditLogEntry[] = [];
  try {
    editLog = JSON.parse(r.answers?.[EDIT_LOG_KEY] ?? "[]");
  } catch {}

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-6xl px-5 py-8">
        <Link href={`/admin?event=${r.event_slug}`} className="text-sm text-ink/60 hover:text-ink">← Kembali ke daftar</Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-bold">{r.full_name}</h1>
          <span className={`chip px-3 py-1.5 text-sm ${statusStyle[r.status]}`}>{statusLabel[r.status]}</span>
          {r.bib && <span className="chip bg-ink px-3 py-1.5 text-sm text-white">BIB {r.bib}</span>}
          {event && isExpired(r, event) ? (
            <span className="chip bg-ink/10 px-3 py-1.5 text-sm text-ink/70">Lewat batas bayar — slot dilepas</span>
          ) : event && payDeadline(r, event) ? (
            <span className="text-sm text-ink/55">Batas bayar {tanggalJam(payDeadline(r, event)!.toISOString())} WIB</span>
          ) : null}
        </div>
        <p className="mt-1 font-mono text-sm text-ink/60">{r.code} · {event?.title} · {cat?.name}</p>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            {sp.diedit && (
              <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">
                Data peserta sudah diubah ✓ Hasil lomba & e-sertifikat otomatis memakai data baru.
              </p>
            )}
            <EditRegistration
              r={r}
              idNumber={cz.idNumber}
              showId={!!cz.idNumber || (event ? showField(event, "identity") : false)}
              jerseySizes={jerseySizes}
              bloodTypes={bloodTypes}
            />
            <section className="card p-6">
              <h2 className="text-2xl font-bold">Data peserta</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {r.bib_name && <D k="Nama BIB" v={r.bib_name} />}
                {event?.wna && <D k="Kewarganegaraan" v={cz.wn === "WNA" ? `WNA — ${cz.country}` : "WNI"} />}
                {cz.idNumber && <D k={cz.wn === "WNA" ? "No. paspor" : "NIK"} v={<span className="font-mono">{cz.idNumber}</span>} />}
                <D k="Jenis kelamin" v={r.gender === "L" ? "Laki-laki" : "Perempuan"} />
                <D k="Tanggal lahir" v={`${tanggal(r.birth_date)} (${age} th)`} />
                <D k="Kota" v={r.city} />
                {r.community && <D k="Komunitas" v={r.community} />}
                <D k="Email" v={r.email} />
                <D k="WhatsApp" v={<a className="text-ember hover:underline" href={waLink(r.phone)} target="_blank" rel="noreferrer">{r.phone}</a>} />
                {r.jersey_size && <D k="Jersey" v={r.jersey_size} />}
                {r.blood_type && <D k="Gol. darah" v={r.blood_type} />}
                {r.medical_notes && <D k="Riwayat medis" v={r.medical_notes} />}
              </dl>
            </section>
            {(event?.form?.extra?.length ?? 0) > 0 && (
              <section className="card p-6">
                <h2 className="text-2xl font-bold">Informasi tambahan</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  {event!.form!.extra!.map((x) => {
                    const val = r.answers?.[x.id];
                    return (
                      <D
                        key={x.id}
                        k={x.label}
                        v={
                          !val ? (
                            <span className="text-ink/40">—</span>
                          ) : x.type === "url" ? (
                            <a href={val} target="_blank" rel="noreferrer noopener" className="break-all text-ember hover:underline">{val} ↗</a>
                          ) : (
                            <span className="whitespace-pre-wrap">{val}</span>
                          )
                        }
                      />
                    );
                  })}
                </dl>
              </section>
            )}
            {editLog.length > 0 && (
              <section className="card p-6">
                <h2 className="text-2xl font-bold">Riwayat perubahan</h2>
                <p className="mt-1 text-xs text-ink/50">Hanya terlihat admin.</p>
                <ol className="mt-4 space-y-4 text-sm">
                  {[...editLog].reverse().map((e, i) => (
                    <li key={i} className="border-l-2 border-amber-300 pl-4">
                      <div className="font-semibold">{tanggalJam(e.at)} WIB</div>
                      <div className="text-ink/70">Alasan: {e.reason}</div>
                      <ul className="mt-1 space-y-0.5">
                        {e.changes.map((c, j) => (
                          <li key={j}>
                            <span className="text-ink/55">{c.field}:</span> <s className="text-ink/45">{c.from || "–"}</s> → <b>{c.to || "–"}</b>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {r.emergency_name && <section className="card p-6">
              <h2 className="text-2xl font-bold">Kontak darurat</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <D k="Nama" v={r.emergency_name} />
                <D k="Hubungan" v={r.emergency_relation} />
                <D k="Nomor" v={<a className="text-ember hover:underline" href={waLink(r.emergency_phone)} target="_blank" rel="noreferrer">{r.emergency_phone}</a>} />
              </dl>
            </section>}
            <section className="card p-6">
              <h2 className="text-2xl font-bold">Bukti transfer</h2>
              {r.proof_path ? (
                <>
                  <p className="mt-1 text-sm text-ink/55">Diupload {r.proof_uploaded_at && tanggalJam(r.proof_uploaded_at)}</p>
                  {isPdf ? (
                    <a href={`/api/bukti/${r.code}`} target="_blank" className="btn-ghost mt-4">Buka PDF bukti transfer</a>
                  ) : (
                    <a href={`/api/bukti/${r.code}`} target="_blank" className="mt-4 block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/bukti/${r.code}`} alt="Bukti transfer" className="max-h-[520px] rounded-xl border border-ink/10" />
                    </a>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-ink/55">Peserta belum mengupload bukti transfer.</p>
              )}
            </section>

            <div className="flex justify-end">
              <div className="w-full sm:max-w-md">
                <DeleteRegistration code={r.code} name={r.full_name} bib={r.bib} />
              </div>
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            {sp.ditawarkan && r.status === "pending" && (
              <section className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
                <h2 className="text-lg font-bold text-emerald-900">Slot ditawarkan ✓</h2>
                <p className="mt-1 text-sm text-emerald-900/80">
                  Status peserta jadi &quot;Menunggu pembayaran&quot;{deadline ? ` dengan batas bayar ${tanggalJam(deadline.toISOString())} WIB` : ""}.
                  Kabari peserta sekarang:
                </p>
                <a href={waLink(r.phone, offerMsg)} target="_blank" rel="noreferrer" className="btn mt-3 w-full bg-ok text-white hover:opacity-90">
                  Kirim WhatsApp penawaran slot
                </a>
              </section>
            )}

            {r.status === "waitlist" && (
              <section className="rounded-2xl bg-violet-50 p-5 ring-1 ring-violet-200">
                <div className="text-xs font-semibold uppercase tracking-wider text-violet-900/70">Waiting list</div>
                <div className="font-display text-5xl font-extrabold text-violet-950">#{queueNo}</div>
                <p className="mt-1 text-sm text-violet-950/80">
                  {slotsLeft > 0
                    ? `Ada ${slotsLeft} slot kosong di ${cat?.name}.`
                    : `Kuota ${cat?.name} masih penuh.`}
                  {queueNo > 1 && ` Ada ${queueNo - 1} antrean di depannya.`}
                </p>
                {sp.penuh && <p className="mt-2 text-sm font-medium text-red-700">Kuota masih penuh — tidak ada slot untuk ditawarkan.</p>}
                <form action={offerSlotAction} className="mt-3">
                  <input type="hidden" name="code" value={r.code} />
                  <button disabled={slotsLeft <= 0} className="btn w-full bg-violet-700 text-white hover:bg-violet-800 disabled:opacity-40">
                    Tawarkan slot ke peserta ini
                  </button>
                </form>
                <p className="mt-2 text-xs text-violet-950/60">
                  Status berubah jadi &quot;Menunggu pembayaran&quot; dan batas bayar dihitung dari sekarang. Setelah itu muncul tombol WA siap kirim.
                </p>
              </section>
            )}

            {r.status !== "waitlist" && <section className="card p-6">
              <div className="text-xs text-ink/55">Nominal yang harus masuk</div>
              <div className="font-display text-4xl font-bold">{rupiah(r.amount)}</div>
              <div className="text-xs text-ink/55">{rupiah(r.price)} + kode unik {r.unique_code}</div>
              <p className="mt-3 rounded-lg bg-sand p-3 text-xs text-ink/65">
                Cocokkan nominal di mutasi rekening — 3 digit terakhir <b>{String(r.unique_code).padStart(3, "0")}</b> menandakan peserta ini.
              </p>
            </section>}

            {r.status !== "waitlist" && <section className="card p-6">
              <h2 className="text-xl font-bold">Verifikasi</h2>
              <form action={setStatusAction} className="mt-3 space-y-3">
                <input type="hidden" name="code" value={r.code} />
                <textarea name="note" rows={2} defaultValue={r.admin_note} placeholder="Catatan (wajib diisi jika menolak, tampil ke peserta)" className="input" />
                <div className="grid grid-cols-2 gap-2">
                  <button name="status" value="paid" className="btn bg-ok text-white hover:opacity-90" disabled={r.status === "paid"}>✓ Terima</button>
                  <button name="status" value="rejected" className="btn bg-red-600 text-white hover:opacity-90" disabled={r.status === "rejected"}>✕ Tolak</button>
                </div>
                {(r.status === "paid" || r.status === "rejected") && (
                  <button name="status" value={r.proof_path ? "uploaded" : "pending"} className="btn-ghost w-full text-xs">
                    Batalkan keputusan
                  </button>
                )}
              </form>
              {r.verified_at && <p className="mt-3 text-xs text-ink/50">Diverifikasi {tanggalJam(r.verified_at)}</p>}
            </section>}

            <a
              href={waLink(
                r.phone,
                r.status === "paid"
                  ? `Halo ${r.full_name}, pembayaran pendaftaran ${event?.title} (kode ${r.code}) sudah kami verifikasi. Sampai jumpa di jalur! 🏃`
                  : `Halo ${r.full_name}, terkait pendaftaran ${event?.title} (kode ${r.code}): `,
              )}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost w-full"
            >
              Kirim WhatsApp ke peserta
            </a>

          </aside>
        </div>
      </div>
    </>
  );
}

function D({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <dt className="text-ink/55">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}
