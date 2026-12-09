/**
 * Context-aware converter that replaces Landed's own fixed fares inside the
 * price-guide blog posts with live `{{price:<zone>}}` / `{{priceRange:...}}`
 * placeholders across all 7 languages, while leaving bus fares and street-taxi
 * competitor estimates untouched.
 *
 * Defaults to DRY RUN. Pass `--apply` to write changes to PostgreSQL.
 *
 * Usage:
 *   npm run pricing:placeholders:blog              # dry run preview
 *   npm run pricing:placeholders:blog -- --apply   # apply to DB
 *   docker compose exec app npm run pricing:placeholders:blog -- --apply
 */
import { prisma } from "@/lib/db"
import { parseSections, type PageSection } from "@/lib/page-content-shared"

/** Map multilingual city names (EN/IT/DE/PL/TR/UK/RU) in table rows → canonical zone slug. */
const CITY_ROW_PATTERNS: Array<{ zone: string; re: RegExp }> = [
  { zone: "ksamil", re: /\bksamil|ксамил|ксаміл/i },
  { zone: "sarande", re: /\bsarand[eëa]|саранд/i },
  { zone: "dhermi", re: /\bdh[eë]rmi|дерм[иі]/i },
  { zone: "theth", re: /\btheth|тет[иі]?\b/i },
  { zone: "shkoder", re: /\bshkod[eë]r|shkodra|scutari|шкодер|шкодр/i },
  { zone: "berat", re: /\bberat|берат/i },
  { zone: "vlore", re: /\bvlor[eëa]|wlora|valona|avlony|вл[еёоь]+р/i },
  { zone: "durres", re: /\bdurr[eë]s|durazzo|d[ıi]ra[cç]|дуррес/i },
  { zone: "tirana", re: /\btiran[aëey]?|тиран|тіран/i },
]

function detectZoneFromLabel(label: string): string | null {
  for (const { zone, re } of CITY_ROW_PATTERNS) {
    if (re.test(label)) return zone
  }
  return null
}

function replaceExactEuro(
  text: string,
  amount: number,
  token: string,
): { text: string; count: number } {
  if (!text) return { text, count: 0 }
  let count = 0
  const prefixRe = new RegExp(
    `(?<![\\d~–—-])€\\s*${amount}(?!\\d|[.,]\\d|[–—-])`,
    "g",
  )
  let next = text.replace(prefixRe, () => {
    count += 1
    return token
  })
  const suffixRe = new RegExp(
    `(?<![\\d~–—-])${amount}\\s*€(?![\\d–—-])`,
    "g",
  )
  next = next.replace(suffixRe, () => {
    count += 1
    return token
  })
  return { text: next, count }
}

function replaceRangeEuro(
  text: string,
  low: number,
  high: number,
  token: string,
): { text: string; count: number } {
  if (!text) return { text, count: 0 }
  let count = 0
  // Matches €150–€180, €150 – 180, 150 €–180 €, 150€ – 180€, 150–180 €
  const re = new RegExp(
    `(?:€\\s*${low}\\s*[–—-]\\s*€?\\s*${high}|${low}\\s*€?\\s*[–—-]\\s*${high}\\s*€)(?!\\d)`,
    "g",
  )
  const next = text.replace(re, () => {
    count += 1
    return token
  })
  return { text: next, count }
}

function convertBeratPost(sections: PageSection[]): {
  sections: PageSection[]
  count: number
} {
  let count = 0
  const sub = (text: string) => {
    // Only replace standalone €90 or €70 (Landed Berat fare); never touches €105–€120 taxi ranges.
    let out = text
    for (const amt of [90, 70]) {
      const r = replaceExactEuro(out, amt, "{{price:berat}}")
      out = r.text
      count += r.count
    }
    return out
  }

  const next = sections.map((sec) => {
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      return {
        ...sec,
        rows: sec.rows.map((row) => row.map(sub)),
      }
    }
    if (sec.type === "list" && Array.isArray(sec.items)) {
      return { ...sec, items: sec.items.map(sub) }
    }
    if (sec.type === "faq") {
      return {
        ...sec,
        question: sec.question ? sub(sec.question) : sec.question,
        answer: sec.answer ? sub(sec.answer) : sec.answer,
      }
    }
    if (typeof sec.body === "string") {
      return { ...sec, body: sub(sec.body) }
    }
    return sec
  })

  return { sections: next, count }
}

function convertSarandaKsamilPost(sections: PageSection[]): {
  sections: PageSection[]
  count: number
} {
  let count = 0
  const subRange = (text: string) => {
    const r = replaceRangeEuro(text, 150, 180, "{{priceRange:sarande,ksamil}}")
    count += r.count
    return r.text
  }

  const next = sections.map((sec) => {
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      return {
        ...sec,
        rows: sec.rows.map((row, rowIdx) =>
          // Row 0 is Landed Private Transfer; leave bus/taxi/rental rows untouched.
          rowIdx === 0 ? row.map(subRange) : row,
        ),
      }
    }
    if (typeof sec.body === "string") {
      return { ...sec, body: subRange(sec.body) }
    }
    return sec
  })

  return { sections: next, count }
}

