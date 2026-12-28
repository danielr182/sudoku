import { digitsOf } from '../engine/grid'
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
  hiddenSingle: 'Only place left', nakedSingle: 'Only number left', locked: 'Locked candidates',
  nakedPair: 'Naked pair', hiddenPair: 'Hidden pair', nakedTriple: 'Naked triple', hiddenTriple: 'Hidden triple',
  xWing: 'X-Wing', swordfish: 'Swordfish', xyWing: 'XY-Wing', chain: 'What if…?',
}
const UNIT = { box: 'box', row: 'row', col: 'column' }
const list = (mask: number, word = 'and') => digitsOf(mask).join(', ').replace(/, (\d)$/, ` ${word} $1`)

export function explain(h: Hint): { title: string; text: string } {
  if (h.kind === 'wrong') return { title: 'Wrong number', text: 'The selected cell has a wrong number. Fix it before moving on.' }
  if (h.kind === 'place') {
    if (!h.tech) return { title: 'Next number', text: 'There is no simple logical step here, but this is the right number.' }
    return {
      title: TECH[h.tech],
      text: h.unit
        ? `In this ${UNIT[h.unit]}, the selected cell is the only place for ${h.digit}.`
        : `Only ${h.digit} fits in the selected cell: every other number is ruled out.`,
    }
  }
  const { tech, cells, digits = 0, unit = 'box', other = 'box' } = h.step
  const d = list(digits)
  const n = cells.length === 2 ? 'two' : 'three'
  const text = (): string => {
    switch (tech) {
      case 'locked':
        return `In one ${UNIT[unit]}, ${d} only fits in the yellow cells. They also share a ${UNIT[other]}, so no other cell in that ${UNIT[other]} can be ${d}.`
      case 'nakedPair': case 'nakedTriple':
        return `The ${n} yellow cells can only hold ${d}, so they use up those numbers. Remove them from the rest of the ${UNIT[unit]}.`
      case 'hiddenPair': case 'hiddenTriple':
        return `In this ${UNIT[unit]}, ${d} only fit in the ${n} yellow cells. Nothing else can go there.`
      case 'xWing': case 'swordfish': {
        const [lines, across] = unit === 'row' ? ['rows', 'columns'] : ['columns', 'rows']
        const k = tech === 'xWing' ? 'two' : 'three'
        return `In ${k} ${lines}, ${d} only fits in the yellow cells, and those line up in ${k} ${across}. Each of those ${across} gets its ${d} there, so remove it from their other cells.`
      }
      case 'xyWing':
        return `Look at the yellow cell with ${list(h.marks[cells[0]], 'or')}. Whichever it is, one of the other two yellow cells becomes ${d}. A cell that sees both can’t be ${d}.`
      default: {
        const { path, end, lost } = h.chain!
        const result = lost ? `there is no place left for ${lost.digit} in the red ${UNIT[lost.unit]}` : end[0] === cells[0] ? 'that cell is left with no number' : 'the red cell is left with no possible number'
        const [first, second] = path
        const where = `row ${Math.floor(first.cell / 9) + 1}, column ${(first.cell % 9) + 1}`
        const forced = path.length === 1 ? '' : path.length === 2 ? `cell 2 has to be ${second.digit}, and then ` : `cells 2 to ${path.length} are forced, in order, and then `
        return `Try ${d} in cell 1 (${where}): ${forced}${result}. So cell 1 can’t be ${d}.`
      }
    }
  }
  return { title: TECH[tech], text: text() }
}
