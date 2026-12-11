import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { DEMO_CONFIG } from "./demo.config";

// Load .env.local without a dependency (KEY=value lines, # comments).
const envFile = path.join(__dirname, ".env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// The stage page, served by local-app/timeclock-local.sh around the local TimeClock (demo data).
// Nothing touches a live server.
process.env.DEMO_BASE_URL ??= `http://127.0.0.1:${DEMO_CONFIG.stagePort}`;
const { width, height } = DEMO_CONFIG.viewport;
const executablePath = process.env.DEMO_CHROMIUM_PATH || undefined; // e.g. /opt/pw-browsers/chromium

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./demo-output/test-results",
  timeout: 20 * 60_000, // the whole demo runs as one test
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.DEMO_BASE_URL,
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: DEMO_CONFIG.colorScheme,
    timezoneId: DEMO_CONFIG.timezone,
    locale: "en-CA",
    permissions: ["geolocation"],
    geolocation: DEMO_CONFIG.geolocation,
    launchOptions: { executablePath, slowMo: Number(process.env.DEMO_SLOWMO ?? 0) },
  },
  projects: [
    {
      name: "demo",
      testMatch: /demo-record\.spec\.ts/,
      use: { video: { mode: "on", size: { width, height } } },
    },
  ],
});
