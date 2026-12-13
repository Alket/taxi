import { NextResponse } from "next/server"
import { z } from "zod"

import { requireAdmin, requireStaffSession } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { serializeZone } from "@/lib/pricing-admin"
import type { VehicleType } from "@/lib/types"
import { VEHICLE_TYPE_VALUES } from "@/lib/vehicles"

const VEHICLE_TYPES: VehicleType[] = [...VEHICLE_TYPE_VALUES]

const createZoneSchema = z.object({
  name: z.string().trim().min(1).max(200),
  sedanPrice: z.coerce.number().finite().positive().max(999999),
  minivanPrice: z.coerce.number().finite().positive().max(999999),
})

export async function GET(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const zones = await prisma.zone.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
    },
  })

  return NextResponse.json({ zones: zones.map(serializeZone) })
}

export async function POST(request: Request) {
  const denied = await requireAdmin(
    "Your account cannot create zones. Ask an admin.",
  )
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const parsed = createZoneSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Zone name, Sedan price, and Minivan price are required." },
      { status: 400 },
    )
  }

  const pricesByVehicle: Record<VehicleType, number> = {
    sedan: Number(parsed.data.sedanPrice.toFixed(2)),
    minivan: Number(parsed.data.minivanPrice.toFixed(2)),
  }

  try {
    const zone = await prisma.$transaction(async (tx) => {
      const created = await tx.zone.create({
        data: { name: parsed.data.name },
        select: { id: true, name: true },
      })

      await tx.pricingRule.createMany({
        data: VEHICLE_TYPES.map((vehicleType) => {
          const fare = pricesByVehicle[vehicleType]
          return {
            zoneId: created.id,
            vehicleType,
            baseFare: fare,
            perKmRate: 1,
            minFare: fare,
            currency: "EUR",
          }
        }),
      })

      return created
    })

    return NextResponse.json({ zone: serializeZone(zone) }, { status: 201 })
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === "P2002") {
      return NextResponse.json(
        { error: "A zone with that name already exists." },
        { status: 409 },
      )
    }
    console.error("[admin/zones] create failed:", err)
    return NextResponse.json(
      { error: "Could not create zone." },
      { status: 500 },
    )
  }
}
