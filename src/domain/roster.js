// Wrestler names, sorting, pasted rosters and search. Pure helpers only.

import { parseId, normalizeSize, sizeRank, COLOR_CODES } from './singlets.js'

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

// "Smith, Jake" → "Jake Smith". Names are stored first-name-first.
export function normalizeName(raw) {
  const name = clean(raw)
  const m = name.match(/^([^,]+),\s*(.+)$/)
  return m ? `${m[2]} ${m[1]}` : name
}

export function lastName(name) {
  const parts = clean(name).split(' ')
  return parts[parts.length - 1] ?? ''
}

export const lastFirst = (name) => {
  const parts = clean(name).split(' ')
  return parts.length < 2 ? clean(name) : `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}`
}

const byText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })

// One pasted line per wrestler. Columns split by tabs (from a spreadsheet) or commas:
//   Jake Smith        → name only
//   Jake Smith, M     → name, size
//   Smith, Jake, M    → "Last, First" when the second part is a word and not a size
// A header row (e.g. "Last  First  Size") sets which column is which. Returns { rows, skipped }.
const HEADER = {
  name: /^(name|wrestler|full\s*name)$/i,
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
  const named = map.name !== undefined || (map.first !== undefined && map.last !== undefined)
  return named ? map : null
}

export function parseRoster(text) {
  const rows = []
  const skipped = []
  let header = null
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const tabbed = line.includes('\t')
    const cols = (tabbed ? line.split('\t') : line.split(',')).map(clean)

    const h = readHeader(cols)
    if (h) {
      header = { ...h, tabbed }
      continue
    }

    let name
    let size = null
    // A header only describes lines split the same way (a spreadsheet paste is all tabs).
    if (header && header.tabbed === tabbed) {
      const at = (k) => (header[k] === undefined ? '' : cols[header[k]] ?? '')
      name = header.name !== undefined ? normalizeName(at('name')) : `${at('first')} ${at('last')}`
      size = normalizeSize(at('size'))
    } else {
      name = cols[0]
      let rest = cols.slice(1)
      const word = rest[0] ?? ''
      if (!tabbed && !cols[0].includes(' ') && word && !/\d/.test(word) && !normalizeSize(word)) {
        name = `${word} ${cols[0]}`
        rest = rest.slice(1)
      }
      size = rest.map(normalizeSize).find(Boolean) ?? null
    }
    name = clean(name)
    if (!name || /\d/.test(name)) {
      skipped.push(line)
      continue
    }
    rows.push({ name, size })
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
  const byLast = (a, b) => byText(lastName(a.wrestler.name), lastName(b.wrestler.name)) || byText(a.wrestler.name, b.wrestler.name)
  let primary = byLast
  let missing = null
  if (sort === 'first') primary = (a, b) => byText(a.wrestler.name, b.wrestler.name)
  else if (sort === 'size') {
    missing = (r) => !r.wrestler.size
    primary = (a, b) => sizeRank(a.wrestler.size) - sizeRank(b.wrestler.size)
  } else if (COLOR_CODES.includes(sort)) {
    const num = (r) => r.singlets.find((s) => s.color === sort)?.number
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
  if (/^\d+$/.test(q)) return row.singlets.some((s) => s.number === Number(q))
  const name = clean(row.wrestler.name).toLowerCase()
  return q.split(' ').every((part) => name.split(' ').some((w) => w.startsWith(part))) || name.includes(q)
}
