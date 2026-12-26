import { notFound } from "next/navigation";
import { editJob, rotateQr } from "@/app/actions/admin";
import { launchKiosk } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { SiteModesForm } from "@/components/site-modes-form";
import { SiteQr } from "@/components/site-qr";
import { PageHeader, Section } from "@/components/ui";
import { requireCap } from "@/lib/auth/session";
import { repo } from "@/lib/data";
import { LABOUR_RULE_PRESETS } from "@/lib/domain/labour-rules";
import { budgetState } from "@/lib/domain/quotes-link";
import { jobHoursToDate, type JobHours } from "@/lib/services/quotes-link-service";

export default async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { company } = await requireCap("jobs.manage");
  const job = await repo().getJob((await params).id);
  if (!job || job.companyId !== company.id) notFound();
  const users = await repo().listUsers(company.id);
  const foremen = users.filter((u) => u.role === "foreman" || u.role === "owner_admin");
  const hours = job.budgetHours != null || Object.keys(job.costCodeBudgets).length ? await jobHoursToDate(company, job) : null;

  return (
    <div>
      <PageHeader title={job.name} subtitle={`${job.code} · ${job.address}`} />
      {job.status === "needs_site" && (
        <div className="card mb-4 border-amber-300 bg-amber-50 text-sm">
          <p className="font-bold">Pin the site for {job.name}</p>
          <p className="text-stone-600">This job came from an accepted quote. Nobody can clock in until its site is on the map: <a className="font-semibold text-brand" href={`https://maps.google.com/?q=${encodeURIComponent(job.address)}`} target="_blank" rel="noreferrer">find {job.address || "the address"} on the map</a>, copy its latitude and longitude below, and save.</p>
        </div>
      )}
      {hours && <BudgetCard hours={hours} />}
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <Section title="Job details">
            <ActionForm action={editJob} className="card grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="jobId" value={job.id} />
              <div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" defaultValue={job.name} /></div>
              <div><label className="label">Job code</label><input name="code" className="input" defaultValue={job.code} /></div>
              <div><label className="label">Status</label>
                <select name="status" className="input" defaultValue={job.status === "needs_site" ? "active" : job.status}><option value="active">Active</option><option value="on_hold">On hold</option><option value="complete">Complete</option></select>
              </div>
              <div className="sm:col-span-2"><label className="label">Site address</label><input name="address" className="input" defaultValue={job.address} /></div>
              <div><label className="label">Latitude</label><input name="lat" className="input" defaultValue={job.lat ?? ""} placeholder="43.6532" /></div>
              <div><label className="label">Longitude</label><input name="lng" className="input" defaultValue={job.lng ?? ""} placeholder="-79.3832" /></div>
              <div><label className="label">Geofence radius (m)</label><input name="geofenceRadiusM" type="number" className="input" defaultValue={job.geofenceRadiusM} /></div>
              <div><label className="label">Phone punch outside geofence</label>
                <select name="geofenceEnforcement" className="input" defaultValue={job.geofenceEnforcement}>
                  <option value="flag">Allow, but flag for review</option>
                  <option value="block">Block the punch</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="requireQr" defaultChecked={job.requireQr} /> Require a QR scan at the site to clock in by phone (kiosk punches always count as on site)</label>
              <div className="sm:col-span-2"><label className="label">Labour rules for this job</label>
                <select name="labourRuleOverride" className="input" defaultValue={job.labourRuleOverride ?? ""}>
                  <option value="">Company default ({LABOUR_RULE_PRESETS[company.labourRuleSet]?.name})</option>
                  {Object.values(LABOUR_RULE_PRESETS).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                </select>
                <p className="mt-1 text-xs text-stone-500">Use when a crew works in another province. Applies to a worker&apos;s pay period when all their hours in it are on jobs with this override.</p>
              </div>
              <div className="sm:col-span-2"><label className="label">Foremen</label>
                <div className="flex flex-wrap gap-3">{foremen.map((f) => <label key={f.id} className="flex items-center gap-1 text-sm"><input type="checkbox" name="foremanIds" value={f.id} defaultChecked={job.foremanIds.includes(f.id)} /> {f.name}</label>)}</div>
              </div>
              <button className="btn-primary sm:col-span-2">{job.status === "needs_site" ? "Pin the site and save" : "Save job"}</button>
            </ActionForm>
          </Section>
          <Section title="Offline & location">
            <div className="card"><SiteModesForm job={job} company={company} /></div>
          </Section>
        </div>

        <div className="space-y-4">
          <div className="card text-center">
            <h3 className="mb-2 font-bold">Site QR code</h3>
            <SiteQr job={job} size={200} />
            <p className="mt-2 text-xs text-stone-500">Print and post it at the gate or trailer.</p>
            <form action={rotateQr} className="mt-2">
              <input type="hidden" name="jobId" value={job.id} />
              <button className="text-xs font-semibold text-red-700">Replace code (old prints stop working)</button>
            </form>
          </div>
          <div className="card text-center">
            <h3 className="mb-2 font-bold">Site kiosk</h3>
            <form action={launchKiosk}>
              <input type="hidden" name="jobId" value={job.id} />
              <button className="btn-accent w-full">Use this device as kiosk</button>
            </form>
            <p className="mt-2 text-xs text-stone-500">Signs you out on this device and shows the PIN pad for this site.</p>
          </div>
          {job.lat != null && <a className="btn-ghost w-full" href={`https://maps.google.com/?q=${job.lat},${job.lng}`} target="_blank" rel="noreferrer">Check location on map</a>}
        </div>
      </div>
    </div>
  );
}

