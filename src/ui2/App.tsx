import { normalizeKeyEvent } from '../systems/input'
import { loadSettings } from '../systems/settings'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { GameController3D, type StartMode } from '../game3d/GameController3D'
import { Engine3D } from '../render3d/Engine3D'
import { World3D } from '../render3d/World3D'
import '../render3d/models'
import { load, type State } from '../systems/state'
import { APP_VERSION } from '../version'
import { HudRoot } from './hud'
import { Minimap, createMapViewModel } from './map'
import { TitleScreen, clampPhotoZoom } from './menus'
import { AppDock } from './app/AppDock'
import { OverlayHost, type PhotoControls } from './app/OverlayHost'
import type { DockOverlayId, OverlayId } from './app/overlays'
import './shell.css'
import './app/app.css'

/**
 * Neonstead 2.5D client root.
 *
 * The React tree owns HUD/UI; the imperative Three.js world mounts into the
 * div ref. All game state flows through GameController3D's external store.
 * This component is the composition root only: every lane screen lives in its
 * own folder, and the single `overlay` state decides which one is mounted.
 */
export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<Engine3D | null>(null)
  const [controller] = useState(() => new GameController3D())
  const hud = useSyncExternalStore(controller.subscribe, controller.getSnapshot)

  const [loading, setLoading] = useState(false)
  const [entered, setEntered] = useState(false)
  const [overlay, setOverlay] = useState<OverlayId | null>(null)
  const [photoZoom, setPhotoZoom] = useState(1)
  const [photoPan, setPhotoPan] = useState({ x: 0, y: 0 })
  const prevOverlayRef = useRef<OverlayId | null>(null)

  // The HUD snapshot identity ticks ~8 Hz while playing; the live State object
  // is mutated in place by the controller, so rebuild the map VM per snapshot.
  // `controller` is a stable useState singleton, so [hud] is the intended trigger.
  const mapVm = useMemo(() => createMapViewModel(controller.state), [hud])

  // Proven mount effect: create the engine/world once per entered session,
  // bind the controller, drive sim frames from the engine loop, and dispose.
  useEffect(() => {
    if (!entered || !mountRef.current) return
    const setting = loadSettings().quality
    const quality =
      setting === 'sharp' ? 'high' : setting === 'fast' || navigator.hardwareConcurrency <= 4 ? 'low' : 'balanced'
    const engine = new Engine3D(mountRef.current, {
      maxPixelRatio: quality === 'low' ? 1 : quality === 'balanced' ? 1.5 : 2,
    })
    engineRef.current = engine
    const world = new World3D(engine, engine.renderer.shadowMap.enabled ? quality : 'low')
    controller.bindWorld(world)
    let first = true
    let frame = 0
    engine.onFrame((dt) => {
      controller.frame(dt)
      if (first) {
        first = false
        frame = requestAnimationFrame(() => setLoading(false))
      }
    })
    const canvas = engine.renderer.domElement
    let origin: { x: number; y: number; id: number } | undefined
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      origin = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    canvas.onpointermove = (e) => {
      if (!origin || origin.id !== e.pointerId) return
      const x = e.clientX - origin.x,
        y = origin.y - e.clientY
      if (Math.hypot(x, y) < 10) controller.steer(0, 0)
      else controller.steer(x, y)
    }
    canvas.onlostpointercapture = (e) => {
      if (origin?.id === e.pointerId) {
        controller.steer(0, 0)
        origin = undefined
      }
    }
    engine.start()
    return () => {
      cancelAnimationFrame(frame)
      world.dispose()
      engine.dispose()
      engineRef.current = null
    }
  }, [entered, controller])

  useEffect(() => () => controller.dispose(), [controller])

  // A non-null overlay owns input: the controller clears held keys and freezes
  // the simulation while a modal/photo mode is open.
  useEffect(() => {
    controller.setUiOpen(overlay !== null)
  }, [overlay, controller])

  // Leaving photo mode restores the default orthographic framing, no matter
  // which route closed it (Exit, Esc/F8, HUD toggle or another overlay).
  useEffect(() => {
    if (prevOverlayRef.current === 'photo' && overlay !== 'photo') {
      setPhotoZoom(1)
      setPhotoPan({ x: 0, y: 0 })
      const camera = engineRef.current?.camera
      if (camera && Math.abs(camera.zoom - 1) > 1e-6) {
        camera.zoom = 1
        camera.updateProjectionMatrix()
      }
    }
    prevOverlayRef.current = overlay
  }, [overlay])

  const enter = useCallback(
    (mode: StartMode) => {
      if (
        mode === 'new' &&
        load() &&
        !window.confirm('Start a new expedition? This replaces your autosave. Manual slots are kept.')
      )
        return
      setLoading(true)
      controller.start(mode)
      setEntered(true)
    },
    [controller],
  )

  const closeOverlay = useCallback(() => setOverlay(null), [])
  const openDock = useCallback((id: DockOverlayId) => setOverlay(id), [])
  const togglePhoto = useCallback(() => {
    setOverlay((current) => (current === 'photo' ? null : 'photo'))
  }, [])

  const handleExitToTitle = useCallback(() => {
    controller.exitToTitle()
    setEntered(false)
    setOverlay(null)
  }, [controller])

  // Works for both title-context loads (enters the game) and in-game slot loads.
  const handleLoaded = useCallback(
    (next: State) => {
      if (!entered) setLoading(true)
      controller.loadState(next)
      setEntered(true)
      setOverlay(null)
    },
    [controller, entered],
  )

  const applyCameraZoom = useCallback((zoom: number) => {
    const camera = engineRef.current?.camera
    if (camera) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
  }, [])

  const handlePhotoZoom = useCallback(
    (next: number) => {
      const zoom = clampPhotoZoom(next)
      setPhotoZoom(zoom)
      applyCameraZoom(zoom)
    },
    [applyCameraZoom],
  )

  useEffect(() => {
    engineRef.current?.setPan(photoPan.x, photoPan.y)
  }, [photoPan])

  useEffect(() => {
    if (!entered || overlay) return
    const shortcuts: Record<string, OverlayId> = {
      F8: 'photo',
      KeyJ: 'journal',
      KeyM: 'atlas',
      KeyI: 'pack',
      KeyC: 'crew',
      KeyB: 'colony',
    }
    const menuKey = loadSettings().bindings.menu
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const panel = normalizeKeyEvent(event) === menuKey ? 'pause' : shortcuts[event.code]
      if (panel) {
        event.preventDefault()
        setOverlay(panel)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [entered, overlay])

  const handlePhotoPan = useCallback((dx: number, dy: number) => {
    setPhotoPan((pan) => ({ x: pan.x + dx, y: pan.y + dy }))
  }, [])

  const handlePhotoReset = useCallback(() => {
    setPhotoZoom(1)
    setPhotoPan({ x: 0, y: 0 })
    applyCameraZoom(1)
  }, [applyCameraZoom])

  const photoControls: PhotoControls = {
    zoom: photoZoom,
    pan: photoPan,
    onZoom: handlePhotoZoom,
    onPan: handlePhotoPan,
    onExit: closeOverlay,
    onReset: handlePhotoReset,
  }

  return (
    <div className="n3d-app">
      {entered && <div className="n3d-world" ref={mountRef} />}

      {entered && loading && (
        <div className="n3d-loading" role="status">
          Receiving signal from Ember Flats…
        </div>
      )}
      {entered && !loading && overlay !== 'photo' && (
        <>
          <HudRoot
            hud={hud}
            onInteract={() => controller.interact()}
            onDismissMessage={() => controller.dismissMessage()}
            onMenu={() => setOverlay('pause')}
            onTogglePhoto={togglePhoto}
          />

          {/* Right edge: minimap under the resource bar, dock centered in the
              remaining band. The wrapper owns placement; the card keeps its CSS. */}
          <div className="n3d-app-rail">
            <div className="n3d-app-map">
              <Minimap vm={mapVm} onOpen={() => setOverlay('atlas')} />
            </div>
            <div className="n3d-app-rail__body">
              <AppDock active={overlay} onOpen={openDock} />
            </div>
          </div>
        </>
      )}

      {!entered && (
        <>
          <a className="classic-link" href="./classic.html">
            Classic edition
          </a>
          <TitleScreen
            hasSave={load() !== null}
            onContinue={() => enter('continue')}
            onNew={() => enter('new')}
            onPreview={() => enter('preview')}
            onLoad={() => setOverlay('saves')}
            version={APP_VERSION}
          />
        </>
      )}

      <OverlayHost
        overlay={overlay}
        entered={entered}
        controller={controller}
        hud={hud}
        mapVm={mapVm}
        photo={photoControls}
        onClose={closeOverlay}
        onNavigate={setOverlay}
        onTogglePhoto={togglePhoto}
        onExitToTitle={handleExitToTitle}
        onLoaded={handleLoaded}
      />
    </div>
  )
}
