// Keeps the Co-oppetition Adminspace CRM up to date with a company's owners, office staff and
// foremen. Called after TimeClock's own change is saved; a failure is logged, never shown as
// the action failing. The pure rules are in domain/crm-sync.ts.

import { repo } from "../data";
import { crmPerson, inCrm, signupEvent, type CrmPerson } from "../domain/crm-sync";
import type { Company, User } from "../domain/types";
import { adminspaceReady, sendEvent, sendPeople, type AdminspaceReply } from "../integrations/adminspace/client";

/** Files these people (the ones who belong in the CRM) with the given timeline lines. Quiet no-op when not connected. */
export async function syncPeopleToCrm(company: Company, users: User[], activity: string[] = []): Promise<AdminspaceReply | null> {
  if (!adminspaceReady()) return null;
  const jobs = await repo().listJobs(company.id);
  const people = users.map((u) => crmPerson(u, jobs, activity)).filter((p): p is CrmPerson => p !== null);
  if (!people.length) return null;
  const r = await sendPeople(company.id, people);
  if (!r.ok) console.error("[crm-sync]", company.id, r.error);
  return r;
}

/** Files the company in the Co-oppetition CRM (sign-up event, keyed by the company id). */
export async function connectCompanyToCrm(company: Company, actor: User): Promise<AdminspaceReply> {
  const users = await repo().listUsers(company.id);
  const owner = users.find((u) => u.role === "owner_admin" && inCrm(u)) ?? actor;
  return sendEvent(signupEvent(company, owner));
}

/** Sends every active owner, office and foreman. Safe to repeat: the CRM matches by email and only fills blanks. */
export async function syncAllPeopleToCrm(company: Company): Promise<AdminspaceReply | null> {
  return syncPeopleToCrm(company, await repo().listUsers(company.id));
}
