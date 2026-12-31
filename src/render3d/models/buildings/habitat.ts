import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuildingDesc, ModelFactory } from '../../contracts'

/**
 * Field Habitat — the signature Quonset-style curved colony home.
 * Reference quality bar for building lanes: real geometry detail (curved
 * barrel roof, caps, door, lit windows, solar array, vents, antenna),
 * named anchors, PBR materials from the shared library, shadows.
 */

const R = 2.05 // barrel radius (tiles)
const L = 5.2 // barrel length along X (tiles)
const BASE_Y = 0.5 // plinth top

function shadowed<T extends THREE.Object3D>(obj: T): T {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return obj
}

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  return m
}

export const habitatFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const root = new THREE.Group()
  root.name = `habitat-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}

  const concrete = mats.colored(0x6f675c, { roughness: 0.95 })
  const roofMat = mats.colored(0xc08a5e, { roughness: 0.48, metalness: 0.42 })
  const capMat = mats.colored(0xa8764f, { roughness: 0.6, metalness: 0.3 })
  const trimMat = mats.colored(p.metalDark, { roughness: 0.5, metalness: 0.7 })
  const doorMat = mats.colored(0x2c3742, { roughness: 0.55, metalness: 0.5 })
  const glassMat = mats.standard({
    color: 0x2a2118,
    emissive: new THREE.Color(0xffb45e),
    emissiveIntensity: 1.7,
    roughness: 0.25,
    metalness: 0.1,
  })
  const panelMat = mats.colored(0x1d3550, { roughness: 0.25, metalness: 0.65 })
  const panelFrame = mats.colored(0x9aa7b5, { roughness: 0.35, metalness: 0.8 })

  // Plinth + floor.
  root.add(box(5.7, 0.5, 4.7, concrete, 0, 0.25, 0))
  root.add(box(5.3, 0.12, 4.3, mats.colored(0x8a8175, { roughness: 0.9 }), 0, 0.56, 0))

  // Barrel roof (half cylinder baked to an upward arc, axis along X).
  const roofGeo = new THREE.CylinderGeometry(R, R, L, 32, 1, false, 0, Math.PI)
  roofGeo.rotateZ(Math.PI / 2)
  const roof = new THREE.Mesh(roofGeo, roofMat)
  roof.position.y = BASE_Y
  root.add(roof)

  // Corrugation ribs along the barrel (thin torus-ish arcs approximated by boxes).
  const ribMat = mats.colored(0x8f6238, { roughness: 0.55, metalness: 0.45 })
  const ribCount = tier >= 2 ? 9 : 6
  for (let i = 0; i < ribCount; i++) {
    const x = -L / 2 + 0.35 + (i * (L - 0.7)) / Math.max(1, ribCount - 1)
    const ribGeo = new THREE.TorusGeometry(R + 0.02, 0.035, 6, 28, Math.PI)
    const rib = new THREE.Mesh(ribGeo, ribMat)
    rib.rotation.y = Math.PI / 2
    rib.position.set(x, BASE_Y, 0)
    root.add(rib)
  }

  // End caps (upper half discs).
  const capGeo = new THREE.CircleGeometry(R, 32, 0, Math.PI)
  for (const side of [1, -1]) {
    const cap = new THREE.Mesh(capGeo, capMat)
    cap.position.set((side * L) / 2, BASE_Y, 0)
    cap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2
    root.add(cap)
  }

  // Door on the +X cap, with frame, step and warm slit.
  const door = box(0.12, 1.85, 1.05, doorMat, L / 2 + 0.06, BASE_Y + 0.95, 0)
  root.add(door)
  root.add(box(0.16, 2.0, 0.12, trimMat, L / 2 + 0.08, BASE_Y + 1.0, -0.58))
  root.add(box(0.16, 2.0, 0.12, trimMat, L / 2 + 0.08, BASE_Y + 1.0, 0.58))
  root.add(box(0.16, 0.14, 1.28, trimMat, L / 2 + 0.08, BASE_Y + 1.98, 0))
  root.add(box(0.5, 0.18, 1.5, concrete, L / 2 + 0.3, 0.09, 0))
  const doorGlow = box(0.05, 1.5, 0.08, glassMat, L / 2 + 0.13, BASE_Y + 1.0, 0.32)
  root.add(doorGlow)
  const doorAnchor = new THREE.Object3D()
  doorAnchor.position.set(L / 2 + 0.4, 1.4, 0)
  root.add(doorAnchor)
  anchors.door = doorAnchor

  // Lit windows on both curved sides, seated on the arc.
  const glowGroup = new THREE.Group()
  for (const sideZ of [1, -1]) {
    for (const x of [-1.5, 0, 1.5]) {
      const y = BASE_Y + 1.25
      const z = sideZ * Math.sqrt(Math.max(0.1, R * R - 1.25 * 1.25))
      const win = box(0.85, 0.62, 0.1, glassMat, x, y, z + sideZ * 0.04)
      win.rotation.x = sideZ * -0.12
      glowGroup.add(win)
      const frame = box(0.98, 0.75, 0.06, trimMat, x, y, z)
      frame.rotation.x = sideZ * -0.12
      // Frame behind glass: add first then glass renders on top.
      root.add(frame)
      root.add(win)
    }
  }
  root.add(glowGroup)
  anchors.glow = glowGroup

  // Solar array on the sun-facing roof slope.
  const panelCount = tier >= 2 ? 4 : 3
  for (let i = 0; i < panelCount; i++) {
    const px = -1.5 + i * 1.0
    const panel = new THREE.Group()
    panel.add(box(0.92, 0.06, 1.5, panelMat, 0, 0, 0))
    panel.add(box(1.0, 0.05, 0.08, panelFrame, 0, 0.02, -0.75))
    panel.add(box(1.0, 0.05, 0.08, panelFrame, 0, 0.02, 0.75))
    panel.position.set(px, BASE_Y + R + 0.12, 0.35)
    panel.rotation.x = -0.42
    root.add(panel)
  }

  // Roof vents + antenna with beacon.
  for (const vx of [-2.1, 2.1]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 14), trimMat)
    vent.position.set(vx, BASE_Y + R + 0.2, -0.9)
    vent.castShadow = true
    root.add(vent)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14), trimMat)
    cap.position.set(vx, BASE_Y + R + 0.48, -0.9)
    root.add(cap)
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.4 + tier * 0.3, 8), trimMat)
  antenna.position.set(-L / 2 + 0.5, BASE_Y + R + 1.1, 0)
  root.add(antenna)
  const beaconMat = mats.standard({ color: 0x330000, emissive: new THREE.Color(p.neonPink), emissiveIntensity: 2.4 })
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), beaconMat)
  beacon.position.set(-L / 2 + 0.5, BASE_Y + R + 2.35 + tier * 0.3, 0)
  root.add(beacon)
  anchors.beacon = beacon

  // Side utility box + pipe run.
  root.add(box(0.9, 1.1, 0.7, mats.colored(p.metal, { roughness: 0.6, metalness: 0.5 }), -L / 2 - 0.35, 0.55, 1.4))
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 10), trimMat)
  pipe.rotation.z = Math.PI / 2
  pipe.position.set(0.4, 0.72, -2.25)
  root.add(pipe)

  // Tier III adds a second equipment module.
  if (tier >= 3) {
    root.add(box(1.6, 1.2, 1.4, mats.colored(p.teal, { roughness: 0.5, metalness: 0.4 }), L / 2 + 0.9, 0.6, -1.4))
    root.add(box(1.7, 0.12, 1.5, trimMat, L / 2 + 0.9, 1.26, -1.4))
  }

  shadowed(root)

  return {
    root,
    anchors,
    update: (_dt, t) => {
      const pulse = 1.6 + Math.sin(t * 2.4 + desc.seed) * 0.5
      beaconMat.emissiveIntensity = pulse
    },
  }
}

registerModel('building:habitat', habitatFactory)
