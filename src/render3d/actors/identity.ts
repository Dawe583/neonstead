/**
 * Actor identity resolution for the L14 humanoid rig.
 *
 * The rich per-character color ramps are DISTILLED from the read-only visual
 * identity sources `src/entities/pixelArt.ts` (CHARACTER_PALETTES) and
 * `src/entities/sprites.ts` (outfit/hair/gear descriptions). Those modules
 * import Phaser and must NOT be imported by the 3D client, so the hex values
 * are copied here as plain data. The authoritative role colors still come
 * from `src/data/colony.ts` CREW and `src/data/caravan.ts` CARAVAN_SETTLERS.
 */
import { CARAVAN_SETTLERS, type SettlerId } from '../../data/caravan'
import { CREW, type CrewId } from '../../data/colony'
import type { ActorKind, ActorView } from '../contracts'

export type HumanoidIdentity = 'warden' | CrewId | SettlerId

export type OutfitLayer = 'warden' | 'crew' | 'caravan'
export type BuildStyle = 'broad' | 'average' | 'slim'
export type HairStyle = 'swept' | 'beard' | 'plate' | 'braid' | 'tousled' | 'bun' | 'soft'
export type HeadwearStyle =
  | 'visor'
  | 'medicVisor'
  | 'goggles'
  | 'headset'
  | 'scarfWrap'
  | 'workCap'
  | 'none'
export type GearStyle =
  | 'wardenPack'
  | 'engineerPack'
  | 'medPack'
  | 'surveyPack'
  | 'rigPack'
  | 'quartermasterPack'
  | 'wheelPack'
  | 'blanketPack'

/** Subset of the pixelArt ColorRamp needed by 3D materials (hex numbers). */
export interface IdentityPalette {
  skin: number
  skinShadow: number
  skinDark: number
  hair: number
  hairDark: number
  hairLight: number
  coat: number
  coatDark: number
  coatLight: number
  under: number
  underDark: number
  underLight: number
  pants: number
  pantsDark: number
  boots: number
  bootsDark: number
  bootsLight: number
  accent: number
  accentDark: number
  accentLight: number
  eye: number
}

export interface IdentityLook {
  id: HumanoidIdentity
  layer: OutfitLayer
  build: BuildStyle
  hair: HairStyle
  headwear: HeadwearStyle
  gear: GearStyle
  palette: IdentityPalette
}

function hex(hexString: string): number {
  return parseInt(hexString.replace('#', ''), 16)
}

/**
 * Warden suit color currently used by the temporary capsule actor in
 * World3D (`0x35d0b4` player override). Kept here so the rig matches the
 * on-screen player until the orchestrator swaps the capsule.
 */
export const WARDEN_COLOR = 0x35d0b4

