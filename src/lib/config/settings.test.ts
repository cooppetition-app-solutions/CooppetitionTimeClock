import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSettingsCache, setting, settingsSource } from "./settings";

const KEY = "coopapp_test-key-not-real";
const answer = (settings: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(status === 200 ? { data: { product: "timeclock", settings } } : { error: "nope" }), { status });

describe("settings from the Adminspace", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    resetSettingsCache();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("COOP_CRM_EVENTS_KEY", KEY);
    vi.stubEnv("ACCESS_EMAIL", "");
    vi.stubEnv("COOP_ADMINSPACE_URL", "");
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("reads from app.cooppetition.com with TimeClock's key", async () => {
    fetchMock.mockResolvedValue(answer({ ACCESS_EMAIL: "jeff@example.com" }));
    expect(await setting("ACCESS_EMAIL")).toBe("jeff@example.com");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://app.cooppetition.com/api/apps/settings");
    expect(init.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("a value in Vercel wins and needs no call", async () => {
    vi.stubEnv("ACCESS_EMAIL", "vercel@example.com");
    expect(await setting("ACCESS_EMAIL")).toBe("vercel@example.com");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks once a minute, not on every read", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchMock.mockImplementation(async () => answer({ ACCESS_EMAIL: "a@b.co" }));
    await setting("ACCESS_EMAIL");
    await Promise.all([setting("ACCESS_EMAIL"), setting("ACCESS_PASSWORD")]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 61_000);
    await setting("ACCESS_EMAIL");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the last good answer when the Adminspace can't be reached", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(answer({ ACCESS_EMAIL: "a@b.co" }));
    await setting("ACCESS_EMAIL");
    vi.setSystemTime(Date.now() + 61_000);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await setting("ACCESS_EMAIL")).toBe("a@b.co");
    expect((await settingsSource()).error).toBe("offline");
  });

  it("without a key it never calls out, and settings are simply unset", async () => {
    vi.stubEnv("COOP_CRM_EVENTS_KEY", "");
    expect(await setting("ACCESS_EMAIL")).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await settingsSource()).linked).toBe(false);
  });

  it("refuses a non-https Adminspace address", async () => {
    vi.stubEnv("COOP_ADMINSPACE_URL", "http://evil.example.com");
    expect(await setting("ACCESS_EMAIL")).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("an error answer gives nothing and ignores values that aren't text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(answer({}, 401));
    expect(await setting("ACCESS_EMAIL")).toBeUndefined();
    resetSettingsCache();
    fetchMock.mockResolvedValueOnce(answer({ ACCESS_EMAIL: 5, DATA_BACKEND: "supabase" }));
    expect(await setting("ACCESS_EMAIL")).toBeUndefined();
    expect(await setting("DATA_BACKEND")).toBe("supabase");
  });
});
