/**
 * Identity-specific outfit, hair, headwear and gear for the humanoid rig.
 *
 * Every variant is distilled from src/entities/sprites.ts (read-only
 * reference): Warden tactical visor + ranger pack, Kael's torch canisters
 * and weld cell, Nova's ceramic plating + medpack, Lyra's braid/antenna,
 * Jax's goggles + thruster pack, and the caravan layers (Mira's shawl/ledger,
 * Tobin's apron/spare rim, Ila's blanket roll/threads).
 *
 * All geometry is real and low-segment; materials come from RigMaterials
 * (which are all owned by the shared MaterialLibrary).
 */
import * as THREE from 'three'
import type { IdentityLook } from './identity'
import { box, capsule, cylinder, sphere, torus } from './geometry'
import type { HumanoidNodes, RigMaterials } from './types'

export interface GearContext {
  look: IdentityLook
  mats: RigMaterials
  nodes: HumanoidNodes
}

const TAU = Math.PI * 2

export function buildGear(ctx: GearContext): void {
  addBaseLayers(ctx)
  addChestDetails(ctx)
  addHipGear(ctx)
  addBackpack(ctx)
  addHair(ctx)
  addHeadwear(ctx)
}

// ---------------------------------------------------------------------------
// Base outfit layers: coat hem, collar, center seam, caravan long layers.
// ---------------------------------------------------------------------------

function addBaseLayers({ look, mats, nodes }: GearContext): void {
  const { torso } = nodes
  const caravan = look.layer === 'caravan'

  // Flared coat hem over the hips.
  torso.add(cylinder(0.165, 0.225, 0.16, 14, mats.primaryDeep, 0, 0.02, 0))

  if (caravan) {
    // Long layered caravan coat/skirt cone to mid-thigh.
    torso.add(cylinder(0.175, 0.275, 0.42, 16, mats.coatIdentityDark, 0, -0.16, 0))
    torso.add(cylinder(0.278, 0.278, 0.05, 16, mats.primaryDeep, 0, -0.35, 0))
    // Front cloth panel in the role color so the data color reads at distance.
    const tabard = box(.2,.34,.024,mats.primary,0,-.14,.238)
    tabard.rotation.x = -.235
    torso.add(tabard,box(.2,.016,.028,mats.accent,0,-.292,.275))
  }

  // Collar / shearling / shawl.
  if (look.id === 'jax') {
    const collar = torus(0.1, 0.04, mats.cream, 0, 0.52, 0)
    collar.rotation.x = Math.PI / 2
    torso.add(collar)
    torso.add(box(0.09, 0.1, 0.05, mats.cream, -0.07, 0.47, 0.16))
    torso.add(box(0.09, 0.1, 0.05, mats.cream, 0.07, 0.47, 0.16))
  } else if (look.id === 'lyra' || look.id === 'mira' || look.id === 'ila') {
    // Draped shoulder shawl / poncho.
    torso.add(cylinder(0.15, 0.285, 0.22, 16, mats.primarySoft, 0, 0.46, 0))
    torso.add(sphere(0.035, mats.glow, 0, 0.4, 0.24))
  } else {
    const collar = torus(0.095, 0.026, mats.primaryDeep, 0, 0.52, 0)
    collar.rotation.x = Math.PI / 2
    torso.add(collar)
  }

  // Center zipper / lapel seam.
  torso.add(box(0.026, 0.4, 0.018, mats.fabricDeep, 0, 0.28, 0.186))
}

// ---------------------------------------------------------------------------
// Chest details: straps, badges, plating, crosses.
// ---------------------------------------------------------------------------

