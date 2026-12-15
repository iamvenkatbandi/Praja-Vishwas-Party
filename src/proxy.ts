import { NextResponse, type NextRequest } from "next/server";

const locales = ["te", "en"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const cookie = request.cookies.get("lang")?.value;
  const lang = cookie && locales.includes(cookie) ? cookie : "te";
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Only paths without a locale prefix, and never admin, api, Next internals or files.
  matcher: ["/((?!te(?:/|$)|en(?:/|$)|admin|api|_next|brand|icon|apple-icon|favicon|robots|sitemap|.*\\..*).*)"],
};
