"use client";

import { useEffect, useState } from "react";
import { formatClockTime, formatRelativeTime } from "@/lib/utils";

/**
 * Renderiza tempo relativo apenas após hidratação no cliente,
 * evitando mismatch entre Date.now() do servidor e do navegador.
 */
export function RelativeTime({ date }: { date: string | null }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !date) {
    return <span className="opacity-0">--</span>;
  }

  return <span>{formatRelativeTime(date)}</span>;
}

/**
 * Renderiza horário local apenas após hidratação no cliente,
 * evitando diferenças de fuso horário entre servidor (UTC) e cliente.
 */
export function ClockTime({ date }: { date: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <span className="opacity-0">--:--</span>;
  }

  return <span>{formatClockTime(date)}</span>;
}
