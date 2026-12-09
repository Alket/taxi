import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"

import { requireAdmin } from "@/lib/auth"
import { DEFAULT_LOCALE } from "@/lib/i18n/locales"
import { notifyIndexNowPaths } from "@/lib/indexnow"
import { revalidateAllLocales } from "@/lib/revalidate-locales"
import {
  createTransferSeed,
  createTransferSeedFromJson,
  listAdminTransfers,
} from "@/lib/transfers/cms"
import {
  parseTransferSeedJson,
  parseTransferSeedJsonText,
} from "@/lib/transfers/transfer-seed-schema"

const createSchema = z.object({
  destinationName: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(80).optional(),
  zoneName: z.string().trim().max(120).optional(),
  destinationId: z.string().trim().max(60).optional(),
})

function revalidateTransferPaths(routeSlug?: string) {
  revalidateAllLocales("/transfers")
  if (routeSlug) {
    revalidatePath(`/transfers/${routeSlug}`)
    revalidateAllLocales(`/transfers/${routeSlug}`)
  }
  revalidatePath("/admin/transfers")
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied

  const transfers = await listAdminTransfers()
  return NextResponse.json({ transfers })
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const body = await request.json().catch(() => ({}))

  if (
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    (body as { type?: string }).type === "transfer_json"
  ) {
    const rawJson = (body as { json?: unknown }).json
    const overrideSlug =
      typeof (body as { slug?: unknown }).slug === "string"
        ? (body as { slug: string }).slug.trim()
        : undefined
    try {
      const parsedSeed =
        typeof rawJson === "string"
          ? parseTransferSeedJsonText(rawJson)
          : parseTransferSeedJson(rawJson)
      const seed = await createTransferSeedFromJson(parsedSeed, overrideSlug)
      revalidateTransferPaths(seed.slug)
      notifyIndexNowPaths([`/transfers/${seed.slug}`], [DEFAULT_LOCALE])
      return NextResponse.json({ seed }, { status: 201 })
    } catch (error) {
      return NextResponse.json(
        {
          error: (error as Error).message || "Invalid transfer JSON document.",
        },
        { status: 400 },
      )
    }
  }

  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide at least a destination name." },
      { status: 400 },
    )
  }

  try {
    const seed = await createTransferSeed(parsed.data)
    revalidateTransferPaths(seed.slug)
    notifyIndexNowPaths([`/transfers/${seed.slug}`], [DEFAULT_LOCALE])
    return NextResponse.json({ seed }, { status: 201 })
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message || "Could not create transfer." },
      { status: 400 },
    )
  }
}
