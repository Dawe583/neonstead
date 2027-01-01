/**
 * Terrain colour language for the six Neonstead zones.
 *
 * The old Phaser ground (src/scenes/ground.ts) used stylised dark ramps; the
 * 3D remake pushes toward crisp stylised-realistic PBR, so these ramps are
 * warmer and more material-specific (copper dust, old concrete, damp salt).
 * They stay in the same family as core/palette.ts and the ZONES map colours
 * in data/world.ts.
 */
import type { Zone } from '../../data/world'

export interface TerrainZoneStyle {
  /** Representative mid tone (hex). */
  base: number
  /** Dark → light ramp sampled by deterministic tile noise. */
  ramp: readonly number[]
  /** Broad wash / decal accent. */
  accent: number
  /** Light detail tone (pebbles, specks, highlights). */
  detailLight: number
  /** Dark detail tone (cracks, contact marks). */
  detailDark: number
  /** Decal density multiplier (~1 = baseline). */
  decal: number
}

export const ZONE_STYLES: Record<Zone, TerrainZoneStyle> = {
  // Ember Flats — warm sand and copper dust around the colony.
  flats: {
    base: 0xc98a5b,
    ramp: [0x8a5638, 0xa36843, 0xbd7c4e, 0xd39763, 0xe6b57e],
    accent: 0xc9814c,
    detailLight: 0xf0cf9f,
    detailDark: 0x5f3d2a,
    decal: 1,
  },
  // Glassline Ruins — packed dirt broken by old lavender-grey concrete.
  ruins: {
    base: 0x6f6258,
    ramp: [0x473d36, 0x5b4c41, 0x71604f, 0x85766a, 0x9c938a],
    accent: 0x9a8fb0,
    detailLight: 0xb6ada2,
    detailDark: 0x322a27,
    decal: 1.1,
  },
  // Copper Expanse — wind-rippled dune sand.
  dunes: {
    base: 0xd09458,
    ramp: [0x96602f, 0xb0743c, 0xcb8c4c, 0xe0aa68, 0xf2cd92],
    accent: 0xe5b47e,
    detailLight: 0xf7dca8,
    detailDark: 0x7c4d28,
    decal: 0.8,
  },
  // Verdant Vault — mossy, bioluminescent soil.
  canopy: {
    base: 0x3c5a44,
    ramp: [0x1e322a, 0x284133, 0x35543f, 0x466b4c, 0x5e8759],
    accent: 0x4f8a5b,
    detailLight: 0x7ff0c8,
    detailDark: 0x13231d,
    decal: 1.25,
  },
  // Ion Coast — dark wet sand and tide-washed grit.
  coast: {
    base: 0x7d8b8e,
    ramp: [0x455763, 0x596c76, 0x70828a, 0x8d9c9c, 0xb2b9b1],
    accent: 0x8fc7c9,
    detailLight: 0xd8e6df,
    detailDark: 0x31404a,
    decal: 0.9,
  },
  // Saltstrand Flats — pale salt crust over packed pale sand.
  strand: {
    base: 0xd8cdb2,
    ramp: [0xa89d82, 0xbeb396, 0xd2c7a9, 0xe5dbc1, 0xf6efdd],
    accent: 0xf2ead8,
    detailLight: 0xfdf8ec,
    detailDark: 0x877a5e,
    decal: 0.85,
  },
}

/** Dark seabed tones visible through the future L02 water layer. */
export const SEABED_RAMP: readonly number[] = [0x243f4c, 0x31535f, 0x446c78]

/** Wet-sand tint applied to land tiles adjacent to water. */
export const WET_SAND = 0x4c5e68

// --- Road materials (baked into the chunk textures) ------------------------

/** Asphalt base, aligned with core/palette.ts `road` (0x47404c). */
export const ASPHALT = 0x47404c

/** Per-tile asphalt tone variation (low contrast patchwork). */
export const ASPHALT_TONES: readonly number[] = [0x3e3846, 0x47404c, 0x4e4655, 0x564d5c]

/** Dark shoulder / gutter contact tone. */
export const ROAD_SHOULDER = 0x2c2734

/** Concrete curb body. */
export const ROAD_CURB = 0x9b8f97

/** Sun-lit curb lip. */
export const ROAD_CURB_LIGHT = 0xb9adb3

/** Faded centre dash (roadLine gold pre-mixed toward asphalt at paint time). */
export const ROAD_DASH = 0xe7b14c
