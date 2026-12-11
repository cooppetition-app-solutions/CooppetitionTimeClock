# TimeClock brand and social kit

All the files for TimeClock's own social pages. TimeClock is a Co-oppetition Consulting product, so every page credits "by Co-oppetition Consulting" and links to **timeclock.cooppetition.com**.

Note: this is TimeClock's *own* brand. Inside the app, each customer company still shows its own white-label name and colours.

## The logo

The mark is a map pin with a clock face inside: the person is on site, and on the clock. Its hands sit at ten past ten, which also reads as a check mark: hours confirmed.

| File | Use it for |
| --- | --- |
| `logo/timeclock-logo-horizontal-dark.svg` | Main logo on dark backgrounds (site header, decks, video) |
| `logo/timeclock-logo-horizontal-light.svg` | Light backgrounds (documents, email signatures) |
| `logo/timeclock-logo-horizontal-amber.svg` | On safety amber (event banners, merch) |
| `logo/timeclock-logo-tagline-{dark,light,amber}.svg` | The logo with "Who's on site right now?" underneath |
| `logo/timeclock-logo-stacked-{dark,light}.svg` | Square-ish spaces (booth signs, title cards) |
| `logo/timeclock-mark.svg` / `timeclock-mark-ink.svg` | The pin on its own (favicon, app icon, stickers) |
| `logo/timeclock-avatar-{dark,amber}.svg` | Square profile pictures (PNG versions are in `social/`) |

The text in the logo files is converted to outlines, so the logos look the same on any computer with no fonts installed.

**Rules**
- Leave clear space around the logo at least as wide as the clock face.
- Don't put the amber pin on an amber background. On amber, use the ink pin (`-amber` files).
- The smallest size for the horizontal logo is 120 px wide. Below that, use the mark alone.

**Colours**

| Name | Hex | Role |
| --- | --- | --- |
| Ink | `#14171A` | Main background, text on amber |
| Steel | `#8A96A3` | Captions, quiet text |
| Paper | `#F3F0E8` | Light background, headings on ink |
| Safety amber | `#F2A33A` | Brand colour, emphasis, the pin |
| Deep amber | `#8A5A12` | Amber text on light backgrounds (readable contrast) |

**Type:** Barlow Condensed ExtraBold, in capitals, for headlines. Atkinson Hyperlegible for body text. JetBrains Mono Bold, spaced out, for labels and URLs. All three are free Google Fonts.

**Visual signature:** the amber and ink hazard stripe along the bottom edge.

## Banners and profile pictures (`social/`)

Every banner is exported at the platform's exact recommended size, with the important content kept inside the area each platform never crops.

