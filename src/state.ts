import bank from './data/bank.json'
import { disguise } from './engine/generator'
import { bit, parse, PEERS, UNITS } from './engine/grid'
import { seeded } from './engine/random'
import { solve } from './engine/solver'
import type { Level } from './engine/techniques'

export type Theme = 'dark' | 'light' | 'paper'
export interface Settings {
  theme: Theme
  autoCheck: boolean
  mistakeLimit: boolean
  highlightSame: boolean
  highlightArea: boolean
  autoNotes: boolean
  showTimer: boolean
}
export interface Game {
  level: Level
  /** Fecha AAAA-MM-DD si es un reto diario. */
  date: string | null
  givens: number[]
  solution: number[]
  values: number[]
  notes: number[]
  /** Cada jugada guarda [casilla, valor previo, notas previas]. */
  history: [number, number, number][][]
  /** Casillas que ya dieron puntos o se llenaron con pista: no puntúan de nuevo. */
  scored: boolean[]
  score: number
  mistakes: number
  hints: number
  elapsed: number
  lastHit: number
  status: 'playing' | 'lost' | 'won'
}
export interface Result {
  at: number
  level: Level
  daily: boolean
  time: number
  score: number
  mistakes: number
  hints: number
}
export interface State {
  version: 1
  settings: Settings
  free: Game | null
  daily: Record<string, Game>
  doneDaily: Record<string, true>
  results: Result[]
  started: Record<Level, number>
}
/** 'free' o la fecha del reto. */
export type GameKey = string

export const MAX_MISTAKES = 3
export const initialState: State = {
  version: 1,
  settings: {
    theme: 'dark', autoCheck: true, mistakeLimit: true, highlightSame: true,
    highlightArea: true, autoNotes: true, showTimer: true,
  },
  free: null,
  daily: {},
  doneDaily: {},
  results: [],
  started: { easy: 0, medium: 0, hard: 0, extreme: 0 },
}

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** De domingo a sábado. */
const DAILY_LEVELS: Level[] = ['extreme', 'easy', 'medium', 'medium', 'hard', 'medium', 'hard']
export const dailyLevel = (date: string) => DAILY_LEVELS[new Date(`${date}T12:00:00`).getDay()]

export function newGame(level: Level, seed: string, date: string | null): Game {
  const rnd = seeded(seed)
  const givens = disguise(parse(bank[level][Math.floor(rnd() * bank[level].length)]), rnd)
  return {
    level, date, givens, solution: solve(givens)[0], values: [...givens], notes: Array(81).fill(0),
    history: [], scored: givens.map(Boolean), score: 0, mistakes: 0, hints: 0, elapsed: 0, lastHit: 0,
    status: 'playing',
  }
}

export const getGame = (s: State, key: GameKey): Game | null => (key === 'free' ? s.free : s.daily[key] ?? null)
export const progress = (g: Game) => {
  const open = g.givens.filter(v => !v).length
  return g.values.filter((v, i) => !g.givens[i] && v === g.solution[i]).length / open
}
/** Escribir encima de un número correcto está bloqueado; borrarlo a propósito, no. */
export const canErase = (g: Game, cell: number) => !g.givens[cell] && (g.values[cell] > 0 || g.notes[cell] > 0)
export const isLocked = (g: Game, cell: number, s: Settings) =>
  g.givens[cell] > 0 || (s.autoCheck && g.values[cell] === g.solution[cell])

const BASE: Record<Level, number> = { easy: 100, medium: 150, hard: 200, extreme: 300 }

function award(g: Game, cell: number): Game {
  if (g.scored[cell]) return g
  const speed = 1 + Math.max(0, 30 - (g.elapsed - g.lastHit)) / 30
  const units = UNITS.filter(u => u.includes(cell) && u.every(i => g.values[i] === g.solution[i])).length
  return {
    ...g,
    scored: g.scored.with(cell, true),
    score: g.score + Math.round(BASE[g.level] * (speed + units * 3)),
    lastHit: g.elapsed,
  }
}

function setValue(g: Game, cell: number, digit: number, s: Settings): Game {
  const right = digit === g.solution[cell]
  const change: Game['history'][number] = [[cell, g.values[cell], g.notes[cell]]]
  const values = g.values.with(cell, digit)
  const notes = g.notes.with(cell, 0)
  if (s.autoNotes && (right || !s.autoCheck)) {
    for (const p of PEERS[cell]) {
      if (notes[p] & bit(digit)) {
        change.push([p, g.values[p], g.notes[p]])
        notes[p] &= ~bit(digit)
      }
    }
  }
  const next: Game = { ...g, values, notes, history: [...g.history, change] }
  if (values.every((v, i) => v === g.solution[i])) next.status = 'won'
  if (s.autoCheck && !right) {
    next.mistakes++
    if (s.mistakeLimit && next.mistakes >= MAX_MISTAKES) next.status = 'lost'
  }
  return next
}

export type Move =
  | { type: 'digit'; cell: number; digit: number; asNote: boolean }
  | { type: 'erase'; cell: number }
  | { type: 'hint'; cell: number }
  | { type: 'hintNotes'; notes: [number, number][] }
  | { type: 'undo' }
  | { type: 'tick' }
  | { type: 'continue' }
  | { type: 'restart' }

