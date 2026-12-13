import { NextResponse } from "next/server"

import { requireStaffSession } from "@/lib/auth"
import {
  bookingListInclude,
  serializeBookingListItem,
} from "@/lib/bookings"
import {
  addDays,
  addMonths,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "@/lib/dashboard"
import { prisma } from "@/lib/db"
import type { DashboardSummary } from "@/lib/types"
import type { Prisma } from "@prisma/client"

export async function GET(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const now = new Date()
  const todayStart = startOfDay(now)
  const todayEnd = addDays(todayStart, 1)
  const tomorrowStart = todayEnd
  const tomorrowEnd = addDays(tomorrowStart, 1)
  const weekStart = startOfWeek(now)
  const weekEnd = addDays(weekStart, 7)
  const monthStart = startOfMonth(now)
  const monthEnd = addMonths(monthStart, 1)
  const urgentEnd = new Date(now.getTime() + 4 * 60 * 60 * 1000)

  const settings = await prisma.settings.findUnique({
    where: { id: "default" },
    select: { displayCurrencies: true },
  })
  const currency = settings?.displayCurrencies?.[0] ?? "EUR"

  const uncollectedProfitWhere = {
    status: "completed" as const,
    driverCost: { not: null },
    profitCollectedAt: null,
  }

  const revenueThisMonthWhere: Prisma.BookingWhereInput = {
    status: "completed",
    pickupDateTime: { gte: monthStart, lt: monthEnd },
  }

  const profitThisMonthWhere: Prisma.BookingWhereInput = {
    status: "completed",
    pickupDateTime: { gte: monthStart, lt: monthEnd },
    driverCost: { not: null },
  }

  // Match /admin/bookings default list: abandoned checkouts are hidden there,
  // and cancelled trips should not inflate "today / this week" ops cards.
  const activePickupWhere: Prisma.BookingWhereInput = {
    status: { notIn: ["cancelled", "abandoned"] },
  }

  const [
    bookingsToday,
    bookingsThisWeek,
    unassignedCount,
    revenueBookings,
    profitThisMonthRows,
    upcomingUrgent,
    tomorrowBookingsCount,
    tomorrowBookings,
    uncollectedProfitCount,
    uncollectedProfitRows,
    uncollectedProfitAmounts,
  ] = await Promise.all([
    prisma.booking.count({
      where: {
        pickupDateTime: { gte: todayStart, lt: todayEnd },
        ...activePickupWhere,
      },
    }),
    prisma.booking.count({
      where: {
        pickupDateTime: { gte: weekStart, lt: weekEnd },
        ...activePickupWhere,
      },
    }),
    prisma.booking.count({
      where: {
        driverId: null,
        // Pending / abandoned = unfinished checkout — not ready to assign.
        status: { notIn: ["cancelled", "completed", "pending", "abandoned"] },
      },
    }),
    prisma.booking.findMany({
      where: revenueThisMonthWhere,
      select: { depositPaid: true },
    }),
    prisma.booking.findMany({
      where: profitThisMonthWhere,
      select: { totalPrice: true, driverCost: true },
    }),
    prisma.booking.findMany({
      where: {
        driverId: null,
        pickupDateTime: { gte: now, lte: urgentEnd },
        status: { notIn: ["cancelled", "completed", "pending", "abandoned"] },
      },
      include: bookingListInclude,
      orderBy: { pickupDateTime: "asc" },
    }),
    prisma.booking.count({
      where: {
        pickupDateTime: { gte: tomorrowStart, lt: tomorrowEnd },
        ...activePickupWhere,
      },
    }),
    prisma.booking.findMany({
      where: {
        pickupDateTime: { gte: tomorrowStart, lt: tomorrowEnd },
        ...activePickupWhere,
      },
      select: {
        id: true,
        referenceCode: true,
        direction: true,
        pickupAddress: true,
        dropoffAddress: true,
        pickupDateTime: true,
        flightNumber: true,
        vehicleType: true,
        status: true,
        customer: { select: { name: true } },
        driver: { select: { name: true } },
      },
      orderBy: { pickupDateTime: "asc" },
      take: 50,
    }),
    prisma.booking.count({ where: uncollectedProfitWhere }),
    prisma.booking.findMany({
      where: uncollectedProfitWhere,
      include: bookingListInclude,
      orderBy: { pickupDateTime: "desc" },
      take: 20,
    }),
    prisma.booking.findMany({
      where: uncollectedProfitWhere,
      select: { totalPrice: true, driverCost: true },
    }),
  ])

  const revenueThisMonth = revenueBookings.reduce(
    (sum, booking) => sum + Number(booking.depositPaid),
    0,
  )

  const profitThisMonth = profitThisMonthRows.reduce((sum, booking) => {
    if (booking.driverCost == null) return sum
    return sum + (Number(booking.totalPrice) - Number(booking.driverCost))
  }, 0)

  const uncollectedProfitTotal = uncollectedProfitAmounts.reduce(
    (sum, booking) => {
      if (booking.driverCost == null) return sum
      return sum + (Number(booking.totalPrice) - Number(booking.driverCost))
    },
    0,
  )

  const summary: DashboardSummary = {
    bookingsToday,
    bookingsThisWeek,
    unassignedCount,
    revenueThisMonth: Number(revenueThisMonth.toFixed(2)),
    revenueThisMonthTripCount: revenueBookings.length,
    profitThisMonth: Number(profitThisMonth.toFixed(2)),
    profitThisMonthTripCount: profitThisMonthRows.length,
    currency,
    upcomingUrgent: upcomingUrgent.map(serializeBookingListItem),
    tomorrowBookingsCount,
    tomorrowBookings: tomorrowBookings.map((b) => ({
      id: b.id,
      referenceCode: b.referenceCode,
      direction: b.direction,
      pickupAddress: b.pickupAddress,
      dropoffAddress: b.dropoffAddress,
      pickupDateTime: b.pickupDateTime.toISOString(),
      flightNumber: b.flightNumber,
      vehicleType: b.vehicleType,
      status: b.status,
      customer: { name: b.customer.name },
      driver: b.driver ? { name: b.driver.name } : null,
    })),
    uncollectedProfitCount,
    uncollectedProfitTotal: Number(uncollectedProfitTotal.toFixed(2)),
    uncollectedProfit: uncollectedProfitRows.map(serializeBookingListItem),
  }

  return NextResponse.json(summary, {
    headers: { "Cache-Control": "private, no-store" },
  })
}
