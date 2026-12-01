import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "tm_admin_session";

/**
 * Optimistic gate for the admin console: visitors without a session cookie
 * go straight to sign-in. It only checks that a cookie exists; every admin
 * API call still validates the session, role and origin on the server.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
