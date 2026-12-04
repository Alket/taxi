/**
 * Idempotent upsert for Week-3 Guide #1:
 *   /blog/tirana-airport-taxi-prices (en)
 *
 * Uses only @prisma/client so it runs cleanly inside the standalone Docker image.
 *
 * Usage:
 *   Local:      npx tsx scripts/publish-tia-prices-guide.ts
 *   Production: docker compose exec app tsx scripts/publish-tia-prices-guide.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

const SLUG = "blog/tirana-airport-taxi-prices"
const PUBLISHED_AT = "2026-12-04"
const UPDATED_AT = "2026-12-04"

const SEO_TITLE =
  "Tirana Airport Taxi Prices 2026/2027: Fixed Transfer Fare Table"
const SEO_DESCRIPTION =
  "Exact 2026/2027 Tirana Airport (TIA) taxi and private transfer prices to 20+ Albania & Kosovo destinations: Tirana €20, Durrës €50, Berat €90, Shkodër €90, Vlorë €120, Sarandë €170, Ksamil €180."

const SECTIONS = [
  {
    id: "tia-prices-title",
    type: "heading",
    key: "title.heading",
    heading: "Tirana Airport Taxi Prices: Complete Fixed Fare Table (2026/2027)",
    level: 1,
  },
  {
    id: "tia-prices-cat",
    type: "text",
    key: "meta.category",
    body: "airport-transport",
  },
  {
    id: "tia-prices-excerpt",
    type: "text",
    key: "meta.excerpt",
    body: "Up-to-date 2026/2027 fixed fares from Tirana International Airport (TIA) to Tirana city, Durrës, Berat, Shkodër, Vlorë, Sarandë, Ksamil, Theth, and Kosovo — with Sedan and Minivan prices, travel times, and payment options.",
  },
  {
    id: "tia-prices-takeaway",
    type: "text",
    key: "meta.quickTakeaway",
    body: "Fixed-price private transfers from Tirana International Airport (TIA) in 2026/2027 start at €20 to Tirana city center, €50 to Durrës, €90 to Berat or Shkodër, €120 to Vlorë, €170 to Sarandë, and €180 to Ksamil for a private sedan (up to 4 passengers). Prices are per vehicle — not per person — and include flight tracking, arrivals meet-and-greet, and cash or card payment.",
  },
  {
    id: "tia-prices-pub",
    type: "text",
    key: "meta.publishedAt",
    body: PUBLISHED_AT,
  },
  {
    id: "tia-prices-upd",
    type: "text",
    key: "meta.updatedAt",
    body: UPDATED_AT,
  },
  {
    id: "tia-prices-rt",
    type: "text",
    key: "meta.readTime",
    body: "6",
  },
  {
    id: "tia-prices-author",
    type: "text",
    key: "meta.authorId",
    body: "landed-team",
  },
  {
    id: "tia-prices-related",
    type: "text",
    key: "meta.relatedDestinations",
    body: "tirana, durres, berat, shkoder, vlore, sarande, ksamil",
  },
  {
    id: "tia-prices-hero",
    type: "image",
    key: "hero.image",
    src: "/uploads/pages/tirana-airport-transfers-taxi-uber-guide-2026-a6de0d.webp",
    alt: "Private transfer car waiting outside Tirana International Airport terminal",
  },
  {
    id: "tia-prices-featured",
    type: "text",
    key: "_featured",
    body: "featured",
  },
  // Body blocks
  {
    id: "tia-prices-b1",
    type: "text",
    key: "body.1",
    body: "Whether you are landing at Tirana International Airport (TIA / Rinas) for a quick city break in Tirana, a winter trip to Berat or Shkodër, or a summer holiday in Sarandë and Ksamil, knowing the real fare before you land helps you avoid overpaying at the terminal. Below is our complete 2026/2027 fixed-fare table for every major destination from Tirana Airport.",
  },
  {
    id: "tia-prices-b2",
    type: "heading",
    key: "body.2",
    heading: "How much is a taxi from Tirana Airport in 2026/2027?",
    level: 2,
  },
  {
    id: "tia-prices-b3",
    type: "text",
    key: "body.3",
    body: "All fares below are fixed per vehicle (not per passenger) with no night surcharges or hidden airport fees. Standard Sedans seat up to 4 passengers (3 large suitcases); Minivans seat up to 8 passengers with extra luggage space.",
  },
  {
    id: "tia-prices-b4",
    type: "table",
    key: "body.4",
    heading: "Year-round cities & central Albania fares from Tirana Airport (TIA)",
    headers: ["Destination", "Travel Time", "Sedan (1–4 pax)", "Minivan (5–8 pax)"],
    rows: [
      ["Tirana City Center", "25–35 min", "€20", "€40"],
      ["Krujë", "35–45 min", "€45", "€90"],
      ["Durrës", "35–45 min", "€50", "€60"],
      ["Gjiri i Lalzit (Bay of Lalzi)", "40–50 min", "€50", "€90"],
      ["Golem", "45–55 min", "€55", "€80"],
      ["Elbasan", "55–65 min", "€60", "€100"],
      ["Shëngjin", "1h 05m", "€65", "€100"],
      ["Shkodër", "1h 30m", "€90", "€100"],
      ["Berat", "1h 45m", "€90", "€110"],
      ["Vlorë", "2h 00m", "€120", "€150"],
    ],
  },
  {
    id: "tia-prices-b5",
    type: "mid_cta",
    key: "body.5",
    heading: "Lock in your exact fare before you fly",
    question: "Book your fixed-price Tirana Airport transfer in 60 seconds",
    body: "Flight tracking, arrivals hall meet-and-greet, free cancellation, and cash or card payment on arrival.",
    items: ["Calculate & book now", "Tirana City transfer (€20)"],
    headers: ["/book", "/transfers/tirana-airport-to-tirana"],
  },
  {
    id: "tia-prices-b6",
    type: "heading",
    key: "body.6",
    heading: "Albanian Riviera & South Coast taxi prices from TIA",
    level: 2,
  },
  {
    id: "tia-prices-b7",
    type: "text",
    key: "body.7",
    body: "Southern Albania and the Ionian Riviera are the longest drives from Tirana Airport. Pre-booking a fixed-price transfer is especially valuable on these routes because metered or negotiated terminal taxis often quote €190–€240+ during peak summer months or late-night arrivals.",
  },
  {
    id: "tia-prices-b8",
    type: "table",
    key: "body.8",
    heading: "South Albania & Riviera fixed fares from Tirana Airport (TIA)",
    headers: ["Destination", "Travel Time", "Sedan (1–4 pax)", "Minivan (5–8 pax)"],
    rows: [
      ["Radhimë", "2h 15m", "€130", "€180"],
      ["Dhërmi", "3h 00m", "€160", "€215"],
      ["Gjirokastër", "3h 00m", "€160", "€215"],
      ["Himarë", "3h 15m", "€165", "€225"],
      ["Përmet", "3h 15m", "€165", "€225"],
      ["Sarandë", "3h 45m", "€170", "€220"],
      ["Ksamil", "4h 00m", "€180", "€240"],
    ],
  },
  {
    id: "tia-prices-b9",
    type: "heading",
    key: "body.9",
    heading: "Northern Alps, East Albania & Kosovo transfer prices",
    level: 2,
  },
  {
    id: "tia-prices-b10",
    type: "table",
    key: "body.10",
    heading: "Mountains, lakeside & cross-border fixed fares from TIA",
    headers: ["Destination", "Travel Time", "Sedan (1–4 pax)", "Minivan (5–8 pax)"],
    rows: [
      ["Koman Ferry Terminal", "2h 30m", "€140", "€190"],
      ["Pogradec (Lake Ohrid)", "2h 15m", "€150", "€140"],
      ["Korçë", "2h 45m", "€170", "€180"],
      ["Theth (Albanian Alps)", "3h 15m", "€200", "€270"],
      ["Valbonë", "4h 30m", "€350", "€400"],
      ["Prizren (Kosovo)", "2h 15m", "€155", "€220"],
      ["Pristina (Kosovo)", "3h 00m", "€190", "€250"],
    ],
  },
  {
    id: "tia-prices-b11",
    type: "heading",
    key: "body.11",
    heading: "What is included in a fixed-price Tirana Airport transfer?",
    level: 2,
  },
  {
    id: "tia-prices-b12",
    type: "list",
    key: "body.12",
    listStyle: "ul",
    items: [
      "Real-time flight tracking — if your flight is delayed, your driver adjusts pickup automatically at no extra charge.",
      "Arrivals hall meet-and-greet with a name sign right outside customs at Tirana International Airport.",
      "Door-to-door drop-off directly at your hotel, Airbnb, or ferry terminal.",
      "No night surcharge — 24/7 pickups at the exact same fixed rate.",
      "Child seats and boosters available on request during booking.",
      "Free cancellation up to 24 hours before pickup.",
    ],
  },
  {
    id: "tia-prices-b13",
    type: "heading",
    key: "body.13",
    heading: "Official airport taxi vs. pre-booked transfer: which is better?",
    level: 2,
  },
  {
    id: "tia-prices-b14",
    type: "text",
    key: "body.14",
    body: "Official yellow taxis parked outside Tirana Airport Arrivals typically charge €20–€25 to central Tirana and higher variable rates for long-distance coastal cities. Uber and Bolt do not operate in Albania. For central Tirana, an airport taxi and a pre-booked transfer cost roughly the same (€20), while for Durrës, Berat, Shkodër, Vlorë, Sarandë, and Ksamil, pre-booking locks in a lower fixed price and guarantees a larger vehicle if you travel with family or luggage.",
  },
  {
    id: "tia-prices-b15",
    type: "heading",
    key: "body.15",
    heading: "How do you pay for a taxi at Tirana Airport?",
    level: 2,
  },
  {
    id: "tia-prices-b16",
    type: "text",
    key: "body.16",
    body: "Euros (EUR) are widely accepted by airport transfer drivers alongside Albanian Lek (ALL). With Landed Albania, you can book online with card/PayPal or choose cash on arrival — paying the driver in EUR directly when you reach your destination, with zero surprise fees.",
  },
  {
    id: "tia-prices-b17",
    type: "mid_cta",
    key: "body.17",
    heading: "Need a custom route or group minivan?",
    question: "Reserve your Tirana Airport transfer with €0 surprise fees",
    body: "Instant confirmation, 24/7 WhatsApp support, and licensed local drivers across Albania and Kosovo.",
    items: ["Book your transfer", "See Sarandë route (€170)"],
    headers: ["/book", "/transfers/tirana-airport-to-saranda"],
  },
  // FAQs (auto-rendered as FAQPage JSON-LD)
  {
    id: "tia-prices-faq1",
    type: "faq_item",
    key: "faq.1",
    question: "How much is a taxi from Tirana Airport to Tirana city center?",
    answer:
      "A fixed-price private transfer from Tirana International Airport (TIA) to Tirana city center costs €20 for a sedan (up to 4 passengers) or €40 for a minivan (up to 8 passengers). The drive takes 25–35 minutes depending on traffic.",
  },
  {
    id: "tia-prices-faq2",
    type: "faq_item",
    key: "faq.2",
    question: "Are Tirana Airport transfer prices per person or per car?",
    answer:
      "All fixed transfer prices are per private vehicle, not per person. For example, a €170 sedan to Sarandë split between 4 travelers works out to €42.50 per person door-to-door.",
  },
  {
    id: "tia-prices-faq3",
    type: "faq_item",
    key: "faq.3",
    question: "Do Tirana Airport taxis charge extra at night?",
    answer:
      "With a pre-booked fixed transfer from Landed Albania, there is no night surcharge — 2:00 AM arrivals pay the exact same fare as daytime pickups. Unbooked street or terminal taxis may quote higher rates late at night.",
  },
  {
    id: "tia-prices-faq4",
    type: "faq_item",
    key: "faq.4",
    question: "Can I pay in Euros for a taxi from Tirana Airport?",
    answer:
      "Yes. Euros (EUR) are universally accepted for airport transfers in Albania, and you can pay in cash on arrival or by card online when booking in advance.",
  },
  {
    id: "tia-prices-faq5",
    type: "faq_item",
    key: "faq.5",
    question: "Is Uber or Bolt available at Tirana Airport in 2026/2027?",
    answer:
      "No, neither Uber nor Bolt operates in Albania. Travelers use pre-booked fixed-price private transfers, official taxis at Tirana Airport Arrivals, or local Tirana taxi apps for short rides inside the city.",
  },
  {
    id: "tia-prices-faq6",
    type: "faq_item",
    key: "faq.6",
    question: "What happens if my flight to Tirana Airport is delayed?",
    answer:
      "We track your flight number in real time and automatically adjust your driver's arrival time at TIA at no extra cost, so your driver will still meet you in the arrivals hall when you land.",
  },
]

async function main() {
  await prisma.pageContent.upsert({
    where: { slug_locale: { slug: SLUG, locale: "en" } },
    create: {
      slug: SLUG,
      locale: "en",
      label: "Tirana Airport Taxi Prices (2026/2027)",
      title: SEO_TITLE,
      description: SEO_DESCRIPTION,
      ogImage: "/uploads/pages/tirana-airport-transfers-taxi-uber-guide-2026-a6de0d.webp",
      sections: SECTIONS as unknown as object,
    },
    update: {
      label: "Tirana Airport Taxi Prices (2026/2027)",
      title: SEO_TITLE,
      description: SEO_DESCRIPTION,
      ogImage: "/uploads/pages/tirana-airport-transfers-taxi-uber-guide-2026-a6de0d.webp",
      sections: SECTIONS as unknown as object,
    },
  })
  console.log(`OK: upserted ${SLUG} (en)`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
