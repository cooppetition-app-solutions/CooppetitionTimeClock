// Co-oppetition Adminspace (the Co-oppetition CRM), reached over its app API with TimeClock's
// app key (Adminspace → Settings → Products & apps → TimeClock). Does nothing until both
// settings are set, never throws, and gives up after 5 seconds so TimeClock's own action still
// counts. Skill: app-crm-connector in the cooppetition-adminspace repo.
//   POST /api/crm/events   the company signs up (Jeff's CRM company + TimeClock subscription)
//   POST /api/apps/people  owners, office and foremen become contacts in the customer's own CRM

import type { CrmPerson } from "../../domain/crm-sync";

export const ADMINSPACE_ENV = ["ADMINSPACE_URL", "ADMINSPACE_APP_KEY"] as const;

function config() {
  const url = (process.env.ADMINSPACE_URL ?? "").trim().replace(/\/+$/, "");
  const key = (process.env.ADMINSPACE_APP_KEY ?? "").trim();
  return url.startsWith("https://") && key.startsWith("coopapp_") ? { url, key } : null;
}

export function adminspaceReady(): boolean {
  return config() !== null;
}

export type AdminspaceReply = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

async function post(path: string, body: unknown): Promise<AdminspaceReply> {
  const c = config();
  if (!c) return { ok: false, error: "Not connected: set ADMINSPACE_URL and ADMINSPACE_APP_KEY." };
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
