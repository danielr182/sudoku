import { expect, test, type Page } from '@playwright/test'
import { candidates, parse, PEERS } from '../src/engine/grid'
import { solve } from '../src/engine/solver'
import type { Game, State } from '../src/state'

const errors: string[] = []
test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('./')
  // Recargar mientras se instala el service worker corta su descarga y WebKit lo informa como error.
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
})
test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const cell = (page: Page, i: number) => page.locator('.cell').nth(i)
const pad = (page: Page, d: number) => page.locator('.pad button').nth(d - 1)
const state = (page: Page): Promise<State> => page.evaluate(() => JSON.parse(localStorage.getItem('sudoku:v1')!))
const free = async (page: Page): Promise<Game> => (await state(page)).free!
const empties = (g: Game) => g.values.flatMap((v, i) => (v ? [] : [i]))

async function start(page: Page, level: string) {
  await button(page, 'New Game').click()
  await button(page, level).click()
  await expect(page.locator('.cell')).toHaveCount(81)
  return free(page)
}
const sizes = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll('.board, .cell')].map(e => {
    const r = e.getBoundingClientRect()
    return [r.x, r.y, r.width, r.height].map(Math.round).join(' ')
  }))

test('la cuadrícula no cambia de tamaño al jugar', async ({ page }) => {
  const g = await start(page, 'Easy')
  const [a, ...rest] = empties(g)
  const digit = g.solution[a]
  const before = await sizes(page)
  // Al colocar un número se resaltan las notas iguales: eso estiraba las filas en Safari.
  const noted = rest.filter(i => !PEERS[a].includes(i)).slice(0, 12)
  await page.getByRole('button', { name: /^Notes/ }).click()
  for (const i of noted) {
    await cell(page, i).click()
    await pad(page, digit).click()
  }
  await page.getByRole('button', { name: /^Notes/ }).click()
  expect(await sizes(page)).toEqual(before)
  await cell(page, a).click()
  for (let k = 0; k < 5; k++) {
    await pad(page, digit).click()
    await expect(page.locator('.notes .on')).toHaveCount(noted.length)
    expect(await sizes(page)).toEqual(before)
    await button(page, 'Undo').click()
    await expect(page.locator('.notes .on')).toHaveCount(0)
    expect(await sizes(page)).toEqual(before)
  }
})

// El estiramiento visto en un iPhone real no se reproduce en el WebKit de Playwright.
// Esta prueba cubre la causa: el contenido de una casilla no debe influir en el tamaño del tablero.
test('el contenido de una casilla no estira el tablero', async ({ page }) => {
  const g = await start(page, 'Easy')
  const before = await sizes(page)
  await cell(page, empties(g)[0]).evaluate(e => {
    const big = document.createElement('span')
    big.style.cssText = 'display: block; width: 300px; height: 300px'
    e.append(big)
  })
  expect(await sizes(page)).toEqual(before)
})

test('la partida cabe en la pantalla', async ({ page }) => {
  await start(page, 'Medium')
  expect(await page.evaluate(() => {
    const d = document.documentElement
    return d.scrollWidth <= innerWidth && d.scrollHeight <= innerHeight
  })).toBe(true)
})

test('la barra inferior llega al borde', async ({ page }) => {
  const box = (await page.locator('.tabs').boundingBox())!
  expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height)
})

test('refrescar conserva números, notas, errores y tiempo', async ({ page }) => {
  const g = await start(page, 'Hard')
  const [a, b, c] = empties(g)
  await cell(page, a).click()
  await pad(page, g.solution[a]).click()
  await cell(page, b).click()
  await pad(page, (g.solution[b] % 9) + 1).click()
  await cell(page, c).click()
  await page.getByRole('button', { name: /^Notes/ }).click()
  await pad(page, 4).click()
  await expect.poll(async () => (await free(page)).elapsed).toBeGreaterThan(0)
  const before = await free(page)
  expect(before.mistakes).toBe(1)
  await page.reload()
  await page.getByRole('button', { name: /^Continue/ }).click()
  await expect(cell(page, a)).toHaveText(String(g.solution[a]))
  const after = await free(page)
  expect(after).toMatchObject({ values: before.values, notes: before.notes, mistakes: 1 })
  expect(after.elapsed).toBeGreaterThanOrEqual(before.elapsed)
})

test('borrar quita un número propio y deshacer lo recupera', async ({ page }) => {
  const g = await start(page, 'Easy')
  const [a] = empties(g)
  await cell(page, a).click()
  await expect(button(page, 'Erase')).toBeDisabled()
  await pad(page, g.solution[a]).click()
  await button(page, 'Erase').click()
  await expect(cell(page, a)).toHaveText('')
  await button(page, 'Undo').click()
  await expect(cell(page, a)).toHaveText(String(g.solution[a]))
})

test('la pausa oculta el tablero', async ({ page }) => {
  await start(page, 'Easy')
  await page.locator('.cell.given').first().click()
  await button(page, 'Pause').click()
  await expect(page.locator('.board')).toHaveText('')
  await expect(page.locator('.same, .area, .selected')).toHaveCount(0)
  await page.locator('.resume').click()
  await expect(page.locator('.selected')).toHaveCount(1)
})

