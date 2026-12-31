import type Phaser from 'phaser'
import { airborneShadow, shadowSortKey } from '../scenes/d275/shadow'
import { BAKED_LIGHT_MINUTE, CHARACTER_PALETTES, PixelCanvas } from './pixelArt'
import type { ActorId, CharacterPalette } from './pixelArt'

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const
export type Direction = typeof DIRECTIONS[number]
export type { ActorId }

export const SPRITE_WIDTH = 32
export const SPRITE_HEIGHT = 48
export const ACTOR_SCALE = 0.5625 / 2
export const WALK_FRAMES = 4
export const IDLE_FRAME = 4

type WalkPose = {
  bob: number
  leftLegY: number
  rightLegY: number
  leftArmY: number
  rightArmY: number
  strideX: number
  armSwingX: number
  breathe: boolean
}

function poseFor(frame: number): WalkPose {
  if (frame === 1) {
    return { bob: -1, leftLegY: -2, rightLegY: 1, leftArmY: 1, rightArmY: -1, strideX: 4, armSwingX: 3, breathe: false }
  }
  if (frame === 3) {
    return { bob: -1, leftLegY: 1, rightLegY: -2, leftArmY: -1, rightArmY: 1, strideX: -4, armSwingX: -3, breathe: false }
  }
  if (frame === 4) {
    return { bob: 0, leftLegY: 0, rightLegY: 0, leftArmY: 0, rightArmY: 0, strideX: 0, armSwingX: 0, breathe: true }
  }
  return { bob: 0, leftLegY: 0, rightLegY: 0, leftArmY: 0, rightArmY: 0, strideX: 0, armSwingX: 0, breathe: false }
}

function drawBackGear(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, dir: Direction, bob: number, breathe: boolean) {
  const glow = breathe ? pal.accent.light : pal.accent.mid
  if (dir === 'up') {
    if (id === 'warden') {
      // Compact ranger pack + bedroll + telemetry beacon
      buf.shadedRect(10, 19 + bob, 12, 10, pal.under)
      buf.rect(11, 20 + bob, 10, 1, pal.boots.light)
      buf.rect(11, 21 + bob, 10, 2, pal.boots.mid)
      buf.rect(11, 27 + bob, 10, 2, pal.under.dark)
      buf.rect(14, 23 + bob, 4, 3, pal.coat.dark)
      buf.rect(15, 24 + bob, 2, 1, glow)
      buf.px(15, 23 + bob, pal.accent.spec)
      buf.rect(12, 19 + bob, 1, 9, pal.boots.shadow)
      buf.rect(19, 19 + bob, 1, 9, pal.boots.shadow)
    } else if (id === 'kael') {
      // Twin plasma-torch canisters + coiled cable
      buf.shadedRect(10, 19 + bob, 5, 10, pal.under)
      buf.shadedRect(17, 19 + bob, 5, 10, pal.under)
      buf.rect(11, 18 + bob, 3, 2, pal.accent.mid)
      buf.rect(18, 18 + bob, 3, 2, pal.accent.mid)
      buf.rect(15, 21 + bob, 2, 6, pal.boots.mid)
      buf.rect(11, 24 + bob, 3, 2, glow)
      buf.rect(18, 24 + bob, 3, 2, pal.accent.shadow)
      buf.rect(10, 28 + bob, 12, 2, pal.boots.dark)
    } else if (id === 'nova') {
      // Sleek ceramic medpack + twin glowing cryo-vials
      buf.shadedRect(11, 19 + bob, 10, 10, pal.hair)
      buf.rect(12, 20 + bob, 8, 8, pal.coat.dark)
      buf.rect(13, 21 + bob, 2, 6, glow)
      buf.rect(17, 21 + bob, 2, 6, glow)
      buf.px(13, 21 + bob, pal.accent.spec)
      buf.px(17, 21 + bob, pal.accent.spec)
      buf.rect(15, 22 + bob, 2, 4, pal.hair.light)
    } else if (id === 'lyra') {
      // Surveyor pack + folding antenna mast with rose beacon
      buf.shadedRect(11, 20 + bob, 10, 9, pal.under)
      buf.rect(12, 21 + bob, 8, 2, pal.coat.light)
      buf.rect(14, 24 + bob, 4, 3, pal.coat.dark)
      buf.rect(15, 25 + bob, 2, 1, glow)
      // Antenna mast rising past right shoulder
      buf.rect(20, 7 + bob, 1, 15, '#9ea4b8')
      buf.px(20, 7 + bob, pal.accent.spec)
      buf.rect(19, 8 + bob, 3, 2, glow)
    } else {
      // Jax: flight rigging pack with amber thruster nozzles
      buf.shadedRect(10, 19 + bob, 12, 9, pal.under)
      buf.rect(11, 20 + bob, 10, 2, pal.boots.mid)
      buf.rect(11, 26 + bob, 3, 3, pal.pants.dark)
      buf.rect(18, 26 + bob, 3, 3, pal.pants.dark)
      buf.px(12, 28 + bob, glow)
      buf.px(19, 28 + bob, glow)
      buf.rect(14, 22 + bob, 4, 3, pal.accent.shadow)
      buf.rect(15, 23 + bob, 2, 1, glow)
    }
    return
  }

  if (dir === 'left' || dir === 'right') {
    const facing = dir === 'right' ? 1 : -1
    const bx = facing === 1 ? 8 : 20
    if (id === 'warden') {
      buf.shadedRect(bx, 19 + bob, 4, 9, pal.under)
      buf.rect(bx + 1, 18 + bob, 2, 2, pal.boots.mid)
      buf.px(facing === 1 ? bx : bx + 3, 22 + bob, glow)
    } else if (id === 'kael') {
      buf.shadedRect(bx, 19 + bob, 4, 10, pal.under)
      buf.rect(bx + 1, 18 + bob, 2, 2, pal.accent.mid)
      buf.rect(bx + 1, 24 + bob, 2, 2, glow)
    } else if (id === 'nova') {
      buf.shadedRect(bx + (facing === 1 ? 1 : 0), 19 + bob, 3, 9, pal.hair)
      buf.rect(bx + (facing === 1 ? 1 : 1), 21 + bob, 1, 5, glow)
    } else if (id === 'lyra') {
      buf.shadedRect(bx + (facing === 1 ? 1 : 0), 20 + bob, 3, 8, pal.under)
      const ax = facing === 1 ? bx + 1 : bx + 2
      buf.rect(ax, 8 + bob, 1, 13, '#9ea4b8')
      buf.px(ax, 8 + bob, pal.accent.spec)
      buf.px(ax, 9 + bob, glow)
    } else {
      buf.shadedRect(bx, 19 + bob, 4, 8, pal.under)
      buf.rect(bx + 1, 26 + bob, 2, 2, pal.pants.dark)
      buf.px(bx + 1, 27 + bob, glow)
    }
  }
}

