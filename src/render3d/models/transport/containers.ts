/**
 * Freight containers — three rail-yard variants registered as
 * `transport:container`:
 *  - `cargo`:   corrugated steel box with corner castings and double doors,
 *  - `tank`:    framed liquid tank with bands, hatch and valve,
 *  - `reefer`:  insulated refrigerated box with an end refrigeration unit.
 *
 * All geometry, no canvas textures (the focused test suite runs in the node
 * environment without a 2D canvas). Colours echo the rail-age freight yard
 * described around the Glassline switchtower.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory } from '../../contracts'

export const CONTAINER_VARIANTS = ['cargo', 'tank', 'reefer'] as const
export type ContainerVariant = (typeof CONTAINER_VARIANTS)[number]

export interface ContainerDesc {
  variant?: string
  seed?: number
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Eight ISO-style corner castings. */
function addCornerCastings(root: THREE.Group, l: number, h: number, w: number, mat: THREE.Material): void {
  for (const sx of [-1, 1]) {
    for (const sy of [0, 1]) {
      for (const sz of [-1, 1]) {
        root.add(box(
          0.16, 0.16, 0.16, mat,
          sx * (l / 2 - 0.02),
          sy === 0 ? 0.1 : h - 0.1,
          sz * (w / 2 - 0.02),
        ))
      }
    }
  }
}

/** Double cargo doors with locking bars at the +X end. */
function addDoors(root: THREE.Group, l: number, h: number, w: number, mats: ModelContext['materials']): void {
  const doorMat = mats.colored(0x33293a, { roughness: 0.6, metalness: 0.55 })
  const barMat = mats.colored(0xb9c2cf, { roughness: 0.3, metalness: 0.9 })
  const doorH = h * 0.86
  const doorW = w / 2 - 0.08
  for (const side of [-1, 1]) {
    const panel = box(0.07, doorH, doorW, doorMat, l / 2 + 0.02, h / 2, side * (w / 4))
    root.add(panel)
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, doorH * 0.92, 8), barMat)
    bar.position.set(l / 2 + 0.07, h / 2, side * (w / 4) + side * doorW * 0.28)
    bar.castShadow = true
    root.add(bar)
    const handle = box(0.05, 0.12, 0.05, barMat, l / 2 + 0.09, h * 0.52, side * (w / 4) - side * 0.12)
    root.add(handle)
  }
}

function buildCargo(ctx: ModelContext): THREE.Group {
  const mats = ctx.materials
  const root = new THREE.Group()
  const L = 2.6
  const H = 1.18
  const W = 1.12
  const bodyMat = mats.colored(0xb0603f, { roughness: 0.62, metalness: 0.35 })
  const ribMat = mats.colored(0x8f4a30, { roughness: 0.66, metalness: 0.4 })
  const frameMat = mats.colored(0x4a3a44, { roughness: 0.5, metalness: 0.7 })

  root.add(box(L, H, W, bodyMat, 0, H / 2, 0))
  // Corrugation ribs on both long sides.
  const ribCount = 12
  for (let i = 0; i < ribCount; i++) {
    const x = -L / 2 + 0.22 + i * ((L - 0.44) / (ribCount - 1))
    for (const side of [-1, 1]) {
      root.add(box(0.07, H * 0.92, 0.05, ribMat, x, H / 2, side * (W / 2 + 0.018)))
    }
  }
  // Top / bottom side rails.
  for (const side of [-1, 1]) {
    root.add(box(L + 0.04, 0.1, 0.08, frameMat, 0, H - 0.05, side * (W / 2 + 0.01)))
    root.add(box(L + 0.04, 0.1, 0.08, frameMat, 0, 0.08, side * (W / 2 + 0.01)))
  }
  addCornerCastings(root, L, H, W, frameMat)
  addDoors(root, L, H, W, mats)
  // Faded freight stripe.
  const stripeMat = mats.colored(0xe7b14c, { roughness: 0.6, metalness: 0.2 })
  for (const side of [-1, 1]) {
    root.add(box(L * 0.55, 0.16, 0.03, stripeMat, -0.25, H * 0.62, side * (W / 2 + 0.045)))
  }
  return root
}

