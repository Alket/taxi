import { NextResponse } from "next/server"

import { prisma } from "@/lib/db"
import { DESTINATION_SLUG_ALIASES } from "@/lib/destinations"
import { getAppBaseUrl } from "@/lib/mail"
import {
  listBlogPostsFromCms,
  resolveDestinationCards,
} from "@/lib/page-content"
import { getSettingsRow } from "@/lib/settings"
import { listAdminTransfers } from "@/lib/transfers/cms"

export const dynamic = "force-dynamic"

function canonicalDestinationSlug(slug: string): string {
  const normalized = slug.trim().toLowerCase()
  return DESTINATION_SLUG_ALIASES[normalized] ?? normalized
}

function cleanLine(text: string | null | undefined, maxLen = 180): string {
  if (!text) return ""
  const collapsed = text.replace(/\s+/g, " ").trim()
  if (collapsed.length <= maxLen) return collapsed
  return `${collapsed.slice(0, maxLen - 1).trimEnd()}…`
}

/**
 * Serves /llms.txt following the llmstxt.org specification.
 * Dynamically pulls live destinations, transfer routes, blog posts, and fares
 * so AI search engines always see up-to-date information.
 */
export async function GET() {
  const baseUrl = getAppBaseUrl().replace(/\/+$/, "")

  let companyName = "Landed Albania"
  let supportEmail = ""
  let supportPhone = ""

  try {
    const settings = await getSettingsRow()
    if (settings.companyName) companyName = settings.companyName
    if (settings.supportEmail) supportEmail = settings.supportEmail
    if (settings.supportPhone) supportPhone = settings.supportPhone
  } catch {
    // Use defaults if settings are unavailable.
  }

  let zonePrices = new Map<string, string>()
  try {
    const zones = await prisma.zone.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: {
        pricingRules: {
          where: { active: true },
          orderBy: { vehicleType: "asc" },
        },
      },
    })
    for (const zone of zones) {
      const summary = zone.pricingRules
        .map((r) => `${r.vehicleType} €${Number(r.baseFare).toFixed(0)}`)
        .join(", ")
      if (summary) {
        zonePrices.set(zone.name.toLowerCase(), summary)
      }
    }
  } catch {
    zonePrices = new Map()
  }

  let transfers: Awaited<ReturnType<typeof listAdminTransfers>> = []
  try {
    transfers = await listAdminTransfers()
  } catch {
    transfers = []
  }

  let destinations: Awaited<ReturnType<typeof resolveDestinationCards>> = []
  try {
    destinations = await resolveDestinationCards("en")
  } catch {
    destinations = []
  }

  let blogPosts: Awaited<ReturnType<typeof listBlogPostsFromCms>> = []
  try {
    blogPosts = await listBlogPostsFromCms()
  } catch {
    blogPosts = []
  }

  const lines: string[] = [
    `# ${companyName}`,
    "",
    "> Private airport transfers and intercity chauffeur rides across Albania from Tirana International Airport (TIA), with fixed upfront pricing, 24/7 flight monitoring, meet-and-greet service, and instant online booking.",
    "",
    "Key facts:",
    "- Primary hub: Tirana International Airport (TIA) to cities, beaches, and UNESCO towns across Albania.",
    "- Vehicles: Private Sedan and Minivan options with child seats available.",
    "- Languages: English (en), Italian (it), German (de), Polish (pl), Turkish (tr), Ukrainian (uk), and Russian (ru).",
    ...(supportEmail || supportPhone
      ? [
          `- Contact: ${[supportEmail, supportPhone].filter(Boolean).join(" | ")}`,
        ]
      : []),
    "",
    "## Core Pages",
    "",
    `- [Home & Instant Booking](${baseUrl}/): Book private Tirana Airport transfers online with fixed transparent prices.`,
    `- [All Destinations](${baseUrl}/destinations): Browse transfer destinations across Albania.`,
    `- [Travel Blog & Guides](${baseUrl}/blog): Albania airport transfer tips, route guides, and travel advice.`,
  ]

  if (transfers.length > 0) {
    lines.push("", "## Airport Transfer Routes", "")
    for (const transfer of transfers) {
      const priceNote =
        zonePrices.get(transfer.zoneName.toLowerCase()) ??
        (transfer.catalogPriceEur > 0
          ? `from €${transfer.catalogPriceEur}`
          : "")
      const desc = priceNote
        ? `Private transfer between Tirana Airport (TIA) and ${transfer.destinationName} (${priceNote}).`
        : `Private transfer between Tirana Airport (TIA) and ${transfer.destinationName}.`
      lines.push(
        `- [Tirana Airport to ${transfer.destinationName}](${baseUrl}/transfers/${transfer.slug}): ${desc}`,
      )
    }
  }

  if (destinations.length > 0) {
    lines.push("", "## Destinations", "")
    const seen = new Set<string>()
    for (const dest of destinations) {
      const slug = canonicalDestinationSlug(dest.slug || dest.id)
      if (seen.has(slug)) continue
      seen.add(slug)
      const desc = cleanLine(dest.description)
      const pricePrefix = dest.priceFrom ? ` (${dest.priceFrom})` : ""
      lines.push(
        `- [${dest.name}](${baseUrl}/destinations/${slug})${pricePrefix}${desc ? `: ${desc}` : ""}`,
      )
    }
  }

  if (blogPosts.length > 0) {
    lines.push("", "## Blog & Guides", "")
    for (const post of blogPosts) {
      const desc = cleanLine(post.seoDescription || post.excerpt)
      lines.push(
        `- [${post.title}](${baseUrl}/blog/${post.slug})${desc ? `: ${desc}` : ""}`,
      )
    }
  }

  lines.push(
    "",
    "## Optional",
    "",
    `- [Cancellation Policy](${baseUrl}/cancellation-policy): Free cancellation rules and refund terms.`,
    `- [Privacy Policy](${baseUrl}/privacy-policy): How customer booking data is handled.`,
    `- [Terms & Conditions](${baseUrl}/terms): Booking and transfer service terms.`,
    `- [Cookie Policy](${baseUrl}/cookies): Website cookie usage.`,
    `- [XML Sitemap](${baseUrl}/sitemap.xml): Full localized sitemap of all public pages.`,
    "",
  )

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control":
        "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}

