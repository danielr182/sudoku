import { describe, expect, it } from 'vitest'
import bank from '../data/bank.json'
import { disguise } from './generator'
import { bit, candidates, CELLS, digitsOf, parse, PEERS } from './grid'
import { seeded } from './random'
import { isUnique, solve } from './solver'
import { applyStep, getHint, grade, LEVELS, nextStep, refute } from './techniques'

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

describe('pistas', () => {
  it.each(LEVELS)('llevan de principio a fin a la solución: %s', level => {
    for (const p of bank[level].slice(0, 12)) {
      const v = parse(p)
      const s = solve(v)[0]
      const notes = Array(81).fill(0)
      for (let k = 0; v.includes(0); k++) {
        expect(k).toBeLessThan(400)
        const h = getHint(v, s, notes)!
        if (h.kind === 'wrong') throw new Error('pista inesperada')
        if (h.kind === 'place') {
          expect(h.tech).not.toBeNull()
          expect(h.digit).toBe(s[h.cell])
          v[h.cell] = h.digit
          continue
        }
        expect(h.notes.length).toBeGreaterThan(0)
        for (const [i, mask] of h.notes) {
          expect(mask & bit(s[i])).toBeTruthy()
          expect(mask).not.toBe(notes[i])
          notes[i] = mask
        }
      }
    }
  }, 120_000)

  // Tablero real que motivó estas pistas: exige una cadena.
  const stuck = parse('17.369.52.52.71936639....1792.13.7683.67.219..1769.32......3.7979.5.6283..39.7.41')
  it('la cadena mostrada demuestra por sí sola la contradicción', () => {
    const boards = [stuck, ...bank.extreme.slice(0, 40).map(parse)]
    let checked = 0
    for (const v of boards) {
      const s = solve(v)[0]
      const c = candidates(v)
      for (const i of CELLS) for (const d of digitsOf(c[i])) {
        const proof = refute(v, c, i, d)
        if (!proof) continue
        checked++
        expect(d).not.toBe(s[i])
        expect(proof.path[0]).toMatchObject({ cell: i, digit: d })
        // Se repite usando solo los pasos mostrados: cada uno debe quedar forzado por los anteriores.
        const now = [...c]
        proof.path.forEach(({ cell, digit, unit }, k) => {
          // El motivo que se le muestra al jugador debe ser cierto en ese momento.
          const forced = unit
            ? unit.includes(cell) && unit.every(j => j === cell || !(now[j] & bit(digit))) && !unit.some(j => v[j] === digit)
            : now[cell] === bit(digit)
          if (k) expect(forced).toBe(true)
          now[cell] = bit(digit)
          for (const p of PEERS[cell]) now[p] &= ~bit(digit)
        })
        const { lost, end } = proof
        expect(end.every(j => !(now[j] & (lost ? bit(lost.digit) : 511)))).toBe(true)
      }
    }
    expect(checked).toBeGreaterThan(50)
  }, 120_000)
  it('no repite lo que las notas ya descartan', () => {
    const s = solve(stuck)[0]
    const c = candidates(stuck)
    const h = getHint(stuck, s, c)!
    if (h.kind !== 'elim') throw new Error('se esperaba una eliminación')
    // Filas 2 y 6 con el 8, alineadas en la columna 1: sobra el 8 de la fila 3, columna 6.
    expect(h.step).toMatchObject({ tech: 'skyscraper', cells: [9, 12, 45, 50], elim: [[23, bit(8)]], unit: 'row' })
    const notes = [...c]
    for (const [i, mask] of h.notes) notes[i] = mask
    expect(getHint(stuck, s, notes)).not.toEqual(h)
  })
})
