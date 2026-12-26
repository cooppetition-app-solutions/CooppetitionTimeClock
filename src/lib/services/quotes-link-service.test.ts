import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { repo } = await import("../data");
const svc = await import("./quotes-link-service");

const accepted = {
  event: "quote.accepted",
  quote: { id: "q_abc12345", number: "Q-1042", title: "Basement finish" },
  client: { name: "Lee family", address: "12 Elm St, Toronto, ON" },
  labour: [{ label: "Framing", hours: 40 }, { label: "Drywall", hours: 24 }, { label: "framing", hours: 8 }],
};

describe("Co-oppetition Quotes link (service, memory data)", () => {
  beforeAll(() => { process.env.COOP_QUOTES_LINK_SECRET = "test-secret-not-real"; });

  it("only accepts this company's current key, and only while the link is on", async () => {
    const company = (await repo().getCompany("co-northline"))!;
    const owner = (await repo().getUser("u-dana"))!;
    const worker = (await repo().getUser("u-tyler"))!;
    expect((await svc.setQuotesLink(worker, company, "on")).ok).toBe(false);

    expect(await svc.checkLinkKey(company.id, (await svc.linkKey(company.id, "1")))).toBeNull(); // still off
    expect((await svc.setQuotesLink(owner, company, "on")).ok).toBe(true);
    const key = (await svc.linkKey(company.id, "1"))!;
    expect(key.startsWith("tcq_")).toBe(true);
    expect(await svc.checkLinkKey(company.id, key)).not.toBeNull();
    expect(await svc.checkLinkKey("co-ridgeview", key)).toBeNull(); // another company's address
    expect(await svc.checkLinkKey(company.id, key + "x")).toBeNull();

    await svc.setQuotesLink(owner, company, "replace");
    expect(await svc.checkLinkKey(company.id, key)).toBeNull(); // the old key stops at once
    expect(await svc.checkLinkKey(company.id, (await svc.linkKey(company.id, "2")))).not.toBeNull();
  });

  it("turns an accepted quote into a job waiting for its site, with budgets per kind of work", async () => {
    const company = (await repo().getCompany("co-northline"))!;
    const link = await svc.getQuotesLink(company.id);
    const { job, created } = await svc.receiveAcceptedQuote(company, link, accepted);
    expect(created).toBe(true);
    expect(job).toMatchObject({ code: "Q-1042", name: "Basement finish", address: "12 Elm St, Toronto, ON", status: "needs_site", lat: null, lng: null, budgetHours: 72 });
    const codes = await repo().listCostCodes(company.id);
    const framing = codes.find((c) => c.name.toLowerCase() === "framing")!;
    expect(job.costCodeBudgets[framing.id]).toBe(48);
    expect(Object.values(job.costCodeBudgets).reduce((a, b) => a + b, 0)).toBe(72);

    // Sent again (say, after a change): the same job is updated, not a second one.
    const again = await svc.receiveAcceptedQuote(company, link, { ...accepted, labour: [{ label: "Framing", hours: 50 }] });
    expect(again.created).toBe(false);
    expect(again.job.id).toBe(job.id);
    expect(again.job.budgetHours).toBe(50);
    expect((await svc.jobForQuote(company, accepted.quote.id))?.id).toBe(job.id);
    expect(await svc.jobForQuote((await repo().getCompany("co-ridgeview"))!, accepted.quote.id)).toBeNull();
  });

  it("sums approved hours on a job per cost code, with budgeted codes at 0 when unused", async () => {
    const company = (await repo().getCompany("co-northline"))!;
    const codes = await repo().listCostCodes(company.id);
    const unused = codes[codes.length - 1];
    const job = await repo().updateJob("job-king", { budgetHours: 10_000, costCodeBudgets: { [unused.id]: 5 } });
    const h = await svc.jobHoursToDate(company, job);
    expect(h.budgetHours).toBe(10_000);
    expect(h.total).toBeGreaterThan(0); // the seed has an approved past period on this job
    const sum = h.lines.reduce((a, l) => a + l.regular + l.overtime + l.double, 0);
    expect(Math.abs(sum - h.total)).toBeLessThan(0.05);
    expect(h.lines.some((l) => l.costCodeId === unused.id && l.budget === 5)).toBe(true);
  });
});
