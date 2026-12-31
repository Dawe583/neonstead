/**
 * L01 Terrain layer — chunked high-detail ground for the 2.5D client.
 *
 * The 320×256 tile world is split into 10×8 chunks of 32×32 units. Each
 * chunk is one flat PlaneGeometry (y = 0, matching the Engine3D ground
 * pick plane and building pad bottoms) with a deterministically baked
 * 512² CanvasTexture (256² on the low quality tier): blended zone biomes,
 * road network with curbs/dashes, and baked decal detail.
 *
 * Geometry is shared across chunks; every chunk owns one baked map/material
 * through the shared MaterialLibrary (so world disposal releases all GPU
 * textures/materials). No buildings, props, water geometry or lights live
 * here — those belong to their own lanes.
 */
import * as THREE from 'three'
import type { LayerDeps, WorldLayer } from '../contracts'
import { paintChunk, paintDetailCanvas } from './paintTerrain'
import {
  CHUNK_SIZE,
  allChunkCoords,
  chunkKey,
} from './terrainMath'

/** How many times the shared micro-detail tile repeats across one chunk. */
const DETAIL_REPEAT = 10

/** Texture edge per quality tier. High/balanced keep the 512+ detail bar. */
function textureSizeForQuality(quality: LayerDeps['quality']): number {
  if (quality === 'low') return 256
  return 512
}

/** Decal/effect density per quality tier (texture resolution stays crisp). */
function detailForQuality(quality: LayerDeps['quality']): number {
  if (quality === 'low') return 0.6
  if (quality === 'balanced') return 0.85
  return 1
}

export function createTerrainLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'terrain-layer'

  const texSize = textureSizeForQuality(deps.quality)
  const detail = detailForQuality(deps.quality)

  // Shared tileable micro-relief (grit/pebbles) used as the bump map by
  // every chunk: crisp close-range surface response at one texture's cost.
  const detailTexture = deps.materials.canvasTexture(
    512,
    (ctx, size) => paintDetailCanvas(ctx, size),
    { srgb: false, repeat: [DETAIL_REPEAT, DETAIL_REPEAT] },
  )
  detailTexture.name = 'terrain-detail-bump'

  // One shared unit plane; each mesh scales/positions it via its transform.
  const chunkGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 1, 1)
  chunkGeometry.name = 'terrain-chunk-plane'

  const meshes: THREE.Mesh[] = []

  for (const { cx, cz } of allChunkCoords()) {
    const key = chunkKey(cx, cz)
    const texture = deps.materials.canvasTexture(
      texSize,
      (ctx, size) => {
        paintChunk(ctx, cx, cz, { texSize: size, detail })
      },
      { wrap: false },
    )
    texture.name = `terrain-map-${key}`

    const material = deps.materials.standard({
      map: texture,
      bumpMap: detailTexture,
      bumpScale: 0.06,
      roughness: 0.97,
      metalness: 0,
    })
    material.name = `terrain-mat-${key}`

    const mesh = new THREE.Mesh(chunkGeometry, material)
    mesh.name = `terrain-chunk-${key}`
    // PlaneGeometry lies in XY; rotate so its +Y edge (canvas top, painted
    // for the north/low-ty edge) maps to -Z. See terrain coordinate rule.
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(
      cx * CHUNK_SIZE + CHUNK_SIZE / 2,
      0,
      cz * CHUNK_SIZE + CHUNK_SIZE / 2,
    )
    mesh.receiveShadow = true
    mesh.castShadow = false
    group.add(mesh)
    meshes.push(mesh)
  }

  return {
    group,
    // Terrain is static: no per-frame work.
    dispose() {
      // Textures/materials are tracked + disposed by MaterialLibrary; only
      // the shared geometry is owned directly by this layer.
      chunkGeometry.dispose()
      for (const mesh of meshes) group.remove(mesh)
      meshes.length = 0
    },
  }
}
