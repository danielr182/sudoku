import { useEffect, useState, type CSSProperties } from 'react'
import { winSummary, type Game, type Result } from '../state'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { LEVEL_NAME, number, time } from './text'

/** Duración de la onda del tablero antes de mostrar esta pantalla. */
export const WAVE_MS = 1250
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const COLORS = ['#ffbe2e', '#2b86ee', '#ff6b81', '#5ad1a0', '#b58cff', '#fff']
const makeConfetti = () => Array.from({ length: 70 }, (_, i) => ({
  '--x': `${(Math.random() - 0.5) * 110}vw`,
  '--up': `${-20 - Math.random() * 40}vh`,
  '--spin': `${(Math.random() - 0.5) * 1800}deg`,
  '--delay': `${0.55 + Math.random() * 0.25}s`,
  '--time': `${2.2 + Math.random() * 1.4}s`,
  background: COLORS[i % COLORS.length],
}) as CSSProperties)

function useCountUp(target: number) {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0))
  useEffect(() => {
    if (reducedMotion()) return
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start - 350) / 1000))
      setValue(Math.round(target * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

interface Props {
  game: Game
  results: Result[]
  onAgain: () => void
  onDone: () => void
}
export function Win({ game, results, onAgain, onDone }: Props) {
  const s = winSummary(results)
  const level = LEVEL_NAME[game.level]
  const score = useCountUp(game.score)
  const [confetti] = useState(makeConfetti)
  const title = s.timeRecord ? 'New best time!' : s.scoreRecord ? 'New best score!' : 'Solved!'
  const note = s.timeRecord
    ? `${time(s.previousBest! - game.elapsed)} faster than your previous ${level} best`
    : s.wins === 1 ? `Your first ${level} win. This is the time to beat.`
      : game.elapsed === s.best ? `You matched your ${level} best`
        : `${time(game.elapsed - s.best)} off your ${level} best`
  const stats: [string, string | number][] = [
    ['Time', time(game.elapsed)],
    ['Best time', time(s.best)],
    ['Average', time(s.average)],
    ['Mistakes', game.mistakes],
    ['Hints', game.hints],
    [`${level} wins`, s.wins],
  ]
  return (
    <Modal title={title} className={s.timeRecord ? 'win record' : 'win'}
      extra={s.timeRecord && <div className="confetti">{confetti.map((c, i) => <i key={i} style={c} />)}</div>}>
      <div className="medal">
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r="52" />
          <circle cx="60" cy="60" r="52" pathLength="1" className="fill" />
        </svg>
        <span><Icon name={game.date ? 'star' : 'trophy'} size={60} fill={!!game.date} /></span>
      </div>
      <p className="points" aria-label={`Score ${number(game.score)}`}>{number(score)}</p>
      <p className="note">{note}</p>
      <dl>
        {stats.map(([k, v], i) => (
          <div key={k} className={k === 'Best time' ? 'top' : ''} style={{ '--i': i } as CSSProperties}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {!game.date && <button className="primary" onClick={onAgain}>New {level} game</button>}
      <button className={game.date ? 'primary' : 'secondary'} onClick={onDone}>Done</button>
    </Modal>
  )
}
