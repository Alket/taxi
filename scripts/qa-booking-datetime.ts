/**
 * QA: One-way & Return booking date/time flow —
 * picker wall-time → booking creation → DB / Admin display → confirmation email.
 *
 * Run:
 *   npm run test:booking-datetime
 *   npx tsx scripts/qa-booking-datetime.ts
 */
import { randomBytes } from "crypto"
import { existsSync } from "fs"
import { resolve } from "path"

import { config as loadEnv } from "dotenv"

loadEnv({ path: resolve(process.cwd(), ".env") })

const runningInDocker = existsSync("/.dockerenv")
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    "postgresql://postgres:postgres@127.0.0.1:5432/taxi?schema=public"
} else if (!runningInDocker && /@db(?=:\d+)/.test(process.env.DATABASE_URL)) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.replace(
    /@db(?=:\d+)/,
    "@127.0.0.1",
  )
}

type Result = { status: "PASS" | "FAIL"; case: string; detail?: string }
const results: Result[] = []

function check(name: string, ok: boolean, detail = "") {
  results.push({ status: ok ? "PASS" : "FAIL", case: name, detail })
  if (ok) {
    console.log(`PASS: ${name}${detail ? ` — ${detail}` : ""}`)
  } else {
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

function futureWallDate(daysAhead: number, hour: number, minute: number) {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
  return {
    year: d.getUTCFullYear(),
    monthIndex: d.getUTCMonth(), // 0-based (matches zonedWallTimeToIso)
    day: d.getUTCDate(),
    hour,
    minute,
  }
}

async function main() {
  // Dynamic imports after dotenv so Prisma picks up DATABASE_URL.
  const { prisma } = await import("@/lib/db")
  const { withAirportCoords } = await import("@/lib/airports")
  const { getSettingsRow, parseAirports } = await import("@/lib/settings")
  const { bookingCreateSchema, createBookingsFromInput } = await import(
    "@/lib/create-booking"
  )
  const { getConfirmationTripSnapshot } = await import(
    "@/lib/emails/booking-events"
  )
  const { formatDateTime } = await import("@/lib/format")
  const { getZonedWallTime, zonedWallTimeToIso } = await import(
    "@/lib/timezone"
  )

  console.log("One-way & Return booking date/time QA\n")

  // 1) Picker wall-time ↔ ISO round-trip (winter CET + summer CEST)
  const winterIso = zonedWallTimeToIso(2026, 11, 20, 14, 35)
  const winterWall = getZonedWallTime(new Date(winterIso))
  check(
    "W1 winter wall-time round-trip (2026-12-20 14:35)",
    winterWall.year === 2026 &&
      winterWall.month === 12 &&
      winterWall.day === 20 &&
      winterWall.hour === 14 &&
      winterWall.minute === 35,
    `${winterIso} → ${formatDateTime(winterIso)}`,
  )

  const summerIso = zonedWallTimeToIso(2027, 6, 15, 22, 50)
  const summerWall = getZonedWallTime(new Date(summerIso))
  check(
    "W2 summer DST wall-time round-trip (2027-07-15 22:50)",
    summerWall.year === 2027 &&
      summerWall.month === 7 &&
      summerWall.day === 15 &&
      summerWall.hour === 22 &&
      summerWall.minute === 50,
    `${summerIso} → ${formatDateTime(summerIso)}`,
  )

  const createdBookingIds: string[] = []
  const createdCustomerIds: string[] = []

  try {
    // Find an active airport and active pricing zone.
    const settingsRow = await getSettingsRow()
    const airports = withAirportCoords(parseAirports(settingsRow.airports))
    const airport = airports[0]
    const zone = await prisma.zone.findFirst({
      where: {
        active: true,
        pricingRules: { some: { vehicleType: "sedan", active: true } },
      },
      orderBy: { name: "asc" },
    })
    check("S1 active airport found", Boolean(airport), airport?.iataCode ?? "")
    check("S2 active pricing zone found", Boolean(zone), zone?.name ?? "")
    if (!airport || !zone) {
      throw new Error("Missing active airport or pricing zone in DB.")
    }

    const runId = randomBytes(4).toString("hex")
    const oneWayEmail = `qa-dt-ow-${runId}@example.com`
    const returnEmail = `qa-dt-rt-${runId}@example.com`

    // 2) One-way booking flow
    console.log("\n--- One-way booking ---")
    const owPick = futureWallDate(5, 14, 35)
    const owPickupIso = zonedWallTimeToIso(
      owPick.year,
      owPick.monthIndex,
      owPick.day,
      owPick.hour,
      owPick.minute,
    )
    const owExpectedLabel = formatDateTime(owPickupIso)

    const owParsed = bookingCreateSchema.safeParse({
      source: "public",
      customer: {
        name: "QA OneWay DateTime",
        email: oneWayEmail,
        phone: "+355691112233",
        whatsappOptIn: false,
      },
      direction: "airport_to_dest",
      airportIata: airport.iataCode,
      zoneId: zone.id,
      pickupAddress: `${airport.name} (${airport.iataCode})`,
      pickupLat: airport.lat,
      pickupLng: airport.lng,
      dropoffAddress: zone.name,
      dropoffLat: airport.lat,
      dropoffLng: airport.lng,
      pickupDateTime: owPickupIso,
      isRoundTrip: false,
      returnDateTime: null,
      flightNumber: "LH1445",
      passengerCount: 2,
      luggageCount: 2,
      vehicleType: "sedan",
      meetAndGreet: true,
    })
    check(
      "O1 one-way payload validates",
      owParsed.success,
      owParsed.success ? owExpectedLabel : JSON.stringify(owParsed.error.flatten()),
    )
    if (!owParsed.success) throw new Error("One-way schema failed")

    const owResult = await createBookingsFromInput(owParsed.data)
    for (const b of owResult.bookings) createdBookingIds.push(b.id)
    const owCustomer = await prisma.customer.findFirst({
      where: { email: oneWayEmail },
      select: { id: true },
    })
    if (owCustomer) createdCustomerIds.push(owCustomer.id)

    check("O2 creates 1 booking leg", owResult.bookings.length === 1)

    const owAdminRow = await prisma.booking.findUniqueOrThrow({
      where: { id: owResult.bookings[0]!.id },
      select: {
        id: true,
        referenceCode: true,
        pickupDateTime: true,
        isRoundTrip: true,
        roundTripId: true,
      },
    })
    const owStoredWall = getZonedWallTime(owAdminRow.pickupDateTime)
    const owAdminLabel = formatDateTime(owAdminRow.pickupDateTime.toISOString())

    check(
      "O3 admin DB pickupDateTime matches picked ISO",
      owAdminRow.pickupDateTime.toISOString() === owPickupIso,
      `expected ${owPickupIso}, got ${owAdminRow.pickupDateTime.toISOString()}`,
    )
    check(
      "O4 admin DB wall-clock matches 14:35",
      owStoredWall.year === owPick.year &&
        owStoredWall.month === owPick.monthIndex + 1 &&
        owStoredWall.day === owPick.day &&
        owStoredWall.hour === 14 &&
        owStoredWall.minute === 35,
      owAdminLabel,
    )
    check(
      "O5 admin formatted time includes 14:35",
      owAdminLabel === owExpectedLabel && owAdminLabel.includes("14:35"),
      owAdminLabel,
    )
    check(
      "O6 admin DB marks isRoundTrip=false & roundTripId=null",
      owAdminRow.isRoundTrip === false && owAdminRow.roundTripId === null,
    )

    const owSnap = await getConfirmationTripSnapshot(owAdminRow.id)
    check("O7 confirmation email snapshot generated", Boolean(owSnap))
    check("O8 email is single-leg one-way", owSnap?.isRoundTrip === false && owSnap?.legIds.length === 1)
    check(
      "O9 email textBody has exact pickup date & time",
      Boolean(owSnap?.textBody.includes(`When: ${owExpectedLabel}`)),
      owExpectedLabel,
    )
    check(
      "O10 email textBody has no Round trip label",
      !owSnap?.textBody.includes("Trip: Round trip"),
    )

    // 3) Return (round-trip) booking flow
    console.log("\n--- Return (round-trip) booking ---")
    const rtOutPick = futureWallDate(7, 9, 15)
    const rtRetPick = futureWallDate(12, 18, 45)
    const rtOutIso = zonedWallTimeToIso(
      rtOutPick.year,
      rtOutPick.monthIndex,
      rtOutPick.day,
      rtOutPick.hour,
      rtOutPick.minute,
    )
    const rtRetIso = zonedWallTimeToIso(
      rtRetPick.year,
      rtRetPick.monthIndex,
      rtRetPick.day,
      rtRetPick.hour,
      rtRetPick.minute,
    )
    const rtOutLabel = formatDateTime(rtOutIso)
    const rtRetLabel = formatDateTime(rtRetIso)

    const rtParsed = bookingCreateSchema.safeParse({
      source: "public",
      customer: {
        name: "QA Return DateTime",
        email: returnEmail,
        phone: "+355694445566",
        whatsappOptIn: false,
      },
      direction: "airport_to_dest",
      airportIata: airport.iataCode,
      zoneId: zone.id,
      pickupAddress: `${airport.name} (${airport.iataCode})`,
      pickupLat: airport.lat,
      pickupLng: airport.lng,
      dropoffAddress: zone.name,
      dropoffLat: airport.lat,
      dropoffLng: airport.lng,
      pickupDateTime: rtOutIso,
      isRoundTrip: true,
      returnDateTime: rtRetIso,
      flightNumber: "OS847",
      passengerCount: 2,
      luggageCount: 2,
      vehicleType: "sedan",
      meetAndGreet: true,
    })
    check(
      "R1 return payload validates",
      rtParsed.success,
      rtParsed.success
        ? `${rtOutLabel} / ${rtRetLabel}`
        : JSON.stringify(rtParsed.error.flatten()),
    )
    if (!rtParsed.success) throw new Error("Return schema failed")

    const rtResult = await createBookingsFromInput(rtParsed.data)
    for (const b of rtResult.bookings) createdBookingIds.push(b.id)
    const rtCustomer = await prisma.customer.findFirst({
      where: { email: returnEmail },
      select: { id: true },
    })
    if (rtCustomer) createdCustomerIds.push(rtCustomer.id)

    check("R2 creates 2 booking legs", rtResult.bookings.length === 2)

    const rtAdminRows = await prisma.booking.findMany({
      where: { id: { in: rtResult.bookings.map((b) => b.id) } },
      orderBy: { pickupDateTime: "asc" },
      select: {
        id: true,
        referenceCode: true,
        direction: true,
        pickupAddress: true,
        dropoffAddress: true,
        pickupDateTime: true,
        isRoundTrip: true,
        roundTripId: true,
      },
    })
    const outRow = rtAdminRows[0]!
    const retRow = rtAdminRows[1]!

    check(
      "R3 both legs share roundTripId and isRoundTrip=true",
      Boolean(outRow.roundTripId) &&
        outRow.roundTripId === retRow.roundTripId &&
        outRow.isRoundTrip &&
        retRow.isRoundTrip,
      outRow.roundTripId ?? "",
    )
    check(
      "R4 admin DB outbound pickupDateTime matches 09:15",
      outRow.pickupDateTime.toISOString() === rtOutIso &&
        formatDateTime(outRow.pickupDateTime.toISOString()) === rtOutLabel,
      formatDateTime(outRow.pickupDateTime.toISOString()),
    )
    check(
      "R5 admin DB return pickupDateTime matches 18:45",
      retRow.pickupDateTime.toISOString() === rtRetIso &&
        formatDateTime(retRow.pickupDateTime.toISOString()) === rtRetLabel,
      formatDateTime(retRow.pickupDateTime.toISOString()),
    )
    check(
      "R6 return leg swaps direction and addresses",
      outRow.direction === "airport_to_dest" &&
        retRow.direction === "dest_to_airport" &&
        retRow.pickupAddress === outRow.dropoffAddress &&
        retRow.dropoffAddress === outRow.pickupAddress,
    )

    const rtSnap = await getConfirmationTripSnapshot(outRow.id)
    check("R7 return confirmation email snapshot generated", Boolean(rtSnap))
    check(
      "R8 email snapshot is round-trip with 2 legs",
      rtSnap?.isRoundTrip === true && rtSnap?.legIds.length === 2,
    )
    check(
      "R9 email textBody contains Round trip, Outbound & Return dates/times",
      Boolean(
        rtSnap?.textBody.includes("Trip: Round trip") &&
          rtSnap?.textBody.includes("Outbound:") &&
          rtSnap?.textBody.includes("Return:") &&
          rtSnap?.textBody.includes(`When: ${rtOutLabel}`) &&
          rtSnap?.textBody.includes(`When: ${rtRetLabel}`),
      ),
      `${rtOutLabel} + ${rtRetLabel}`,
    )
  } finally {
    if (createdBookingIds.length > 0) {
      await prisma.booking
        .deleteMany({ where: { id: { in: createdBookingIds } } })
        .catch(() => {})
    }
    if (createdCustomerIds.length > 0) {
      await prisma.customer
        .deleteMany({ where: { id: { in: createdCustomerIds } } })
        .catch(() => {})
    }
    await prisma.$disconnect()
  }

  const passed = results.filter((r) => r.status === "PASS").length
  const failed = results.filter((r) => r.status === "FAIL").length
  console.log(`\n${passed} PASS / ${failed} FAIL (${results.length} checks)`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
