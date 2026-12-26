# Architecture

White-label, multi-company time clock for construction crews. Employees punch
in and out on their phone or on a site kiosk. Foremen run their crews. The
office approves time and sends it to payroll.

This document covers where each piece lives, what's built, what's only
scaffolded, and the steps to connect each service.

## Status at a glance

| Area | Status |
| --- | --- |
| App (all four roles, every screen) | **Built.** Runs today on built-in demo data. |
| Hours, overtime, break rules (16 jurisdictions) | **Built.** Unit-tested. |
| GPS geofence, QR check-in, kiosk PIN pad | **Built.** |
| Offline queue (per-site setting) | **Built.** IndexedDB on device, idempotent sync. |
| Continuous GPS (per-job setting) | **Built** while the app is open. Background tracking needs a native app (see below). |
| CSV payroll export | **Built.** Works with any payroll service. |
| Database schema, RLS, storage, realtime | **Live** in Supabase project `cooppetition-portfolio-tracking` (us-east-1), in its own `timeclock` schema. Tested on Postgres 16 first. |
| Supabase data adapter (`SupabaseRepository`) | **Built and live.** Production runs with `DATA_BACKEND=supabase`; `memory` is still available for local work. |
| Sign-in (Supabase Auth) | **Stub.** Hosted demo: one admin email + password (`ACCESS_EMAIL` / `ACCESS_PASSWORD`) guards the whole site, then you pick a sample person on `/login`. Set in the Adminspace (see Settings below) or in Vercel. |
| QuickBooks, Wagepoint, Dayforce, ADP | **Scaffolded.** Interface, env var names and a payload preview. No network calls. |
| Co-oppetition Adminspace CRM | **Built, off until set.** Owners, office and foremen become contacts in the customer's client portal (uses `COOP_CRM_EVENTS_KEY`, the same key settings are read with). |
| SMS, email, push | **Scaffolded.** Deliveries are logged as `not_connected`. |
| Co-oppetition Quotes link | **Built.** Off until the owner turns it on (Admin → Integrations). Needs `COOP_QUOTES_LINK_SECRET`, made in the Adminspace on Save and start (or set in Vercel). |
| Webhooks, cron jobs, Edge Functions | **Scaffolded.** Routes exist and return 501 / `not_connected`. |

## Where things are housed

```
┌──────────────────────────────── Vercel ────────────────────────────────┐
│ Next.js app (this repo)                                                │
│   Pages (React Server Components)      /me  /crew  /admin  /kiosk      │
│   API routes                           /api/punches   (phone + kiosk + │
│                                                       offline sync)    │
│                                        /api/location  (continuous GPS) │
│                                        /api/payroll/export             │
│                                        /api/webhooks/:provider  (501)  │
│                                        /api/cron/:job           (stub) │
│   Service layer   src/lib/services/*   all business rules              │
│   Domain          src/lib/domain/*     pure logic: hours, OT, geofence │
│   Data layer      src/lib/data/*       Repository interface            │
│                     ├─ MemoryRepository   (demo, active)               │
│                     └─ SupabaseRepository (live) ────────┐             │
│   Integrations    src/lib/integrations/*                 │             │
│                     ├─ payroll/   csv ✔ qbo wagepoint dayforce adp     │
│                     └─ messaging/ in-app ✔ sms email push              │
└──────────────────────────────────────────────────────────│─────────────┘
                                                           │
┌──────────────────────── Supabase (ca-central-1) ─────────▼─────────────┐
│ Postgres     supabase/migrations/*   20 tables, RLS on every table     │
│ Auth         phone OTP (crews), email magic link (office)              │
│ Storage      branding/<company_id>/…   exports/<company_id>/…          │
│ Realtime     punches, message_deliveries, shifts                       │
│ Vault        per-company OAuth tokens / API keys                       │
│ Edge Fns     supabase/functions/notify-dispatch, payroll-sync (stubs)  │
└────────────────────────────────────────────────────────────────────────┘
        ▲                         ▲                          ▲
   phones (web app,          site kiosk tablet         payroll / SMS / email
   installable, offline)     (PIN pad, offline)        providers (not connected)
```

