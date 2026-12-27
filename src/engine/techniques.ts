import {
  ALL, bit, BOXES, candidates, CELLS, COL, COLS, count, digitsOf, PEERS, ROW, ROWS, UNITS,
} from './grid'

export type Level = 'easy' | 'medium' | 'hard' | 'extreme'
export const LEVELS: Level[] = ['easy', 'medium', 'hard', 'extreme']

export type Tech =
  | 'hiddenSingle' | 'nakedSingle'
  | 'locked' | 'nakedPair' | 'hiddenPair' | 'nakedTriple' | 'hiddenTriple'
  | 'xWing' | 'swordfish' | 'xyWing'
  | 'chain'

export const TECH_LEVEL: Record<Tech, Level> = {
  hiddenSingle: 'easy', nakedSingle: 'easy',
  locked: 'medium', nakedPair: 'medium', hiddenPair: 'medium', nakedTriple: 'medium', hiddenTriple: 'medium',
  xWing: 'hard', swordfish: 'hard', xyWing: 'hard',
  chain: 'extreme',
}

export interface Step {
  tech: Tech
  /** Casillas que justifican el paso. */
  cells: number[]
  place?: { cell: number; digit: number }
  /** Pares [casilla, máscara de candidatos a eliminar]. */
  elim: [number, number][]
}

function combos<T>(items: T[], n: number): T[][] {
  if (n === 0) return [[]]
  return items.flatMap((x, i) => combos(items.slice(i + 1), n - 1).map(c => [x, ...c]))
}

function singles(v: number[], c: number[]): Step | null {
  for (const unit of UNITS) {
    for (let d = 1; d <= 9; d++) {
      const spots = unit.filter(i => c[i] & bit(d))
      if (spots.length === 1) {
        return { tech: 'hiddenSingle', cells: unit, place: { cell: spots[0], digit: d }, elim: [] }
      }
    }
  }
  for (const i of CELLS) {
    if (!v[i] && count(c[i]) === 1) {
      const digit = digitsOf(c[i])[0]
      return { tech: 'nakedSingle', cells: PEERS[i].filter(p => v[p]), place: { cell: i, digit }, elim: [] }
    }
  }
  return null
}

const elimFrom = (c: number[], cells: number[], mask: number): [number, number][] =>
  cells.filter(i => c[i] & mask).map(i => [i, c[i] & mask])

function locked(c: number[]): Step | null {
  for (const a of UNITS) {
    for (let d = 1; d <= 9; d++) {
      const spots = a.filter(i => c[i] & bit(d))
      if (spots.length < 2 || spots.length > 3) continue
      for (const b of UNITS) {
        if (b === a || !spots.every(i => b.includes(i))) continue
        const elim = elimFrom(c, b.filter(i => !a.includes(i)), bit(d))
        if (elim.length) return { tech: 'locked', cells: spots, elim }
      }
    }
  }
  return null
}

function subsets(c: number[], n: 2 | 3): Step | null {
  for (const unit of UNITS) {
    const open = unit.filter(i => c[i])
    if (open.length <= n) continue
    for (const cells of combos(open.filter(i => count(c[i]) <= n), n)) {
      const mask = cells.reduce((m, i) => m | c[i], 0)
      if (count(mask) !== n) continue
      const elim = elimFrom(c, open.filter(i => !cells.includes(i)), mask)
      if (elim.length) return { tech: n === 2 ? 'nakedPair' : 'nakedTriple', cells, elim }
    }
    const spots = new Map<number, number[]>()
    for (let d = 1; d <= 9; d++) {
      const s = open.filter(i => c[i] & bit(d))
      if (s.length >= 1 && s.length <= n) spots.set(d, s)
    }
    for (const ds of combos([...spots.keys()], n)) {
      const cells = [...new Set(ds.flatMap(d => spots.get(d)!))]
      if (cells.length !== n) continue
      const elim = elimFrom(c, cells, ALL & ~ds.reduce((m, d) => m | bit(d), 0))
      if (elim.length) return { tech: n === 2 ? 'hiddenPair' : 'hiddenTriple', cells, elim }
    }
  }
  return null
}

