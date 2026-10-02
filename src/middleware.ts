import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Simple middleware that checks for session token cookie
// Full auth validation happens in the page/API route handlers
export function middleware(request: NextRequest) {
  const sessionToken =
    request.cookies.get("authjs.session-token")?.value ||
    request.cookies.get("__Secure-authjs.session-token")?.value;

  if (!sessionToken) {
    const publicRequestUrl = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      process.env.AUTH_URL ?? request.url,
    );
    const loginUrl = new URL("/login", publicRequestUrl);
    loginUrl.searchParams.set("callbackUrl", publicRequestUrl.toString());
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/session/:path*"],
};
