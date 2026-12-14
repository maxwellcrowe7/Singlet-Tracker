import { describe, it, expect } from 'vitest'
import { parseId, compareSinglets, compareBySize, rangeToAdd, status, label, normalizeSize } from '../src/domain/singlets.js'
import { parseRoster, splitName, sortRows, matches, dedupeAgainst, lastFirst } from '../src/domain/roster.js'

describe('singlet ids', () => {
  it('parses loose input', () => {
    expect(parseId('r12')).toEqual({ color: 'R', number: 12 })
    expect(parseId(' B 3 ')).toEqual({ color: 'B', number: 3 })
    expect(parseId('w-7')).toEqual({ color: 'W', number: 7 })
    expect(parseId('G4')).toBeNull()
    expect(parseId('Ryan')).toBeNull()
  })

  it('sorts Red, Black, White, then by number', () => {
    const list = ['W1', 'R12', 'B3', 'R2', 'R1'].map(parseId)
    expect(list.sort(compareSinglets).map(label)).toEqual(['R1', 'R2', 'R12', 'B3', 'W1'])
  })

  it('handles dash singlets like B-', () => {
    expect(parseId('b-')).toEqual({ color: 'B', number: 0 })
    expect(parseId('B0')).toBeNull()
    expect(label({ color: 'B', number: 0 })).toBe('B-')
    const list = [{ color: 'B', number: 0 }, { color: 'B', number: 12 }, { color: 'R', number: 3 }]
    expect(list.sort(compareSinglets).map(label)).toEqual(['R3', 'B12', 'B-'])
  })

  it('orders a color by size, then number, dash last within its size', () => {
    const list = [
      { color: 'B', number: 3, size: '2XL' },
      { color: 'B', number: 0, size: 'XL' },
      { color: 'B', number: 9, size: 'XL' },
      { color: 'B', number: 1, size: null },
      { color: 'B', number: 2, size: 'XL' },
      { color: 'B', number: 5, size: 'M' },
    ]
    expect(list.sort(compareBySize).map(label)).toEqual(['B5', 'B2', 'B9', 'B-', 'B3', 'B1'])
  })

  it('adds a range, skipping numbers already taken', () => {
    const existing = [{ color: 'R', number: 2 }, { color: 'B', number: 3 }]
    expect(rangeToAdd(existing, 'R', 1, 4, 'M').map((r) => r.number)).toEqual([1, 3, 4])
    expect(rangeToAdd(existing, 'R', 4, 3).map((r) => r.number)).toEqual([3, 4])
    expect(rangeToAdd(existing, 'G', 1, 3)).toEqual([])
  })

  it('reports status', () => {
    expect(status({ wrestler_id: null, is_out: false })).toBe('rack')
    expect(status({ wrestler_id: 'x', is_out: false })).toBe('assigned')
    expect(status({ wrestler_id: 'x', is_out: true })).toBe('out')
  })
})

describe('roster paste', () => {
  const short = (rows) => rows.map((r) => [r.first_name, r.last_name, r.size])

  it('reads full names and sizes', () => {
    const { rows, skipped } = parseRoster('Jake Smith, M\nSmith, Anna, xl\n\nLi, Bo\nTom Brown, medium\n123')
    expect(short(rows)).toEqual([
      ['Jake', 'Smith', 'M'],
      ['Anna', 'Smith', 'XL'],
      ['Bo', 'Li', null],
      ['Tom', 'Brown', 'M'],
    ])
    expect(rows[0].name).toBe('Jake Smith')
    expect(skipped).toEqual(['123'])
  })

  it('reads a spreadsheet of first, last, size with or without a header', () => {
    expect(short(parseRoster('Jake\tSmith\tM\nBo\tVan Dyke\t2xl\n\t\t').rows)).toEqual([
      ['Jake', 'Smith', 'M'],
      ['Bo', 'Van Dyke', '2XL'],
    ])
    expect(short(parseRoster('Last\tFirst\tWeight\tSize\nSmith\tJake\t126\tS\nLi\tBo\t132\t').rows)).toEqual([
      ['Jake', 'Smith', 'S'],
      ['Bo', 'Li', null],
    ])
  })

  it('ignores weight columns and handles odd spreadsheet rows', () => {
    expect(short(parseRoster('Jake Smith\t106\tM\nJake Smith\tYM\nAnn\tLee\t126\tsmall\nVan Dyke, Jake, M').rows)).toEqual([
      ['Jake', 'Smith', 'M'],
      ['Jake', 'Smith', null],
      ['Ann', 'Lee', 'S'],
      ['Jake', 'Van Dyke', 'M'],
    ])
  })

  it('splits typed names', () => {
    expect(splitName('Smith,  Jake')).toEqual({ first: 'Jake', last: 'Smith' })
    expect(splitName('Mary Ann Jones')).toEqual({ first: 'Mary Ann', last: 'Jones' })
    expect(lastFirst({ first_name: 'Bo', last_name: 'Van Dyke', name: 'Bo Van Dyke' })).toBe('Van Dyke, Bo')
    expect(lastFirst({ name: 'Jake Smith' })).toBe('Smith, Jake')
  })

  it('skips names already on the roster', () => {
    const { fresh, dupes } = dedupeAgainst([{ name: 'Jake Smith' }], [{ name: 'jake  smith' }, { name: 'Bo Li' }, { name: 'Bo Li' }])
    expect(fresh.map((r) => r.name)).toEqual(['Bo Li'])
    expect(dupes).toHaveLength(2)
  })
})

