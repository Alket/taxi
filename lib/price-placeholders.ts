import { prisma } from "@/lib/db"
import type { BlogBlock, BlogPost } from "@/lib/blog/types"
import type {
  DestinationDocument,
  DestinationSection,
} from "@/lib/destination-document"
import { DESTINATION_SLUG_ALIASES } from "@/lib/destinations"
import type { TransferRoute } from "@/lib/transfers/routes"

export type ZonePriceSnapshot = {
  zoneId: string
  zoneName: string
  currency: string
  /** Lowest active enabled vehicle fare (matches "Price from"). */
  price: string
  priceAmount: number
  sedanPrice: string | null
  sedanAmount: number | null
  minivanPrice: string | null
  minivanAmount: number | null
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
}

const SNAPSHOT_CACHE_TTL_MS = 15_000
let cachedSnapshots: {
  value: Map<string, ZonePriceSnapshot>
  expiresAt: number
} | null = null

/** Clear the short-lived price snapshot cache (called on pricing/settings edits). */
export function invalidatePriceSnapshotsCache(): void {
  cachedSnapshots = null
}

function formatMoney(amount: number, currency = "EUR"): string {
  const code = (currency || "EUR").trim().toUpperCase()
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `
  const rounded = Math.round(amount * 100) / 100
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2)
  return `${symbol}${formatted}`
}

function foldSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function candidateKeysForZone(zoneName: string): Set<string> {
  const keys = new Set<string>()
  const addWithAliases = (raw: string) => {
    const slug = foldSlug(raw)
    if (!slug) return
    keys.add(slug)
    const canonical = DESTINATION_SLUG_ALIASES[slug]
    if (canonical) keys.add(canonical)
    for (const [alias, target] of Object.entries(DESTINATION_SLUG_ALIASES)) {
      if (target === slug || target === canonical) {
        keys.add(alias)
        keys.add(target)
      }
    }
  }

  addWithAliases(zoneName)
  const withoutParens = zoneName.replace(/\([^)]*\)/g, " ").trim()
  if (withoutParens) addWithAliases(withoutParens)
  for (const match of zoneName.matchAll(/\(([^)]+)\)/g)) {
    if (match[1]) addWithAliases(match[1])
  }
  return keys
}

function effectiveRuleAmount(baseFare: unknown, minFare: unknown): number {
  const base = Number(baseFare)
  const min = Number(minFare ?? 0)
  return Number(
    Math.max(
      Number.isFinite(base) ? base : 0,
      Number.isFinite(min) ? min : 0,
    ).toFixed(2),
  )
}

/**
 * Load all active zones' live starting, sedan, and minivan prices into a map
 * keyed by every normalized zone/destination slug (cached 15s in memory).
 */
export async function loadLiveZonePriceSnapshots(): Promise<
  Map<string, ZonePriceSnapshot>
> {
  const now = Date.now()
  if (cachedSnapshots && cachedSnapshots.expiresAt > now) {
    return cachedSnapshots.value
  }

  const map = new Map<string, ZonePriceSnapshot>()
  try {
    const [zones, settings] = await Promise.all([
      prisma.zone.findMany({
        where: { active: true },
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
      prisma.settings
        .findUnique({
          where: { id: "default" },
          select: { sedanEnabled: true, minivanEnabled: true },
        })
        .catch(() => null),
    ])

    const sedanEnabled = settings?.sedanEnabled ?? true
    const minivanEnabled = settings?.minivanEnabled ?? true

    for (const zone of zones) {
      let sedanAmount: number | null = null
      let sedanCurrency = "EUR"
      let minivanAmount: number | null = null
      let minivanCurrency = "EUR"

      for (const rule of zone.pricingRules) {
        if (!rule.active) continue
        const amount = effectiveRuleAmount(rule.baseFare, rule.minFare)
        if (!(amount > 0)) continue
        const currency = (rule.currency || "EUR").trim().toUpperCase()
        if (rule.vehicleType === "sedan") {
          sedanAmount = amount
          sedanCurrency = currency
        } else if (rule.vehicleType === "minivan") {
          minivanAmount = amount
          minivanCurrency = currency
        }
      }

      const candidates: Array<{ amount: number; currency: string }> = []
      if (sedanEnabled && sedanAmount != null) {
        candidates.push({ amount: sedanAmount, currency: sedanCurrency })
      }
      if (minivanEnabled && minivanAmount != null) {
        candidates.push({ amount: minivanAmount, currency: minivanCurrency })
      }
      if (candidates.length === 0) {
        if (sedanAmount != null) {
          candidates.push({ amount: sedanAmount, currency: sedanCurrency })
        }
        if (minivanAmount != null) {
          candidates.push({ amount: minivanAmount, currency: minivanCurrency })
        }
      }
      if (candidates.length === 0) continue

      candidates.sort((a, b) => a.amount - b.amount)
      const starting = candidates[0]

      const snapshot: ZonePriceSnapshot = {
        zoneId: zone.id,
        zoneName: zone.name,
        currency: starting.currency,
        price: formatMoney(starting.amount, starting.currency),
        priceAmount: starting.amount,
        sedanPrice:
          sedanAmount != null ? formatMoney(sedanAmount, sedanCurrency) : null,
        sedanAmount,
        minivanPrice:
          minivanAmount != null
            ? formatMoney(minivanAmount, minivanCurrency)
            : null,
        minivanAmount,
      }

      for (const key of candidateKeysForZone(zone.name)) {
        if (!map.has(key)) {
          map.set(key, snapshot)
        }
      }
    }
  } catch (error) {
    console.warn("[price-placeholders] failed loading zone snapshots:", error)
  }

  cachedSnapshots = {
    value: map,
    expiresAt: now + SNAPSHOT_CACHE_TTL_MS,
  }
  return map
}

const PLACEHOLDER_RE =
  /\{\{\s*(price|priceFrom|sedanPrice|minivanPrice|priceRange)(?:\s*:\s*([a-zA-Z0-9_,-]+))?\s*\}\}/gi

/**
 * Replace live price placeholders in text:
 * - Current page's zone: `{{price}}`, `{{priceFrom}}`, `{{sedanPrice}}`, `{{minivanPrice}}`
 * - Any specific zone (great for blog posts): `{{price:durres}}`, `{{sedanPrice:sarande}}`, `{{minivanPrice:tirana}}`
 * - Sorted min–max range across 2+ zones: `{{priceRange:sarande,ksamil}}`
 *
 * Leaves unknown zone tokens untouched instead of emitting blank/undefined.
 */
export function interpolatePricePlaceholders(
  text: string,
  snapshots: Map<string, ZonePriceSnapshot>,
  defaultZoneKey?: string | null,
): string {
  if (!text || !text.includes("{{")) return text

  const defaultSlug = defaultZoneKey ? foldSlug(defaultZoneKey) : ""

  return text.replace(
    PLACEHOLDER_RE,
    (fullMatch, rawKind: string, rawZone?: string) => {
      const kind = rawKind.toLowerCase()

      if (kind === "pricerange") {
        if (!rawZone) return fullMatch
        const zoneSlugs = rawZone
          .split(",")
          .map((s) => foldSlug(s))
          .filter(Boolean)
        const matched = zoneSlugs
          .map((s) => snapshots.get(s))
          .filter((s): s is ZonePriceSnapshot => Boolean(s))
        if (matched.length === 0) return fullMatch
        matched.sort((a, b) => a.priceAmount - b.priceAmount)
        const low = matched[0]
        const high = matched[matched.length - 1]
        return low.priceAmount === high.priceAmount
          ? low.price
          : `${low.price}–${high.price}`
      }

      const lookupKey = rawZone ? foldSlug(rawZone) : defaultSlug
      if (!lookupKey) return fullMatch
      const snap = snapshots.get(lookupKey)
      if (!snap) return fullMatch

      if (kind === "sedanprice") return snap.sedanPrice ?? snap.price
      if (kind === "minivanprice") return snap.minivanPrice ?? snap.price
      return snap.price
    },
  )
}

/** Interpolate all user-visible text fields of a DestinationDocument (never URLs/slugs/IDs). */
export function interpolateDestinationDocument(
  doc: DestinationDocument,
  snapshots: Map<string, ZonePriceSnapshot>,
  defaultZoneKey?: string | null,
): DestinationDocument {
  const zoneKey = defaultZoneKey || doc.meta.slug
  const sub = (value: string) =>
    interpolatePricePlaceholders(value, snapshots, zoneKey)

  const sections: DestinationSection[] = doc.sections.map((section) => {
    switch (section.type) {
      case "hero":
        return {
          ...section,
          heading: sub(section.heading),
          ...(section.body !== undefined ? { body: sub(section.body) } : {}),
          alt: sub(section.alt),
        }
      case "route_details":
        return {
          ...section,
          heading: sub(section.heading),
          distance: sub(section.distance),
          duration: sub(section.duration),
          whyBook: sub(section.whyBook),
        }
      case "attractions_grid":
        return {
          ...section,
          heading: sub(section.heading),
          items: section.items.map((item) => ({
            ...item,
            heading: sub(item.heading),
            body: sub(item.body),
            alt: sub(item.alt),
          })),
        }
      case "more_destinations":
        return {
          ...section,
          heading: sub(section.heading),
        }
      case "faq_accordion":
        return {
          ...section,
          ...(section.heading !== undefined
            ? { heading: sub(section.heading) }
            : {}),
          items: section.items.map((item) => ({
            ...item,
            question: sub(item.question),
            answer: sub(item.answer),
          })),
        }
    }
  })

  return {
    ...doc,
    meta: {
      ...doc.meta,
      title: sub(doc.meta.title),
      description: sub(doc.meta.description),
      badge: sub(doc.meta.badge),
      priceFrom: sub(doc.meta.priceFrom),
      transferLinkAnchor: sub(doc.meta.transferLinkAnchor),
    },
    sections,
  }
}

/** Interpolate all user-visible text fields of a hydrated TransferRoute. */
export function interpolateTransferRoute(
  route: TransferRoute,
  snapshots: Map<string, ZonePriceSnapshot>,
): TransferRoute {
  const zoneKey = route.zoneName || route.destinationId
  const sub = (value: string) =>
    interpolatePricePlaceholders(value, snapshots, zoneKey)

  return {
    ...route,
    travelDescription: sub(route.travelDescription),
    compareHeading: sub(route.compareHeading),
    compareDescription: sub(route.compareDescription),
    comparisonTable: route.comparisonTable.map((row) => ({
      ...row,
      mode: sub(row.mode),
      typicalTime: sub(row.typicalTime),
      changes: sub(row.changes),
      priceClarity: sub(row.priceClarity),
    })),
    routeFaqs: route.routeFaqs.map((faq) => ({
      question: sub(faq.question),
      answer: sub(faq.answer),
    })),
    insights: route.insights?.map((insight) => ({
      title: sub(insight.title),
      body: sub(insight.body),
    })),
  }
}

function interpolateBlogBlock(
  block: BlogBlock,
  snapshots: Map<string, ZonePriceSnapshot>,
  defaultZoneKey?: string | null,
): BlogBlock {
  const sub = (value: string) =>
    interpolatePricePlaceholders(value, snapshots, defaultZoneKey)

  switch (block.type) {
    case "paragraph":
    case "h2":
    case "h3":
      return { ...block, text: sub(block.text) }
    case "image":
      return { ...block, alt: sub(block.alt) }
    case "ul":
    case "ol":
      return { ...block, items: block.items.map(sub) }
    case "callout":
      return {
        ...block,
        ...(block.title !== undefined ? { title: sub(block.title) } : {}),
        text: sub(block.text),
      }
    case "table":
      return {
        ...block,
        ...(block.caption !== undefined ? { caption: sub(block.caption) } : {}),
        headers: block.headers.map(sub),
        rows: block.rows.map((row) => row.map(sub)),
      }
    case "mid_cta":
      return {
        ...block,
        ...(block.eyebrow !== undefined ? { eyebrow: sub(block.eyebrow) } : {}),
        ...(block.heading !== undefined ? { heading: sub(block.heading) } : {}),
        ...(block.text !== undefined ? { text: sub(block.text) } : {}),
        ...(block.primaryLabel !== undefined
          ? { primaryLabel: sub(block.primaryLabel) }
          : {}),
        ...(block.secondaryLabel !== undefined
          ? { secondaryLabel: sub(block.secondaryLabel) }
          : {}),
      }
  }
}

/** Interpolate all user-visible text fields of a BlogPost (never URLs/slugs). */
export function interpolateBlogPost(
  post: BlogPost,
  snapshots: Map<string, ZonePriceSnapshot>,
  defaultZoneKey?: string | null,
): BlogPost {
  // If a blog post links to exactly one destination, also allow bare {{price}}.
  const inferredZone =
    defaultZoneKey ??
    (post.relatedDestinationIds.length === 1
      ? post.relatedDestinationIds[0]
      : null)
  const sub = (value: string) =>
    interpolatePricePlaceholders(value, snapshots, inferredZone)

  return {
    ...post,
    title: sub(post.title),
    seoTitle: sub(post.seoTitle),
    seoDescription: sub(post.seoDescription),
    excerpt: sub(post.excerpt),
    heroImage: {
      ...post.heroImage,
      alt: sub(post.heroImage.alt),
    },
    quickTakeaway: sub(post.quickTakeaway),
    blocks: post.blocks.map((block) =>
      interpolateBlogBlock(block, snapshots, inferredZone),
    ),
    faq: post.faq.map((item) => ({
      question: sub(item.question),
      answer: sub(item.answer),
    })),
  }
}