**Why this stack:** it matches the Adminspace and Quotes apps (Next.js +
Supabase on Vercel), so there's one set of tools to run. Supabase's Canadian
region keeps employee location and pay data in Canada. Postgres suits payroll
reporting better than a document database.

## Multi-tenancy and white-label

- Every tenant-owned table has `company_id`. RLS policies restrict every
  read and write to the caller's companies and role. `supabase/tests/rls.test.sql`
  checks tenant isolation and each role's limits.
- Branding (`app_name`, logo, primary and accent colours) is set per company
  and applied as CSS variables (`--brand`, `--accent`). Every themed element
  uses `bg-brand` / `text-brand`, so a client's colours reach the phone app,
  kiosk and admin screens without code changes.
- Tenant routing (planned): `companies.slug` gives `<slug>.yourdomain.com`
  and `companies.custom_domain` supports a client's own domain. Add both as
  Vercel domains, then resolve the company from the `Host` header in
  middleware. Today the company comes from the signed-in user.

## Roles

| Capability | Employee | Foreman | Office/Payroll | Owner/Admin |
| --- | :-: | :-: | :-: | :-: |
| Clock self in/out, breaks, cost code | ✔ | ✔ | ✔ | ✔ |
| See own schedule, hours, messages; submit timesheet | ✔ | ✔ | ✔ | ✔ |
| See crew status, punch crew in/out, fix missed punches | | own jobs | ✔ (fix) | ✔ |
| Set offline and GPS mode per site; launch kiosk | | own jobs | | ✔ |
| Approve timesheets | | crew (first step) | ✔ (final) | ✔ (final) |
| Message | | own job crews / individuals | everyone | everyone |
| On-site dashboard, people list | | | ✔ | ✔ |
| Payroll export | | | ✔ | ✔ |
| Schedule, jobs, people, branding, rules, integrations | | | | ✔ |

The same matrix lives in `src/lib/domain/permissions.ts` (UI and server
actions) and `supabase/migrations/…_rls_policies.sql` (database).

## Time rules

- **Punches are immutable.** Fixes are new `admin_edit` punches, or voids
  that need a reason. Every change goes to `audit_log`, which is append-only
  and enforced by a trigger.
- **Hours engine** (`src/lib/domain/hours.ts`): pairs punches into work
  segments, deducts unpaid breaks, then charges each minute against running
  daily and weekly counters. Overtime therefore lands on the hours actually
  worked past the threshold, on the right job and cost code. Weekly overtime
  counts only regular minutes, so daily overtime is never counted twice.
- **Labour rule presets** (`src/lib/domain/labour-rules.ts`) cover all 13
  provinces and territories, federally regulated work, US federal (FLSA) and
  California. Each company picks one, and a job can override it (for example
  a crew working in another province). These are starting defaults, not legal
  advice.
- **Timesheet workflow:** open → submitted → foreman approved → approved →
  exported. A punch change inside an approved period sends it back to
  "submitted" automatically. Exported periods are locked by a database
  trigger.

## On-site verification

- **GPS geofence per job:** a radius in metres, plus a setting to either
  *flag* or *block* phone punches made off site. A fix counts as inside if
  its accuracy circle overlaps the fence, so poor GPS at the gate isn't
  wrongly flagged.
- **QR per job:** a printable code that opens `/punch/qr/<token>`. Jobs can
  require it for phone clock-in. The code can be replaced if a photo of it
  gets passed around.
- **Kiosk:** a foreman or admin locks a tablet to a site. Workers punch in
  with their PIN. Exiting needs a foreman PIN. Production replaces the
  cookie with a device token (`devices` table) and hashed PINs
  (`public.kiosk_identify`).

## Offline and location settings (per site)

| Setting | Options | Who sets it |
| --- | --- | --- |
| Offline mode | **Save and sync later**: punch stored on the device with its real time and GPS, sent when signal returns, de-duplicated by `client_id`, marked `offline` for review. **Require connection**: no punch without signal. | Foreman (own sites) or admin |
| GPS mode | **At punches only** (default), or **continuous while clocked in** | Admin sets the company default; foreman or admin per job |

