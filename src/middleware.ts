import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, gateConfig, gateToken, safeEqual } from "./lib/auth/access-gate";

// Paths that work without the gate: the sign-in screen itself, the public
// sales page, static assets, and machine endpoints that carry their own auth
// (cron secret, webhook signatures, app link keys under /api/apps/).
const OPEN = [/^\/access(\/|$)/, /^\/sales(\/|$)/, /^\/api\/cron\//, /^\/api\/webhooks\//, /^\/api\/apps\//, /^\/manifest\.webmanifest$/, /^\/icon(-[\w-]+)?\.(svg|png)$/, /^\/apple-touch-icon\.png$/, /^\/sw\.js$/];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (OPEN.some((r) => r.test(pathname))) return NextResponse.next();

  const cfg = await gateConfig();
  if (!cfg) {
    // Local dev runs open. A deployed site never runs open by accident.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("Access is not configured. Set the sign-in email and password in the Co-oppetition Adminspace (Admin → Apps → TimeClock settings) and put TimeClock's key in Vercel as COOP_CRM_EVENTS_KEY. If they are set, the Adminspace couldn't be reached; try again in a minute.", { status: 503 });
  }

  const cookie = req.cookies.get(GATE_COOKIE)?.value ?? "";
  if (cookie && safeEqual(cookie, await gateToken(cfg))) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
  const url = req.nextUrl.clone();
  // Signed-out visitors to the home page see the sales page, not a sign-in form.
  if (pathname === "/") {
    url.pathname = "/sales";
    url.search = "";
    return NextResponse.redirect(url);
  }
  url.pathname = "/access";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