function convertUberInAlbaniaPost(
  sections: PageSection[],
  locale: string,
): {
  sections: PageSection[]
  count: number
} {
  let count = 0

  const next = sections.map((sec) => {
    // 1) Tables: transit options table (Landed row) & destination route fare overview table.
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      const nextRows = sec.rows.map((row) => {
        const firstCell = row[0] ?? ""

        // Row 0 in EN transit options: ["Landed Private Transfer", "€25 (Fixed Flat Rate)", ...]
        if (/landed/i.test(firstCell)) {
          return row.map((cell, idx) => {
            if (idx === 0) return cell
            const r = replaceExactEuro(cell, 25, "{{price:tirana}}")
            count += r.count
            return r.text
          })
        }

        // Route & fare overview tables (9 rows in EN, 5 rows in DE/IT/PL/RU/TR/UK):
        // Column 0 names the destination; last column (EN) or price column (localized) has Landed's fare.
        const zone = detectZoneFromLabel(firstCell)
        if (!zone) return row

        // EN 5-col table: last column (index 4) is "Landed Private Transfer" ("€50 (Fixed)").
        if (row.length >= 5) {
          const lastIdx = row.length - 1
          const cell = row[lastIdx]
          if (/€\s*\d+/.test(cell)) {
            count += 1
            const copy = [...row]
            copy[lastIdx] = cell.replace(
              /€\s*\d+(?:[.,]\d{1,2})?/,
              () => `{{price:${zone}}}`,
            )
            return copy
          }
          return row
        }

        // Non-EN 3-col table: ["Aeroporto TIA ➔ Durazzo / Golem", "35 – 45 min", "€40 – €50" | "40 € – 50 €" | "40 – 50 €" | "40€ – 50€"]
        if (row.length === 3 && /➔|->|→/.test(firstCell)) {
          const lastIdx = 2
          const cell = row[lastIdx]
          const rangeRe =
            /(?:€\s*\d+\s*[–—-]\s*€?\s*\d+|\d+\s*€?\s*[–—-]\s*\d+\s*€)/
          if (rangeRe.test(cell)) {
            count += 1
            const copy = [...row]
            copy[lastIdx] = cell.replace(rangeRe, () => `{{price:${zone}}}`)
            return copy
          }
        }

        return row
      })

      return { ...sec, rows: nextRows }
    }

    // 2) EN route summary paragraphs mentioning Landed's fixed fares.
    if (locale === "en" && sec.type === "text" && typeof sec.body === "string") {
      let body = sec.body
      // Sarandë + Ksamil paragraph
      if (/Sarand[eë]/i.test(body) && /Ksamil/i.test(body)) {
        const r1 = replaceExactEuro(body, 170, "{{price:sarande}}")
        body = r1.text
        count += r1.count
        const r2 = replaceExactEuro(body, 180, "{{price:ksamil}}")
        body = r2.text
        count += r2.count
      }
      // Vlorë + Dhërmi paragraph
      if (/Vlor[eë]/i.test(body) && /Dh[eë]rmi/i.test(body)) {
        const r1 = replaceExactEuro(body, 120, "{{price:vlore}}")
        body = r1.text
        count += r1.count
        const r2 = replaceExactEuro(body, 130, "{{price:dhermi}}")
        body = r2.text
        count += r2.count
      }
      // Durrës + Berat + Shkodër + Theth paragraph (Berat & Shkodër both €90!)
      if (/Durr[eë]s/i.test(body) && /Berat/i.test(body) && /Shkod[eë]r/i.test(body)) {
        const rDurres = replaceExactEuro(body, 50, "{{price:durres}}")
        body = rDurres.text
        count += rDurres.count
        const rTheth = replaceExactEuro(body, 200, "{{price:theth}}")
        body = rTheth.text
        count += rTheth.count
        // First standalone €90 belongs to Berat, second belongs to Shkodër.
        let ninetyIdx = 0
        body = body.replace(/(?<![\d~–—-])€\s*90(?!\d|[.,]\d|[–—-])/g, (m) => {
          ninetyIdx += 1
          if (ninetyIdx === 1) {
            count += 1
            return "{{price:berat}}"
          }
          if (ninetyIdx === 2) {
            count += 1
            return "{{price:shkoder}}"
          }
          return m
        })
      }

      if (body !== sec.body) {
        return { ...sec, body }
      }
    }

    return sec
  })

  return { sections: next, count }
}

async function main() {
  const apply = process.argv.includes("--apply")
  console.log(
    apply
      ? "APPLY MODE — converting blog price guides to live {{price:<zone>}} placeholders...\n"
      : "DRY RUN MODE — previewing blog placeholder conversions (pass --apply to write)...\n",
  )

  const targetSlugs = [
    "blog/is-there-uber-in-albania",
    "blog/tirana-airport-to-berat-transfer-private-taxi-bus-price-guide-2026",
    "blog/tirana-airport-to-saranda-ksamil",
  ]

  const rows = await prisma.pageContent.findMany({
    where: { slug: { in: targetSlugs } },
    orderBy: [{ slug: "asc" }, { locale: "asc" }],
  })

  let updatedRows = 0
  let totalTokens = 0

  for (const row of rows) {
    const sections = parseSections(row.sections)
    let result: { sections: PageSection[]; count: number }

    if (
      row.slug ===
      "blog/tirana-airport-to-berat-transfer-private-taxi-bus-price-guide-2026"
    ) {
      result = convertBeratPost(sections)
    } else if (row.slug === "blog/tirana-airport-to-saranda-ksamil") {
      result = convertSarandaKsamilPost(sections)
    } else {
      result = convertUberInAlbaniaPost(sections, row.locale)
    }

    if (result.count === 0) continue

    updatedRows += 1
    totalTokens += result.count
    console.log(
      `  [blog] ${row.slug} (${row.locale}) — ${result.count} placeholder(s)`,
    )

    if (apply) {
      await prisma.pageContent.update({
        where: { id: row.id },
        data: { sections: result.sections },
      })
    }
  }

  console.log(
    `\nSummary (${apply ? "APPLIED" : "DRY RUN"}): ${updatedRows} blog row(s) (${totalTokens} tokens).`,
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