function addChestDetails({ look, mats, nodes }: GearContext): void {
  const { torso } = nodes
  const id = look.id

  if (id === 'warden') {
    // Left-shoulder pauldron (camera-facing +X side) + diagonal harness.
    const pauldron = sphere(0.1, mats.primaryDeep, 0.245, 0.5, 0)
    pauldron.scale.set(1.15, 0.8, 1.15)
    torso.add(pauldron)
    const strap = box(0.075, 0.6, 0.03, mats.leather, 0.02, 0.3, 0.2)
    strap.rotation.z = -0.55
    torso.add(strap)
    torso.add(box(0.08, 0.1, 0.026, mats.metalDeep, 0.1, 0.38, 0.205))
    torso.add(box(0.046, 0.052, 0.012, mats.glow, 0.1, 0.38, 0.222))
  } else if (id === 'kael') {
    // Heavy leather shoulder strap + jacket pockets.
    const strap = box(0.09, 0.62, 0.03, mats.leather, -0.02, 0.3, 0.2)
    strap.rotation.z = 0.5
    torso.add(strap)
    torso.add(box(0.1, 0.12, 0.025, mats.primaryDeep, -0.09, 0.26, 0.19))
    torso.add(box(0.1, 0.12, 0.025, mats.primaryDeep, 0.09, 0.26, 0.19))
    torso.add(box(0.06, 0.02, 0.02, mats.metal, -0.09, 0.3, 0.205))
  } else if (id === 'nova') {
    // Ceramic chest plating + glowing diagnostic bar + medic cross.
    torso.add(box(0.3, 0.24, 0.05, mats.ceramic, 0, 0.36, 0.185))
    torso.add(box(0.3, 0.03, 0.055, mats.metal, 0, 0.475, 0.185))
    torso.add(box(0.16, 0.034, 0.014, mats.glow, 0, 0.4, 0.214))
    torso.add(box(0.045, 0.13, 0.014, mats.glow, 0.08, 0.28, 0.214))
    torso.add(box(0.12, 0.045, 0.014, mats.glow, 0.08, 0.28, 0.214))
  } else if (id === 'lyra') {
    // Lavender scarf tail hanging down the front + receiver strap.
    const scarf = box(0.09, 0.34, 0.03, mats.primarySoft, -0.07, 0.22, 0.2)
    scarf.rotation.z = 0.08
    torso.add(scarf)
    torso.add(box(0.05, 0.05, 0.02, mats.glow, -0.07, 0.39, 0.22))
  } else if (id === 'jax') {
    // Diagonal flight harness + glowing buckle.
    const strap = box(0.08, 0.58, 0.03, mats.leather, 0, 0.3, 0.2)
    strap.rotation.z = -0.5
    torso.add(strap)
    torso.add(box(0.06, 0.06, 0.022, mats.glow, 0.07, 0.28, 0.222))
    torso.add(box(0.12, 0.1, 0.03, mats.primaryDeep, -0.08, 0.3, 0.19))
  } else if (id === 'mira') {
    // Quartermaster ledger strap across the chest.
    const strap = box(0.07, 0.55, 0.026, mats.leather, 0.03, 0.28, 0.2)
    strap.rotation.z = 0.45
    torso.add(strap)
    torso.add(box(0.05, 0.05, 0.02, mats.metal, 0.03, 0.42, 0.215))
  } else if (id === 'tobin') {
    // Wheelwright leather apron + bib + tool loops.
    torso.add(box(0.22, 0.16, 0.03, mats.leather, 0, 0.4, 0.19))
    torso.add(box(0.3, 0.52, 0.035, mats.leather, 0, 0.13, 0.185))
    torso.add(box(0.04, 0.1, 0.02, mats.metal, -0.08, 0.2, 0.208))
    torso.add(box(0.04, 0.1, 0.02, mats.metal, 0.08, 0.2, 0.208))
  } else if (id === 'ila') {
    // Woven green thread bars across the shawl hem.
    for (const x of [-0.12, 0, 0.12]) {
      torso.add(box(0.05, 0.018, 0.012, mats.accent, x, 0.37, 0.262))
    }
  }
}

// ---------------------------------------------------------------------------
// Hip-mounted tools / satchels.
// ---------------------------------------------------------------------------