| Platform | Slot | File | Size | Safe-area note |
| --- | --- | --- | --- | --- |
| LinkedIn page | Profile picture | `timeclock-profile-dark.png` | 400×400 | Mark centred for the square or round crop |
| LinkedIn page | Cover | `timeclock-linkedin-company-cover.png` | 1128×191 (exported at 2× for sharpness) | Text starts right of the logo overlap at bottom left |
| LinkedIn (Jeff's profile) | Background | `timeclock-linkedin-profile-banner.png` | 1584×396 | The left third is left empty for the profile photo |
| Facebook page | Profile picture | `timeclock-profile-dark.png` | 400×400 | |
| Facebook page | Cover | `timeclock-facebook-cover.png` | 1640×624 | Content sits in the centre so phones crop the sides safely |
| Instagram | Profile picture | `timeclock-profile-amber.png` | 400×400 | Amber stands out in the feed |
| Instagram | First post | `timeclock-instagram-intro-post.png` | 1080×1080 | |
| Instagram / Facebook | Story | `timeclock-instagram-story.png` | 1080×1920 | Clear of the top and bottom 250 px of controls |
| X | Profile picture | `timeclock-profile-dark.png` | 400×400 | |
| X | Header | `timeclock-x-header.png` | 1500×500 | Left side kept clear for the profile picture |
| YouTube | Channel art | `timeclock-youtube-banner.png` | 2560×1440 | Logo and text inside the 1546×423 centre that shows on every device |
| Any | Link preview | `timeclock-link-share.png` | 1200×630 | Also set as the website's preview image |

## Text for each profile

Character counts were checked against each platform's limit.

**Name everywhere:** TimeClock by Co-oppetition
**Website:** https://timeclock.cooppetition.com
**Location:** Toronto, Ontario, Canada
**Category / industry:** Software · Construction

**Handle ideas** (availability not checked; use the same one everywhere if you can): `@timeclockbycoop`, `@cooptimeclock`, `@timeclock.co.op`

### LinkedIn page
- **Tagline** (98 of 120 characters): The construction time clock: GPS clock-in at the job site, crew approvals and clean payroll hours.
- **Button:** Book a demo, linking to https://cooppetition.com/contact.html
- **About:**

> TimeClock is the time clock built for construction crews, by Co-oppetition Consulting.
>
> Crews clock in and out of their assigned job from any phone or a shared site tablet. A GPS geofence confirms they're really on site, and a site can also require a scan of its posted QR code. No signal? Punches are saved with the real time and place, then sync later.
>
> Foremen see who's on the clock, on break or missing across their jobs. They can punch for a worker and give the first approval on timesheets.
>
> The office gets a live "on site now" board, scheduling, jobs and crew messages. Overtime and breaks are worked out by each Canadian province and territory, plus US rules. Punches are never edited, only corrected or voided with a reason, so the record holds up.
>
> Approved hours export to payroll as a CSV today. QuickBooks Online, Wagepoint, Dayforce and ADP connections are built in and switched on when you're ready. TimeClock can carry your company's own name, logo and colours.
>
> See it on your sites: book a demo at cooppetition.com.

### Facebook page
- **Intro** (86 of 101 characters): The construction time clock. Clock in on site, run the crew, send payroll clean hours.
- **Button:** Book now (or Contact us), linking to https://cooppetition.com/contact.html
- **About:** Use the LinkedIn About text above.

### Instagram
- **Bio** (125 of 150 characters):
  ```
  Construction time clock ⏱️
  Clock in on site · Run the crew · Clean payroll hours
  By Co-oppetition Consulting 🇨🇦
  👇 Book a demo
  ```
- **Link:** https://timeclock.cooppetition.com
- **Highlight covers:** use the plain mark (`timeclock-mark.svg`) on ink. Names: Crews · Foremen · Office · Payroll · Demo

### X
- **Bio** (about 140 of 160 characters): The construction time clock. Crews clock in at the job site, foremen run the crew from the field, payroll gets clean hours. By Co-oppetition Consulting.
- **Pinned post:** the promo video with post 1 below.

### YouTube
- **Description:** "Demos and how-tos for TimeClock, the construction time clock by Co-oppetition Consulting. Watch crews clock in at the job site, foremen run the crew from the field, and the office send payroll clean hours. Book a demo at https://timeclock.cooppetition.com"
- **Videos to upload first** (all in `videos/` in this repo, each with an English captions `.vtt` file):
  1. TimeClock in 70 seconds: `timeclock-promo.mp4`
  2. TimeClock for the office, full demo (3:00): `timeclock-office-demo.mp4`
  3. TimeClock for crews and foremen (2:50): `timeclock-crew-demo.mp4`
  4. Shorts / Reels: `timeclock-teaser.mp4` (0:42)

## Text on the banners

| Banner | Headline | Supporting line |
| --- | --- | --- |
| LinkedIn page cover | Who's on site **right now?** | timeclock.cooppetition.com |
| LinkedIn profile | Who's on site **right now?** | The construction time clock: GPS clock-in, crew approvals, clean payroll hours. |
| Facebook cover | One tap on site. **Clean hours** in payroll. | timeclock.cooppetition.com |
| X header | Who's on site **right now?** | timeclock.cooppetition.com |
| YouTube | Who's on site **right now?** | Demos and how-tos for crews, foremen and the office. |
| Link preview | Who's on site **right now?** | The construction time clock by Co-oppetition Consulting. |
| Instagram post | Who's on site **right now?** | Crews clock in at the job site. Foremen run the crew from the field. Payroll gets clean hours. |

**Other headlines to rotate in later:** "Every hour, counted right." · "Run the crew from the site." · "Built for the real job site." · "Your name. Your colours." · "No signal? No problem."

## Launch posts

Every claim below matches what v1 does today. Don't announce live payroll connections or SMS until they're switched on.

1. **Introduction** (with the promo video)
   Who's on site right now? If the honest answer is "let me call the foreman," meet TimeClock. Crews clock in at the job site, foremen run the crew from the field, and the office sends payroll clean hours. Book a demo: timeclock.cooppetition.com
2. **Crews** (with `slides/slide-04.jpg` from the sales page)
   No app store, no training day. Crews open TimeClock on their phone, tap once, and a GPS geofence confirms they're on site. Today's job is already filled in from the schedule.
3. **No signal** (with `slides/slide-05.jpg`)
   Basements, tunnels, rural sites. Turn on save & sync for that site and punches keep the real time and place, then upload when signal comes back.
4. **Payroll** (with `slides/slide-09.jpg`)
   Payday shouldn't mean rebuilding the week from texts and photos. Foreman approves, office approves, export. Overtime and breaks are worked out for your province.
5. **Trust** (with `slides/slide-08.jpg`)
   In TimeClock, a punch is never edited. Mistakes are fixed with a correction or a void with a reason, and every change is in the audit trail.

**Hashtags** (3–5 per post): #construction #constructionmanagement #timetracking #payroll #contractors #generalcontractor #constructiontech #ontarioconstruction #canadianconstruction