function drawLegsFrontBack(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, pose: WalkPose, isBack: boolean) {
  const { leftLegY, rightLegY } = pose
  const isBroad = id === 'kael'
  const lx = isBroad ? 10 : 11
  const rx = isBroad ? 17 : 17
  const lw = isBroad ? 5 : 4

  // Hip/pelvis base
  buf.shadedRect(lx, 30, rx + lw - lx, 3, pal.pants)

  // Left leg
  const ly = 32 + leftLegY
  buf.shadedRect(lx, ly, lw, 8, pal.pants)
  if (!isBack) buf.rect(lx + 1, ly + 3, lw - 2, 2, pal.pants.light) // knee pad/highlight
  // Left boot
  buf.shadedRect(lx, ly + 7, lw, 5, pal.boots)
  buf.rect(lx, ly + 11, lw, 1, pal.boots.dark) // sole
  if (!isBack) {
    buf.rect(lx + 1, ly + 8, lw - 2, 1, pal.boots.light) // lace/toe glint
    buf.px(lx + 1, ly + 10, pal.boots.spec)
  }

  // Right leg
  const ry = 32 + rightLegY
  buf.shadedRect(rx, ry, lw, 8, pal.pants)
  if (!isBack) buf.rect(rx + 1, ry + 3, lw - 2, 2, pal.pants.light)
  // Right boot
  buf.shadedRect(rx, ry + 7, lw, 5, pal.boots)
  buf.rect(rx, ry + 11, lw, 1, pal.boots.dark)
  if (!isBack) {
    buf.rect(rx + 1, ry + 8, lw - 2, 1, pal.boots.light)
    buf.px(rx + 1, ry + 10, pal.boots.spec)
  }

  // Subtle boot trim per character
  if (id === 'nova') {
    buf.px(lx + 1, ly + 7, pal.accent.mid)
    buf.px(rx + 1, ry + 7, pal.accent.mid)
  } else if (id === 'jax') {
    buf.rect(lx, ly + 7, lw, 1, pal.under.light)
    buf.rect(rx, ry + 7, lw, 1, pal.under.light)
  }
}

