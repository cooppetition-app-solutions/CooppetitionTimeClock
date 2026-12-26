import { quotesLinkAction } from "@/app/actions/integrations";
import { ActionForm } from "@/components/action-form";
import { appUrl } from "@/components/site-qr";
import { Badge, PageHeader, Section } from "@/components/ui";
import { connectAdminspace, syncAdminspacePeople } from "@/app/actions/adminspace";
import { ADMINSPACE_ENV, adminspaceReady } from "@/lib/integrations/adminspace/client";
import { requireCap } from "@/lib/auth/session";
import { MESSAGING_CHANNELS } from "@/lib/integrations/messaging/channels";
import { PAYROLL_PROVIDERS } from "@/lib/integrations/payroll/registry";
import { settingsSource } from "@/lib/config/settings";
import { getQuotesLink, linkKey } from "@/lib/services/quotes-link-service";

// Infrastructure the app is laid out for. Nothing below is connected yet;
// each card lists the env var NAMES that turn it on (values go in Vercel
// project settings / Supabase Vault — never in the repo).
const PLATFORM = [
  { name: "Database", where: "Supabase Postgres (ca-central-1)", detail: "Schema and row-level security in supabase/migrations. Switch Data to Supabase (Adminspace → Apps → TimeClock settings, or DATA_BACKEND in Vercel) once applied.", env: ["DATA_BACKEND", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] },
  { name: "Sign-in", where: "Supabase Auth", detail: "Text-message codes for crews, email magic links for office staff. Kiosks use device tokens + PIN.", env: ["SUPABASE_AUTH_SMS_PROVIDER (set in Supabase dashboard)"] },
  { name: "File storage", where: "Supabase Storage", detail: "Buckets: branding (logos), exports (payroll files). Private, served through signed URLs.", env: [] },
  { name: "Live updates", where: "Supabase Realtime", detail: "Punches and messages publish changes so dashboards update instantly. Today the pages refresh every 30 s instead.", env: [] },
  { name: "Background jobs", where: "Vercel Cron → /api/cron/*  (or Supabase Edge Functions + pg_cron)", detail: "Clock-out reminders, open-shift checks, notification dispatch, nightly payroll sync.", env: ["CRON_SECRET"] },
  { name: "Hosting", where: "Vercel", detail: "Next.js app. Each client can get its own subdomain (client.timeclock.app) or custom domain.", env: ["NEXT_PUBLIC_APP_URL"] },
];

