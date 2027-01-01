import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { INTERIORS, ROOM_EXIT, type InteriorId, type Furnishing } from '../data/interiors'

/** One cutaway set at a time. Floor coordinates share the collision grid. */
export function buildRoom(id: InteriorId) {
  const group = new THREE.Group()
  group.name = 'room:' + id
  const { palette: p, stations, furnishings } = INTERIORS[id]
  const surfaces = new Map<string, THREE.MeshStandardMaterial>()
  function surface(color: number, glow = false) {
    const key = color + ':' + glow
    if (!surfaces.has(key))
      surfaces.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.66,
          metalness: color === p.trim ? 0.42 : 0.08,
          emissive: glow ? color : 0,
          emissiveIntensity: 1.5,
        }),
      )
    return surfaces.get(key)!
  }
  function place(geometry: THREE.BufferGeometry, color: number, x: number, z: number, y: number, glow = false) {
    const mesh = new THREE.Mesh(geometry, surface(color, glow))
    mesh.position.set(x / 16, y / 16, z / 16)
    mesh.castShadow = !glow
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  function box(x: number, z: number, y: number, w: number, d: number, h: number, color: number, glow = false) {
    return place(new RoundedBoxGeometry(w / 16, h / 16, d / 16, 2, 0.055), color, x, z, y, glow)
  }
  const iron = 0x263344,
    light = 0xffd695
  box(128, 101, -3, 244, 154, 5, iron)
  for (let i = 0; i < 15; i++) box(128, 31 + i * 10, -1, 240, 9.95, 2, p.floor)
  box(128, 29, 22, 242, 5, 45, p.wall)
  box(9, 102, 22, 5, 150, 45, p.wall)
  for (let i = 0; i < 6; i++) {
    box(20 + i * 43, 32, 22, 4, 4, 46, p.trim)
    box(12, 37 + i * 26, 22, 4, 4, 46, p.trim)
  }
  box(128, 33, 40, 230, 2, 1.3, light, true)
  box(13, 101, 40, 2, 132, 1.3, p.accent, true)
  for (const f of furnishings as Furnishing[]) {
    const { w, h, kind } = f
    const x = f.x + w / 2,
      z = f.y + h / 2
    const color = f.color ?? p.trim
    if (kind === 'tank' || kind === 'barrel' || kind === 'plant' || kind === 'bell') {
      const r = Math.min(w, h) * 0.47,
        height = kind === 'tank' ? 33 : 14
      for (const y of [height / 2, 2, height - 2]) {
        const band = y !== height / 2
        place(
          new THREE.CylinderGeometry(r / 16, r / 16, (band ? 1.8 : height) / 16, 32),
          band ? iron : color,
          x,
          z,
          y,
        )
      }
      if (kind === 'plant')
        for (let i = 0; i < 9; i++) {
          const leaf = place(
            new THREE.SphereGeometry(0.35, 16, 12),
            i % 2 ? 0x438962 : 0x79af73,
            x + 4 * Math.sin(i),
            z + 4 * Math.cos(i),
            18 + (i % 3),
          )
          leaf.scale.set(0.4, 1.6, 0.38)
          leaf.rotation.z = Math.sin(i)
        }
      continue
    }
    const tall = kind === 'shelf' || kind === 'coldBox' || kind === 'shutter' || kind === 'chalkboard'
    const height = tall ? 32 : kind === 'bed' ? 8 : 13
    box(x, z, height / 2, w - 1, h - 1, height, iron)
    box(x, z, height, w, h, 3, color)
    if (kind === 'bed') {
      box(x, z, height + 3, w - 2, h - 2, 5, color)
      box(x, z - h * 0.3, height + 6, w * 0.75, 8, 4, 0xffebce)
    } else if (kind === 'plot' || kind === 'bedCrop') {
      for (let i = -1; i <= 1; i++) box(x + i * w * 0.28, z, height + 3, w * 0.19, h - 3, 5, 0x70a452)
    } else if (tall) {
      for (const y of [8, 17, 26]) box(x, z + h / 2, y, w - 2, 1, 6, p.wall)
    } else if (['console', 'scope', 'forge', 'stove'].includes(kind)) {
      box(x, z, height + 5, w * 0.8, h * 0.65, 9, p.trim)
      box(x, z, height + 10, w * 0.65, h * 0.5, 1, kind === 'forge' ? 0xff8045 : 0x73dfdf, true)
    } else {
      for (const side of [-1, 1]) box(x + side * w * 0.38, z, height * 0.5, 2, h, height, p.trim)
    }
  }
  for (const s of stations) {
    place(new THREE.RingGeometry(0.24, 0.31, 32), p.accent, s.x, s.y, 0.5, true).rotation.x = -Math.PI / 2
  }
  box(ROOM_EXIT.x, ROOM_EXIT.y, 0.5, 20, 3, 1, 0x74efd0, true)
  const lamp = new THREE.PointLight(light, 22, 13, 2)
  lamp.position.set(8, 4, 6)
  group.add(lamp)
  return {
    id,
    group,
    dispose() {
      group.removeFromParent()
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
      surfaces.forEach((m) => m.dispose())
    },
  }
}
