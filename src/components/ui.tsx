import Link from "next/link";
import { formatKes } from "@/lib/money";

/**
 * Primitives for the 2108-inspired system: white blocks on a warm canvas,
 * hairline borders, square corners, one crimson accent, uppercase micro-labels.
 * Component names are unchanged so every page picks up the new look.
 */

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4 ${compact ? "mb-6" : "mb-8 pb-5"}`}>
      <div>
        {eyebrow ? <p className="jm-eyebrow">{eyebrow}</p> : null}
        <h1 className={compact ? "text-xl font-semibold tracking-tight text-ink" : "jm-display mt-2 text-3xl sm:text-[2.1rem]"}>
          {title}
        </h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-sm text-body">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  children,
  action,
  padded = true,
  tone,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  padded?: boolean;
  tone?: "accent" | "jade";
}) {
  const bar =
    tone === "accent" ? "bg-accent-600" : tone === "jade" ? "bg-jade-600" : "bg-transparent";
  return (
    <section className="jm-block relative flex flex-col overflow-hidden">
      {tone ? <span className={`absolute inset-x-0 top-0 h-[3px] ${bar}`} /> : null}
      {title ? (
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      <div className={padded ? "flex flex-1 flex-col px-6 py-5" : "flex flex-1 flex-col"}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  note,
  tone,
  accent,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "accent" | "jade";
  accent?: boolean;
}) {
  const valueTone =
    tone === "accent" ? "text-accent-600" : tone === "jade" ? "text-jade-600" : "text-ink";
  return (
    <div className="jm-block relative overflow-hidden px-6 py-5">
      {accent ? <span className="absolute inset-x-0 top-0 h-[2px] bg-accent-600" /> : null}
      <p className="jm-label">{label}</p>
      <p className={`jm-numeric mt-3 text-[1.7rem] font-light leading-none ${valueTone}`}>{value}</p>
      <p className="mt-2 min-h-[1rem] text-xs text-muted">{note ?? "\u00a0"}</p>
    </div>
  );
}

export function Money({
  value,
  tone,
  strong = true,
}: {
  value: string | number | null | undefined;
  tone?: "pos" | "neg";
  strong?: boolean;
}) {
  const n = Number(value ?? 0);
  const colour = tone === "pos" ? "text-jade-600" : tone === "neg" ? "text-accent-600" : "text-ink";
  return (
    <span className={`jm-numeric ${colour} ${strong ? "font-semibold" : "font-normal"}`}>
      {formatKes(n)}
    </span>
  );
}

const STATUS_TONE: Record<string, string> = {
  pending: "text-gold-600 before:bg-gold-600",
  approved: "text-jade-600 before:bg-jade-600",
  active: "text-jade-600 before:bg-jade-600",
  completed: "text-muted before:bg-muted",
  paid: "text-jade-600 before:bg-jade-600",
  rejected: "text-accent-600 before:bg-accent-600",
  defaulted: "text-accent-600 before:bg-accent-600",
  failed: "text-accent-600 before:bg-accent-600",
  present: "text-jade-600 before:bg-jade-600",
  absent: "text-accent-600 before:bg-accent-600",
  late: "text-gold-600 before:bg-gold-600",
  excused: "text-muted before:bg-muted",
  suspended: "text-accent-600 before:bg-accent-600",
  inactive: "text-muted before:bg-muted",
};

export function Status({ value }: { value: string }) {
  const tone = STATUS_TONE[value] ?? "text-body before:bg-line-strong";
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap text-[0.68rem] font-semibold uppercase tracking-[0.12em] before:h-1.5 before:w-1.5 before:rounded-full before:content-[''] ${tone}`}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-l-2 border-line py-1 pl-4 text-sm text-muted">{children}</p>
  );
}

type HeadCell = string | { label: string; align?: "left" | "right" | "center" };

export function Table({ head, children }: { head: HeadCell[]; children: React.ReactNode }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {head.map((cell, i) => {
              const { label, align } = typeof cell === "string" ? { label: cell, align: "left" as const } : cell;
              const alignment = align === "right" ? "text-right" : align === "center" ? "text-center" : "";
              return (
                <th
                  key={`${label}-${i}`}
                  className={`pb-3 pr-5 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted last:pr-0 ${alignment}`}
                >
                  {label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/80">{children}</tbody>
      </table>
    </div>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info" | "warning";
  children: React.ReactNode;
}) {
  const map = {
    error: "border-l-accent-600 bg-accent-50 text-accent-700",
    success: "border-l-jade-600 bg-jade-50 text-jade-700",
    info: "border-l-ink bg-canvas text-body",
    warning: "border-l-gold-600 bg-gold-50 text-gold-600",
  } as const;
  return (
    <div className={`border border-line border-l-[3px] px-4 py-3 text-sm ${map[tone]}`} role="status">
      {children}
    </div>
  );
}

export function Meter({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(max, 1)) * 100));
  return (
    <div>
      <div className="h-1.5 w-full bg-line">
        <div className="h-1.5 bg-jade-600" style={{ width: `${pct}%` }} />
      </div>
      {label ? <p className="mt-2 text-xs text-muted">{label}</p> : null}
    </div>
  );
}

export function Tabs({
  items,
}: {
  items: Array<{ href: string; label: string; active?: boolean }>;
}) {
  return (
    <nav className="-mx-1 flex flex-wrap gap-1 border-b border-line pb-0" aria-label="Sections">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`relative px-4 py-3 text-[0.8rem] font-semibold uppercase tracking-[0.1em] transition ${
            item.active
              ? "text-accent-600 after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-accent-600 after:content-['']"
              : "text-muted hover:text-ink"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/* ── form + button tokens ───────────────────────────────────────────── */
export const inputClass =
  "mt-1.5 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition focus:border-ink focus:outline-none";

export const labelClass =
  "block text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-muted";

export const buttonClass =
  "inline-flex items-center justify-center gap-2 border border-accent-700 bg-accent-600 px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonJadeClass =
  "inline-flex items-center justify-center gap-2 border border-jade-700 bg-jade-600 px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-jade-700 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonOutlineClass =
  "inline-flex items-center justify-center gap-2 border border-line-strong bg-surface px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink hover:bg-canvas";

export const buttonGhostClass =
  "inline-flex items-center justify-center gap-2 px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted transition hover:text-ink";

export const linkClass = "font-semibold text-accent-600 underline-offset-4 hover:underline";
