"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Track } from "@/content/tracks";
import type { ReplayData, ReplayRunner } from "@/lib/replay";

const W = 1080;
const H = 1920;
const INTRO = 2500;
const OUTRO = 6500;
const C = {
  ink: "#0c0b1d",
  ink2: "#16142e",
  ember: "#e8392b",
  dusk: "#7b2ff2",
  men: "#38bdf8",
  women: "#f472b6",
  gold: "#fbbf24",
  silver: "#e5e7eb",
  bronze: "#f59e0b",
  dim: "rgba(255,255,255,0.35)",
};

const hm = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(11, 16);
const dur = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** km pelari pada jam T (interpolasi linear antar titik yang tercatat) */
function kmAt(r: ReplayRunner, T: number): { km: number; done: boolean; stopped: boolean } {
  const p = r.pts;
  if (T <= p[0][1]) return { km: 0, done: false, stopped: false };
  for (let i = 1; i < p.length; i++) {
    if (T <= p[i][1]) {
      const f = (T - p[i - 1][1]) / Math.max(1, p[i][1] - p[i - 1][1]);
      return { km: p[i - 1][0] + f * (p[i][0] - p[i - 1][0]), done: false, stopped: false };
    }
  }
  const last = p[p.length - 1];
  // tidak finish (DNF / belum ada data): berhenti di titik terakhir, jadi abu-abu setelah 1 jam
  return { km: last[0], done: r.finished, stopped: !r.finished && T > last[1] + 3600_000 };
}