function drawLegsSide(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, dir: 'left' | 'right', pose: WalkPose) {
  const facing = dir === 'right' ? 1 : -1
  const stride = pose.strideX * facing
  const backX = 14 - Math.round(stride * 0.8)
  const frontX = 14 + Math.round(stride * 0.8)
  const liftBack = stride > 0 ? -1 : 0
  const liftFront = stride < 0 ? -1 : 0

  // Back leg (darker for depth)
  buf.rect(backX, 31 + liftBack, 4, 8, pal.pants.shadow)
  buf.rect(backX + (facing === 1 ? 0 : 3), 31 + liftBack, 1, 8, pal.pants.dark)
  buf.rect(backX, 39 + liftBack, 4, 4, pal.boots.shadow)
  buf.rect(backX + (facing === 1 ? 1 : -1), 41 + liftBack, 4, 2, pal.boots.dark)

  // Front leg (fully shaded)
  buf.shadedRect(frontX, 31 + liftFront, 4, 8, pal.pants)
  buf.rect(frontX + (facing === 1 ? 2 : 1), 34 + liftFront, 2, 2, pal.pants.light)
  buf.shadedRect(frontX, 39 + liftFront, 4, 4, pal.boots)
  // Boot toe extending in facing direction
  const toeX = facing === 1 ? frontX + 1 : frontX - 1
  buf.rect(toeX, 41 + liftFront, 4, 2, pal.boots.mid)
  buf.rect(toeX, 42 + liftFront, 4, 1, pal.boots.dark)
  buf.px(facing === 1 ? toeX + 3 : toeX, 41 + liftFront, pal.boots.light)

  if (id === 'nova') {
    buf.px(frontX + 2, 39 + liftFront, pal.accent.mid)
  }
}

