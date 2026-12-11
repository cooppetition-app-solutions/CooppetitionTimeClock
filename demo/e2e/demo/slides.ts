// Branded title slides, shown full screen over the stage (stage/index.html → #slide). TimeClock's
// look: charcoal and steel with safety amber, Barlow Condensed for headlines, Atkinson
// Hyperlegible for text, JetBrains Mono for labels. Each element fades in at the second given,
// roughly when the narration reaches it. Opening slides drop a time card into the clock (timed
// with the punch sound); closing slides swing a steel beam across.

const at = (sec: number) => `style="animation-delay:${sec}s"`;
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
// The logo lockup is drawn by the stage page (window.LOGO fills each data-logo slot).
const logo = (cls = "") => `<div class="in" ${at(0.3)}><span data-logo="${cls}"></span></div>`;

/** A time card dropping into the clock and getting stamped IN. */
const card = (stamp = "IN 7:00") => `<div class="card">NAME ____<i></i>WEEK ____<i></i>MON ___<i></i>TUE ___<i></i><span class="stamp">${esc(stamp)}</span></div>`;
const beam = () => `<div class="beam"></div>`;

function chips(list: string[], start: number, step = 0.55) {
  return `<div class="chips">${list.map((c, i) => `<span class="chip in" ${at(start + i * step)}>${esc(c)}</span>`).join("")}</div>`;
}

export const CTA = "Book a demo · cooppetition.com";

// ---- Office video
export function officeIntro() {
  return `${card()}
  ${logo()}
  <div class="eyebrow in" ${at(2.2)}>For owners, office &amp; payroll</div>
  <div class="headline in" ${at(4.4)}>Every crew. Every site. <em>One screen.</em></div>
  ${chips(["On site now", "Scheduling", "Jobs & geofences", "Timesheets", "Payroll export", "Messages", "Your brand"], 8.5)}`;
}

export function officeClose() {
  return `${beam()}
  ${logo()}
  <div class="sub in" ${at(1.6)}>Schedule the crew. See who's on site. Approve the hours. Pay with confidence.</div>
  <div class="headline in" ${at(5.6)}>Built for the <em>job site.</em></div>
  <div class="cta in" ${at(9.0)}>${esc(CTA)}</div>`;
}

// ---- Crew video
export function crewIntro() {
  return `${card()}
  ${logo()}
  <div class="eyebrow in" ${at(2.2)}>For crews &amp; foremen in the field</div>
  <div class="headline in" ${at(4.4)}>Clock in <em>where the work is.</em></div>
  ${chips(["GPS geofence", "QR at the gate", "No-signal mode", "Breaks", "Hours", "Crew tools", "Site kiosk"], 8.5)}`;
}

export function crewClose() {
  return `${beam()}
  ${logo()}
  <div class="sub in" ${at(1.6)}>On the clock in seconds, on any phone or the site tablet — even with no signal.</div>
  <div class="headline in" ${at(5.6)}>Punch in. <em>Get to work.</em></div>
  <div class="cta in" ${at(9.0)}>${esc(CTA)}</div>`;
}

// ---- Promo videos
export function promoIntro() {
  return `${card()}
  ${logo()}
  <div class="headline in" ${at(2.0)}>Who's on site <em>right now?</em></div>
  <div class="sub in" ${at(4.6)}>The time clock built for construction crews.</div>`;
}

export function promoClose() {
  return `${beam()}
  ${logo()}
  <div class="headline in" ${at(1.4)}>Punch in. <em>Get to work.</em></div>
  ${chips(["GPS & QR check-in", "Site kiosk", "Overtime rules", "Payroll export", "Your brand"], 3.0, 0.4)}
  <div class="cta in" ${at(5.6)}>${esc(CTA)}</div>`;
}

// ---- Section videos (snippets): one opening and one closing slide per section
export function sectionIntro(app: string, name: string, headline: string, list: string[]) {
  return `${card()}
  ${logo("small")}
  <div class="eyebrow in" ${at(1.0)}>${esc(app)} · ${esc(name)}</div>
  <div class="headline in" ${at(2.2)}>${headline}</div>
  ${chips(list, 3.4, 0.5)}`;
}

export function sectionClose(sub: string, cta = CTA) {
  return `${beam()}
  ${logo("small")}
  <div class="sub in" ${at(1.0)}>${esc(sub)}</div>
  <div class="headline in" ${at(3.0)}>Punch in. <em>Get to work.</em></div>
  <div class="cta in" ${at(4.6)}>${esc(cta)}</div>`;
}
