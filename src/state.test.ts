import { describe, expect, it } from 'vitest'
import { bit, PEERS } from './engine/grid'
import { decode, initialState, newGame, play, reducer, winSummary, type Game, type Move, type Result, type State } from './state'

const S = initialState.settings
const fresh = () => newGame('easy', 'prueba', null)
const empty = (g: Game) => g.values.indexOf(0)
const digit = (cell: number, d: number, asNote = false): Move => ({ type: 'digit', cell, digit: d, asNote })
const wrongFor = (g: Game, c: number) => (g.solution[c] % 9) + 1

describe('jugadas', () => {
  it('cuenta errores, pierde al tercero y permite continuar', () => {
    let g = fresh()
    const c = empty(g)
    const bad = [1, 2, 3, 4].filter(d => d !== g.solution[c]).slice(0, 3)
    for (const d of bad) g = play(g, digit(c, d), S)
    expect([g.mistakes, g.status]).toEqual([3, 'lost'])
    expect(play(g, { type: 'undo' }, S)).toBe(g)
    expect(play(g, { type: 'continue' }, S).status).toBe('playing')
  })
  it('sin límite de errores no pierde y sin revisión no los cuenta', () => {
    let g = fresh()
    const c = empty(g)
    const bad = [1, 2, 3, 4, 5].filter(d => d !== g.solution[c]).slice(0, 4)
    for (const d of bad) g = play(g, digit(c, d), { ...S, mistakeLimit: false })
    expect([g.mistakes, g.status]).toEqual([4, 'playing'])
    expect(play(fresh(), digit(c, wrongFor(g, c)), { ...S, autoCheck: false }).mistakes).toBe(0)
  })
  it('no sobrescribe números iniciales ni correctos, pero permite borrar los propios', () => {
    let g = fresh()
    const given = g.givens.findIndex(Boolean)
    expect(play(g, digit(given, 1), S)).toBe(g)
    const c = empty(g)
    g = play(g, digit(c, g.solution[c]), S)
    expect(play(g, digit(c, wrongFor(g, c)), S)).toBe(g)
    expect(play(g, { type: 'erase', cell: given }, S)).toBe(g)
    const { score } = g
    g = play(g, { type: 'erase', cell: c }, S)
    expect(g.values[c]).toBe(0)
    expect(play(g, { type: 'erase', cell: c }, S)).toBe(g)
    expect(play(g, digit(c, g.solution[c]), S).score).toBe(score)
  })
  it('borra notas vecinas y deshacer las recupera', () => {
    let g = fresh()
    const c = empty(g)
    const p = PEERS[c].find(i => !g.values[i])!
    g = play(g, digit(p, g.solution[c], true), S)
    const before = g
    g = play(g, digit(c, g.solution[c]), S)
    expect(g.notes[p] & bit(g.solution[c])).toBe(0)
    g = play(g, { type: 'undo' }, S)
    expect([g.values, g.notes]).toEqual([before.values, before.notes])
  })
  it('no da puntos dos veces por la misma casilla ni por pistas', () => {
    let g = fresh()
    const c = empty(g)
    g = play(g, digit(c, g.solution[c]), S)
    const { score } = g
    expect(score).toBeGreaterThan(0)
    g = play(play(g, { type: 'undo' }, S), digit(c, g.solution[c]), S)
    expect(g.score).toBe(score)
    expect(play(g, { type: 'hint', cell: empty(g) }, S)).toMatchObject({ score, hints: 1 })
  })
})

it('una pista de notas se aplica, cuenta como pista y se puede deshacer', () => {
  const g = fresh()
  const c = empty(g)
  const next = play(g, { type: 'hintNotes', notes: [[c, 6]] }, S)
  expect([next.notes[c], next.hints]).toEqual([6, 1])
  expect(play(next, { type: 'undo' }, S).notes).toEqual(g.notes)
})

describe('retos y guardado', () => {
  const finish = (s: State, key: string) => {
    const g = s.daily[key]
    g.givens.forEach((v, cell) => {
      if (!v) s = reducer(s, { type: 'move', key, now: 1, move: digit(cell, g.solution[cell]) })
    })
    return s
  }
  it('el mismo día da el mismo sudoku y se completa una sola vez', () => {
    const date = '2026-12-27'
    const a = reducer(initialState, { type: 'daily', date })
    expect(a.daily[date]).toEqual(reducer(initialState, { type: 'daily', date }).daily[date])
    expect(a.daily[date].level).toBe('extreme')
    let s = finish(a, date)
    expect(s.results).toHaveLength(1)
    expect(s.doneDaily[date]).toBe(true)
    s = reducer(s, { type: 'close', key: date })
    expect(s.daily).toEqual({})
    expect(reducer(s, { type: 'daily', date })).toBe(s)
  })
  it('guardar y cargar conserva la partida; un archivo ajeno se rechaza', () => {
    const s = reducer(initialState, { type: 'new', level: 'hard', seed: 'x' })
    expect(decode(JSON.stringify(s))).toEqual(s)
    expect(() => decode('{"hola":1}')).toThrow()
    expect(decode(JSON.stringify({ ...s, free: { values: [] } })).free).toBeNull()
  })
})

describe('resumen de victoria', () => {
  const win = (time: number, score: number, level: Result['level'] = 'easy'): Result =>
    ({ at: 0, level, daily: false, time, score, mistakes: 0, hints: 0 })
  it('la primera victoria no es récord y no se mezcla con otros niveles', () => {
    expect(winSummary([win(50, 9000, 'hard'), win(100, 10)])).toEqual({
      previousBest: null, best: 100, average: 100, wins: 1, timeRecord: false, scoreRecord: false,
    })
  })
  it('detecta récord de tiempo y de puntaje, y un empate no lo es', () => {
    expect(winSummary([win(100, 10), win(200, 5), win(60, 50)])).toEqual({
      previousBest: 100, best: 60, average: 120, wins: 3, timeRecord: true, scoreRecord: true,
    })
    expect(winSummary([win(100, 10), win(100, 10)])).toMatchObject({ timeRecord: false, scoreRecord: false, best: 100 })
  })
})