function drawTorsoFrontBack(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, pose: WalkPose, isBack: boolean) {
  const { bob, leftArmY, rightArmY, breathe } = pose
  const glow = breathe ? pal.accent.light : pal.accent.mid
  const broad = id === 'kael'
  const tx = broad ? 9 : 10
  const tw = broad ? 14 : 12

  // Neck with chin shadow
  buf.rect(14, 16 + bob, 4, 3, pal.skin.shadow)
  buf.rect(15, 16 + bob, 2, 2, pal.skin.mid)
  buf.rect(14, 16 + bob, 4, 1, pal.skin.dark)

  // Shoulders & torso coat
  buf.shadedRect(tx, 18 + bob, tw, 12, pal.coat)
  // Rounded shoulder slopes
  buf.rect(tx + 1, 17 + bob, tw - 2, 2, pal.coat.light)
  buf.px(tx, 18 + bob, pal.coat.mid)
  buf.px(tx + tw - 1, 18 + bob, pal.coat.shadow)

  // Coat hem flare over hips
  buf.shadedRect(tx, 29 + bob, tw, 3, pal.coat)
  buf.rect(tx + 1, 31 + bob, tw - 2, 1, pal.coat.dark)

  // Belt & buckle
  buf.rect(tx, 28 + bob, tw, 2, pal.boots.dark)
  buf.rect(tx + 1, 28 + bob, tw - 2, 1, pal.boots.mid)
  if (!isBack) {
    buf.rect(14, 28 + bob, 4, 2, pal.accent.shadow)
    buf.rect(15, 28 + bob, 2, 1, pal.accent.light)
  }

  // Character-specific torso details (front)
  if (!isBack) {
    if (id === 'warden') {
      // Collar + open front lapel + diagonal tan harness strap + glowing telemetry pips
      buf.rect(13, 18 + bob, 6, 2, pal.under.mid)
      buf.rect(15, 19 + bob, 2, 9, pal.under.shadow)
      // Left shoulder pauldron
      buf.shadedRect(9, 17 + bob, 5, 4, pal.under)
      buf.px(10, 18 + bob, pal.under.spec)
      // Diagonal strap
      buf.line(11, 19 + bob, 20, 27 + bob, pal.boots.light)
      buf.line(11, 20 + bob, 19, 27 + bob, pal.boots.mid)
      // Glowing chest telemetry badge
      buf.rect(18, 21 + bob, 2, 2, glow)
      buf.px(18, 21 + bob, pal.accent.spec)
    } else if (id === 'kael') {
      // Open heavy work jacket over charcoal thermal shirt + leather tool belt + amber weld cell
      buf.shadedRect(13, 18 + bob, 6, 10, pal.under)
      buf.rect(12, 18 + bob, 1, 10, pal.coat.light) // jacket lapel edge
      buf.rect(19, 18 + bob, 1, 10, pal.coat.dark)
      // Heavy leather shoulder strap
      buf.rect(11, 18 + bob, 2, 10, pal.boots.mid)
      buf.px(11, 22 + bob, pal.accent.mid)
      // Amber weld-cell & wrench at hip
      buf.rect(18, 28 + bob, 3, 3, glow)
      buf.px(19, 28 + bob, pal.accent.spec)
      buf.rect(10, 29 + bob, 2, 3, '#9ea4b8')
    } else if (id === 'nova') {
      // Crisp white ceramic chest plating + glowing bio-mint diagnostic bar + medic cross
      buf.shadedRect(11, 18 + bob, 10, 6, pal.hair)
      buf.rect(12, 19 + bob, 8, 1, pal.hair.spec)
      buf.rect(13, 21 + bob, 6, 2, pal.under.dark)
      buf.rect(14, 21 + bob, 4, 1, glow)
      // Medic cross emblem on lower right chest
      buf.px(18, 24 + bob, glow)
      buf.px(18, 26 + bob, glow)
      buf.rect(17, 25 + bob, 3, 1, glow)
      // Split coat hem
      buf.rect(15, 29 + bob, 2, 3, pal.pants.dark)
    } else if (id === 'lyra') {
      // Layered poncho collar + draped lavender scarf + rose receiver satchel
      buf.shadedRect(11, 17 + bob, 10, 4, pal.coat)
      buf.rect(12, 18 + bob, 8, 2, pal.coat.spec)
      // Scarf tail hanging down left chest
      buf.rect(12, 20 + bob, 3, 8, pal.coat.spec)
      buf.rect(14, 20 + bob, 1, 8, pal.coat.light)
      buf.px(13, 26 + bob, pal.accent.mid)
      // Rose signal receiver at right hip
      buf.rect(18, 26 + bob, 3, 4, pal.under.dark)
      buf.rect(19, 27 + bob, 2, 2, glow)
      buf.px(19, 27 + bob, pal.accent.spec)
    } else {
      // Jax: bomber jacket with plush cream shearling collar + diagonal flight harness
      buf.shadedRect(11, 17 + bob, 10, 3, pal.under)
      buf.rect(12, 17 + bob, 8, 1, pal.under.spec)
      // Jacket zipper & flight harness
      buf.rect(15, 20 + bob, 2, 8, pal.coat.dark)
      buf.line(12, 20 + bob, 19, 27 + bob, pal.boots.mid)
      buf.rect(17, 22 + bob, 2, 2, glow)
      buf.px(17, 22 + bob, pal.accent.spec)
      // Ribbed jacket hem
      buf.rect(10, 29 + bob, 12, 2, pal.under.shadow)
    }
  }

  // Arms (left and right)
  const handColor = id === 'kael' ? pal.boots.mid : id === 'nova' ? pal.under.mid : pal.skin.mid
  const handShade = id === 'kael' ? pal.boots.dark : id === 'nova' ? pal.under.dark : pal.skin.shadow
  const lax = tx - 3
  const rax = tx + tw

  // Left arm
  buf.shadedRect(lax, 19 + bob + leftArmY, 3, 8, pal.coat)
  buf.rect(lax, 26 + bob + leftArmY, 3, 1, pal.under.mid) // cuff
  buf.rect(lax, 27 + bob + leftArmY, 3, 3, handColor)
  buf.px(lax + 2, 29 + bob + leftArmY, handShade)

  // Right arm
  buf.shadedRect(rax, 19 + bob + rightArmY, 3, 8, pal.coat)
  buf.rect(rax, 26 + bob + rightArmY, 3, 1, pal.under.mid)
  buf.rect(rax, 27 + bob + rightArmY, 3, 3, handColor)
  buf.px(rax + 2, 29 + bob + rightArmY, handShade)
}

