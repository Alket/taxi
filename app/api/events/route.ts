import { NextResponse } from "next/server"
import { z } from "zod"

import {
  PUBLIC_ACQUISITION_CHANNELS,
  normalizeLandingPath,
  normalizeReferrerHost,
} from "@/lib/attribution"
import { clientIpFromRequest } from "@/lib/client-ip"
import { prisma } from "@/lib/db"
import { takeRateLimit } from "@/lib/rate-limit"

const MAX_BODY_BYTES = 2048

const eventSchema = z.object({
  eventType: z.enum(["whatsapp_click", "quote_started"]),
  channel: z.enum(PUBLIC_ACQUISITION_CHANNELS).optional(),
  referrerHost: z.string().max(200).nullable().optional(),
  path: z.string().max(300).nullable().optional(),
  location: z
    .enum(["floating_bubble", "footer_cta", "hero", "booking_form"])
    .nullable()
    .optional(),
})

function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false
  }

  const origin = request.headers.get("origin")
  if (!origin) return true

  const expectedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase()

  if (!expectedHost) return false

  try {
    return new URL(origin).host.toLowerCase() === expectedHost
  } catch {
    return false
  }
}

/**
 * Cookieless first-party conversion event endpoint.
 * Stores aggregate counts only — no personal data, no IP, no user IDs.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 })
  }

  const contentLength = Number(request.headers.get("content-length") || "0")
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 })
  }

  const ip = clientIpFromRequest(request)
  const limited = takeRateLimit(`public-event:${ip}`, 20, 5 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    )
  }

  const rawText = await request.text().catch(() => "")
  if (!rawText || rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 })
  }

  let body: unknown = null
  try {
    body = JSON.parse(rawText)
  } catch {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 })
  }

  const parsed = eventSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 })
  }

  const { eventType, channel, referrerHost, path, location } = parsed.data
  await prisma.conversionEvent.create({
    data: {
      eventType,
      channel: channel ?? "direct",
      referrerHost: normalizeReferrerHost(referrerHost),
      path: normalizeLandingPath(path),
      location: location ?? null,
    },
  })

  return new NextResponse(null, { status: 204 })
}
