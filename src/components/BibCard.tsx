import Image from "next/image";
import type { BibDesign, BibPart, Sponsor } from "@/content/site";
import logo from "@/../public/logo-alti.png";

type Props = {
  bib: string;
  name: string;
  category: string;
  eventTitle: string;
  design?: BibDesign;
  /** QR code (server: <BibQr/>, pratinjau: kotak contoh) */
  qr: React.ReactNode;
  /** Sponsor event — yang dicentang "Cetak di BIB" & punya logo tampil kecil di bawah */
  sponsors?: Pick<Sponsor, "name" | "logo" | "onBib">[];
  className?: string;
};

const themes = {
  kaldera: {
    bg: "bg-kaldera",
    text: "text-white",
    sub: "text-white/80",
    number: "text-white",
    band: "bg-black/25",
  },
  malam: {
    bg: "bg-ink",
    text: "text-white",
    sub: "text-white/70",
    number: "text-ember",
    band: "bg-white/10",
  },
  terang: {
    bg: "bg-white",
    text: "text-ink",
    sub: "text-ink/60",
    number: "text-ink",
    band: "bg-ember text-white",
  },
} as const;

/**
 * Kartu BIB berwarna, rasio 20:14 (ukuran A5 landscape).
 * Ukuran teks memakai container query, jadi proporsional di layar maupun saat dicetak.
 */
export function BibCard({ bib, name, category, eventTitle, design, qr, sponsors = [], className = "" }: Props) {
  const hidden = new Set(design?.hide ?? []);
  const show = (part: BibPart) => !hidden.has(part);
  const logos = sponsors.filter((sp) => sp.onBib && sp.logo).slice(0, 10);
  const theme = design?.theme ?? "kaldera";
  const custom = theme === "custom" && design?.bg;
  const t =
    theme === "custom"
      ? design?.text === "dark"
        ? themes.terang
        : { ...themes.kaldera, bg: "bg-ink" }
      : themes[theme];

  return (
    <div
      className={`bib-card relative aspect-[20/14] w-full overflow-hidden rounded-[2cqw] ${t.bg} ${t.text} [container-type:inline-size] ${className}`}
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {custom ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={design!.bg} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : theme !== "terang" ? (
        <div className="absolute inset-0 opacity-70"><div className="contour h-full w-full" /></div>
      ) : (
        <div className="bg-kaldera absolute inset-x-0 top-0 h-[3cqw]" />
      )}

      {/* lubang peniti */}
      {show("holes") && [
        "left-[3cqw] top-[3cqw]",
        "right-[3cqw] top-[3cqw]",
        "left-[3cqw] bottom-[3cqw]",
        "right-[3cqw] bottom-[3cqw]",
      ].map((pos) => (
        <span key={pos} className={`absolute ${pos} h-[2.2cqw] w-[2.2cqw] rounded-full border-[0.3cqw] border-current opacity-40`} />
      ))}

      <div className="relative flex h-full flex-col px-[7cqw] pb-[5cqw] pt-[5cqw]">
        {/* header */}
        {show("header") && <div className="flex items-center gap-[2cqw]">
          {!custom && (
            <span className={`shrink-0 rounded-[1.2cqw] bg-ink/90 p-[0.6cqw]`}>
              <Image src={logo} alt="" className="h-[9cqw] w-auto" />
            </span>
          )}
          <div className="min-w-0">
            <div className={`truncate text-[2.4cqw] font-semibold uppercase tracking-[0.2em] ${t.sub}`}>ALTI Kab. Probolinggo</div>
            <div className="font-display truncate text-[4.4cqw] font-extrabold uppercase leading-tight">{eventTitle}</div>
          </div>
        </div>}

        {/* nomor */}
        <div className="flex flex-1 items-center justify-between gap-[3cqw]">
          <div className="min-w-0">
            <div className={`font-display text-[24cqw] font-extrabold leading-[0.85] tracking-tight ${t.number}`}>{bib}</div>
            {show("name") && <div className="font-display mt-[1.5cqw] truncate text-[6cqw] font-bold uppercase leading-none">{name}</div>}
          </div>
          {show("qr") && <div className="shrink-0 rounded-[2cqw] bg-white p-[1.2cqw] shadow-sm [&_svg]:h-[19cqw] [&_svg]:w-[19cqw]">{qr}</div>}
        </div>

        {/* logo sponsor */}
        {show("sponsors") && logos.length > 0 && (
          <div className="mb-[1.2cqw] flex items-center justify-center gap-x-[3.5cqw] overflow-hidden px-[2.5cqw]">
            {logos.map((sp, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={sp.logo} alt={sp.name} className="h-[5.2cqw] w-auto max-w-[18cqw] object-contain" />
            ))}
          </div>
        )}

        {/* footer */}
        {show("category") && <div className={`flex items-center justify-between gap-[2cqw] rounded-[1.5cqw] px-[2.5cqw] py-[1.2cqw] text-[2.6cqw] font-semibold uppercase tracking-wider ${t.band}`}>
          <span className="truncate">{category}</span>
          {design?.footer && <span className="truncate opacity-90">{design.footer}</span>}
        </div>}
      </div>
    </div>
  );
}
