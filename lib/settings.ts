import type { Prisma } from "@prisma/client"

import { cache } from "react"

import { prisma } from "@/lib/db"
import {
  DEFAULT_TRUSTPILOT_DISCLAIMER,
  DEFAULT_TRUSTPILOT_PROFILE_URL,
  normalizeTrustpilotUrl,
} from "@/lib/trustpilot-testimonials"
import type {
  AirportEntry,
  ConnectionStatus,
  DisplayCurrency,
  NotificationChannels,
  PaymentMode,
  Settings,
} from "@/lib/types"

const SETTINGS_ID = "default"
const VALID_CURRENCIES: DisplayCurrency[] = ["EUR", "USD", "GBP"]

export function computeStripeMode(): PaymentMode {
  // Prefer DB mode when available; this helper is only used as an env fallback.
  const key = process.env.STRIPE_SECRET_KEY ?? ""
  return key.startsWith("sk_live_") ? "live" : "test"
}

export function computePaypalMode(): PaymentMode {
  if (process.env.PAYPAL_MODE === "live") return "live"
  const clientId = process.env.PAYPAL_CLIENT_ID ?? ""
  return clientId.startsWith("live_") || clientId.includes("live")
    ? "live"
    : "test"
}

export function computeWhatsappConnectionStatus(): ConnectionStatus {
  const token =
    process.env.WHATSAPP_API_TOKEN ??
    process.env.WHATSAPP_ACCESS_TOKEN ??
    process.env.WHATSAPP_TOKEN
  return token ? "connected" : "disconnected"
}

export function parseAirports(value: unknown): AirportEntry[] {
  if (!Array.isArray(value)) return []

  return value
    .map((entry) => {
      const record = entry as Record<string, unknown>
      const name = typeof record.name === "string" ? record.name.trim() : ""
      const iataCode =
        typeof record.iataCode === "string"
          ? record.iataCode.trim().toUpperCase().slice(0, 3)
          : typeof record.iata === "string"
            ? record.iata.trim().toUpperCase().slice(0, 3)
            : ""
      return { name, iataCode }
    })
    .filter((entry) => entry.name || entry.iataCode)
}

export function parseNotificationChannels(value: unknown): NotificationChannels {
  const defaults: NotificationChannels = {
    confirmation: true,
    driverAssigned: true,
    flightDelay: true,
    reminder: true,
    cancellation: true,
    dateChange: true,
    completedReceipt: true,
    reviewRequest: true,
    checkoutAbandoned: true,
  }

  if (!value || typeof value !== "object") return defaults

  const record = value as Record<string, unknown>
  return {
    confirmation:
      typeof record.confirmation === "boolean"
        ? record.confirmation
        : defaults.confirmation,
    driverAssigned:
      typeof record.driverAssigned === "boolean"
        ? record.driverAssigned
        : defaults.driverAssigned,
    flightDelay:
      typeof record.flightDelay === "boolean"
        ? record.flightDelay
        : defaults.flightDelay,
    reminder:
      typeof record.reminder === "boolean" ? record.reminder : defaults.reminder,
    cancellation:
      typeof record.cancellation === "boolean"
        ? record.cancellation
        : defaults.cancellation,
    dateChange:
      typeof record.dateChange === "boolean"
        ? record.dateChange
        : defaults.dateChange,
    completedReceipt:
      typeof record.completedReceipt === "boolean"
        ? record.completedReceipt
        : defaults.completedReceipt,
    reviewRequest:
      typeof record.reviewRequest === "boolean"
        ? record.reviewRequest
        : defaults.reviewRequest,
    checkoutAbandoned:
      typeof record.checkoutAbandoned === "boolean"
        ? record.checkoutAbandoned
        : defaults.checkoutAbandoned,
  }
}

