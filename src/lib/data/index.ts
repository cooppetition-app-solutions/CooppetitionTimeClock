import "server-only";
import { setting } from "../config/settings";
import { MemoryRepository } from "./memory/memory-repository";
import type { Repository } from "./repository";
import { SupabaseRepository } from "./supabase/supabase-repository";

const instances: { memory?: Repository; supabase?: Repository } = {};

/** The repository for the Data setting: memory (default, sample data) | supabase. */
async function current(): Promise<Repository> {
  if ((await setting("DATA_BACKEND")) === "supabase") return (instances.supabase ??= new SupabaseRepository());
  return (instances.memory ??= new MemoryRepository());
}

// Every Repository method is async, so each call can look up the Data setting first (it comes from
// the Adminspace or Vercel, and can change without a redeploy). "then" is left out so the
// repository is never mistaken for a promise.
const lazy = new Proxy({} as Repository, {
  get(_target, prop) {
    if (typeof prop !== "string" || prop === "then") return undefined;
    return (...args: unknown[]) => current().then((r) => (r[prop as keyof Repository] as (...a: unknown[]) => unknown).apply(r, args));
  },
});

/** The app's data layer (DATA_BACKEND, set in the Adminspace or in Vercel). */
export function repo(): Repository {
  return lazy;
}

export type { Repository } from "./repository";
