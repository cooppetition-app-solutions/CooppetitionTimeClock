import "server-only";
// Co-oppetition Quotes link. The owner turns it on (Admin → Integrations), then
// pastes this company's address and key into a "Co-oppetition TimeClock"
// connector in Quotes. An accepted quote then arrives here and becomes a job
// waiting for its site to be pinned, with its quoted hours as a labour budget.
// Quotes asks for approved hours on the job to show quoted vs actual.
//
// The key is derived, not stored: HMAC of the company id with
// COOP_QUOTES_LINK_SECRET (set in the Adminspace, or in Vercel), so nothing
// secret is in TimeClock's database.
// "Replace key" bumps a version in the connection's settings.

import { createHmac, timingSafeEqual } from "node:crypto";
import { setting } from "../config/settings";
import { repo } from "../data";
import { periodFor, type Period } from "../domain/pay-period";
import { can } from "../domain/permissions";
import { hoursByCostCode, jobDraftFromQuote, planCostCodes, type AcceptedQuote, type HoursLine } from "../domain/quotes-link";
import { localDate } from "../domain/time";
import type { Company, IntegrationConnection, Job, User } from "../domain/types";
import { hoursForUser } from "./hours-service";
import { fail, type Result } from "./scope";

export const QUOTES_PROVIDER = "coop_quotes";

export type QuotesLink = { on: boolean; connection: IntegrationConnection | null; version: string; configured: boolean };

/** True when the server has the secret the keys are made from. */
export const linkConfigured = async () => Boolean(await setting("COOP_QUOTES_LINK_SECRET"));

export async function getQuotesLink(companyId: string): Promise<QuotesLink> {
  const connection = (await repo().listIntegrationConnections(companyId)).find((c) => c.provider === QUOTES_PROVIDER) ?? null;
  return { on: connection?.status === "configured", connection, version: connection?.settings.version ?? "1", configured: await linkConfigured() };
}

/** This company's key for Quotes. Null when the server secret isn't set. */
export async function linkKey(companyId: string, version: string): Promise<string | null> {
  const secret = await setting("COOP_QUOTES_LINK_SECRET");
  if (!secret) return null;
  return "tcq_" + createHmac("sha256", secret).update(`coop-quotes:v${version}:${companyId}`).digest("base64url");
}

/** Checks a request's Bearer key against this company's current key. */
export async function checkLinkKey(companyId: string, bearer: string | null): Promise<{ company: Company; link: QuotesLink } | null> {
  if (!bearer) return null;
  const company = await repo().getCompany(companyId);
  if (!company) return null;
  const link = await getQuotesLink(company.id);
  const expected = link.on ? await linkKey(company.id, link.version) : null;
  if (!expected) return null;
  const a = Buffer.from(bearer), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? { company, link } : null;
}

/** Turns the link on or off, or replaces its key (the old one stops at once). */
export async function setQuotesLink(actor: User, company: Company, action: "on" | "off" | "replace"): Promise<Result> {
  if (!can(actor.role, "integrations.manage")) return fail("Not allowed.");
  const { connection, version } = await getQuotesLink(company.id);
  const next = action === "replace" ? String(Number(version) + 1) : version;
  const after = await repo().saveIntegrationConnection({
    companyId: company.id, provider: QUOTES_PROVIDER, kind: "apps",
    status: action === "off" ? "not_connected" : "configured",
    settings: { ...(connection?.settings ?? {}), version: next, connectedBy: actor.id },
  });
  await repo().appendAudit({ companyId: company.id, actorId: actor.id, action: `integration.quotes.${action}`, entity: "integration", entityId: after.id, reason: null, before: connection, after, at: new Date().toISOString() });
  return { ok: true };
}

/**
 * An accepted quote → a job (or the same job again: a resend updates it). A new job waits for its
 * site to be pinned (status needs_site); a job already running keeps its pin and status.
 */
