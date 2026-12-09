/**
 * Context-aware converter that replaces Landed's own fixed fares inside
 * price-guide blog posts with live `{{price:<zone>}}`, `{{sedanPrice:<zone>}}`,
 * `{{minivanPrice:<zone>}}`, and `{{priceRange:...}}` placeholders across all
 * languages, while leaving bus fares and street-taxi competitor estimates
 * untouched.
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

/** Map multilingual city names (EN/IT/DE/PL/TR/UK/RU) → canonical zone slug. */
const CITY_ROW_PATTERNS: Array<{ zone: string; re: RegExp }> = [
  { zone: "gjiri-i-lalzit", re: /gjiri\s+i\s+lalzit|bay\s+of\s+lalzi|lalzi/i },
  { zone: "ksamil", re: /\bksamil|ксамил|ксаміл/i },
  { zone: "sarande", re: /\bsarand[eëa]|саранд/i },
  { zone: "dhermi", re: /\bdh[eë]rmi|дерм[иі]/i },
  { zone: "himare", re: /\bhimar[eëa]|химар/i },
  { zone: "gjirokaster", re: /\bgjirokast[eë]r|gjirokastra|argirocastro|гирокастр/i },
  { zone: "radhime", re: /\bradh[iî]m[eëa]/i },
  { zone: "permet", re: /\bp[eë]rmet/i },
  { zone: "koman", re: /\bkoman/i },
  { zone: "pogradec", re: /\bpogradec/i },
  { zone: "korce", re: /\bkor[cç][eëa]/i },
  { zone: "theth", re: /\btheth|тет[иі]?\b/i },
  { zone: "valbone", re: /\bvalbon[eëa]/i },
  { zone: "prizren", re: /\bprizren/i },
  { zone: "pristina", re: /\bpristina|prishtin[eëa]/i },
  { zone: "shengjin", re: /\bsh[eë]ngjin/i },
  { zone: "shkoder", re: /\bshkod[eë]r|shkodra|scutari|шкодер|шкодр/i },
  { zone: "berat", re: /\bberat|берат/i },
  { zone: "vlore", re: /\bvlor[eëa]|wlora|valona|avlony|вл[еёоь]+р/i },
  { zone: "elbasan", re: /\belbasan/i },
  { zone: "golem", re: /\bgolem|голем/i },
  { zone: "kruje", re: /\bkruj[eëa]/i },
  { zone: "durres", re: /\bdurr[eë]s|durazzo|d[ıi]ra[cç]|дуррес/i },
  { zone: "fier", re: /\bfier\b/i },
  { zone: "kavaje", re: /\bkavaj[eëa]/i },
  { zone: "kukes", re: /\bkuk[eë]s/i },
  { zone: "lezhe", re: /\blezh[eëa]/i },
  { zone: "lushnje", re: /\blushnj[eëa]/i },
  { zone: "peshkopi", re: /\bpeshkopi/i },
  { zone: "tepelene", re: /\btepelen[eëa]/i },
  { zone: "velipoje", re: /\bvelipoj[eëa]/i },
  { zone: "tirana", re: /\btiran[aëey]?|тиран|тіран/i },
]

function detectZoneFromLabel(label: string): string | null {
  for (const { zone, re } of CITY_ROW_PATTERNS) {
    if (re.test(label)) return zone
  }
  return null
}

