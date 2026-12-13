// Wrestler names, sorting, pasted rosters and search. Pure helpers only.

import { parseId, compareSinglets } from './singlets.js'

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

// Weight classes may be "106", "126", "HWT" or blank. Numbers first, then text, blanks last.
function weightKey(w) {
  const t = clean(w)
  if (!t) return [2, 0, '']
  const n = parseFloat(t)
  return Number.isFinite(n) ? [0, n, ''] : [1, 0, t.toUpperCase()]
}
export function compareWeight(a, b) {
  const x = weightKey(a)
  const y = weightKey(b)
  return x[0] - y[0] || x[1] - y[1] || byText(x[2], y[2])
}

// One pasted line per wrestler. Columns split by tabs (from a spreadsheet) or commas:
//   Jake Smith            → name only
//   Jake Smith, 126, 11   → name, weight, grade
//   Smith, Jake           → treated as "Last, First" when the second part isn't a number
// A header row (e.g. "Last  First  Weight  Grade") sets which column is which. Returns { rows, skipped }.
const HEADER = {
  name: /^(name|wrestler|full\s*name)$/i,
  first: /^first(\s*name)?$/i,
  last: /^last(\s*name)?$/i,
  weight: /^(weight|wt|weight\s*class)$/i,
  grade: /^(grade|gr|yr|year|class)$/i,
}
const isGrade = (c) => /^(fr|so|jr|sr|freshman|sophomore|junior|senior)$/i.test(c)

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

    let name, weight, grade
    // A header only describes lines split the same way (a spreadsheet paste is all tabs).
    if (header && header.tabbed === tabbed) {
      const at = (k) => (header[k] === undefined ? '' : cols[header[k]] ?? '')
      name = header.name !== undefined ? normalizeName(at('name')) : `${at('first')} ${at('last')}`
      weight = at('weight') || null
      grade = at('grade') || null
    } else {
      name = cols[0]
      let rest = cols.slice(1)
      // "Smith, Jake, 126": a one-word first column followed by a word (not a weight or grade) is Last, First.
      const word = rest[0] ?? ''
      if (!tabbed && !cols[0].includes(' ') && word && !/\d/.test(word) && !/^hwt$/i.test(word) && !isGrade(word)) {
        name = `${word} ${cols[0]}`
        rest = rest.slice(1)
      }
      // Grade words (Fr, So, Jr, Sr) can sit in either column; otherwise it's weight, then grade.
      const filled = rest.filter(Boolean)
      grade = filled.find(isGrade) ?? filled.filter((c) => !isGrade(c))[1] ?? null
      weight = filled.find((c) => !isGrade(c)) ?? null
    }
    name = clean(name)
    if (!name || /\d/.test(name)) {
      skipped.push(line)
      continue
    }
    rows.push({ name, weight, grade })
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

export const SORTS = {
  last: { label: 'Last name' },
  first: { label: 'First name' },
  weight: { label: 'Weight' },
  singlet: { label: 'Singlet' },
}

// rows: [{ wrestler, singlets: [...] }]. Ties fall back to last name.
export function sortRows(rows, sort) {
  const byLast = (a, b) => byText(lastName(a.wrestler.name), lastName(b.wrestler.name)) || byText(a.wrestler.name, b.wrestler.name)
  const cmp = {
    last: byLast,
    first: (a, b) => byText(a.wrestler.name, b.wrestler.name),
    weight: (a, b) => compareWeight(a.wrestler.weight, b.wrestler.weight) || byLast(a, b),
    // Wrestlers with no singlet go to the bottom.
    singlet: (a, b) => {
      const x = a.singlets[0]
      const y = b.singlets[0]
      if (!x || !y) return (x ? 0 : 1) - (y ? 0 : 1) || byLast(a, b)
      return compareSinglets(x, y)
    },
  }[sort] ?? byLast
  return [...rows].sort(cmp)
}

// Search by any part of a name ("jak", "smi", "jake s"), a weight ("126"), or a singlet ID ("R12", "r 12").
export function matches(row, query) {
  const q = clean(query).toLowerCase()
  if (!q) return true
  const id = parseId(q)
  if (id) return row.singlets.some((s) => s.color === id.color && s.number === id.number)
  if (/^\d+$/.test(q)) return clean(row.wrestler.weight).toLowerCase() === q
  const name = clean(row.wrestler.name).toLowerCase()
  return q.split(' ').every((part) => name.split(' ').some((w) => w.startsWith(part))) || name.includes(q)
}
