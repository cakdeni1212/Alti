"use client";

import { useEffect, useState } from "react";

/** Hitung mundur sampai batas bayar; muat ulang halaman saat habis */
export function Countdown({ until }: { until: string }) {
  const end = new Date(until).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= end) window.location.reload();
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [end]);

  if (now === null) return null;
  const ms = Math.max(0, end - now);
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return <b className="whitespace-nowrap">{h > 0 ? `${h} jam ${m} menit` : `${m} menit`} lagi</b>;
}