const LOOKS: Record<HumanoidIdentity, IdentityLook> = {
  warden: {
    id: 'warden',
    layer: 'warden',
    build: 'average',
    hair: 'swept',
    headwear: 'visor',
    gear: 'wardenPack',
    palette: {
      skin: 0xe8aa82, skinShadow: 0xc48160, skinDark: 0x8d5342,
      hair: 0x413456, hairDark: 0x1e1629, hairLight: 0x5f4d78,
      coat: 0x48847d, coatDark: 0x1b383c, coatLight: 0x6ba89e,
      under: 0x4b4359, underDark: 0x231e2c, underLight: 0x69607a,
      pants: 0x403b52, pantsDark: 0x1c1926,
      boots: 0x5e4242, bootsDark: 0x241a20, bootsLight: 0x825f58,
      accent: 0x79dec3, accentDark: 0x296b64, accentLight: 0xb5f7e2,
      eye: 0x263845,
    },
  },
  kael: {
    id: 'kael',
    layer: 'crew',
    build: 'broad',
    hair: 'beard',
    headwear: 'none',
    gear: 'engineerPack',
    palette: {
      skin: 0xbf795d, skinShadow: 0x965745, skinDark: 0x6b3b30,
      hair: 0x4c343d, hairDark: 0x21161d, hairLight: 0x6c4f57,
      coat: 0xa85749, coatDark: 0x4a2124, coatLight: 0xcc7962,
      under: 0x484354, underDark: 0x211e29, underLight: 0x655f73,
      pants: 0x464459, pantsDark: 0x1e1c28,
      boots: 0x614138, bootsDark: 0x241819, bootsLight: 0x856050,
      accent: 0xf2b568, accentDark: 0x8c5527, accentLight: 0xffd899,
      eye: 0x332428,
    },
  },
  nova: {
    id: 'nova',
    layer: 'crew',
    build: 'slim',
    hair: 'plate',
    headwear: 'medicVisor',
    gear: 'medPack',
    palette: {
      skin: 0x84c4bc, skinShadow: 0x548b8d, skinDark: 0x355c61,
      hair: 0xb5c7c4, hairDark: 0x54666e, hairLight: 0xd7e6e0,
      coat: 0x447685, coatDark: 0x1d3642, coatLight: 0x689eab,
      under: 0x425369, underDark: 0x1c2430, underLight: 0x5d738c,
      pants: 0x3f556b, pantsDark: 0x1c2633,
      boots: 0x4f6578, bootsDark: 0x1e2833, bootsLight: 0x758fa3,
      accent: 0x86f2d4, accentDark: 0x26786b, accentLight: 0xc4ffed,
      eye: 0xa2ffde,
    },
  },
  lyra: {
    id: 'lyra',
    layer: 'crew',
    build: 'slim',
    hair: 'braid',
    headwear: 'headset',
    gear: 'surveyPack',
    palette: {
      skin: 0xdaa890, skinShadow: 0xb37d6d, skinDark: 0x805249,
      hair: 0x614180, hairDark: 0x2a1a3d, hairLight: 0x8560a6,
      coat: 0x785091, coatDark: 0x362147, coatLight: 0x9d74b5,
      under: 0x53456e, underDark: 0x241d33, underLight: 0x72628f,
      pants: 0x4b4066, pantsDark: 0x221c30,
      boots: 0x5e476b, bootsDark: 0x261c2e, bootsLight: 0x80658f,
      accent: 0xf0a3eb, accentDark: 0x8a408c, accentLight: 0xffd1fa,
      eye: 0x38254a,
    },
  },
  jax: {
    id: 'jax',
    layer: 'crew',
    build: 'average',
    hair: 'tousled',
    headwear: 'goggles',
    gear: 'rigPack',
    palette: {
      skin: 0xad6d5c, skinShadow: 0x854e45, skinDark: 0x5e342f,
      hair: 0x5b3952, hairDark: 0x241724, hairLight: 0x7d5470,
      coat: 0x826843, coatDark: 0x3b2e1e, coatLight: 0xab8d5e,
      under: 0xa89079, underDark: 0x4a3d33, underLight: 0xd6bfa6,
      pants: 0x4b4e61, pantsDark: 0x21222b,
      boots: 0x63483b, bootsDark: 0x261b18, bootsLight: 0x876856,
      accent: 0xf7d472, accentDark: 0x8c6b23, accentLight: 0xffeaab,
      eye: 0x2d2029,
    },
  },
  mira: {
    id: 'mira',
    layer: 'caravan',
    build: 'average',
    hair: 'bun',
    headwear: 'scarfWrap',
    gear: 'quartermasterPack',
    palette: {
      skin: 0xc88a6d, skinShadow: 0x9d6452, skinDark: 0x704238,
      hair: 0x693d3a, hairDark: 0x2a181b, hairLight: 0x8e5a51,
      coat: 0x986047, coatDark: 0x4a2b23, coatLight: 0xbd8262,
      under: 0x594f62, underDark: 0x2a2430, underLight: 0x766b80,
      pants: 0x4f4d61, pantsDark: 0x252430,
      boots: 0x67463d, bootsDark: 0x2a1b1b, bootsLight: 0x8a6354,
      accent: 0xf2aa62, accentDark: 0x8f4f26, accentLight: 0xffce92,
      eye: 0x302128,
    },
  },
  tobin: {
    id: 'tobin',
    layer: 'caravan',
    build: 'broad',
    hair: 'tousled',
    headwear: 'workCap',
    gear: 'wheelPack',
    palette: {
      skin: 0xad7560, skinShadow: 0x875848, skinDark: 0x5f3b32,
      hair: 0x514450, hairDark: 0x1f1a20, hairLight: 0x6f6070,
      coat: 0x7b6847, coatDark: 0x3c3222, coatLight: 0x9e8964,
      under: 0x605548, underDark: 0x292521, underLight: 0x827363,
      pants: 0x4a525c, pantsDark: 0x20242a,
      boots: 0x5f4538, bootsDark: 0x261c18, bootsLight: 0x816252,
      accent: 0xe5b454, accentDark: 0x83611f, accentLight: 0xffd984,
      eye: 0x2a2229,
    },
  },
  ila: {
    id: 'ila',
    layer: 'caravan',
    build: 'slim',
    hair: 'soft',
    headwear: 'none',
    gear: 'blanketPack',
    palette: {
      skin: 0xd99d80, skinShadow: 0xb47762, skinDark: 0x835044,
      hair: 0x5b7944, hairDark: 0x27351f, hairLight: 0x7fa15f,
      coat: 0x688458, coatDark: 0x2f3d2a, coatLight: 0x8daa74,
      under: 0x595166, underDark: 0x292431, underLight: 0x776d84,
      pants: 0x504c63, pantsDark: 0x252230,
      boots: 0x664a43, bootsDark: 0x291e1d, bootsLight: 0x89685a,
      accent: 0x9ad464, accentDark: 0x47742e, accentLight: 0xc9f28f,
      eye: 0x293327,
    },
  },
}

