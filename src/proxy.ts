import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic redirects only (cookie presence). Real authentication & authorisation happen
 * server-side in every page, Server Action and Route Handler (see src/lib/auth/session.ts).
 */
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-nwg_session" : "nwg_session";

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has(COOKIE);
  const isAdminPublic = pathname === "/admin/login";
  const isStudentPublic = pathname === "/student/login" || pathname.startsWith("/student/activate");
  if (!hasSession && pathname.startsWith("/admin") && !isAdminPublic) {
    const url = new URL("/admin/login", req.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (!hasSession && pathname.startsWith("/student") && !isStudentPublic) {
    return NextResponse.redirect(new URL("/student/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/student/:path*"] };
