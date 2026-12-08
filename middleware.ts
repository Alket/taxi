import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

import {
  BOOKING_CONFIRMATION_COOKIE,
  BOOKING_CONFIRMATION_TOKEN_TTL_SEC,
  verifyBookingConfirmationToken,
} from "@/lib/booking-confirmation-token"
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/session"
import {
  DRIVER_SESSION_COOKIE,
  isValidDriverSessionToken,
} from "@/lib/driver-session"
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isPrefixedLocale,
  type Locale,
} from "@/lib/i18n/locales"

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1)
  }
  return pathname
}

function withLocaleHeaders(
  response: NextResponse,
  locale: Locale,
): NextResponse {
  response.headers.set(LOCALE_HEADER, locale)
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  })
  return response
}

function requestWithLocaleHeader(
  request: NextRequest,
  locale: Locale,
): Headers {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set(LOCALE_HEADER, locale)
  return requestHeaders
}

function isReservedInternalSegment(segment: string | undefined): boolean {
  return (
    segment === "api" ||
    segment === "admin" ||
    segment === "driver" ||
    segment === "_next" ||
    segment === "uploads"
  )
}

function isHttpsRequest(request: NextRequest): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
  return proto === "https" || request.nextUrl.protocol === "https:"
}

const CONFIRMATION_PATH_RE =
  /^(?:\/(?:it|de|pl|tr|uk|ru|en))?\/book\/confirmation\/([^/]+)\/?$/i

/**
 * Exchange ?token=<JWT> on booking confirmation URLs into an HttpOnly cookie
 * before rendering HTML so the 30-day bearer token never enters GA4/GTM URLs.
 */
async function exchangeConfirmationTokenToCookie(
  request: NextRequest,
): Promise<NextResponse | null> {
  const match = request.nextUrl.pathname.match(CONFIRMATION_PATH_RE)
  if (!match) return null

  const rawToken = request.nextUrl.searchParams.get("token")?.trim()
  if (!rawToken) return null

  let refFromPath: string
  try {
    refFromPath = decodeURIComponent(match[1]).trim().toUpperCase()
  } catch {
    return null
  }

  const verified = await verifyBookingConfirmationToken(rawToken)
  if (!verified || verified.referenceCode !== refFromPath) {
    return null
  }

  const cleanUrl = request.nextUrl.clone()
  cleanUrl.searchParams.delete("token")
  const response = NextResponse.redirect(cleanUrl, 302)
  response.cookies.set(BOOKING_CONFIRMATION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: BOOKING_CONFIRMATION_TOKEN_TTL_SEC,
  })
  return response
}

function applyPublicLocale(request: NextRequest): NextResponse | null {
  const pathname = request.nextUrl.pathname

  // Skip APIs, admin, driver, Next internals, and static files.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/driver") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/uploads") ||
    pathname.includes(".")
  ) {
    return null
  }

  const segments = pathname.split("/").filter(Boolean)
  const first = segments[0]

  // /en or /en/... → redirect to unprefixed English URL.
  if (first === "en") {
    const rest = segments.slice(1).join("/")
    const url = request.nextUrl.clone()
    url.pathname = rest ? `/${rest}` : "/"
    // /en is the same English page as the unprefixed URL. Permanent, not
    // temporary, so search engines drop the /en copy.
    const redirect = NextResponse.redirect(url, 308)
    return withLocaleHeaders(redirect, DEFAULT_LOCALE)
  }

  // /it/... → rewrite to unprefixed path with locale header/cookie.
  if (first && isPrefixedLocale(first)) {
    // Never rewrite locale-prefixed URLs onto internal/staff routes
    // (would otherwise bypass the admin/driver auth checks below).
    if (isReservedInternalSegment(segments[1])) {
      return new NextResponse(null, { status: 404 })
    }
    const locale = first
    const rest = segments.slice(1).join("/")
    const url = request.nextUrl.clone()
    url.pathname = rest ? `/${rest}` : "/"
    const rewrite = NextResponse.rewrite(url, {
      request: { headers: requestWithLocaleHeader(request, locale) },
    })
    return withLocaleHeaders(rewrite, locale)
  }

  // Default English (unprefixed).
  const response = NextResponse.next({
    request: { headers: requestWithLocaleHeader(request, DEFAULT_LOCALE) },
  })
  return withLocaleHeaders(response, DEFAULT_LOCALE)
}

