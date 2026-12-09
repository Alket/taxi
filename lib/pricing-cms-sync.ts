import { prisma } from "@/lib/db"
import {
  isDestinationDocumentV2,
  parseDestinationDocument,
  serializeDestinationDocument,
} from "@/lib/destination-document"
import { DESTINATION_SLUG_ALIASES } from "@/lib/destinations"
import { LOCALES } from "@/lib/i18n/locales"
import { parseSections } from "@/lib/page-content-shared"
import { invalidatePriceSnapshotsCache } from "@/lib/price-placeholders"
import {
  parseTransferDocument,
  serializeTransferDocument,
} from "@/lib/transfers/cms"

async function loadVehiclePolicy(): Promise<{
  sedanEnabled: boolean
  minivanEnabled: boolean
}> {
  try {
    const row = await prisma.settings.findUnique({
      where: { id: "default" },
      select: { sedanEnabled: true, minivanEnabled: true },
    })
    return {
      sedanEnabled: row?.sedanEnabled ?? true,
      minivanEnabled: row?.minivanEnabled ?? true,
    }
  } catch {
    return { sedanEnabled: true, minivanEnabled: true }
  }
}

export type ZoneStartingPrice = {
  zoneId: string
  zoneName: string
  amount: number
  currency: string
  formatted: string
}

export type ZoneCmsSyncResult = {
  zoneId: string
  zoneName: string
  price: ZoneStartingPrice | null
  syncedDestinationSlugs: string[]
  syncedDestinationRows: number
  syncedTransferSlugs: string[]
  syncedTransferRows: number
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
}