export function play(g: Game, m: Move, s: Settings): Game {
  if (m.type === 'restart') {
    return {
      ...g, values: [...g.givens], notes: Array(81).fill(0), history: [], scored: g.givens.map(Boolean),
      score: 0, mistakes: 0, hints: 0, elapsed: 0, lastHit: 0, status: 'playing',
    }
  }
  if (m.type === 'continue') return g.status === 'lost' ? { ...g, status: 'playing' } : g
  if (g.status !== 'playing') return g
  switch (m.type) {
    case 'tick':
      return { ...g, elapsed: g.elapsed + 1 }
    case 'undo': {
      const last = g.history.at(-1)
      if (!last) return g
      const values = [...g.values]
      const notes = [...g.notes]
      for (const [i, v, n] of last) {
        values[i] = v
        notes[i] = n
      }
      return { ...g, values, notes, history: g.history.slice(0, -1) }
    }
    case 'erase': {
      const { cell } = m
      if (!canErase(g, cell)) return g
      return {
        ...g, values: g.values.with(cell, 0), notes: g.notes.with(cell, 0),
        history: [...g.history, [[cell, g.values[cell], g.notes[cell]]]],
      }
    }
    case 'digit': {
      const { cell, digit, asNote } = m
      if (isLocked(g, cell, s)) return g
      if (asNote) {
        if (g.values[cell]) return g
        return {
          ...g, notes: g.notes.with(cell, g.notes[cell] ^ bit(digit)),
          history: [...g.history, [[cell, 0, g.notes[cell]]]],
        }
      }
      if (g.values[cell] === digit) return g
      let next = setValue(g, cell, digit, s)
      if (digit === g.solution[cell]) next = award(next, cell)
      return next
    }
    case 'hint': {
      if (g.values[m.cell] === g.solution[m.cell]) return g
      const next = setValue(g, m.cell, g.solution[m.cell], s)
      return { ...next, scored: next.scored.with(m.cell, true), hints: g.hints + 1 }
    }
    case 'hintNotes': {
      const notes = [...g.notes]
      for (const [i, mask] of m.notes) notes[i] = mask
      const change = m.notes.map(([i]): [number, number, number] => [i, g.values[i], g.notes[i]])
      return { ...g, notes, history: [...g.history, change], hints: g.hints + 1 }
    }
  }
}

/** Compara la última victoria con las anteriores del mismo nivel. */
export function winSummary(results: Result[]) {
  const last = results[results.length - 1]
  const before = results.slice(0, -1)
  const sameLevel = before.filter(r => r.level === last.level)
  const times = sameLevel.map(r => r.time)
  const previousBest = times.length ? Math.min(...times) : null
  return {
    previousBest,
    best: Math.min(last.time, ...times),
    average: Math.round([last.time, ...times].reduce((a, b) => a + b) / (times.length + 1)),
    wins: sameLevel.length + 1,
    // La primera victoria marca el tiempo a batir; no cuenta como récord.
    timeRecord: previousBest !== null && last.time < previousBest,
    scoreRecord: before.length > 0 && last.score > Math.max(...before.map(r => r.score)),
  }
}

export type Action =
  | { type: 'new'; level: Level; seed: string }
  | { type: 'daily'; date: string }
  | { type: 'move'; key: GameKey; move: Move; now: number }
  | { type: 'close'; key: GameKey }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'import'; state: State }

export function reducer(s: State, a: Action): State {
  const start = (level: Level) => ({ ...s.started, [level]: s.started[level] + 1 })
  switch (a.type) {
    case 'new':
      return { ...s, free: newGame(a.level, a.seed, null), started: start(a.level) }
    case 'daily': {
      if (s.daily[a.date] || s.doneDaily[a.date]) return s
      const level = dailyLevel(a.date)
      return {
        ...s, daily: { ...s.daily, [a.date]: newGame(level, `reto-${a.date}`, a.date) }, started: start(level),
      }
    }
    case 'move': {
      const g = getGame(s, a.key)
      if (!g) return s
      const next = play(g, a.move, s.settings)
      if (next === g) return s
      const out: State = a.key === 'free' ? { ...s, free: next } : { ...s, daily: { ...s.daily, [a.key]: next } }
      if (next.status === 'won' && g.status !== 'won') {
        const { level, score, mistakes, hints } = next
        out.results = [...s.results, { at: a.now, level, daily: !!g.date, time: next.elapsed, score, mistakes, hints }]
        if (g.date) out.doneDaily = { ...s.doneDaily, [g.date]: true }
      }
      return out
    }
    case 'close': {
      if (getGame(s, a.key)?.status !== 'won') return s
      if (a.key === 'free') return { ...s, free: null }
      const { [a.key]: _done, ...daily } = s.daily
      return { ...s, daily }
    }
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'import':
      return a.state
  }
}

const STORAGE = 'sudoku:v1'

/** Valida lo mínimo para no romper la app con un archivo ajeno; lanza un error si no sirve. */
export function decode(text: string): State {
  const raw = JSON.parse(text)
  if (raw?.version !== 1 || !Array.isArray(raw.results) || typeof raw.daily !== 'object' || !raw.daily) {
    throw new Error('Formato no reconocido')
  }
  const s: State = {
    ...initialState, ...raw,
    settings: { ...initialState.settings, ...raw.settings },
    started: { ...initialState.started, ...raw.started },
  }
  const valid = (g: Game | null) =>
    !!g && [g.givens, g.solution, g.values, g.notes, g.scored].every(x => Array.isArray(x) && x.length === 81)
    && Array.isArray(g.history) && g.status !== 'won'
  return {
    ...s,
    free: valid(s.free) ? s.free : null,
    daily: Object.fromEntries(Object.entries(s.daily).filter(([, g]) => valid(g))),
  }
}

export function load(): State {
  const text = localStorage.getItem(STORAGE)
  if (!text) return initialState
  try {
    return decode(text)
  } catch {
    // No se pisa lo que había: queda una copia por si se puede recuperar.
    localStorage.setItem(`${STORAGE}:dañado`, text)
    return initialState
  }
}
export function save(s: State) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(s))
  } catch (e) {
    console.error('No se pudo guardar la partida', e)
  }
}