export function getIdentityLook(id: HumanoidIdentity): IdentityLook {
  return LOOKS[id]
}

export function isHumanoidIdentity(value: string): value is HumanoidIdentity {
  return Object.prototype.hasOwnProperty.call(LOOKS, value)
}

export interface ResolvedActorIdentity {
  identity: HumanoidIdentity
  /** Authoritative role color (hex number) for the primary outfit material. */
  color: number
}

/**
 * Resolve a rig identity + role color from the raw kind/role fields.
 * Player/Warden -> Warden teal; crew -> CREW color; settlers -> CARAVAN color.
 * Unknown/missing role ids fall back to the kind's first canonical id so the
 * rig always builds (the snapshot currently only emits known ids).
 */
export function resolveIdentityFor(
  kind: ActorKind | undefined,
  roleId: CrewId | SettlerId | undefined,
  isPlayer = false,
): ResolvedActorIdentity {
  if (isPlayer || kind === 'warden') {
    return { identity: 'warden', color: WARDEN_COLOR }
  }

  if (kind === 'crew') {
    if (roleId && Object.prototype.hasOwnProperty.call(CREW, roleId)) {
      return { identity: roleId as CrewId, color: hex(CREW[roleId as CrewId].color) }
    }
    return { identity: 'kael', color: hex(CREW.kael.color) }
  }

  if (kind === 'settler') {
    if (roleId && Object.prototype.hasOwnProperty.call(CARAVAN_SETTLERS, roleId)) {
      return {
        identity: roleId as SettlerId,
        color: hex(CARAVAN_SETTLERS[roleId as SettlerId].color),
      }
    }
    return { identity: 'mira', color: hex(CARAVAN_SETTLERS.mira.color) }
  }

  // Defensive fallback for future ActorKind values.
  return { identity: 'warden', color: WARDEN_COLOR }
}

/** Map an ActorView to a rig identity + role color. */
export function resolveActorIdentity(view: ActorView): ResolvedActorIdentity {
  return resolveIdentityFor(view.kind, view.roleId, view.isPlayer)
}
