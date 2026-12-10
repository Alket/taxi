import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { z } from "zod"

import { requireAdmin, requireCanDelete, requireStaffSession } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { serializeSeasonalPrice } from "@/lib/pricing-admin"
import type { VehicleType } from "@/lib/types"
import { vehicleTypeSchema } from "@/lib/vehicles"

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_SEASONAL_PRICE = 99_999.99

function isValidIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  if (!y || !m || !d) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  )
}

const isoDateSchema = z
  .string()
  .trim()
  .max(10)
  .refine(isValidIsoDate, "Use a valid date (YYYY-MM-DD).")

const positiveMoney = z.coerce
  .number()
  .finite("Price must be a valid number.")
  .positive("Price must be greater than zero.")
  .max(MAX_SEASONAL_PRICE, `Price cannot exceed €${MAX_SEASONAL_PRICE}.`)
  .transform((v) => Number(v.toFixed(2)))

const createSingleSchema = z.object({
  zoneId: z.string().trim().min(1).max(64),
  vehicleType: vehicleTypeSchema,
  name: z.string().trim().min(1, "Season name is required.").max(80),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  price: positiveMoney,
  active: z.boolean().optional().default(true),
})

const createBatchSchema = z.object({
  zoneId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1, "Season name is required.").max(80),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  active: z.boolean().optional().default(true),
  entries: z
    .array(
      z.object({
        vehicleType: vehicleTypeSchema,
        price: positiveMoney,
      }),
    )
    .min(1, "Enter at least one vehicle price.")
    .max(10),
})

const updateSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80).optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  price: positiveMoney.optional(),
  active: z.boolean().optional(),
})

class OverlapConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "OverlapConflictError"
  }
}

class NotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "NotFoundError"
  }
}

class BadRangeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BadRangeError"
  }
}

async function lockZoneRow(tx: Prisma.TransactionClient, zoneId: string) {
  const locked = await tx.$queryRaw<{ id: string; name: string }[]>`
    SELECT "id", "name" FROM "Zone" WHERE "id" = ${zoneId} FOR UPDATE
  `
  return locked[0] ?? null
}

async function findOverlapTx(
  tx: Prisma.TransactionClient,
  params: {
    zoneId: string
    vehicleType: VehicleType
    startDate: string
    endDate: string
    excludeId?: string
  },
) {
  return tx.zoneSeasonalPrice.findFirst({
    where: {
      zoneId: params.zoneId,
      vehicleType: params.vehicleType,
      active: true,
      startDate: { lte: params.endDate },
      endDate: { gte: params.startDate },
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
    },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      vehicleType: true,
    },
  })
}

export async function GET(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const { searchParams } = new URL(request.url)
  const zoneId = searchParams.get("zoneId")?.trim()

  const rows = await prisma.zoneSeasonalPrice.findMany({
    where: zoneId && zoneId !== "all" ? { zoneId } : undefined,
    include: {
      zone: {
        select: { name: true },
      },
    },
    orderBy: [
      { zone: { name: "asc" } },
      { startDate: "asc" },
      { vehicleType: "asc" },
    ],
  })

  return NextResponse.json({
    seasonalPrices: rows.map(serializeSeasonalPrice),
  })
}