describe('sorting and search', () => {
  const row = (name, size, ...ids) => ({ wrestler: { name, size }, singlets: ids.map(parseId) })
  const rows = [row('Zed Adams', 'L', 'W1', 'B9'), row('Al Young', 'S', 'R12'), row('Bo Cole', null), row('Cy Cole', 'XS', 'R2', 'B3')]
  const names = (list) => list.map((r) => r.wrestler.name)

  it('sorts by last name, first name and size', () => {
    expect(names(sortRows(rows, 'last'))).toEqual(['Zed Adams', 'Bo Cole', 'Cy Cole', 'Al Young'])
    expect(names(sortRows(rows, 'first'))).toEqual(['Al Young', 'Bo Cole', 'Cy Cole', 'Zed Adams'])
    expect(names(sortRows(rows, 'size'))).toEqual(['Cy Cole', 'Al Young', 'Zed Adams', 'Bo Cole'])
  })

  it('uses stored last names for multi-word surnames', () => {
    const list = [{ wrestler: { name: 'Bo Van Dyke', first_name: 'Bo', last_name: 'Van Dyke' }, singlets: [] }, { wrestler: { name: 'Al Zed', first_name: 'Al', last_name: 'Zed' }, singlets: [] }, { wrestler: { name: 'Cy Adams' }, singlets: [] }]
    expect(names(sortRows(list, 'last'))).toEqual(['Cy Adams', 'Bo Van Dyke', 'Al Zed'])
  })

  it('sorts by a singlet color in rack order, people without one last', () => {
    expect(names(sortRows(rows, 'R'))).toEqual(['Cy Cole', 'Al Young', 'Zed Adams', 'Bo Cole'])
    expect(names(sortRows(rows, 'B'))).toEqual(['Cy Cole', 'Zed Adams', 'Bo Cole', 'Al Young'])
    expect(names(sortRows(rows, 'W'))).toEqual(['Zed Adams', 'Bo Cole', 'Cy Cole', 'Al Young'])
  })

  it('normalizes sizes', () => {
    expect(['m', 'Medium', 'xxl', '2xl', 'YM', 'huge', ''].map(normalizeSize)).toEqual(['M', 'M', '2XL', '2XL', null, null, null])
  })

  it('matches name parts, singlet ids and bare numbers', () => {
    const r = row('Jake Smith', 'M', 'R12')
    expect(matches(r, 'jak')).toBe(true)
    expect(matches(r, 'smi')).toBe(true)
    expect(matches(r, 'jake s')).toBe(true)
    expect(matches(r, 'ake')).toBe(true)
    expect(matches(r, 'r12')).toBe(true)
    expect(matches(r, 'R 1')).toBe(false)
    expect(matches(r, '12')).toBe(true)
    expect(matches(r, '1')).toBe(false)
    expect(matches(r, 'tom')).toBe(false)
    const d = row('Bo Li', 'XL', 'B-')
    expect(matches(d, 'B-')).toBe(true)
    expect(matches(d, '0')).toBe(false)
  })
})
