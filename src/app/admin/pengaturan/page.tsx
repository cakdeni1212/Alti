import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { tanggalJam } from "@/lib/format";
import { defaultHeroPhoto, isExamplePayment } from "@/content/site";
import { paymentFor } from "@/lib/payment";
import { deleteHeroPhotoAction, moveHeroPhotoAction } from "@/app/actions";
import { AdminBar } from "../AdminBar";
import { PhotoUploader } from "./PhotoUploader";
import { HeroSettingsForm } from "./HeroSettingsForm";
import { PaymentSettingsForm } from "./PaymentSettingsForm";
import { ProfileSettingsForm } from "./ProfileSettingsForm";
import { getProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function PengaturanPage({ searchParams }: PageProps<"/admin/pengaturan">) {
  await requireAdmin();
  const { rekening, kontak } = await searchParams;
  const s = await db.getSettings();
  const current = await paymentFor(null);
  const example = isExamplePayment(current);
  const profile = await getProfile();
  const exampleContact = !s.profile?.contact;
  const photos = s.hero.photos;
  const previewSrc = photos[0] ? `/api/media/${photos[0].name}` : defaultHeroPhoto.src;

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-5xl px-5 py-8">
        <p className="eyebrow">Pengaturan</p>
        <h1 id="rekening" className="mt-1 scroll-mt-24 text-4xl font-bold">Rekening pembayaran</h1>
        <p className="mt-1 max-w-2xl text-ink/60">
          Rekening tujuan transfer yang tampil ke peserta setelah mendaftar. Berlaku untuk semua event, kecuali event yang diatur
          rekening khusus di menu Edit event.
        </p>
        {example && (
          <p className="mt-4 max-w-2xl rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            ⚠️ Website masih menampilkan <b>rekening contoh</b>. Isi rekening resmi panitia sebelum link pendaftaran disebar.
          </p>
        )}
        <section className="card mt-6 p-6">
          <PaymentSettingsForm initial={example ? undefined : s.payment} saved={rekening === "1"} />
        </section>

        <h2 id="kontak" className="mt-14 scroll-mt-24 text-4xl font-bold">Kontak & pengurus</h2>
        <p className="mt-1 max-w-2xl text-ink/60">
          Nomor WhatsApp admin, Instagram, email, susunan pengurus, serta tentang/visi/misi yang tampil di website.
        </p>
        {exampleContact && (
          <p className="mt-4 max-w-2xl rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            ⚠️ Website masih menampilkan <b>nomor WA & pengurus contoh</b>. Isi data asli lalu simpan.
          </p>
        )}
        <div className="mt-6">
          <ProfileSettingsForm initial={profile} saved={kontak === "1"} example={exampleContact} />
        </div>

        <h2 className="mt-14 text-4xl font-bold">Foto background beranda</h2>
        <p className="mt-1 max-w-2xl text-ink/60">
          Foto tampil samar di belakang warna banner halaman utama. Kalau lebih dari satu, foto akan bergantian otomatis.
        </p>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <section className="card p-6">
              <h2 className="text-2xl font-bold">Upload foto</h2>
              <p className="mt-1 text-sm text-ink/60">
                JPG/PNG/WEBP. Disarankan foto landscape (mendatar). Foto besar otomatis diperkecil sebelum diupload.
              </p>
              <PhotoUploader />
            </section>

            <section className="card p-6">
              <h2 className="text-2xl font-bold">Foto aktif ({photos.length})</h2>
              {photos.length === 0 ? (
                <div className="mt-4 flex items-center gap-4 rounded-xl bg-sand p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={defaultHeroPhoto.src} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                  <p className="text-sm text-ink/65">
                    Belum ada foto upload — sementara memakai <b>foto bawaan</b> Bromo dari Wikimedia Commons.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-ink/10">
                  {photos.map((p, i) => (
                    <li key={p.name} className="flex items-center gap-4 py-3">
                      <span className="font-display w-6 text-xl font-bold text-ink/40">{i + 1}</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/media/${p.name}`} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1 text-sm">
                        <div className="truncate font-medium">{p.credit || <span className="text-ink/45">Tanpa keterangan</span>}</div>
                        <div className="text-xs text-ink/50">Diupload {tanggalJam(p.uploaded_at)}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <form action={moveHeroPhotoAction}>
                          <input type="hidden" name="name" value={p.name} />
                          <input type="hidden" name="dir" value="up" />
                          <button disabled={i === 0} className="rounded-lg px-2 py-1 text-ink/60 hover:bg-ink/5 disabled:opacity-30" aria-label="Naikkan urutan">↑</button>
                        </form>
                        <form action={moveHeroPhotoAction}>
                          <input type="hidden" name="name" value={p.name} />
                          <input type="hidden" name="dir" value="down" />
                          <button disabled={i === photos.length - 1} className="rounded-lg px-2 py-1 text-ink/60 hover:bg-ink/5 disabled:opacity-30" aria-label="Turunkan urutan">↓</button>
                        </form>
                        <form action={deleteHeroPhotoAction}>
                          <input type="hidden" name="name" value={p.name} />
                          <button className="rounded-lg px-2.5 py-1 text-sm font-medium text-red-600 hover:bg-red-50">Hapus</button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <HeroSettingsForm previewSrc={previewSrc} opacity={s.hero.opacity} interval={s.hero.interval} multiple={photos.length > 1} />
          </aside>
        </div>
      </div>
    </>
  );
}