function addHipGear({ look, mats, nodes }: GearContext): void {
  const { hips } = nodes
  const id = look.id

  if (id === 'kael') {
    // Amber weld cell on the right hip.
    hips.add(box(0.1, 0.12, 0.07, mats.metalDeep, 0.14, 0.02, 0.14))
    hips.add(box(0.07, 0.08, 0.02, mats.glow, 0.14, 0.02, 0.185))
    // Wrench on the opposite hip.
    const handle = box(0.028, 0.2, 0.028, mats.metal, -0.17, -0.03, 0.05)
    handle.rotation.z = 0.18
    hips.add(handle)
    const jaw = torus(0.034, 0.012, mats.metal, -0.19, 0.08, 0.05)
    hips.add(jaw)
  } else if (id === 'lyra') {
    // Rose signal receiver satchel.
    hips.add(box(0.14, 0.18, 0.08, mats.fabricDeep, 0.19, -0.03, 0.06))
    hips.add(box(0.15, 0.06, 0.09, mats.primaryDeep, 0.19, 0.04, 0.06))
    hips.add(sphere(0.018, mats.glow, 0.19, -0.04, 0.105))
  } else if (id === 'mira') {
    // Ledger satchel with visible page block.
    hips.add(box(0.16, 0.22, 0.09, mats.leather, -0.19, -0.04, 0.05))
    hips.add(box(0.13, 0.16, 0.02, mats.cream, -0.19, -0.04, 0.1))
    hips.add(box(0.16, 0.05, 0.1, mats.primaryDeep, -0.19, 0.06, 0.05))
  } else if (id === 'tobin') {
    // Tool pouch with two protruding handles.
    hips.add(box(0.13, 0.16, 0.09, mats.leather, 0.18, -0.03, 0.06))
    hips.add(cylinder(0.014, 0.014, 0.2, 8, mats.metal, 0.16, 0.1, 0.06))
    hips.add(cylinder(0.014, 0.014, 0.17, 8, mats.bootsLight, 0.21, 0.09, 0.06))
  } else if (id === 'ila') {
    // Small seed pouch + thread spools.
    hips.add(box(0.12, 0.14, 0.08, mats.primarySoft, 0.18, -0.03, 0.06))
    hips.add(sphere(0.028, mats.accent, 0.16, 0.05, 0.1))
    hips.add(sphere(0.024, mats.accent, 0.21, 0.04, 0.1))
  }
}

// ---------------------------------------------------------------------------
// Backpacks / carried gear (behind the torso, -Z).
// ---------------------------------------------------------------------------

