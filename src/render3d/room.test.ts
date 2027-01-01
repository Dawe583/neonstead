import { expect, it } from 'vitest'
import * as THREE from 'three'
import { INTERIORS, interiorIds } from '../data/interiors'
import { buildRoom } from './room'
import { createDistricts } from './districts'
import { MaterialLibrary } from './core/MaterialLibrary'
import { blocks } from '../data/world'

it.each(interiorIds)('renders stations and releases the %s cutaway', (id) => {
  const room = buildRoom(id)
  const scene = new THREE.Scene()
  scene.add(room.group)
  const markers = room.group.children.filter(
    (o) => o instanceof THREE.Mesh && o.geometry instanceof THREE.RingGeometry,
  )
  expect(markers.map((m) => [m.position.x * 16, m.position.z * 16])).toEqual(
    INTERIORS[id].stations.map((s) => [s.x, s.y]),
  )
  room.dispose()
  expect(scene.children).toHaveLength(0)
})

it('renders each blocked district footprint at its world location', () => {
  const materials = new MaterialLibrary()
  const layer = createDistricts({ materials, quality: 'low' })
  const matrix = new THREE.Matrix4()
  const centers = new Set<string>()
  for (const mesh of layer.group.children) {
    if (!(mesh instanceof THREE.InstancedMesh) || mesh.name !== 'wall') continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      centers.add([matrix.elements[12] + mesh.position.x, matrix.elements[14] + mesh.position.z].join())
    }
  }
  expect(blocks().filter((b) => !centers.has([b.x + b.w / 2, b.y + b.h / 2].join()))).toEqual([])
  layer.dispose?.()
  materials.dispose()
})
