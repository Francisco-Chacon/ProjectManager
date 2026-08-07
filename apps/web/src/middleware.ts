import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

interface JwtPayload {
  sub: string;
  email: string;
  roles?: string[];
  role?: string;
  exp: number;
}

function parseToken(token: string): JwtPayload | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = atob(payload);
    return JSON.parse(decoded) as JwtPayload;
  } catch {
    return null;
  }
}

function isAdmin(payload: JwtPayload): boolean {
  if (!payload) return false;
  const roles = (payload.roles ?? []).map((r) => r.toLowerCase());
  return (
    roles.includes("administrador") ||
    roles.includes("root") ||
    roles.includes("revisor") ||
    payload.role === "admin"
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/favicon.ico") ||
    pathname === "/"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("inverai_token")?.value;

  if (pathname.startsWith("/login") || pathname.startsWith("/auth/change-password") || pathname.startsWith("/forgot-password") || pathname.startsWith("/reset-password")) {
    return NextResponse.next();
  }

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin")) {
    const payload = parseToken(token);
    if (!payload || !isAdmin(payload)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
