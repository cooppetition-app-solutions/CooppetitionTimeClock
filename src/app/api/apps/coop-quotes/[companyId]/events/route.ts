// POST /api/apps/coop-quotes/:companyId/events — Co-oppetition Quotes sends quote
// events here (its "Co-oppetition TimeClock" connector). Authorised by this
// company's link key as a Bearer token (Admin → Integrations). Only
// quote.accepted does anything: it makes or updates the job. Other events are
// accepted and ignored, so a connector ticked for every event still works.

import { NextResponse } from "next/server";
import { z } from "zod";
import { checkLinkKey, receiveAcceptedQuote } from "@/lib/services/quotes-link-service";

const MAX_BYTES = 64 * 1024;
const text = (max: number) => z.string().trim().max(max);

const Body = z.object({
  event: text(60),
  quote: z.object({ id: text(100).min(1), number: text(60).optional(), title: text(200).optional() }).passthrough(),
  client: z.object({ name: text(200).optional(), address: text(300).optional() }).passthrough().optional(),
  site: z.object({ address: text(300).optional() }).passthrough().optional(),
  labour: z.array(z.object({ label: text(120).min(1), hours: z.number().finite().min(0).max(100000) })).max(100).optional(),
}).passthrough();

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request, ctx: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await ctx.params;
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
  const auth = await checkLinkKey(companyId, bearer);
  if (!auth) return json({ error: "Wrong or old key. Copy the key again from TimeClock → Integrations → Co-oppetition Quotes." }, 401);

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json({ error: "Request too large." }, 413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return json({ error: "Send JSON." }, 400); }
  const parsed = Body.safeParse(data);
  if (!parsed.success) return json({ error: "That doesn't look like a quote event.", issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);

  if (parsed.data.event !== "quote.accepted") return json({ ok: true, ignored: parsed.data.event }, 202);
  const { job, created } = await receiveAcceptedQuote(auth.company, auth.link, parsed.data);
  return json({ ok: true, created, job: { id: job.id, code: job.code, name: job.name, status: job.status } }, created ? 201 : 200);
}
