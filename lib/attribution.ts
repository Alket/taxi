export const PUBLIC_ACQUISITION_CHANNELS = [
  "chatgpt",
  "ai_other",
  "google_ads",
  "google_organic",
  "search_other",
  "social",
  "referral",
  "direct",
] as const

export const ACQUISITION_CHANNELS = [
  ...PUBLIC_ACQUISITION_CHANNELS,
  "admin",
] as const

export type AcquisitionChannel = (typeof ACQUISITION_CHANNELS)[number]
export type PublicAcquisitionChannel =
  (typeof PUBLIC_ACQUISITION_CHANNELS)[number]

export const CHANNEL_LABELS: Record<AcquisitionChannel, string> = {
  chatgpt: "ChatGPT",
  ai_other: "Other AI",
  google_ads: "Google Ads",
  google_organic: "Google Organic",
  search_other: "Other Search",
  social: "Social",
  referral: "Referral",
  direct: "Direct",
  admin: "Admin / Manual",
}

export function channelLabel(channel: string | null | undefined): string {
  if (!channel) return "Direct / Untracked"
  if (channel in CHANNEL_LABELS) {
    return CHANNEL_LABELS[channel as AcquisitionChannel]
  }
  return channel
}

export const CONVERSION_EVENT_TYPES = [
  "whatsapp_click",
  "quote_started",
  "booking_completed",
] as const

export type ConversionEventType = (typeof CONVERSION_EVENT_TYPES)[number]

export const EVENT_TYPE_LABELS: Record<ConversionEventType, string> = {
  whatsapp_click: "WhatsApp clicks",
  quote_started: "Quotes started",
  booking_completed: "Bookings created",
}

export interface AttributionInput {
  acquisitionChannel?: string | null
  referrerHost?: string | null
  utmSource?: string | null
  utmMedium?: string | null
  utmCampaign?: string | null
  landingPath?: string | null
}

export interface NormalizedAttribution {
  acquisitionChannel: AcquisitionChannel
  referrerHost: string | null
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  landingPath: string | null
}

function cleanText(raw: string | null | undefined, maxLen: number): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.slice(0, maxLen)
}

export function normalizeReferrerHost(raw: string | null | undefined): string | null {
  const cleaned = cleanText(raw, 200)
  if (!cleaned) return null
  try {
    const candidate = cleaned.includes("://") ? cleaned : `https://${cleaned}`
    const host = new URL(candidate).hostname.toLowerCase().replace(/^www\./, "")
    return host ? host.slice(0, 120) : null
  } catch {
    return cleaned.toLowerCase().replace(/^www\./, "").slice(0, 120)
  }
}

export function normalizeLandingPath(raw: string | null | undefined): string | null {
  const cleaned = cleanText(raw, 300)
  if (!cleaned) return null
  const withoutQuery = cleaned.split("?")[0]?.split("#")[0] ?? ""
  if (!withoutQuery) return null
  const withSlash = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`
  // Redact dynamic booking reference codes / IDs so aggregate tables never store booking identifiers.
  const redacted = withSlash
    .replace(
      /^(\/[a-z]{2})?\/book\/(confirmation|continue)\/[^/]+/i,
      "$1/book/$2/[ref]",
    )
    .replace(/^(\/[a-z]{2})?\/bookings\/[^/]+/i, "$1/bookings/[id]")
  return redacted.slice(0, 200)
}

const PAID_MEDIUMS = new Set([
  "cpc",
  "ppc",
  "paid",
  "paid_search",
  "paidsearch",
  "cpm",
  "display",
  "ad",
  "ads",
])

const SOCIAL_HOSTS = [
  "instagram.com",
  "l.instagram.com",
  "facebook.com",
  "m.facebook.com",
  "l.facebook.com",
  "lm.facebook.com",
  "fb.com",
  "t.co",
  "x.com",
  "twitter.com",
  "tiktok.com",
  "linkedin.com",
  "youtube.com",
  "youtu.be",
  "reddit.com",
  "pinterest.com",
  "tripadvisor.com",
]

const AI_OTHER_HOSTS = [
  "perplexity.ai",
  "claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "you.com",
  "poe.com",
  "deepseek.com",
  "grok.com",
]

const OTHER_SEARCH_HOSTS = [
  "bing.com",
  "duckduckgo.com",
  "yahoo.com",
  "search.yahoo.com",
  "yandex.com",
  "yandex.ru",
  "ecosia.org",
  "brave.com",
  "search.brave.com",
]

function hostMatches(host: string, list: readonly string[]): boolean {
  return list.some((entry) => host === entry || host.endsWith(`.${entry}`))
}

export function classifyAcquisitionChannel(input: {
  referrerHost?: string | null
  utmSource?: string | null
  utmMedium?: string | null
}): AcquisitionChannel {
  const host = (input.referrerHost ?? "").toLowerCase()
  const source = (input.utmSource ?? "").toLowerCase()
  const medium = (input.utmMedium ?? "").toLowerCase()

  if (
    host === "chatgpt.com" ||
    host.endsWith(".chatgpt.com") ||
    host === "chat.openai.com" ||
    source === "chatgpt" ||
    source === "chatgpt.com" ||
    source === "openai"
  ) {
    return "chatgpt"
  }

  if (
    (host && hostMatches(host, AI_OTHER_HOSTS)) ||
    source === "perplexity" ||
    source === "claude" ||
    source === "gemini" ||
    source === "copilot"
  ) {
    return "ai_other"
  }

  const isPaid = PAID_MEDIUMS.has(medium)
  if (
    isPaid &&
    (source === "google" || source === "google_ads" || source === "adwords" || host.includes("google."))
  ) {
    return "google_ads"
  }

  if (
    source === "google_ads" ||
    source === "adwords" ||
    host === "googleadservices.com"
  ) {
    return "google_ads"
  }

  if (
    source === "google" ||
    host === "google.com" ||
    /^google\.[a-z.]{2,}$/.test(host) ||
    host.endsWith(".google.com")
  ) {
    return "google_organic"
  }

  if (
    (host && hostMatches(host, OTHER_SEARCH_HOSTS)) ||
    source === "bing" ||
    source === "duckduckgo" ||
    source === "yahoo" ||
    source === "yandex"
  ) {
    return "search_other"
  }

  if (
    (host && hostMatches(host, SOCIAL_HOSTS)) ||
    medium === "social" ||
    source === "instagram" ||
    source === "facebook" ||
    source === "tiktok" ||
    source === "youtube" ||
    source === "tripadvisor"
  ) {
    return "social"
  }

  if (host || source) {
    return "referral"
  }

  return "direct"
}

export function normalizeAttribution(
  input: AttributionInput | null | undefined,
  options?: { isAdmin?: boolean },
): NormalizedAttribution {
  if (options?.isAdmin) {
    return {
      acquisitionChannel: "admin",
      referrerHost: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      landingPath: null,
    }
  }

  const referrerHost = normalizeReferrerHost(input?.referrerHost)
  const utmSource = cleanText(input?.utmSource, 100)?.toLowerCase() ?? null
  const utmMedium = cleanText(input?.utmMedium, 100)?.toLowerCase() ?? null
  const utmCampaign = cleanText(input?.utmCampaign, 150) ?? null
  const landingPath = normalizeLandingPath(input?.landingPath)
  const acquisitionChannel = classifyAcquisitionChannel({
    referrerHost,
    utmSource,
    utmMedium,
  })

  return {
    acquisitionChannel,
    referrerHost,
    utmSource,
    utmMedium,
    utmCampaign,
    landingPath,
  }
}