export async function receiveAcceptedQuote(company: Company, link: QuotesLink, q: AcceptedQuote): Promise<{ job: Job; created: boolean }> {
  const r = repo();
  const draft = jobDraftFromQuote(q);
  const actorId = link.connection?.settings.connectedBy ?? "";
  const [jobs, costCodes] = await Promise.all([r.listJobs(company.id), r.listCostCodes(company.id)]);

  // Cost codes for each kind of work, made when missing.
  const budgets: Record<string, number> = {};
  for (const p of planCostCodes(draft.labour, costCodes)) {
    const id = "costCodeId" in p ? p.costCodeId : (await r.createCostCode({ companyId: company.id, code: p.create.code, name: p.create.name })).id;
    budgets[id] = (budgets[id] ?? 0) + p.hours;
  }

  const existingId = await r.findLocalId(company.id, QUOTES_PROVIDER, "job", q.quote.id);
  const existing = existingId ? jobs.find((j) => j.id === existingId) : undefined;
  if (existing) {
    const job = await r.updateJob(existing.id, { name: draft.name, address: draft.address || existing.address, budgetHours: draft.budgetHours, costCodeBudgets: budgets });
    if (actorId) await r.appendAudit({ companyId: company.id, actorId, action: "job.update_from_quote", entity: "job", entityId: job.id, reason: `Quote ${draft.code} sent again`, before: existing, after: job, at: new Date().toISOString() });
    return { job, created: false };
  }

  // Job codes are unique: a code already used by another job gets "-2", "-3"...
  const codes = new Set(jobs.map((j) => j.code));
  let code = draft.code;
  for (let i = 2; codes.has(code); i++) code = `${draft.code}-${i}`;
  const job = await r.createJob({
    companyId: company.id, name: draft.name, code, address: draft.address || "Address to confirm", lat: null, lng: null,
    geofenceRadiusM: 150, geofenceEnforcement: "flag", requireQr: false, qrToken: crypto.randomUUID().replace(/-/g, ""),
    offlineMode: "queue", gpsMode: null, labourRuleOverride: null, foremanIds: [], status: "needs_site",
    budgetHours: draft.budgetHours, costCodeBudgets: budgets,
  });
  await r.setExternalId({ companyId: company.id, provider: QUOTES_PROVIDER, entity: "job", localId: job.id, externalId: q.quote.id });
  if (actorId) await r.appendAudit({ companyId: company.id, actorId, action: "job.create_from_quote", entity: "job", entityId: job.id, reason: `Quote ${draft.code} accepted`, before: null, after: job, at: new Date().toISOString() });
  return { job, created: true };
}

export type JobHours = { lines: (HoursLine & { costCode: string | null; name: string | null; budget: number | null })[]; total: number; budgetHours: number | null };

/** Approved hours on a job to date (timesheets approved or exported), per cost code, with the quoted budget. */
export async function jobHoursToDate(company: Company, job: Job, now = new Date()): Promise<JobHours> {
  const r = repo();
  const punches = await r.listPunches(company.id, { jobId: job.id });
  const costCodes = await r.listCostCodes(company.id);
  const segments: Parameters<typeof hoursByCostCode>[0] = [];
  if (punches.length) {
    const firstDate = localDate(new Date(punches.reduce((m, p) => (p.occurredAt < m ? p.occurredAt : m), punches[0].occurredAt)), company.timezone);
    const from = periodFor(company, firstDate).start;
    const sheets = (await r.listTimesheetsSince(company.id, from)).filter((t) => t.status === "approved" || t.status === "exported");
    const onJob = new Set(punches.map((p) => p.userId));
    const jobs = await r.listJobs(company.id);
    for (const t of sheets) {
      if (!onJob.has(t.userId)) continue;
      const period: Period = { start: t.periodStart, end: t.periodEnd };
      if (period.start > localDate(now, company.timezone)) continue;
      segments.push(...(await hoursForUser(company, t.userId, period, jobs)).segments);
    }
  }
  const { lines, total } = hoursByCostCode(segments, job.id);
  // Budgeted cost codes with no hours yet still show, at 0.
  for (const id of Object.keys(job.costCodeBudgets)) if (!lines.some((l) => l.costCodeId === id)) lines.push({ costCodeId: id, regular: 0, overtime: 0, double: 0 });
  return {
    lines: lines.map((l) => {
      const cc = costCodes.find((c) => c.id === l.costCodeId);
      return { ...l, costCode: cc?.code ?? null, name: cc?.name ?? null, budget: l.costCodeId ? job.costCodeBudgets[l.costCodeId] ?? null : null };
    }),
    total,
    budgetHours: job.budgetHours,
  };
}

/** The job made from this quote, if any. */
export async function jobForQuote(company: Company, quoteId: string): Promise<Job | null> {
  const id = await repo().findLocalId(company.id, QUOTES_PROVIDER, "job", quoteId);
  const job = id ? await repo().getJob(id) : null;
  return job && job.companyId === company.id ? job : null;
}
