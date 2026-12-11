// Voice-over for the promo. A draft — rewrite it in your own voice before publishing
// (`npm run build` again; no re-recording). Lines are short: the promo moves fast.
export const NARRATION: Record<string, string> = {
  "pr-00-intro":
    "Who's on site right now? With TimeClock, you always know. It's the time clock built for construction crews.",
  "pr-01-phone":
    "Crews clock in from the job site in one tap, on any phone. GPS confirms they're really there.",
  "pr-02-kiosk":
    "No phone? The site tablet works as a kiosk, with a PIN for each worker.",
  "pr-03-dashboard":
    "In the office, you see every crew on every site, live.",
  "pr-04-timesheets":
    "Overtime and missed breaks are worked out for you, so approving timesheets takes seconds.",
  "pr-05-payroll":
    "Then export approved hours for payroll, by employee, job and cost code.",
  "pr-06-brand":
    "And it's your app: your name, your colours, your province's overtime rules.",
  "pr-07-close":
    "TimeClock, by Co-oppetition Consulting. Book a demo at cooppetition.com.",
};

export const VOICE_DELAY_MS: Record<string, number> = {
  "pr-00-intro": 2400,
  "pr-07-close": 1200,
};
