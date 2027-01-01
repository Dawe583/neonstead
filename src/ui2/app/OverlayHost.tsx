/**
 * OverlayHost — mounts exactly one lane modal/overlay for the active OverlayId.
 *
 * It is a thin wiring layer: all game actions are forwarded to the single
 * GameController3D instance owned by App. Lane components own their own
 * rendering, CSS and internal state; this file only maps props/callbacks.
 */
import type { GameController3D } from '../../game3d/GameController3D'
import { loadSettings } from '../../systems/settings'
import type { State } from '../../systems/state'
import { APP_VERSION } from '../../version'
import type { HudViewModel } from '../hudViewModel'
import { JournalModal, CasebookPanel } from '../journal'
import { PauseMenu, PhotoModeOverlay } from '../menus'
import { SectorAtlasModal } from '../map'
import type { MapViewModel } from '../map'
import { ColonyPlansPanel, CrewPanel, FieldPackPanel } from '../panels/colony'
import { SettingsPanel, SaveSlotsPanel } from '../panels/system'
import type { OverlayId } from './overlays'

/** Controlled photo-mode framing state owned by App. */
export interface PhotoControls {
  zoom: number
  pan: { x: number; y: number }
  onZoom: (zoom: number) => void
  onPan: (dx: number, dy: number) => void
  onExit: () => void
  onReset: () => void
}

export interface OverlayHostProps {
  overlay: OverlayId | null
  /** False on the title screen — the save archive then receives null state. */
  entered: boolean
  controller: GameController3D
  hud: HudViewModel
  mapVm: MapViewModel
  photo: PhotoControls
  onClose: () => void
  /** Navigate from one overlay to another (pause -> settings/saves/photo). */
  onNavigate: (overlay: OverlayId) => void
  onTogglePhoto: () => void
  onExitToTitle: () => void
  onLoaded: (state: State) => void
}

export function OverlayHost({
  overlay,
  entered,
  controller,
  hud,
  mapVm,
  photo,
  onClose,
  onNavigate,
  onTogglePhoto,
  onExitToTitle,
  onLoaded,
}: OverlayHostProps) {
  if (!overlay) return null

  // Computed before the switch so the union comparison is not narrowed to a
  // single literal inside the pause case. With one-overlay-at-a-time the pause
  // menu and photo overlay are mutually exclusive, so this is false in practice.
  const photoActive = overlay === 'photo'

  switch (overlay) {
    case 'pause':
      return (
        <PauseMenu
          day={hud.day}
          chapter={hud.chapter}
          bindings={loadSettings().bindings}
          version={APP_VERSION}
          photoActive={photoActive}
          onResume={onClose}
          onSettings={() => onNavigate('settings')}
          onSave={() => onNavigate('saves')}
          onExitToTitle={onExitToTitle}
          onTogglePhoto={onTogglePhoto}
        />
      )

    case 'settings':
      return <SettingsPanel onClose={onClose} />

    case 'saves':
      return (
        <SaveSlotsPanel
          state={entered ? controller.state : null}
          appVersion={APP_VERSION}
          onClose={onClose}
          onLoadState={onLoaded}
        />
      )

    case 'journal':
      return <JournalModal state={controller.state} onClose={onClose} />

    case 'casebook':
      return <CasebookPanel state={controller.state} onClose={onClose} />

    case 'colony':
      return (
        <ColonyPlansPanel
          state={controller.state}
          onClose={onClose}
          onBuild={id => controller.build(id)}
          onUpgrade={id => controller.upgrade(id)}
        />
      )

    case 'crew':
      return (
        <CrewPanel
          state={controller.state}
          onClose={onClose}
          onTrain={(crewId, skillId) => controller.train(crewId, skillId)}
        />
      )

    case 'pack':
      return (
        <FieldPackPanel
          state={controller.state}
          onClose={onClose}
          onEat={() => controller.eat()}
          onShareMeal={() => controller.shareMeal()}
        />
      )

    case 'atlas':
      return <SectorAtlasModal open onClose={onClose} vm={mapVm} onTravel={zone => {
        controller.travel(zone)
        onClose()
      }} />

    case 'photo':
      return (
        <div
          className="n3d-app-photo-host"
          data-pan-x={photo.pan.x}
          data-pan-y={photo.pan.y}
        >
          <PhotoModeOverlay
            zoom={photo.zoom}
            onZoom={photo.onZoom}
            onPan={photo.onPan}
            onExit={photo.onExit}
            onReset={photo.onReset}
          />
        </div>
      )

    default:
      return null
  }
}