export function serializeSettings(
  row: Prisma.SettingsGetPayload<Record<string, never>>,
): Settings {
  return {
    companyName: row.companyName,
    supportPhone: row.supportPhone,
    supportEmail: row.supportEmail,
    supportWhatsApp: row.supportWhatsApp,
    adminNotificationEmail: row.adminNotificationEmail ?? "",
    faviconUrl: row.faviconUrl ?? "",
    searchIndexingEnabled: row.searchIndexingEnabled ?? false,
    gtmContainerId: row.gtmContainerId?.trim() ?? "",
    clarityProjectId: row.clarityProjectId?.trim() ?? "",
    indexNowKey: row.indexNowKey?.trim() ?? "",
    displayCurrencies: row.displayCurrencies.filter((currency): currency is DisplayCurrency =>
      VALID_CURRENCIES.includes(currency as DisplayCurrency),
    ),
    freeCancellationHours: row.freeCancellationHours,
    depositPercentage: row.depositPercentage,
    roundTripDiscountPercent: row.roundTripDiscountPercent ?? 0,
    infantCarrierPrice: Number(row.infantCarrierPrice ?? 0),
    childSeatPrice: Number(row.childSeatPrice ?? 0),
    boosterSeatPrice: Number(row.boosterSeatPrice ?? 0),
    sedanSeats: row.sedanSeats ?? 3,
    sedanLuggage: row.sedanLuggage ?? 2,
    minivanSeats: row.minivanSeats ?? 6,
    minivanLuggage: row.minivanLuggage ?? 6,
    sedanEnabled: row.sedanEnabled ?? true,
    minivanEnabled: row.minivanEnabled ?? true,
    stripeEnabled: row.stripeEnabled ?? true,
    paypalEnabled: row.paypalEnabled ?? true,
    pokEnabled: row.pokEnabled ?? false,
    cashOnArrivalEnabled: row.cashOnArrivalEnabled ?? false,
    depositPaymentEnabled: row.depositPaymentEnabled ?? true,
    fullPaymentEnabled: row.fullPaymentEnabled ?? true,
    airports: parseAirports(row.airports),
    notificationChannelsEnabled: parseNotificationChannels(
      row.notificationChannelsEnabled,
    ),
    flightDelayThresholdMinutes: row.flightDelayThresholdMinutes,
    whatsappConnectionStatus: computeWhatsappConnectionStatus(),
    stripeMode: row.stripeMode === "live" ? "live" : "test",
    paypalMode: row.paypalMode === "live" ? "live" : "test",
    stripeTestPublishableKey: row.stripeTestPublishableKey ?? "",
    stripeLivePublishableKey: row.stripeLivePublishableKey ?? "",
    stripeTestSecretKeySet: Boolean(row.stripeTestSecretKey),
    stripeLiveSecretKeySet: Boolean(row.stripeLiveSecretKey),
    stripeTestWebhookSecretSet: Boolean(row.stripeTestWebhookSecret),
    stripeLiveWebhookSecretSet: Boolean(row.stripeLiveWebhookSecret),
    paypalSandboxClientId: row.paypalSandboxClientId ?? "",
    paypalLiveClientId: row.paypalLiveClientId ?? "",
    paypalSandboxSecretSet: Boolean(row.paypalSandboxSecret),
    paypalLiveSecretSet: Boolean(row.paypalLiveSecret),
    pokMode: row.pokMode === "live" ? "live" : "test",
    pokStagingKeyId: row.pokStagingKeyId ?? "",
    pokStagingMerchantId: row.pokStagingMerchantId ?? "",
    pokStagingKeySecretSet: Boolean(row.pokStagingKeySecret),
    pokLiveKeyId: row.pokLiveKeyId ?? "",
    pokLiveMerchantId: row.pokLiveMerchantId ?? "",
    pokLiveKeySecretSet: Boolean(row.pokLiveKeySecret),
    smtpHost: row.smtpHost ?? "",
    smtpPort: row.smtpPort ?? 465,
    smtpSecure: row.smtpSecure ?? true,
    smtpUser: row.smtpUser ?? "",
    smtpFrom: row.smtpFrom ?? "",
    smtpTlsRejectUnauthorized: row.smtpTlsRejectUnauthorized ?? true,
    smtpPassSet: Boolean(row.smtpPass),
    customerReviewsVisibleOnSite: row.customerReviewsVisibleOnSite ?? true,
    trustpilotTestimonialsVisibleOnSite:
      row.trustpilotTestimonialsVisibleOnSite ?? false,
    trustpilotDisplayScore: Number(row.trustpilotDisplayScore ?? 0),
    trustpilotDisplayCount: row.trustpilotDisplayCount ?? 0,
    trustpilotProfileUrl:
      normalizeTrustpilotUrl(row.trustpilotProfileUrl) ||
      DEFAULT_TRUSTPILOT_PROFILE_URL,
    trustpilotDisclaimer:
      row.trustpilotDisclaimer?.trim() || DEFAULT_TRUSTPILOT_DISCLAIMER,
  }
}

