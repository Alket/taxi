"use client"

import { usePathname } from "next/navigation"
import { useEffect, useSyncExternalStore } from "react"

import {
  COOKIE_CONSENT_EVENT,
  getCookieConsentSnapshot,
  type CookieConsentState,
} from "@/lib/cookie-consent"
import { stripLocalePrefix } from "@/lib/i18n/locales"

const CLARITY_ID_RE = /^[a-z0-9]{6,32}$/i

declare global {
  interface Window {
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] }
  }
}

function normalizeId(raw: string | null | undefined): string | null {
  const id = raw?.trim().toLowerCase() ?? ""
  if (!id || !CLARITY_ID_RE.test(id)) return null
  return id
}

function subscribeConsent(onStoreChange: () => void) {
  window.addEventListener(COOKIE_CONSENT_EVENT, onStoreChange)
  window.addEventListener("storage", onStoreChange)
  return () => {
    window.removeEventListener(COOKIE_CONSENT_EVENT, onStoreChange)
    window.removeEventListener("storage", onStoreChange)
  }
}

function isClarityBlockedPath(pathname: string) {
  const path = stripLocalePrefix(pathname.split("?")[0] || "/")
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/driver" ||
    path.startsWith("/driver/") ||
    path === "/my-booking" ||
    path.startsWith("/my-booking/") ||
    path === "/bookings" ||
    path.startsWith("/bookings/") ||
    path === "/book/confirmation" ||
    path.startsWith("/book/confirmation/") ||
    path === "/book/continue" ||
    path.startsWith("/book/continue/") ||
    path === "/book/payment" ||
    path.startsWith("/book/payment/") ||
    path === "/book/lookup" ||
    path.startsWith("/book/lookup/")
  )
}

/** Map our cookie categories → Microsoft Clarity Consent API v2. */
export function applyClarityConsentUpdate(state: CookieConsentState | null) {
  if (typeof window === "undefined") return
  if (typeof window.clarity !== "function") return
  const analytics = Boolean(state?.categories.analytics)
  const marketing = Boolean(state?.categories.marketing)
  window.clarity("consentv2", {
    ad_Storage: marketing ? "granted" : "denied",
    analytics_Storage: analytics ? "granted" : "denied",
  })
}

/**
 * Syncs visitor cookie consent choices with Microsoft Clarity Consent API v2.
 * The Clarity loader script itself is rendered in `<head>` by `MicrosoftClarityHead`.
 */
export function MicrosoftClarity({
  projectId,
}: {
  projectId: string | null | undefined
}) {
  const id = normalizeId(projectId)
  const pathname = usePathname() || "/"
  const consent = useSyncExternalStore(
    subscribeConsent,
    getCookieConsentSnapshot,
    () => null,
  )
  const blocked = isClarityBlockedPath(pathname)

  useEffect(() => {
    if (!id || blocked) return
    if (!consent?.decided) return
    applyClarityConsentUpdate(consent)
  }, [consent, id, blocked])

  return null
}
