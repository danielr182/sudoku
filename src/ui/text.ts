import type { Hint, Level, Tech } from '../engine/techniques'

export const LEVEL_NAME: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', extreme: 'Extreme' }
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const number = (n: number) => n.toLocaleString('en-US')
export const time = (s: number) => {
  const mm = String(Math.floor(s / 60) % 60).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm}:${ss}` : `${mm}:${ss}`
}
export const shortDate = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)} ${Number(key.slice(8))}`

const TECH: Record<Tech, string> = {
  hiddenSingle: 'hidden single', nakedSingle: 'naked single', locked: 'locked candidates',
  nakedPair: 'naked pair', hiddenPair: 'hidden pair', nakedTriple: 'naked triple', hiddenTriple: 'hidden triple',
  xWing: 'X-Wing', swordfish: 'Swordfish', xyWing: 'XY-Wing', chain: 'forcing chain',
}
const UNIT = { box: 'box', row: 'row', col: 'column' }

export function explain(h: Hint): string {
  if (h.kind === 'wrong') return 'The selected cell has a wrong number. Fix it before moving on.'
  if (!h.tech) return 'There is no simple logical step here, but this is the right number.'
  const why = h.unit
    ? `In this ${UNIT[h.unit]}, the selected cell is the only place for ${h.digit}.`
    : `Only ${h.digit} fits in the selected cell: every other number is ruled out.`
  return h.via.length ? `${why} To see it, first rule out candidates with: ${h.via.map(t => TECH[t]).join(', ')}.` : why
}