function addBackpack(ctx: GearContext): void {
  const { look, mats, nodes } = ctx
  const pack = new THREE.Group()
  pack.name = `pack:${look.gear}`
  pack.position.set(0, 0.3, -0.2)
  nodes.torso.add(pack)

  // Common pack body. Variant gear mounts on the outer (-Z) face or above
  // the body so it stays visible when the actor faces away from the camera.
  pack.add(box(0.3, 0.38, 0.16, mats.fabric, 0, 0, 0))

  switch (look.gear) {
    case 'wardenPack': {
      pack.add(box(0.31, 0.12, 0.17, mats.primaryDeep, 0, 0.14, 0))
      const roll = cylinder(0.065, 0.065, 0.34, 12, mats.leather, 0, 0.25, 0)
      roll.rotation.z = Math.PI / 2
      pack.add(roll)
      pack.add(cylinder(0.02, 0.026, 0.16, 8, mats.metal, 0.1, 0.3, 0))
      pack.add(sphere(0.032, mats.glow, 0.1, 0.4, 0))
      break
    }
    case 'engineerPack': {
      // Twin torch canisters mounted on the outer pack face.
      for (const x of [-0.085, 0.085]) {
        pack.add(cylinder(0.05, 0.05, 0.3, 10, mats.metalDeep, x, 0.02, -0.09))
        pack.add(cylinder(0.052, 0.052, 0.05, 10, mats.accent, x, 0.19, -0.09))
        pack.add(cylinder(0.052, 0.052, 0.04, 10, mats.glow, x, -0.07, -0.09))
      }
      const cable = torus(0.085, 0.02, mats.leather, 0, -0.03, -0.09)
      pack.add(cable)
      break
    }
    case 'medPack': {
      // Ceramic shell over the fabric body.
      pack.add(box(0.28, 0.34, 0.15, mats.ceramic, 0, 0, 0.005))
      // Glowing medic cross on the outer face.
      pack.add(box(0.12, 0.03, 0.02, mats.glow, 0, 0.07, -0.085))
      pack.add(box(0.03, 0.1, 0.02, mats.glow, 0, 0.07, -0.085))
      // Twin cryo-vials on the outer face.
      for (const x of [-0.06, 0.06]) {
        pack.add(cylinder(0.02, 0.02, 0.15, 8, mats.glow, x, -0.05, -0.085))
      }
      pack.add(box(0.12, 0.04, 0.06, mats.metalDeep, 0, 0.2, 0))
      break
    }
    case 'surveyPack': {
      pack.add(box(0.29, 0.1, 0.17, mats.primaryDeep, 0, 0.14, 0))
      pack.add(box(0.16, 0.12, 0.04, mats.primarySoft, -0.07, 0.04, -0.08))
      // Folding antenna mast rising past the right shoulder.
      pack.add(cylinder(0.014, 0.02, 0.72, 8, mats.metal, 0.11, 0.44, -0.02))
      pack.add(sphere(0.03, mats.glow, 0.11, 0.82, -0.02))
      break
    }
    case 'rigPack': {
      pack.add(box(0.2, 0.16, 0.05, mats.metalDeep, 0, 0.05, -0.07))
      for (const x of [-0.07, 0.07]) {
        pack.add(cylinder(0.045, 0.06, 0.1, 10, mats.metal, x, -0.16, 0))
        pack.add(cylinder(0.04, 0.04, 0.02, 10, mats.glow, x, -0.22, 0))
      }
      pack.add(box(0.14, 0.04, 0.06, mats.leather, 0, 0.21, 0))
      break
    }
    case 'quartermasterPack': {
      const roll = cylinder(0.08, 0.08, 0.38, 12, mats.primarySoft, 0, 0.26, 0)
      roll.rotation.z = Math.PI / 2
      pack.add(roll)
      pack.add(box(0.12, 0.16, 0.05, mats.leather, -0.12, -0.06, -0.07))
      pack.add(cylinder(0.04, 0.05, 0.1, 10, mats.metalDeep, 0.14, -0.06, -0.06))
      pack.add(sphere(0.045, mats.glow, 0.14, -0.06, -0.06))
      break
    }
    case 'wheelPack': {
      // Spare wheel rim mounted on the back.
      pack.add(torus(0.16, 0.032, mats.metal, 0, 0.02, -0.1))
      pack.add(box(0.3, 0.024, 0.02, mats.metal, 0, 0.02, -0.1))
      const spoke = box(0.024, 0.3, 0.02, mats.metal, 0, 0.02, -0.1)
      pack.add(spoke)
      for (const x of [-0.1, 0.1]) {
        const tool = cylinder(0.015, 0.015, 0.22, 8, mats.leather, x, 0.22, 0)
        tool.rotation.z = x < 0 ? 0.12 : -0.12
        pack.add(tool)
      }
      break
    }
    case 'blanketPack': {
      const roll = cylinder(0.105, 0.105, 0.42, 14, mats.primarySoft, 0, 0.16, 0)
      roll.rotation.z = Math.PI / 2
      pack.add(roll)
      for (const x of [-0.13, 0, 0.13]) {
        const tie = torus(0.108, 0.014, mats.accent, x, 0.16, 0)
        tie.rotation.y = Math.PI / 2
        pack.add(tie)
      }
      pack.add(box(0.26, 0.2, 0.14, mats.fabricDeep, 0, -0.1, 0))
      for (const x of [-0.08, 0, 0.08]) {
        pack.add(box(0.02, 0.08, 0.02, mats.accent, x, -0.22, 0))
      }
      break
    }
  }
}

// ---------------------------------------------------------------------------
// Hair.
// ---------------------------------------------------------------------------