function drawTorsoSide(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, dir: 'left' | 'right', pose: WalkPose) {
  const facing = dir === 'right' ? 1 : -1
  const { bob, armSwingX, breathe } = pose
  const glow = breathe ? pal.accent.light : pal.accent.mid
  const handColor = id === 'kael' ? pal.boots.mid : id === 'nova' ? pal.under.mid : pal.skin.mid

  // Back arm (behind torso, darker)
  const backArmX = 14 - Math.round(armSwingX * facing * 0.7) + facing * 2
  buf.rect(backArmX, 20 + bob, 3, 7, pal.coat.shadow)
  buf.rect(backArmX, 27 + bob, 3, 3, pal.skin.dark)

  // Neck
  buf.rect(14, 16 + bob, 4, 3, pal.skin.shadow)
  buf.rect(14 + (facing === 1 ? 1 : 0), 16 + bob, 2, 2, pal.skin.mid)

  // Torso profile
  const tx = 12
  buf.shadedRect(tx, 18 + bob, 8, 12, pal.coat)
  buf.shadedRect(tx, 29 + bob, 8, 3, pal.coat)
  buf.rect(tx, 28 + bob, 8, 2, pal.boots.dark)
  buf.rect(tx + 1, 28 + bob, 6, 1, pal.boots.mid)

  // Front chest accent
  const frontEdge = facing === 1 ? tx + 6 : tx
  if (id === 'warden') {
    buf.rect(frontEdge, 20 + bob, 2, 2, glow)
    buf.line(tx + 1, 20 + bob, tx + 6, 27 + bob, pal.boots.light)
  } else if (id === 'kael') {
    buf.rect(frontEdge, 19 + bob, 2, 9, pal.under.mid)
    buf.rect(tx + 3, 28 + bob, 2, 3, glow)
  } else if (id === 'nova') {
    buf.shadedRect(tx + 1, 18 + bob, 6, 6, pal.hair)
    buf.rect(frontEdge, 21 + bob, 2, 1, glow)
  } else if (id === 'lyra') {
    buf.shadedRect(tx, 17 + bob, 8, 4, pal.coat)
    buf.rect(frontEdge, 20 + bob, 2, 7, pal.coat.light)
    buf.rect(tx + 3, 26 + bob, 2, 3, glow)
  } else {
    buf.shadedRect(tx, 17 + bob, 8, 3, pal.under)
    buf.rect(frontEdge, 22 + bob, 2, 2, glow)
  }

  // Front arm swinging in front of torso
  const frontArmX = 14 + Math.round(armSwingX * facing)
  buf.shadedRect(frontArmX, 19 + bob, 4, 8, pal.coat)
  buf.rect(frontArmX, 26 + bob, 4, 1, pal.under.mid)
  buf.rect(frontArmX + (facing === 1 ? 1 : 0), 27 + bob, 3, 3, handColor)
  buf.px(frontArmX + (facing === 1 ? 2 : 1), 27 + bob, pal.skin.light)
}