const CANONICAL_HOST = "landedalbania.com"

function hostnameFrom(header: string | null): string {
  return (header || "").split(",")[0].trim().toLowerCase().split(":")[0]
}

/** Dev, Docker-local, and tunnel hosts must never be sent to the public site. */
function isLocalOrPreviewHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname.endsWith(".ngrok-free.dev") ||
    hostname.endsWith(".ngrok.io") ||
    hostname.endsWith(".loca.lt") ||
    hostname.endsWith(".trycloudflare.com")
  )
}

function redirectWwwToApex(request: NextRequest): NextResponse | null {
  const directHost = hostnameFrom(request.headers.get("host"))
  if (isLocalOrPreviewHost(directHost)) return null

  const hostname = hostnameFrom(request.headers.get("x-forwarded-host")) || directHost
  if (hostname !== `www.${CANONICAL_HOST}`) return null

  const path = request.nextUrl.pathname
  // Crawlers and the browser should not bounce API or build assets.
  if (path.startsWith("/api") || path.startsWith("/_next")) return null

  const destination = new URL(
    `${path}${request.nextUrl.search}`,
    `https://${CANONICAL_HOST}`,
  )
  return NextResponse.redirect(destination, 301)
}

export async function middleware(request: NextRequest) {
  // www is the same site as the apex host. 301 (not 308) so Semrush and
  // other crawlers treat https://landedalbania.com as the only host.
  const wwwRedirect = redirectWwwToApex(request)
  if (wwwRedirect) return wwwRedirect

  const rawPath = request.nextUrl.pathname
  const path = normalizePath(rawPath)

  // Broken URL indexed by Google (`/$`) → home.
  if (path === "/$" || rawPath === "/$" || rawPath === "/%24") {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    return NextResponse.redirect(url, 308)
  }

  const confirmTokenRedirect = await exchangeConfirmationTokenToCookie(request)
  if (confirmTokenRedirect) return confirmTokenRedirect

  // ── Public locale handling (marketing + booking chrome) ────────
  const localeResponse = applyPublicLocale(request)
  // Continue into auth only for admin/driver; for public return locale response.
  if (
    !path.startsWith("/admin") &&
    !path.startsWith("/api/admin") &&
    !path.startsWith("/driver") &&
    !path.startsWith("/api/driver")
  ) {
    return localeResponse ?? NextResponse.next()
  }

  // ── Driver portal ──────────────────────────────────────────────
  if (path.startsWith("/driver") || path.startsWith("/api/driver")) {
    const isLoginPage = path === "/driver/login"
    const isLoginApi = path === "/api/driver/login"

    if (isLoginApi) {
      return NextResponse.next()
    }

    const token = request.cookies.get(DRIVER_SESSION_COOKIE)?.value
    const authenticated = token
      ? await isValidDriverSessionToken(token)
      : false

    if (isLoginPage) {
      // Let the login page check DB-backed session (active + PIN version)
      // to avoid a redirect loop for deactivated or PIN-rotated drivers.
      return NextResponse.next()
    }

    if (!authenticated) {
      if (path.startsWith("/api/driver")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      return NextResponse.redirect(new URL("/driver/login", request.url))
    }

    return NextResponse.next()
  }

  // ── Admin portal ───────────────────────────────────────────────
  const isLoginPage = path === "/admin/login"
  const isLoginApi = path === "/api/admin/login"

  const token = request.cookies.get(SESSION_COOKIE)?.value
  const authenticated = token ? await isValidSessionToken(token) : false

  if (isLoginApi) {
    return NextResponse.next()
  }

  if (isLoginPage) {
    if (authenticated) {
      return NextResponse.redirect(new URL("/admin", request.url))
    }
    return NextResponse.next()
  }

  if (!authenticated) {
    if (path.startsWith("/api/admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    return NextResponse.redirect(new URL("/admin/login", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Always run auth middleware on admin/driver APIs even if a dynamic
     * segment contains a dot (e.g. filename or email).
     */
    "/api/admin/:path*",
    "/api/driver/:path*",
    /*
     * Match all other pathnames except static files handled above via extension check.
     * Keep broad so locale rewrites apply to marketing routes.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
}