export async function POST(request: Request) {
  const denied = await requireAdmin(
    "Your account cannot create seasonal pricing rules. Ask an admin.",
    request,
  )
  if (denied) return denied

  const body = await request.json().catch(() => ({}))

  let zoneId: string
  let name: string
  let startDate: string
  let endDate: string
  let active: boolean
  let entries: { vehicleType: VehicleType; price: number }[]

  if (Array.isArray((body as { entries?: unknown }).entries)) {
    const parsed = createBatchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Invalid seasonal pricing payload.",
        },
        { status: 400 },
      )
    }
    ;({ zoneId, name, startDate, endDate, active, entries } = parsed.data)
  } else {
    const parsed = createSingleSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Invalid seasonal pricing payload.",
        },
        { status: 400 },
      )
    }
    ;({ zoneId, name, startDate, endDate, active } = parsed.data)
    entries = [{ vehicleType: parsed.data.vehicleType, price: parsed.data.price }]
  }

  if (startDate > endDate) {
    return NextResponse.json(
      { error: "End date must be on or after start date." },
      { status: 400 },
    )
  }

  const seenVehicles = new Set<VehicleType>()
  for (const entry of entries) {
    if (seenVehicles.has(entry.vehicleType)) {
      return NextResponse.json(
        { error: `Duplicate vehicle type "${entry.vehicleType}" in request.` },
        { status: 400 },
      )
    }
    seenVehicles.add(entry.vehicleType)
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Row-level lock on the parent Zone serializes concurrent seasonal edits
      // for the same zone so overlapping active ranges cannot race past validation.
      const zone = await lockZoneRow(tx, zoneId)
      if (!zone) {
        throw new NotFoundError("Zone not found.")
      }

      if (active) {
        for (const entry of entries) {
          const conflict = await findOverlapTx(tx, {
            zoneId,
            vehicleType: entry.vehicleType,
            startDate,
            endDate,
          })
          if (conflict) {
            throw new OverlapConflictError(
              `Overlaps existing active season "${conflict.name}" (${conflict.startDate} – ${conflict.endDate}) for ${zone.name} (${entry.vehicleType}).`,
            )
          }
        }
      }

      const rows = []
      for (const entry of entries) {
        rows.push(
          await tx.zoneSeasonalPrice.create({
            data: {
              zoneId,
              vehicleType: entry.vehicleType,
              name,
              startDate,
              endDate,
              price: entry.price,
              active,
            },
            include: {
              zone: {
                select: { name: true },
              },
            },
          }),
        )
      }
      return rows
    })

    const serialized = created.map(serializeSeasonalPrice)
    return NextResponse.json(
      {
        seasonalPrice: serialized[0],
        seasonalPrices: serialized,
      },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }
    if (error instanceof OverlapConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    console.error("[seasonal-prices] create failed:", error)
    return NextResponse.json(
      { error: "Could not create seasonal pricing rule." },
      { status: 500 },
    )
  }
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(
    "Your account cannot edit seasonal pricing rules. Ask an admin.",
    request,
  )
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid seasonal pricing update payload.",
      },
      { status: 400 },
    )
  }

  const { id, ...updates } = parsed.data

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.zoneSeasonalPrice.findUnique({
        where: { id },
        select: {
          id: true,
          zoneId: true,
          vehicleType: true,
          startDate: true,
          endDate: true,
          active: true,
        },
      })
      if (!existing) {
        throw new NotFoundError("Seasonal pricing rule not found.")
      }

      const zone = await lockZoneRow(tx, existing.zoneId)
      if (!zone) {
        throw new NotFoundError("Zone not found.")
      }

      // Re-read inside lock so concurrent edits cannot slip past range checks.
      const current = await tx.zoneSeasonalPrice.findUnique({ where: { id } })
      if (!current) {
        throw new NotFoundError("Seasonal pricing rule not found.")
      }

      const nextStart = updates.startDate ?? current.startDate
      const nextEnd = updates.endDate ?? current.endDate
      const nextActive = updates.active ?? current.active

      if (nextStart > nextEnd) {
        throw new BadRangeError("End date must be on or after start date.")
      }

      if (nextActive) {
        const conflict = await findOverlapTx(tx, {
          zoneId: current.zoneId,
          vehicleType: current.vehicleType,
          startDate: nextStart,
          endDate: nextEnd,
          excludeId: current.id,
        })
        if (conflict) {
          throw new OverlapConflictError(
            `Overlaps existing active season "${conflict.name}" (${conflict.startDate} – ${conflict.endDate}) for ${zone.name} (${current.vehicleType}).`,
          )
        }
      }

      return tx.zoneSeasonalPrice.update({
        where: { id },
        data: updates,
        include: {
          zone: {
            select: { name: true },
          },
        },
      })
    })

    return NextResponse.json({
      seasonalPrice: serializeSeasonalPrice(updated),
    })
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }
    if (error instanceof BadRangeError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    if (error instanceof OverlapConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    console.error("[seasonal-prices] update failed:", error)
    return NextResponse.json(
      { error: "Could not update seasonal pricing rule." },
      { status: 500 },
    )
  }
}

export async function DELETE(request: Request) {
  const denied = await requireCanDelete()
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const id = typeof body.id === "string" ? body.id.trim() : ""
  if (!id || id.length > 64) {
    return NextResponse.json(
      { error: "Seasonal rule id is required." },
      { status: 400 },
    )
  }

  try {
    const existing = await prisma.zoneSeasonalPrice.findUnique({
      where: { id },
      select: { id: true },
    })
    if (!existing) {
      return NextResponse.json(
        { error: "Seasonal pricing rule not found." },
        { status: 404 },
      )
    }

    await prisma.zoneSeasonalPrice.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[seasonal-prices] delete failed:", error)
    return NextResponse.json(
      { error: "Could not delete seasonal pricing rule." },
      { status: 500 },
    )
  }
}
