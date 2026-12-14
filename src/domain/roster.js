// Wrestler names, sorting, pasted rosters and search. Pure helpers only.
// A wrestler has first_name and last_name, plus `name` ("First Last") kept for display and history.

import { parseId, normalizeSize, sizeRank, rackNumber, COLOR_CODES } from './singlets.js'

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

export const fullName = (first, last) => clean(`${first ?? ''} ${last ?? ''}`)

// Split a typed full name: "Smith, Jake" or "Jake Smith" → { first: 'Jake', last: 'Smith' }.
export function splitName(raw) {
  const name = clean(raw)
  const m = name.match(/^([^,]+),\s*(.+)$/)
  if (m) return { first: clean(m[2]), last: clean(m[1]) }
  const parts = name.split(' ')
  return parts.length < 2 ? { first: '', last: name } : { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] }
}

// First and last for a stored wrestler (older rows may only have `name`).
export function nameParts(w) {
  if (w?.first_name || w?.last_name) return { first: clean(w.first_name), last: clean(w.last_name) }
  return splitName(w?.name)
}

export function lastFirst(w) {
  const { first, last } = nameParts(w)
  return first && last ? `${last}, ${first}` : first || last
}

const byText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })

// One pasted line per wrestler. Columns split by tabs (copied from a spreadsheet) or commas.
//   First <tab> Last <tab> Size     → spreadsheet columns (a header row is optional)
//   Jake Smith, M                   → full name, size
//   Smith, Jake, M                  → "Last, First" when the second part is a word and not a size
// A header row (e.g. "Last  First  Size") says which column is which.
// Returns { rows: [{ first_name, last_name, name, size }], skipped }.
const HEADER = {
  name: /^(name|wrestler|full\s*name|athlete)$/i,
  first: /^first(\s*name)?$/i,
  last: /^last(\s*name)?$/i,
  size: /^(size|singlet\s*size)$/i,
}

function readHeader(cols) {
  const map = {}
  cols.forEach((c, i) => {
    const key = Object.keys(HEADER).find((k) => HEADER[k].test(c))
    if (key && map[key] === undefined) map[key] = i
  })
  const named = map.name !== undefined || map.first !== undefined || map.last !== undefined
  return named ? map : null
}

export function parseRoster(text) {
  const rows = []
  const skipped = []
  let header = null
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    if (!raw.trim()) continue
    const tabbed = raw.includes('\t')
    const cols = (tabbed ? raw.split('\t') : raw.split(',')).map(clean)
    if (cols.every((c) => !c)) continue

    const h = readHeader(cols)
    if (h) {
      header = { ...h, tabbed }
      continue
    }

    let first = ''
    let last = ''
    let size = null
    if (header && header.tabbed === tabbed) {
      // A header only describes lines split the same way (a spreadsheet paste is all tabs).
      const at = (k) => (header[k] === undefined ? '' : cols[header[k]] ?? '')
      if (header.name !== undefined) ({ first, last } = splitName(at('name')))
      if (header.first !== undefined) first = at('first')
      if (header.last !== undefined) last = at('last')
      size = normalizeSize(at('size'))
    } else {
      // Name parts are the text columns; numbers (weights, grades) and sizes are not.
      const words = cols.filter((c) => c && !/\d/.test(c) && !normalizeSize(c))
      size = cols.map(normalizeSize).filter(Boolean).at(-1) ?? null
      if (tabbed && words.length >= 2 && !words[0].includes(' ')) {
        // Spreadsheet without a header: first name column, then last name column.
        ;[first, last] = words
      } else if (!tabbed && words.length >= 2) {
        // "Smith, Jake" or "Van Dyke, Jake"
        ;[last, first] = words
      } else ({ first, last } = splitName(words[0] ?? ''))
    }
    first = clean(first).slice(0, 40)
    last = clean(last).slice(0, 39)
    const name = fullName(first, last)
    if (!name || /\d/.test(name)) {
      skipped.push(raw.trim())
      continue
    }
    rows.push({ first_name: first, last_name: last, name, size })
  }
  return { rows, skipped }
}

// Same person if the names match ignoring case and extra spaces.
export const nameKey = (name) => clean(name).toLowerCase()

export function dedupeAgainst(existing, rows) {
  const seen = new Set(existing.map((w) => nameKey(w.name)))
  const fresh = []
  const dupes = []
  for (const r of rows) {
    const k = nameKey(r.name)
    if (seen.has(k)) dupes.push(r)
    else {
      seen.add(k)
      fresh.push(r)
    }
  }
  return { fresh, dupes }
}

// Sort keys: 'last', 'first', 'size', or a singlet color 'R' / 'B' / 'W'
// (by that color's number, so the list follows the rack; anyone without one goes last).
export const SORTS = ['last', 'first', 'size', ...COLOR_CODES]

// rows: [{ wrestler, singlets: [...] }]. Ties fall back to last name.
export function sortRows(rows, sort) {
  const key = new Map(rows.map((r) => [r, nameParts(r.wrestler)]))
  const byLast = (a, b) => byText(key.get(a).last, key.get(b).last) || byText(key.get(a).first, key.get(b).first)
  let primary = byLast
  let missing = null
  if (sort === 'first') primary = (a, b) => byText(key.get(a).first, key.get(b).first) || byLast(a, b)
  else if (sort === 'size') {
    missing = (r) => !r.wrestler.size
    primary = (a, b) => sizeRank(a.wrestler.size) - sizeRank(b.wrestler.size)
  } else if (COLOR_CODES.includes(sort)) {
    const num = (r) => {
      const s = r.singlets.find((x) => x.color === sort)
      return s ? rackNumber(s) : undefined
    }
    missing = (r) => num(r) === undefined
    primary = (a, b) => num(a) - num(b)
  }

  return [...rows].sort((a, b) => {
    if (missing) {
      const x = missing(a)
      const y = missing(b)
      if (x || y) return x - y || byLast(a, b)
    }
    return primary(a, b) || byLast(a, b)
  })
}

// Search by any part of a name ("jak", "smi", "jake s"), a singlet ID ("R12", "r 12"),
// or a bare number ("12" finds R12, B12 and W12).
export function matches(row, query) {
  const q = clean(query).toLowerCase()
  if (!q) return true
  const id = parseId(q)
  if (id) return row.singlets.some((s) => s.color === id.color && s.number === id.number)
  if (/^\d+$/.test(q)) return Number(q) > 0 && row.singlets.some((s) => s.number === Number(q))
  const name = clean(row.wrestler.name).toLowerCase()
  return q.split(' ').every((part) => name.split(' ').some((w) => w.startsWith(part))) || name.includes(q)
}
