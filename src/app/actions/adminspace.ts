"use server";

import type { ActionState } from "@/components/action-form";
import { requireCap } from "@/lib/auth/session";
import { adminspaceReady } from "@/lib/integrations/adminspace/client";
import { connectCompanyToCrm, syncAllPeopleToCrm } from "@/lib/services/crm-sync-service";

const NOT_SET = "Not connected yet: ADMINSPACE_URL and ADMINSPACE_APP_KEY need to be set in Vercel.";

export async function connectAdminspace(_: ActionState): Promise<ActionState> {
  const { user, company } = await requireCap("integrations.manage");
  if (!adminspaceReady()) return { error: NOT_SET };
  const r = await connectCompanyToCrm(company, user);
  return r.ok ? { message: `${company.name} is filed in the Co-oppetition CRM. Link it to a client portal there, then Sync people.` } : { error: r.error };
}

export async function syncAdminspacePeople(_: ActionState): Promise<ActionState> {
  const { company } = await requireCap("integrations.manage");
  if (!adminspaceReady()) return { error: NOT_SET };
  const r = await syncAllPeopleToCrm(company);
  if (!r) return { message: "No owners, office staff or foremen with an email to send." };
  if (!r.ok) return { error: r.error };
  const reason = typeof r.data.reason === "string" ? r.data.reason : null;
  return reason ? { error: reason } : { message: `${Number(r.data.filed ?? 0)} people filed in Contacts & pipeline.` };
}
