import { clerkMiddleware } from "@clerk/nextjs/server";
import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { hasStaffAccess } from "@/lib/auth/staff-access.server";
import { isMaintenanceMode } from "@/lib/maintenance";

const MAINTENANCE_RETRY_SECONDS = 3600;

const LOCALE_PATH = new RegExp(`^/(${routing.locales.join("|")})(?=[/.]|$)`);

const intlMiddleware = createMiddleware(routing);

function isIntlExempt(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  return (
    pathname.startsWith("/api") ||
    pathname.startsWith("/mcp") ||
    pathname.startsWith("/developers") ||
    pathname.startsWith("/__clerk") ||
    // Static files from `public/` (e.g. /wasm/main.wasm, /assets/.../*.ogg)
    pathname.includes(".")
  );
}

// Pages can have a dot in their params, so not every path with one is a file.
function isPage(req: NextRequest) {
  return !isIntlExempt(req) || LOCALE_PATH.test(req.nextUrl.pathname);
}

function maintenanceResponse(req: NextRequest) {
  const locale =
    LOCALE_PATH.exec(req.nextUrl.pathname)?.[1] ?? routing.defaultLocale;

  return NextResponse.rewrite(new URL(`/maintenance/${locale}`, req.url), {
    status: 503,
    headers: {
      "Retry-After": MAINTENANCE_RETRY_SECONDS.toString(),
    },
  });
}

export default clerkMiddleware(async (auth, req) => {
  const response = isIntlExempt(req) ? undefined : intlMiddleware(req);

  if (!isMaintenanceMode() || !isPage(req)) {
    return response;
  }

  if (response?.headers.has("location")) {
    return response;
  }

  const { userId } = await auth();

  if (userId && (await hasStaffAccess(userId))) {
    return response;
  }

  return maintenanceResponse(req);
});

export const config = {
  matcher: [
    // Match pages, but skip:
    // - /api, /mcp, /developers (yaakdoc API docs), /_next, /_vercel
    // - any path with a dot (static files in public/, favicon, etc.)
    "/((?!api|mcp|developers|_next|_vercel|.*\\..*).*)",
    // Pages with a dot in the path, and page data, which Next serves at
    // /page.rsc (the proxy sees it as /page)
    "/(en|ja)(.*)",
    "/(.*).rsc",
    // Always run Clerk for API routes and the MCP server
    "/(api|trpc|mcp)(.*)",
    "/__clerk/(.*)",
  ],
};