export function RaceReplay({ data, track, initialBib }: { data: ReplayData; track: Track; initialBib?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cat, setCat] = useState(() => {
    const counts = data.categories.map((c) => data.runners.filter((r) => r.cat === c.id).length);
    return data.categories[counts.indexOf(Math.max(...counts))]?.id ?? "";
  });
  const [bib, setBib] = useState((initialBib ?? "").toUpperCase());
  const [playing, setPlaying] = useState(false);
  /** "me" = replay pribadi satu pelari (butuh BIB), "all" = semua pelari */
  const [mode, setMode] = useState<"all" | "me">(initialBib ? "me" : "all");
  const [rec, setRec] = useState<"" | "rec" | "done">("");
  const [videoUrl, setVideoUrl] = useState<{ url: string; ext: string } | null>(null);
  const [err, setErr] = useState("");
  const [secs, setSecs] = useState(45);
  const clock = useRef({ start: 0, offset: 0 });

  const category = data.categories.find((c) => c.id === cat);
  const runners = useMemo(() => data.runners.filter((r) => r.cat === cat && r.pts.length > 0), [data.runners, cat]);
  const hi = runners.find((r) => r.bib === bib) ?? null;
  const t0 = runners.length ? Math.min(...runners.map((r) => r.pts[0][1])) : 0;
  const me = mode === "me" && hi ? hi : null;
  const tEndAll = runners.length ? Math.max(...runners.map((r) => r.pts[r.pts.length - 1][1])) : 0;
  // replay pribadi selesai saat pelari itu finish / berhenti
  const tEnd = me ? me.pts[me.pts.length - 1][1] + 5 * 60_000 : tEndAll;
  const PLAY = secs * 1000;
  const TOTAL = INTRO + PLAY + OUTRO;

  // proyeksi jalur ke area peta
  const geo = useMemo(() => {
    const lat0 = track.pts.reduce((a, p) => a + p[0], 0) / track.pts.length;
    const k = Math.cos((lat0 * Math.PI) / 180);
    const xs = track.pts.map((p) => p[1] * k);
    const ys = track.pts.map((p) => -p[0]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const box = { x: 70, y: 360, w: W - 140, h: 860 };
    const s = Math.min(box.w / (x1 - x0), box.h / (y1 - y0));
    const ox = box.x + (box.w - (x1 - x0) * s) / 2;
    const oy = box.y + (box.h - (y1 - y0) * s) / 2;
    const xy = track.pts.map((_, i) => [ox + (xs[i] - x0) * s, oy + (ys[i] - y0) * s] as [number, number]);
    const eMin = Math.min(...track.pts.map((p) => p[2]));
    const eMax = Math.max(...track.pts.map((p) => p[2]));
    return { xy, eMin, eMax };
  }, [track]);

  /** km kategori → titik di peta */
  const at = (kmCat: number) => {
    const target = (kmCat / (category?.distanceKm || track.km)) * track.km;
    const pts = track.pts;
    let i = 1;
    while (i < pts.length - 1 && pts[i][3] < target) i++;
    const f = Math.min(1, Math.max(0, (target - pts[i - 1][3]) / Math.max(1e-6, pts[i][3] - pts[i - 1][3])));
    const a = geo.xy[i - 1];
    const b = geo.xy[i];
    return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])] as [number, number];
  };

  const draw = (elapsed: number) => {
    const g = canvasRef.current?.getContext("2d");
    if (!g || !category) return;
    const display = getComputedStyle(canvasRef.current!).getPropertyValue("--font-heading").trim() || "sans-serif";
    const body = getComputedStyle(canvasRef.current!).getPropertyValue("--font-body").trim() || "sans-serif";
    const T = elapsed < INTRO ? t0 : elapsed < INTRO + PLAY ? t0 + ((elapsed - INTRO) / PLAY) * (tEnd - t0) : tEnd;

    // latar
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, C.ink);
    bg.addColorStop(1, C.ink2);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * 0.8, 200, 0, W * 0.8, 200, 700);
    glow.addColorStop(0, "rgba(123,47,242,0.35)");
    glow.addColorStop(1, "rgba(123,47,242,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    // judul & jam
    g.textAlign = "left";
    g.fillStyle = C.ember;
    g.font = `700 30px ${body}`;
    g.fillText(me ? "MY RACE REPLAY" : "RACE REPLAY", 70, 110);
    g.fillStyle = "#fff";
    g.font = `800 64px ${display}`;
    g.fillText((me ? me.name : data.title).toUpperCase(), 70, 180, W - 140);
    g.fillStyle = C.dim;
    g.font = `500 30px ${body}`;
    g.fillText(me ? `BIB ${me.bib} · ${category.name} · ${data.title}` : `${category.name} · ${data.dateLabel}`, 70, 228, W - 140);
    g.textAlign = "right";
    g.fillStyle = "#fff";
    g.font = `800 88px ${display}`;
    g.fillText(hm(T), W - 70, 320);
    g.textAlign = "left";
    g.fillStyle = C.dim;
    g.font = `600 28px ${body}`;
    g.fillText("WAKTU LOMBA", 70, 280);
    g.fillStyle = "#fff";
    g.font = `700 48px ${body}`;
    g.fillText(dur(T - t0), 70, 330);

    // jalur
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = "rgba(255,255,255,0.12)";
    g.lineWidth = 22;
    g.beginPath();
    geo.xy.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.55)";
    g.lineWidth = 5;
    g.stroke();
    if (me) {
      // jejak yang sudah dilewati pelari
      const k = kmAt(me, T).km;
      const target = (k / (category.distanceKm || track.km)) * track.km;
      g.strokeStyle = C.ember;
      g.lineWidth = 12;
      g.beginPath();
      let started = false;
      for (let i = 0; i < track.pts.length && track.pts[i][3] <= target; i++) {
        const [x, y] = geo.xy[i];
        if (started) g.lineTo(x, y);
        else {
          g.moveTo(x, y);
          started = true;
        }
      }
      if (started) {
        const [x, y] = at(k);
        g.lineTo(x, y);
        g.stroke();
      }
    }

    // start/finish & checkpoint
    const marker = (km: number, label: string, color: string) => {
      const [x, y] = at(km);
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, 14, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 4;
      g.stroke();
      g.font = `700 26px ${body}`;
      const w = g.measureText(label).width + 24;
      const lx = Math.min(W - 40 - w, Math.max(40, x + 22));
      g.fillStyle = "rgba(12,11,29,0.85)";
      g.beginPath();
      g.roundRect(lx, y - 20, w, 40, 10);
      g.fill();
      g.fillStyle = "#fff";
      g.textAlign = "left";
      g.fillText(label, lx + 12, y + 9);
    };
    marker(0, "START / FINISH", C.ember);
    data.checkpoints.forEach((c) => marker(c.km, `${c.name} · KM ${c.km.toString().replace(".", ",")}`, "#fff"));

    // posisi semua pelari
    const pos = runners.map((r) => ({ r, ...kmAt(r, T) }));
    const order = [...pos].sort((a, b) => {
      if (a.done !== b.done) return a.done ? -1 : 1;
      if (a.done && b.done) return a.r.pts[a.r.pts.length - 1][1] - b.r.pts[b.r.pts.length - 1][1];
      return b.km - a.km;
    });
    const place = new Map(order.map((p, i) => [p.r.bib, i + 1]));
    const medal = [C.gold, C.silver, C.bronze];

    const dot = (p: (typeof pos)[number], big: boolean) => {
      if (p.done && T > p.r.pts[p.r.pts.length - 1][1] + 20 * 60_000 && !big) return; // finisher hilang perlahan dari peta
      const [x, y] = at(p.km);
      const pl = place.get(p.r.bib)!;
      g.globalAlpha = p.stopped ? 0.35 : me && !big ? 0.3 : 1;
      g.fillStyle = p.stopped ? "#888" : big ? C.ember : pl <= 3 && T > t0 ? medal[pl - 1] : p.r.gender === "P" ? C.women : C.men;
      g.beginPath();
      g.arc(x, y, big ? 20 : me ? 8 : pl <= 3 ? 14 : 10, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 3;
      g.stroke();
      g.globalAlpha = 1;
    };
    pos.filter((p) => p.r !== hi).forEach((p) => dot(p, false));
    if (hi) {
      const p = pos.find((x) => x.r === hi)!;
      dot(p, true);
      const [x, y] = at(p.km);
      const label = `${hi.name.split(" ")[0]} · #${place.get(hi.bib)}`;
      g.font = `800 34px ${display}`;
      const w = g.measureText(label).width + 28;
      const lx = Math.min(W - 40 - w, Math.max(40, x - w / 2));
      g.fillStyle = C.ember;
      g.beginPath();
      g.roundRect(lx, y - 78, w, 48, 12);
      g.fill();
      g.fillStyle = "#fff";
      g.textAlign = "left";
      g.fillText(label, lx + 14, y - 42);
    }

    // profil elevasi
    const ex = 70, ey = 1250, ew = W - 140, eh = 150;
    g.beginPath();
    track.pts.forEach((p, i) => {
      const x = ex + (p[3] / track.km) * ew;
      const y = ey + eh - ((p[2] - geo.eMin) / Math.max(1, geo.eMax - geo.eMin)) * eh;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.lineTo(ex + ew, ey + eh);
    g.lineTo(ex, ey + eh);
    g.closePath();
    const eg = g.createLinearGradient(0, ey, 0, ey + eh);
    eg.addColorStop(0, "rgba(232,57,43,0.55)");
    eg.addColorStop(1, "rgba(232,57,43,0.05)");
    g.fillStyle = eg;
    g.fill();
    g.fillStyle = C.dim;
    g.font = `600 22px ${body}`;
    g.textAlign = "left";
    g.fillText(`${Math.round(geo.eMax)} mdpl`, ex, ey - 8);
    g.textAlign = "right";
    g.fillText(`${category.distanceKm} km · ${track.gain} m+`, ex + ew, ey - 8);
    for (const p of pos) {
      if (p.stopped || (p.done && p.r !== hi)) continue;
      const x = ex + (p.km / category.distanceKm) * ew;
      g.fillStyle = p.r === hi ? C.ember : p.r.gender === "P" ? C.women : C.men;
      g.globalAlpha = p.r === hi ? 1 : 0.8;
      g.fillRect(x - 2, ey + eh + 6, 4, p.r === hi ? 26 : 16);
      g.globalAlpha = 1;
    }

    // papan posisi / panel pribadi
    const ly = 1470;
    if (me) drawMine(g, me, T, place.get(me.bib) ?? 0, order.length, ly, display, body, data.checkpoints);
    else {
    g.textAlign = "left";
    g.fillStyle = C.ember;
    g.font = `700 26px ${body}`;
    g.fillText(T >= tEnd ? "HASIL AKHIR" : "POSISI SAAT INI", 70, ly);
    const rows = order.slice(0, 5);
    if (hi && !rows.some((p) => p.r === hi)) rows.push(order.find((p) => p.r === hi)!);
    rows.forEach((p, i) => {
      const y = ly + 30 + i * 62;
      const isHi = p.r === hi;
      g.fillStyle = isHi ? "rgba(232,57,43,0.25)" : i % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)";
      g.beginPath();
      g.roundRect(60, y, W - 120, 54, 12);
      g.fill();
      const pl = place.get(p.r.bib)!;
      g.fillStyle = pl <= 3 ? medal[pl - 1] : "#fff";
      g.font = `800 34px ${display}`;
      g.textAlign = "left";
      g.fillText(String(pl), 80, y + 39);
      g.fillStyle = "#fff";
      g.font = `600 30px ${body}`;
      g.fillText(p.r.name, 140, y + 38, 560);
      g.textAlign = "right";
      g.font = `700 30px ${body}`;
      g.fillStyle = p.done ? C.gold : p.stopped ? C.dim : "#fff";
      g.fillText(p.done ? dur(p.r.pts[p.r.pts.length - 1][1] - p.r.pts[0][1]) : p.stopped ? "DNF" : `${p.km.toFixed(1).replace(".", ",")} km`, W - 80, y + 38);
    });
    }

    g.textAlign = "center";
    g.fillStyle = C.dim;
    g.font = `600 24px ${body}`;
    g.fillText("altiprobolinggo.id", W / 2, H - 40);

    // intro
    if (elapsed < INTRO) {
      const a = elapsed < INTRO - 600 ? 1 : (INTRO - elapsed) / 600;
      g.globalAlpha = a * 0.85;
      g.fillStyle = C.ink;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = a;
      g.fillStyle = C.ember;
      g.font = `700 36px ${body}`;
      g.fillText(me ? "MY RACE REPLAY" : "RACE REPLAY", W / 2, H / 2 - 120);
      g.fillStyle = "#fff";
      g.font = `800 96px ${display}`;
      wrap(g, (me ? me.name : data.title).toUpperCase(), W / 2, H / 2, W - 160, 100);
      g.fillStyle = C.dim;
      g.font = `500 34px ${body}`;
      g.fillText(me ? `BIB ${me.bib} · ${data.title}` : `${category.name} · ${runners.length} pelari`, W / 2, H / 2 + 230, W - 120);
      g.globalAlpha = 1;
    }

    // outro: kartu hasil pribadi
    if (me && elapsed > INTRO + PLAY + 800) {
      const a = Math.min(1, (elapsed - INTRO - PLAY - 800) / 600);
      g.globalAlpha = a * 0.98;
      g.fillStyle = C.ink;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = a;
      g.textAlign = "center";
      g.fillStyle = C.ember;
      g.font = `700 36px ${body}`;
      g.fillText(me.finished ? (me.status === "OVER_COT" ? "FINISHER · OVER COT" : "FINISHER") : "TERIMA KASIH SUDAH BERJUANG", W / 2, 370);
      g.fillStyle = "#fff";
      g.font = `800 100px ${display}`;
      wrap(g, me.name.toUpperCase(), W / 2, 560, W - 140, 104);
      g.fillStyle = C.dim;
      g.font = `500 32px ${body}`;
      g.fillText(`BIB ${me.bib} · ${category.name}`, W / 2, 720, W - 120);
      const stats: [string, string][] = me.finished
        ? [
            ["WAKTU", me.chipMs ? dur(me.chipMs) : "-"],
            ["OVERALL RANK", me.rank ? `${me.rank}` : "-"],
            [`GENDER RANK (${me.gender === "L" ? "PUTRA" : "PUTRI"})`, me.genderRank ? `${me.genderRank}` : "-"],
            ["PACE", me.chipMs ? pace(me.chipMs, category.distanceKm) : "-"],
          ]
        : [
            ["JARAK TEMPUH", `${me.pts[me.pts.length - 1][0].toString().replace(".", ",")} km`],
            ["STATUS", me.status === "DNF" ? "DNF" : "DI JALUR"],
          ];
      stats.forEach(([label, val], i) => {
        const y = 820 + i * 200;
        g.fillStyle = "rgba(255,255,255,0.06)";
        g.beginPath();
        g.roundRect(110, y, W - 220, 170, 24);
        g.fill();
        g.fillStyle = C.dim;
        g.font = `700 28px ${body}`;
        g.fillText(label, W / 2, y + 55);
        g.fillStyle = i === 0 ? C.gold : "#fff";
        g.font = `800 84px ${display}`;
        g.fillText(val, W / 2, y + 140);
      });
      g.fillStyle = C.dim;
      g.font = `600 30px ${body}`;
      g.fillText(`${data.title} · ${data.dateLabel}`, W / 2, H - 120, W - 120);
      g.globalAlpha = 1;
    }

    // outro: podium
    if (!me && elapsed > INTRO + PLAY + 800) {
      const a = Math.min(1, (elapsed - INTRO - PLAY - 800) / 600);
      g.globalAlpha = a * 0.92;
      g.fillStyle = C.ink;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = a;
      g.textAlign = "center";
      g.fillStyle = C.ember;
      g.font = `700 34px ${body}`;
      g.fillText("PODIUM", W / 2, 330);
      g.fillStyle = "#fff";
      g.font = `800 80px ${display}`;
      g.fillText(category.name.toUpperCase(), W / 2, 420, W - 120);
      (["L", "P"] as const).forEach((gd, gi) => {
        const top = runners.filter((r) => r.gender === gd && r.genderRank && r.genderRank <= 3).sort((a, b) => a.genderRank! - b.genderRank!);
        if (!top.length) return;
        const y0 = 560 + gi * 560;
        g.fillStyle = gd === "L" ? C.men : C.women;
        g.font = `700 32px ${body}`;
        g.fillText(gd === "L" ? "PUTRA" : "PUTRI", W / 2, y0);
        top.forEach((r, i) => {
          const y = y0 + 70 + i * 130;
          g.fillStyle = medal[i];
          g.font = `800 56px ${display}`;
          g.textAlign = "left";
          g.fillText(String(i + 1), 110, y + 40);
          g.fillStyle = "#fff";
          g.font = `800 52px ${display}`;
          g.fillText(r.name.toUpperCase(), 190, y + 38, 600);
          g.fillStyle = C.dim;
          g.font = `600 30px ${body}`;
          g.textAlign = "right";
          g.fillText(r.chipMs ? dur(r.chipMs) : "", W - 110, y + 38);
          g.textAlign = "center";
        });
      });
      g.globalAlpha = 1;
    }
  };

  // loop animasi
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const e = playing ? clock.current.offset + (performance.now() - clock.current.start) : clock.current.offset;
      draw(Math.min(e, TOTAL));
      if (playing && e >= TOTAL) {
        setPlaying(false);
        clock.current.offset = TOTAL;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    document.fonts.ready.then(() => (raf = requestAnimationFrame(tick)));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, cat, bib, secs, runners, mode]);

  const play = (from = clock.current.offset >= TOTAL ? 0 : clock.current.offset) => {
    clock.current = { start: performance.now(), offset: from };
    setPlaying(true);
  };
  const pause = () => {
    clock.current = { start: 0, offset: clock.current.offset + (performance.now() - clock.current.start) };
    setPlaying(false);
  };

  const record = async () => {
    setErr("");
    const c = canvasRef.current;
    if (!c || typeof MediaRecorder === "undefined" || !c.captureStream) {
      setErr("Browser ini tidak bisa merekam video. Pakai Chrome di laptop.");
      return;
    }
    const type = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
    if (!type) {
      setErr("Browser ini tidak bisa merekam video. Pakai Chrome di laptop.");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl.url);
    setVideoUrl(null);
    const stream = c.captureStream(30);
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: type.split(";")[0] });
      setVideoUrl({ url: URL.createObjectURL(blob), ext: type.startsWith("video/mp4") ? "mp4" : "webm" });
      setRec("done");
    };
    setRec("rec");
    mr.start(1000);
    play(0);
    setTimeout(() => mr.state !== "inactive" && mr.stop(), TOTAL + 300);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <canvas ref={canvasRef} width={W} height={H} className="mx-auto w-full max-w-[420px] rounded-2xl shadow-2xl" />
      <div className="space-y-4">
        <div className="card space-y-3 p-5">
          {data.categories.length > 1 && (
            <label className="block">
              <span className="label">Kategori</span>
              <select value={cat} onChange={(e) => setCat(e.target.value)} className="input" disabled={rec === "rec"}>
                {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
          <label className="block">
            <span className="label">Sorot pelari (nomor BIB)</span>
            <input
              value={bib}
              onChange={(e) => setBib(e.target.value.toUpperCase().trim())}
              placeholder="mis. B081"
              className="input font-mono uppercase"
              disabled={rec === "rec"}
            />
            {bib && !hi && <span className="mt-1 block text-xs text-ember">BIB tidak ditemukan / tidak start.</span>}
            {hi && <span className="mt-1 block text-xs text-ink/60">Titik merah = {hi.name}</span>}
          </label>
          <div>
            <span className="label">Jenis replay</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["all", "Semua pelari"],
                  ["me", "Pribadi (1 pelari)"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  disabled={rec === "rec" || (m === "me" && !hi)}
                  onClick={() => setMode(m)}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold ring-1 disabled:opacity-40 ${mode === m || (m === "all" && !me) ? "bg-ink text-white ring-ink" : "ring-ink/15 hover:bg-sand"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {!hi && <span className="mt-1 block text-xs text-ink/50">Isi BIB dulu untuk replay pribadi.</span>}
          </div>
          <label className="block">
            <span className="label">Durasi animasi: {secs} detik (+ intro & podium)</span>
            <input type="range" min={20} max={90} step={5} value={secs} onChange={(e) => setSecs(Number(e.target.value))} className="w-full accent-ember" disabled={rec === "rec"} />
          </label>
          <div className="flex flex-wrap gap-2">
            {playing ? (
              <button type="button" onClick={pause} className="btn-ghost" disabled={rec === "rec"}>⏸ Jeda</button>
            ) : (
              <button type="button" onClick={() => play()} className="btn-ghost">▶ Putar</button>
            )}
            <button type="button" onClick={() => play(0)} className="btn-ghost" disabled={rec === "rec"}>↺ Ulang</button>
            <button type="button" onClick={record} className="btn-primary" disabled={rec === "rec"}>
              {rec === "rec" ? "● Merekam… jangan pindah tab" : "🎬 Rekam video"}
            </button>
          </div>
          {err && <p className="text-sm text-ember">{err}</p>}
          {videoUrl && (
            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
              Video siap ✓{" "}
              <a href={videoUrl.url} download={`race-replay-${me ? `${me.bib}-${me.name}`.replace(/[^\w-]+/g, "-") : cat}.${videoUrl.ext}`} className="font-semibold underline">
                Unduh video ({videoUrl.ext.toUpperCase()})
              </a>
              {videoUrl.ext === "webm" && <span className="mt-1 block text-xs">Format WEBM — kalau IG/TikTok menolak, rekam ulang pakai Chrome versi terbaru atau Safari (MP4).</span>}
            </div>
          )}
        </div>
        <p className="text-xs text-ink/50">
          Posisi pelari dihitung dari jam scan di start, tiap checkpoint, dan finish — di antaranya digambar dengan kecepatan rata-rata. Jalur dari GPX resmi.
        </p>
      </div>
    </div>
  );
}

const pace = (ms: number, km: number) => {
  const s = ms / 1000 / Math.max(km, 0.1);
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}/km`;
};

/** Panel bawah mode pribadi: posisi + waktu tiap titik yang sudah dilewati */
function drawMine(
  g: CanvasRenderingContext2D,
  me: ReplayRunner,
  T: number,
  place: number,
  total: number,
  ly: number,
  display: string,
  body: string,
  cps: ReplayData["checkpoints"],
) {
  const { km, done, stopped } = kmAt(me, T);
  g.textAlign = "left";
  g.fillStyle = C.ember;
  g.font = `700 26px ${body}`;
  g.fillText("POSISI", 70, ly);
  g.fillStyle = "#fff";
  g.font = `800 110px ${display}`;
  g.fillText(`#${place}`, 64, ly + 105);
  g.fillStyle = C.dim;
  g.font = `600 28px ${body}`;
  g.fillText(`dari ${total} pelari`, 70, ly + 145);
  g.fillStyle = done ? C.gold : stopped ? C.dim : "#fff";
  g.font = `800 56px ${display}`;
  g.fillText(done ? "FINISH ✓" : stopped ? "DNF" : `${km.toFixed(1).replace(".", ",")} km`, 70, ly + 225);

  // daftar titik: start, CP, finish (yang sudah dilewati menyala)
  const rows = me.pts.map((p, i) => ({
    label:
      i === 0
        ? "Start"
        : i === me.pts.length - 1 && me.finished
          ? "Finish"
          : cps.find((c) => Math.abs(c.km - p[0]) < 0.01)?.name ?? `KM ${p[0].toString().replace(".", ",")}`,
    val: i === 0 ? hm(p[1]) : dur(p[1] - me.pts[0][1]),
    reached: T >= p[1],
  }));
  const x0 = 470;
  rows.forEach((row, i) => {
    const y = ly + 10 + i * 66;
    g.fillStyle = row.reached ? "rgba(232,57,43,0.22)" : "rgba(255,255,255,0.05)";
    g.beginPath();
    g.roundRect(x0, y, W - x0 - 60, 56, 12);
    g.fill();
    g.globalAlpha = row.reached ? 1 : 0.35;
    g.fillStyle = "#fff";
    g.textAlign = "left";
    g.font = `600 28px ${body}`;
    g.fillText(`${row.reached ? "✓ " : ""}${row.label}`, x0 + 18, y + 38);
    g.textAlign = "right";
    g.font = `700 28px ${body}`;
    g.fillText(row.reached ? row.val : "--:--", W - 78, y + 38);
    g.globalAlpha = 1;
  });
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  lines.push(cur);
  lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh));
}