function addHair({ look, mats, nodes }: GearContext): void {
  const { head } = nodes
  const hairMat = mats.hair

  // Crown cap: an upper hemisphere shifted up/back so its front rim stays
  // above the eyes. A concentric cap that crosses the equator would wrap the
  // forehead and occlude the face.
  const capGeo = new THREE.SphereGeometry(0.17, 16, 12, 0, TAU, 0, Math.PI * 0.5)
  const cap = new THREE.Mesh(capGeo, hairMat)
  cap.position.set(0, 0.115, -0.025)
  cap.scale.set(1.02, 1, 1.02)
  cap.castShadow = true
  head.add(cap)

  // Back + side hair shell; the phi wedge leaves the front face open.
  const backGeo = new THREE.SphereGeometry(
    0.162, 16, 12,
    Math.PI * 0.82, Math.PI * 1.36,
    Math.PI * 0.32, Math.PI * 0.66,
  )
  const back = new THREE.Mesh(backGeo, hairMat)
  back.position.set(0, 0.08, -0.005)
  back.castShadow = true
  head.add(back)

  switch (look.hair) {
    case 'swept': {
      const bangL = box(0.1, 0.05, 0.05, hairMat, -0.05, 0.15, 0.13)
      bangL.rotation.z = 0.3
      const bangR = box(0.08, 0.045, 0.05, hairMat, 0.045, 0.155, 0.135)
      bangR.rotation.z = -0.2
      head.add(bangL, bangR)
      head.add(box(0.03, 0.08, 0.04, hairMat, -0.145, 0.06, 0.02))
      break
    }
    case 'beard': {
      // Full trimmed beard shell over the lower face + mustache + brows.
      const beardGeo = new THREE.SphereGeometry(
        0.158, 14, 10, 0, TAU, Math.PI * 0.52, Math.PI * 0.48,
      )
      const beard = new THREE.Mesh(beardGeo, hairMat)
      beard.position.set(0, 0.05, 0.012)
      beard.castShadow = true
      head.add(beard)
      head.add(box(0.12, 0.034, 0.04, hairMat, 0, 0.045, 0.145))
      head.add(box(0.07, 0.018, 0.02, mats.hairDeep, -0.06, 0.115, 0.15))
      head.add(box(0.07, 0.018, 0.02, mats.hairDeep, 0.06, 0.115, 0.15))
      // Silver-grey temple flecks.
      head.add(box(0.025, 0.04, 0.02, mats.bootsLight, -0.145, 0.1, 0.05))
      head.add(box(0.025, 0.04, 0.02, mats.bootsLight, 0.145, 0.1, 0.05))
      break
    }
    case 'plate': {
      // Ceramic cranial plate: crown-only so it never covers the visor.
      const plateGeo = new THREE.SphereGeometry(0.176, 16, 12, 0, TAU, 0, Math.PI * 0.44)
      const plate = new THREE.Mesh(plateGeo, mats.ceramic)
      plate.position.set(0, 0.115, -0.02)
      plate.castShadow = true
      head.add(plate)
      head.add(box(0.2, 0.16, 0.06, mats.ceramic, 0, 0.02, -0.12))
      head.add(sphere(0.026, mats.glow, 0, 0.19, 0.06))
      break
    }
    case 'braid': {
      // Long hair down the back.
      head.add(capsule(0.085, 0.24, hairMat, 0, -0.08, -0.1))
      // Braid over the camera-facing (+X) shoulder.
      for (let i = 0; i < 4; i++) {
        head.add(sphere(0.042, hairMat, 0.12, 0.02 - i * 0.075, 0.07))
      }
      head.add(sphere(0.03, mats.accent, 0.12, -0.24, 0.07))
      break
    }
    case 'tousled': {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * TAU
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6), hairMat)
        spike.position.set(Math.cos(angle) * 0.08, 0.2, Math.sin(angle) * 0.08 - 0.01)
        spike.rotation.z = Math.cos(angle) * 0.3
        spike.rotation.x = -Math.sin(angle) * 0.3
        spike.castShadow = true
        head.add(spike)
      }
      break
    }
    case 'bun': {
      head.add(sphere(0.07, hairMat, 0, 0.22, -0.1))
      const band = torus(0.07, 0.014, mats.primaryDeep, 0, 0.22, -0.1)
      head.add(band)
      break
    }
    case 'soft': {
      // Shoulder-length side locks + soft back hair.
      head.add(capsule(0.05, 0.16, hairMat, -0.14, -0.02, 0.01))
      head.add(capsule(0.05, 0.16, hairMat, 0.14, -0.02, 0.01))
      head.add(capsule(0.09, 0.2, hairMat, 0, -0.06, -0.09))
      head.add(sphere(0.022, mats.accent, -0.14, -0.13, 0.02))
      head.add(sphere(0.022, mats.accent, 0.14, -0.13, 0.02))
      break
    }
  }
}

// ---------------------------------------------------------------------------
// Headwear / face tech.
// ---------------------------------------------------------------------------

