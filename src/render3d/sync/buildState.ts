/**
 * Pure build/shutter/plot overlay selector (W18).
 *
 * `State.construction[id]` stores the DAWN DAY on which a project completes
 * (`systems/state.ts`: `s.construction[id] = s.day + 1`). Progress therefore
 * advances from 0 to 1 over that build day and resets to 1 at the next dawn,
 * when `tick` deletes the entry. Thresholds match L09 `constructionStage`:
 * <0.33 foundation, <0.66 frame, <1 roof, >=1 complete.
 */
import { facilityOrder, PLOT, STRUCTURES, type Structure, type Tier } from '../../data/colony'
import { sheltersSecured, structureTier, world, type Plot, type State } from '../../systems/state'

export type OverlayStage = 'none' | 'foundation' | 'frame' | 'roof' | 'complete'
export type CropId = 'plot' | 'nursery'

export interface StructureOverlay {
  id: Structure
  /** Simulation px tile centre (world(STRUCTURES[id])). */
  x: number
  y: number
  built: boolean
  tier: 0 | Tier
  /** Raw completion day from State.construction while scaffolded. */
  constructionDay?: number
  underConstruction: boolean
  /** 0..1 progress toward the dawn completion. */
  progress: number
  stage: OverlayStage
  /** Show the L09 construction scaffold overlay. */
  scaffoldVisible: boolean
  /** Show the L09 storm-shutter overlay. */
  shuttersVisible: boolean
}

export interface CropOverlay {
  id: CropId
  plot: Plot
  /** 0..4 index into PLOT_STAGES. */
  stage: 0 | 1 | 2 | 3 | 4
  /** 0..1 growth progress (stage / 4). */
  progress: number
  visible: boolean
  /** Simulation px anchor; defined for the exterior `plot`. */
  x?: number
  y?: number
}

export interface OverlayState {
  structures: Record<Structure, StructureOverlay>
  /** True when shelters are secured today (State.securedDay === State.day). */
  secured: boolean
  shuttersVisible: boolean
  crops: Record<CropId, CropOverlay>
}

/** Canonical five-stage crop order from `systems/state.ts` (`Plot`). */
export const PLOT_STAGES: readonly Plot[] = ['bare', 'tilled', 'planted', 'watered', 'ripe']

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

function stageForProgress(progress: number): OverlayStage {
  if (progress >= 1) return 'complete'
  if (progress < 0.33) return 'foundation'
  if (progress < 0.66) return 'frame'
  return 'roof'
}

function cropOverlay(id: CropId, plot: Plot, anchor?: { x: number; y: number }): CropOverlay {
  const index = Math.max(0, PLOT_STAGES.indexOf(plot))
  return {
    id,
    plot,
    stage: index as CropOverlay['stage'],
    progress: index / (PLOT_STAGES.length - 1),
    visible: true,
    ...(anchor ? { x: anchor.x, y: anchor.y } : {}),
  }
}

/** Pure overlay selection for all 8 facilities, storm shutters and both crop beds. */
export function selectOverlayState(s: State): OverlayState {
  const secured = sheltersSecured(s)
  const structures = {} as Record<Structure, StructureOverlay>

  for (const id of facilityOrder) {
    const p = world(STRUCTURES[id])
    const built = s.structures.includes(id)
    const completionDay = s.construction[id]
    const pending = completionDay !== undefined && completionDay > s.day
    const startDay = pending ? completionDay! - 1 : s.day
    const span = pending ? Math.max(1, completionDay! - startDay) : 1
    const elapsed = pending ? (s.day - startDay) + s.time / 1440 : 0
    const progress = pending ? clamp01(elapsed / span) : built ? 1 : 0
    const stage: OverlayStage = pending ? stageForProgress(progress) : built ? 'complete' : 'none'

    structures[id] = {
      id,
      x: p.x,
      y: p.y,
      built,
      tier: structureTier(s, id),
      ...(completionDay !== undefined ? { constructionDay: completionDay } : {}),
      underConstruction: pending,
      progress,
      stage,
      scaffoldVisible: pending && stage !== 'complete',
      shuttersVisible: secured && built,
    }
  }

  const plotAnchor = world(PLOT)
  return {
    structures,
    secured,
    shuttersVisible: secured,
    crops: {
      plot: cropOverlay('plot', s.plot, plotAnchor),
      nursery: cropOverlay('nursery', s.nursery),
    },
  }
}

export { facilityOrder }
