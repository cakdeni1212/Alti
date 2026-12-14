import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { CertDesign, EventItem } from "@/content/site";
import { resultsVisible } from "@/content/site";
import { db } from "@/lib/db";
import { computeResults, formatDuration, formatPace } from "@/lib/results";
import { certLines, jpegToPdfBytes, nameFit, SIZE, type CertData } from "@/lib/cert";

export type CertJob = { design: CertDesign; data: CertData; filename: string };

/** Data sertifikat peserta (hanya untuk event dengan desain sertifikat sendiri) */
export async function participantCert(event: EventItem, bib: string): Promise<CertJob | null> {
  if (!event.certificate?.bg || !resultsVisible(event)) return null;
  const [regs, records] = await Promise.all([db.list(event.slug), db.listTiming(event.slug)]);
  const r = computeResults(event, regs, records).find((x) => x.bib === bib.toUpperCase());
  if (!r) return null;
  const kind = r.status === "FINISHED" ? "finisher" : r.status === "OVER_COT" || r.status === "DNF" ? "peserta" : null;
  if (!kind) return null;
  return {
    design: event.certificate,
    filename: `Sertifikat-${event.slug}-${r.bib}`,
    data: {
      name: r.name,
      kind,
      category: r.categoryName,
      time: formatDuration(r.chipMs),
      rank: r.rank ? `${r.rank}` : undefined,
      genderRank: r.genderRank ? `${r.genderRank} (${r.gender === "L" ? "putra" : "putri"})` : undefined,
      pace: r.paceSecPerKm ? formatPace(r.paceSecPerKm) : undefined,
      bib: r.bib,
    },
  };
}

/** Data sertifikat panitia / sweeper */
export function crewCert(event: EventItem, id: string): CertJob | null {
  const m = event.crew?.find((c) => c.id === id);
  if (!m || !event.certificate?.bg) return null;
  const cat = m.category ? event.categories.find((c) => c.id === m.category) : undefined;
  return {
    design: event.certificate,
    filename: `Sertifikat-${event.slug}-${m.role}-${m.name}`.replace(/[^\w-]+/g, "-"),
    data: { name: m.name, kind: "crew", role: m.role, category: cat?.name ?? "" },
  };
}

/* ---------- font (TTF dari Google Fonts, disimpan di memori) ---------- */
let fontsP: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 700 | 800 }[]> | null = null;
function fonts() {
  fontsP ??= (async () => {
    const css = await fetch("https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Inter:wght@500;700").then((r) => r.text());
    const blocks = [...css.matchAll(/font-family: '([^']+)';[\s\S]*?font-weight: (\d+);[\s\S]*?url\(([^)]+\.ttf)\)/g)];
    if (blocks.length < 3) throw new Error("Font tidak tersedia");
    return Promise.all(
      blocks.map(async ([, name, w, url]) => ({ name, weight: Number(w) as 500 | 700 | 800, data: await fetch(url).then((r) => r.arrayBuffer()) })),
    );
  })().catch((e) => {
    fontsP = null;
    throw e;
  });
  return fontsP;
}

/** Render sertifikat (desain panitia + teks) jadi JPEG di server — sama dengan tampilan di layar */
export async function renderCertJpeg(job: CertJob, origin: string, W = 3508) {
  const { design, data } = job;
  const H = Math.round((W * 210) / 297);
  const bgRes = await fetch(new URL(design.bg!, origin));
  if (!bgRes.ok) throw new Error("Desain sertifikat tidak bisa dimuat");
  const bgType = bgRes.headers.get("content-type") || "image/jpeg";
  const bg = `data:${bgType};base64,${Buffer.from(await bgRes.arrayBuffer()).toString("base64")}`;

  const cq = W / 100;
  const k = design.size / 100;
  const name = data.name.toUpperCase();
  // nama panjang diperkecil (perkiraan lebar huruf Barlow Condensed ±0,5 em) supaya muat 90% lebar
  const namePx = Math.min(SIZE.name * k * nameFit(data.name) * cq, (W * 0.9) / Math.max(name.length * 0.5, 1));
  const lines = certLines(data, design);
  const lh = SIZE.gap * k * cq;

  const img = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", color: design.color }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={bg} width={W} height={H} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }} />
        <div
          style={{
            position: "absolute",
            left: 0,
            width: W,
            top: (design.nameY / 100) * H - namePx / 2,
            height: namePx,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            fontFamily: "Barlow Condensed",
            fontWeight: 800,
            fontSize: namePx,
            lineHeight: 1,
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            width: W,
            top: (design.detailY / 100) * H - (lines.length * lh) / 2,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            fontFamily: "Inter",
          }}
        >
          {lines.map((l, i) => {
            const px = (i === 0 ? SIZE.line1 : SIZE.line2) * k * cq;
            return (
              <div
                key={i}
                style={{
                  height: lh,
                  display: "flex",
                  alignItems: "center",
                  fontSize: px,
                  fontWeight: i === 0 ? 700 : 500,
                  letterSpacing: i === 0 ? px * 0.2 : 0,
                  whiteSpace: "pre",
                }}
              >
                {l}
              </div>
            );
          })}
        </div>
      </div>
    ),
    { width: W, height: H, fonts: await fonts() },
  );
  const png = Buffer.from(await img.arrayBuffer());
  const jpg = await sharp(png).jpeg({ quality: 90 }).toBuffer();
  return { jpg, W, H };
}

/** Response unduhan: ?f=pdf (bawaan) atau ?f=jpg */
export async function certFileResponse(job: CertJob, req: Request) {
  const url = new URL(req.url);
  const f = url.searchParams.get("f") === "jpg" ? "jpg" : "pdf";
  const { jpg, W, H } = await renderCertJpeg(job, url.origin);
  const body = f === "jpg" ? new Uint8Array(jpg) : jpegToPdfBytes(new Uint8Array(jpg), W, H);
  return new Response(body as BodyInit, {
    headers: {
      "Content-Type": f === "jpg" ? "image/jpeg" : "application/pdf",
      "Content-Disposition": `attachment; filename="${job.filename}.${f}"`,
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
