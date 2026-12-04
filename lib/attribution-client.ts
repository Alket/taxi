"use client"

import {
  classifyAcquisitionChannel,
  normalizeLandingPath,
  normalizeReferrerHost,
  type AttributionInput,
  type ConversionEventType,
  type NormalizedAttribution,
} from "@/lib/attribution"

const STORAGE_KEY = "landed_attribution_v1"

function safeReadSession(): NormalizedAttribution | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<NormalizedAttribution>
    if (!parsed || typeof parsed !== "object") return null
    return {
      acquisitionChannel: parsed.acquisitionChannel ?? "direct",
      referrerHost: parsed.referrerHost ?? null,
      utmSource: parsed.utmSource ?? null,
      utmMedium: parsed.utmMedium ?? null,
      utmCampaign: parsed.utmCampaign ?? null,
      landingPath: parsed.landingPath ?? null,
    }
  } catch {
    return null
  }
}

function safeWriteSession(value: NormalizedAttribution) {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Ignore private-mode / disabled sessionStorage errors.
  }
}

/**
 * Capture non-personal landing attribution once per browser tab.
 * Uses sessionStorage only (tab-scoped, no cookies, no user identifiers).
 */
export function captureLandingAttribution(): NormalizedAttribution | null {
  if (typeof window === "undefined") return null

  const url = new URL(window.location.href)
  const params = url.searchParams
  const hasGclid = params.has("gclid") || params.has("gbraid") || params.has("wbraid")
  const utmSource =
    params.get("utm_source")?.trim().toLowerCase() ||
    (hasGclid ? "google" : null)
  const utmMedium =
    params.get("utm_medium")?.trim().toLowerCase() ||
    (hasGclid ? "cpc" : null)
  const utmCampaign = params.get("utm_campaign")?.trim() || null
  const hasExplicitCampaign = Boolean(utmSource || utmMedium || utmCampaign)

  const existing = safeReadSession()
  if (existing && !hasExplicitCampaign) {
    return existing
  }

  const ownHost = window.location.hostname.toLowerCase().replace(/^www\./, "")
  const rawReferrerHost = normalizeReferrerHost(document.referrer)
  const referrerHost =
    rawReferrerHost && rawReferrerHost !== ownHost ? rawReferrerHost : null
  const landingPath = normalizeLandingPath(url.pathname)

  const snapshot: NormalizedAttribution = {
    acquisitionChannel: classifyAcquisitionChannel({
      referrerHost,
      utmSource,
      utmMedium,
    }),
    referrerHost,
    utmSource,
    utmMedium,
    utmCampaign,
    landingPath,
  }

  safeWriteSession(snapshot)
  return snapshot
}

export function readLandingAttribution(): AttributionInput | null {
  return safeReadSession() ?? captureLandingAttribution()
}

/**
 * Fire-and-forget cookieless first-party conversion event to POST /api/events.
 * Stores no personal data, no IP, and no user identifier.
 */
export function trackConversionEvent(
  eventType: Exclude<ConversionEventType, "booking_completed">,
  options?: {
    path?: string
    location?: string
  },
) {
  if (typeof window === "undefined") return
  const attr = readLandingAttribution()
  const payload = JSON.stringify({
    eventType,
    channel: attr?.acquisitionChannel ?? "direct",
    referrerHost: attr?.referrerHost ?? null,
    path: options?.path ?? window.location.pathname,
    location: options?.location ?? null,
  })

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" })
      if (navigator.sendBeacon("/api/events", blob)) return
    }
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    })
  } catch {
    // Non-critical telemetry — never block user navigation.
  }
}
