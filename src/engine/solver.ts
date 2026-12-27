import { bit, candidates, CELLS, count, digitsOf, PEERS } from './grid'
import { shuffle, type Random } from './random'

/** Devuelve hasta `limit` soluciones. Con limit = 2 sirve para comprobar unicidad. */
export function solve(values: number[], limit = 1, rnd?: Random): number[][] {
  for (const i of CELLS) if (values[i] && PEERS[i].some(p => values[p] === values[i])) return []
  const v = [...values]
  const cand = candidates(v)
  const found: number[][] = []

  const search = () => {
    let best = -1
    let bestCount = 10
    for (let i = 0; i < 81; i++) {
      if (v[i]) continue
      const n = count(cand[i])
      if (n < bestCount) {
        best = i
        bestCount = n
        if (n <= 1) break
      }
    }
    if (best < 0) return void found.push([...v])
    if (bestCount === 0) return
    const options = digitsOf(cand[best])
    for (const d of rnd ? shuffle(options, rnd) : options) {
      const touched: number[] = []
      v[best] = d
      for (const p of PEERS[best]) {
        if (!v[p] && cand[p] & bit(d)) {
          cand[p] &= ~bit(d)
          touched.push(p)
        }
      }
      search()
      for (const p of touched) cand[p] |= bit(d)
      v[best] = 0
      if (found.length >= limit) return
    }
  }
  search()
  return found
}

export const isUnique = (values: number[]) => solve(values, 2).length === 1
