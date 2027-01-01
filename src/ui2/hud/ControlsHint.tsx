import { controlsHintList } from './hudLogic'

/** Bottom-right keyboard hint cluster (WASD / E / Space / Esc). */
export function ControlsHint() {
  const hints = controlsHintList()
  return (
    <div className="n3d-bottom-right n3d-h-hints" data-hud-region="hints">
      <div className="n3d-controls-hint" role="group" aria-label="Keyboard controls">
        {hints.map(hint => (
          <span key={hint.keys}>
            <b>{hint.keys}</b> {hint.action}
          </span>
        ))}
      </div>
    </div>
  )
}
