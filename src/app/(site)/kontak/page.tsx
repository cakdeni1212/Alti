import type { Metadata } from "next";
import { waLink } from "@/lib/format";
import { PageHero } from "@/components/PageHero";
import { getProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Kontak" };

export default async function KontakPage() {
  const c = (await getProfile()).contact;
  const items = [
    { label: "WhatsApp panitia", value: c.whatsappLabel, href: waLink(c.whatsapp, "Halo ALTI Probolinggo, saya mau bertanya."), icon: "💬", cta: "Chat sekarang" },
    c.instagram && { label: "Instagram", value: `@${c.instagram}`, href: `https://instagram.com/${c.instagram}`, icon: "📷", cta: "Follow" },
    c.strava && { label: "Strava Club", value: "ALTI Kab. Probolinggo", href: c.strava, icon: "🏃", cta: "Gabung club" },
    c.email && { label: "Email", value: c.email, href: `mailto:${c.email}`, icon: "✉️", cta: "Kirim email" },
  ].filter((x) => !!x);
  return (
    <>
      <PageHero eyebrow="Kontak" title="Hubungi kami">
        Ada pertanyaan soal latber, event, atau mau kolaborasi? Kontak kami lewat kanal di bawah.
      </PageHero>
      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((i) => (
            <a
              key={i.label}
              href={i.href}
              target="_blank"
              rel="noreferrer"
              className="card group flex items-center gap-5 p-6 transition hover:border-dusk/30 hover:shadow-lg hover:shadow-dusk/5"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sand text-2xl">{i.icon}</span>
              <span className="flex-1">
                <span className="block text-sm text-ink/55">{i.label}</span>
                <span className="block font-semibold">{i.value}</span>
              </span>
              <span className="text-sm font-semibold text-ember group-hover:underline">{i.cta} →</span>
            </a>
          ))}
        </div>
        {c.address && (
          <div className="card mt-4 p-6">
            <div className="text-sm text-ink/55">Sekretariat</div>
            <div className="mt-1 font-semibold">{c.address}</div>
          </div>
        )}
      </section>
    </>
  );
}
