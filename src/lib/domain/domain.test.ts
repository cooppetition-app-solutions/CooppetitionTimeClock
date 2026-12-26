import { describe, expect, it } from "vitest";
import { checkGeofence, distanceMetres } from "./geofence";
import { allowedNext, buildSegments, clockState, computeHours } from "./hours";
import { getRuleSet, LABOUR_RULE_PRESETS } from "./labour-rules";
import { periodFor } from "./pay-period";
import { can } from "./permissions";
import { budgetState, hoursByCostCode, jobDraftFromQuote, newCostCodeCode, planCostCodes } from "./quotes-link";
import { localDate, startOfWeek, zonedTimeToUtc } from "./time";
import type { Punch, PunchType } from "./types";

const TZ = "America/Toronto";
let n = 0;
function punch(type: PunchType, local: string, extra: Partial<Punch> = {}): Punch {
  const [date, time] = local.split(" ");
  const at = zonedTimeToUtc(date, time, TZ);
  return {
    id: `p${++n}`, companyId: "c", userId: "u", jobId: "j", type, occurredAt: at, receivedAt: at, source: "phone",
    gps: null, distanceM: null, withinGeofence: null, qrVerified: false, costCodeId: null, offline: false,
    createdBy: "u", voided: false, replacesPunchId: null, note: null, clientId: null, ...extra,
  };
}

/** A full day: in at 07:00, 30-min lunch at 12:00, out after `hours` worked. */
function day(date: string, workedHours: number): Punch[] {
  const outMin = 7 * 60 + workedHours * 60 + 30;
  const hh = String(Math.floor(outMin / 60)).padStart(2, "0");
  const mm = String(outMin % 60).padStart(2, "0");
  return [punch("in", `${date} 07:00`), punch("break_start", `${date} 12:00`), punch("break_end", `${date} 12:30`), punch("out", `${date} ${hh}:${mm}`)];
}

describe("time", () => {
  it("converts Toronto wall time to UTC across DST", () => {
    expect(zonedTimeToUtc("2026-07-01", "07:00", TZ)).toBe("2026-07-01T11:00:00.000Z");
    expect(zonedTimeToUtc("2026-12-01", "07:00", TZ)).toBe("2026-12-01T12:00:00.000Z");
  });
  it("finds local date and week start", () => {
    expect(localDate("2026-07-02T03:00:00Z", TZ)).toBe("2026-07-01");
    expect(startOfWeek("2026-10-29", 0)).toBe("2026-10-25");
  });
});

describe("geofence", () => {
  const site = { lat: 43.6532, lng: -79.3832, geofenceRadiusM: 150 };
  it("measures distance", () => {
    expect(Math.round(distanceMetres(site, { lat: 43.6542, lng: -79.3832 }))).toBe(111);
  });
  it("is inside when accuracy circle overlaps the fence", () => {
    expect(checkGeofence(site, { lat: 43.6552, lng: -79.3832, accuracyM: 80 })?.within).toBe(true);
    expect(checkGeofence(site, { lat: 43.6600, lng: -79.3832, accuracyM: 20 })?.within).toBe(false);
  });
  it("checks nothing while the site isn't pinned", () => {
    expect(checkGeofence({ lat: null, lng: null, geofenceRadiusM: 150 }, { lat: 43.6, lng: -79.4, accuracyM: 10 })).toBeNull();
  });
});

