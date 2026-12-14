// Singlet IDs are a color letter plus a number: R12, B3, W7.
// Pure helpers only: no Vue, no Supabase.

export const COLORS = [
  { code: 'R', name: 'Red' },
  { code: 'B', name: 'Black' },
  { code: 'W', name: 'White' },
]
export const COLOR_CODES = COLORS.map((c) => c.code)
export const colorName = (code) => COLORS.find((c) => c.code === code)?.name ?? code

// Sizes, smallest first, for the size pickers and for sorting by size.
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']

export const label = (s) => `${s.color}${s.number}`

// "r12", "R 12", "R-12" → { color: 'R', number: 12 }. Anything else → null.
export function parseId(text) {
  const m = String(text ?? '').trim().toUpperCase().match(/^([RBW])\s*-?\s*(\d{1,4})$/)
  return m ? { color: m[1], number: Number(m[2]) } : null
}

// Rack order: Red, Black, White, then number (so R2 comes before R12).
export function compareSinglets(a, b) {
  return COLOR_CODES.indexOf(a.color) - COLOR_CODES.indexOf(b.color) || a.number - b.number
}

// "m", "Medium", "xxl", "2xl" → "M", "M", "2XL", "2XL". Anything that isn't a size → null.
const SIZE_WORDS = { 'X-SMALL': 'XS', 'EXTRA SMALL': 'XS', SMALL: 'S', SM: 'S', MEDIUM: 'M', MED: 'M', MD: 'M', LARGE: 'L', LG: 'L', 'X-LARGE': 'XL', 'EXTRA LARGE': 'XL', XXL: '2XL', 'XX-LARGE': '2XL', XXXL: '3XL', 'XXX-LARGE': '3XL' }
export function normalizeSize(text) {
  const t = String(text ?? '').trim().toUpperCase().replace(/\s+/g, ' ')
  if (!t) return null
  const s = SIZE_WORDS[t] ?? t
  return SIZES.includes(s) ? s : null
}

export function sizeRank(size) {
  const i = SIZES.indexOf(String(size ?? '').toUpperCase())
  return i === -1 ? SIZES.length : i
}

// Status of one singlet: 'rack' (unassigned, on the rack), 'assigned' (has an owner, on the rack),
// 'out' (with the wrestler).
export function status(s) {
  if (s.is_out) return 'out'
  return s.wrestler_id ? 'assigned' : 'rack'
}

// "R 1-20" style bulk add: every number in [from, to] that isn't already taken for that color.
export function rangeToAdd(existing, color, from, to, size = null) {
  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  if (!COLOR_CODES.includes(color) || !Number.isInteger(lo) || lo < 1 || hi > 9999) return []
  const taken = new Set(existing.filter((s) => s.color === color).map((s) => s.number))
  const rows = []
  for (let n = lo; n <= hi; n++) if (!taken.has(n)) rows.push({ color, number: n, size: size || null })
  return rows
}
