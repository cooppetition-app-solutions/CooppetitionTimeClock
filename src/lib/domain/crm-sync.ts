// What TimeClock tells the Co-oppetition Adminspace CRM, as pure functions (tested in
// domain.test.ts). Only the people a customer manages a relationship with go: owners, office /
// payroll and foremen. Field crews never leave TimeClock, and nor do hours, rates, PINs or GPS.

import { ROLE_LABELS, type Company, type Job, type Role, type User } from "./types";

/** Roles that become contacts in the customer's Contacts & pipeline. */
export const CRM_ROLES: readonly Role[] = ["owner_admin", "office_payroll", "foreman"];

export interface CrmPerson {
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  title?: string;
  role?: string;
  locations?: string[];
  activity?: string[];
}

export function splitName(name: string): { first_name?: string; last_name?: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return {};
  if (parts.length === 1) return { first_name: parts[0] };
  return { first_name: parts.slice(0, -1).join(" "), last_name: parts[parts.length - 1] };
}

/** True when this person belongs in the CRM: an active owner, office or foreman with an email. */
export function inCrm(user: Pick<User, "role" | "active" | "email">): boolean {
  return user.active && CRM_ROLES.includes(user.role) && /\S+@\S+\.\S+/.test(user.email);
}

/** The person as the Adminspace expects them, or null when they stay out of the CRM. */
export function crmPerson(user: User, jobs: Job[], activity: string[] = []): CrmPerson | null {
  if (!inCrm(user)) return null;
  const sites = jobs.filter((j) => j.companyId === user.companyId && j.status !== "complete" && j.foremanIds.includes(user.id)).map((j) => j.name);
  return {
    email: user.email.trim().toLowerCase(),
    ...splitName(user.name),
    ...(user.phone ? { phone: user.phone } : {}),
    title: ROLE_LABELS[user.role],
    role: ROLE_LABELS[user.role],
    ...(sites.length ? { locations: sites.slice(0, 10) } : {}),
    ...(activity.length ? { activity: activity.slice(0, 5) } : {}),
  };
}

/** Timeline line for an edit, or null when nothing the CRM cares about changed. */
export function personChangeLine(before: Pick<User, "role" | "active">, after: Pick<User, "role" | "active">): string | null {
  if (before.active && !after.active) return "Marked inactive in TimeClock.";
  if (!before.active && after.active) return `Active again in TimeClock as ${ROLE_LABELS[after.role]}.`;
  if (before.role !== after.role) return `Role changed from ${ROLE_LABELS[before.role]} to ${ROLE_LABELS[after.role]}.`;
  return null;
}

/** The sign-up event that files this company in Jeff's CRM and opens its TimeClock subscription. Safe to resend. */
export function signupEvent(company: Pick<Company, "id" | "name">, owner: Pick<User, "name" | "email" | "phone">) {
  return {
    type: "signup" as const,
    event_id: `timeclock-signup:${company.id}`,
    customer: {
      external_id: company.id,
      company_name: company.name,
      email: owner.email.trim().toLowerCase(),
      ...splitName(owner.name),
      ...(owner.phone ? { phone: owner.phone } : {}),
    },
  };
}
