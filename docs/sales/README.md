# Sales material

- `timeclock-brief.pdf`: 7-page product brief (Letter). The source is `timeclock-brief.html`, and the screenshots are in `img/`.
- The sales deck with speaker notes is a claude.ai Slides artifact (13 slides). It exports to PPTX or PDF from its Share menu.

No pricing appears anywhere. Every claim matches what v1 does today: CSV payroll export is built, while QuickBooks Online, Wagepoint, Dayforce and ADP are ready to connect.

To rebuild the PDF after editing the HTML, print it with Chromium (Letter, backgrounds on), for example with Playwright `page.pdf({ format: "Letter", printBackground: true })`.