/** Prefer dedicated ops inbox; fall back to support email. */
export function resolveAdminNotificationEmail(settings: Settings): string | null {
  const dedicated = settings.adminNotificationEmail?.trim()
  if (dedicated) return dedicated
  const support = settings.supportEmail?.trim()
  return support || null
}

export async function getSettingsRow() {
  const existing = await prisma.settings.findUnique({
    where: { id: SETTINGS_ID },
  })
  if (existing) return existing

  // Fresh production DBs run migrations without seed — create a safe default row.
  return prisma.settings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: {
      id: SETTINGS_ID,
      companyName: "Albania Transfers",
      supportPhone: "",
      supportEmail: "",
      supportWhatsApp: "",
      adminNotificationEmail: "",
      faviconUrl: "",
      searchIndexingEnabled: false,
      gtmContainerId: "",
      clarityProjectId: "zqie0pnkss",
      indexNowKey: "",
      displayCurrencies: ["EUR"],
      freeCancellationHours: 24,
      depositPercentage: 30,
      roundTripDiscountPercent: 0,
      infantCarrierPrice: 0,
      childSeatPrice: 0,
      boosterSeatPrice: 0,
      sedanSeats: 3,
      sedanLuggage: 2,
      minivanSeats: 6,
      minivanLuggage: 6,
      sedanEnabled: true,
      minivanEnabled: true,
      stripeEnabled: true,
      paypalEnabled: true,
      pokEnabled: false,
      cashOnArrivalEnabled: false,
      depositPaymentEnabled: true,
      fullPaymentEnabled: true,
      airports: [{ name: "Tirana International", iataCode: "TIA" }],
      notificationChannelsEnabled: {
        confirmation: true,
        driverAssigned: true,
        flightDelay: true,
        reminder: true,
        cancellation: true,
        dateChange: true,
        completedReceipt: true,
        reviewRequest: true,
        checkoutAbandoned: true,
      },
      flightDelayThresholdMinutes: 45,
    },
  })
}

export const getSettings = cache(async function getSettings(): Promise<Settings> {
  return serializeSettings(await getSettingsRow())
})

/**
 * Resolve searchIndexingEnabled for robots.txt, sitemap.xml, and meta robots.
 * If a transient database error occurs on the production origin
 * (landedalbania.com), fail-open to true so a brief DB hiccup never flips the
 * live website to noindex / Disallow: /.
 */
export async function isSearchIndexingEnabled(): Promise<boolean> {
  try {
    const settings = await getSettings()
    return settings.searchIndexingEnabled === true
  } catch (error) {
    console.error(
      "[seo] getSettings failed while checking searchIndexingEnabled",
      error,
    )
    const appUrl =
      process.env.EMAIL_PUBLIC_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      ""
    return appUrl.includes("landedalbania.com")
  }
}

export async function getBookingPolicy() {
  const row = await getSettingsRow()
  return {
    currency: (row.displayCurrencies[0] ?? "EUR") as DisplayCurrency,
    depositPercentage: row.depositPercentage,
    freeCancellationHours: row.freeCancellationHours,
    infantCarrierPrice: Number(row.infantCarrierPrice ?? 0),
    childSeatPrice: Number(row.childSeatPrice ?? 0),
    boosterSeatPrice: Number(row.boosterSeatPrice ?? 0),
    sedanSeats: row.sedanSeats ?? 3,
    sedanLuggage: row.sedanLuggage ?? 2,
    minivanSeats: row.minivanSeats ?? 6,
    minivanLuggage: row.minivanLuggage ?? 6,
    sedanEnabled: row.sedanEnabled ?? true,
    minivanEnabled: row.minivanEnabled ?? true,
  }
}

export function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export { VALID_CURRENCIES, SETTINGS_ID }
