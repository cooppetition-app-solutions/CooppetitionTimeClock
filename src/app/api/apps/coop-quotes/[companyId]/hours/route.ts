// GET /api/apps/coop-quotes/:companyId/hours?quote=<quote id> — approved hours on
// the job made from that quote, per kind of work, against the quoted hours.
// Quotes calls this to show "quoted vs actual". Same Bearer key as /events.

import { NextResponse } from "next/server";
import { budgetState } from "@/lib/domain/quotes-link";
import { checkLinkKey, jobForQuote, jobHoursToDate } from "@/lib/services/quotes-link-service";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request, ctx: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await ctx.params;
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
  const auth = await checkLinkKey(companyId, bearer);
  if (!auth) return json({ error: "Wrong or old key. Copy the key again from TimeClock → Integrations → Co-oppetition Quotes." }, 401);

  const quoteId = new URL(req.url).searchParams.get("quote")?.trim() ?? "";
  if (!quoteId || quoteId.length > 100) return json({ error: "Add ?quote=<quote id>." }, 400);
  const job = await jobForQuote(auth.company, quoteId);
  if (!job) return json({ error: "No job for this quote yet. Accepting the quote makes one." }, 404);

  const h = await jobHoursToDate(auth.company, job);
  const used = h.total;
  return json({
    job: { id: job.id, code: job.code, name: job.name, status: job.status },
    quotedHours: h.budgetHours,
    actualHours: used,
    state: budgetState(used, h.budgetHours),
    lines: h.lines.map((l) => {
      const actual = Math.round((l.regular + l.overtime + l.double) * 100) / 100;
      return { label: l.name ?? "No cost code", code: l.costCode, quoted: l.budget, actual, overtime: Math.round((l.overtime + l.double) * 100) / 100, state: budgetState(actual, l.budget) };
    }),
    counted: "Hours on approved timesheets",
    checkedAt: new Date().toISOString(),
  });
}
