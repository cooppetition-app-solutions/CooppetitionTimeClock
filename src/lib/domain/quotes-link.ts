// Co-oppetition Quotes link: pure rules. An accepted quote becomes a job with
// its quoted labour hours as a budget, and approved hours are summed per cost
// code to send back. The service (src/lib/services/quotes-link-service.ts) does
// the reading and writing; everything here is unit-tested in domain.test.ts.

import type { ClassifiedSegment } from "./hours";
import type { CostCode } from "./types";

/** What Quotes sends when a quote is accepted (the fields this app reads). */
export interface AcceptedQuote {
  event: string;
  quote: { id: string; number?: string; title?: string };
  client?: { name?: string; address?: string };
  /** The project's site, when it differs from the client's address. */
  site?: { address?: string };
  /** Quoted hours, one line per kind of work (an hourly package or an hourly add-on). */
  labour?: { label: string; hours: number }[];
}

export interface JobDraft {
  code: string;
  name: string;
  address: string;
  /** One line per kind of work, same labels merged. Empty when the quote has no hours. */
  labour: { name: string; hours: number }[];
  /** Total quoted hours, or null when the quote has no hours (nothing is compared then). */
  budgetHours: number | null;
}

const clip = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const round2 = (n: number) => Math.round(n * 100) / 100;

export function jobDraftFromQuote(q: AcceptedQuote): JobDraft {
  const code = clip(q.quote.number, 40) || `Q-${clip(q.quote.id, 8)}`;
  const name = clip(q.quote.title, 120) || clip(q.client?.name, 120) || code;
  const address = clip(q.site?.address, 300) || clip(q.client?.address, 300);
  const merged = new Map<string, { name: string; hours: number }>();
  for (const l of q.labour ?? []) {
    const label = clip(l?.label, 80);
    const hours = Number(l?.hours);
    if (!label || !Number.isFinite(hours) || hours <= 0) continue;
    const key = label.toLowerCase();
    const cur = merged.get(key) ?? { name: label, hours: 0 };
    cur.hours = round2(cur.hours + hours);
    merged.set(key, cur);
  }
  const labour = [...merged.values()];
  const total = round2(labour.reduce((t, l) => t + l.hours, 0));
  return { code, name, address, labour, budgetHours: labour.length ? total : null };
}

/** A short, unique cost code for a new kind of work: "Framing labour" → "FRAMING-LA", then "-2", "-3"... */
export function newCostCodeCode(name: string, taken: ReadonlySet<string>): string {
  const base = name.toUpperCase().normalize("NFKD").replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 10).replace(/-+$/, "") || "WORK";
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

export type CostCodePlan = { name: string; hours: number } & ({ costCodeId: string } | { create: { code: string; name: string } });

/** Each labour line uses the cost code with the same name (any case), or a new one. */
export function planCostCodes(labour: JobDraft["labour"], existing: Pick<CostCode, "id" | "code" | "name">[]): CostCodePlan[] {
  const byName = new Map(existing.map((c) => [c.name.trim().toLowerCase(), c.id]));
  const taken = new Set(existing.map((c) => c.code.toUpperCase()));
  return labour.map((l) => {
    const id = byName.get(l.name.toLowerCase());
    if (id) return { ...l, costCodeId: id };
    const code = newCostCodeCode(l.name, taken);
    taken.add(code);
    return { ...l, create: { code, name: l.name } };
  });
}

export interface HoursLine { costCodeId: string | null; regular: number; overtime: number; double: number }

/** Approved hours on one job, per cost code (hours to 2 decimals). */
export function hoursByCostCode(segments: Pick<ClassifiedSegment, "jobId" | "costCodeId" | "regularMinutes" | "overtimeMinutes" | "doubleMinutes">[], jobId: string): { lines: HoursLine[]; total: number } {
  const by = new Map<string, HoursLine>();
  for (const s of segments) {
    if (s.jobId !== jobId) continue;
    const key = s.costCodeId ?? "";
    const l = by.get(key) ?? { costCodeId: s.costCodeId ?? null, regular: 0, overtime: 0, double: 0 };
    l.regular += s.regularMinutes; l.overtime += s.overtimeMinutes; l.double += s.doubleMinutes;
    by.set(key, l);
  }
  const lines = [...by.values()].map((l) => ({ ...l, regular: round2(l.regular / 60), overtime: round2(l.overtime / 60), double: round2(l.double / 60) }));
  return { lines, total: round2(lines.reduce((t, l) => t + l.regular + l.overtime + l.double, 0)) };
}

/** How far into the budget: "ok", "near" (80% or more) or "over" (100% or more). Null with no budget. */
export function budgetState(used: number, budget: number | null): "ok" | "near" | "over" | null {
  if (budget == null || budget <= 0) return null;
  if (used >= budget) return "over";
  if (used >= budget * 0.8) return "near";
  return "ok";
}