function addHeadwear({ look, mats, nodes }: GearContext): void {
  const { head } = nodes

  switch (look.headwear) {
    case 'visor': {
      const visor = box(0.25, 0.075, 0.05, mats.visor, 0, 0.075, 0.15)
      visor.name = 'visor'
      const strip = box(0.19, 0.016, 0.012, mats.glow, 0, 0.078, 0.178)
      strip.name = 'visorGlow'
      head.add(visor, strip)
      head.add(box(0.03, 0.03, 0.12, mats.metalDeep, -0.13, 0.075, 0.08))
      head.add(box(0.03, 0.03, 0.12, mats.metalDeep, 0.13, 0.075, 0.08))
      break
    }
    case 'medicVisor': {
      const visor = box(0.27, 0.095, 0.05, mats.visor, 0, 0.07, 0.15)
      visor.name = 'visor'
      const eyeA = box(0.055, 0.03, 0.012, mats.glow, -0.062, 0.07, 0.178)
      eyeA.name = 'visorGlow'
      const eyeB = box(0.055, 0.03, 0.012, mats.glow, 0.062, 0.07, 0.178)
      eyeB.name = 'visorGlow'
      head.add(visor, eyeA, eyeB)
      break
    }
    case 'goggles': {
      // Strap around the head at forehead height.
      const strap = torus(0.162, 0.018, mats.leather, 0, 0.15, 0)
      strap.rotation.x = Math.PI / 2
      head.add(strap)
      // Brass frames + amber lenses pushed up onto the forehead (clear of eyes).
      for (const x of [-0.065, 0.065]) {
        const frame = cylinder(0.042, 0.042, 0.03, 14, mats.metalDeep, x, 0.152, 0.148)
        frame.rotation.x = Math.PI / 2
        head.add(frame)
        const lens = cylinder(0.033, 0.033, 0.012, 14, mats.glow, x, 0.152, 0.166)
        lens.rotation.x = Math.PI / 2
        head.add(lens)
      }
      head.add(box(0.03, 0.02, 0.02, mats.metal, 0, 0.152, 0.153))
      break
    }
    case 'headset': {
      // Over-crown band (upper semicircle in the XY plane).
      const bandGeo = new THREE.TorusGeometry(0.16, 0.014, 8, 20, Math.PI)
      const band = new THREE.Mesh(bandGeo, mats.metalDeep)
      band.position.set(0, 0.08, 0)
      band.castShadow = true
      head.add(band)
      head.add(box(0.05, 0.08, 0.06, mats.metalDeep, 0.155, 0.06, 0))
      const boom = cylinder(0.01, 0.01, 0.16, 6, mats.metal, 0.1, 0.0, 0.1)
      boom.rotation.x = 1.0
      head.add(boom)
      head.add(sphere(0.02, mats.glow, 0.04, -0.04, 0.16))
      break
    }
    case 'scarfWrap': {
      // Headscarf: crown cloth + forehead band + side/back drape + knot.
      const wrapGeo = new THREE.SphereGeometry(0.172, 16, 12, 0, TAU, 0, Math.PI * 0.5)
      const wrap = new THREE.Mesh(wrapGeo, mats.primarySoft)
      wrap.position.set(0, 0.115, -0.025)
      wrap.castShadow = true
      head.add(wrap)
      // Forehead band (above the eyes).
      head.add(box(0.27, 0.05, 0.05, mats.primarySoft, 0, 0.135, 0.135))
      // Side panels framing the face.
      head.add(box(0.055, 0.2, 0.09, mats.primarySoft, -0.145, 0.0, -0.01))
      head.add(box(0.055, 0.2, 0.09, mats.primarySoft, 0.145, 0.0, -0.01))
      // Back drape + knot.
      head.add(box(0.2, 0.24, 0.06, mats.primarySoft, 0, -0.07, -0.12))
      head.add(sphere(0.04, mats.primaryDeep, 0, 0.02, -0.16))
      break
    }
    case 'workCap': {
      head.add(cylinder(0.15, 0.16, 0.1, 14, mats.primaryDeep, 0, 0.17, 0))
      head.add(box(0.2, 0.025, 0.12, mats.primaryDeep, 0, 0.13, 0.12))
      head.add(sphere(0.02, mats.primary, 0, 0.225, 0))
      break
    }
    case 'none':
      break
  }
}