function buildTank(ctx: ModelContext): THREE.Group {
  const mats = ctx.materials
  const root = new THREE.Group()
  const L = 2.7
  const H = 1.35
  const W = 1.1
  const frameMat = mats.colored(0x39415a, { roughness: 0.45, metalness: 0.75 })
  const tankMat = mats.colored(0x8fa0b2, { roughness: 0.32, metalness: 0.85 })
  const bandMat = mats.colored(0x5d6b7d, { roughness: 0.4, metalness: 0.85 })

  // Frame rails + end posts.
  for (const side of [-1, 1]) {
    root.add(box(L, 0.12, 0.12, frameMat, 0, 0.16, side * (W / 2 - 0.08)))
    root.add(box(0.12, H, 0.12, frameMat, -L / 2 + 0.06, H / 2, side * (W / 2 - 0.08)))
    root.add(box(0.12, H, 0.12, frameMat, L / 2 - 0.06, H / 2, side * (W / 2 - 0.08)))
  }
  for (const x of [-L / 2 + 0.06, L / 2 - 0.06]) {
    root.add(box(0.12, 0.12, W, frameMat, x, 0.16, 0))
    root.add(box(0.12, 0.12, W, frameMat, x, H - 0.08, 0))
  }
  // Horizontal tank barrel along X.
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, L - 0.34, 28), tankMat)
  tank.rotation.z = Math.PI / 2
  tank.position.y = 0.78
  tank.castShadow = true
  tank.receiveShadow = true
  root.add(tank)
  // Reinforcing bands.
  for (const x of [-0.85, 0, 0.85]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.455, 0.09, 28), bandMat)
    band.rotation.z = Math.PI / 2
    band.position.set(x, 0.78, 0)
    band.castShadow = true
    root.add(band)
  }
  // Top hatch + valve wheel.
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16), bandMat)
  hatch.position.set(0.3, 1.28, 0)
  hatch.castShadow = true
  root.add(hatch)
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), frameMat)
  wheel.rotation.x = Math.PI / 2
  wheel.position.set(0.3, 1.4, 0)
  root.add(wheel)
  // Bottom discharge valve.
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10), bandMat)
  valve.position.set(-0.6, 0.3, 0)
  root.add(valve)
  addCornerCastings(root, L, H, W, frameMat)
  return root
}

function buildReefer(ctx: ModelContext): THREE.Group {
  const mats = ctx.materials
  const root = new THREE.Group()
  const L = 2.7
  const H = 1.24
  const W = 1.14
  const bodyMat = mats.colored(0xd6d0c2, { roughness: 0.58, metalness: 0.18 })
  const trimMat = mats.colored(0x7fa8b8, { roughness: 0.45, metalness: 0.55 })
  const unitMat = mats.colored(0x9aa7b5, { roughness: 0.5, metalness: 0.6 })
  const darkMat = mats.colored(0x2c3346, { roughness: 0.5, metalness: 0.6 })

  root.add(box(L, H, W, bodyMat, 0.1, H / 2, 0))
  // Shallow panel ribs.
  for (let i = 0; i < 6; i++) {
    const x = -L / 2 + 0.5 + i * ((L - 1) / 5)
    for (const side of [-1, 1]) {
      root.add(box(0.05, H * 0.8, 0.035, trimMat, x, H / 2, side * (W / 2 + 0.012)))
    }
  }
  // Cyan refrigeration stripe.
  const stripe = mats.colored(0x67e8f9, { roughness: 0.4, metalness: 0.2, emissive: new THREE.Color(0x155e6b), emissiveIntensity: 0.5 })
  for (const side of [-1, 1]) {
    root.add(box(L * 0.8, 0.12, 0.03, stripe, 0.15, H * 0.72, side * (W / 2 + 0.03)))
  }
  // Refrigeration unit on the -X end.
  root.add(box(0.5, 0.86, W * 0.92, unitMat, -L / 2 - 0.18, 0.72, 0))
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 22), darkMat)
  fan.rotation.z = Math.PI / 2
  fan.position.set(-L / 2 - 0.45, 0.82, 0)
  fan.castShadow = true
  root.add(fan)
  // Fan blades.
  for (let i = 0; i < 3; i++) {
    const blade = box(0.03, 0.05, 0.34, trimMat, -L / 2 - 0.5, 0.82, 0)
    blade.rotation.x = (i * Math.PI) / 3
    root.add(blade)
  }
  // Vent slats.
  for (let i = 0; i < 4; i++) {
    root.add(box(0.04, 0.04, W * 0.6, darkMat, -L / 2 - 0.44, 0.42 + i * 0.1, 0))
  }
  addDoors(root, L - 0.2, H, W, mats)
  addCornerCastings(root, L, H, W, trimMat)
  return root
}

/** Build a freight container of the given variant. */
export function createContainerModel(ctx: ModelContext, variant: ContainerVariant = 'cargo'): BuiltModel {
  const root = variant === 'tank' ? buildTank(ctx) : variant === 'reefer' ? buildReefer(ctx) : buildCargo(ctx)
  root.name = `transport:container:${variant}`

  const label = new THREE.Object3D()
  label.name = 'container-label'
  label.position.set(0, 1.5, 0)
  root.add(label)

  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })

  return {
    root,
    anchors: { label },
    dispose: () => {
      root.traverse(o => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
    },
  }
}

export const containerFactory: ModelFactory<ContainerDesc> = (desc, ctx) => {
  const variant = (CONTAINER_VARIANTS as readonly string[]).includes(desc.variant ?? '')
    ? (desc.variant as ContainerVariant)
    : 'cargo'
  return createContainerModel(ctx, variant)
}

registerModel('transport:container', containerFactory as ModelFactory<Record<string, unknown>>)