function zoneFromTransferHref(href: string): string | null {
  const m = href.match(/\/transfers\/tirana-airport-to-([a-z0-9-]+)/i)
  if (!m) return null
  return detectZoneFromLabel(m[1].replace(/-/g, " ")) ?? m[1].toLowerCase()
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

function replaceSinglePriceCell(
  cell: string,
  token: string,
): { text: string; count: number } {
  if (!cell) return { text: cell, count: 0 }
  let count = 0
  const re = /(?:€\s*\d+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?\s*€)/
  if (!re.test(cell)) return { text: cell, count: 0 }
  const text = cell.replace(re, () => {
    count += 1
    return token
  })
  return { text, count }
}

/**
 * Replace city-paired euro mentions in prose/SEO/takeaway across EN/DE/TR/IT:
 * e.g. "Tirana €20", "€20 to Tirana", "Durrës (€50)", "€50 nach Durrës",
 * "€90 to Berat or Shkodër", "€120 per Valona", "€170 für Sarandë", "€180 to Ksamil".
 */
function replaceKnownCityFareList(text: string): {
  text: string
  count: number
} {
  if (!text) return { text, count: 0 }
  let out = text
  let count = 0

  const pairs: Array<{ amounts: number[]; zone: string; cityRe: RegExp }> = [
    { amounts: [20, 25], zone: "tirana", cityRe: /tiran[aëey]?/i },
    { amounts: [50, 40], zone: "durres", cityRe: /durr[eë]s|durazzo|d[ıi]ra[cç]/i },
    { amounts: [55, 45], zone: "golem", cityRe: /golem/i },
    { amounts: [120, 110], zone: "vlore", cityRe: /vlor[eëa]|valona/i },
    { amounts: [170], zone: "sarande", cityRe: /sarand[eëa]/i },
    { amounts: [180, 165], zone: "ksamil", cityRe: /ksamil/i },
  ]

  for (const { amounts, zone, cityRe } of pairs) {
    if (!cityRe.test(out)) continue
    for (const amt of amounts) {
      const r = replaceExactEuro(out, amt, `{{price:${zone}}}`)
      out = r.text
      count += r.count
    }
  }

  // Handle Berat / Shkodër (both €90 in older copy; Berat €70 / Shkodër €80 in newer copy).
  const hasBerat = /\bberat\b/i.test(out)
  const hasShkoder = /shkod[eë]r|shkodra|scutari/i.test(out)
  if (hasBerat && hasShkoder) {
    // Replace distinct amounts first (€70 → berat, €80 → shkoder)
    let r = replaceExactEuro(out, 70, "{{price:berat}}")
    out = r.text
    count += r.count
    r = replaceExactEuro(out, 80, "{{price:shkoder}}")
    out = r.text
    count += r.count

    // Replace €90 / 90 € based on nearest following or preceding city name.
    out = out.replace(
      /(?<![\d~–—-])(?:€\s*90|90\s*€)(?!\d|[.,]\d|[–—-])/g,
      (match, offset: number, full: string) => {
        const before = full.slice(Math.max(0, offset - 25), offset)
        const after = full.slice(offset, offset + 35)
        const nearBerat = /\bberat\b/i.test(before) || /\bberat\b/i.test(after)
        const nearShkoder =
          /shkod[eë]r|shkodra|scutari/i.test(before) ||
          /shkod[eë]r|shkodra|scutari/i.test(after)
        if (nearBerat && !nearShkoder) {
          count += 1
          return "{{price:berat}}"
        }
        if (nearShkoder && !nearBerat) {
          count += 1
          return "{{price:shkoder}}"
        }
        // Combined phrase like "€90 to Berat or Shkodër"
        if (nearBerat && nearShkoder) {
          count += 1
          return "{{priceRange:berat,shkoder}}"
        }
        return match
      },
    )
  } else if (hasBerat) {
    for (const amt of [90, 70]) {
      const r = replaceExactEuro(out, amt, "{{price:berat}}")
      out = r.text
      count += r.count
    }
  } else if (hasShkoder) {
    for (const amt of [90, 80]) {
      const r = replaceExactEuro(out, amt, "{{price:shkoder}}")
      out = r.text
      count += r.count
    }
  }

  return { text: out, count }
}

function isFaqSection(sec: PageSection): boolean {
  return sec.type === "faq" || sec.type === "faq_item"
}

/** Update `mid_cta` button labels whose `headers[i]` links to `/transfers/tirana-airport-to-<city>`. */
function convertMidCtaButtons(sec: PageSection): {
  sec: PageSection
  count: number
} {
  if (sec.type !== "mid_cta" || !Array.isArray(sec.items)) {
    return { sec, count: 0 }
  }
  let count = 0
  const hrefs = sec.headers ?? []
  const nextItems = sec.items.map((label, idx) => {
    const zone =
      (hrefs[idx] ? zoneFromTransferHref(hrefs[idx]) : null) ??
      detectZoneFromLabel(label)
    if (!zone) return label
    const r = replaceSinglePriceCell(label, `{{price:${zone}}}`)
    count += r.count
    return r.text
  })
  return {
    sec: count > 0 ? { ...sec, items: nextItems } : sec,
    count,
  }
}

function convertTiaPricesHubPost(
  description: string,
  sections: PageSection[],
): { description: string; sections: PageSection[]; count: number } {
  let count = 0
  const descRes = replaceKnownCityFareList(description)
  const nextDescription = descRes.text
  count += descRes.count

  const nextSections = sections.map((sec) => {
    // 4-column Sedan/Minivan fare tables: [Destination, Travel Time, Sedan, Minivan]
    if (
      sec.type === "table" &&
      Array.isArray(sec.rows) &&
      Array.isArray(sec.headers) &&
      sec.headers.length === 4 &&
      /minivan/i.test(sec.headers[3] ?? "")
    ) {
      const nextRows = sec.rows.map((row) => {
        if (row.length < 4) return row
        const zone = detectZoneFromLabel(row[0] ?? "")
        if (!zone) return row
        const copy = [...row]
        const s = replaceSinglePriceCell(copy[2], `{{sedanPrice:${zone}}}`)
        const m = replaceSinglePriceCell(copy[3], `{{minivanPrice:${zone}}}`)
        copy[2] = s.text
        copy[3] = m.text
        count += s.count + m.count
        return copy
      })
      return { ...sec, rows: nextRows }
    }

    // Mid-CTA buttons linking to /transfers/...
    if (sec.type === "mid_cta") {
      const res = convertMidCtaButtons(sec)
      count += res.count
      return res.sec
    }

    // Takeaway & body paragraphs listing fixed city fares
    if (sec.type === "text" && typeof sec.body === "string") {
      if (sec.key === "meta.quickTakeaway" || sec.key === "body.14") {
        const res = replaceKnownCityFareList(sec.body)
        count += res.count
        return res.count > 0 ? { ...sec, body: res.text } : sec
      }
    }

    // FAQs: Tirana Sedan (€20) / Minivan (€40) and Sarandë Sedan (€170)
    if (isFaqSection(sec) && typeof sec.answer === "string") {
      let answer = sec.answer
      if (/tiran[aëey]?/i.test(sec.question ?? "") || /tiran[aëey]?/i.test(answer)) {
        const s = replaceExactEuro(answer, 20, "{{sedanPrice:tirana}}")
        answer = s.text
        count += s.count
        const m = replaceExactEuro(answer, 40, "{{minivanPrice:tirana}}")
        answer = m.text
        count += m.count
      }
      if (/sarand[eëa]/i.test(answer)) {
        const s = replaceExactEuro(answer, 170, "{{sedanPrice:sarande}}")
        answer = s.text
        count += s.count
      }
      if (answer !== sec.answer) {
        return { ...sec, answer }
      }
    }

    return sec
  })

  return { description: nextDescription, sections: nextSections, count }
}

function convertTiranaCityCenterPost(
  description: string,
  sections: PageSection[],
): { description: string; sections: PageSection[]; count: number } {
  let count = 0
  const subTirana = (text: string) => {
    let out = text
    // Only standalone €20 (not €20–€25 range) and €40 (minivan)
    const s = replaceExactEuro(out, 20, "{{sedanPrice:tirana}}")
    out = s.text
    count += s.count
    const m = replaceExactEuro(out, 40, "{{minivanPrice:tirana}}")
    out = m.text
    count += m.count
    return out
  }

  const nextDescription = subTirana(description)
  const nextSections = sections.map((sec) => {
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      return {
        ...sec,
        rows: sec.rows.map((row) => row.map(subTirana)),
      }
    }
    if (sec.type === "mid_cta") {
      return {
        ...sec,
        heading: sec.heading ? subTirana(sec.heading) : sec.heading,
        question: sec.question ? subTirana(sec.question) : sec.question,
        body: sec.body ? subTirana(sec.body) : sec.body,
        items: sec.items?.map(subTirana),
      }
    }
    if (sec.type === "heading" && typeof sec.heading === "string") {
      return { ...sec, heading: subTirana(sec.heading) }
    }
    if (isFaqSection(sec)) {
      return {
        ...sec,
        question: sec.question ? subTirana(sec.question) : sec.question,
        answer: sec.answer ? subTirana(sec.answer) : sec.answer,
      }
    }
    if (sec.type === "text" && typeof sec.body === "string") {
      // Cross-link paragraph mentions Durrës (€50), Berat (€90), Shkodër (€90), Vlorë (€120), Sarandë (€170), Ksamil (€180)
      if (/Durr[eë]s/i.test(sec.body) && /Sarand[eëa]/i.test(sec.body)) {
        const r = replaceKnownCityFareList(sec.body)
        count += r.count
        return { ...sec, body: r.text }
      }
      return { ...sec, body: subTirana(sec.body) }
    }
    return sec
  })

  return { description: nextDescription, sections: nextSections, count }
}

