/**
 * Shared contracts for the Neonstead 2.5D remake.
 *
 * These types are the boundary between the framework-agnostic simulation
 * (src/systems, src/data), the Three.js renderer lanes (src/render3d/**) and
 * the React UI (src/ui2/**). Lanes own disjoint files and depend only on
 * these contracts plus the existing simulation modules.
 *
 * Rule: do NOT put Phaser types here. The new client never imports phaser.
 */
import type * as THREE from 'three'
import type { CrewId, Structure } from '../data/colony'
import type { SettlerId } from '../data/caravan'
import type { Plot } from '../systems/state'
import type { MaterialLibrary } from './core/MaterialLibrary'

export type QualityTier = 'high' | 'balanced' | 'low'

/** Visual/material context handed to every procedural factory. */
export interface ModelContext {
  quality: QualityTier
  /** Seconds since the 3D client started (for subtle idle motion). */
  time: number
  /** Deterministic per-instance seed. */
  seed: number
  palette: Palette3D
  /** Shared PBR material/texture library (tracked + disposed with the world). */
  materials: MaterialLibrary
}

/** Warm frontier-sci-fi palette, shared by materials and UI accent mapping. */
export interface Palette3D {
  sand: number
  sandDark: number
  dirt: number
  road: number
  roadLine: number
  copper: number
  rust: number
  metal: number
  metalDark: number
  teal: number
  mint: number
  cyan: number
  neonPink: number
  gold: number
  wood: number
  woodDark: number
  foliage: number
  foliageBiolume: number
  water: number
  waterDeep: number
  night: number
  fog: number
}

/** Named anchor nodes let the world sync attach labels/lights/doors. */
export interface BuiltModel {
  root: THREE.Group
  anchors: Record<string, THREE.Object3D>
  /** Optional per-frame animation (rotors, glow pulse, etc.). */
  update?: (dt: number, time: number) => void
  /** Free GPU resources owned by this instance. */
  dispose?: () => void
}

export type ModelFactory<Desc = Record<string, unknown>> = (
  desc: Desc,
  ctx: ModelContext,
) => BuiltModel

/** Descriptor for a colony facility/building. */
export interface BuildingDesc {
  kind: Structure
  tier: 1 | 2 | 3
  /** 0..1 construction progress; 1 = complete. */
  progress: number
  seed: number
}

/** Descriptor for a free-form prop/nature/decoration model. */
export interface PropDesc {
  kind: string
  variant?: string
  seed: number
  scale?: number
}

/** Descriptor for an expedition site / landmark / vehicle. */
export interface SiteModelDesc {
  kind: string
  siteId?: string
  seed: number
  powered?: boolean
  state?: string
}

export type ActorKind = 'warden' | 'crew' | 'settler'

/** Per-frame actor view data produced by the world snapshot. */
export interface ActorView {
  id: string
  kind: ActorKind
  /** CrewId / SettlerId when applicable. */
  roleId?: CrewId | SettlerId
  /** Simulation pixel position. */
  px: number
  py: number
  facing: 'up' | 'down' | 'left' | 'right'
  moving: boolean
  /** Jump height in simulation pixels (0 = grounded). */
  airZ: number
  visible: boolean
  isPlayer: boolean
  /** 0..1 walk cycle phase hint; the rig may derive its own clock. */
  moveSpeed: number
}

export interface StructureView {
  id: Structure
  x: number
  y: number
  tier: 1 | 2 | 3
  built: boolean
  progress: number
  /** Raw completion day from State.construction; present while scaffolded. */
  constructionDay?: number
  underConstruction: boolean
}

export interface PlotView {
  x: number
  y: number
  plot: Plot
}

/**
 * Immutable-ish snapshot the renderer syncs from. Built by buildWorldSnapshot
 * from the live State; the renderer reads it every frame but must not mutate.
 */
export interface WorldSnapshot {
  player: ActorView
  actors: ActorView[]
  structures: StructureView[]
  plots: PlotView[]
  camp: { x: number; y: number }
  timeMinutes: number
  day: number
  weather: string
  intensity?: number
  /** Storm shutters/tarps are secured today (State.securedDay === day). */
  secured: boolean
  /** Monotonic snapshot revision; bumps on structural changes. */
  revision: number
}

/** A floating world-space label/projected marker. */
export interface WorldMarker {
  id: string
  /** Simulation pixel anchor. */
  px: number
  py: number
  heightU?: number
  kind: 'interact' | 'objective' | 'name' | 'site' | 'damage'
  text?: string
  tone?: 'mint' | 'gold' | 'pink' | 'cyan' | 'neutral'
}

/**
 * A self-contained world layer (terrain, water, props, sites, effects...).
 * Lanes export a factory returning this; World3D mounts `group` and forwards
 * per-frame updates. Layers own only objects they created.
 */
export interface WorldLayer {
  group: THREE.Group
  update?: (dt: number, time: number, snap: WorldSnapshot) => void
  dispose?: () => void
}

/** Shared dependencies handed to layer factories. */
export interface LayerDeps {
  materials: MaterialLibrary
  quality: QualityTier
}

/** Result of a ground pick. */
export interface GroundPick {
  /** Tile-unit world XZ. */
  x: number
  z: number
  /** Simulation pixel coordinates. */
  px: number
  py: number
}

/** Lane ownership map (kept here so agents reference the same boundaries). */
export const LANE_PATHS = {
  terrain: 'src/render3d/terrain/**',
  environment: 'src/render3d/environment/**',
  textures: 'src/render3d/textures/**',
  materials: 'src/render3d/materials/**',
  buildings: 'src/render3d/models/buildings/**',
  props: 'src/render3d/models/props/**',
  nature: 'src/render3d/models/nature/**',
  expeditions: 'src/render3d/models/expeditions/**',
  transport: 'src/render3d/models/transport/**',
  ark: 'src/render3d/models/ark/**',
  actors: 'src/render3d/actors/**',
  effects: 'src/render3d/effects/**',
  hud: 'src/ui2/hud/**',
  panels: 'src/ui2/panels/**',
  uiComponents: 'src/ui2/components/**',
  uiState: 'src/ui2/state/**',
} as const
