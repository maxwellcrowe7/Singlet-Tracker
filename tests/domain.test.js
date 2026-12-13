import { describe, it, expect } from 'vitest'
import { parseId, compareSinglets, rangeToAdd, status, label, normalizeSize } from '../src/domain/singlets.js'
import { parseRoster, normalizeName, sortRows, matches, dedupeAgainst, lastFirst } from '../src/domain/roster.js'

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
  it('reads names and sizes', () => {
    const { rows, skipped } = parseRoster('Jake Smith, M\nSmith, Anna, xl\n\nLi, Bo\nTom Brown, medium\nCal Ray\t2xl\n123')
    expect(rows).toEqual([
      { name: 'Jake Smith', size: 'M' },
      { name: 'Anna Smith', size: 'XL' },
      { name: 'Bo Li', size: null },
      { name: 'Tom Brown', size: 'M' },
      { name: 'Cal Ray', size: '2XL' },
    ])
    expect(skipped).toEqual(['123'])
  })

  it('uses a header row to map spreadsheet columns', () => {
    const { rows } = parseRoster('Last\tFirst\tWeight\tSize\nSmith\tJake\t126\tS\nLi\tBo\t132\t')
    expect(rows).toEqual([
      { name: 'Jake Smith', size: 'S' },
      { name: 'Bo Li', size: null },
    ])
  })

  it('flips Last, First', () => {
    expect(normalizeName('Smith,  Jake')).toBe('Jake Smith')
    expect(lastFirst('Mary Ann Jones')).toBe('Jones, Mary Ann')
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

  it('sorts by a singlet color in rack order, people without one last', () => {
    expect(names(sortRows(rows, 'R'))).toEqual(['Cy Cole', 'Al Young', 'Zed Adams', 'Bo Cole'])
    expect(names(sortRows(rows, 'B'))).toEqual(['Cy Cole', 'Zed Adams', 'Bo Cole', 'Al Young'])
    expect(names(sortRows(rows, 'W'))).toEqual(['Zed Adams', 'Bo Cole', 'Cy Cole', 'Al Young'])
  })

  it('normalizes sizes', () => {
    expect(['m', 'Medium', 'xxl', '2xl', 'huge', ''].map(normalizeSize)).toEqual(['M', 'M', '2XL', '2XL', null, null])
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
  })
})
