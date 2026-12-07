import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { AthleteSignupForm } from "./AthleteSignupForm";

export const metadata: Metadata = { title: "Daftarkan profil atlet" };

export default async function DaftarAtletPage({ searchParams }: PageProps<"/atlet/daftar">) {
  const { terkirim } = await searchParams;
  return (
    <>
      <PageHero eyebrow="Database atlet" title="Daftarkan profil atlet">
        Pelari trail Kabupaten Probolinggo? Isi data kamu, pengurus ALTI akan melengkapi poin & riwayat race dari ITRA.
      </PageHero>
      <section className="mx-auto max-w-2xl px-5 py-12">
        {terkirim ? (
          <div className="card p-8 text-center">
            <p className="text-5xl">🎉</p>
            <h2 className="mt-3 text-3xl font-bold">Terima kasih, data terkirim!</h2>
            <p className="mt-2 text-ink/65">
              Pengurus ALTI akan mengecek data kamu dan melengkapi poin ITRA. Profilmu tampil di halaman Atlet Probolinggo setelah disetujui.
            </p>
            <Link href="/atlet" className="btn-primary mt-6">Lihat atlet Probolinggo</Link>
          </div>
        ) : (
          <AthleteSignupForm />
        )}
      </section>
    </>
  );
}
