import { afterEach, describe, expect, it, vi } from "vitest";
import { adminspaceReady, sendPeople } from "./client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Adminspace client", () => {
  it("is off, and calls nothing, until both settings are set", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "");
    expect(adminspaceReady()).toBe(false);
    expect((await sendPeople("c1", [{ email: "a@b.co" }])).ok).toBe(false);
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "not-an-app-key");
    expect(adminspaceReady()).toBe(false);
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "coopapp_test");
    vi.stubEnv("COOP_ADMINSPACE_URL", "http://evil.example.com");
    expect(adminspaceReady()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends people with the app key", async () => {
    vi.stubEnv("COOP_ADMINSPACE_URL", "https://app.example.com/");
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "coopapp_test");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { filed: 1 } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await sendPeople("c1", [{ email: "a@b.co", role: "Foreman" }]);
    expect(r).toEqual({ ok: true, data: { filed: 1 } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://app.example.com/api/apps/people");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer coopapp_test");
    expect(JSON.parse(String(init.body))).toEqual({ account: "c1", people: [{ email: "a@b.co", role: "Foreman" }] });
  });

  it("never throws when the Adminspace is down or refuses", async () => {
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "coopapp_test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await sendPeople("c1", [{ email: "a@b.co" }])).toEqual({ ok: false, error: "Couldn't reach the Adminspace." });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Missing or invalid app key." }), { status: 401 })));
    expect(await sendPeople("c1", [{ email: "a@b.co" }])).toEqual({ ok: false, error: "Missing or invalid app key." });
  });
});

it("uses app.cooppetition.com by default", async () => {
  vi.stubEnv("COOP_ADMINSPACE_URL", "");
  vi.stubEnv("COOP_CRM_EVENTS_KEY", "coopapp_test");
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await sendPeople("c1", [{ email: "a@b.co" }]);
  expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("https://app.cooppetition.com/api/apps/people");
});
