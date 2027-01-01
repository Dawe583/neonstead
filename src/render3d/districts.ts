import * as THREE from 'three'
import { blocks, decoration, HEIGHT, WIDTH, type Zone } from '../data/world'
import type { LayerDeps, WorldLayer } from './contracts'

const siding: Record<Zone, number> = {
  flats: 0xbb7757,
  ruins: 0x746570,
  canopy: 0x587568,
  dunes: 0xd89a62,
  coast: 0x64879a,
  strand: 0x96a79e,
}

/** Batch the exact simulation footprints by 16-tile sector and material.
 * Distant sectors only draw silhouettes. The set dressing shares geometry.
 */
export function createDistricts({ materials, quality }: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'frontier-districts'
  const shapes = {
    wall: new THREE.BoxGeometry(),
    detail: new THREE.BoxGeometry(),
    light: new THREE.BoxGeometry(),
    foliage: new THREE.IcosahedronGeometry(0.5, 1),
  }
  const surfaces = {
    wall: materials.standard({ roughness: 0.83 }),
    detail: materials.standard({ roughness: 0.42, metalness: 0.48 }),
    light: materials.standard({ emissive: 0xffb875, emissiveIntensity: 0.75 }),
    foliage: materials.standard({ roughness: 0.96 }),
  }
  type Kind = keyof typeof shapes
  type Part = { matrix: THREE.Matrix4; tint: THREE.Color }
  const batches = new Map<string, { x: number; z: number; kind: Kind; parts: Part[] }>()
  const tmp = new THREE.Object3D()
  function part(
    kind: Kind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    slope = 0,
  ) {
    const sx = Math.floor(x / 16) * 16 + 8,
      sz = Math.floor(z / 16) * 16 + 8
    const key = sx + ':' + sz + ':' + kind
    let batch = batches.get(key)
    if (!batch) {
      batch = { x: sx, z: sz, kind, parts: [] }
      batches.set(key, batch)
    }
    tmp.position.set(x - sx, y, z - sz)
    tmp.scale.set(w, h, d)
    tmp.rotation.x = slope
    tmp.updateMatrix()
    batch.parts.push({ matrix: tmp.matrix.clone(), tint: new THREE.Color(color) })
  }
  const steel = 0x303d50,
    trim = 0x99897a
  for (const b of blocks()) {
    const x = b.x + b.w / 2,
      z = b.y + b.h / 2,
      height = 1.6 + b.v * 0.41
    const front = z + ((b.face === 'up' ? -1 : 1) * b.h) / 2
    part('wall', x, height / 2, z, b.w - 0.1, height, b.h - 0.1, siding[b.zone])
    part('wall', x, height, z, b.w + 0.06, 0.18, b.h + 0.06, steel)
    part('detail', x, height + 0.11, z, b.w - 0.28, 0.12, b.h - 0.28, trim)
    part('detail', x, 0.65, front, 0.7, 1.3, 0.16, steel)
    part('light', x, 1.42, front, 0.72, 0.07, 0.18, 0xffd69a)
    for (const side of [-1, 1]) {
      const wx = x + side * b.w * 0.31
      part('detail', wx, 1, front, 0.69, 0.66, 0.14, steel)
      part('light', wx, 1, front, 0.54, 0.42, 0.16, 0xffdfac)
      part('detail', x + side * (b.w / 2 - 0.13), height / 2, z, 0.17, height, b.h, steel)
    }
    if (b.v % 2 === 0) {
      part('detail', x, height + 0.34, z, b.w * 0.65, 0.1, 1.1, 0x243b59, -0.23)
      for (let i = -1; i <= 1; i++)
        part('detail', x + i * b.w * 0.22, height + 0.4, z, 0.04, 0.05, 1.1, trim, -0.23)
    } else {
      part('detail', x + 0.6, height + 0.39, z, 0.82, 0.59, 0.78, steel)
      for (let i = 0; i < 4; i++) part('detail', x + 0.6, height + 0.7, z - 0.26 + i * 0.17, 0.7, 0.04, 0.06, trim)
    }
  }
  for (let j = 0; j < HEIGHT; j++)
    for (let i = 0; i < WIDTH; i++) {
      const kind = decoration(i, j),
        x = i + 0.5,
        z = j + 0.5
      if (kind === 'tree') {
        const h = 1.6 + ((i * 17 + j * 31) % 11) * 0.09
        part('wall', x, h * 0.38, z, 0.23, h * 0.76, 0.23, 0x64463b)
        part('foliage', x, h * 0.78, z, 1.62, h * 0.78, 1.55, 0x306657)
        part('foliage', x - 0.19, h, z + 0.1, 1.16, h * 0.61, 1.12, 0x589970)
      } else if (kind === 'solar' || kind === 'console') {
        part('wall', x, 0.45, z, 0.48, 0.9, 0.42, steel)
        part('wall', x, 1, z, kind === 'solar' ? 1.5 : 0.83, 0.13, 0.86, 0x213c55, -0.48)
        part('light', x, 0.88, z + 0.36, 0.66, 0.045, 0.06, 0x96ffde)
      }
    }
  const draws = Array.from(batches.values(), ({ x, z, kind, parts }) => {
    const mesh = new THREE.InstancedMesh(shapes[kind], surfaces[kind], parts.length)
    mesh.position.set(x, 0, z)
    mesh.castShadow = kind === 'wall' || kind === 'foliage'
    mesh.receiveShadow = true
    mesh.name = kind
    parts.forEach(({ matrix, tint }, index) => {
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, tint)
    })
    mesh.computeBoundingSphere()
    group.add(mesh)
    return mesh
  })
  batches.clear()
  return {
    group,
    update(_, __, snap) {
      const x = snap.player.px / 16,
        z = snap.player.py / 16
      for (const mesh of draws) {
        const detail = mesh.name === 'detail' || mesh.name === 'light'
        const limit = detail ? (quality === 'low' ? 30 : 46) : 78
        mesh.visible = (mesh.position.x - x) ** 2 + (mesh.position.z - z) ** 2 < limit ** 2
      }
    },
    dispose() {
      draws.forEach((m) => m.dispose())
      Object.values(shapes).forEach((g) => g.dispose())
      group.clear()
    },
  }
}
