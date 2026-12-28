import {
  ALL, bit, BOXES, candidates, CELLS, COL, COLS, count, digitsOf, PEERS, ROW, ROWS, UNITS,
} from './grid'

export type Level = 'easy' | 'medium' | 'hard' | 'extreme'
export const LEVELS: Level[] = ['easy', 'medium', 'hard', 'extreme']

export type Tech =
  | 'hiddenSingle' | 'nakedSingle'
  | 'locked' | 'nakedPair' | 'hiddenPair' | 'nakedTriple' | 'hiddenTriple'
  | 'xWing' | 'swordfish' | 'xyWing'
  | 'skyscraper' | 'chain'

export const TECH_LEVEL: Record<Tech, Level> = {
  hiddenSingle: 'easy', nakedSingle: 'easy',
  locked: 'medium', nakedPair: 'medium', hiddenPair: 'medium', nakedTriple: 'medium', hiddenTriple: 'medium',
  xWing: 'hard', swordfish: 'hard', xyWing: 'hard',
  skyscraper: 'extreme', chain: 'extreme',
}

export interface Step {
  tech: Tech
  /** Casillas que justifican el paso. */
  cells: number[]
  place?: { cell: number; digit: number }
  /** Pares [casilla, máscara de candidatos a eliminar]. */
  elim: [number, number][]
  /** Máscara de los números que intervienen. */
  digits?: number
  /** Grupo donde se observa el patrón y, si aplica, grupo donde se elimina. */
  unit?: UnitKind
  other?: UnitKind
}
export type UnitKind = 'box' | 'row' | 'col'
export const kindOf = (u: number[]): UnitKind => (BOXES.includes(u) ? 'box' : ROWS.includes(u) ? 'row' : 'col')

function combos<T>(items: T[], n: number): T[][] {
  if (n === 0) return [[]]
  return items.flatMap((x, i) => combos(items.slice(i + 1), n - 1).map(c => [x, ...c]))
}

