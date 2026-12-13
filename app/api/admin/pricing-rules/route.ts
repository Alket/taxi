import { NextResponse } from "next/server"
import { z } from "zod"

import { requireAdmin, requireCanDelete, requireStaffSession } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { serializePricingRule } from "@/lib/pricing-admin"
import { syncZonePricesToCms } from "@/lib/pricing-cms-sync"
import { vehicleTypeSchema } from "@/lib/vehicles"

const positiveMoney = z.coerce.number().positive()

const createRuleSchema = z.object({
  zoneId: z.string().min(1),
  vehicleType: vehicleTypeSchema,
  baseFare: positiveMoney,
  perKmRate: positiveMoney.optional(),
  minFare: positiveMoney.optional(),
})

const updateRuleSchema = z.object({
  id: z.string().min(1),
  baseFare: positiveMoney.optional(),
  perKmRate: positiveMoney.optional(),
  minFare: positiveMoney.optional(),
})

export async function GET(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error

  const { searchParams } = new URL(request.url)
  const zoneId = searchParams.get("zoneId")

  const rules = await prisma.pricingRule.findMany({
    where: zoneId && zoneId !== "all" ? { zoneId } : undefined,
    include: {
      zone: {
        select: { name: true },
      },
    },
    orderBy: [{ zone: { name: "asc" } }, { vehicleType: "asc" }],
  })

  return NextResponse.json({
    rules: rules.map(serializePricingRule),
  })
}

export async function POST(request: Request) {
  const denied = await requireAdmin(
    "Your account cannot create pricing rules. Ask an admin.",
  )
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const parsed = createRuleSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pricing rule payload." },
      { status: 400 },
    )
  }

  const rule = await prisma.pricingRule.create({
    data: {
      zoneId: parsed.data.zoneId,
      vehicleType: parsed.data.vehicleType,
      baseFare: parsed.data.baseFare,
      perKmRate: parsed.data.perKmRate ?? 1,
      minFare: parsed.data.minFare ?? parsed.data.baseFare,
    },
    include: {
      zone: {
        select: { name: true },
      },
    },
  })

  const sync = await syncZonePricesToCms(rule.zoneId).catch((err) => {
    console.warn("[pricing-sync] failed after rule create:", err)
    return null
  })

  return NextResponse.json(
    { rule: serializePricingRule(rule), sync },
    { status: 201 },
  )
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(
    "Your account cannot edit pricing rules. Ask an admin.",
  )
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const parsed = updateRuleSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pricing rule payload." },
      { status: 400 },
    )
  }

  const { id, ...rawData } = parsed.data
  const data = {
    ...rawData,
    ...(rawData.baseFare !== undefined && rawData.minFare === undefined
      ? { minFare: rawData.baseFare }
      : {}),
  }

  const existing = await prisma.pricingRule.findUnique({ where: { id } })
  if (!existing) {
    return NextResponse.json({ error: "Pricing rule not found." }, { status: 404 })
  }

  const rule = await prisma.pricingRule.update({
    where: { id },
    data,
    include: {
      zone: {
        select: { name: true },
      },
    },
  })

  const sync = await syncZonePricesToCms(rule.zoneId).catch((err) => {
    console.warn("[pricing-sync] failed after rule update:", err)
    return null
  })

  return NextResponse.json({ rule: serializePricingRule(rule), sync })
}

export async function DELETE(request: Request) {
  const denied = await requireCanDelete()
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const id = typeof body.id === "string" ? body.id : ""
  if (!id) {
    return NextResponse.json({ error: "Rule id is required." }, { status: 400 })
  }

  const existing = await prisma.pricingRule.findUnique({ where: { id } })
  if (!existing) {
    return NextResponse.json({ error: "Pricing rule not found." }, { status: 404 })
  }

  await prisma.pricingRule.delete({ where: { id } })
  const sync = await syncZonePricesToCms(existing.zoneId).catch((err) => {
    console.warn("[pricing-sync] failed after rule delete:", err)
    return null
  })
  return NextResponse.json({ ok: true, sync })
}

