import { SignJWT, jwtVerify } from "jose"

import { getJwtSecretKey } from "@/lib/jwt-secret"

const ISSUER = "taxi-booking-confirmation"
const AUDIENCE = "booking-confirmation"

/** Long enough for customers to reopen their confirmation bookmark; zero PII in payload. */
export const BOOKING_CONFIRMATION_TOKEN_TTL_SEC = 60 * 60 * 24 * 30
/** HttpOnly cookie storing the verified confirmation JWT so it stays out of GA4/GTM URLs. */
export const BOOKING_CONFIRMATION_COOKIE = "booking_confirm_token"

export type BookingConfirmationTokenPayload = {
  bookingId: string
  referenceCode: string
}

/**
 * Sign an opaque booking confirmation token bound to bookingId + referenceCode.
 * Intentionally excludes customer email/PII so the token is safe in confirmation URLs
 * tracked by GA4 and Google Ads.
 */
export async function signBookingConfirmationToken(
  payload: BookingConfirmationTokenPayload,
): Promise<string> {
  return new SignJWT({
    ref: payload.referenceCode.trim().toUpperCase(),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(payload.bookingId)
    .setIssuedAt()
    .setExpirationTime(`${BOOKING_CONFIRMATION_TOKEN_TTL_SEC}s`)
    .sign(getJwtSecretKey())
}

export async function verifyBookingConfirmationToken(
  token: string,
): Promise<BookingConfirmationTokenPayload | null> {
  const trimmed = token.trim()
  if (!trimmed) return null
  try {
    const { payload } = await jwtVerify(trimmed, getJwtSecretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    })
    const bookingId = typeof payload.sub === "string" ? payload.sub : null
    const referenceCode =
      typeof payload.ref === "string" ? payload.ref.trim().toUpperCase() : null
    if (!bookingId || !referenceCode) return null
    return { bookingId, referenceCode }
  } catch {
    return null
  }
}