function convertDurresBeratShkoderPost(
  description: string,
  sections: PageSection[],
): { description: string; sections: PageSection[]; count: number } {
  let count = 0
  const descRes = replaceKnownCityFareList(description)
  const nextDescription = descRes.text
  count += descRes.count

  const subCityText = (text: string, hint = "") => {
    const context = `${hint} ${text}`
    let out = text
    const isDurresOnly =
      /durr[eë]s|durazzo/i.test(context) &&
      !/berat/i.test(context) &&
      !/shkod[eë]r/i.test(context)
    const isBeratOnly =
      /berat/i.test(context) &&
      !/durr[eë]s|durazzo/i.test(context) &&
      !/shkod[eë]r/i.test(context)
    const isShkoderOnly =
      /shkod[eë]r/i.test(context) &&
      !/durr[eë]s|durazzo/i.test(context) &&
      !/berat/i.test(context)

    if (isDurresOnly) {
      for (const amt of [50, 40]) {
        const r = replaceExactEuro(out, amt, "{{sedanPrice:durres}}")
        out = r.text
        count += r.count
      }
      const m = replaceExactEuro(out, 60, "{{minivanPrice:durres}}")
      out = m.text
      count += m.count
      if (/golem/i.test(out)) {
        for (const amt of [55, 45]) {
          const g = replaceExactEuro(out, amt, "{{price:golem}}")
          out = g.text
          count += g.count
        }
      }
      return out
    }
    if (isBeratOnly) {
      for (const amt of [90, 70]) {
        const r = replaceExactEuro(out, amt, "{{sedanPrice:berat}}")
        out = r.text
        count += r.count
      }
      const m = replaceExactEuro(out, 110, "{{minivanPrice:berat}}")
      out = m.text
      count += m.count
      return out
    }
    if (isShkoderOnly) {
      for (const amt of [90, 80]) {
        const r = replaceExactEuro(out, amt, "{{sedanPrice:shkoder}}")
        out = r.text
        count += r.count
      }
      const m = replaceExactEuro(out, 100, "{{minivanPrice:shkoder}}")
      out = m.text
      count += m.count
      return out
    }
    const r = replaceKnownCityFareList(out)
    count += r.count
    return r.text
  }

  const nextSections = sections.map((sec) => {
    // Table with [Route, Drive Time, Sedan, Minivan, Bus Alternative]
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      const nextRows = sec.rows.map((row) => {
        if (row.length < 4) return row
        const zone = detectZoneFromLabel(row[0] ?? "")
        if (!zone) return row
        const copy = [...row]
        const s = replaceSinglePriceCell(copy[2], `{{sedanPrice:${zone}}}`)
        const m = replaceSinglePriceCell(copy[3], `{{minivanPrice:${zone}}}`)
        copy[2] = s.text
        copy[3] = m.text
        count += s.count + m.count
        return copy
      })
      return { ...sec, rows: nextRows }
    }
    if (sec.type === "mid_cta") {
      const btnRes = convertMidCtaButtons(sec)
      count += btnRes.count
      const nextQuestion = btnRes.sec.question
        ? subCityText(btnRes.sec.question)
        : btnRes.sec.question
      return { ...btnRes.sec, question: nextQuestion }
    }
    if (sec.type === "heading" && typeof sec.heading === "string") {
      return { ...sec, heading: subCityText(sec.heading) }
    }
    if (isFaqSection(sec)) {
      return {
        ...sec,
        answer: sec.answer
          ? subCityText(sec.answer, sec.question ?? "")
          : sec.answer,
      }
    }
    if (sec.type === "text" && typeof sec.body === "string") {
      return { ...sec, body: subCityText(sec.body) }
    }
    return sec
  })

  return { description: nextDescription, sections: nextSections, count }
}

