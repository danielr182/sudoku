import { useEffect, useReducer, useState, type Dispatch } from 'react'
import type { Level } from '../engine/techniques'
import { LEVELS } from '../engine/techniques'
import { dailyLevel, dateKey, getGame, load, progress, reducer, save, type Action, type GameKey, type State } from '../state'
import { Daily } from './Daily'
import { GameScreen } from './GameScreen'
import { Icon } from './Icon'
import { Me } from './Me'
import { Modal } from './Modal'
import { LEVEL_NAME, number, shortDate, time } from './text'

export interface ScreenProps {
  state: State
  dispatch: Dispatch<Action>
  open: (key: GameKey) => void
}
type Tab = 'home' | 'daily' | 'me'
const TABS = [['home', 'home', 'Main'], ['daily', 'calendar', 'Daily Challenges'], ['me', 'user', 'Me']] as const

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const [tab, setTab] = useState<Tab>('home')
  const [playing, setPlaying] = useState<GameKey | null>(null)
  useEffect(() => save(state), [state])
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg)
  }, [state.settings.theme])

  const open = (key: GameKey) => {
    if (key !== 'free') dispatch({ type: 'daily', date: key })
    setPlaying(key)
  }
  const startNew = (level: Level) => {
    dispatch({ type: 'new', level, seed: crypto.randomUUID() })
    setPlaying('free')
  }

  if (playing && getGame(state, playing)) {
    return (
      <GameScreen key={playing} id={playing} state={state} dispatch={dispatch} onNew={startNew}
        onExit={() => {
          setPlaying(null)
          dispatch({ type: 'close', key: playing })
        }} />
    )
  }
  const props = { state, dispatch, open }
  return (
    <div className="shell">
      <main>
        {tab === 'home' && <Home {...props} startNew={startNew} goDaily={() => setTab('daily')} />}
        {tab === 'daily' && <Daily {...props} />}
        {tab === 'me' && <Me {...props} />}
      </main>
      <nav className="tabs">
        {TABS.map(([id, icon, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <Icon name={icon} />{label}
          </button>
        ))}
      </nav>
    </div>
  )
}

function Home({ state, open, startNew, goDaily }: ScreenProps & { startNew: (l: Level) => void; goDaily: () => void }) {
  const [choosing, setChoosing] = useState(false)
  const today = dateKey(new Date())
  const done = state.doneDaily[today]
  const saved = state.free
  const best = Math.max(0, ...state.results.map(r => r.score))
  return (
    <div className="home">
      <h1>Sudoku</h1>
      <section className="card">
        <Icon name="calendar" size={44} />
        <small>Daily Challenge · {LEVEL_NAME[dailyLevel(today)]}</small>
        <strong>{shortDate(today)}</strong>
        <button className="soft" onClick={() => (done ? goDaily() : open(today))}>
          {done ? 'Completed' : state.daily[today] ? 'Continue' : 'Play'}
        </button>
      </section>
      <section className="best">
        <span>All-Time Best Score</span>
        <strong><i className="gold"><Icon name="trophy" size={34} /></i>{number(best)}</strong>
      </section>
      <section className="actions">
        {saved && (
          <button className="primary" onClick={() => open('free')}>
            Continue
            <small>{LEVEL_NAME[saved.level]} · {time(saved.elapsed)} · {Math.floor(progress(saved) * 100)}%</small>
          </button>
        )}
        <button className={saved ? 'secondary' : 'primary'} onClick={() => setChoosing(true)}>New Game</button>
      </section>
      {choosing && (
        <Modal title="Choose a level" onClose={() => setChoosing(false)}>
          {saved && <p>This will replace your current game.</p>}
          {LEVELS.map(l => <button key={l} className="secondary" onClick={() => startNew(l)}>{LEVEL_NAME[l]}</button>)}
        </Modal>
      )}
    </div>
  )
}
