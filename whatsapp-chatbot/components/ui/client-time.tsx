"use client";

import { useSyncExternalStore } from "react";
import { formatClockTime, formatRelativeTime } from "@/lib/utils";

const emptySubscribe = () => () => {};

/**
 * `false` no servidor e `true` após a hidratação, sem setState em efeito.
 * Evita mismatch de horário entre servidor e navegador.
 */
function useMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function RelativeTime({ date }: { date: string | null }) {
  const mounted = useMounted();

  if (!mounted || !date) {
    return <span className="opacity-0">--</span>;
  }

  return <span>{formatRelativeTime(date)}</span>;
}

export function ClockTime({ date }: { date: string }) {
  const mounted = useMounted();

  if (!mounted) {
    return <span className="opacity-0">--:--</span>;
  }

  return <span>{formatClockTime(date)}</span>;
}