function convertBeratPost(sections: PageSection[]): {
  sections: PageSection[]
  count: number
} {
  let count = 0
  const sub = (text: string) => {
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
    if (isFaqSection(sec)) {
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
    if (sec.type === "table" && Array.isArray(sec.rows)) {
      const nextRows = sec.rows.map((row) => {
        const firstCell = row[0] ?? ""

        if (/landed/i.test(firstCell)) {
          return row.map((cell, idx) => {
            if (idx === 0) return cell
            const r = replaceExactEuro(cell, 25, "{{price:tirana}}")
            count += r.count
            return r.text
          })
        }

        const zone = detectZoneFromLabel(firstCell)
        if (!zone) return row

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

    if (locale === "en" && sec.type === "text" && typeof sec.body === "string") {
      let body = sec.body
      if (/Sarand[eë]/i.test(body) && /Ksamil/i.test(body)) {
        const r1 = replaceExactEuro(body, 170, "{{price:sarande}}")
        body = r1.text
        count += r1.count
        const r2 = replaceExactEuro(body, 180, "{{price:ksamil}}")
        body = r2.text
        count += r2.count
      }
      if (/Vlor[eë]/i.test(body) && /Dh[eë]rmi/i.test(body)) {
        const r1 = replaceExactEuro(body, 120, "{{price:vlore}}")
        body = r1.text
        count += r1.count
        const r2 = replaceExactEuro(body, 130, "{{price:dhermi}}")
        body = r2.text
        count += r2.count
      }
      if (/Durr[eë]s/i.test(body) && /Berat/i.test(body) && /Shkod[eë]r/i.test(body)) {
        const rDurres = replaceExactEuro(body, 50, "{{price:durres}}")
        body = rDurres.text
        count += rDurres.count
        const rTheth = replaceExactEuro(body, 200, "{{price:theth}}")
        body = rTheth.text
        count += rTheth.count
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
    "blog/tirana-airport-taxi-prices",
    "blog/tirana-airport-to-tirana-city-center",
    "blog/tirana-airport-to-durres-berat-shkoder",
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
    let nextDescription = row.description
    let nextSections = sections
    let count = 0

    if (row.slug === "blog/tirana-airport-taxi-prices") {
      const r = convertTiaPricesHubPost(row.description, sections)
      nextDescription = r.description
      nextSections = r.sections
      count = r.count
    } else if (row.slug === "blog/tirana-airport-to-tirana-city-center") {
      const r = convertTiranaCityCenterPost(row.description, sections)
      nextDescription = r.description
      nextSections = r.sections
      count = r.count
    } else if (row.slug === "blog/tirana-airport-to-durres-berat-shkoder") {
      const r = convertDurresBeratShkoderPost(row.description, sections)
      nextDescription = r.description
      nextSections = r.sections
      count = r.count
    } else if (
      row.slug ===
      "blog/tirana-airport-to-berat-transfer-private-taxi-bus-price-guide-2026"
    ) {
      const r = convertBeratPost(sections)
      nextSections = r.sections
      count = r.count
    } else if (row.slug === "blog/tirana-airport-to-saranda-ksamil") {
      const r = convertSarandaKsamilPost(sections)
      nextSections = r.sections
      count = r.count
    } else {
      const r = convertUberInAlbaniaPost(sections, row.locale)
      nextSections = r.sections
      count = r.count
    }

    if (count === 0) continue

    updatedRows += 1
    totalTokens += count
    console.log(`  [blog] ${row.slug} (${row.locale}) — ${count} placeholder(s)`)

    if (apply) {
      await prisma.pageContent.update({
        where: { id: row.id },
        data: {
          description: nextDescription,
          sections: nextSections,
        },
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