const STATE = {
  ok: { bar: "bg-brand", label: "On budget" },
  near: { bar: "bg-amber-500", label: "Near the quoted hours" },
  over: { bar: "bg-red-600", label: "Over the quoted hours" },
} as const;

const fmt = (h: number) => (Math.round(h * 10) / 10).toLocaleString("en-CA");

/** Quoted hours (from the accepted quote) against approved hours to date. */
function BudgetCard({ hours }: { hours: JobHours }) {
  const state = budgetState(hours.total, hours.budgetHours);
  const pct = hours.budgetHours ? Math.min(100, Math.round((hours.total / hours.budgetHours) * 100)) : 0;
  return (
    <div className="card mb-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold">Quoted vs actual hours</p>
        <p className="text-sm text-stone-600">
          <span className="font-semibold">{fmt(hours.total)} h</span> of {hours.budgetHours != null ? `${fmt(hours.budgetHours)} h quoted` : "no total quoted"}
          {state && <span className="ml-2 font-semibold">{STATE[state].label}</span>}
        </p>
      </div>
      {hours.budgetHours != null && (
        <div className="h-2 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Share of quoted hours used">
          <div className={`h-full ${STATE[state ?? "ok"].bar}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {hours.lines.length > 0 && (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-stone-500"><th className="font-semibold">Work</th><th className="text-right font-semibold">Quoted</th><th className="text-right font-semibold">Actual</th></tr></thead>
          <tbody>
            {hours.lines.map((l) => {
              const used = l.regular + l.overtime + l.double;
              const s = budgetState(used, l.budget);
              return (
                <tr key={l.costCodeId ?? "none"} className="border-t border-stone-100">
                  <td className="py-1">{l.name ?? "No cost code"}{l.costCode && <span className="ml-1 text-xs text-stone-500">{l.costCode}</span>}</td>
                  <td className="py-1 text-right">{l.budget != null ? `${fmt(l.budget)} h` : "–"}</td>
                  <td className={`py-1 text-right ${s === "over" ? "font-semibold text-red-700" : s === "near" ? "font-semibold text-amber-700" : ""}`}>{fmt(used)} h</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="text-xs text-stone-500">Counts hours on approved timesheets. Quoted hours come from the accepted quote in Co-oppetition Quotes.</p>
    </div>
  );
}
