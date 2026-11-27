"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

type Point = { id: string; label: string };
type Runner = { bib: string; name: string; category: string };
type Rec = {
  client_id: string;
  bib: string;
  point: string;
  time_ms: number;
  device: string;
  source: "scan" | "manual" | "gun";
  synced: boolean;
  error?: string;
};

type Props = {
  slug: string;
  title: string;
  prefix: string;
  points: Point[];
  categories: { id: string; name: string }[];
  roster: Runner[];
};

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function normBib(raw: string, prefix: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = s.match(/^([A-Z]*)(\d+)$/);
  if (!m) return s;
  return `${m[1] || prefix}${m[2].padStart(3, "0")}`;
}

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function beep(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 1200 : 300;
    g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (ok ? 0.12 : 0.35));
  } catch {}
  navigator.vibrate?.(ok ? 80 : [60, 60, 60]);
}

export function Scanner({ slug, title, prefix, points, categories, roster }: Props) {
  const qKey = `alti_timing_${slug}`;
  const [point, setPoint] = useState(points[0].id);
  const [device, setDevice] = useState("");
  const [recs, setRecs] = useState<Rec[]>([]);
  const [online, setOnline] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState("");
  const [manual, setManual] = useState("");
  const [flash, setFlash] = useState<{ bib: string; name?: string; ok: boolean; msg: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastSeen = useRef<Record<string, number>>({});
  const recsRef = useRef<Rec[]>([]);
  const pointRef = useRef(point);
  useEffect(() => {
    pointRef.current = point;
  }, [point]);

  const byBib = new Map(roster.map((r) => [r.bib, r]));

  // muat data tersimpan di HP (setelah render pertama, karena localStorage hanya ada di browser)
  useEffect(() => {
    const t = setTimeout(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(qKey) ?? "[]") as Rec[];
      recsRef.current = saved;
      setRecs(saved);
      setPoint(localStorage.getItem(`${qKey}_point`) || points[0].id);
      let d = localStorage.getItem("alti_device");
      if (!d) {
        d = `HP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        localStorage.setItem("alti_device", d);
      }
      setDevice(d);
    } catch {}
    setOnline(navigator.onLine);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback(
    (next: Rec[]) => {
      recsRef.current = next;
      setRecs(next);
      localStorage.setItem(qKey, JSON.stringify(next.slice(-2000)));
    },
    [qKey],
  );

  // sinkron ke server
  const sync = useCallback(async () => {
    const pending = recsRef.current.filter((r) => !r.synced && !r.error);
    if (pending.length === 0 || !navigator.onLine) return;
    try {
      const res = await fetch(`/api/timing/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: pending }),
      });
      if (res.status === 401) {
        setFlash({ bib: "", ok: false, msg: "Sesi habis — muat ulang halaman & masukkan PIN lagi. Data tetap aman di HP." });
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { accepted: string[]; rejected: { client_id: string; reason: string }[] };
      const acc = new Set(data.accepted);
      const rej = new Map(data.rejected.map((r) => [r.client_id, r.reason]));
      persist(recsRef.current.map((r) => (acc.has(r.client_id) ? { ...r, synced: true } : rej.has(r.client_id) ? { ...r, error: rej.get(r.client_id) } : r)));
    } catch {
      setOnline(false);
    }
  }, [slug, persist]);

  useEffect(() => {
    const on = () => { setOnline(true); sync(); };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const t = setInterval(() => { setOnline(navigator.onLine); sync(); }, 5000);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(t); };
  }, [sync]);

  const record = useCallback(
    (rawBib: string, source: "scan" | "manual") => {
      const bib = normBib(rawBib, prefix);
      if (!/^[A-Z]{1,2}\d{3,}$/.test(bib)) {
        beep(false);
        setFlash({ bib: rawBib, ok: false, msg: "Bukan QR / BIB yang valid" });
        return;
      }
      const now = Date.now();
      const key = `${pointRef.current}|${bib}`;
      if (source === "scan" && now - (lastSeen.current[key] ?? 0) < 15000) return; // abaikan scan dobel
      lastSeen.current[key] = now;
      const dup = recsRef.current.some((r) => r.bib === bib && r.point === pointRef.current);
      const runner = byBib.get(bib);
      const rec: Rec = { client_id: uid(), bib, point: pointRef.current, time_ms: now, device, source, synced: false };
      persist([...recsRef.current, rec]);
      beep(Boolean(runner) && !dup);
      setFlash({
        bib,
        name: runner?.name,
        ok: Boolean(runner) && !dup,
        msg: !runner ? "BIB tidak terdaftar — tetap dicatat, cek ke admin" : dup ? `Sudah pernah dicatat di titik ini (waktu pertama yang dipakai)` : `Tercatat ${clock(now)}`,
      });
      sync();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefix, device, persist, sync, roster],
  );

  // kamera + pembaca QR
  useEffect(() => {
    if (!camOn) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    let lastScan = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        const loop = () => {
          if (stopped) return;
          const now = performance.now();
          if (now - lastScan > 180 && v.readyState >= 2) {
            lastScan = now;
            const c = canvasRef.current!;
            const w = 480;
            const h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
            c.width = w;
            c.height = h;
            const ctx = c.getContext("2d", { willReadFrequently: true })!;
            ctx.drawImage(v, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const code = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
            if (code?.data) record(code.data.trim(), "scan");
          }
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch {
        setCamError("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau ketik nomor BIB manual.");
        setCamOn(false);
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camOn, record]);

  const gunStart = (catId: string) => {
    const label = catId === "*" ? "SEMUA kategori" : categories.find((c) => c.id === catId)?.name;
    if (!confirm(`Mulai lomba (gun start) untuk ${label} sekarang?\nWaktu start semua peserta = ${clock(Date.now())}`)) return;
    const rec: Rec = { client_id: uid(), bib: catId, point: "gun", time_ms: Date.now(), device, source: "gun", synced: false };
    persist([...recsRef.current, rec]);
    beep(true);
    setFlash({ bib: "", ok: true, msg: `Gun start ${label} tercatat ${clock(rec.time_ms)}` });
    sync();
  };

  const here = recs.filter((r) => r.point === point);
  const pendingCount = recs.filter((r) => !r.synced && !r.error).length;
  const gun = [...recs].reverse().find((r) => r.point === "gun");
  const pointLabel = points.find((p) => p.id === point)?.label ?? point;

  return (
    <div className="min-h-screen bg-ink text-white">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-ink/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs text-white/60">{title}</div>
            <div className="font-display text-2xl font-bold leading-tight">Scan · {pointLabel}</div>
          </div>
          <div className="text-right text-xs">
            <div className={`chip ${online ? "bg-emerald-400 text-emerald-950" : "bg-amber-300 text-amber-950"}`}>{online ? "Online" : "Offline"}</div>
            <div className="mt-1 text-white/60">{pendingCount > 0 ? `${pendingCount} belum terkirim` : "Semua terkirim ✓"}</div>
          </div>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {points.map((p) => (
            <button
              key={p.id}
              onClick={() => { setPoint(p.id); localStorage.setItem(`${qKey}_point`, p.id); }}
              className={`chip shrink-0 px-3 py-2 text-sm ${point === p.id ? "bg-ember text-white" : "bg-white/10 text-white/75"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 p-4">
        {point === "start" && (
          <section className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
            <div className="text-sm font-semibold">Gun start (start massal)</div>
            <p className="mt-1 text-xs text-white/60">
              Tekan tepat saat lomba dimulai. Semua peserta otomatis memakai waktu ini sebagai waktu start. Scan di start hanya perlu untuk peserta yang start terlambat.
            </p>
            {gun && <p className="mt-2 text-sm text-emerald-300">Terakhir: {clock(gun.time_ms)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => gunStart("*")} className="btn bg-emerald-500 text-emerald-950 hover:bg-emerald-400">🔫 Gun start {categories.length > 1 ? "semua" : ""}</button>
              {categories.length > 1 &&
                categories.map((c) => (
                  <button key={c.id} onClick={() => gunStart(c.id)} className="btn-ghost-light py-2 text-xs">{c.name}</button>
                ))}
            </div>
          </section>
        )}

        {flash && (
          <div className={`rounded-2xl p-4 ${flash.ok ? "bg-emerald-500 text-emerald-950" : "bg-amber-300 text-amber-950"}`}>
            {flash.bib && <div className="font-display text-5xl font-extrabold leading-none">{flash.bib}</div>}
            {flash.name && <div className="mt-1 text-lg font-semibold">{flash.name}</div>}
            <div className="mt-1 text-sm">{flash.msg}</div>
          </div>
        )}

        <section className="overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
          {camOn ? (
            <div className="relative">
              <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
              <div className="pointer-events-none absolute inset-8 rounded-2xl border-4 border-white/70" />
              <button onClick={() => setCamOn(false)} className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs">Matikan kamera</button>
            </div>
          ) : (
            <button onClick={() => { setCamError(""); setCamOn(true); }} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 text-white/80">
              <span className="text-5xl">📷</span>
              <span className="font-semibold">Nyalakan kamera untuk scan QR</span>
              {camError && <span className="px-6 text-center text-xs text-amber-300">{camError}</span>}
            </button>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </section>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) record(manual, "manual");
            setManual("");
          }}
          className="flex gap-2"
        >
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            inputMode="numeric"
            placeholder={`Ketik BIB, mis. ${prefix}001 atau 1`}
            className="input flex-1 border-white/15 bg-white/10 text-lg text-white placeholder:text-white/40"
          />
          <button className="btn-primary px-6">Catat</button>
        </form>

        <section>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold">Tercatat di {pointLabel}: {new Set(here.map((r) => r.bib)).size} peserta</span>
            <span className="text-white/50">{device}</span>
          </div>
          <ul className="divide-y divide-white/10 rounded-2xl bg-white/5 ring-1 ring-white/10">
            {here.length === 0 && <li className="p-4 text-center text-sm text-white/50">Belum ada catatan.</li>}
            {[...here].reverse().slice(0, 100).map((r) => (
              <li key={r.client_id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="font-display w-16 text-xl font-bold">{r.bib}</span>
                <span className="min-w-0 flex-1 truncate text-white/80">{byBib.get(r.bib)?.name ?? <span className="text-amber-300">tidak terdaftar</span>}</span>
                <span className="font-mono text-xs text-white/60">{clock(r.time_ms)}</span>
                <span title={r.error ?? (r.synced ? "Terkirim" : "Menunggu sinyal")}>{r.error ? "⚠️" : r.synced ? "✓" : "⏳"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-white/45">
            Data tersimpan di HP ini dan otomatis terkirim saat ada sinyal. Jangan hapus data browser sebelum semua ✓.
          </p>
        </section>
      </main>
    </div>
  );
}