function singles(v: number[], c: number[]): Step | null {
  for (const unit of UNITS) {
    for (let d = 1; d <= 9; d++) {
      const spots = unit.filter(i => c[i] & bit(d))
      if (spots.length === 1) {
        return { tech: 'hiddenSingle', unit: kindOf(unit), cells: unit, place: { cell: spots[0], digit: d }, elim: [] }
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
        if (elim.length) return { tech: 'locked', cells: spots, elim, digits: bit(d), unit: kindOf(a), other: kindOf(b) }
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
      if (elim.length) return { tech: n === 2 ? 'nakedPair' : 'nakedTriple', cells, elim, digits: mask, unit: kindOf(unit) }
    }
    const spots = new Map<number, number[]>()
    for (let d = 1; d <= 9; d++) {
      const s = open.filter(i => c[i] & bit(d))
      if (s.length >= 1 && s.length <= n) spots.set(d, s)
    }
    for (const ds of combos([...spots.keys()], n)) {
      const cells = [...new Set(ds.flatMap(d => spots.get(d)!))]
      if (cells.length !== n) continue
      const digits = ds.reduce((m, d) => m | bit(d), 0)
      const elim = elimFrom(c, cells, ALL & ~digits)
      if (elim.length) return { tech: n === 2 ? 'hiddenPair' : 'hiddenTriple', cells, elim, digits, unit: kindOf(unit) }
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
        if (elim.length) return { tech: n === 2 ? 'xWing' : 'swordfish', cells, elim, digits: bit(d), unit: base === ROWS ? 'row' : 'col' }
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
      if (elim.length) return { tech: 'xyWing', cells: [p, a, b], elim, digits: z }
    }
  }
  return null
}

/**
 * Dos líneas con solo dos sitios para un número, uno de ellos alineado: al menos uno de los otros dos lo lleva.
 * Es un caso de cadena que se explica sin suponer nada, así que solo lo usan las pistas; no cambia los niveles.
 */
function skyscrapers(c: number[]): Step[] {
  const found: Step[] = []
  for (let d = 1; d <= 9; d++) {
    for (const [lines, cross, unit] of [[ROWS, COL, 'row'], [COLS, ROW, 'col']] as const) {
      const pairs = lines.map(u => u.filter(i => c[i] & bit(d))).filter(s => s.length === 2)
      for (const [a, b] of combos(pairs, 2)) {
        for (const [a1, a2] of [a, [...a].reverse()]) {
          const b1 = b.find(i => cross[i] === cross[a1])
          if (b1 === undefined) continue
          const b2 = b.find(i => i !== b1)!
          const elim = elimFrom(c, PEERS[a2].filter(i => PEERS[b2].includes(i) && i !== a1 && i !== b1), bit(d))
          if (elim.length) found.push({ tech: 'skyscraper', cells: [a1, a2, b1, b2], elim, digits: bit(d), unit })
        }
      }
    }
  }
  return found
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

function patternStep(v: number[], c: number[]): Step | null {
  return singles(v, c) ?? locked(c) ?? subsets(c, 2) ?? subsets(c, 3) ?? fish(c, 2) ?? xyWing(c) ?? fish(c, 3)
}
/** El siguiente paso más sencillo que daría una persona. */
export const nextStep = (v: number[], c: number[]): Step | null => patternStep(v, c) ?? chain(v, c)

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

/** `unit`: grupo donde es el único sitio para el número; null si es el único número de la casilla. */
interface Forced { cell: number; digit: number; unit: number[] | null }
/** Demostración de que un candidato es imposible. */
export interface Refutation {
  /** Lo que obliga a escribir la suposición, en orden; la primera es la suposición misma. */
  path: Forced[]
  /** Casillas donde aparece la contradicción. */
  end: number[]
  /** Si es un grupo, el número que se queda sin sitio en él; si no, la casilla se queda sin números. */
  lost: { digit: number; unit: UnitKind } | null
}

/** Como `contradicts`, pero guarda la causa de cada paso para poder explicar solo los necesarios. */
export function refute(v0: number[], c0: number[], cell: number, digit: number): Refutation | null {
  const v = [...v0]
  const c = [...c0]
  const placed = new Map<number, { digit: number; order: number; from: number[]; unit: number[] | null }>()
  /** Primera casilla de la cadena que impide poner d en i. */
  const blockers = (cells: number[], d: number) => cells.flatMap(i => {
    if (!(c0[i] & bit(d))) return []
    const by = [i, ...PEERS[i]].filter(p => placed.has(p) && (p === i) !== (placed.get(p)!.digit === d))
    return by.length ? [by.reduce((a, b) => (placed.get(a)!.order < placed.get(b)!.order ? a : b))] : []
  })
  const add = (i: number, d: number, from: number[], unit: number[] | null) => {
    if (!(c[i] & bit(d))) return
    placed.set(i, { digit: d, order: placed.size, from, unit })
    put(v, c, i, d)
  }
  const closure = (from: number[]) => {
    const need = new Set(from)
    for (const i of need) placed.get(i)!.from.forEach(p => need.add(p))
    return [...need].sort((a, b) => placed.get(a)!.order - placed.get(b)!.order)
      .map(i => ({ cell: i, digit: placed.get(i)!.digit, unit: placed.get(i)!.unit }))
  }
  add(cell, digit, [], null)
  for (;;) {
    const found: Refutation[] = []
    for (const i of CELLS) {
      if (!v[i] && !c[i]) found.push({ path: closure(digitsOf(c0[i]).flatMap(d => blockers([i], d))), end: [i], lost: null })
    }
    const next: [number, number, number[], number[] | null][] = []
    for (const unit of UNITS) {
      for (let d = 1; d <= 9; d++) {
        if (unit.some(i => v[i] === d)) continue
        const spots = unit.filter(i => c[i] & bit(d))
        if (!spots.length) {
          found.push({ path: closure(blockers(unit, d)), end: unit.filter(i => !v0[i]), lost: { digit: d, unit: kindOf(unit) } })
        } else if (spots.length === 1) next.push([spots[0], d, blockers(unit.filter(i => i !== spots[0]), d), unit])
      }
    }
    if (found.length) return found.reduce((a, b) => (b.path.length < a.path.length ? b : a))
    for (const i of CELLS) {
      if (count(c[i]) !== 1) continue
      const [d] = digitsOf(c[i])
      next.push([i, d, digitsOf(c0[i] & ~bit(d)).flatMap(o => blockers([i], o)), null])
    }
    if (!next.length) return null
    for (const n of next) add(...n)
  }
}

export type Hint =
  | { kind: 'wrong'; cell: number }
  | { kind: 'place'; cell: number; digit: number; tech: Tech | null; cells: number[]; unit?: UnitKind }
  | {
    kind: 'elim'; step: Step; chain: Refutation | null
    /** Candidatos de cada casilla, para mostrarlos donde no hay notas. */
    marks: number[]
    /** Notas resultantes de aplicar la pista: [casilla, máscara]. */
    notes: [number, number][]
  }

/**
 * El siguiente paso que el jugador aún no ha dado. Se deduce todo desde los números del tablero, sin confiar
 * en las notas: solo sirven para saltar las eliminaciones que ya están hechas.
 */
export function getHint(values: number[], solution: number[], notes: number[]): Hint | null {
  const wrong = CELLS.find(i => values[i] && values[i] !== solution[i])
  if (wrong !== undefined) return { kind: 'wrong', cell: wrong }
  if (!values.includes(0)) return null
  const v = [...values]
  const c = candidates(v)
  const pending = (elim: Step['elim']) => elim
    .map(([i, m]): [number, number] => [i, notes[i] ? m & notes[i] : m])
    .filter(([, m]) => m)
  const show = (step: Step, elim: Step['elim'], chain: Refutation | null): Hint => ({
    kind: 'elim', step: { ...step, elim }, chain, marks: c,
    notes: elim.map(([i, m]) => [i, (notes[i] || c[i]) & ~m]),
  })
  for (;;) {
    const step = patternStep(v, c)
    if (step?.place) return { kind: 'place', ...step.place, tech: step.tech, cells: step.cells, unit: step.unit }
    if (step) {
      const elim = pending(step.elim)
      if (elim.length) return show(step, elim, null)
      applyStep(v, c, step)
      continue
    }
    const towers = skyscrapers(c).filter(t => pending(t.elim).length)
    // Mejor el que permite colocar un número a continuación.
    const tower = towers.find(t => {
      const after = [...c]
      applyStep(v, after, t)
      return singles(v, after)
    }) ?? towers[0]
    if (tower) return show(tower, pending(tower.elim), null)
    const chains = CELLS.flatMap(i => digitsOf(c[i]).flatMap(d => {
      const proof = refute(v, c, i, d)
      return proof ? [{ i, d, proof }] : []
    }))
    if (!chains.length) break
    const news = chains.filter(({ i, d }) => pending([[i, bit(d)]]).length)
    if (news.length < chains.length) {
      for (const { i, d } of chains) if (!pending([[i, bit(d)]]).length) c[i] &= ~bit(d)
      continue
    }
    // La más corta; a igual longitud, la que deja la casilla resuelta.
    const cost = (x: typeof news[number]) => x.proof.path.length * 2 + (count(c[x.i]) === 2 ? 0 : 3)
    const { i, d, proof } = news.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    const elim: Step['elim'] = [[i, bit(d)]]
    return show({ tech: 'chain', cells: [i], elim, digits: bit(d) }, elim, proof)
  }
  const cell = values.indexOf(0)
  return { kind: 'place', cell, digit: solution[cell], tech: null, cells: [] }
}
