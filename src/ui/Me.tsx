import { useRef, useState } from 'react'
import { LEVELS, type Level } from '../engine/techniques'
import { dateKey, decode, type State } from '../state'
import type { ScreenProps } from './App'
import { Modal } from './Modal'
import { SettingsForm } from './Settings'
import { LEVEL_NAME, number, time } from './text'

function streak(done: State['doneDaily']) {
  const d = new Date()
  // Si el reto de hoy sigue pendiente, la racha de ayer aún cuenta.
  if (!done[dateKey(d)]) d.setDate(d.getDate() - 1)
  let n = 0
  while (done[dateKey(d)]) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

async function exportBackup(state: State) {
  const file = new File([JSON.stringify(state)], `sudoku-${dateKey(new Date())}.json`, { type: 'application/json' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Me({ state, dispatch }: ScreenProps) {
  const [level, setLevel] = useState<Level>('easy')
  const [pending, setPending] = useState<State | null>(null)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const wins = state.results.filter(r => r.level === level)
  const started = state.started[level]
  const total = wins.reduce((t, r) => t + r.time, 0)
  const rows: [string, string | number][] = [
    ['Games started', started],
    ['Games won', wins.length],
    ['Wins with no mistakes', wins.filter(r => !r.mistakes).length],
    ['Best time', wins.length ? time(Math.min(...wins.map(r => r.time))) : '—'],
    ['Average time', wins.length ? time(Math.round(total / wins.length)) : '—'],
    ['Best score', wins.length ? number(Math.max(...wins.map(r => r.score))) : '—'],
  ]
  const read = async (file?: File) => {
    if (!file) return
    try {
      setPending(decode(await file.text()))
      setError('')
    } catch {
      setError('That file is not a valid Sudoku backup.')
    }
  }
  return (
    <div className="me">
      <h1>Statistics</h1>
      <p>Daily challenge streak: <strong>{streak(state.doneDaily)}</strong></p>
      <div className="themes" role="group" aria-label="Level">
        {LEVELS.map(l => <button key={l} aria-pressed={l === level} onClick={() => setLevel(l)}>{LEVEL_NAME[l]}</button>)}
      </div>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h2>Settings</h2>
      <SettingsForm settings={state.settings} dispatch={dispatch} />
      <h2>Backup</h2>
      <p>Your progress is stored only on this device. Export a file to keep it safe or move it to another device.</p>
      <div className="row">
        <button className="secondary" onClick={() => exportBackup(state)}>Export</button>
        <button className="secondary" onClick={() => input.current!.click()}>Import</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={e => { read(e.target.files?.[0]); e.target.value = '' }} />
      {pending && (
        <Modal title="Import this backup?" onClose={() => setPending(null)}>
          <p>Games won in this backup: {pending.results.length}. It will replace all progress on this device.</p>
          <button className="primary" onClick={() => { dispatch({ type: 'import', state: pending }); setPending(null) }}>Replace</button>
        </Modal>
      )}
    </div>
  )
}
