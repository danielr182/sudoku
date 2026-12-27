import type { Dispatch } from 'react'
import type { Action, Settings, Theme } from '../state'

const THEMES: [Theme, string][] = [['dark', 'Dark'], ['light', 'Light'], ['paper', 'Paper']]
const OPTIONS: [Exclude<keyof Settings, 'theme'>, string][] = [
  ['autoCheck', 'Show mistakes'], ['mistakeLimit', '3-mistake limit'], ['autoNotes', 'Auto-update notes'],
  ['highlightArea', 'Highlight row, column and box'], ['highlightSame', 'Highlight same numbers'], ['showTimer', 'Show timer'],
]
export function SettingsForm({ settings, dispatch }: { settings: Settings; dispatch: Dispatch<Action> }) {
  return (
    <div className="settings">
      <div className="themes" role="group" aria-label="Theme">
        {THEMES.map(([t, name]) => (
          <button key={t} aria-pressed={settings.theme === t} onClick={() => dispatch({ type: 'settings', patch: { theme: t } })}>{name}</button>
        ))}
      </div>
      {OPTIONS.map(([key, label]) => (
        <label key={key}>
          {label}
          <input type="checkbox" role="switch" checked={settings[key]} disabled={key === 'mistakeLimit' && !settings.autoCheck}
            onChange={e => dispatch({ type: 'settings', patch: { [key]: e.target.checked } })} />
        </label>
      ))}
    </div>
  )
}