function drawHeadFront(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, bob: number, breathe: boolean) {
  const glow = breathe ? pal.accent.light : pal.accent.mid

  // Ears
  buf.rect(10, 10 + bob, 1, 3, id === 'nova' ? pal.hair.mid : pal.skin.shadow)
  buf.rect(21, 10 + bob, 1, 3, id === 'nova' ? pal.hair.mid : pal.skin.shadow)
  if (id === 'nova') {
    buf.px(9, 10 + bob, glow)
    buf.px(22, 10 + bob, glow)
  }

  // Shaded head oval + sculpted chin
  buf.shadedEllipse(15.5, 10.5 + bob, 5.2, 5.4, pal.skin)
  buf.rect(13, 15 + bob, 6, 1, pal.skin.shadow)
  buf.rect(14, 16 + bob, 4, 1, pal.skin.dark)

  // Hair base crown & volume
  buf.shadedEllipse(15.5, 7.5 + bob, 5.6, 3.6, pal.hair)
  buf.rect(10, 7 + bob, 2, 4, pal.hair.shadow)
  buf.rect(20, 7 + bob, 2, 4, pal.hair.dark)
  // Hair specular highlights
  buf.rect(12, 5 + bob, 4, 1, pal.hair.light)
  buf.px(13, 5 + bob, pal.hair.spec)

  // Facial features & signature headwear per character
  if (id === 'warden') {
    // Swept bangs
    buf.rect(11, 7 + bob, 4, 2, pal.hair.mid)
    buf.rect(15, 7 + bob, 5, 1, pal.hair.shadow)
    // Sleek translucent tactical half-visor over eyes
    buf.rect(11, 10 + bob, 10, 2, '#1e2c38')
    buf.rect(12, 10 + bob, 8, 1, glow)
    buf.px(13, 10 + bob, pal.accent.spec)
    // Nose & determined mouth
    buf.px(15, 12 + bob, pal.skin.shadow)
    buf.rect(14, 14 + bob, 3, 1, pal.skin.dark)
  } else if (id === 'kael') {
    // Rugged short hair with silver-grey temples
    buf.px(11, 9 + bob, '#a39698')
    buf.px(20, 9 + bob, '#8d7f82')
    // Furrowed brows
    buf.rect(12, 9 + bob, 3, 1, pal.hair.dark)
    buf.rect(17, 9 + bob, 3, 1, pal.hair.dark)
    // Eyes with subtle highlight
    buf.rect(12, 10 + bob, 2, 2, pal.eye)
    buf.rect(18, 10 + bob, 2, 2, pal.eye)
    buf.px(12, 10 + bob, '#e8dfd8')
    buf.px(18, 10 + bob, '#e8dfd8')
    // Nose
    buf.px(15, 12 + bob, pal.skin.shadow)
    buf.px(16, 12 + bob, pal.skin.light)
    // Full trimmed beard & mustache
    buf.rect(11, 13 + bob, 10, 2, pal.hair.mid)
    buf.rect(12, 15 + bob, 8, 2, pal.hair.shadow)
    buf.rect(13, 16 + bob, 6, 1, pal.hair.dark)
    buf.rect(14, 13 + bob, 4, 1, pal.hair.light) // mustache highlight
    buf.rect(14, 14 + bob, 4, 1, '#7a473e') // mouth
  } else if (id === 'nova') {
    // Ceramic cranial plate + center glowing node
    buf.rect(12, 5 + bob, 8, 3, pal.hair.light)
    buf.rect(13, 5 + bob, 6, 1, pal.hair.spec)
    buf.rect(15, 6 + bob, 2, 1, glow)
    // Obsidian optical visor with twin glowing mint eyes
    buf.rect(11, 9 + bob, 10, 4, '#1b2633')
    buf.rect(12, 10 + bob, 3, 2, glow)
    buf.rect(17, 10 + bob, 3, 2, glow)
    buf.px(12, 10 + bob, pal.accent.spec)
    buf.px(17, 10 + bob, pal.accent.spec)
    // Subtle synthetic cheek seams & calm mouth line
    buf.px(12, 13 + bob, pal.skin.dark)
    buf.px(19, 13 + bob, pal.skin.dark)
    buf.rect(14, 14 + bob, 4, 1, pal.skin.dark)
  } else if (id === 'lyra') {
    // Flowing amethyst hair framing cheeks + long braid over right shoulder
    buf.rect(10, 7 + bob, 2, 9, pal.hair.mid)
    buf.rect(20, 7 + bob, 2, 10, pal.hair.shadow)
    buf.rect(19, 16 + bob, 3, 9, pal.hair.mid)
    buf.rect(20, 17 + bob, 1, 7, pal.hair.light)
    buf.px(20, 23 + bob, glow) // braid tie
    // Side-swept bangs
    buf.rect(11, 7 + bob, 7, 2, pal.hair.mid)
    buf.rect(12, 7 + bob, 4, 1, pal.hair.light)
    // Delicate headset indicator
    buf.px(10, 11 + bob, glow)
    // Expressive eyes + brows
    buf.rect(12, 9 + bob, 2, 1, pal.hair.dark)
    buf.rect(18, 9 + bob, 2, 1, pal.hair.dark)
    buf.rect(12, 10 + bob, 2, 2, pal.eye)
    buf.rect(18, 10 + bob, 2, 2, pal.eye)
    buf.px(12, 10 + bob, '#f5e8f8')
    buf.px(18, 10 + bob, '#f5e8f8')
    // Soft nose & calm smile
    buf.px(15, 12 + bob, pal.skin.shadow)
    buf.rect(14, 14 + bob, 3, 1, '#a66863')
  } else {
    // Jax: tousled hair + brass aviator goggles pushed onto forehead
    buf.rect(10, 6 + bob, 12, 3, pal.boots.dark) // goggle strap
    buf.rect(11, 6 + bob, 4, 3, pal.accent.shadow)
    buf.rect(17, 6 + bob, 4, 3, pal.accent.shadow)
    buf.rect(12, 7 + bob, 2, 2, glow)
    buf.rect(18, 7 + bob, 2, 2, glow)
    buf.px(12, 7 + bob, pal.accent.spec)
    buf.px(18, 7 + bob, pal.accent.spec)
    // Eyes + confident eyebrows
    buf.rect(12, 9 + bob, 2, 1, pal.hair.dark)
    buf.rect(18, 9 + bob, 2, 1, pal.hair.dark)
    buf.rect(12, 10 + bob, 2, 2, pal.eye)
    buf.rect(18, 10 + bob, 2, 2, pal.eye)
    buf.px(12, 10 + bob, '#f2e4d8')
    buf.px(18, 10 + bob, '#f2e4d8')
    // Nose + crooked grin
    buf.px(15, 12 + bob, pal.skin.shadow)
    buf.rect(14, 14 + bob, 3, 1, pal.skin.dark)
    buf.px(17, 13 + bob, pal.skin.dark)
  }
}

