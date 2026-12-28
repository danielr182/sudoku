import { digitsOf } from '../engine/grid'
import { kindOf, type Hint, type Level, type Tech } from '../engine/techniques'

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
  xWing: 'X-Wing', swordfish: 'Swordfish', xyWing: 'XY-Wing', skyscraper: 'Skyscraper', chain: 'Forcing chain',
}
const UNIT = { box: 'box', row: 'row', col: 'column' }
const list = (mask: number, word = 'and') => digitsOf(mask).join(', ').replace(/, (\d)$/, ` ${word} $1`)

const line = (i: number, unit: 'row' | 'col') => (unit === 'row' ? Math.floor(i / 9) : i % 9) + 1
const at = (i: number) => `row ${line(i, 'row')}, column ${line(i, 'col')}`
const upper = (s: string) => s[0].toUpperCase() + s.slice(1)

/** `stage`: paso de la cadena que se está viendo, desde 0. */
export function explain(h: Hint, stage: number): { title: string; tech?: string; text: string } {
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
  const { elim } = h.step
  const same = elim.every(([, m]) => m === elim[0][1])
  const title = !same ? 'Remove the crossed-out notes'
    : `Remove ${list(elim[0][1])} from ${elim.length === 1 ? at(elim[0][0]) : `${elim.length} cells`}`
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
      case 'skyscraper': {
        const [a1, a2, b1, b2] = cells
        const [lines, cross, crossKind] = unit === 'row' ? ['Rows', 'column', 'col' as const] : ['Columns', 'row', 'row' as const]
        const kind = unit === 'row' ? 'row' : 'col'
        const seen = elim.length === 1 ? `${upper(at(elim[0][0]))} sees both, so it` : 'The crossed-out cells see both, so they'
        return `${lines} ${line(a1, kind)} and ${line(b1, kind)} have only two places each for ${d}. They can’t both use ${cross} ${line(a1, crossKind)}, so at least one ${d} is in ${at(a2)} or ${at(b2)}. ${seen} can’t be ${d}.`
      }
      default: {
        const { path, end, lost } = h.chain!
        const target = at(path[0].cell)
        if (stage === 0) return `Let’s see why. Suppose ${target} were ${d}, and follow what happens.`
        if (stage < path.length) {
          const p = path[stage]
          return `Then ${at(p.cell)} would have to be ${p.digit}: ${p.unit ? `it’s the only place left for ${p.digit} in the yellow ${UNIT[kindOf(p.unit)]}` : 'no other number fits there'}.`
        }
        const fail = lost ? `the red ${UNIT[lost.unit]} has no place left for ${lost.digit}` : `${at(end[0])} has no possible number left`
        return `But now ${fail}. That’s impossible, so ${target} can’t be ${d}.`
      }
    }
  }
  return { title, tech: TECH[tech], text: text() }
}
