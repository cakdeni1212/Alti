"use client";

import { useState, useSyncExternalStore } from "react";
import type { CertDesign } from "@/content/site";
import { certLines, jpegToPdfBytes, nameFit, SIZE, type CertData } from "@/lib/cert";

export { certLines, type CertData } from "@/lib/cert";

/** Sertifikat dengan gambar desain panitia (rasio A4 mendatar) */
export function CustomCertificate({ design, data, className = "" }: { design: CertDesign; data: CertData; className?: string }) {
  const k = design.size / 100;
  const lines = certLines(data, design);
  return (
    <div
      className={`cert-card relative aspect-[297/210] w-full overflow-hidden bg-white [container-type:inline-size] ${className}`}
      style={{ color: design.color, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {design.bg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={design.bg} alt="" className="absolute inset-0 h-full w-full object-cover" crossOrigin="anonymous" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[repeating-linear-gradient(45deg,#f4efe6_0_12px,#fff_12px_24px)] text-sm text-ink/40" />
      )}
      <div
        className="font-display absolute inset-x-[5%] -translate-y-1/2 whitespace-nowrap text-center font-extrabold uppercase leading-none"
        style={{ top: `${design.nameY}%`, fontSize: `${SIZE.name * k * nameFit(data.name)}cqw` }}
      >
        {data.name}
      </div>
      <div className="absolute inset-x-[5%] -translate-y-1/2 text-center" style={{ top: `${design.detailY}%` }}>
        {lines.map((l, i) => (
          <div
            key={i}
            className={i === 0 ? "font-bold tracking-[0.2em]" : "font-medium"}
            style={{ fontSize: `${(i === 0 ? SIZE.line1 : SIZE.line2) * k}cqw`, lineHeight: `${SIZE.gap * k}cqw` }}
          >
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Gambar sertifikat ke canvas (resolusi cetak A4 300 dpi) */
async function renderCanvas(design: CertDesign, data: CertData, W = 3508): Promise<HTMLCanvasElement> {
  // onload (bukan img.decode()) — decode() sering gagal di Safari untuk gambar besar
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("Gagal memuat desain"));
    im.src = design.bg!;
  });
  const H = Math.round((W * 210) / 297);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  // object-cover
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  g.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);

  const probe = document.createElement("span");
  probe.className = "font-display";
  document.body.appendChild(probe);
  const display = getComputedStyle(probe).fontFamily;
  probe.remove();
  const body = getComputedStyle(document.body).fontFamily;
  const cq = W / 100;
  const k = design.size / 100;
  await Promise.all([document.fonts.load(`800 100px ${display}`), document.fonts.load(`700 50px ${body}`), document.fonts.load(`500 50px ${body}`)]);

  g.fillStyle = design.color;
  g.textAlign = "center";
  g.textBaseline = "middle";

  let namePx = SIZE.name * k * nameFit(data.name) * cq;
  g.font = `800 ${namePx}px ${display}`;
  const maxW = W * 0.9;
  const w = g.measureText(data.name.toUpperCase()).width;
  if (w > maxW) {
    namePx *= maxW / w;
    g.font = `800 ${namePx}px ${display}`;
  }
  g.fillText(data.name.toUpperCase(), W / 2, (design.nameY / 100) * H);

  const lines = certLines(data, design);
  const lh = SIZE.gap * k * cq;
  let y = (design.detailY / 100) * H - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => {
    const px = (i === 0 ? SIZE.line1 : SIZE.line2) * k * cq;
    g.font = `${i === 0 ? 700 : 500} ${px}px ${body}`;
    if (i === 0 && "letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px * 0.2}px`;
    else if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    g.fillText(l, W / 2, y);
    y += lh;
  });

  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar"))), type, q));

async function jpegToPdf(jpeg: Blob, w: number, h: number): Promise<Blob> {
  return new Blob([jpegToPdfBytes(new Uint8Array(await jpeg.arrayBuffer()), w, h) as BlobPart], { type: "application/pdf" });
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Simpan file. iPhone/iPad: menu bagikan bawaan (ada "Simpan ke Foto"/"Simpan ke File").
 * Android & laptop: unduh biasa — menu bagikan Android tidak punya opsi simpan, dan
 * aplikasi tujuan (Drive/Files/Galeri) sering gagal memuat file dari situ.
 */
async function saveOrShare(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (isIOS() && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // dibatalkan user
    }
  }
  save(blob, filename);
}

const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1));
const noop = () => () => {};
const isTouch = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
/** Browser di dalam aplikasi (WA, IG, FB, TikTok, Line) — sering tidak bisa mengunduh file */
const inAppBrowser = () => typeof navigator !== "undefined" && /FBAN|FBAV|Instagram|Line\/|WhatsApp|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent);

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(b);
  });

type Ready = { jpg: Blob; w: number; h: number; preview: string; pdf?: Blob };

