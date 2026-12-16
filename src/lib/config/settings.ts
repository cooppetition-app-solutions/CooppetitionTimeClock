// Settings from the Co-oppetition Adminspace (Admin → Apps → TimeClock settings).
//
// The Vercel project needs only COOP_CRM_EVENTS_KEY (TimeClock's coopapp_ key, the same one it
// sends CRM events with). Everything else below is read from the Adminspace with that key:
// GET https://app.cooppetition.com/api/apps/settings. A value set in Vercel wins over the
// Adminspace, so any setting can still be pinned there.
//
// Kept for a minute; if the Adminspace can't be reached the last good answer is kept, and it
// tries again 15 seconds later. Runs in middleware too, so: fetch only, no Node imports.
// The values are secrets: server code only, never sent to a browser.

export const ADMINSPACE_SETTINGS = [
  "ACCESS_EMAIL",
  "ACCESS_PASSWORD",
  "COOP_QUOTES_LINK_SECRET",
  "DATA_BACKEND",
  "TIMECLOCK_DB_URL",
  "TIMECLOCK_DB_KEY",
] as const;
export type SettingName = (typeof ADMINSPACE_SETTINGS)[number];

// Read one by one by name: Next.js inlines environment variables at build time for middleware,
// and only for names written out like this.
const FROM_VERCEL: Record<SettingName, () => string | undefined> = {
  ACCESS_EMAIL: () => process.env.ACCESS_EMAIL,
  ACCESS_PASSWORD: () => process.env.ACCESS_PASSWORD,
  COOP_QUOTES_LINK_SECRET: () => process.env.COOP_QUOTES_LINK_SECRET,
  DATA_BACKEND: () => process.env.DATA_BACKEND,
  TIMECLOCK_DB_URL: () => process.env.TIMECLOCK_DB_URL,
  TIMECLOCK_DB_KEY: () => process.env.TIMECLOCK_DB_KEY,
};

const DEFAULT_ADMINSPACE = "https://app.cooppetition.com";
const FRESH_MS = 60_000;
const RETRY_MS = 15_000;
const TIMEOUT_MS = 5_000;

type Cache = { values: Record<string, string> | null; freshUntil: number; lastError: string | null; readAt: number | null };
let cache: Cache = { values: null, freshUntil: 0, lastError: null, readAt: null };
let inflight: Promise<void> | null = null;

/** Where the Adminspace is: COOP_ADMINSPACE_URL (for testing), else app.cooppetition.com. https only. */
function settingsUrl(): string | null {
  const base = (process.env.COOP_ADMINSPACE_URL || DEFAULT_ADMINSPACE).replace(/\/+$/, "");
  try {
    const u = new URL(base);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(local && process.env.NODE_ENV !== "production")) return null;
  } catch {
    return null;
  }
  return `${base}/api/apps/settings`;
}

function appKey(): string | undefined {
  const k = process.env.COOP_CRM_EVENTS_KEY?.trim();
  return k?.startsWith("coopapp_") ? k : undefined;
}

async function refresh(): Promise<void> {
  const key = appKey();
  const url = settingsUrl();
  const now = Date.now();
  if (!key || !url) {
    cache = { ...cache, freshUntil: now + FRESH_MS, lastError: key ? "The Adminspace address must be https." : null };
    return;
  }
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = (await res.json().catch(() => null)) as { data?: { settings?: unknown }; error?: string } | null;
    const settings = body?.data?.settings;
    if (!res.ok || !settings || typeof settings !== "object") throw new Error(body?.error ?? `The Adminspace answered ${res.status}.`);
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(settings as Record<string, unknown>)) if (typeof v === "string") values[k] = v;
    cache = { values, freshUntil: Date.now() + FRESH_MS, lastError: null, readAt: Date.now() };
  } catch (e) {
    // Keep the last good answer; try again soon.
    cache = { ...cache, freshUntil: Date.now() + RETRY_MS, lastError: e instanceof Error ? e.message : String(e) };
    console.error("[settings] couldn't read the Adminspace:", cache.lastError);
  }
}

async function adminspaceValues(): Promise<Record<string, string> | null> {
  if (Date.now() >= cache.freshUntil) {
    inflight ??= refresh().finally(() => { inflight = null; });
    await inflight;
  }
  return cache.values;
}

/** One setting: Vercel first, then the Adminspace. Undefined when neither has it. */
export async function setting(name: SettingName): Promise<string | undefined> {
  const own = FROM_VERCEL[name]();
  if (own) return own;
  return (await adminspaceValues())?.[name] || undefined;
}

/** For the Integrations page: whether TimeClock reads the Adminspace, and how it went. */
export async function settingsSource(): Promise<{ linked: boolean; readAt: number | null; error: string | null }> {
  if (!appKey()) return { linked: false, readAt: null, error: null };
  await adminspaceValues();
  return { linked: true, readAt: cache.readAt, error: cache.lastError };
}

/** Tests only: forget what was read. */
export function resetSettingsCache() {
  cache = { values: null, freshUntil: 0, lastError: null, readAt: null };
  inflight = null;
}
