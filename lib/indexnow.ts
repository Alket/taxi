import { randomBytes, timingSafeEqual } from "crypto"

import { DESTINATION_SLUG_ALIASES } from "@/lib/destinations"
import {
  LOCALES,
  localePath,
  stripLocalePrefix,
  type Locale,
} from "@/lib/i18n/locales"
import { getAppBaseUrl } from "@/lib/mail"
import { getSettingsRow, isSearchIndexingEnabled } from "@/lib/settings"

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000
export const INDEXNOW_KEY_RE = /^[a-zA-Z0-9-]{8,128}$/
const INDEXNOW_KEY_CACHE_TTL_MS = 60_000

const SENSITIVE_QUERY_PARAMS = [
  "token",
  "email",
  "payment_intent_client_secret",
] as const

let cachedKeyEntry: { value: string | null; expiresAt: number } | null = null

export type IndexNowSubmitResult = {
  ok: boolean
  skipped?: boolean
  status?: number
  submittedCount: number
  host?: string
  keyLocation?: string
  message: string
}

export function normalizeIndexNowKey(
  raw: string | null | undefined,
): string | null {
  const trimmed = raw?.trim() ?? ""
  if (!trimmed || !INDEXNOW_KEY_RE.test(trimmed)) return null
  return trimmed
}

/** Generate a 32-character lowercase hex IndexNow key (meets 8–128 char spec). */
export function generateIndexNowKey(): string {
  return randomBytes(16).toString("hex")
}

/** Clear the in-memory IndexNow key cache (called when Settings change). */
export function invalidateIndexNowKeyCache(): void {
  cachedKeyEntry = null
}

/**
 * Resolve the active IndexNow API key with a short in-memory TTL cache so
 * random `/*.txt` scanner traffic never hammers PostgreSQL.
 * Prefers Admin → Settings → Tracking (`Settings.indexNowKey`), with
 * `process.env.INDEXNOW_API_KEY` as a fallback.
 */
export async function getIndexNowKey(): Promise<string | null> {
  const now = Date.now()
  if (cachedKeyEntry && cachedKeyEntry.expiresAt > now) {
    return cachedKeyEntry.value
  }

  let resolved: string | null = null
  try {
    const row = await getSettingsRow()
    resolved = normalizeIndexNowKey(row.indexNowKey)
  } catch {
    // Fall through to env fallback if DB is temporarily unavailable.
  }
  if (!resolved) {
    resolved = normalizeIndexNowKey(process.env.INDEXNOW_API_KEY)
  }

  cachedKeyEntry = {
    value: resolved,
    expiresAt: now + INDEXNOW_KEY_CACHE_TTL_MS,
  }
  return resolved
}

/** Constant-time verification used by the `/<key>.txt` verification endpoint. */
export async function verifyIndexNowKeyMatch(
  candidate: string,
): Promise<string | null> {
  const normalizedCandidate = normalizeIndexNowKey(candidate)
  if (!normalizedCandidate) return null
  const activeKey = await getIndexNowKey()
  if (!activeKey) return null

  const a = Buffer.from(normalizedCandidate, "utf8")
  const b = Buffer.from(activeKey, "utf8")
  if (a.length !== b.length) return null
  if (!timingSafeEqual(a, b)) return null
  return activeKey
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase()
  if (
    !lower ||
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".ngrok-free.dev") ||
    lower.endsWith(".ngrok.io") ||
    lower.endsWith(".loca.lt") ||
    lower.endsWith(".trycloudflare.com")
  ) {
    return true
  }
  // Reject IPv4 private / link-local ranges (10/8, 127/8, 169.254/16, 172.16/12, 192.168/16).
  if (/^10\./.test(lower) || /^127\./.test(lower) || /^192\.168\./.test(lower)) {
    return true
  }
  if (/^169\.254\./.test(lower)) return true
  const m172 = lower.match(/^172\.(\d+)\./)
  if (m172) {
    const second = Number(m172[1])
    if (second >= 16 && second <= 31) return true
  }
  return false
}

