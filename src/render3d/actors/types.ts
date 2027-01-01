/**
 * Public types for the L14 humanoid actor rig.
 * Kept separate from humanoid.ts so gear builders and the barrel can share
 * them without import cycles.
 */
import type * as THREE from 'three'
import type { SettlerId } from '../../data/caravan'
import type { CrewId } from '../../data/colony'
import type { ActorKind, BuiltModel } from '../contracts'
import type { Facing } from './animMath'
import type { HumanoidIdentity } from './identity'

/** Descriptor accepted by the `actor:humanoid` model factory. */
export interface ActorRigDesc {
  /** Stable actor id (snapshot ActorView.id); used for the root name/seed. */
  actorId?: string
  kind?: ActorKind
  roleId?: CrewId | SettlerId
  /** Explicit identity override; otherwise derived from kind/roleId. */
  identity?: HumanoidIdentity
  /**
   * Primary role color as a hex number (e.g. `0xed996e` for Kael).
   * This exact value drives the main jacket material.
   */
  color: number
  /** Show the selection ring immediately (player defaults to true). */
  selected?: boolean
  /** Deterministic phase/seed; createActorForView derives one from the id. */
  seed?: number
  /** Uniform scale multiplier (default 1; rig is ~1.75 units tall). */
  scale?: number
}

/** Per-frame motion input, structurally identical to the lane brief. */
export interface ActorMotionState {
  moving: boolean
  facing: Facing
  /** Jump height in simulation pixels (0 = grounded). */
  airZ: number
  /** Frame delta seconds (already clamped by the engine). */
  dt: number
  /** Absolute elapsed seconds (idle breathing / ring pulse). */
  time: number
  /** Optional 0..1 locomotion speed hint from the snapshot. */
  moveSpeed?: number
}

/** The seven required named bone/pivot groups. */
export interface HumanoidNodes {
  hips: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
}

/** All PBR materials owned by one rig (created through ctx.materials). */
export interface RigMaterials {
  /** Exact desc.color role material (main jacket). */
  primary: THREE.MeshStandardMaterial
  primaryDeep: THREE.MeshStandardMaterial
  primarySoft: THREE.MeshStandardMaterial
  /** Identity coat ramp (secondary long layers). */
  coatIdentity: THREE.MeshStandardMaterial
  coatIdentityDark: THREE.MeshStandardMaterial
  fabric: THREE.MeshStandardMaterial
  fabricDeep: THREE.MeshStandardMaterial
  pants: THREE.MeshStandardMaterial
  pantsDeep: THREE.MeshStandardMaterial
  boots: THREE.MeshStandardMaterial
  bootsDeep: THREE.MeshStandardMaterial
  bootsLight: THREE.MeshStandardMaterial
  leather: THREE.MeshStandardMaterial
  skin: THREE.MeshStandardMaterial
  skinDeep: THREE.MeshStandardMaterial
  hair: THREE.MeshStandardMaterial
  hairDeep: THREE.MeshStandardMaterial
  hairLight: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  metalDeep: THREE.MeshStandardMaterial
  ceramic: THREE.MeshStandardMaterial
  cream: THREE.MeshStandardMaterial
  eye: THREE.MeshStandardMaterial
  /** Non-emissive identity accent (threads, ties, caps). */
  accent: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
  visor: THREE.MeshStandardMaterial
  ring: THREE.MeshStandardMaterial
  blob: THREE.MeshStandardMaterial
}

/**
 * A fully articulated humanoid actor. `root` is the world-placed group;
 * `setMotion` drives the walk/idle/jump/facing animation. `nameAnchor` sits
 * at ~2.1 units for name labels; `ring` is the ground selection ring.
 */
export interface ActorRig extends BuiltModel {
  readonly actorId: string
  readonly identity: HumanoidIdentity
  readonly nodes: HumanoidNodes
  readonly nameAnchor: THREE.Object3D
  readonly ring: THREE.Mesh
  setMotion(motion: ActorMotionState): void
  /** Toggle the ground selection ring visibility. */
  setSelected(selected: boolean): void
}