export function formatMoneyShort(amount: number, currency = "EUR"): string {
  const code = (currency || "EUR").trim().toUpperCase()
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `
  const rounded = Math.round(amount * 100) / 100
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2)
  return `${symbol}${formatted}`
}

/** Fold diacritics (`Dhërmi` → `dhermi`, `Sarandë` → `sarande`) to a URL slug. */
export function foldToSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/**
 * Generate all candidate destination/zone slug keys for a `Zone.name`,
 * handling diacritics, parenthetical aliases (e.g. `Korçë (Korça)`), and
 * `DESTINATION_SLUG_ALIASES` (e.g. `sarande` ↔ `saranda`, `vlore` ↔ `vlora`).
 */
export function zoneCandidateSlugKeys(zoneName: string): Set<string> {
  const keys = new Set<string>()
  const addWithAliases = (raw: string) => {
    const slug = foldToSlug(raw)
    if (!slug) return
    keys.add(slug)
    const target = DESTINATION_SLUG_ALIASES[slug]
    if (target) keys.add(target)
    for (const [alias, canonical] of Object.entries(DESTINATION_SLUG_ALIASES)) {
      if (canonical === slug || canonical === target) {
        keys.add(alias)
        keys.add(canonical)
      }
    }
  }

  addWithAliases(zoneName)
  // Strip parentheticals like "Korçë (Korça)" → "Korçë" and also add inside parens.
  const withoutParens = zoneName.replace(/\([^)]*\)/g, " ").trim()
  if (withoutParens) addWithAliases(withoutParens)
  const parenMatches = zoneName.matchAll(/\(([^)]+)\)/g)
  for (const match of parenMatches) {
    if (match[1]) addWithAliases(match[1])
  }

  return keys
}

function pickStartingRule(
  rules: Array<{
    vehicleType: string
    baseFare: unknown
    minFare?: unknown
    currency: string
    active: boolean
  }>,
  policy: { sedanEnabled: boolean; minivanEnabled: boolean },
): { amount: number; currency: string } | null {
  const activeRules = rules
    .filter((r) => r.active)
    .map((r) => {
      const base = Number(r.baseFare)
      const min = Number(r.minFare ?? 0)
      const effective = Number(
        Math.max(
          Number.isFinite(base) ? base : 0,
          Number.isFinite(min) ? min : 0,
        ).toFixed(2),
      )
      return {
        vehicleType: r.vehicleType,
        amount: effective,
        currency: (r.currency || "EUR").trim().toUpperCase(),
      }
    })
    .filter((r) => Number.isFinite(r.amount) && r.amount > 0)

  if (activeRules.length === 0) return null

  const enabledRules = activeRules.filter(
    (r) =>
      (r.vehicleType === "sedan" && policy.sedanEnabled) ||
      (r.vehicleType === "minivan" && policy.minivanEnabled),
  )
  const pool = enabledRules.length > 0 ? enabledRules : activeRules
  pool.sort((a, b) => a.amount - b.amount)
  return { amount: pool[0].amount, currency: pool[0].currency }
}

/**
 * Update the currency amount inside localized price strings such as a
 * highlighted transfer comparison row (`"Fixed €150 quote"` → `"Fixed €130 quote"`)
 * or destination transfer link anchor (`"Book Tirana Airport to Durrës Transfer (€50)"`
 * → `"Book Tirana Airport to Durrës Transfer (€55)"`), preserving the wording
 * across all 7 languages.
 */
export function replaceEmbeddedPrice(
  text: string,
  formattedPrice: string,
): string {
  if (!text) return text
  // Matches €150, € 150.00, $150, £150
  if (/[€$£]\s*\d+(?:[.,]\d{1,2})?/.test(text)) {
    return text.replace(
      /[€$£]\s*\d+(?:[.,]\d{1,2})?/,
      () => formattedPrice,
    )
  }
  // Matches 150€, 150 €, 150 EUR
  if (/\d+(?:[.,]\d{1,2})?\s*(?:€|EUR\b)/i.test(text)) {
    return text.replace(
      /\d+(?:[.,]\d{1,2})?\s*(?:€|EUR\b)/i,
      () => formattedPrice,
    )
  }
  return text
}

/** Backwards-compatible alias for transfer comparison table rows. */
export const updateHighlightedPriceClarity = replaceEmbeddedPrice

/** Resolve the live starting price for a single zone. */
export async function resolveZoneStartingPrice(
  zoneId: string,
): Promise<ZoneStartingPrice | null> {
  const [zone, policy] = await Promise.all([
    prisma.zone.findUnique({
      where: { id: zoneId },
      include: {
        pricingRules: {
          where: { active: true },
          select: {
            vehicleType: true,
            baseFare: true,
            minFare: true,
            currency: true,
            active: true,
          },
        },
      },
    }),
    loadVehiclePolicy(),
  ])

  if (!zone || !zone.active) return null
  const picked = pickStartingRule(zone.pricingRules, policy)
  if (!picked) return null

  return {
    zoneId: zone.id,
    zoneName: zone.name,
    amount: picked.amount,
    currency: picked.currency,
    formatted: formatMoneyShort(picked.amount, picked.currency),
  }
}

/**
 * Load all active zones' live starting prices keyed by every candidate slug
 * (used by read paths like `resolveDestinationCards` & `listAdminTransfers`).
 */
export async function loadLiveZonePricesBySlug(): Promise<
  Map<string, ZoneStartingPrice>
> {
  const map = new Map<string, ZoneStartingPrice>()
  try {
    const [zones, policy] = await Promise.all([
      prisma.zone.findMany({
        where: { active: true },
        include: {
          pricingRules: {
            where: { active: true },
            select: {
              vehicleType: true,
              baseFare: true,
              currency: true,
              active: true,
            },
          },
        },
      }),
      loadVehiclePolicy(),
    ])

    for (const zone of zones) {
      const picked = pickStartingRule(zone.pricingRules, policy)
      if (!picked) continue
      const entry: ZoneStartingPrice = {
        zoneId: zone.id,
        zoneName: zone.name,
        amount: picked.amount,
        currency: picked.currency,
        formatted: formatMoneyShort(picked.amount, picked.currency),
      }
      for (const key of zoneCandidateSlugKeys(zone.name)) {
        if (!map.has(key)) {
          map.set(key, entry)
        }
      }
    }
  } catch (error) {
    console.warn("[pricing-sync] failed loading live zone prices:", error)
  }
  return map
}

function destinationMatchesZone(
  destId: string,
  title: string,
  candidateKeys: Set<string>,
  linkedDestIds: Set<string>,
): boolean {
  const canonicalId = DESTINATION_SLUG_ALIASES[destId] ?? destId
  if (
    candidateKeys.has(destId) ||
    candidateKeys.has(canonicalId) ||
    linkedDestIds.has(destId) ||
    linkedDestIds.has(canonicalId)
  ) {
    return true
  }
  const titleSlug = foldToSlug(title)
  if (titleSlug && candidateKeys.has(titleSlug)) {
    return true
  }
  return false
}

/**
 * Sync a single Zone's live starting price into:
 * 1) All `/admin/transfers` CMS rows matching this zone (all 7 locales):
 *    updates `seed.catalogPriceEur` and highlighted `comparisonTable` price text.
 * 2) All `/admin/pages` Destination CMS rows matching this zone (all 7 locales):
 *    updates `meta.priceFrom` and `meta.priceCurrency` (v2 and legacy sections).
 * 3) Revalidates Next.js caches and notifies IndexNow for updated public URLs.
 */
export async function syncZonePricesToCms(
  zoneId: string,
  options?: { skipRevalidate?: boolean },
): Promise<ZoneCmsSyncResult | null> {
  invalidatePriceSnapshotsCache()
  const zone = await prisma.zone.findUnique({
    where: { id: zoneId },
    select: { id: true, name: true, active: true },
  })
  if (!zone) return null

  const price = await resolveZoneStartingPrice(zone.id)
  if (!price) {
    return {
      zoneId: zone.id,
      zoneName: zone.name,
      price: null,
      syncedDestinationSlugs: [],
      syncedDestinationRows: 0,
      syncedTransferSlugs: [],
      syncedTransferRows: 0,
    }
  }

  const candidateKeys = zoneCandidateSlugKeys(zone.name)
  const linkedDestinationIds = new Set<string>()
  const syncedTransferSlugs = new Set<string>()
  let syncedTransferRows = 0

  // 1) Sync all transfer rows (all locales) linked to this zone.
  const transferRows = await prisma.pageContent.findMany({
    where: { slug: { startsWith: "transfers/" } },
  })

  for (const row of transferRows) {
    const routeSlug = row.slug.slice("transfers/".length)
    if (!routeSlug) continue
    const doc = parseTransferDocument(row.sections, routeSlug)
    if (!doc) continue

    const rowZoneKey = foldToSlug(doc.seed.zoneName || "")
    const rowDestId = foldToSlug(doc.seed.destinationId || "")
    const matches = rowZoneKey
      ? candidateKeys.has(rowZoneKey)
      : Boolean(rowDestId && candidateKeys.has(rowDestId))

    if (!matches) continue
    if (rowDestId) linkedDestinationIds.add(rowDestId)

    const nextComparisonTable = doc.seed.comparisonTable.map((item) =>
      item.highlight
        ? {
            ...item,
            priceClarity: updateHighlightedPriceClarity(
              item.priceClarity,
              price.formatted,
            ),
          }
        : item,
    )

    const priceChanged = doc.seed.catalogPriceEur !== price.amount
    const tableChanged = nextComparisonTable.some(
      (item, idx) =>
        item.priceClarity !== doc.seed.comparisonTable[idx]?.priceClarity,
    )

    if (!priceChanged && !tableChanged) continue

    const nextDoc = serializeTransferDocument(
      {
        ...doc.seed,
        catalogPriceEur: price.amount,
        comparisonTable: nextComparisonTable,
      },
      doc.flags,
    )

    await prisma.pageContent.update({
      where: { id: row.id },
      data: { sections: nextDoc },
    })
    syncedTransferSlugs.add(routeSlug)
    syncedTransferRows += 1
  }

  // 2) Sync all destination rows (all locales) matching this zone.
  const destinationRows = await prisma.pageContent.findMany({
    where: { slug: { startsWith: "destinations/" } },
  })

  const syncedDestinationSlugs = new Set<string>()
  let syncedDestinationRows = 0

  for (const row of destinationRows) {
    const destId = row.slug.slice("destinations/".length)
    if (!destId) continue

    if (
      !destinationMatchesZone(
        destId,
        row.title,
        candidateKeys,
        linkedDestinationIds,
      )
    ) {
      continue
    }

    if (isDestinationDocumentV2(row.sections)) {
      const parsed = parseDestinationDocument(row.sections, {
        id: destId,
        title: row.title,
        description: row.description,
        ogImage: row.ogImage,
        updatedAt: row.updatedAt.toISOString(),
      })

      const nextTransferLinkAnchor = replaceEmbeddedPrice(
        parsed.meta.transferLinkAnchor,
        price.formatted,
      )

      if (
        parsed.meta.priceFrom === price.formatted &&
        parsed.meta.priceCurrency === price.currency &&
        parsed.meta.transferLinkAnchor === nextTransferLinkAnchor
      ) {
        continue
      }

      const nextDoc = serializeDestinationDocument({
        ...parsed,
        meta: {
          ...parsed.meta,
          priceFrom: price.formatted,
          priceCurrency: price.currency,
          transferLinkAnchor: nextTransferLinkAnchor,
        },
      })

      await prisma.pageContent.update({
        where: { id: row.id },
        data: { sections: nextDoc },
      })
      syncedDestinationSlugs.add(destId)
      syncedDestinationRows += 1
    } else {
      const sections = parseSections(row.sections)
      let changed = false
      const nextSections = sections.map((sec) => {
        if (sec.key === "priceFrom" && sec.body !== price.formatted) {
          changed = true
          return { ...sec, body: price.formatted }
        }
        return sec
      })
      if (!changed) continue

      await prisma.pageContent.update({
        where: { id: row.id },
        data: { sections: nextSections },
      })
      syncedDestinationSlugs.add(destId)
      syncedDestinationRows += 1
    }
  }

  // 3) Revalidate caches & notify IndexNow.
  const destList = [...syncedDestinationSlugs]
  const transferList = [...syncedTransferSlugs]

  if (!options?.skipRevalidate) {
    const [{ revalidatePath }, { revalidateAllLocales }, { notifyIndexNowPaths }] =
      await Promise.all([
        import("next/cache"),
        import("@/lib/revalidate-locales"),
        import("@/lib/indexnow"),
      ])
    // Always revalidate blog routes so posts using {{price:<zone>}} refresh too.
    revalidateAllLocales("/blog")
    revalidatePath("/blog/[slug]", "page")

    const notifyPaths: string[] = []
    if (destList.length > 0) {
      revalidateAllLocales("/")
      revalidateAllLocales("/destinations")
      revalidatePath("/destinations/[slug]", "page")
      revalidatePath("/admin/pages")
      notifyPaths.push("/", "/destinations")
      for (const slug of destList) {
        revalidateAllLocales(`/destinations/${slug}`)
        notifyPaths.push(`/destinations/${slug}`)
      }
    }
    if (transferList.length > 0) {
      revalidateAllLocales("/transfers")
      revalidatePath("/transfers/[slug]", "page")
      revalidatePath("/admin/transfers")
      for (const slug of transferList) {
        revalidateAllLocales(`/transfers/${slug}`)
        revalidatePath(`/admin/transfers/${slug}`)
        notifyPaths.push(`/transfers/${slug}`)
      }
    }
    if (notifyPaths.length > 0) {
      notifyIndexNowPaths(notifyPaths, LOCALES)
    }
  }

  return {
    zoneId: zone.id,
    zoneName: zone.name,
    price,
    syncedDestinationSlugs: destList,
    syncedDestinationRows,
    syncedTransferSlugs: transferList,
    syncedTransferRows,
  }
}

/** Sync every active zone's pricing to all matching Destination and Transfer CMS rows. */
export async function syncAllZonePricesToCms(): Promise<ZoneCmsSyncResult[]> {
  const zones = await prisma.zone.findMany({
    where: { active: true },
    select: { id: true },
    orderBy: { name: "asc" },
  })

  const results: ZoneCmsSyncResult[] = []
  for (const zone of zones) {
    const result = await syncZonePricesToCms(zone.id, { skipRevalidate: true })
    if (result) results.push(result)
  }

  const changedDestSlugs = new Set<string>()
  const changedTransferSlugs = new Set<string>()
  for (const r of results) {
    for (const s of r.syncedDestinationSlugs) changedDestSlugs.add(s)
    for (const s of r.syncedTransferSlugs) changedTransferSlugs.add(s)
  }

  if (changedDestSlugs.size > 0 || changedTransferSlugs.size > 0) {
    const [{ revalidatePath }, { revalidateAllLocales }, { notifyIndexNowPaths }] =
      await Promise.all([
        import("next/cache"),
        import("@/lib/revalidate-locales"),
        import("@/lib/indexnow"),
      ])
    revalidateAllLocales("/")
    revalidateAllLocales("/destinations")
    revalidateAllLocales("/transfers")
    revalidateAllLocales("/blog")
    revalidatePath("/destinations/[slug]", "page")
    revalidatePath("/transfers/[slug]", "page")
    revalidatePath("/blog/[slug]", "page")
    revalidatePath("/admin/pages")
    revalidatePath("/admin/transfers")

    const notifyPaths: string[] = []
    if (changedDestSlugs.size > 0) {
      notifyPaths.push("/", "/destinations")
      for (const slug of changedDestSlugs) {
        revalidateAllLocales(`/destinations/${slug}`)
        notifyPaths.push(`/destinations/${slug}`)
      }
    }
    for (const slug of changedTransferSlugs) {
      revalidateAllLocales(`/transfers/${slug}`)
      notifyPaths.push(`/transfers/${slug}`)
    }
    if (notifyPaths.length > 0) {
      notifyIndexNowPaths(notifyPaths, LOCALES)
    }
  }

  return results
}
