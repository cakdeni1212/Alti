import Link from "next/link";
import { site } from "@/content/site";
import { waLink } from "@/lib/format";
import { Logo } from "./Logo";
import { getProfile } from "@/lib/profile";

export async function Footer() {
  const { contact } = await getProfile();
  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo light size="lg" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{site.longName}</p>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold text-white">Menu</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/event" className="hover:text-white">Event & Latber</Link></li>
            <li><Link href="/hasil" className="hover:text-white">Hasil Lomba</Link></li>
            <li><Link href="/atlet" className="hover:text-white">Atlet Probolinggo</Link></li>
            <li><Link href="/cek" className="hover:text-white">Cek Pendaftaran</Link></li>
            <li><Link href="/profil" className="hover:text-white">Profil & Pengurus</Link></li>
            <li><Link href="/galeri" className="hover:text-white">Galeri</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold text-white">Hubungi Kami</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a href={waLink(contact.whatsapp)} target="_blank" rel="noreferrer" className="hover:text-white">
                WhatsApp {contact.whatsappLabel}
              </a>
            </li>
            <li>
              <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noreferrer" className="hover:text-white">
                @{contact.instagram}
              </a>
            </li>
            {contact.strava && <li>
              <a href={contact.strava} target="_blank" rel="noreferrer" className="hover:text-white">
                Strava Club
              </a>
            </li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/45">
        © {new Date().getFullYear()} {site.name}
      </div>
    </footer>
  );
}
