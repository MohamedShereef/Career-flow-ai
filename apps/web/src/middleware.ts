import { NextResponse, type NextRequest } from "next/server";

// /api/extension/* authenticates with the extension's link code instead of the session cookie.
const PUBLIC = ["/login", "/signup", "/forgot-password", "/reset-password", "/api/health", "/api/extension"];
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-cf_session" : "cf_session";

/** Optimistic gate only — every page and action re-validates the session against the database. */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/" || PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.get(COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