function drawHeadSide(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, dir: 'left' | 'right', bob: number, breathe: boolean) {
  const facing = dir === 'right' ? 1 : -1
  const glow = breathe ? pal.accent.light : pal.accent.mid

  // Head oval
  buf.shadedEllipse(15.5 + facing * 0.4, 10.5 + bob, 4.8, 5.2, pal.skin)
  // Nose silhouette on facing edge
  const noseX = facing === 1 ? 20 : 11
  buf.rect(noseX, 11 + bob, 1, 2, pal.skin.light)
  // Chin
  buf.rect(facing === 1 ? 15 : 13, 15 + bob, 4, 1, pal.skin.shadow)

  // Hair crown + back volume
  buf.shadedEllipse(15.5 - facing * 0.6, 7.6 + bob, 5.2, 3.5, pal.hair)
  const backHairX = facing === 1 ? 10 : 18
  buf.rect(backHairX, 8 + bob, 4, 7, pal.hair.shadow)
  buf.rect(backHairX + (facing === 1 ? 1 : 0), 8 + bob, 2, 5, pal.hair.mid)
  buf.rect(13, 5 + bob, 4, 1, pal.hair.light)

  // Ear
  const earX = facing === 1 ? 13 : 18
  buf.rect(earX, 10 + bob, 1, 3, id === 'nova' ? pal.hair.light : pal.skin.shadow)

  // Eye on facing side
  const eyeX = facing === 1 ? 18 : 12
  if (id === 'warden') {
    buf.rect(facing === 1 ? 16 : 11, 10 + bob, 5, 2, '#1e2c38')
    buf.rect(facing === 1 ? 17 : 12, 10 + bob, 3, 1, glow)
    buf.px(facing === 1 ? 19 : 12, 10 + bob, pal.accent.spec)
  } else if (id === 'nova') {
    buf.rect(12, 5 + bob, 7, 3, pal.hair.light)
    buf.rect(facing === 1 ? 16 : 11, 9 + bob, 5, 4, '#1b2633')
    buf.rect(facing === 1 ? 17 : 12, 10 + bob, 3, 2, glow)
    buf.px(facing === 1 ? 19 : 12, 10 + bob, pal.accent.spec)
    buf.px(earX, 10 + bob, glow)
  } else {
    buf.rect(eyeX, 9 + bob, 2, 1, pal.hair.dark)
    buf.rect(eyeX, 10 + bob, 2, 2, pal.eye)
    buf.px(eyeX + (facing === 1 ? 1 : 0), 10 + bob, '#f2e8e2')
    if (id === 'kael') {
      buf.rect(facing === 1 ? 15 : 12, 13 + bob, 5, 3, pal.hair.mid)
      buf.rect(facing === 1 ? 16 : 12, 15 + bob, 4, 2, pal.hair.shadow)
      buf.px(earX, 9 + bob, '#9b8d90')
    } else if (id === 'lyra') {
      // Long flowing amethyst hair down the back
      const tailX = facing === 1 ? 10 : 19
      buf.rect(tailX, 12 + bob, 3, 12, pal.hair.mid)
      buf.rect(tailX + 1, 13 + bob, 1, 9, pal.hair.light)
      buf.px(tailX + 1, 22 + bob, glow)
      buf.px(earX, 11 + bob, glow)
    } else if (id === 'jax') {
      // Goggle strap + side lens
      buf.rect(11, 6 + bob, 10, 2, pal.boots.dark)
      buf.rect(facing === 1 ? 17 : 12, 6 + bob, 3, 3, pal.accent.shadow)
      buf.rect(facing === 1 ? 18 : 13, 7 + bob, 2, 2, glow)
      buf.px(facing === 1 ? 19 : 13, 7 + bob, pal.accent.spec)
    }
  }
}

function drawHeadBack(buf: PixelCanvas, id: ActorId, pal: CharacterPalette, bob: number, breathe: boolean) {
  const glow = breathe ? pal.accent.light : pal.accent.mid

  // Ears peeking out
  buf.rect(10, 10 + bob, 1, 3, id === 'nova' ? pal.hair.mid : pal.skin.shadow)
  buf.rect(21, 10 + bob, 1, 3, id === 'nova' ? pal.hair.mid : pal.skin.shadow)

  // Full back of cranium covered in hair / ceramic plating
  buf.shadedEllipse(15.5, 10 + bob, 5.5, 5.2, pal.hair)
  buf.rect(12, 6 + bob, 5, 1, pal.hair.light)
  buf.px(13, 6 + bob, pal.hair.spec)
  // Neck nape
  buf.rect(13, 15 + bob, 6, 2, id === 'nova' ? pal.under.mid : pal.skin.shadow)

  if (id === 'nova') {
    // Rear cranial seam + glowing telemetry node
    buf.rect(15, 6 + bob, 2, 8, pal.hair.shadow)
    buf.rect(15, 10 + bob, 2, 2, glow)
    buf.px(9, 10 + bob, glow)
    buf.px(22, 10 + bob, glow)
  } else if (id === 'lyra') {
    // Flowing long amethyst hair + central braid down the back
    buf.shadedRect(11, 12 + bob, 10, 7, pal.hair)
    buf.shadedRect(14, 18 + bob, 4, 8, pal.hair)
    buf.rect(15, 24 + bob, 2, 1, glow)
  } else if (id === 'jax') {
    // Goggle strap across back of head
    buf.rect(10, 8 + bob, 12, 2, pal.boots.dark)
    buf.rect(14, 8 + bob, 4, 2, pal.boots.mid)
  } else if (id === 'kael') {
    // Short cropped nape with grey flecks
    buf.px(11, 11 + bob, '#8d7f82')
    buf.px(20, 11 + bob, '#8d7f82')
  }
}