describe("hours", () => {
  it("deducts unpaid breaks", () => {
    const r = computeHours(day("2026-10-26", 8), { rules: getRuleSet("CA-ON"), timezone: TZ, weekStartsOn: 0 });
    expect(r.totals.workedMinutes).toBe(480);
    expect(r.days[0].breakMinutes).toBe(30);
    expect(r.days[0].breakCompliant).toBe(true);
  });

  it("Ontario: overtime only after 44 h in the week", () => {
    const punches = ["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30"].flatMap((d) => day(d, 10));
    const r = computeHours(punches, { rules: getRuleSet("CA-ON"), timezone: TZ, weekStartsOn: 0 });
    expect(r.totals.workedMinutes).toBe(3000);
    expect(r.totals.regularMinutes).toBe(44 * 60);
    expect(r.totals.overtimeMinutes).toBe(6 * 60);
    expect(r.days[4].overtimeMinutes).toBe(6 * 60);
  });

  it("BC: daily overtime after 8 h and double time after 12 h", () => {
    const r = computeHours(day("2026-10-26", 13), { rules: getRuleSet("CA-BC"), timezone: TZ, weekStartsOn: 0 });
    expect(r.totals).toMatchObject({ regularMinutes: 480, overtimeMinutes: 240, doubleMinutes: 60 });
  });

  it("does not double-count daily OT toward the weekly threshold", () => {
    // 5 x 10h in BC: 8 reg + 2 OT daily → 40 reg total, weekly cap not exceeded.
    const punches = ["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30"].flatMap((d) => day(d, 10));
    const r = computeHours(punches, { rules: getRuleSet("CA-BC"), timezone: TZ, weekStartsOn: 0 });
    expect(r.totals.regularMinutes).toBe(2400);
    expect(r.totals.overtimeMinutes).toBe(600);
  });

  it("flags a missing break on a long day", () => {
    const punches = [punch("in", "2026-10-26 07:00"), punch("out", "2026-10-26 15:00")];
    const r = computeHours(punches, { rules: getRuleSet("CA-ON"), timezone: TZ, weekStartsOn: 0 });
    expect(r.days[0].breakCompliant).toBe(false);
  });

  it("reports a missing clock-out and keeps open shifts open", () => {
    const punches = [punch("in", "2026-10-26 07:00"), punch("in", "2026-10-27 07:00")];
    const { segments, issues } = buildSegments(punches, TZ, new Date("2026-10-27T15:00:00Z"));
    expect(issues.map((i) => i.issue)).toEqual(["missing_out"]);
    expect(segments[1].open).toBe(true);
  });

  it("ignores voided punches and carries flags", () => {
    const punches = [
      punch("in", "2026-10-26 07:00", { withinGeofence: false, offline: true }),
      punch("out", "2026-10-26 09:00", { voided: true }),
      punch("out", "2026-10-26 11:00"),
    ];
    const { segments } = buildSegments(punches, TZ);
    expect(segments[0].workedMinutes).toBe(240);
    expect(segments[0].flags).toEqual(expect.arrayContaining(["outside_geofence", "offline_punch"]));
  });

  it("tracks clock state transitions", () => {
    const p = [punch("in", "2026-10-26 07:00"), punch("break_start", "2026-10-26 12:00")];
    const s = clockState(p);
    expect(s.status).toBe("on_break");
    expect(allowedNext(s)).toEqual(["break_end"]);
    expect(allowedNext(clockState([]))).toEqual(["in"]);
  });
});

describe("pay periods", () => {
  it("finds the bi-weekly period containing a date", () => {
    const company = { payPeriod: { type: "biweekly" as const, anchorDate: "2026-10-18" } };
    expect(periodFor(company, "2026-10-29")).toEqual({ start: "2026-10-18", end: "2026-10-31" });
    expect(periodFor(company, "2026-11-01")).toEqual({ start: "2026-11-01", end: "2026-11-14" });
  });
});

describe("rules and permissions", () => {
  it("has presets for all provinces, territories and US", () => {
    for (const code of ["CA-ON", "CA-QC", "CA-BC", "CA-AB", "CA-SK", "CA-MB", "CA-NB", "CA-NS", "CA-PE", "CA-NL", "CA-YT", "CA-NT", "CA-NU", "CA-FED", "US-FLSA", "US-CA"]) {
      expect(LABOUR_RULE_PRESETS[code]).toBeDefined();
    }
  });
  it("gates capabilities by role", () => {
    expect(can("employee", "payroll.export")).toBe(false);
    expect(can("office_payroll", "payroll.export")).toBe(true);
    expect(can("foreman", "timesheet.approve.crew")).toBe(true);
    expect(can("foreman", "settings.manage")).toBe(false);
  });
});

