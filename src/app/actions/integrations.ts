"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/action-form";
import { requireCap } from "@/lib/auth/session";
import { setQuotesLink } from "@/lib/services/quotes-link-service";

const MESSAGES = {
  on: "Link turned on. Copy the address and key into Co-oppetition Quotes.",
  off: "Link turned off. Quotes can't send jobs or read hours until you turn it on again.",
  replace: "New key made. The old key stopped working: paste the new one into Quotes.",
} as const;

/** Turns the Co-oppetition Quotes link on or off, or replaces its key. */
export async function quotesLinkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { user, company } = await requireCap("integrations.manage");
  const action = String(fd.get("do") ?? "");
  if (action !== "on" && action !== "off" && action !== "replace") return { error: "Pick on, off or replace." };
  const r = await setQuotesLink(user, company, action);
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/integrations");
  return { message: MESSAGES[action] };
}