export function renderActorSprite(id: ActorId, direction: Direction, frame: number): PixelCanvas {
  const buf = new PixelCanvas(SPRITE_WIDTH, SPRITE_HEIGHT)
  const pal = CHARACTER_PALETTES[id]
  const pose = poseFor(frame)

  if (direction === 'down') {
    drawLegsFrontBack(buf, id, pal, pose, false)
    drawTorsoFrontBack(buf, id, pal, pose, false)
    drawHeadFront(buf, id, pal, pose.bob, pose.breathe)
  } else if (direction === 'up') {
    drawLegsFrontBack(buf, id, pal, pose, true)
    drawTorsoFrontBack(buf, id, pal, pose, true)
    drawBackGear(buf, id, pal, direction, pose.bob, pose.breathe)
    drawHeadBack(buf, id, pal, pose.bob, pose.breathe)
  } else {
    drawBackGear(buf, id, pal, direction, pose.bob, pose.breathe)
    drawLegsSide(buf, id, pal, direction, pose)
    drawTorsoSide(buf, id, pal, direction, pose)
    drawHeadSide(buf, id, pal, direction, pose.bob, pose.breathe)
  }

  // Baked 2.75D directional rim light and lower-silhouette ambient occlusion,
  // both derived from the canonical sun vector shared with depth.ts.
  buf.applyDirectionalRim({ rimStrength: 0.16, aoStrength: 0.2, skipBelowY: SPRITE_HEIGHT - 4, maxPixels: 384 })

  // Selective colored outline around the character silhouette
  buf.applySelectiveOutline(0.7, 45)

  // Soft boot contact shadow: ColonyScene drives the dynamic sun/jump ellipse,
  // so keep this baked cue bounded to avoid double-darkening the ground.
  const shadow = new PixelCanvas(SPRITE_WIDTH, SPRITE_HEIGHT)
  const ground = airborneShadow(BAKED_LIGHT_MINUTE, 0)
  shadow.contactShadow(15.5, 44.5, 5.8, 1.6, '#140e1e', ground.alpha * 0.42, ground)
  // Composite character on top
  for (let y = 0; y < SPRITE_HEIGHT; y++) {
    for (let x = 0; x < SPRITE_WIDTH; x++) {
      const c = buf.get(x, y)
      if (c[3] > 0) shadow.px(x, y, c)
    }
  }
  return shadow
}

/**
 * Deterministic ground-shadow transform for an actor at jump height `height` (px).
 * Uses d275/shadow.ts airborneShadow so higher actors push the shadow along the
 * sun vector while flattening, softening and fading it; shadowSortKey keeps
 * depth ordering stable across equal-row actors.
 */
export function actorGroundShadow(minutes: number, height = 0) {
  const air = airborneShadow(minutes, height)
  return { ...air, sortY: shadowSortKey(0, height) }
}

export function makeActors(scene: Phaser.Scene) {
  const sheet = scene.textures.exists('field-actors')
    ? scene.textures.get('field-actors').getSourceImage() as HTMLImageElement : undefined
  const ids = Object.keys(CHARACTER_PALETTES) as ActorId[]
  const w = SPRITE_WIDTH * 2, h = SPRITE_HEIGHT * 2
  for (const id of ids) {
    for (const direction of DIRECTIONS) {
      for (let frame = 0; frame <= IDLE_FRAME; frame++) {
        const key = `${id}-${direction}-${frame}`
        if (scene.textures.exists(key)) continue
        const canvas = scene.textures.createCanvas(key, w, h)!
        const ctx = canvas.getContext()
        if (sheet) {
          const col = DIRECTIONS.indexOf(direction) * (IDLE_FRAME + 1) + frame
          ctx.drawImage(sheet, col * w, ids.indexOf(id) * h, w, h, 0, 0, w, h)
        } else {
          const fallback = document.createElement('canvas')
          fallback.width = SPRITE_WIDTH
          fallback.height = SPRITE_HEIGHT
          renderActorSprite(id, direction, frame).blitTo(fallback.getContext('2d')!)
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(fallback, 0, 0, w, h)
        }
        canvas.refresh()
      }
    }
  }
}
