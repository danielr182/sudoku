import { writeFileSync } from 'node:fs'
import { generate } from '../src/engine/generator'
import { stringify } from '../src/engine/grid'
import { seeded } from '../src/engine/random'
import { grade, LEVELS, type Level } from '../src/engine/techniques'

const PER_LEVEL = 300
const rnd = seeded('banco-v1')
const bank: Record<Level, string[]> = { easy: [], medium: [], hard: [], extreme: [] }
let tries = 0
while (LEVELS.some(l => bank[l].length < PER_LEVEL)) {
  tries++
  // Los fáciles llevan más pistas; los demás se reducen al mínimo.
  const wantEasy = bank.easy.length < PER_LEVEL
  const v = generate(rnd, wantEasy ? 36 + Math.floor(rnd() * 5) : 17)
  const level = grade(v)
  if (level && (level === 'easy') === wantEasy && bank[level].length < PER_LEVEL) bank[level].push(stringify(v))
}
writeFileSync('src/data/bank.json', JSON.stringify(bank))
console.log(`${tries} generados`, LEVELS.map(l => `${l}: ${bank[l].length}`).join(', '))
