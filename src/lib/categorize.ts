import type { Category, Supply } from '@/types'

/**
 * Suggests a supply category for an item name, among the categories that exist.
 * 1. Keyword rules: "Insecticide spray" is a cleaning item, so it goes to the
 *    category whose name looks like Janitorial / Cleaning, and so on.
 * 2. Otherwise, the category of the saved item whose name shares the most words
 *    (e.g. "Gel Pen Red" follows "Gel Pen Black").
 * Returns a category id, or null when there is no good guess.
 */
const KINDS: { item: RegExp; category: RegExp }[] = [
  {
    // cleaning and housekeeping
    item: /\b(bleach|bleaching|spray|insecticide|disinfectant|dishwash(ing)?|cleaners?|detergent|powder|soap|tissue|toilet|trash|garbage|sando|plastic|brooms?|mops?|sponges?|alcohol|sanitizer|zonrox|lysol|muriatic|fabric conditioner|air freshener|rags?|dust ?pans?|pails?)\b/,
    category: /janitor|clean|housekeep|sanitat|maintenance/,
  },
  {
    // printer consumables
    item: /\b(toner|ink|cartridges?|ribbon|drum)\b/,
    category: /ink|toner|printer|ict|computer/,
  },
  {
    // paper stock
    item: /\b(bond|paper|reams?|boards?|cartolina|manila|newsprint|photo ?paper|sticker)\b/,
    category: /paper/,
  },
  {
    // everything on a desk
    item: /\b(pens?|ballpens?|pencils?|markers?|highlighters?|tapes?|staples?|stapler|clips?|fasteners?|cutters?|scissors|correction|frames?|folders?|envelopes?|glue|erasers?|rulers?|notebooks?|log ?books?|stamp|pins?|rubber bands?|calculators?|puncher|clipboard)\b/,
    category: /office|desk|stationer/,
  },
]

/** Words that say nothing about what an item is. */
const NOISE = new Set(['big', 'small', 'medium', 'large', 'jumbo', 'long', 'short', 'black', 'blue', 'red', 'green', 'yellow', 'white', 'pink', 'size', 'pc', 'pcs', 'per', 'and', 'with', 'of', 'the', 'x'])

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^\d+$/.test(w) && !NOISE.has(w))

export function detectCategory(name: string, categories: Category[], supplies: Supply[] = [], selfId?: string): string | null {
  const n = name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!n || categories.length === 0) return null

  for (const kind of KINDS) {
    if (!kind.item.test(n)) continue
    const match = categories.find((c) => kind.category.test(c.name.toLowerCase()) || kind.category.test(c.code.toLowerCase()))
    if (match) return match.id
  }

  const mine = new Set(words(n))
  if (mine.size === 0) return null
  const valid = new Set(categories.map((c) => c.id))
  let best: { id: string; score: number } | null = null
  for (const s of supplies) {
    if (s.id === selfId || !valid.has(s.categoryId)) continue
    const score = words(s.name).filter((w) => mine.has(w)).length
    if (score > 0 && (!best || score > best.score)) best = { id: s.categoryId, score }
  }
  return best?.id ?? null
}
