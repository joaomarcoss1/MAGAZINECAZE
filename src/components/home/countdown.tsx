"use client";
import { useEffect, useState } from "react";

function untilMidnight() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  return Math.max(0, end.getTime() - now.getTime());
}

/** Contagem regressiva até a meia-noite (ofertas do dia). */
export function Countdown() {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setMs(untilMidnight()), 0);
    const t = setInterval(() => setMs(untilMidnight()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const parts = ms === null ? ["--", "--", "--"] : [ms / 3.6e6, (ms / 6e4) % 60, (ms / 1000) % 60].map((v) => String(Math.floor(v)).padStart(2, "0"));
  return (
    <div className="flex items-center gap-1 font-display" aria-label="Tempo restante das ofertas">
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1">
          <span className="min-w-9 rounded-lg bg-ink-900 px-1.5 py-1 text-center text-lg font-extrabold tabular-nums text-white shadow-inner">{p}</span>
          {i < 2 && <span className="font-extrabold text-ink-900">:</span>}
        </span>
      ))}
    </div>
  );
}
