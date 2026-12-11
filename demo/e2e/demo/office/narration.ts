// Voice-over for the office video: one line per scene id. A draft written from the app itself and
// docs/ARCHITECTURE.md — rewrite it in your own voice before publishing (`npm run build` and
// `npm run snippets` again; ~2 min, no re-recording). Every claim is something the app does today;
// integrations that are only laid out are described as such. Each line stands alone, because
// section videos reuse scenes.
export const NARRATION: Record<string, string> = {
  "of-00-intro":
    "Meet TimeClock, the time clock built for construction. Your crews clock in from the job site, and the office sees every crew, every site and every hour on one screen, from the schedule all the way to payroll.",
  "of-01-dashboard":
    "On site now is the first thing the office sees. It shows how many people are on the clock, who's on each job, and the hours worked today. Anything that needs a look is flagged right in the list: a punch made off site, a missed clock-out, or someone still on the clock after their shift.",
  "of-02-schedule":
    "The schedule is one grid for the whole week. Add a shift by choosing the worker, the job, the day and the hours, with a note for the crew. TimeClock won't double-book anyone, and the worker is notified as soon as the shift is added.",
  "of-03-jobs":
    "Every job has its own site settings. Set a GPS geofence around the site, and choose whether a punch from outside it is flagged for review or blocked. Require a QR scan at the gate, print the site's QR code, or turn a tablet into the site kiosk.",
  "of-04-people":
    "People keeps your whole team in one list, with four roles: employee, foreman, office and owner. Each person has a pay rate, a payroll ID and a kiosk PIN, and you can see who has agreed to location tracking.",
  "of-05-timesheets":
    "Timesheets are approved in two steps. Foremen approve their crews, and the office gives final approval. Overtime is worked out for you, and a missed break is flagged, so you can check it before you approve.",
  "of-06-payroll":
    "Only approved hours go to payroll. Export them as a spreadsheet that any payroll service can import, with regular, overtime and double time for every employee, day, job and cost code. TimeClock is built to connect to QuickBooks Online, Wagepoint, Dayforce and ADP.",
  "of-07-messages":
    "Messages reach the whole company, one job's crew, or a single person. Every message lands in the app, with text, email and push ready to add, and you can see who has read it.",
  "of-08-brand":
    "TimeClock is white-label. Your crews see your company name, your logo and your colours. Overtime and break rules come ready for every province and territory, plus the United States, and each job can use its own rules.",
  "of-09-integrations":
    "Integrations shows where each outside service plugs in, from payroll to text messages, so connecting your tools is a step, not a project.",
  "of-10-close":
    "TimeClock: schedule the crew, see who's on site, approve the hours, and pay with confidence. Book a demo at cooppetition.com.",
};

/** Extra delay before a scene's voice starts (ms). Default 800 ms (demo.config.ts) leaves room for a sound. */
export const VOICE_DELAY_MS: Record<string, number> = {
  "of-00-intro": 2600, // the time card drops and is stamped first
  "of-10-close": 1400,
};
