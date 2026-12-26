// Co-oppetition Adminspace (the Co-oppetition CRM), reached over its app API with TimeClock's
// app key, COOP_CRM_EVENTS_KEY (the same key settings are read with; see config/settings.ts).
// COOP_ADMINSPACE_URL points it at another Adminspace for testing. Does nothing without the
// key, never throws, and gives up after 5 seconds so TimeClock's own action still
// counts. Skill: app-crm-connector in the cooppetition-adminspace repo.
//   POST /api/crm/events   the company signs up (Jeff's CRM company + TimeClock subscription)
//   POST /api/apps/people  owners, office and foremen become contacts in the customer's own CRM

import type { CrmPerson } from "../../domain/crm-sync";

export const ADMINSPACE_ENV = ["COOP_CRM_EVENTS_KEY"] as const;
const DEFAULT_ADMINSPACE = "https://app.cooppetition.com";

function config() {
  const key = (process.env.COOP_CRM_EVENTS_KEY ?? "").trim();
  const url = (process.env.COOP_ADMINSPACE_URL || DEFAULT_ADMINSPACE).trim().replace(/\/+$/, "");
  let safe = false;
  try {
    const u = new URL(url);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    safe = u.protocol === "https:" || (local && process.env.NODE_ENV !== "production");
  } catch {}
  return safe && key.startsWith("coopapp_") ? { url, key } : null;
}

export function adminspaceReady(): boolean {
  return config() !== null;
}

export type AdminspaceReply = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

async function post(path: string, body: unknown): Promise<AdminspaceReply> {
  const c = config();
  if (!c) return { ok: false, error: "Not connected: put TimeClock's key in Vercel as COOP_CRM_EVENTS_KEY." };
  try {
    const res = await fetch(`${c.url}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>; error?: string };
    return res.ok ? { ok: true, data: json.data ?? {} } : { ok: false, error: json.error ?? `Adminspace answered ${res.status}.` };
  } catch (e) {
    console.error("[adminspace]", path, e instanceof Error ? e.message : e);
    return { ok: false, error: "Couldn't reach the Adminspace." };
  }
}

export function sendEvent(event: unknown) {
  return post("/api/crm/events", event);
}

export function sendPeople(account: string, people: CrmPerson[]) {
  return post("/api/apps/people", { account, people });
}
