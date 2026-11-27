import QRCode from "qrcode";

/** QR code (SVG) berisi nomor BIB — dirender di server */
export async function BibQr({ bib, size = 160, className = "" }: { bib: string; size?: number; className?: string }) {
  const svg = await QRCode.toString(bib, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0c0b1d", light: "#ffffff" } });
  return (
    <div
      className={className}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`QR code BIB ${bib}`}
      dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", `<svg width="${size}" height="${size}" `) }}
    />
  );
}
