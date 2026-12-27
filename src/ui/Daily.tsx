import { useState } from 'react'
import { dailyLevel, dateKey, progress } from '../state'
import type { ScreenProps } from './App'
import { Icon } from './Icon'
import { LEVEL_NAME, MONTHS } from './text'

export function Daily({ state, open }: ScreenProps) {
  const now = new Date()
  const today = dateKey(now)
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [picked, setPicked] = useState(today)

  const days = (m: number) => Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => dateKey(new Date(year, m, i + 1)))
  const doneIn = (m: number) => days(m).filter(d => state.doneDaily[d]).length
  const list = days(month)
  const complete = doneIn(month) === list.length
  const show = (y: number, m: number) => {
    setYear(y)
    setMonth(m)
    const key = dateKey(new Date(y, m, 1))
    setPicked(today.startsWith(key.slice(0, 7)) ? today : key)
  }
  const future = (m: number) => dateKey(new Date(year, m, 1)) > today
  const done = state.doneDaily[picked]
  const playable = picked <= today && !done

  return (
    <div className="daily">
      <section className="banner">
        <h1>Daily Challenges</h1>
        <div className={complete ? 'cup gold' : 'cup'}><Icon name="trophy" size={110} /></div>
        <div className="months">
          {MONTHS.map((name, m) => {
            const n = doneIn(m)
            const all = n === days(m).length
            return (
              <button key={name} aria-label={`${name}: ${n} completed`} aria-pressed={m === month} disabled={future(m)} onClick={() => show(year, m)}>
                {name.slice(0, 3)}
                {all ? <i className="coin"><Icon name="star" size={14} fill /></i>
                  : <i className="ring" style={{ '--p': n / days(m).length } as React.CSSProperties} />}
              </button>
            )
          })}
        </div>
        <div className="years">
          <button className="icon round" aria-label="Previous year" onClick={() => show(year - 1, month)}><Icon name="back" size={20} /></button>
          {year}
          <button className="icon round" aria-label="Next year" disabled={year >= now.getFullYear()}
            onClick={() => show(year + 1, year + 1 === now.getFullYear() ? Math.min(month, now.getMonth()) : month)}><Icon name="next" size={20} /></button>
        </div>
      </section>
      <div className="monthhead">
        <h2>{MONTHS[month]} {year}</h2>
        <span><i className="coin"><Icon name="star" size={16} fill /></i>{doneIn(month)}/{list.length}</span>
      </div>
      <div className="calendar">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <small key={i}>{d}</small>)}
        {list.map((d, i) => {
          const g = state.daily[d]
          const isDone = state.doneDaily[d]
          return (
            <button key={d} disabled={d > today} aria-pressed={d === picked}
              aria-label={`${MONTHS[month]} ${i + 1}${isDone ? ', completed' : g ? ', in progress' : ''}`}
              className={isDone ? 'coin' : g ? 'ring' : ''}
              style={{ gridColumnStart: i ? undefined : new Date(year, month, 1).getDay() + 1, '--p': g ? progress(g) : 0 } as React.CSSProperties}
              onClick={() => setPicked(d)}>
              {isDone ? <Icon name="star" size={24} fill /> : i + 1}
            </button>
          )
        })}
      </div>
      <button className="primary" disabled={!playable} onClick={() => open(picked)}>
        {done ? 'Completed' : state.daily[picked] ? 'Continue' : 'Play'}
        <small>{MONTHS[month]} {Number(picked.slice(8))} · {LEVEL_NAME[dailyLevel(picked)]}</small>
      </button>
    </div>
  )
}