async function solveDaily(page: Page) {
  await button(page, 'Play').click()
  await expect(page.locator('.cell')).toHaveCount(81)
  const g = Object.values((await state(page)).daily)[0]
  for (const i of empties(g)) {
    await cell(page, i).click()
    await page.keyboard.press(String(g.solution[i]))
  }
}
/** Deja una victoria previa de `time` segundos en cada nivel antes de que arranque la app. */
async function withPreviousWins(page: Page, time: number) {
  await page.addInitScript(time => {
    if (localStorage.getItem('sembrado')) return
    localStorage.setItem('sembrado', '1')
    const results = ['easy', 'medium', 'hard', 'extreme'].map(level =>
      ({ at: 1, level, daily: false, time, score: 1e6, mistakes: 0, hints: 0 }))
    localStorage.setItem('sudoku:v1', JSON.stringify({ version: 1, results, daily: {}, doneDaily: {} }))
  }, time)
  await page.reload()
}
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-${name}.png` })
}

test('batir el tiempo celebra el récord', async ({ page }) => {
  await withPreviousWins(page, 3600)
  await solveDaily(page)
  await expect(page.locator('.board.wave')).toBeVisible()
  await shot(page, 'onda')
  await expect(page.getByRole('heading', { name: 'New best time!' })).toBeVisible()
  await expect(page.locator('.note')).toContainText('faster than your previous')
  await expect(page.locator('.confetti i')).toHaveCount(70)
  if (process.env.SHOTS) await page.waitForTimeout(1300)
  await shot(page, 'record')
  const box = (await button(page, 'Done').boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height)
})

test('sin récord muestra la diferencia y respeta reducir movimiento', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await withPreviousWins(page, 0)
  await solveDaily(page)
  await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible()
  await expect(page.locator('.confetti')).toHaveCount(0)
  await expect(page.locator('.win dl')).toContainText('Best time00:00')
  await shot(page, 'normal')
})

test('completar el reto del día lo marca como hecho', async ({ page }) => {
  await solveDaily(page)
  await button(page, 'Done').click()
  await expect(button(page, 'Completed')).toBeVisible()
  expect((await state(page)).results).toHaveLength(1)
})

/** Deja una partida extrema en ese tablero, con todas sus notas. */
async function withBoard(page: Page, board: string) {
  const values = parse(board)
  const g: Game = {
    ...(await start(page, 'Extreme')), givens: values, values, solution: solve(values)[0], notes: candidates(values),
    scored: values.map(Boolean),
  }
  await page.addInitScript(text => {
    if (localStorage.getItem('sembrado')) return
    localStorage.setItem('sembrado', '1')
    localStorage.setItem('sudoku:v1', text)
  }, JSON.stringify({ ...(await state(page)), free: g }))
  await page.reload()
  await page.getByRole('button', { name: /^Continue/ }).click()
  await expect(page.locator('.notes').first()).toBeVisible()
}
const textFits = (page: Page) => page.locator('.hint p').evaluate(e => e.scrollHeight <= e.clientHeight)

test('la pista dice qué borrar, por qué, y no mueve el tablero', async ({ page }) => {
  await withBoard(page, '17.369.52.52.71936639....1792.13.7683.67.219..1769.32......3.7979.5.6283..39.7.41')
  const before = await sizes(page)
  await button(page, 'Hint').click()
  await expect(page.getByRole('heading', { name: 'Remove 8 from row 3, column 6' })).toBeVisible()
  await expect(page.locator('.hint p')).toContainText('at least one 8 is in row 2, column 4 or row 6, column 6')
  await expect(page.locator('.notes .out')).toHaveText('8')
  await expect(page.locator('.trial')).toHaveCount(0)
  expect(await sizes(page)).toEqual(before)
  expect(await textFits(page)).toBe(true)
  await shot(page, 'pista')
  await button(page, 'Update notes').click()
  await expect(page.locator('.hint')).toHaveCount(0)
  await expect(cell(page, 23)).toHaveText('45')
  await expect.poll(async () => (await free(page)).hints).toBe(1)
})

test('una cadena larga se explica paso a paso', async ({ page }) => {
  await withBoard(page, '259..4381864913275371..5964..3.4.65...6.5.74.745.9.81.5924..1376175394284381..596')
  await button(page, 'Hint').click()
  await expect(page.locator('.hint small')).toContainText('Forcing chain · 1 of')
  const title = await page.locator('.hint h2').textContent()
  let steps = 1
  for (; await button(page, 'Next').isVisible(); steps++) {
    await expect(page.locator('.trial')).toHaveCount(steps)
    expect(await textFits(page)).toBe(true)
    if (steps === 2) await shot(page, 'cadena-paso')
    await button(page, 'Next').click()
  }
  expect(steps).toBeGreaterThan(3)
  await expect(page.locator('.hint h2')).toHaveText(title!)
  await expect(page.locator('.dead')).not.toHaveCount(0)
  await shot(page, 'cadena-fin')
  await button(page, 'Previous').click()
  await expect(page.locator('.dead')).toHaveCount(0)
  await button(page, 'Next').click()
  await button(page, 'Update notes').click()
  await expect(page.locator('.hint')).toHaveCount(0)
})
