import type { Metadata } from "next";
import Link from "next/link";
import { getPublicAthletes } from "@/lib/athletes";
import { PageHero } from "@/components/PageHero";
import { AthleteList } from "./AthleteList";

export const metadata: Metadata = { title: "Atlet Probolinggo" };
export const revalidate = 300;

export default async function AtletPage() {
  const athletes = await getPublicAthletes();
  const withPi = athletes.filter((a) => a.itra?.pi !== undefined).length;
  return (
    <>
      <PageHero eyebrow="Database atlet" title="Atlet Probolinggo">
        {athletes.length > 0
          ? `${athletes.length} pelari trail Kabupaten Probolinggo${withPi ? ` · ${withPi} punya poin ITRA` : ""}.`
          : "Pelari trail Kabupaten Probolinggo beserta poin ITRA dan riwayat race mereka."}
      </PageHero>
      <section className="mx-auto max-w-6xl px-5 py-12">
        {athletes.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-4xl">🏃</p>
            <h2 className="mt-2 text-2xl font-bold">Segera hadir</h2>
            <p className="mt-1 text-ink/60">Profil atlet Probolinggo sedang disiapkan pengurus.</p>
          </div>
        ) : (
          <AthleteList athletes={athletes} />
        )}
        <div className="card mt-10 flex flex-col items-center justify-between gap-4 p-6 text-center md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold">Pelari trail Probolinggo?</h2>
            <p className="mt-1 text-sm text-ink/60">Daftarkan profilmu — cukup isi data & ITRA ID, poin dan riwayat race dilengkapi pengurus.</p>
          </div>
          <Link href="/atlet/daftar" className="btn-primary shrink-0">Daftarkan profil atlet →</Link>
        </div>
        <p className="mt-10 text-center text-xs text-ink/45">
          Poin & peringkat bersumber dari ITRA (International Trail Running Association), diperbarui berkala oleh pengurus.
        </p>
      </section>
    </>
  );
}