export function DownloadCertButtons({ design, data, filename, fileUrl }: { design: CertDesign; data: CertData; filename: string; fileUrl: string }) {
  // Android & HP lain (selain iPhone): unduh file yang dibuat di server lewat link biasa —
  // tidak bergantung memori HP / dukungan browser (juga jalan di browser dalam WA/IG).
  const nonIosPhone = useSyncExternalStore(noop, () => isTouch() && !isIOS(), () => false);
  const [forceServer, setServerMode] = useState(false);
  const serverMode = nonIosPhone || forceServer;
  const [busy, setBusy] = useState<"" | "pdf" | "jpg">("");
  const [err, setErr] = useState("");
  const [ready, setReady] = useState<Ready | null>(null);
  const [copied, setCopied] = useState(false);

  /** Gambar sekali, lalu dipakai ulang. Kalau HP kehabisan memori, ulangi dengan resolusi lebih kecil. */
  const prepare = async (): Promise<Ready> => {
    if (ready) return ready;
    let lastErr: unknown;
    for (const W of [3508, 2480, 1754]) {
      try {
        const c = await renderCanvas(design, data, W);
        const jpg = await toBlob(c, "image/jpeg", 0.92);
        // pratinjau kecil (ringan untuk HP); file yang disimpan tetap resolusi penuh
        const p = document.createElement("canvas");
        p.width = 1600;
        p.height = Math.round((1600 * c.height) / c.width);
        p.getContext("2d")!.drawImage(c, 0, 0, p.width, p.height);
        const preview = await blobToDataUrl(await toBlob(p, "image/jpeg", 0.85));
        p.width = p.height = 0;
        const r = { jpg, w: c.width, h: c.height, preview };
        c.width = c.height = 0; // lepas memori canvas
        setReady(r);
        return r;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  const pdfOf = async (r: Ready) => {
    if (!r.pdf) {
      r.pdf = await jpegToPdf(r.jpg, r.w, r.h);
      setReady({ ...r });
    }
    return r.pdf;
  };

  const run = async (kind: "pdf" | "jpg") => {
    setBusy(kind);
    setErr("");
    try {
      const r = await prepare();
      // Laptop: langsung unduh. HP: tampilkan panel, karena unduhan otomatis setelah proses lama
      // diblokir browser HP (harus dari ketukan langsung).
      if (!isTouch()) {
        if (kind === "jpg") save(r.jpg, `${filename}.jpg`);
        else save(await pdfOf(r), `${filename}.pdf`);
      } else await pdfOf(r);
    } catch {
      setServerMode(true);
      setErr("Browser ini gagal membuat file — pakai tombol unduh di atas (dibuat di server).");
    } finally {
      setBusy("");
    }
  };

  const showPanel = ready && isTouch();

  if (serverMode)
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="flex flex-wrap gap-2">
          <a href={`${fileUrl}?f=pdf`} download={`${filename}.pdf`} className="btn-primary" onClick={() => setErr("")}>
            ⬇ Download PDF
          </a>
          <a href={`${fileUrl}?f=jpg`} download={`${filename}.jpg`} className="btn-ghost" onClick={() => setErr("")}>
            ⬇ Gambar (JPG)
          </a>
        </div>
        <span className="text-xs text-ink/55">{err || "Tunggu ±10 detik, file masuk ke folder Download (cek notifikasi)."}</span>
      </div>
    );

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => run("pdf")} className="btn-primary">
          {busy === "pdf" ? "Menyiapkan…" : "⬇ Download PDF"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => run("jpg")} className="btn-ghost">
          {busy === "jpg" ? "Menyiapkan…" : "⬇ Gambar (JPG)"}
        </button>
      </div>
      {err && <span className="text-xs text-ember">{err}</span>}

      {showPanel && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setReady(null)}>
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 text-left sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-bold">Sertifikat siap ✓</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ready.preview} alt="Sertifikat" className="mt-3 w-full rounded-xl shadow" />
            <p className="mt-2 text-xs text-ink/55">
              {isIOS() ? "Pilih “Simpan ke Foto” / “Simpan ke File”." : "File tersimpan di folder Download (cek notifikasi)."} Kalau tombol di bawah tidak jalan:{" "}
              <b>tekan lama gambar di atas → Simpan gambar</b>.
            </p>
            <div className="mt-4 grid gap-2">
              <button type="button" onClick={() => saveOrShare(ready.jpg, `${filename}.jpg`)} className="btn-primary">
                🖼 Simpan gambar
              </button>
              {ready.pdf && (
                <button type="button" onClick={() => saveOrShare(ready.pdf!, `${filename}.pdf`)} className="btn-ghost">
                  📄 Simpan PDF
                </button>
              )}
            </div>
            {inAppBrowser() && (
              <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                Kamu membuka halaman ini dari aplikasi (WA / IG / FB). Kalau gagal menyimpan, buka di <b>Chrome</b> atau <b>Safari</b>: ketuk ⋮ / ⋯ di pojok → &quot;Buka di browser&quot;, atau
                <button
                  type="button"
                  className="ml-1 font-semibold underline"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(location.href).catch(() => {});
                    setCopied(true);
                  }}
                >
                  {copied ? "link tersalin ✓" : "salin link"}
                </button>
                .
              </div>
            )}
            <p className="mt-3 text-center text-xs text-ink/55">
              Masih gagal?{" "}
              <a href={`${fileUrl}?f=pdf`} className="font-semibold underline">unduh PDF dari server</a> ·{" "}
              <a href={`${fileUrl}?f=jpg`} className="font-semibold underline">gambar</a>
            </p>
            <button type="button" onClick={() => setReady(null)} className="mt-3 w-full text-sm text-ink/50">Tutup</button>
          </div>
        </div>
      )}
    </div>
  );
}
