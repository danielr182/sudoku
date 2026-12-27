import { describe, expect, it } from 'vitest'
import bank from '../data/bank.json'
import { disguise } from './generator'
import { bit, candidates, parse, PEERS } from './grid'
import { seeded } from './random'
import { isUnique, solve } from './solver'
import { applyStep, getHint, grade, LEVELS, nextStep } from './techniques'

describe('solucionador', () => {
  it('resuelve un sudoku conocido', () => {
    const p = parse('530070000600195000098000060800060003400803001700020006060000280000419005000080079')
    expect(solve(p)[0].join('')).toBe('534678912672195348198342567859761423426853791713924856961537284287419635345286179')
  })
  it('detecta soluciones múltiples e imposibles', () => {
    expect(isUnique(Array(81).fill(0))).toBe(false)
    expect(solve([5, 5, ...Array(79).fill(0)])).toEqual([])
  })
})

describe.each(LEVELS)('banco %s', level => {
  const puzzles = bank[level].map(parse)
  it('todos tienen solución única y el nivel correcto', () => {
    expect(new Set(bank[level]).size).toBe(300)
    for (const p of puzzles) {
      expect(isUnique(p)).toBe(true)
      expect(grade(p)).toBe(level)
    }
  }, 120_000)
  it('ninguna técnica contradice la solución', () => {
    for (const p of puzzles.slice(0, 100)) {
      const s = solve(p)[0]
      const v = [...p]
      const c = candidates(v)
      while (v.includes(0)) {
        const step = nextStep(v, c)!
        if (step.place) expect(step.place.digit).toBe(s[step.place.cell])
        for (const [i, mask] of step.elim) expect(mask & bit(s[i])).toBe(0)
        applyStep(v, c, step)
      }
    }
  }, 120_000)
  it('las variantes conservan unicidad y nivel', () => {
    puzzles.slice(0, 40).forEach((p, k) => {
      const d = disguise(p, seeded(`t${k}`))
      expect(isUnique(d)).toBe(true)
      expect(grade(d)).toBe(level)
    })
  }, 120_000)
})

it('las pistas llevan de principio a fin a la solución', () => {
  const v = parse(bank.extreme[0])
  const s = solve(v)[0]
  while (v.includes(0)) {
    const h = getHint(v, s)!
    if (h.kind !== 'place') throw new Error('pista inesperada')
    expect(h.digit).toBe(s[h.cell])
    v[h.cell] = h.digit
  }
  expect(PEERS.every((ps, i) => ps.every(p => v[p] !== v[i]))).toBe(true)
})
