import { describe, it, expect } from 'vitest'
import { parseId, compareSinglets, rangeToAdd, status, label } from '../src/domain/singlets.js'
import { parseRoster, normalizeName, sortRows, matches, dedupeAgainst, compareWeight, lastFirst } from '../src/domain/roster.js'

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
  it('reads names, weights and grades', () => {
    const { rows, skipped } = parseRoster('Name\tWeight\tGrade\nJake Smith\t126\t11\nSmith, Anna, 106, 9\n\nLi, Bo\nTom Brown, HWT\nCal Ray, Fr\n123')
    expect(rows).toEqual([
      { name: 'Jake Smith', weight: '126', grade: '11' },
      { name: 'Anna Smith', weight: '106', grade: '9' },
      { name: 'Bo Li', weight: null, grade: null },
      { name: 'Tom Brown', weight: 'HWT', grade: null },
      { name: 'Cal Ray', weight: null, grade: 'Fr' },
    ])
    expect(skipped).toEqual(['123'])
  })

  it('uses a header row to map spreadsheet columns', () => {
    const { rows } = parseRoster('Last\tFirst\tWt\tGrade\nSmith\tJake\t126\t11\nLi\tBo\t\t9')
    expect(rows).toEqual([
      { name: 'Jake Smith', weight: '126', grade: '11' },
      { name: 'Bo Li', weight: null, grade: '9' },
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
  const row = (name, weight, ...ids) => ({ wrestler: { name, weight }, singlets: ids.map(parseId) })
  const rows = [row('Zed Adams', '126', 'W1'), row('Al Young', '106', 'R12'), row('Bo Cole', 'HWT'), row('Cy Cole', '113', 'R2')]
  const names = (list) => list.map((r) => r.wrestler.name)

  it('sorts by last name, first name, weight and singlet', () => {
    expect(names(sortRows(rows, 'last'))).toEqual(['Zed Adams', 'Bo Cole', 'Cy Cole', 'Al Young'])
    expect(names(sortRows(rows, 'first'))).toEqual(['Al Young', 'Bo Cole', 'Cy Cole', 'Zed Adams'])
    expect(names(sortRows(rows, 'weight'))).toEqual(['Al Young', 'Cy Cole', 'Zed Adams', 'Bo Cole'])
    expect(names(sortRows(rows, 'singlet'))).toEqual(['Cy Cole', 'Al Young', 'Zed Adams', 'Bo Cole'])
  })

  it('orders weights numerically with text after', () => {
    expect(['HWT', '', '113', '106'].sort(compareWeight)).toEqual(['106', '113', 'HWT', ''])
  })

  it('matches name parts, weights and singlet ids', () => {
    const r = row('Jake Smith', '126', 'R12')
    expect(matches(r, 'jak')).toBe(true)
    expect(matches(r, 'smi')).toBe(true)
    expect(matches(r, 'jake s')).toBe(true)
    expect(matches(r, 'ake')).toBe(true)
    expect(matches(r, 'r12')).toBe(true)
    expect(matches(r, 'R 1')).toBe(false)
    expect(matches(r, '126')).toBe(true)
    expect(matches(r, 'tom')).toBe(false)
  })
})
