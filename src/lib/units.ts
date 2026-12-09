/**
 * Guesses an office supply's unit of issue from its name, e.g.
 * "Bond paper short" → ream, "Insecticide spray" → bottle, "Masking tape" → roll.
 * Rules are checked in order (most specific first); null means no guess.
 * Every unit returned is one of UNITS in constants.ts.
 */
const RULES: [RegExp, string][] = [
  // counted per piece even though the name mentions tape/paper
  [/\b(correction|tape dispenser|stapler|puncher|clipboard|paper cutter)\b/, 'pc'],
  [/\b(toner|cartridges?|ink cart)/, 'cartridge'],
  [/\bgallons?\b/, 'gallon'],
  [/\b(bond|reams?|copy paper|(a4|a3|legal|letter|long|short) (size )?paper|paper (a4|a3|legal|letter|long|short))\b/, 'ream'],
  [
    /\b(spray|sprays|liquid|bleach|bleaching|dishwash(ing)?|cleaners?|alcohol|disinfectant|sanitizer|insecticide|cologne|muriatic|zonrox|lysol|fabric conditioner|toilet bowl|ink refill|refill ink|ink bottle|glue|liquid soap)\b/,
    'bottle',
  ],
  [/\b(tapes?|tissue|toilet paper|paper towels?|rolls?|twine|cling ?wrap|packing tape|masking|scotch)\b/, 'roll'],
  [/\b(staple wires?|staples|paper ?clips?|fasteners?|push ?pins?|thumb ?tacks?|rubber bands?|binder clips?|chalks?)\b/, 'box'],
  [
    /\b(pens?|ballpens?|pencils?|markers?|highlighters?|cutters?|scissors|folders?|boards?|frames?|erasers?|rulers?|notebooks?|log ?books?|record books?|calculators?|mouse|keyboards?|flash ?drives?|usb|brooms?|mops?|dust ?pans?|trash ?cans?|pails?|dippers?|rugs?|sign ?pens?|stamp pads?|staple removers?)\b/,
    'pc',
  ],
  [/\b(bags?|sando|plastics?|photo paper|sticker paper|specialty paper|envelopes?|powder|detergent|sachets?|garbage|trash bags?|sponges?|soap bars?)\b/, 'pack'],
  [/\bsets?\b/, 'set'],
]

export function detectUnit(name: string): string | null {
  const n = name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!n) return null
  for (const [re, unit] of RULES) if (re.test(n)) return unit
  return null
}