/** IndexNow only accepts public HTTPS domains (never localhost or tunnels). */
export function isPublicIndexableOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin)
    if (parsed.protocol !== "https:") return false
    return !isPrivateOrLocalHostname(parsed.hostname)
  } catch {
    return false
  }
}

/**
 * Matches private/disallowed routes from `app/robots.ts` so they can never be
 * submitted to external search engines even via manual admin input.
 */
export function isDisallowedIndexNowPath(pathname: string): boolean {
  const unprefixed = stripLocalePrefix(pathname).toLowerCase()
  return (
    unprefixed === "/admin" ||
    unprefixed.startsWith("/admin/") ||
    unprefixed === "/api" ||
    unprefixed.startsWith("/api/") ||
    unprefixed === "/driver" ||
    unprefixed.startsWith("/driver/") ||
    unprefixed === "/bookings" ||
    unprefixed.startsWith("/bookings/") ||
    unprefixed === "/book/confirmation" ||
    unprefixed.startsWith("/book/confirmation/") ||
    unprefixed === "/book/continue" ||
    unprefixed.startsWith("/book/continue/") ||
    unprefixed === "/book/payment" ||
    unprefixed.startsWith("/book/payment/") ||
    unprefixed === "/book/lookup" ||
    unprefixed.startsWith("/book/lookup/")
  )
}

