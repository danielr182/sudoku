import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch } from 'react'
import { bit, digitsOf, PEERS } from '../engine/grid'
import { getHint, type Hint, type Level } from '../engine/techniques'
import { canErase, getGame, MAX_MISTAKES, type Action, type GameKey, type Move, type State } from '../state'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { SettingsForm } from './Settings'
import { explain, LEVEL_NAME, number, shortDate, time } from './text'
import { reducedMotion, WAVE_MS, Win } from './Win'

interface Props {
  id: GameKey
  state: State
  dispatch: Dispatch<Action>
  onExit: () => void
  onNew: (l: Level) => void
}
const ARROWS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

export function GameScreen({ id, state, dispatch, onExit, onNew }: Props) {
  const g = getGame(state, id)!
  const { settings } = state
  const [sel, setSel] = useState<number | null>(null)
  const [noting, setNoting] = useState(false)
  const [paused, setPaused] = useState(false)
  const [menu, setMenu] = useState(false)
  const [hint, setHint] = useState<Hint | null>(null)
  /** Paso visible de la cadena de la pista. */
  const [stage, setStage] = useState(0)
  const [celebrated, setCelebrated] = useState(false)
  const won = g.status === 'won'
  const active = g.status === 'playing' && !paused && !menu

  const move = (m: Move) => {
    setHint(null)
    dispatch({ type: 'move', key: id, move: m, now: Date.now() })
  }
  const digit = (d: number) => sel !== null && active && move({ type: 'digit', cell: sel, digit: d, asNote: noting })
  const erase = () => sel !== null && active && move({ type: 'erase', cell: sel })
  const undo = () => active && move({ type: 'undo' })
  const askHint = () => {
    if (!active) return
    const h = getHint(g.values, g.solution, g.notes)
    setHint(h)
    setStage(0)
    // Sin selección, solo se resalta lo que explica la pista.
    if (h) setSel(h.kind === 'elim' ? null : h.cell)
  }

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => dispatch({ type: 'move', key: id, move: { type: 'tick' }, now: Date.now() }), 1000)
    return () => clearInterval(t)
  }, [active, id, dispatch])
  useEffect(() => {
    const onHide = () => document.hidden && setPaused(true)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  useEffect(() => {
    if (!won) return setCelebrated(false)
    const t = setTimeout(() => setCelebrated(true), reducedMotion() ? 0 : WAVE_MS)
    return () => clearTimeout(t)
  }, [won])

  const onKey = (e: KeyboardEvent) => {
    if (menu || g.status !== 'playing') return
    const k = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && k === 'z') {
      e.preventDefault()
      return void undo()
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (k === 'p') return setPaused(p => !p)
    if (!active) return
    if (e.key in ARROWS) {
      e.preventDefault()
      const [dr, dc] = ARROWS[e.key]
      setSel(s => (s === null ? 40 : ((Math.floor(s / 9) + dr + 9) % 9) * 9 + (((s % 9) + dc + 9) % 9)))
    } else if (/^[1-9]$/.test(k)) digit(Number(k))
    else if (k === 'backspace' || k === 'delete' || k === '0') erase()
    else if (k === 'n') setNoting(n => !n)
    else if (k === 'h') askHint()
    else if (k === 'escape') setHint(null)
  }
  const keyRef = useRef(onKey)
  useEffect(() => { keyRef.current = onKey })
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const clashes = useMemo(
    () => new Set(g.values.flatMap((v, i) => (v && PEERS[i].some(p => g.values[p] === v) ? [i] : []))), [g.values])
  const left = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => 9 - g.values.filter((v, i) => v === d && (!settings.autoCheck || v === g.solution[i])).length),
    [g.values, g.solution, settings.autoCheck])
  const full = g.status === 'playing' && !g.values.includes(0)
  const selected = sel === null ? 0 : g.values[sel]

  const elim = hint?.kind === 'elim' ? hint : null
  const removed = new Map(elim?.step.elim)
  const chain = elim?.chain
  const shown = chain?.path.slice(0, stage + 1) ?? []
  const last = !chain || stage === chain.path.length
  const said = hint && explain(hint, stage)
  const hintClass = (i: number) => {
    if (hint?.kind === 'place') return hint.cells.includes(i) && 'why'
    if (!elim) return false
    const target = removed.has(i) && 'target'
    if (chain) {
      const now = last ? undefined : chain.path[stage]
      const mark = last && chain.end.includes(i) ? 'dead' : shown.some(p => p.cell === i) ? 'link' : now?.unit?.includes(i) && 'why'
      return [mark, target, now?.cell === i && 'now'].filter(Boolean).join(' ')
    }
    const k = elim.step.cells.indexOf(i)
    if (k < 0) return target
    // En el rascacielos, los dos extremos libres son los que deciden.
    return elim.step.tech === 'skyscraper' && k % 2 ? 'link' : 'why'
  }
  const content = (i: number) => {
    const v = g.values[i]
    if (paused || v) return paused ? null : v
    const trial = shown.find(p => p.cell === i)
    if (trial) return <span className="trial">{trial.digit}<small>?</small></span>
    const why = elim && (elim.step.cells.includes(i) || removed.has(i))
    const mask = g.notes[i] || (why ? elim.marks[i] : 0)
    if (!mask) return null
    const noteClass = (d: number) => {
      if ((removed.get(i) ?? 0) & bit(d)) return 'out'
      return d === selected || (why && (elim.step.digits ?? 0) & bit(d)) ? 'on' : ''
    }
    return (
      <span className="notes">{digitsOf(mask).map(d => (
        <i key={d} className={noteClass(d)} style={{ gridArea: `${Math.ceil(d / 3)} / ${((d - 1) % 3) + 1}` }}>{d}</i>
      ))}</span>
    )
  }

  const cellClass = (i: number) => {
    if (paused) return 'cell'
    if (won) return g.givens[i] ? 'cell given' : 'cell mine'
    const v = g.values[i]
    const wrong = !g.givens[i] && v > 0 && (settings.autoCheck ? v !== g.solution[i] : clashes.has(i))
    return [
      'cell', g.givens[i] ? 'given' : 'mine',
      settings.highlightArea && sel !== null && PEERS[sel].includes(i) && 'area',
      settings.highlightSame && v > 0 && v === selected && 'same',
      clashes.has(i) && 'clash', wrong && 'wrong',
      hintClass(i),
      i === sel && 'selected',
    ].filter(Boolean).join(' ')
  }
  // Sin revisión de errores, el puntaje revelaría si un número es correcto.
  const score = settings.autoCheck || won ? number(g.score) : '—'
  // La onda de victoria parte de la última casilla jugada.
  const from = sel ?? 40
  const wave = (i: number) =>
    ({ '--far': Math.hypot(Math.floor(i / 9) - Math.floor(from / 9), (i % 9) - (from % 9)) }) as CSSProperties

  return (
    <div className="game">
      <header>
        <button className="icon" aria-label="Back" onClick={onExit}><Icon name="back" /></button>
        <strong aria-label="Score">{score}</strong>
        <button className="icon" aria-label="Settings" onClick={() => setMenu(true)}><Icon name="gear" /></button>
      </header>
      <div className="info">
        <div><small>{g.date ? 'Challenge' : 'Level'}</small>{g.date ? `${shortDate(g.date)} · ${LEVEL_NAME[g.level]}` : LEVEL_NAME[g.level]}</div>
        {settings.autoCheck && <div><small>Mistakes</small>{g.mistakes}{settings.mistakeLimit && `/${MAX_MISTAKES}`}</div>}
        {settings.showTimer && <div><small>Time</small>{time(g.elapsed)}</div>}
        <button className="icon round" aria-label={paused ? 'Resume' : 'Pause'} onClick={() => setPaused(!paused)}>
          <Icon name={paused ? 'play' : 'pause'} size={22} />
        </button>
      </div>

      <div className="boardwrap">
        <div className={won ? 'board wave' : 'board'} role="group" aria-label="Board">
          {g.values.map((v, i) => (
            <button key={i} className={cellClass(i)} style={won ? wave(i) : undefined} tabIndex={-1} disabled={paused} aria-pressed={i === sel}
              aria-label={`Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}: ${paused ? 'hidden' : v || 'empty'}`}
              onClick={() => { setSel(i); setHint(null) }}>
              {content(i)}
            </button>
          ))}
        </div>
        {paused && <button className="resume" onClick={() => setPaused(false)}><Icon name="play" size={44} fill />Resume</button>}
      </div>

      <div className="controls">
        <div className="message" role="status">
          {full && <p>The board is full, but at least one number is wrong.</p>}
        </div>
        <div className="tools">
          <button onClick={undo} disabled={!g.history.length}><Icon name="undo" />Undo</button>
          <button onClick={erase} disabled={sel === null || !canErase(g, sel)}><Icon name="erase" />Erase</button>
          <button aria-pressed={noting} onClick={() => setNoting(!noting)}>
            <Icon name="notes" />Notes<b className="badge">{noting ? 'ON' : 'OFF'}</b>
          </button>
          <button onClick={askHint}><Icon name="hint" />Hint</button>
        </div>
        <div className={noting ? 'pad noting' : 'pad'}>
          {left.map((n, k) => (
            <button key={k} disabled={n <= 0} aria-label={`${k + 1}, ${Math.max(0, n)} left`} onClick={() => digit(k + 1)}>
              {k + 1}<small>{n > 0 ? n : ''}</small>
            </button>
          ))}
        </div>
        {hint && said && active && (
          <section className="hint" role="status">
            <h2>{said.title}</h2>
            {said.tech && <small>{said.tech}{chain && ` · ${stage + 1} of ${chain.path.length + 1}`}</small>}
            <p>{said.text}</p>
            <div className="row">
              {stage > 0
                ? <button className="soft" onClick={() => setStage(stage - 1)}>Previous</button>
                : <button className="soft" onClick={() => setHint(null)}>Close</button>}
              {!last && <button className="soft go" onClick={() => setStage(stage + 1)}>Next</button>}
              {hint.kind === 'place' && <button className="soft go" onClick={() => move({ type: 'hint', cell: hint.cell })}>Place {hint.digit}</button>}
              {elim && last && <button className="soft go" onClick={() => move({ type: 'hintNotes', notes: elim.notes })}>Update notes</button>}
            </div>
          </section>
        )}
      </div>

      {menu && <Modal title="Settings" onClose={() => setMenu(false)}><SettingsForm settings={settings} dispatch={dispatch} /></Modal>}
      {g.status === 'lost' && (
        <Modal title="You made 3 mistakes">
          <p>Keep going from here or restart this puzzle.</p>
          <button className="primary" onClick={() => move({ type: 'continue' })}>Keep playing</button>
          <button className="secondary" onClick={() => move({ type: 'restart' })}>Restart</button>
          <button className="plain" onClick={onExit}>Exit</button>
        </Modal>
      )}
      {won && celebrated && (
        <Win game={g} results={state.results} onDone={onExit} onAgain={() => { setSel(null); onNew(g.level) }} />
      )}
    </div>
  )
}
