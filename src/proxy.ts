import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: no session cookie → send to login. Real authorisation happens on the server
// in every page / action / route (requireUser, requireAdmin).
export function proxy(request: NextRequest) {
  if (!request.cookies.has("am_session")) {
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/invoice/:path*"],
};
