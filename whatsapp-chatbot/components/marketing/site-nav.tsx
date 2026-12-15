"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, MessageCircle, X } from "lucide-react";
import {
  MARKETING_NAV,
  SALES_WHATSAPP_HREF,
} from "@/lib/marketing";

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])'
        )
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center text-[19px] font-semibold tracking-[-0.04em] text-ink"
            aria-label="Workfork, página inicial"
          >
            workfork<span className="text-forest">.</span>
          </Link>

          <nav
            aria-label="Seções da página"
            className="hidden items-center gap-6 lg:flex"
          >
            {MARKETING_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative rounded-sm py-1 text-[13px] text-graphite transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform hover:text-ink hover:after:scale-x-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/auth/login"
              className="hidden rounded-md px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-paper-deep sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              Entrar
            </Link>
            <a
              href={SALES_WHATSAPP_HREF}
              target="_blank"
              rel="noreferrer"
              className="hidden h-9 items-center gap-1.5 rounded-md bg-forest px-3.5 text-[13px] font-medium text-forest-ink transition-transform hover:-translate-y-px active:translate-y-0 sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Falar no WhatsApp
            </a>
            <a
              href={SALES_WHATSAPP_HREF}
              target="_blank"
              rel="noreferrer"
              aria-label="Falar no WhatsApp"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-forest text-forest-ink transition-transform hover:-translate-y-px active:translate-y-0 sm:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="menu-mobile"
              aria-label="Abrir menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-line text-ink transition-colors hover:bg-paper-deep lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div
          id="menu-mobile"
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-50 flex flex-col bg-paper px-5 pb-8 pt-4 outline-none sm:px-8"
        >
          <div className="flex h-12 items-center justify-between">
            <span className="text-[19px] font-semibold tracking-[-0.04em] text-ink">
              workfork<span className="text-forest">.</span>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-line text-ink transition-colors hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav
            aria-label="Seções da página"
            className="mt-8 flex flex-1 flex-col gap-1"
          >
            {MARKETING_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center border-b border-line font-display text-2xl text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-inset"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-6 flex flex-col gap-2">
            <a
              href={SALES_WHATSAPP_HREF}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-forest px-4 text-sm font-medium text-forest-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Falar no WhatsApp
            </a>
            <Link
              href="/auth/login"
              className="inline-flex h-11 items-center justify-center rounded-md border border-line px-4 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              Entrar no painel
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
