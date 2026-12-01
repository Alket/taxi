/**
 * Typo-tolerant place search for the homepage booking form (desktop + mobile).
 *
 * Handles:
 * 1. Diacritics & punctuation ("durres" → "Durrës", "vlore" → "Vlorë")
 * 2. Damerau–Levenshtein edits including swapped letters ("kasmil" → "Ksamil")
 * 3. Common Albanian / tourist spelling aliases ("valona", "durazzo", "rinas", etc.)
 */

const PLACE_ALIASES: Record<string, readonly string[]> = {
  tirana: ["tiran", "tirane", "rinas", "tia", "mother teresa"],
  durres: ["durres", "durazzo", "durresi"],
  vlore: ["vlora", "vlore", "valona"],
  sarande: ["saranda", "sarande", "saranta"],
  ksamil: ["ksamil", "ksamili"],
  shkoder: ["shkodra", "shkoder", "scutari"],
  berat: ["berat", "berati"],
  gjirokaster: ["gjirokastra", "gjirokaster", "argirocastro"],
  himare: ["himara", "himare"],
  dhermi: ["dhermi", "dhermiu", "drymades"],
  pogradec: ["pogradec", "pogradeci"],
  korce: ["korca", "korce", "korcha"],
  kruje: ["kruja", "kruje"],
  theth: ["theth", "thethi"],
  valbone: ["valbona", "valbone"],
  shengjin: ["shengjin", "shengjini", "rana e hedhun"],
  velipoje: ["velipoja", "velipoje"],
  golem: ["golem", "golemi"],
  qeparo: ["qeparo", "qeparoi"],
  borsh: ["borsh", "borshi"],
  jale: ["jala", "jale"],
  orikum: ["orikum", "orikumi"],
  radhime: ["radhima", "radhime"],
  elbasan: ["elbasan", "elbasani"],
  fier: ["fier", "fieri"],
  lezhe: ["lezha", "lezhe"],
  kukes: ["kukes", "kukesi"],
}

export function normalizePlaceSearch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/** Optimal string alignment (Damerau–Levenshtein) distance with early exit. */
function damerauLevenshtein(a: string, b: string, maxDist: number): number {
  const m = a.length
  const n = b.length
  if (Math.abs(m - n) > maxDist) return maxDist + 1
  if (m === 0) return n
  if (n === 0) return m

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  )
  for (let i = 0; i <= m; i += 1) dp[i][0] = i
  for (let j = 0; j <= n; j += 1) dp[0][j] = j

  for (let i = 1; i <= m; i += 1) {
    let rowMin = maxDist + 1
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let val = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      )
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + cost) // transposition (ks ↔ sk)
      }
      dp[i][j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDist) return maxDist + 1
  }

  return dp[m][n]
}

function maxTyposFor(length: number): number {
  if (length <= 3) return 0
  if (length <= 6) return 1
  return 2
}

/** Expand a normalized label with any known Albanian/tourist aliases. */
function searchableTermsForLabel(normalizedLabel: string): string[] {
  const words = normalizedLabel.split(" ").filter(Boolean)
  const terms = new Set<string>(words)
  terms.add(normalizedLabel)

  for (const [canonical, aliases] of Object.entries(PLACE_ALIASES)) {
    if (
      normalizedLabel.includes(canonical) ||
      aliases.some((alias) => normalizedLabel.includes(alias))
    ) {
      terms.add(canonical)
      for (const alias of aliases) terms.add(alias)
    }
  }
  return [...terms]
}

/**
 * Return a match score (0 = best, higher = fuzzier, `null` = no match).
 * Matches exact prefix → substring → alias → typo-tolerant word/prefix match.
 */
const MAX_QUERY_CHARS = 80

export function scorePlaceMatch(label: string, rawQuery: string): number | null {
  const query = normalizePlaceSearch(rawQuery.slice(0, MAX_QUERY_CHARS))
  if (!query) return 0

  const normLabel = normalizePlaceSearch(label)
  if (!normLabel) return null

  if (normLabel === query) return 0
  if (normLabel.startsWith(query)) return 1
  if (normLabel.includes(query)) return 2

  const terms = searchableTermsForLabel(normLabel)
  for (const term of terms) {
    if (term === query) return 1.5
    if (term.startsWith(query)) return 2.5
    if (term.includes(query)) return 3
  }

  // Multi-word query: every token must match at least one term (exact or fuzzy)
  const queryTokens = query.split(" ").filter(Boolean)
  let totalPenalty = 0

  for (const token of queryTokens) {
    const allowed = maxTyposFor(token.length)
    let bestTokenScore: number | null = null

    for (const term of terms) {
      if (term.startsWith(token) || term.includes(token)) {
        bestTokenScore = 0
        break
      }
      if (allowed === 0) continue

      // Full-word fuzzy match (e.g. "kasmil" vs "ksamil")
      const fullDist = damerauLevenshtein(token, term, allowed)
      if (fullDist <= allowed) {
        bestTokenScore =
          bestTokenScore == null ? fullDist : Math.min(bestTokenScore, fullDist)
      }

      // Prefix fuzzy match for partial typing (e.g. "kasm" vs "ksamil")
      if (term.length > token.length) {
        const prefixDist = damerauLevenshtein(
          token,
          term.slice(0, token.length),
          allowed,
        )
        if (prefixDist <= allowed) {
          const score = prefixDist + 0.5
          bestTokenScore =
            bestTokenScore == null ? score : Math.min(bestTokenScore, score)
        }
      }
    }

    if (bestTokenScore == null) return null
    totalPenalty += bestTokenScore
  }

  return 4 + totalPenalty
}

/** Filter and rank options by match quality (best matches first). */
export function filterPlaceOptions<T extends { label: string }>(
  options: readonly T[],
  rawQuery: string,
): T[] {
  const query = rawQuery.slice(0, MAX_QUERY_CHARS).trim()
  if (!query) return [...options]

  const scored: { item: T; score: number; index: number }[] = []
  options.forEach((item, index) => {
    const score = scorePlaceMatch(item.label, query)
    if (score !== null) {
      scored.push({ item, score, index })
    }
  })

  scored.sort((a, b) => a.score - b.score || a.index - b.index)
  return scored.map((entry) => entry.item)
}