describe("Co-oppetition Quotes link", () => {
  const accepted = {
    event: "quote.accepted",
    quote: { id: "q_7f3a9c21", number: "Q-1042", title: "  Deck rebuild  " },
    client: { name: "Dana Lee", address: "12 Elm St, Toronto" },
    site: { address: "88 Lakeshore Rd, Oakville" },
    labour: [{ label: "Framing", hours: 12 }, { label: "framing", hours: 4.5 }, { label: "Finishing", hours: 6 }, { label: "Skip me", hours: 0 }, { label: "", hours: 3 }],
  };

  it("turns an accepted quote into a job, merging the same kind of work", () => {
    expect(jobDraftFromQuote(accepted)).toEqual({
      code: "Q-1042", name: "Deck rebuild", address: "88 Lakeshore Rd, Oakville",
      labour: [{ name: "Framing", hours: 16.5 }, { name: "Finishing", hours: 6 }], budgetHours: 22.5,
    });
  });

  it("falls back to the client's name and address, and has no budget without hours", () => {
    expect(jobDraftFromQuote({ event: "quote.accepted", quote: { id: "q_123456789" }, client: { name: "Dana Lee", address: "12 Elm St" } }))
      .toEqual({ code: "Q-q_123456", name: "Dana Lee", address: "12 Elm St", labour: [], budgetHours: null });
  });

  it("matches cost codes by name and makes unique codes for new work", () => {
    expect(newCostCodeCode("Framing labour", new Set())).toBe("FRAMING-LA");
    expect(newCostCodeCode("Framing labour", new Set(["FRAMING-LA", "FRAMING-LA-2"]))).toBe("FRAMING-LA-3");
    expect(newCostCodeCode("—", new Set())).toBe("WORK");
    const plan = planCostCodes([{ name: "Framing", hours: 16.5 }, { name: "Tile work", hours: 6 }, { name: "Tile Work 2", hours: 1 }],
      [{ id: "cc-1", code: "FRM", name: "framing" }, { id: "cc-2", code: "TILE-WORK", name: "Grout" }]);
    expect(plan).toEqual([
      { name: "Framing", hours: 16.5, costCodeId: "cc-1" },
      { name: "Tile work", hours: 6, create: { code: "TILE-WORK-2", name: "Tile work" } },
      { name: "Tile Work 2", hours: 1, create: { code: "TILE-WORK-3", name: "Tile Work 2" } },
    ]);
  });

  it("sums approved hours on one job per cost code", () => {
    const seg = (jobId: string, costCodeId: string | null, r: number, o = 0, d = 0) => ({ jobId, costCodeId, regularMinutes: r, overtimeMinutes: o, doubleMinutes: d });
    expect(hoursByCostCode([seg("j1", "cc-1", 480, 60), seg("j1", "cc-1", 240), seg("j1", null, 90), seg("j2", "cc-1", 600)], "j1")).toEqual({
      lines: [{ costCodeId: "cc-1", regular: 12, overtime: 1, double: 0 }, { costCodeId: null, regular: 1.5, overtime: 0, double: 0 }], total: 14.5,
    });
  });

  it("warns at 80% and 100% of the budget", () => {
    expect(budgetState(10, 20)).toBe("ok");
    expect(budgetState(16, 20)).toBe("near");
    expect(budgetState(20, 20)).toBe("over");
    expect(budgetState(5, null)).toBeNull();
  });
});

// ── CRM sync (Co-oppetition Adminspace) ───────────────────────────────────
import { crmPerson, inCrm, personChangeLine, signupEvent, splitName } from "./crm-sync";
import type { Job, User } from "./types";

describe("CRM sync", () => {
  const base: User = {
    id: "u1", companyId: "c1", name: "Marco De Luca Bianchi", email: " Marco@Example.com ", phone: "416-555-0101", role: "foreman",
    kioskPin: "1234", hourlyRate: 42, payrollExternalId: "P1", active: true, locationConsentAt: null,
  };
  const job = (id: string, extra: Partial<Job> = {}): Job => ({
    id, companyId: "c1", name: `Site ${id}`, code: id, address: "", lat: 0, lng: 0, geofenceRadiusM: 100, geofenceEnforcement: "flag",
    requireQr: false, qrToken: "t", offlineMode: "queue", gpsMode: null, labourRuleOverride: null, foremanIds: ["u1"], status: "active", budgetHours: null, costCodeBudgets: {}, ...extra,
  });

  it("sends owners, office and foremen, never crews or inactive people", () => {
    expect(inCrm(base)).toBe(true);
    expect(inCrm({ ...base, role: "employee" })).toBe(false);
    expect(inCrm({ ...base, active: false })).toBe(false);
    expect(inCrm({ ...base, email: "" })).toBe(false);
  });

  it("maps a foreman with their open sites and no pay data", () => {
    const p = crmPerson(base, [job("a"), job("b", { status: "complete" }), job("c", { foremanIds: [] }), job("d", { companyId: "other" })], ["Added."]);
    expect(p).toEqual({
      email: "marco@example.com", first_name: "Marco De Luca", last_name: "Bianchi", phone: "416-555-0101",
      title: "Foreman", role: "Foreman", locations: ["Site a"], activity: ["Added."],
    });
    expect(JSON.stringify(p)).not.toMatch(/1234|42|P1/);
    expect(crmPerson({ ...base, role: "employee" }, [])).toBeNull();
  });

  it("splits names", () => {
    expect(splitName("Cher")).toEqual({ first_name: "Cher" });
    expect(splitName("  ")).toEqual({});
  });

  it("describes changes the CRM cares about", () => {
    expect(personChangeLine(base, { ...base, role: "office_payroll" })).toBe("Role changed from Foreman to Office / Payroll.");
    expect(personChangeLine(base, { ...base, active: false })).toBe("Marked inactive in TimeClock.");
    expect(personChangeLine({ ...base, active: false }, base)).toBe("Active again in TimeClock as Foreman.");
    expect(personChangeLine(base, base)).toBeNull();
  });

  it("builds a sign-up event keyed by the company", () => {
    expect(signupEvent({ id: "c1", name: "Reyes Build" }, { name: "Dana Reyes", email: "Dana@x.co", phone: null })).toEqual({
      type: "signup", event_id: "timeclock-signup:c1",
      customer: { external_id: "c1", company_name: "Reyes Build", email: "dana@x.co", first_name: "Dana", last_name: "Reyes" },
    });
  });
});
