import { NextResponse } from "next/server"
import { z } from "zod"

import { signBookingConfirmationToken } from "@/lib/booking-confirmation-token"
import { clientIpFromRequest } from "@/lib/client-ip"
import { prisma } from "@/lib/db"
import { takeRateLimit } from "@/lib/rate-limit"
import { markPublicBookingPaid } from "@/lib/booking-notes"
import { assertCheckoutPayable } from "@/lib/payment-session"
import { getSettingsRow } from "@/lib/settings"
import { round2 } from "@/lib/vehicles"

const bodySchema = z.object({
  bookingId: z.string().min(1),
  email: z.string().email(),
})

/**
 * Confirm a public booking with cash on arrival (no online deposit).
 */
export async function POST(request: Request) {
  const ip = clientIpFromRequest(request)
  const limited = takeRateLimit(`public-payment:${ip}`, 40, 15 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json(
      { error: `Too many payment attempts. Try again in ${limited.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    )
  }
  const json = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({ error: "bookingId is required." }, { status: 400 })
  }

  const settings = await getSettingsRow()
  if (!settings.cashOnArrivalEnabled) {
    return NextResponse.json(
      {
        error: "Cash on arrival is not available.",
        code: "METHOD_DISABLED",
      },
      { status: 403 },
    )
  }

  const booking = await prisma.booking.findUnique({
    where: { id: parsed.data.bookingId },
    include: { customer: true },
  })

  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 })
  }

  if (booking.customer.email.toLowerCase() !== parsed.data.email.trim().toLowerCase()) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 })
  }

  const confirmationToken = await signBookingConfirmationToken({
    bookingId: booking.id,
    referenceCode: booking.referenceCode,
  })

  if (
    booking.paymentStatus === "deposit_paid" ||
    booking.paymentStatus === "fully_paid" ||
    booking.paymentStatus === "paid"
  ) {
    // Already paid — never remint invite cookie (bookingId alone is not proof).
    return NextResponse.json({
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      confirmationToken,
      alreadyConfirmed: true,
    })
  }

  if (booking.status !== "pending" && booking.status !== "abandoned") {
    // Already confirmed (e.g. prior cash) — same: no invite remint.
    return NextResponse.json({
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      confirmationToken,
      alreadyConfirmed: true,
    })
  }

  const gate = assertCheckoutPayable(booking)
  if (!gate.ok) {
    return NextResponse.json(
      { error: gate.error, code: gate.code },
      { status: gate.status },
    )
  }

  const targets = booking.roundTripId
    ? await prisma.booking.findMany({
        where: {
          roundTripId: booking.roundTripId,
          paymentStatus: "unpaid",
          status: { notIn: ["cancelled"] },
        },
      })
    : [booking]

  const now = new Date()
  const cashNote = "Payment method: cash on arrival (pay driver)."

  await prisma.$transaction(
    targets.flatMap((leg) => {
      const total = Number(leg.totalPrice)
      const existingNotes = leg.notes?.trim() ?? ""
      const withoutAwaiting = markPublicBookingPaid(existingNotes, "cash") ?? ""
      const notes = withoutAwaiting.toLowerCase().includes("cash on arrival")
        ? withoutAwaiting
        : [withoutAwaiting, cashNote].filter(Boolean).join(" ")

      return [
        prisma.booking.update({
          where: { id: leg.id },
          data: {
            status: "confirmed",
            paymentStatus: "unpaid",
            depositAmount: 0,
            depositPaid: 0,
            balanceDue: round2(total),
            notes,
            statusEvents: {
              create: [{ status: "confirmed", timestamp: now }],
            },
          },
        }),
        prisma.payment.create({
          data: {
            bookingId: leg.id,
            type: "deposit",
            amount: 0,
            currency: leg.currency,
            status: "unpaid",
            provider: "manual",
            externalId: null,
            paidAt: null,
          },
        }),
      ]
    }),
  )

  try {
    const withCustomer = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: {
        id: true,
        referenceCode: true,
        pickupAddress: true,
        dropoffAddress: true,
        customer: { select: { name: true } },
      },
    })
    if (withCustomer) {
      const { notifyAdminsNewBooking } = await import(
        "@/lib/push-notifications"
      )
      notifyAdminsNewBooking({
        bookingId: withCustomer.id,
        referenceCode: withCustomer.referenceCode,
        pickupAddress: withCustomer.pickupAddress,
        dropoffAddress: withCustomer.dropoffAddress,
        customerName: withCustomer.customer.name,
      })
    }
  } catch {
    // ignore
  }

  try {
    const { sendBookingConfirmationEmail } = await import(
      "@/lib/emails/booking-events"
    )
    await sendBookingConfirmationEmail(booking.id)
  } catch {
    // ignore
  }

  return NextResponse.json({
    bookingId: booking.id,
    referenceCode: booking.referenceCode,
    confirmationToken,
    alreadyConfirmed: false,
  })
}
