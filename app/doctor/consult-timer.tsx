"use client";

import { useEffect, useState } from "react";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function ConsultTimer({
  startedAt,
  avgMinutes,
  overtimeLabel,
}: {
  startedAt: string;
  avgMinutes: number;
  overtimeLabel: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [startedAt]);

  const secs =
    now === null
      ? 0
      : Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));

  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const text = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  const over = secs > avgMinutes * 60;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-3" dir="ltr">
      <span className="font-mono text-5xl font-bold tabular-nums tracking-tight">
        {text}
      </span>
      {over && (
        <span className="rounded-full bg-amber-300/90 px-3 py-0.5 text-xs font-semibold text-amber-900">
          {overtimeLabel}
        </span>
      )}
    </div>
  );
}