function fish(c: number[], n: 2 | 3): Step | null {
  for (let d = 1; d <= 9; d++) {
    for (const [base, cover, coverOf] of [[ROWS, COLS, COL], [COLS, ROWS, ROW]] as const) {
      const lines = base.map(u => u.filter(i => c[i] & bit(d))).filter(s => s.length >= 2 && s.length <= n)
      for (const set of combos(lines, n)) {
        const cells = set.flat()
        const covers = new Set(cells.map(i => coverOf[i]))
        if (covers.size !== n) continue
        const elim = elimFrom(c, [...covers].flatMap(k => cover[k]).filter(i => !cells.includes(i)), bit(d))
        if (elim.length) return { tech: n === 2 ? 'xWing' : 'swordfish', cells, elim }
      }
    }
  }
  return null
}

function xyWing(c: number[]): Step | null {
  for (const p of CELLS) {
    if (count(c[p]) !== 2) continue
    const wings = PEERS[p].filter(i => count(c[i]) === 2 && count(c[i] & c[p]) === 1)
    for (const [a, b] of combos(wings, 2)) {
      const z = c[a] & c[b]
      if (count(z) !== 1 || z & c[p] || (c[a] & c[p]) === (c[b] & c[p])) continue
      const elim = elimFrom(c, PEERS[a].filter(i => i !== p && PEERS[b].includes(i)), z)
      if (elim.length) return { tech: 'xyWing', cells: [p, a, b], elim }
    }
  }
  return null
}

/** Supone un candidato y avanza solo con casillas únicas; true si llega a una contradicción. */
function contradicts(v0: number[], c0: number[], cell: number, digit: number): boolean {
  const v = [...v0]
  const c = [...c0]
  put(v, c, cell, digit)
  for (;;) {
    for (const i of CELLS) if (!v[i] && !c[i]) return true
    for (const unit of UNITS) {
      let seen = 0
      for (const i of unit) seen |= v[i] ? bit(v[i]) : c[i]
      if (seen !== ALL) return true
    }
    const s = singles(v, c)
    if (!s) return false
    put(v, c, s.place!.cell, s.place!.digit)
  }
}

function chain(v: number[], c: number[]): Step | null {
  for (const i of [...CELLS].filter(i => c[i]).sort((a, b) => count(c[a]) - count(c[b]))) {
    for (const d of digitsOf(c[i])) {
      if (contradicts(v, c, i, d)) return { tech: 'chain', cells: [i], elim: [[i, bit(d)]] }
    }
  }
  return null
}

function put(v: number[], c: number[], cell: number, digit: number) {
  v[cell] = digit
  c[cell] = 0
  for (const p of PEERS[cell]) c[p] &= ~bit(digit)
}

/** El siguiente paso más sencillo que daría una persona. */
export function nextStep(v: number[], c: number[]): Step | null {
  return singles(v, c) ?? locked(c) ?? subsets(c, 2) ?? subsets(c, 3)
    ?? fish(c, 2) ?? xyWing(c) ?? fish(c, 3) ?? chain(v, c)
}

export function applyStep(v: number[], c: number[], step: Step) {
  if (step.place) put(v, c, step.place.cell, step.place.digit)
  for (const [i, mask] of step.elim) c[i] &= ~mask
}

/** Nivel de la técnica más difícil necesaria, o null si excede las técnicas conocidas. */
export function grade(values: number[]): Level | null {
  const v = [...values]
  const c = candidates(v)
  let level = 0
  while (v.includes(0)) {
    const step = nextStep(v, c)
    if (!step) return null
    level = Math.max(level, LEVELS.indexOf(TECH_LEVEL[step.tech]))
    applyStep(v, c, step)
  }
  return LEVELS[level]
}

export type Hint =
  | { kind: 'wrong'; cell: number }
  | { kind: 'place'; cell: number; digit: number; tech: Tech | null; via: Tech[]; cells: number[]; unit: 'box' | 'row' | 'col' | null }

export function getHint(values: number[], solution: number[]): Hint | null {
  const wrong = CELLS.find(i => values[i] && values[i] !== solution[i])
  if (wrong !== undefined) return { kind: 'wrong', cell: wrong }
  const v = [...values]
  const c = candidates(v)
  const via = new Set<Tech>()
  while (v.includes(0)) {
    const step = nextStep(v, c)
    if (!step) break
    if (step.place) {
      const unit = BOXES.includes(step.cells) ? 'box' : ROWS.includes(step.cells) ? 'row' : COLS.includes(step.cells) ? 'col' : null
      return { kind: 'place', ...step.place, tech: step.tech, via: [...via], cells: step.cells, unit }
    }
    via.add(step.tech)
    applyStep(v, c, step)
  }
  const cell = values.indexOf(0)
  return cell < 0 ? null : { kind: 'place', cell, digit: solution[cell], tech: null, via: [], cells: [], unit: null }
}
