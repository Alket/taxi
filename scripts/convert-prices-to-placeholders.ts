/**
 * Safely convert exact standalone transfer fare mentions in Destination and
 * Transfer CMS pages (all locales) into live `{{price}}` placeholders.
 *
 * Defaults to DRY RUN (no DB writes). Pass `--apply` to persist changes.
 * Pass `--also <slug>=<oldAmount>` (repeatable) to also convert a known stale
 * fare amount in prose (e.g. `--also dhermi=160 --also elbasan=60`).
 *
 * Safety rules:
 * - Never touches `€0` (free cancellation / hidden fees).
 * - Never touches price ranges (`€60–€70`, `€150-€180`) or `~€165` estimates.
 * - Never touches non-highlighted rows in transfer `comparisonTable` (bus/taxi).
 * - Never touches Blog posts (multi-city prose should use `{{price:<zone>}}` explicitly).
 *
 * Usage:
 *   npm run pricing:placeholders                       # dry run preview
 *   npm run pricing:placeholders -- --apply            # apply changes
 *   docker compose exec app npm run pricing:placeholders -- --apply
 */
import { prisma } from "@/lib/db"
import {
  isDestinationDocumentV2,
  parseDestinationDocument,
  serializeDestinationDocument,
  type DestinationSection,
} from "@/lib/destination-document"
import {
  loadLiveZonePriceSnapshots,
  type ZonePriceSnapshot,
} from "@/lib/price-placeholders"
import { foldToSlug } from "@/lib/pricing-cms-sync"
import {
  parseTransferDocument,
  serializeTransferDocument,
} from "@/lib/transfers/cms"

function parseArgs(argv: string[]) {
  const apply = argv.includes("--apply")
  const extraBySlug = new Map<string, number[]>()

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--also" && argv[i + 1]) {
      const [rawSlug, rawAmount] = argv[i + 1].split("=")
      const slug = foldToSlug(rawSlug || "")
      const amount = Number(rawAmount)
      if (slug && Number.isFinite(amount) && amount > 0) {
        const list = extraBySlug.get(slug) ?? []
        list.push(amount)
        extraBySlug.set(slug, list)
      }
      i += 1
    }
  }

  return { apply, extraBySlug }
}

/**
 * Replace standalone occurrences of `€<amount>` (or `<amount>€`) with `{{price}}`.
 * Explicitly skips `€0`, ranges (`€60–€70`, `€60-70`), approximate values (`~€165`),
 * and multi-digit superstrings (`€500` when replacing `50`).
 */
function replaceExactFare(
  text: string,
  amounts: number[],
): { text: string; count: number } {
  if (!text) return { text, count: 0 }
  let next = text
  let totalCount = 0

  for (const amount of amounts) {
    if (!(amount > 0)) continue
    const formatted = Number.isInteger(amount)
      ? String(amount)
      : amount.toFixed(2)
    const escaped = formatted.replace(/\./g, "\\.")
    // Match €50 or € 50 (not preceded by ~, –, -, or digit; not followed by digit, decimal digit, or range dash)
    const prefixRe = new RegExp(
      `(?<![\\d~–—-])€\\s*${escaped}(?!\\d|[.,]\\d|[–—-])`,
      "g",
    )
    next = next.replace(prefixRe, () => {
      totalCount += 1
      return "{{price}}"
    })
    // Match 50€ or 50 € (not preceded by ~, –, -, or digit; not followed by digit or range dash)
    const suffixRe = new RegExp(
      `(?<![\\d~–—-])${escaped}\\s*€(?![\\d–—-])`,
      "g",
    )
    next = next.replace(suffixRe, () => {
      totalCount += 1
      return "{{price}}"
    })
  }

  return { text: next, count: totalCount }
}

function uniquePositiveAmounts(values: Array<number | null | undefined>): number[] {
  const set = new Set<number>()
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) {
      set.add(v)
    }
  }
  // Longer/larger numbers first so e.g. 150 runs before 50 if ever both present.
  return [...set].sort((a, b) => b - a)
}

function findSnapshot(
  snapshots: Map<string, ZonePriceSnapshot>,
  ...candidates: Array<string | null | undefined>
): ZonePriceSnapshot | null {
  for (const raw of candidates) {
    if (!raw) continue
    const key = foldToSlug(raw)
    if (!key) continue
    const hit = snapshots.get(key)
    if (hit) return hit
  }
  return null
}

