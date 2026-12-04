/**
 * Idempotent upsert for Week-3 Guides #2 and #3 (en):
 *   2. blog/tirana-airport-to-tirana-city-center
 *   3. blog/tirana-airport-to-durres-berat-shkoder
 *
 * Uses only @prisma/client so it runs cleanly inside the standalone Docker image.
 *
 * Usage:
 *   Local:      npx tsx scripts/publish-week3-guides-2-3.ts
 *   Production: docker compose exec app tsx scripts/publish-week3-guides-2-3.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()
const PUBLISHED_AT = "2026-12-04"
const UPDATED_AT = "2026-12-04"
const HERO_IMG =
  "/uploads/pages/tirana-airport-transfers-taxi-uber-guide-2026-a6de0d.webp"

async function upsertTiranaCityGuide() {
  const slug = "blog/tirana-airport-to-tirana-city-center"
  const seoTitle =
    "Tirana Airport to Tirana City Center: Taxi, Bus & Transfer Guide (2026/2027)"
  const seoDescription =
    "How to get from Tirana Airport (TIA) to Tirana city center in 2026/2027: €20 fixed private transfer (25–35 min), €4 Luna shuttle bus, or €20–€25 airport taxi. 24/7 tips & FAQs."

  const sections = [
    {
      id: "tia-city-title",
      type: "heading",
      key: "title.heading",
      heading:
        "Tirana Airport to Tirana City Center: Taxi, Bus & Transfer Guide (2026/2027)",
      level: 1,
    },
    { id: "tia-city-cat", type: "text", key: "meta.category", body: "airport-transport" },
    {
      id: "tia-city-excerpt",
      type: "text",
      key: "meta.excerpt",
      body: "Compare every way to travel the 17 km from Tirana International Airport (TIA) to central Tirana, Skanderbeg Square, and Blloku — with 2026/2027 prices, travel times, and late-night arrival advice.",
    },
    {
      id: "tia-city-takeaway",
      type: "text",
      key: "meta.quickTakeaway",
      body: "Tirana International Airport (TIA) is 17 km (25–35 minutes) from Tirana city center. The most convenient option is a pre-booked fixed-price private transfer for €20 per sedan (up to 4 passengers) or €40 per minivan (up to 8 passengers) with flight tracking and hotel door-to-door drop-off. The Luna Travel shuttle bus costs €4 (400 ALL) per person every hour to Skanderbeg Square, and official airport taxis charge €20–€25.",
    },
    { id: "tia-city-pub", type: "text", key: "meta.publishedAt", body: PUBLISHED_AT },
    { id: "tia-city-upd", type: "text", key: "meta.updatedAt", body: UPDATED_AT },
    { id: "tia-city-rt", type: "text", key: "meta.readTime", body: "5" },
    { id: "tia-city-author", type: "text", key: "meta.authorId", body: "landed-team" },
    {
      id: "tia-city-related",
      type: "text",
      key: "meta.relatedDestinations",
      body: "tirana, durres, kruje, berat, shkoder",
    },
    {
      id: "tia-city-hero",
      type: "image",
      key: "hero.image",
      src: HERO_IMG,
      alt: "Private transfer car outside Tirana International Airport heading to Tirana city center",
    },
    {
      id: "tia-city-b1",
      type: "text",
      key: "body.1",
      body: "Landing at Tirana International Airport (Mother Teresa / Rinas, IATA: TIA) puts you just 17 km northwest of central Tirana. Because there is no train or metro connection — and neither Uber nor Bolt operates in Albania — every traveler uses a private transfer, an official airport taxi, or the hourly airport shuttle bus.",
    },
    {
      id: "tia-city-b2",
      type: "heading",
      key: "body.2",
      heading: "How much does it cost to get from Tirana Airport to Tirana city center?",
      level: 2,
    },
    {
      id: "tia-city-b3",
      type: "table",
      key: "body.3",
      heading: "Tirana Airport (TIA) to Tirana City Center — 2026/2027 comparison",
      headers: ["Option", "Travel Time", "Price (EUR)", "Drop-off", "Best For"],
      rows: [
        [
          "Private transfer (Landed)",
          "25–35 min",
          "€20 sedan / €40 minivan",
          "Direct to hotel or Airbnb",
          "Couples, families, night flights, luggage",
        ],
        [
          "Official airport taxi",
          "25–35 min",
          "€20–€25",
          "Direct to hotel",
          "Last-minute solo/duo arrivals",
        ],
        [
          "Airport shuttle bus (Luna)",
          "35–45 min",
          "€4 (400 ALL) / person",
          "Skanderbeg Square only",
          "Solo budget travelers with light bags",
        ],
      ],
    },
    {
      id: "tia-city-b4",
      type: "mid_cta",
      key: "body.4",
      heading: "Fixed €20 door-to-door transfer",
      question: "Book Tirana Airport to Tirana City Center (€20)",
      body: "Your driver tracks your flight, meets you at Arrivals with a name sign, and drops you right at your hotel in Blloku, Skanderbeg Square, or Pazari i Ri.",
      items: ["Book €20 transfer", "See Tirana route details"],
      headers: ["/book", "/transfers/tirana-airport-to-tirana"],
    },
    {
      id: "tia-city-b5",
      type: "heading",
      key: "body.5",
      heading: "Option 1: Pre-booked private transfer (€20 fixed)",
      level: 2,
    },
    {
      id: "tia-city-b6",
      type: "text",
      key: "body.6",
      body: "For 2 to 4 travelers, a €20 fixed private sedan costs as little as €5–€10 per person — almost the same as the shuttle bus, but without waiting up to an hour or walking from Skanderbeg Square with suitcases. There are no night surcharges, flight delays are tracked automatically, and you can pay in EUR cash on arrival or online by card.",
    },
    {
      id: "tia-city-b7",
      type: "heading",
      key: "body.7",
      heading: "Option 2: Airport shuttle bus to Skanderbeg Square (€4)",
      level: 2,
    },
    {
      id: "tia-city-b8",
      type: "text",
      key: "body.8",
      body: "The Luna Travel shuttle bus departs from the parking lane just outside the Tirana Airport terminal roughly every hour (24/7). Tickets cost 400 ALL (about €4) and are paid in cash or card on board. The bus stops behind the Opera House near Skanderbeg Square — if your hotel is in Blloku, Kombinat, or near the Artificial Lake, allow another 10–20 minutes on foot or by local taxi.",
    },
    {
      id: "tia-city-b9",
      type: "heading",
      key: "body.9",
      heading: "Option 3: Official Tirana Airport taxis (€20–€25)",
      level: 2,
    },
    {
      id: "tia-city-b10",
      type: "text",
      key: "body.10",
      body: "Licensed yellow airport taxis wait outside Arrivals 24/7. The standard posted fare to central Tirana is around €20–€25, though drivers occasionally quote more for outer neighborhoods or late-night pickups. Always confirm the exact price in EUR or ALL before loading your luggage.",
    },
    {
      id: "tia-city-b11",
      type: "heading",
      key: "body.11",
      heading: "What if my flight lands at Tirana Airport late at night?",
      level: 2,
    },
    {
      id: "tia-city-b12",
      type: "text",
      key: "body.12",
      body: "Many budget flights from the UK, Germany, Italy, and Türkiye land at TIA between 11:00 PM and 3:00 AM. Pre-booking a private transfer guarantees a driver waiting inside Arrivals even if your flight is delayed, at the exact same €20 fixed rate with zero late-night markup.",
    },
    {
      id: "tia-city-b13",
      type: "mid_cta",
      key: "body.13",
      heading: "Heading straight to the coast or another city?",
      question: "See all fixed Tirana Airport taxi prices across Albania",
      body: "Check fixed 2026/2027 fares to Durrës (€50), Berat (€90), Shkodër (€90), Vlorë (€120), Sarandë (€170), and Ksamil (€180).",
      items: ["Book your transfer", "View full price table"],
      headers: ["/book", "/blog/tirana-airport-taxi-prices"],
    },
    {
      id: "tia-city-faq1",
      type: "faq_item",
      key: "faq.1",
      question: "How far is Tirana Airport from Tirana city center?",
      answer:
        "Tirana International Airport (TIA) is approximately 17 km northwest of Skanderbeg Square in central Tirana. By car or taxi, the trip takes 25–35 minutes in normal traffic and 40–50 minutes during weekday rush hour.",
    },
    {
      id: "tia-city-faq2",
      type: "faq_item",
      key: "faq.2",
      question: "How much is a taxi from Tirana Airport to Blloku or Skanderbeg Square?",
      answer:
        "A pre-booked private transfer with Landed Albania is a flat €20 for a sedan (up to 4 passengers) or €40 for a minivan (up to 8 passengers) to anywhere in central Tirana, including Skanderbeg Square, Blloku, and Pazari i Ri.",
    },
    {
      id: "tia-city-faq3",
      type: "faq_item",
      key: "faq.3",
      question: "Does the Tirana Airport bus run at night?",
      answer:
        "Yes, the Luna Travel shuttle bus operates 24 hours a day on an hourly schedule between Tirana Airport and Skanderbeg Square. Tickets cost 400 ALL (about €4) per person.",
    },
    {
      id: "tia-city-faq4",
      type: "faq_item",
      key: "faq.4",
      question: "Is there Uber or Bolt from Tirana Airport to the city?",
      answer:
        "No. Neither Uber nor Bolt operates in Albania. For Tirana Airport pickups, travelers use pre-booked fixed transfers (€20), official airport taxis outside Arrivals, or the €4 airport shuttle bus.",
    },
    {
      id: "tia-city-faq5",
      type: "faq_item",
      key: "faq.5",
      question: "Can I pay in Euros at Tirana Airport?",
      answer:
        "Yes. Euros are widely accepted by Tirana Airport transfer drivers and airport taxis. You can pay in EUR cash on arrival or pay online by card when booking in advance.",
    },
    {
      id: "tia-city-faq6",
      type: "faq_item",
      key: "faq.6",
      question: "Where do I meet my private transfer driver at Tirana Airport?",
      answer:
        "After collecting your luggage and exiting customs into the main Arrivals hall, your driver will be waiting directly outside the exit holding a sign with your name.",
    },
  ]

  await prisma.pageContent.upsert({
    where: { slug_locale: { slug, locale: "en" } },
    create: {
      slug,
      locale: "en",
      label: "Tirana Airport to Tirana City Center (2026/2027)",
      title: seoTitle,
      description: seoDescription,
      ogImage: HERO_IMG,
      sections: sections as unknown as object,
    },
    update: {
      label: "Tirana Airport to Tirana City Center (2026/2027)",
      title: seoTitle,
      description: seoDescription,
      ogImage: HERO_IMG,
      sections: sections as unknown as object,
    },
  })
  console.log(`OK: upserted ${slug} (en)`)
}

async function upsertDurresBeratShkoderGuide() {
  const slug = "blog/tirana-airport-to-durres-berat-shkoder"
  const seoTitle =
    "Tirana Airport to Durrës, Berat & Shkodër: Transfer & Taxi Guide (2026/2027)"
  const seoDescription =
    "Year-round 2026/2027 guide from Tirana Airport (TIA) to Durrës (€50, 40 min), Berat (€90, 1h 45m), and Shkodër (€90, 1h 30m). Compare fixed private transfers, taxis, and buses."

  const sections = [
    {
      id: "dbs-title",
      type: "heading",
      key: "title.heading",
      heading:
        "Tirana Airport to Durrës, Berat & Shkodër: Year-Round Transfer Guide (2026/2027)",
      level: 1,
    },
    { id: "dbs-cat", type: "text", key: "meta.category", body: "airport-transport" },
    {
      id: "dbs-excerpt",
      type: "text",
      key: "meta.excerpt",
      body: "Visiting Albania outside peak summer? Compare exact 2026/2027 fixed transfer prices, travel times, and bus connections from Tirana Airport (TIA) to Durrës, Berat, and Shkodër.",
    },
    {
      id: "dbs-takeaway",
      type: "text",
      key: "meta.quickTakeaway",
      body: "Direct fixed-price private transfers from Tirana Airport (TIA) in 2026/2027 cost €50 to Durrës (35–45 min), €90 to Shkodër (1h 30m), and €90 to Berat (1h 45m) per sedan (up to 4 passengers). While Durrës has a limited airport bus, reaching Berat or Shkodër by public transport requires transferring through Tirana's South & North Bus Terminal first, adding 60–90 minutes.",
    },
    { id: "dbs-pub", type: "text", key: "meta.publishedAt", body: PUBLISHED_AT },
    { id: "dbs-upd", type: "text", key: "meta.updatedAt", body: UPDATED_AT },
    { id: "dbs-rt", type: "text", key: "meta.readTime", body: "6" },
    { id: "dbs-author", type: "text", key: "meta.authorId", body: "landed-team" },
    {
      id: "dbs-related",
      type: "text",
      key: "meta.relatedDestinations",
      body: "durres, berat, shkoder, tirana, kruje",
    },
    {
      id: "dbs-hero",
      type: "image",
      key: "hero.image",
      src: HERO_IMG,
      alt: "Private airport transfer from Tirana International Airport to Durrës, Berat, and Shkodër",
    },
    {
      id: "dbs-b1",
      type: "text",
      key: "body.1",
      body: "Durrës, Berat, and Shkodër are Albania's three most popular year-round destinations outside Tirana — whether you are catching an Adriatic ferry in Durrës, exploring UNESCO Ottoman streets in Berat, or heading north to Shkodër and the Albanian Alps. Here is how to reach each city directly from Tirana International Airport (TIA) in 2026/2027.",
    },
    {
      id: "dbs-b2",
      type: "heading",
      key: "body.2",
      heading: "Quick comparison: Tirana Airport to Durrës, Berat & Shkodër",
      level: 2,
    },
    {
      id: "dbs-b3",
      type: "table",
      key: "body.3",
      heading: "Fixed transfer fares & travel times from Tirana Airport (TIA)",
      headers: [
        "Destination",
        "Direct Drive",
        "Sedan (1–4 pax)",
        "Minivan (5–8 pax)",
        "Bus Option",
      ],
      rows: [
        [
          "Durrës",
          "35–45 min",
          "€50",
          "€60",
          "Limited direct bus (~€6, 45–60 min)",
        ],
        [
          "Shkodër",
          "1h 30m",
          "€90",
          "€100",
          "No direct TIA bus — via Tirana terminal (2.5–3h)",
        ],
        [
          "Berat",
          "1h 45m",
          "€90",
          "€110",
          "No direct TIA bus — via Tirana terminal (3h+)",
        ],
      ],
    },
    {
      id: "dbs-b4",
      type: "mid_cta",
      key: "body.4",
      heading: "Direct door-to-door pickup at TIA",
      question: "Book your fixed transfer to Durrës (€50), Berat (€90), or Shkodër (€90)",
      body: "Skip the Tirana bus terminal transfer. Fixed vehicle pricing, flight tracking, meet-and-greet, and cash or card on arrival.",
      items: ["Book fixed transfer", "See Durrës route (€50)"],
      headers: ["/book", "/transfers/tirana-airport-to-durres"],
    },
    {
      id: "dbs-b5",
      type: "heading",
      key: "body.5",
      heading: "How to get from Tirana Airport to Durrës (€50 fixed)",
      level: 2,
    },
    {
      id: "dbs-b6",
      type: "text",
      key: "body.6",
      body: "Durrës is just 33 km west of Tirana Airport (35–45 minutes via the SH2 highway), making it the fastest coastal transfer from TIA. A fixed private sedan costs €50 (€60 for a minivan up to 8 passengers) with direct drop-off at Durrës Port, beachfront hotels, or nearby Golem (€55). The Adis Travel airport bus runs several times per day for around €6, but does not cover late-night flights or hotel doors.",
    },
    {
      id: "dbs-b7",
      type: "heading",
      key: "body.7",
      heading: "How to get from Tirana Airport to Berat (€90 fixed)",
      level: 2,
    },
    {
      id: "dbs-b8",
      type: "text",
      key: "body.8",
      body: "Berat — Albania's UNESCO 'City of a Thousand Windows' — lies 115 km south of Tirana Airport (about 1h 45m by car). There is no direct bus from the airport to Berat: taking public transit means riding the airport shuttle into Tirana, transferring by city bus or taxi to the South & North Albania Bus Terminal, and catching a 2-hour coach to Berat. A direct fixed transfer costs €90 per sedan (€110 minivan) and drops you directly at Mangalem, Gorica, or Berat Castle.",
    },
    {
      id: "dbs-b9",
      type: "heading",
      key: "body.9",
      heading: "How to get from Tirana Airport to Shkodër (€90 fixed)",
      level: 2,
    },
    {
      id: "dbs-b10",
      type: "text",
      key: "body.10",
      body: "Shkodër is 85 km north of Tirana Airport (1h 30m direct via the SH1) and serves as the gateway to Lake Shkodër, Theth, Valbonë, and Montenegro. Because Shkodër is already north of the airport, taking the bus into Tirana city first backtracks in the wrong direction. A direct private transfer from TIA costs €90 per sedan (€100 minivan) and takes you straight to your guesthouse in central Shkodër or Shiroka.",
    },
    {
      id: "dbs-b11",
      type: "heading",
      key: "body.11",
      heading: "Can you book a return transfer back to Tirana Airport?",
      level: 2,
    },
    {
      id: "dbs-b12",
      type: "text",
      key: "body.12",
      body: "Yes. You can book a one-way or round-trip transfer in one checkout, or schedule a pickup directly from your hotel in Durrës, Berat, or Shkodër back to TIA. We recommend departing Durrës 2.5–3 hours before your flight, and Berat or Shkodër at least 4 hours before international departures.",
    },
    {
      id: "dbs-b13",
      type: "mid_cta",
      key: "body.13",
      heading: "Planning multiple stops in Albania?",
      question: "Check all 2026/2027 Tirana Airport fixed taxi prices",
      body: "Compare Sedan and Minivan fares for 20+ destinations across Albania and Kosovo, with 24/7 WhatsApp support.",
      items: ["Book your transfer", "Full TIA price table"],
      headers: ["/book", "/blog/tirana-airport-taxi-prices"],
    },
    {
      id: "dbs-faq1",
      type: "faq_item",
      key: "faq.1",
      question: "How much is a taxi from Tirana Airport to Durrës?",
      answer:
        "A pre-booked fixed private transfer from Tirana Airport (TIA) to Durrës costs €50 for a sedan (1–4 passengers) or €60 for a minivan (5–8 passengers). The drive takes 35–45 minutes directly to your hotel or Durrës ferry port.",
    },
    {
      id: "dbs-faq2",
      type: "faq_item",
      key: "faq.2",
      question: "How much is a taxi from Tirana Airport to Berat?",
      answer:
        "A fixed-price private transfer from Tirana Airport to Berat costs €90 for a sedan (up to 4 passengers) or €110 for a minivan (up to 8 passengers). The direct drive takes around 1 hour 45 minutes.",
    },
    {
      id: "dbs-faq3",
      type: "faq_item",
      key: "faq.3",
      question: "How much is a taxi from Tirana Airport to Shkodër?",
      answer:
        "A fixed-price private transfer from Tirana Airport to Shkodër costs €90 for a sedan (up to 4 passengers) or €100 for a minivan (up to 8 passengers), taking about 1 hour 30 minutes door-to-door.",
    },
    {
      id: "dbs-faq4",
      type: "faq_item",
      key: "faq.4",
      question: "Is there a direct bus from Tirana Airport to Berat or Shkodër?",
      answer:
        "No. There is no regular direct bus from Tirana Airport to Berat or Shkodër. By bus, you must first travel to Tirana's South & North Albania Bus Terminal and transfer to a regional coach, which typically takes 2.5 to 3+ hours total.",
    },
    {
      id: "dbs-faq5",
      type: "faq_item",
      key: "faq.5",
      question: "Can I get a transfer from Tirana Airport to Durrës, Berat, or Shkodër at night?",
      answer:
        "Yes. Landed Albania operates 24/7 with no night surcharge — late-night and early-morning flights pay the exact same fixed rate (€50 Durrës, €90 Berat, €90 Shkodër) with flight tracking included.",
    },
    {
      id: "dbs-faq6",
      type: "faq_item",
      key: "faq.6",
      question: "Are child seats available for longer drives to Berat and Shkodër?",
      answer:
        "Yes. Infant carriers, child seats, and booster seats can be added directly during online booking so your vehicle arrives ready for family travel.",
    },
  ]

  await prisma.pageContent.upsert({
    where: { slug_locale: { slug, locale: "en" } },
    create: {
      slug,
      locale: "en",
      label: "Tirana Airport to Durrës, Berat & Shkodër (2026/2027)",
      title: seoTitle,
      description: seoDescription,
      ogImage: HERO_IMG,
      sections: sections as unknown as object,
    },
    update: {
      label: "Tirana Airport to Durrës, Berat & Shkodër (2026/2027)",
      title: seoTitle,
      description: seoDescription,
      ogImage: HERO_IMG,
      sections: sections as unknown as object,
    },
  })
  console.log(`OK: upserted ${slug} (en)`)
}

async function main() {
  await upsertTiranaCityGuide()
  await upsertDurresBeratShkoderGuide()
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
