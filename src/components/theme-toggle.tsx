"use client";

import { useEffect, useRef, useState } from "react";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

const OPTIONS: Array<{ value: Theme; label: string; note: string }> = [
  {
    value: "system",
    label: "Adopt system settings",
    note: "Follows your device — the default on every account.",
  },
  { value: "light", label: "Light", note: "Warm paper, the way the books have always looked." },
  { value: "dark", label: "Dark", note: "Dimmed for evening meetings and phone screens." },
];

const SHORT: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

function prefersDark() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function apply(mode: Theme) {
  const dark = mode === "dark" || (mode === "system" && prefersDark());
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/**
 * Three ways to show the same three choices:
 *  - "pill"   the compact dropdown (sign-in pages)
 *  - "footer" the same, toned for the dark footer strip
 *  - "inline" a hairline segmented row (profile settings)
 * The choice is a cookie so the server paints the right palette on the first
 * frame; "system" is the default and is what a member gets before choosing.
 */
export function ThemeToggle({
  mode: initialMode = "system",
  variant = "pill",
}: {
  mode?: Theme;
  variant?: "pill" | "footer" | "inline";
}) {
  const [mode, setMode] = useState<Theme>(initialMode);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apply(mode);
  }, [mode]);

  // While on system, follow the device if it flips at sunset.
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (mode === "system") apply("system");
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(next: Theme) {
    setMode(next);
    setOpen(false);
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    apply(next);
  }

  if (variant === "inline") {
    return (
      <div role="radiogroup" aria-label="Appearance" className="inline-flex border border-line">
        {OPTIONS.map((option, index) => {
          const active = option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(option.value)}
              title={option.note}
              className={`px-4 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition ${
                index > 0 ? "border-l border-line" : ""
              } ${active ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}
            >
              {option.value === "system" ? "System" : option.label}
            </button>
          );
        })}
      </div>
    );
  }

  const footer = variant === "footer";

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Appearance: ${SHORT[mode]}`}
        onClick={() => setOpen((value) => !value)}
        className={`flex items-center gap-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.16em] transition ${
          footer
            ? `border px-2 py-1 ${open ? "border-white/60 text-white" : "border-white/20 text-white/50 hover:border-white/50 hover:text-white/80"}`
            : `border px-3 py-2 text-[0.65rem] tracking-[0.14em] ${
                open ? "border-accent-600 text-accent-600" : "border-line text-muted hover:border-ink hover:text-ink"
              }`
        }`}
      >
        {footer ? "Theme" : SHORT[mode]}
        <span aria-hidden className="text-[0.5rem] leading-none">▼</span>
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Appearance"
          className={`absolute z-50 mt-2 w-64 border border-line bg-surface ${
            footer ? "bottom-full right-0 mb-2 mt-0" : "right-0"
          }`}
        >
          <p className="border-b border-line px-4 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-muted">
            Appearance
          </p>
          {OPTIONS.map((option) => {
            const active = option.value === mode;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => choose(option.value)}
                className={`flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 ${
                  active ? "bg-canvas" : "hover:bg-canvas"
                }`}
              >
                <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 ${active ? "bg-accent-600" : "bg-line-strong"}`} />
                <span>
                  <span className="block text-sm text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{option.note}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