async function main() {
  const { apply, extraBySlug } = parseArgs(process.argv.slice(2))
  const snapshots = await loadLiveZonePriceSnapshots()

  console.log(
    apply
      ? "APPLY MODE — updating Destination and Transfer prose to {{price}} placeholders...\n"
      : "DRY RUN MODE — previewing changes only (pass --apply to write to DB)...\n",
  )

  let updatedDestRows = 0
  let totalDestReplacements = 0
  let updatedTransferRows = 0
  let totalTransferReplacements = 0

  // 1) Destinations
  const destRows = await prisma.pageContent.findMany({
    where: { slug: { startsWith: "destinations/" } },
    orderBy: [{ slug: "asc" }, { locale: "asc" }],
  })

  for (const row of destRows) {
    const destId = row.slug.slice("destinations/".length)
    if (!destId || !isDestinationDocumentV2(row.sections)) continue

    const snap = findSnapshot(snapshots, destId, row.title)
    if (!snap) continue

    const parsed = parseDestinationDocument(row.sections, {
      id: destId,
      title: row.title,
      description: row.description,
      ogImage: row.ogImage,
      updatedAt: row.updatedAt.toISOString(),
    })

    const amounts = uniquePositiveAmounts([
      snap.priceAmount,
      ...(extraBySlug.get(foldToSlug(destId)) ?? []),
    ])

    let rowReplacements = 0
    const sub = (value: string) => {
      const r = replaceExactFare(value, amounts)
      rowReplacements += r.count
      return r.text
    }

    const nextTitle = sub(row.title)
    const nextDescription = sub(row.description)
    const nextMetaTitle = sub(parsed.meta.title)
    const nextMetaDescription = sub(parsed.meta.description)
    const nextTransferLinkAnchor = sub(parsed.meta.transferLinkAnchor)

    const nextSections: DestinationSection[] = parsed.sections.map((section) => {
      switch (section.type) {
        case "hero":
          return {
            ...section,
            heading: sub(section.heading),
            ...(section.body !== undefined ? { body: sub(section.body) } : {}),
          }
        case "route_details":
          return {
            ...section,
            whyBook: sub(section.whyBook),
          }
        case "attractions_grid":
          return {
            ...section,
            items: section.items.map((item) => ({
              ...item,
              body: sub(item.body),
            })),
          }
        case "faq_accordion":
          return {
            ...section,
            items: section.items.map((item) => ({
              ...item,
              question: sub(item.question),
              answer: sub(item.answer),
            })),
          }
        default:
          return section
      }
    })

    if (rowReplacements === 0) continue

    updatedDestRows += 1
    totalDestReplacements += rowReplacements
    console.log(
      `  [dest] ${row.slug} (${row.locale}) — ${rowReplacements} replacement(s) for ${amounts.map((a) => `€${a}`).join(", ")}`,
    )

    if (apply) {
      const nextDoc = serializeDestinationDocument({
        ...parsed,
        meta: {
          ...parsed.meta,
          title: nextMetaTitle,
          description: nextMetaDescription,
          transferLinkAnchor: nextTransferLinkAnchor,
        },
        sections: nextSections,
      })
      await prisma.pageContent.update({
        where: { id: row.id },
        data: {
          title: nextTitle,
          description: nextDescription,
          sections: nextDoc,
        },
      })
    }
  }

  // 2) Transfers
  const transferRows = await prisma.pageContent.findMany({
    where: { slug: { startsWith: "transfers/" } },
    orderBy: [{ slug: "asc" }, { locale: "asc" }],
  })

  for (const row of transferRows) {
    const routeSlug = row.slug.slice("transfers/".length)
    if (!routeSlug) continue
    const doc = parseTransferDocument(row.sections, routeSlug)
    if (!doc) continue

    const snap = findSnapshot(
      snapshots,
      doc.seed.zoneName,
      doc.seed.destinationId,
    )
    if (!snap) continue

    const amounts = uniquePositiveAmounts([
      snap.priceAmount,
      ...(extraBySlug.get(foldToSlug(routeSlug)) ?? []),
      ...(extraBySlug.get(foldToSlug(doc.seed.destinationId || "")) ?? []),
    ])

    let rowReplacements = 0
    const sub = (value: string) => {
      const r = replaceExactFare(value, amounts)
      rowReplacements += r.count
      return r.text
    }

    const nextRowDesc = sub(row.description)
    const nextTravelDesc = sub(doc.seed.travelDescription)
    const nextCompareDesc = sub(doc.seed.compareDescription)
    const nextComparisonTable = doc.seed.comparisonTable.map((item) =>
      item.highlight
        ? { ...item, priceClarity: sub(item.priceClarity) }
        : item,
    )
    const nextFaqs = doc.seed.routeFaqs.map((faq) => ({
      question: sub(faq.question),
      answer: sub(faq.answer),
    }))
    const nextInsights = (doc.seed.insights ?? []).map((insight) => ({
      title: sub(insight.title),
      body: sub(insight.body),
    }))

    if (rowReplacements === 0) continue

    updatedTransferRows += 1
    totalTransferReplacements += rowReplacements
    console.log(
      `  [transfer] ${row.slug} (${row.locale}) — ${rowReplacements} replacement(s) for ${amounts.map((a) => `€${a}`).join(", ")}`,
    )

    if (apply) {
      const nextDoc = serializeTransferDocument(
        {
          ...doc.seed,
          travelDescription: nextTravelDesc,
          compareDescription: nextCompareDesc,
          comparisonTable: nextComparisonTable,
          routeFaqs: nextFaqs,
          insights: nextInsights,
        },
        doc.flags,
      )
      await prisma.pageContent.update({
        where: { id: row.id },
        data: {
          description: nextRowDesc,
          sections: nextDoc,
        },
      })
    }
  }

  console.log(
    `\nSummary (${apply ? "APPLIED" : "DRY RUN"}): ` +
      `${updatedDestRows} destination row(s) (${totalDestReplacements} tokens), ` +
      `${updatedTransferRows} transfer row(s) (${totalTransferReplacements} tokens).`,
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