/** Rewrite legacy destination alias paths to their canonical slug. */
export function canonicalizePublicPath(rawPath: string): string {
  const trimmed = rawPath.trim()
  if (!trimmed) return "/"
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`
  const queryIndex = withSlash.indexOf("?")
  const rawPathname =
    queryIndex === -1 ? withSlash : withSlash.slice(0, queryIndex)
  const query = queryIndex === -1 ? "" : withSlash.slice(queryIndex)
  const pathname =
    rawPathname.length > 1 && rawPathname.endsWith("/")
      ? rawPathname.slice(0, -1)
      : rawPathname

  const match = pathname.match(/^\/destinations\/([^/]+)$/)
  if (match) {
    try {
      const slug = decodeURIComponent(match[1]).toLowerCase()
      const target = DESTINATION_SLUG_ALIASES[slug]
      if (target && target !== slug) {
        return `/destinations/${target}${query}`
      }
    } catch {
      // Leave malformed URI component unchanged.
    }
  }
  return `${pathname}${query}`
}

/** Expand unprefixed app paths across the given locales into localized paths. */
export function expandPathsForLocales(
  paths: readonly string[],
  locales: readonly Locale[] = LOCALES,
): string[] {
  const out = new Set<string>()
  for (const rawPath of paths) {
    const canonical = canonicalizePublicPath(rawPath)
    for (const locale of locales) {
      out.add(localePath(canonical, locale))
    }
  }
  return [...out]
}

/**
 * Normalize relative paths or absolute URLs into deduplicated absolute URLs
 * belonging strictly to `baseUrl`'s exact origin (scheme + host), excluding
 * disallowed private routes and stripping sensitive query parameters.
 */
export function buildIndexNowUrlList(
  pathsOrUrls: readonly string[],
  baseUrl: string,
): { host: string; origin: string; urls: string[] } {
  const base = new URL(baseUrl)
  const origin = base.origin
  const host = base.host
  const deduped = new Set<string>()

  for (const entry of pathsOrUrls) {
    const trimmed = entry.trim()
    if (!trimmed) continue
    try {
      const resolved = /^https?:\/\//i.test(trimmed)
        ? new URL(trimmed)
        : new URL(canonicalizePublicPath(trimmed), origin)
      if (resolved.origin.toLowerCase() !== origin.toLowerCase()) continue
      if (isDisallowedIndexNowPath(resolved.pathname)) continue
      for (const param of SENSITIVE_QUERY_PARAMS) {
        resolved.searchParams.delete(param)
      }
      resolved.hash = ""
      deduped.add(resolved.toString())
    } catch {
      // Skip invalid URLs.
    }
  }

  return { host, origin, urls: [...deduped] }
}

function describeIndexNowStatus(
  status: number,
  count: number,
  host: string,
  keyLocation: string,
): string {
  switch (status) {
    case 200:
      return `Submitted ${count} URL${count === 1 ? "" : "s"} to IndexNow (200 OK).`
    case 202:
      return `Submitted ${count} URL${count === 1 ? "" : "s"} to IndexNow — key validation pending (202 Accepted).`
    case 400:
      return "IndexNow rejected the request as malformed (400 Bad Request)."
    case 403:
      return `IndexNow key validation failed (403 Forbidden). Verify ${keyLocation} is publicly reachable and returns the exact key.`
    case 422:
      return `IndexNow rejected the payload (422 Unprocessable Entity) — ensure all URLs belong to ${host}.`
    case 429:
      return "IndexNow rate limit exceeded (429 Too Many Requests). Try again later."
    default:
      return `IndexNow returned HTTP ${status}.`
  }
}

/**
 * Submit one or more URLs (or app paths) to IndexNow via the official batch
 * POST JSON API (`https://api.indexnow.org/indexnow`).
 */
export async function submitIndexNowUrls(
  pathsOrUrls: readonly string[],
): Promise<IndexNowSubmitResult> {
  const indexingEnabled = await isSearchIndexingEnabled()
  if (!indexingEnabled) {
    return {
      ok: false,
      skipped: true,
      submittedCount: 0,
      message:
        "Search engine indexing is disabled in Settings → General. Enable it before submitting to IndexNow.",
    }
  }

  const key = await getIndexNowKey()
  if (!key) {
    return {
      ok: false,
      skipped: true,
      submittedCount: 0,
      message:
        "IndexNow key is not configured. Generate and save a key in Settings → Tracking first.",
    }
  }

  const baseUrl = getAppBaseUrl().replace(/\/+$/, "")
  const { host, origin, urls } = buildIndexNowUrlList(pathsOrUrls, baseUrl)
  const keyLocation = `${origin}/${key}.txt`

  if (!isPublicIndexableOrigin(origin)) {
    return {
      ok: false,
      skipped: true,
      submittedCount: 0,
      host,
      keyLocation,
      message: `IndexNow requires a public HTTPS domain (current site URL is ${origin}). Submissions run automatically once deployed to your production domain.`,
    }
  }

  if (urls.length === 0) {
    return {
      ok: false,
      skipped: true,
      submittedCount: 0,
      host,
      keyLocation,
      message: `No valid public URLs matched ${origin}.`,
    }
  }

  let submittedTotal = 0
  let lastStatus = 200

  for (let i = 0; i < urls.length; i += INDEXNOW_MAX_URLS_PER_BATCH) {
    const batch = urls.slice(i, i + INDEXNOW_MAX_URLS_PER_BATCH)
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: batch,
      }),
      signal: AbortSignal.timeout(10_000),
    })

    lastStatus = response.status
    if (response.status !== 200 && response.status !== 202) {
      return {
        ok: false,
        status: response.status,
        submittedCount: submittedTotal,
        host,
        keyLocation,
        message: describeIndexNowStatus(
          response.status,
          batch.length,
          host,
          keyLocation,
        ),
      }
    }

    submittedTotal += batch.length
  }

  return {
    ok: true,
    status: lastStatus,
    submittedCount: submittedTotal,
    host,
    keyLocation,
    message: describeIndexNowStatus(
      lastStatus,
      submittedTotal,
      host,
      keyLocation,
    ),
  }
}

/**
 * Fire-and-forget notification for CMS create/update/delete handlers.
 * Never throws or blocks admin responses.
 */
export function notifyIndexNowPaths(
  paths: readonly string[],
  locales: readonly Locale[] = LOCALES,
): void {
  if (paths.length === 0) return
  const localizedPaths = expandPathsForLocales(paths, locales)
  void submitIndexNowUrls(localizedPaths)
    .then((result) => {
      if (!result.ok && !result.skipped) {
        console.warn("[indexnow] submission failed:", result.message)
      }
    })
    .catch((error) => {
      console.warn(
        "[indexnow] submission error:",
        error instanceof Error ? error.message : error,
      )
    })
}
