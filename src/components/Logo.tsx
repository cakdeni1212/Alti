import Image from "next/image";
import logo from "../../public/logo-alti.png";

/** Logo resmi ALTI Kab. Probolinggo (public/logo-alti.png) + teks nama */
export function Logo({ light = false, size = "md" }: { light?: boolean; size?: "md" | "lg" }) {
  const h = size === "lg" ? "h-20" : "h-11";
  return (
    <span className="flex items-center gap-2.5">
      <Image src={logo} alt="Logo ALTI Kabupaten Probolinggo" priority className={`${h} w-auto`} />
      <span className="leading-none">
        <span className={`font-display block text-xl font-extrabold tracking-wide ${light ? "text-white" : "text-ink"}`}>
          ALTI
        </span>
        <span className={`block text-[10px] font-semibold uppercase tracking-[0.14em] ${light ? "text-white/70" : "text-ink/55"}`}>
          Kab. Probolinggo
        </span>
      </span>
    </span>
  );
}
