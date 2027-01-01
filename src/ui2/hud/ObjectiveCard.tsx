import { useId } from 'react'
import type { HudViewModel } from '../hudViewModel'
import { Icon, Panel } from './primitives'

export interface ObjectiveCardProps {
  hud: HudViewModel
}

/** Current chapter + objective line with the gold wayfinder marker. */
export function ObjectiveCard({ hud }: ObjectiveCardProps) {
  const uid = useId()
  const kickerId = `${uid}-objective-kicker`
  const textId = `${uid}-objective-text`
  return (
    <Panel
      className="n3d-objective n3d-h-objective"
      role="status"
      aria-live="polite"
      aria-labelledby={`${kickerId} ${textId}`}
      data-chapter={hud.chapter}
    >
      <span className="n3d-objective__marker" aria-hidden="true">
        <Icon name="marker" />
      </span>
      <div className="n3d-h-objective__body">
        <div className="n3d-eyebrow n3d-objective__kicker" id={kickerId}>
          Objective · Ch. {hud.chapter}
        </div>
        <div className="n3d-objective__text" id={textId}>
          {hud.objective}
        </div>
      </div>
    </Panel>
  )
}
