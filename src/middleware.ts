import { NextResponse, type NextRequest } from "next/server";

/**
 * Cheap cookie gate so unauthenticated visitors never reach a server component
 * that would do database work. Authorisation itself is enforced in the pages
 * (requireMember / requireAdmin), which is where the role check belongs.
 */
const PROTECTED = ["/dashboard", "/savings", "/loans", "/welfare", "/profile"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get("jm_session")?.value);

  const isProtected = PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (isProtected && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (hasSession && (pathname === "/login" || pathname === "/register")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/savings/:path*", "/loans/:path*", "/welfare/:path*", "/profile/:path*", "/login", "/register"],
};
