/**
 * Idempotent Week-2 GEO upgrade for the top 3 ChatGPT landing blog posts (en):
 *   1. blog/tirana-airport-to-saranda-ksamil
 *   2. blog/tirana-airport-transfers-taxis-uber-transportation-guide
 *   3. blog/is-there-uber-in-albania
 *
 * Uses only @prisma/client so it runs cleanly inside the standalone Docker image.
 *
 * Usage:
 *   Local:      npx tsx scripts/upgrade-top3-blog-posts.ts
 *   Production: docker compose exec app tsx scripts/upgrade-top3-blog-posts.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()
const UPDATED_AT = "2026-12-04"

type Section = {
  id?: string
  type?: string
  key?: string
  heading?: string
  body?: string
  question?: string
  level?: number
  items?: string[]
  headers?: string[]
  rows?: string[][]
  [k: string]: unknown
}

function setSection(
  sections: Section[],
  key: string,
  patch: Partial<Section>,
  fallbackType: string,
): Section[] {
  let found = false
  const next = sections.map((s) => {
    if (s.key !== key) return s
    found = true
    return { ...s, ...patch }
  })
  if (!found) {
    next.push({
      id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: fallbackType,
      key,
      ...patch,
    })
  }
  return next
}

async function upgradeSarandaPost() {
  const slug = "blog/tirana-airport-to-saranda-ksamil"
  const row = await prisma.pageContent.findUnique({
    where: { slug_locale: { slug, locale: "en" } },
  })
  if (!row || !Array.isArray(row.sections)) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }

  let sections = (row.sections as Section[]).map((s) => ({ ...s }))
  const seoTitle =
    "Tirana Airport to Saranda & Ksamil: Taxi & Transfer Guide (2026/2027)"
  const seoDescription =
    "How to get from Tirana Airport (TIA) to Sarandë (€170 fixed) and Ksamil (€180 fixed) in 2026/2027. Compare 3h 45m private transfers, airport taxis, and buses."

  sections = setSection(
    sections,
    "title.heading",
    {
      heading:
        "Tirana Airport to Saranda & Ksamil: Transfer, Taxi & Bus Guide (2026/2027)",
      level: 1,
    },
    "heading",
  )
  sections = setSection(
    sections,
    "meta.updatedAt",
    { body: UPDATED_AT },
    "text",
  )
  sections = setSection(
    sections,
    "meta.quickTakeaway",
    {
      body: "The fastest way from Tirana Airport (TIA) to Sarandë or Ksamil is a pre-booked private transfer: ~3h 45m door-to-door for a fixed fare of €170 to Sarandë or €180 to Ksamil (up to 4 passengers, flight tracking & meet-and-greet included). Airport taxis cost €180–€230 on arrival, while the bus takes 5.5–7 hours (~€20/person) via Tirana.",
    },
    "text",
  )

  sections = sections.map((s) => {
    if (s.type === "table" && Array.isArray(s.rows)) {
      return {
        ...s,
        rows: s.rows.map((r) =>
          Array.isArray(r) && r[0]?.toLowerCase().includes("private transfer")
            ? [r[0], r[1], "€170 (Sarandë) / €180 (Ksamil)", r[3], r[4]]
            : r,
        ),
      }
    }
    if (s.type === "mid_cta") {
      return {
        ...s,
        heading: "Fixed-fare private transfer",
        question: "Book Tirana Airport to Sarandë (€170) or Ksamil (€180)",
        body: "Flight tracking, arrivals meet-and-greet, free cancellation, and cash or card payment on arrival.",
        items: ["Book fixed transfer", "See Sarandë route"],
        headers: ["/book", "/transfers/tirana-airport-to-saranda"],
      }
    }
    return s
  })

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: {
      title: seoTitle,
      description: seoDescription,
      sections: sections as unknown as object,
    },
  })
  console.log(`OK: updated ${slug}`)
}

async function upgradeTransfersGuidePost() {
  const slug = "blog/tirana-airport-transfers-taxis-uber-transportation-guide"
  const row = await prisma.pageContent.findUnique({
    where: { slug_locale: { slug, locale: "en" } },
  })
  if (!row || !Array.isArray(row.sections)) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }

  let sections = (row.sections as Section[]).map((s) => ({ ...s }))
  sections = setSection(
    sections,
    "meta.updatedAt",
    { body: UPDATED_AT },
    "text",
  )
  sections = setSection(
    sections,
    "meta.quickTakeaway",
    {
      body: "Uber does not operate in Albania — at Tirana Airport (TIA) or anywhere else. Your real options in 2026/2027 are a pre-booked private transfer with fixed pricing (from €20 to Tirana city, €50 to Durrës, €170 to Sarandë, €180 to Ksamil, with flight tracking and meet-and-greet), an official airport taxi (~€20–€25 to central Tirana), or the €4 airport shuttle bus.",
    },
    "text",
  )

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: { sections: sections as unknown as object },
  })
  console.log(`OK: updated ${slug}`)
}

async function upgradeUberInAlbaniaPost() {
  const slug = "blog/is-there-uber-in-albania"
  const row = await prisma.pageContent.findUnique({
    where: { slug_locale: { slug, locale: "en" } },
  })
  if (!row || !Array.isArray(row.sections)) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }

  let sections = (row.sections as Section[]).map((s) => ({ ...s }))
  sections = setSection(
    sections,
    "meta.updatedAt",
    { body: UPDATED_AT },
    "text",
  )
  sections = setSection(
    sections,
    "meta.quickTakeaway",
    {
      body: "No — Uber and Bolt do not operate in Albania as of 2026/2027, including at Tirana Airport (TIA). Travelers use pre-booked fixed-rate private transfers (from €20 to Tirana center, €50 to Durrës, €170 to Sarandë, €180 to Ksamil), licensed airport taxis at Arrivals, or local Albanian taxi apps inside Tirana.",
    },
    "text",
  )
  sections = sections.map((s) => {
    if (s.key === "meta.relatedDestinations" && typeof s.body === "string") {
      return {
        ...s,
        body: s.body
          .split(",")
          .map((item) => {
            const trimmed = item.trim()
            return trimmed === "saranda" ? "sarande" : trimmed
          })
          .filter(Boolean)
          .join(", "),
      }
    }
    return s
  })

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: { sections: sections as unknown as object },
  })
  console.log(`OK: updated ${slug}`)
}

async function main() {
  await upgradeSarandaPost()
  await upgradeTransfersGuidePost()
  await upgradeUberInAlbaniaPost()
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
