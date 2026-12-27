export const CELLS = Array.from({ length: 81 }, (_, i) => i)
export const ROW = CELLS.map(i => Math.floor(i / 9))
export const COL = CELLS.map(i => i % 9)
export const BOX = CELLS.map(i => Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3))

const nine = Array.from({ length: 9 }, (_, i) => i)
export const ROWS = nine.map(n => CELLS.filter(i => ROW[i] === n))
export const COLS = nine.map(n => CELLS.filter(i => COL[i] === n))
export const BOXES = nine.map(n => CELLS.filter(i => BOX[i] === n))
/** Cajas primero: es donde a una persona le resulta más fácil mirar. */
export const UNITS = [...BOXES, ...ROWS, ...COLS]
export const PEERS = CELLS.map(i =>
  CELLS.filter(j => j !== i && (ROW[i] === ROW[j] || COL[i] === COL[j] || BOX[i] === BOX[j])),
)

/** Los candidatos se guardan como máscara de 9 bits: el dígito d es el bit d-1. */
export const ALL = 0x1ff
export const bit = (d: number) => 1 << (d - 1)
const COUNT = Array.from({ length: 512 }, (_, m) => m.toString(2).replaceAll('0', '').length)
export const count = (mask: number) => COUNT[mask]
const DIGITS = Array.from({ length: 512 }, (_, m) => nine.map(n => n + 1).filter(d => m & bit(d)))
export const digitsOf = (mask: number) => DIGITS[mask]

export const parse = (s: string) => Array.from(s, c => (c === '.' ? 0 : Number(c)))
export const stringify = (v: number[]) => v.join('')

export function candidates(values: number[]): number[] {
  return CELLS.map(i => {
    if (values[i]) return 0
    let m = ALL
    for (const p of PEERS[i]) if (values[p]) m &= ~bit(values[p])
    return m
  })
}