function EnvList({ vars }: { vars: string[] }) {
  if (!vars.length) return <p className="text-xs text-stone-500">No credentials needed.</p>;
  return <div className="flex flex-wrap gap-1">{vars.map((v) => <code key={v} className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">{v}</code>)}</div>;
}

export default async function Integrations() {
  const { company } = await requireCap("integrations.manage");
  const link = await getQuotesLink(company.id);
  const base = `${await appUrl()}/api/apps/coop-quotes/${company.id}`;
  const key = link.on ? await linkKey(company.id, link.version) : null;
  const source = await settingsSource();
  return (
    <div>
      <PageHeader title="Integrations" subtitle="Where each outside service plugs in. The Co-oppetition Quotes link works today; the others are scaffolded, not live. See docs/ARCHITECTURE.md for the hookup steps." />

      <Section title="Co-oppetition apps">
        <div className="card mb-3 max-w-3xl space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">Settings from the Co-oppetition Adminspace</span>
            {!source.linked ? <Badge>Not linked</Badge> : source.error ? <Badge tone="amber">Can&apos;t reach it</Badge> : <Badge tone="green">Linked</Badge>}
          </div>
          <p className="text-sm text-stone-600">
            {!source.linked
              ? <>Settings come only from Vercel. To manage them in the Adminspace (Admin → Apps → TimeClock settings), put TimeClock&apos;s key in Vercel as <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">COOP_CRM_EVENTS_KEY</code>.</>
              : source.error
                ? <>The last try failed ({source.error}). TimeClock keeps the settings it last read{source.readAt ? ` at ${new Date(source.readAt).toLocaleTimeString("en-CA")}` : ""} and tries again shortly.</>
                : <>Sign-in, Data and the Quotes link secret come from Admin → Apps in the Adminspace (a value set in Vercel wins). Changes reach TimeClock within a minute.</>}
          </p>
        </div>
        <div className="card mb-3 max-w-3xl space-y-3">
          <div className="flex items-center justify-between gap-2"><span className="font-bold">Contacts in the Co-oppetition CRM</span>{adminspaceReady() ? <Badge tone="green">Connected</Badge> : <Badge tone="amber">Not connected</Badge>}</div>
          <p className="text-sm text-stone-600">
            Owners, office staff and foremen are kept as contacts in your Co-oppetition client portal, tagged by role and job site, with people added, role changes and payroll exports on their timeline.
            Field crews, hours, pay rates, PINs and locations never leave TimeClock.
          </p>
          <p className="text-xs text-stone-500">Connect once to file this company with Co-oppetition. After it&apos;s linked to your client portal with Contacts &amp; pipeline on, Sync people sends everyone; changes after that go on their own.</p>
          <EnvList vars={[...ADMINSPACE_ENV]} />
          <div className="flex flex-wrap gap-2">
            <ActionForm action={connectAdminspace}><button className="btn-primary">Connect company</button></ActionForm>
            <ActionForm action={syncAdminspacePeople}><button className="btn-ghost">Sync people</button></ActionForm>
          </div>
        </div>
        <div className="card max-w-3xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">Co-oppetition Quotes</span>
            {!link.configured ? <Badge tone="amber">Not set up</Badge> : link.on ? <Badge tone="green">On</Badge> : <Badge>Off</Badge>}
          </div>
          <p className="text-sm text-stone-600">When a client accepts a quote, the job appears here with its quoted hours as a budget, waiting for you to pin the site. Quotes then shows quoted vs actual hours from approved timesheets.</p>
          {!link.configured ? (
            <p className="text-sm text-stone-600">Save and start TimeClock&apos;s settings in the Adminspace (Admin → Apps), which makes the Quotes link secret, before this can be turned on. Or set <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">COOP_QUOTES_LINK_SECRET</code> in Vercel.</p>
          ) : link.on && key ? (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
                <li>In Quotes, open Settings → Integrations, choose <b>Add connector</b>, and pick <b>Co-oppetition TimeClock</b>.</li>
                <li>Paste the address and key below, tick <b>Quote accepted</b>, and save.</li>
              </ol>
              <div><label className="label" htmlFor="ql-url">Address</label><input id="ql-url" className="input font-mono text-xs" readOnly value={base} /></div>
              <div><label className="label" htmlFor="ql-key">Key</label><input id="ql-key" className="input font-mono text-xs" readOnly value={key} /></div>
              <p className="text-xs text-stone-500">Treat the key like a password. If it leaks, replace it: the old one stops at once.</p>
              <div className="flex flex-wrap gap-2">
                <ActionForm action={quotesLinkAction}><input type="hidden" name="do" value="replace" /><button className="btn-ghost">Replace key</button></ActionForm>
                <ActionForm action={quotesLinkAction}><input type="hidden" name="do" value="off" /><button className="btn-ghost">Turn off</button></ActionForm>
              </div>
            </>
          ) : (
            <ActionForm action={quotesLinkAction}><input type="hidden" name="do" value="on" /><button className="btn-primary">Turn on the Quotes link</button></ActionForm>
          )}
        </div>
      </Section>

      <Section title="Payroll">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PAYROLL_PROVIDERS.map((p) => (
            <div key={p.key} className="card space-y-2">
              <div className="flex items-center justify-between gap-2"><span className="font-bold">{p.name}</span>{p.ready ? <Badge tone="green">Working</Badge> : <Badge tone="amber">Not connected</Badge>}</div>
              <p className="text-sm text-stone-600">{p.description}</p>
              <div className="text-xs text-stone-500">Region {p.region} · auth {p.auth} · {p.capabilities.join(", ").replace(/_/g, " ")}</div>
              <EnvList vars={p.envVars} />
              {p.docsUrl && <a href={p.docsUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand">API docs →</a>}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Messaging">
        <div className="grid gap-3 md:grid-cols-2">
          {MESSAGING_CHANNELS.map((c) => (
            <div key={c.key} className="card space-y-2">
              <div className="flex items-center justify-between gap-2"><span className="font-bold">{c.name}</span>{c.ready ? <Badge tone="green">Working</Badge> : <Badge tone="amber">Not connected</Badge>}</div>
              <div className="text-xs text-stone-500">{c.provider}</div>
              <p className="text-sm text-stone-600">{c.description}</p>
              <EnvList vars={c.envVars} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Platform">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM.map((p) => (
            <div key={p.name} className="card space-y-2">
              <div className="flex items-center justify-between gap-2"><span className="font-bold">{p.name}</span><Badge tone="amber">Planned</Badge></div>
              <div className="text-xs font-semibold text-stone-600">{p.where}</div>
              <p className="text-sm text-stone-600">{p.detail}</p>
              <EnvList vars={p.env} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Inbound webhooks">
        <div className="card text-sm text-stone-600">
          Third-party events arrive at <code>/api/webhooks/&lt;provider&gt;</code> (twilio, quickbooks, adp, ceridian, wagepoint, email, push). Every route returns 501 until its handler and signature check are added in <code>src/app/api/webhooks/[provider]/route.ts</code>.
        </div>
      </Section>
    </div>
  );
}
