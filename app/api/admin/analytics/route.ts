import { NextResponse } from "next/server"
import type { PaymentStatus } from "@prisma/client"

import {
  buildDailySeries,
  buildDriverRevenueBuckets,
  buildDriverRouteRevenueBuckets,
  parseAnalyticsDateRange,
  roundMoney,
  type PaymentRow,
} from "@/lib/analytics"
import { channelLabel } from "@/lib/attribution"
import { requireStaffSession } from "@/lib/auth"
import { cashToCollect } from "@/lib/driver-cash"
import { startOfMonth } from "@/lib/dashboard"
import { prisma } from "@/lib/db"
import { formatMoney } from "@/lib/format"
import { VEHICLE_LABELS } from "@/lib/format"
import type { AnalyticsReport, VehicleType } from "@/lib/types"

const PROVIDER_LABELS: Record<string, string> = {
  stripe: "Stripe",
  paypal: "PayPal",
  pok: "POK",
  manual: "Cash",
}

export async function GET(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const { searchParams } = new URL(request.url)
  const now = new Date()
  const defaultFrom = startOfMonth(now)
  const defaultTo = now
  const range = parseAnalyticsDateRange(
    searchParams.get("dateFrom"),
    searchParams.get("dateTo"),
    defaultFrom,
    defaultTo,
  )

  const settings = await prisma.settings.findUnique({
    where: { id: "default" },
    select: { displayCurrencies: true },
  })
  const currency = settings?.displayCurrencies?.[0] ?? "EUR"

  const driverIdParam = searchParams.get("driverId")
  const bookingDriverFilter =
    driverIdParam && driverIdParam !== "all"
      ? driverIdParam === "unassigned"
        ? { driverId: null as string | null }
        : { driverId: driverIdParam }
      : undefined

  const [
    paymentRows,
    forfeitedRows,
    outstandingRows,
    profitRows,
    attributedBookings,
    conversionEvents,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: {
        paidAt: { gte: range.start, lte: range.end },
        status: { in: ["deposit_paid", "paid", "fully_paid"] },
        ...(bookingDriverFilter ? { booking: bookingDriverFilter } : {}),
      },
      select: {
        amount: true,
        provider: true,
        paidAt: true,
        bookingId: true,
        booking: {
          select: {
            driverId: true,
            zoneId: true,
            vehicleType: true,
            driver: { select: { name: true } },
            zone: { select: { name: true } },
          },
        },
      },
      orderBy: { paidAt: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        cancellationOutcome: "deposit_forfeited",
        cancelledAt: { gte: range.start, lte: range.end },
      },
      select: { depositPaid: true },
    }),
    prisma.booking.findMany({
      where: {
        pickupDateTime: { gte: range.start, lte: range.end },
        // Pending / abandoned = unfinished checkout, not real cash-due trips.
        status: { notIn: ["cancelled", "pending", "abandoned"] },
        paymentStatus: { in: ["unpaid", "deposit_paid", "failed"] },
        ...(bookingDriverFilter ?? {}),
      },
      select: {
        totalPrice: true,
        balanceDue: true,
        depositPaid: true,
        paymentStatus: true,
      },
    }),
    prisma.booking.findMany({
      where: {
        pickupDateTime: { gte: range.start, lte: range.end },
        status: "completed",
        driverCost: { not: null },
        ...(bookingDriverFilter ?? {}),
      },
      select: {
        totalPrice: true,
        driverCost: true,
      },
    }),
    prisma.booking.findMany({
      where: {
        createdAt: { gte: range.start, lte: range.end },
        status: { notIn: ["cancelled", "abandoned"] },
        ...(bookingDriverFilter ?? {}),
      },
      select: {
        acquisitionChannel: true,
        landingPath: true,
        totalPrice: true,
      },
    }),
    prisma.conversionEvent.findMany({
      where: {
        createdAt: { gte: range.start, lte: range.end },
      },
      select: {
        eventType: true,
        channel: true,
      },
    }),
  ])

  const payments: PaymentRow[] = paymentRows.map((row) => ({
    amount: Number(row.amount),
    provider: row.provider,
    paidAt: row.paidAt,
    bookingId: row.bookingId,
    driverId: row.booking.driverId,
    driverName: row.booking.driver?.name ?? null,
    zoneId: row.booking.zoneId,
    zoneName: row.booking.zone?.name ?? null,
    vehicleType: row.booking.vehicleType,
  }))

  const totalCollected = roundMoney(
    payments.reduce((sum, row) => sum + row.amount, 0),
  )
  const cashCollected = roundMoney(
    payments
      .filter((row) => row.provider === "manual")
      .reduce((sum, row) => sum + row.amount, 0),
  )
  const onlineCollected = roundMoney(totalCollected - cashCollected)

  const providerMap = new Map<string, { amount: number; count: number }>()
  for (const payment of payments) {
    const bucket = providerMap.get(payment.provider) ?? { amount: 0, count: 0 }
    bucket.amount += payment.amount
    bucket.count += 1
    providerMap.set(payment.provider, bucket)
  }

  const driverMap = buildDriverRevenueBuckets(payments)
  const driverRouteMap = buildDriverRouteRevenueBuckets(payments)

  const revenueByDriver = [...driverMap.values()]
    .map((row) => {
      const total = row.cash + row.online
      return {
        driverId: row.driverId,
        driverName: row.driverName,
        cashCollected: roundMoney(row.cash),
        cashCollectedLabel: formatMoney(row.cash, currency),
        onlineCollected: roundMoney(row.online),
        onlineCollectedLabel: formatMoney(row.online, currency),
        totalCollected: roundMoney(total),
        totalCollectedLabel: formatMoney(total, currency),
        tripCount: row.bookingIds.size,
        shareOfCash:
          cashCollected > 0 ? roundMoney((row.cash / cashCollected) * 100) : 0,
      }
    })
    .sort((a, b) => b.totalCollected - a.totalCollected)

  const revenueByDriverRoute = [...driverRouteMap.values()]
    .map((row) => {
      const total = row.cash + row.online
      return {
        driverId: row.driverId,
        driverName: row.driverName,
        zoneId: row.zoneId,
        routeLabel: row.routeLabel,
        cashCollected: roundMoney(row.cash),
        cashCollectedLabel: formatMoney(row.cash, currency),
        onlineCollected: roundMoney(row.online),
        onlineCollectedLabel: formatMoney(row.online, currency),
        totalCollected: roundMoney(total),
        totalCollectedLabel: formatMoney(total, currency),
        tripCount: row.bookingIds.size,
      }
    })
    .sort((a, b) => {
      const byDriver = a.driverName.localeCompare(b.driverName)
      if (byDriver !== 0) return byDriver
      return b.totalCollected - a.totalCollected
    })

  const zoneMap = new Map<string, { label: string; amount: number; count: number }>()
  for (const payment of payments) {
    const key = payment.zoneId ?? "__unknown__"
    const label = payment.zoneName ?? "Unknown zone"
    const bucket = zoneMap.get(key) ?? { label, amount: 0, count: 0 }
    bucket.amount += payment.amount
    bucket.count += 1
    zoneMap.set(key, bucket)
  }

  const vehicleMap = new Map<string, { label: string; amount: number; count: number }>()
  for (const payment of payments) {
    const key = payment.vehicleType ?? "__unknown__"
    const label =
      payment.vehicleType && payment.vehicleType in VEHICLE_LABELS
        ? VEHICLE_LABELS[payment.vehicleType as VehicleType]
        : "Unknown"
    const bucket = vehicleMap.get(key) ?? { label, amount: 0, count: 0 }
    bucket.amount += payment.amount
    bucket.count += 1
    vehicleMap.set(key, bucket)
  }

  let unpaidBalances = 0
  let unpaidTripCount = 0
  for (const booking of outstandingRows) {
    const due = cashToCollect({
      totalPrice: Number(booking.totalPrice),
      balanceDue: Number(booking.balanceDue),
      depositPaid: Number(booking.depositPaid),
      paymentStatus: booking.paymentStatus as PaymentStatus,
    })
    if (due <= 0) continue
    unpaidBalances += due
    unpaidTripCount += 1
  }

  const forfeitedDeposits = roundMoney(
    forfeitedRows.reduce((sum, row) => sum + Number(row.depositPaid), 0),
  )

  let profit = 0
  let profitTripCount = 0
  for (const booking of profitRows) {
    if (booking.driverCost == null) continue
    profit += Number(booking.totalPrice) - Number(booking.driverCost)
    profitTripCount += 1
  }
  profit = roundMoney(profit)

  const completedTripCount = await prisma.booking.count({
    where: {
      status: "completed",
      pickupDateTime: { gte: range.start, lte: range.end },
      ...(bookingDriverFilter ?? {}),
    },
  })

  // First-party acquisition & cookieless conversion aggregation.
  const totalAttributedBookings = attributedBookings.length
  let totalAttributedRevenue = 0
  const channelMap = new Map<string, { bookingCount: number; revenue: number }>()
  const landingMap = new Map<string, { bookingCount: number; revenue: number }>()

  for (const row of attributedBookings) {
    const price = Number(row.totalPrice)
    totalAttributedRevenue += price
    const ch = row.acquisitionChannel || "direct"
    const chBucket = channelMap.get(ch) ?? { bookingCount: 0, revenue: 0 }
    chBucket.bookingCount += 1
    chBucket.revenue += price
    channelMap.set(ch, chBucket)

    if (row.landingPath) {
      const lpBucket = landingMap.get(row.landingPath) ?? {
        bookingCount: 0,
        revenue: 0,
      }
      lpBucket.bookingCount += 1
      lpBucket.revenue += price
      landingMap.set(row.landingPath, lpBucket)
    }
  }
  totalAttributedRevenue = roundMoney(totalAttributedRevenue)

  const acquisitionByChannel = [...channelMap.entries()]
    .map(([channel, row]) => {
      const revenue = roundMoney(row.revenue)
      return {
        channel,
        label: channelLabel(channel),
        bookingCount: row.bookingCount,
        revenue,
        revenueLabel: formatMoney(revenue, currency),
        sharePct:
          totalAttributedBookings > 0
            ? Math.round((row.bookingCount / totalAttributedBookings) * 100)
            : 0,
      }
    })
    .sort((a, b) => b.bookingCount - a.bookingCount || b.revenue - a.revenue)

  const topLandingPages = [...landingMap.entries()]
    .map(([path, row]) => {
      const revenue = roundMoney(row.revenue)
      return {
        path,
        bookingCount: row.bookingCount,
        revenue,
        revenueLabel: formatMoney(revenue, currency),
      }
    })
    .sort((a, b) => b.bookingCount - a.bookingCount || b.revenue - a.revenue)
    .slice(0, 10)

  let whatsappClicks = 0
  let quotesStarted = 0
  let bookingsCreated = 0
  const eventChannelMap = new Map<
    string,
    { whatsappClicks: number; quotesStarted: number; bookingsCreated: number }
  >()

  for (const ev of conversionEvents) {
    const ch = ev.channel || "direct"
    const bucket = eventChannelMap.get(ch) ?? {
      whatsappClicks: 0,
      quotesStarted: 0,
      bookingsCreated: 0,
    }
    if (ev.eventType === "whatsapp_click") {
      whatsappClicks += 1
      bucket.whatsappClicks += 1
    } else if (ev.eventType === "quote_started") {
      quotesStarted += 1
      bucket.quotesStarted += 1
    } else if (ev.eventType === "booking_completed") {
      bookingsCreated += 1
      bucket.bookingsCreated += 1
    }
    eventChannelMap.set(ch, bucket)
  }

  const eventsByChannel = [...eventChannelMap.entries()]
    .map(([channel, row]) => ({
      channel,
      label: channelLabel(channel),
      ...row,
    }))
    .sort(
      (a, b) =>
        b.bookingsCreated +
        b.whatsappClicks +
        b.quotesStarted -
        (a.bookingsCreated + a.whatsappClicks + a.quotesStarted),
    )

  const driverFilter =
    driverIdParam && driverIdParam !== "all"
      ? {
          driverId: driverIdParam === "unassigned" ? null : driverIdParam,
          driverName:
            driverIdParam === "unassigned"
              ? "Unassigned"
              : (payments.find((p) => p.driverId === driverIdParam)?.driverName ??
                (
                  await prisma.driver.findUnique({
                    where: { id: driverIdParam },
                    select: { name: true },
                  })
                )?.name ??
                "Driver"),
        }
      : null

  const report: AnalyticsReport = {
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    currency,
    driverFilter,
    summary: {
      totalCollected,
      totalCollectedLabel: formatMoney(totalCollected, currency),
      cashCollected,
      cashCollectedLabel: formatMoney(cashCollected, currency),
      onlineCollected,
      onlineCollectedLabel: formatMoney(onlineCollected, currency),
      paymentCount: payments.length,
      completedTripCount,
      forfeitedDeposits,
      forfeitedDepositsLabel: formatMoney(forfeitedDeposits, currency),
      profit,
      profitLabel: formatMoney(profit, currency),
      profitTripCount,
    },
    outstanding: {
      unpaidBalances: roundMoney(unpaidBalances),
      unpaidBalancesLabel: formatMoney(unpaidBalances, currency),
      unpaidTripCount,
    },
    byProvider: [...providerMap.entries()]
      .map(([provider, row]) => ({
        provider,
        providerLabel: PROVIDER_LABELS[provider] ?? provider,
        amount: roundMoney(row.amount),
        amountLabel: formatMoney(row.amount, currency),
        count: row.count,
      }))
      .sort((a, b) => b.amount - a.amount),
    revenueByDriver,
    revenueByDriverRoute,
    cashByDriver: revenueByDriver,
    dailySeries: buildDailySeries(payments, range.dateFrom, range.dateTo),
    byZone: [...zoneMap.values()]
      .map((row) => ({
        key: row.label,
        label: row.label,
        amount: roundMoney(row.amount),
        amountLabel: formatMoney(row.amount, currency),
        count: row.count,
      }))
      .sort((a, b) => b.amount - a.amount),
    byVehicle: [...vehicleMap.values()]
      .map((row) => ({
        key: row.label,
        label: row.label,
        amount: roundMoney(row.amount),
        amountLabel: formatMoney(row.amount, currency),
        count: row.count,
      }))
      .sort((a, b) => b.amount - a.amount),
    acquisition: {
      totalBookings: totalAttributedBookings,
      totalRevenue: totalAttributedRevenue,
      totalRevenueLabel: formatMoney(totalAttributedRevenue, currency),
      byChannel: acquisitionByChannel,
      topLandingPages,
      events: {
        whatsappClicks,
        quotesStarted,
        bookingsCreated,
        byChannel: eventsByChannel,
      },
    },
  }

  return NextResponse.json(report)
}
