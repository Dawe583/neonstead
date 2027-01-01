/**
 * L14 Actor rig + animation — public barrel.
 *
 * Integration:
 *   - `createActorForView(view, ctx)` maps a snapshot ActorView to a fully
 *     articulated ActorRig (warden / crew / settler identity + role color).
 *   - `createHumanoid(desc, ctx)` is the generic `actor:humanoid` factory.
 *   - The module self-registers `actor:humanoid` in the ModelRegistry on import.
 *
 * World3D (or the orchestrator-owned actor layer) should import this module
 * for its side effect and swap the temporary capsule actors for these rigs;
 * see actors.test.ts for the exact per-frame setMotion contract.
 */
import { hash01 } from '../coords'
import type { ActorView, ModelContext } from '../contracts'
import { registerModel } from '../core/ModelRegistry'
import { createHumanoid } from './humanoid'
import { resolveActorIdentity } from './identity'
import type { ActorRig, ActorRigDesc } from './types'

export { createHumanoid } from './humanoid'
export { countTriangles } from './geometry'
export * from './animMath'
export * from './identity'
export type {
  ActorMotionState,
  ActorRig,
  ActorRigDesc,
  HumanoidNodes,
  RigMaterials,
} from './types'

/** Deterministic positive integer seed from an actor id (no Math.random). */
export function seedFromActorId(id: string): number {
  const codes = Array.from(id).map(c => c.charCodeAt(0))
  return Math.floor(hash01(...codes) * 1_000_000)
}

/**
 * Build the correct humanoid rig for a snapshot actor:
 * player -> Warden teal tactical suit; crew -> CREW role color + role gear;
 * settlers -> CARAVAN role color + layered caravan outfit.
 */
export function createActorForView(view: ActorView, ctx: ModelContext): ActorRig {
  const { identity, color } = resolveActorIdentity(view)
  return createHumanoid(
    {
      actorId: view.id,
      kind: view.kind,
      roleId: view.roleId,
      identity,
      color,
      // The player keeps the ground marker ring (as the old capsule did);
      // other actors start unselected and can call setSelected(true).
      selected: view.isPlayer,
      seed: seedFromActorId(view.id),
    },
    ctx,
  )
}

// Self-register the generic humanoid factory. The orchestrator adds this
// barrel to src/render3d/models/index.ts (or its own actor-layer import).
registerModel<ActorRigDesc>('actor:humanoid', createHumanoid)