Offline punches older than 72 hours, or with a clock more than 2 minutes
ahead, are rejected and the worker is told to see their foreman. The
service worker (`public/sw.js`) keeps the app shell loading with no signal.

**Continuous GPS limit:** a web app can only read location while it's open
and in the foreground. The breadcrumbs (`location_pings`) and the setting
are in place. True background tracking with the screen off needs a native
wrapper (Capacitor or Expo) using the same `/api/punches` and
`/api/location` endpoints. Continuous tracking also needs clear written
notice to employees; Ontario employers with 25 or more staff need an
electronic monitoring policy.

## Integrations

### Co-oppetition Adminspace (CRM): `src/lib/integrations/adminspace/`

TimeClock keeps its own database. The Co-oppetition Adminspace is told about the
people a customer manages a relationship with, following the Adminspace's
`app-crm-connector` skill ("Standalone apps"):

| When | Call | What lands in the Adminspace |
| --- | --- | --- |
| Integrations → **Connect company** | `POST /api/crm/events` (`signup`, `event_id timeclock-signup:<company id>`) | The company and its TimeClock subscription in Jeff's CRM, keyed by the company id |
| Integrations → **Sync people**, a person added or edited, a payroll export | `POST /api/apps/people` | Owners, office / payroll and foremen as contacts in the customer's own Contacts & pipeline (source `timeclock`, tags: role and job sites), with a timeline line |

Rules (`src/lib/domain/crm-sync.ts`, tested): field crews, inactive people,
hours, pay rates, PINs, payroll ids and GPS never leave TimeClock. Calls use
TimeClock's app key (`COOP_CRM_EVENTS_KEY`, the same one settings are read with),
time out after 5 s, never throw, and do nothing without the key.
The Adminspace files people only when the subscription is on, the CRM company
is linked to a client portal, and that portal has Contacts & pipeline on.

### Payroll: `src/lib/integrations/payroll/`

`PayrollProvider.exportBatch(batch)` receives a provider-neutral
`PayrollBatch`: one row per employee, day, job and cost code, with
regular, overtime and double-time hours, built from **approved timesheets
only**.

| Provider | File | Auth | Env var names |
| --- | --- | --- | --- |
| CSV (works now) | `csv.ts` | none | none |
| QuickBooks Online | `providers.ts` | OAuth2 | `QUICKBOOKS_CLIENT_ID`, `QUICKBOOKS_CLIENT_SECRET`, `QUICKBOOKS_REDIRECT_URI`, `QUICKBOOKS_ENVIRONMENT` |
| Wagepoint | `providers.ts` | API key | `WAGEPOINT_API_KEY`, `WAGEPOINT_COMPANY_ID` |
| Dayforce (Ceridian) | `providers.ts` | OAuth2 | `DAYFORCE_CLIENT_ID`, `DAYFORCE_CLIENT_SECRET`, `DAYFORCE_COMPANY_NAMESPACE` |
| ADP | `providers.ts` | OAuth2 + mTLS | `ADP_CLIENT_ID`, `ADP_CLIENT_SECRET`, `ADP_CERT_PEM`, `ADP_KEY_PEM` |

**To connect one:**
1. Register a developer app with the provider and put the app-level
   credentials in Vercel env vars.
2. Add an OAuth callback route (`/api/integrations/<provider>/callback`) that
   stores the company's tokens in **Supabase Vault** and writes an
   `integration_connections` row (status `configured`, non-secret settings
   such as the QuickBooks realm ID).
3. Map employees and jobs to provider IDs in `external_ids`. A "sync
   employees" step can pre-fill this.
4. Replace the placeholder `exportBatch` with real calls, run from the
   `payroll-sync` job, not inside a page request.
5. Add the provider's webhook handler and signature check in
   `src/app/api/webhooks/[provider]/route.ts`.

### Messaging: `src/lib/integrations/messaging/channels.ts`

| Channel | Today | Suggested service | Env var names |
| --- | --- | --- | --- |
| In-app | **Works** | built in (Supabase Realtime when connected) | none |
| SMS | logged `not_connected` | Twilio (Canadian number, STOP handling) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| Email | logged `not_connected` | Resend or Postmark | `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS` |
| Push | logged `not_connected` | Web Push (VAPID); FCM/APNs if a native app is added | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |

