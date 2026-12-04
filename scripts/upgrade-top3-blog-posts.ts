/**
 * Idempotent Week-2 GEO upgrade for the top 3 ChatGPT landing blog posts (en):
 *   1. blog/tirana-airport-to-saranda-ksamil
 *   2. blog/tirana-airport-transfers-taxis-uber-transportation-guide
 *   3. blog/is-there-uber-in-albania
 *
 * Usage:
 *   Local:      npx tsx scripts/upgrade-top3-blog-posts.ts
 *   Production: docker compose exec app tsx scripts/upgrade-top3-blog-posts.ts
 */
import { prisma } from "../lib/db"
import { resolvePageContent } from "../lib/page-content"
import { blogPostToSections, pageContentToBlogPost } from "../lib/blog/cms"

const UPDATED_AT = "2026-12-04"

async function upgradeSarandaPost() {
  const slug = "blog/tirana-airport-to-saranda-ksamil"
  const rec = await resolvePageContent(slug, "en")
  if (!rec) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }
  const post = pageContentToBlogPost(rec)
  if (!post) return

  post.title =
    "Tirana Airport to Saranda & Ksamil: Transfer, Taxi & Bus Guide (2026/2027)"
  post.seoTitle =
    "Tirana Airport to Saranda & Ksamil: Taxi & Transfer Guide (2026/2027)"
  post.seoDescription =
    "How to get from Tirana Airport (TIA) to Sarandë (€170 fixed) and Ksamil (€180 fixed) in 2026/2027. Compare 3h 45m private transfers, airport taxis, and buses."
  post.updatedAt = UPDATED_AT
  post.quickTakeaway =
    "The fastest way from Tirana Airport (TIA) to Sarandë or Ksamil is a pre-booked private transfer: ~3h 45m door-to-door for a fixed fare of €170 to Sarandë or €180 to Ksamil (up to 4 passengers, flight tracking & meet-and-greet included). Airport taxis cost €180–€230 on arrival, while the bus takes 5.5–7 hours (~€20/person) via Tirana."

  post.blocks = post.blocks.map((block) => {
    if (block.type === "table") {
      return {
        ...block,
        rows: block.rows.map((row) =>
          row[0]?.toLowerCase().includes("private transfer")
            ? [
                row[0],
                row[1],
                "€170 (Sarandë) / €180 (Ksamil)",
                row[3],
                row[4],
              ]
            : row,
        ),
      }
    }
    if (block.type === "mid_cta") {
      return {
        ...block,
        eyebrow: "Fixed-fare private transfer",
        heading: "Book Tirana Airport to Sarandë (€170) or Ksamil (€180)",
        text: "Flight tracking, arrivals meet-and-greet, free cancellation, and cash or card payment on arrival.",
        primaryLabel: "Book fixed transfer",
        primaryHref: "/book",
        secondaryLabel: "See Sarandë route",
        secondaryHref: "/transfers/tirana-airport-to-saranda",
      }
    }
    return block
  })

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: {
      title: post.seoTitle,
      description: post.seoDescription,
      sections: blogPostToSections(post) as unknown as object,
    },
  })
  console.log(`OK: updated ${slug}`)
}

async function upgradeTransfersGuidePost() {
  const slug = "blog/tirana-airport-transfers-taxis-uber-transportation-guide"
  const rec = await resolvePageContent(slug, "en")
  if (!rec) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }
  const post = pageContentToBlogPost(rec)
  if (!post) return

  post.updatedAt = UPDATED_AT
  post.quickTakeaway =
    "Uber does not operate in Albania — at Tirana Airport (TIA) or anywhere else. Your real options in 2026/2027 are a pre-booked private transfer with fixed pricing (from €20 to Tirana city, €50 to Durrës, €170 to Sarandë, €180 to Ksamil, with flight tracking and meet-and-greet), an official airport taxi (~€20–€25 to central Tirana), or the €4 airport shuttle bus."

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: {
      sections: blogPostToSections(post) as unknown as object,
    },
  })
  console.log(`OK: updated ${slug}`)
}

async function upgradeUberInAlbaniaPost() {
  const slug = "blog/is-there-uber-in-albania"
  const rec = await resolvePageContent(slug, "en")
  if (!rec) {
    console.warn(`SKIP: ${slug} (not found)`)
    return
  }
  const post = pageContentToBlogPost(rec)
  if (!post) return

  post.updatedAt = UPDATED_AT
  post.quickTakeaway =
    "No — Uber and Bolt do not operate in Albania as of 2026/2027, including at Tirana Airport (TIA). Travelers use pre-booked fixed-rate private transfers (from €20 to Tirana center, €50 to Durrës, €170 to Sarandë, €180 to Ksamil), licensed airport taxis at Arrivals, or local Albanian taxi apps inside Tirana."
  post.relatedDestinationIds = post.relatedDestinationIds.map((id) =>
    id === "saranda" ? "sarande" : id,
  )

  await prisma.pageContent.update({
    where: { slug_locale: { slug, locale: "en" } },
    data: {
      sections: blogPostToSections(post) as unknown as object,
    },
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
