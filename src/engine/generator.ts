import { CELLS } from './grid'
import { shuffle, type Random } from './random'
import { isUnique, solve } from './solver'

/** Quita pares simétricos mientras la solución siga siendo única y queden al menos `minClues`. */
export function generate(rnd: Random, minClues: number): number[] {
  const v = solve(Array(81).fill(0), 1, rnd)[0]
  let clues = 81
  for (const i of shuffle(CELLS.slice(0, 41), rnd)) {
    const pair = [...new Set([i, 80 - i])]
    if (clues - pair.length < minClues) continue
    const old = pair.map(p => v[p])
    pair.forEach(p => (v[p] = 0))
    if (isUnique(v)) clues -= pair.length
    else pair.forEach((p, k) => (v[p] = old[k]))
  }
  return v
}

/** Reordena filas, columnas y dígitos: parece otro sudoku, pero conserva solución única y dificultad. */
export function disguise(v: number[], rnd: Random): number[] {
  const order = () => shuffle([0, 1, 2], rnd).flatMap(b => shuffle([0, 1, 2], rnd).map(k => b * 3 + k))
  const rows = order()
  const cols = order()
  const map = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd)]
  const flip = rnd() < 0.5
  return CELLS.map(i => {
    const r = rows[Math.floor(i / 9)]
    const c = cols[i % 9]
    return map[v[flip ? c * 9 + r : r * 9 + c]]
  })
}