**To connect one:** change the channel's `send()` to insert an
`integration_outbox` row rather than sending inline, then implement the
send in `supabase/functions/notify-dispatch`. It should respect
`notification_preferences` (on/off and quiet hours) and SMS opt-outs. Shift
changes already trigger notifications (`schedule-service.ts`).

### Co-oppetition Quotes: `src/lib/services/quotes-link-service.ts`

Asked for by the owner (Quotes ↔ TimeClock link). TimeClock makes no outbound
calls: Quotes sends to it and reads from it.

- **Turn it on:** Admin → Integrations → Co-oppetition Quotes. That shows the
  company's address (`/api/apps/coop-quotes/<company id>`) and key. The owner
  pastes both into the "Co-oppetition TimeClock" connector in Quotes.
- **The key** is `tcq_` + HMAC-SHA256 of the company id and a version, with
  `COOP_QUOTES_LINK_SECRET` (Adminspace or Vercel). Nothing secret is stored. **Replace key**
  bumps the version in `integration_connections.settings`, so the old key
  stops at once. **Turn off** sets the connection to `not_connected`.
- **`POST …/events`** (Bearer key). `quote.accepted` makes a job with status
  `needs_site` (no lat/lng; nobody can clock in), its quoted hours as
  `jobs.budget_hours`, and a budget per kind of work in
  `jobs.cost_code_budgets` (cost codes are matched by name or created). The
  quote id is kept in `external_ids` (provider `coop_quotes`, entity `job`),
  so sending the same quote again updates that job. Other events are accepted
  and ignored (202).
- **`GET …/hours?quote=<id>`** (same key). Approved hours on that job to date,
  per cost code, against the quoted hours, with `ok` / `near` (80%) / `over`
  (100%). Only approved or exported timesheets count.
- **Pin the site:** the job page shows a banner; saving a latitude and
  longitude moves the job to active (`job.pin_site` in the audit log). The
  database enforces it: a job without a pin can only be `needs_site`.
- The job page shows **Quoted vs actual hours** whenever a job has a budget.

### Background jobs

Stubs live in `src/app/api/cron/[job]/route.ts` (Vercel Cron) and
`supabase/functions/*` (Edge Functions with pg_cron). Use one or the other.

| Job | Schedule | Purpose |
| --- | --- | --- |
| `clock-out-reminders` | every 15 min | push/SMS anyone still clocked in 30 min after shift end |
| `auto-close-shifts` | nightly | flag (never silently close) punches open > 16 h |
| `notify-dispatch` | every minute | drain the messaging outbox |
| `payroll-sync` | nightly | push approved periods to connected providers |

When ready, add this to a `vercel.json`. Every-minute schedules need a paid
Vercel plan, which is why the file isn't committed yet:

```json
{
  "crons": [
    { "path": "/api/cron/clock-out-reminders", "schedule": "*/15 * * * *" },
    { "path": "/api/cron/auto-close-shifts", "schedule": "10 8 * * *" },
    { "path": "/api/cron/notify-dispatch", "schedule": "* * * * *" },
    { "path": "/api/cron/payroll-sync", "schedule": "15 9 * * *" }
  ]
}
```

## Database connection (how it works today)

```
Next.js server ──HTTPS──▶ Edge Function `timeclock-db` ──▶ Postgres, schema `timeclock`
 (Vercel)      x-timeclock-key      (Supabase)         runs as role `timeclock_app`
```

- **Why an Edge Function:** Vercel can't reach Supabase's direct Postgres host
  (IPv6 only), and this keeps database credentials out of Vercel entirely. The
  function uses the `SUPABASE_DB_URL` that Supabase injects.
- **Shared project:** the app lives in the `timeclock` schema of the
  `cooppetition-portfolio-tracking` project, next to that project's own tables.
  `timeclock_app` can reach the `timeclock` schema and nothing else, which is
  checked in `supabase/tests/rls.test.sql`. Data is in us-east-1, not Canada;
  moving to a dedicated ca-central-1 project later is a `supabase db push`
  plus a data copy.
