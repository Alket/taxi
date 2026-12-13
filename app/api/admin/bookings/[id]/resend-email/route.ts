import { NextResponse } from "next/server"
import { z } from "zod"

import { requireStaffSession } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { sendCustomerBookingUpdated } from "@/lib/emails/booking-events"
import { isMailConfigured } from "@/lib/mail"
import { takeRateLimit } from "@/lib/rate-limit"

const bodySchema = z
  .object({
    variant: z.enum(["updated", "confirmation"]).optional(),
  })
  .optional()

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function POST(request: Request, context: RouteContext) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const { id } = await context.params
  const rawBody = await request.json().catch(() => ({}))
  const parsed = bodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email request." },
      { status: 400 },
    )
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      customer: { select: { email: true } },
    },
  })

  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 })
  }

  if (
    booking.status === "pending" ||
    booking.status === "abandoned" ||
    booking.status === "cancelled"
  ) {
    return NextResponse.json(
      { error: "Only confirmed or active bookings can be emailed." },
      { status: 409 },
    )
  }

  if (!booking.customer.email?.trim()) {
    return NextResponse.json(
      { error: "This booking has no customer email address." },
      { status: 400 },
    )
  }

  if (!(await isMailConfigured())) {
    return NextResponse.json(
      { error: "SMTP email is not configured in Settings." },
      { status: 503 },
    )
  }

  const limited = takeRateLimit(
    `admin-resend-email:${booking.id}`,
    5,
    10 * 60 * 1000,
  )
  if (!limited.ok) {
    return NextResponse.json(
      {
        error: `Too many emails sent for this booking. Try again in ${limited.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    )
  }

  const res = await sendCustomerBookingUpdated(booking.id, {
    variant: parsed.data?.variant ?? "updated",
  })

  if (!res.sent) {
    return NextResponse.json(
      { error: "Could not send email. Check SMTP settings or logs." },
      { status: 502 },
    )
  }

  return NextResponse.json({
    sent: true,
    to: booking.customer.email,
  })
}
