import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { GameController3D, type StartMode } from '../game3d/GameController3D'
import { Engine3D } from '../render3d/Engine3D'
import { World3D } from '../render3d/World3D'
import '../render3d/models'
import titleArt from '../ui/art/ember-flats.png'
import './shell.css'

/**
 * Neonstead 2.5D client root.
 * The React tree owns HUD/UI; the imperative Three.js world mounts into the
 * div ref. All game state flows through GameController3D's external store.
 */
export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [controller] = useState(() => new GameController3D())
  const hud = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    if (!entered || !mountRef.current) return
    const engine = new Engine3D(mountRef.current)
    const world = new World3D(engine)
    controller.bindWorld(world)
    engine.onFrame(dt => controller.frame(dt))
    engine.start()
    return () => {
      world.dispose()
      engine.dispose()
    }
  }, [entered, controller])

  useEffect(() => () => controller.dispose(), [controller])

  const enter = (mode: StartMode) => {
    controller.start(mode)
    setEntered(true)
  }
  const exitToTitle = () => {
    controller.exitToTitle()
    setEntered(false)
  }

  if (!entered) {
    return (
      <div className="n3d-app">
        <section className="n3d-title" aria-label="Neonstead title">
          <img className="n3d-title__bg" src={titleArt} alt="" aria-hidden="true" />
          <div className="n3d-title__inner">
            <div className="n3d-title__kicker">Frontier Colony RPG · 2.5D Remake</div>
            <h1 className="n3d-title__logo">NEONSTEAD</h1>
            <p className="n3d-title__tag">A Light in the Dust — rebuilt in high-detail 3D.</p>
            <div className="n3d-title__meta">
              <span>Day 02 · Chapter 01</span>
              <span>WASD / arrows to walk</span>
              <span>E to interact</span>
            </div>
            <div className="n3d-title__actions">
              <button className="n3d-btn n3d-btn--primary" onClick={() => enter('continue')}>
                Continue expedition <span aria-hidden>→</span>
              </button>
              <button className="n3d-btn" onClick={() => enter('new')}>
                New expedition <span aria-hidden>→</span>
              </button>
              <button className="n3d-btn n3d-btn--ghost" onClick={() => enter('preview')}>
                Open visual preview colony <span aria-hidden>◈</span>
              </button>
            </div>
            <div className="n3d-title__foot">
              <span><b>WASD</b> walk</span>
              <span><b>E</b> interact</span>
              <span><b>Space</b> jump</span>
              <span><b>Esc</b> dismiss / menu</span>
              <span>v0.4 · Three.js + React</span>
            </div>
          </div>
        </section>
      </div>
    )
  }

  const energyPct = Math.max(0, Math.min(100, (hud.energy / hud.energyMax) * 100))

  return (
    <div className="n3d-app">
      <div className="n3d-world" ref={mountRef} />

      <div className="n3d-hud">
        {/* Top bar */}
        <div className="n3d-top">
          <div className="n3d-top__left">
            <div className="n3d-eyebrow" style={{ paddingLeft: 4 }}>Neonstead · 2.5D</div>
            <div className="n3d-glass n3d-location">
              <div className="n3d-location__row">
                <span className="dot" style={{ width: 9, height: 9, borderRadius: 3, background: 'var(--n3d-copper)', boxShadow: '0 0 10px var(--n3d-copper)' }} />
                <span className="n3d-location__name">{hud.zoneName}</span>
              </div>
              <div className="n3d-location__weather">
                <span className="dot" />
                {hud.weatherLabel}
              </div>
            </div>
          </div>

          <div className="n3d-top__center">
            <div className="n3d-glass n3d-objective" role="status" aria-live="polite">
              <span className="n3d-objective__marker" aria-hidden>◎</span>
              <div>
                <div className="n3d-eyebrow n3d-objective__kicker">Objective · Ch. {hud.chapter}</div>
                <div className="n3d-objective__text">{hud.objective}</div>
              </div>
            </div>
          </div>

          <div className="n3d-top__right">
            <div className="n3d-glass n3d-clock">
              <div className="n3d-clock__time">{hud.clock}</div>
              <div className="n3d-clock__day">Day {hud.day}</div>
            </div>
            <div className="n3d-resources" aria-label="Resources">
              <span className="n3d-chip n3d-res" title="Alloy"><span className="n3d-res__ico" style={{ color: 'var(--n3d-copper)' }}>◆</span><b>{hud.alloy}</b>&nbsp;Alloy</span>
              <span className="n3d-chip n3d-res" title="Circuits"><span className="n3d-res__ico" style={{ color: 'var(--n3d-cyan)' }}>◈</span><b>{hud.circuit}</b>&nbsp;Circuit</span>
              <span className="n3d-chip n3d-res" title="Seeds"><span className="n3d-res__ico" style={{ color: 'var(--n3d-good)' }}>▲</span><b>{hud.seed}</b>&nbsp;Seed</span>
              <span className="n3d-chip n3d-res" title="Crops"><span className="n3d-res__ico" style={{ color: 'var(--n3d-mint)' }}>●</span><b>{hud.crop}</b>&nbsp;Crop</span>
              <button className="n3d-glass n3d-iconbtn" onClick={exitToTitle} aria-label="Save and return to title" title="Save & title">☰</button>
            </div>
          </div>
        </div>

        {/* Toast */}
        {hud.toast && <div className="n3d-toast" role="status">{hud.toast}</div>}

        {/* Bottom-left vitals */}
        <div className="n3d-bottom-left">
          <div className="n3d-glass n3d-energy">
            <div className="n3d-energy__row"><span>Energy</span><span>{hud.energy}/{hud.energyMax}</span></div>
            <div className="n3d-meter"><div className="n3d-meter__fill" style={{ width: `${energyPct}%` }} /></div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="n3d-chip n3d-chip--mint">👥 Crew {hud.crewCount}/{hud.crewMax}</span>
            <span className="n3d-chip n3d-chip--gold">🏠 {hud.comfortLabel}</span>
            <span className="n3d-chip">⭐ Lv {hud.level}</span>
          </div>
        </div>

        {/* Bottom stack: prompt + message */}
        <div className="n3d-bottom">
          {hud.message && (
            <div className="n3d-glass n3d-message" role="dialog" aria-label={hud.message.speaker}>
              <div className="n3d-message__speaker">{hud.message.speaker}</div>
              <p className="n3d-message__text">{hud.message.text}</p>
              <div className="n3d-message__hint">Press Esc to dismiss</div>
            </div>
          )}
          {hud.prompt && (
            <button className="n3d-prompt" onClick={() => controller.interact()} aria-label={`Interact: ${hud.prompt.label}`}>
              <span className="n3d-prompt__key">E</span>
              <span className="n3d-prompt__label">{hud.prompt.label}</span>
              <span aria-hidden style={{ opacity: 0.7 }}>→</span>
            </button>
          )}
        </div>

        {/* Bottom-right controls */}
        <div className="n3d-bottom-right">
          <div className="n3d-controls-hint">
            <span><b>WASD</b> move</span>
            <span><b>E</b> interact</span>
            <span><b>Space</b> jump</span>
            <span><b>Esc</b> menu</span>
          </div>
        </div>
      </div>
    </div>
  )
}