- **Keys:** Vercel holds `TIMECLOCK_DB_KEY`. The database stores only its
  SHA-256 in `timeclock_private.server_keys`, a schema with no API grants. To
  rotate it, insert a new hash, set the new key in Vercel, redeploy, then set
  `revoked_at` on the old row.
- **App settings:** `DATA_BACKEND=supabase`, `TIMECLOCK_DB_URL` (the function's
  URL) and `TIMECLOCK_DB_KEY`.
- **Kiosk PINs:** stored as bcrypt hashes and never read back, so the
  sign-in picker no longer shows them. Demo PINs are in the README.
- **Sample data:** `npx tsx scripts/seed-demo-sql.ts` prints SQL for the
  two demo companies, with dates relative to today. Running it again is a
  no-op.

## Moving to real sign-in (Supabase Auth)

1. In Auth settings, enable phone sign-in (an SMS provider such as Twilio)
   and email magic links.
2. Expose the `timeclock` schema to the API (Settings → API → Exposed schemas).
3. `npm i @supabase/supabase-js @supabase/ssr`. Replace `getSession()` in
   `src/lib/auth/session.ts` with `supabase.auth.getUser()` plus a membership
   lookup, and link `profiles.auth_user_id`.
4. Run user requests through the signed-in user's client, so the RLS policies
   in `…_rls_policies.sql` apply per person. Keep the Edge Function for
   background jobs and kiosk punches.
5. Remove the demo gate: `src/lib/auth/access-gate.ts`, the gate in
   `src/middleware.ts` and `src/app/access/`.
6. Optional: swap `AutoRefresh` for Realtime subscriptions on `punches` and
   `message_deliveries`.

## Hosted demo environment

Vercel project `cooppetition-timeclock` (team "Jeff's Projects") deploys
`main` automatically.

- `src/middleware.ts` sends every request to `/access` until the visitor
  enters `ACCESS_EMAIL` and `ACCESS_PASSWORD` (Adminspace or Vercel). The
  deployed site refuses to serve if either is missing. Cron and webhook
  routes skip the gate because they carry their own auth.
- Data is saved in Supabase, so changes persist across visits and devices.
- To rotate the password, change `ACCESS_PASSWORD` in Vercel and redeploy.
  Everyone is signed out.

## Testing

| Command | What it checks |
| --- | --- |
| `npm test` | hours, overtime (Ontario, BC), breaks, geofence, DST, pay periods, role matrix |
| `npm run typecheck` | TypeScript |
| `npm run build` | production build |
| `supabase/tests/rls.test.sql` | tenant isolation, role limits, message visibility, immutable punches, no double-booking, server role fenced to its schema |

## Settings from the Adminspace

`src/lib/config/settings.ts`. The Vercel project needs one setting,
`COOP_CRM_EVENTS_KEY` (TimeClock's `coopapp_` key from the Co-oppetition
Adminspace). With it, TimeClock reads these from
`GET https://app.cooppetition.com/api/apps/settings`, where they're set in
Admin → Apps → TimeClock settings:

`ACCESS_EMAIL`, `ACCESS_PASSWORD`, `COOP_QUOTES_LINK_SECRET`, `DATA_BACKEND`,
`TIMECLOCK_DB_URL`, `TIMECLOCK_DB_KEY`.

- A value set in Vercel wins, so any setting can be pinned there.
- Read through `setting(name)`, never `process.env`, for these names.
- Kept for a minute. If the Adminspace can't be reached, the last good answer
  is kept and it tries again 15 seconds later. A cold start with the
  Adminspace down has no settings: the site answers 503 until it's back.
- `repo()` looks up Data on each call, so switching to Supabase needs no
  redeploy.
- `CRON_SECRET` stays in Vercel: Vercel Cron reads it to call `/api/cron/*`.
  `NEXT_PUBLIC_*` values stay in Vercel too (they're built into the pages).
- `COOP_ADMINSPACE_URL` points at another Adminspace (https only; plain http
  only for localhost outside production), for testing.
- Admin → Integrations shows whether the link works.
