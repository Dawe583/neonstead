/**
 * L01 Terrain layer — chunked high-detail ground for the 2.5D client.
 *
 * The 320×256 tile world is split into 10×8 chunks of 32×32 units. Each
 * chunk is a relief mesh (y = 0, matching the Engine3D ground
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

  // The perimeter stays at ground level at both resolutions, so a change
  // of detail on one side of a chunk boundary cannot expose a crack.
  const segments = deps.quality === 'low' ? 32 : deps.quality === 'balanced' ? 64 : 128
  const relief = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments)
  const positions = relief.getAttribute('position')
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i)
    const edge = Math.min(1, CHUNK_SIZE/2 - Math.max(Math.abs(x), Math.abs(y)))
    const ridges = Math.sin(2.1*x + Math.sin(y*1.7)) * Math.cos(1.2*y - .8*x)
    positions.setZ(i, edge * (.023*ridges + .009*Math.sin(6*x + 4*y)))
  }
  relief.computeVertexNormals()
  const chunkGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 1, 1)
  chunkGeometry.name = 'terrain-chunk-plane'

  const meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = []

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

  // One shared scan for the whole world. Keep the procedural surface
  // until each image is decoded, including when playing offline.
  const scans: THREE.Texture[] = []
  let disposed = false
  if (deps.quality !== 'low') {
    const loader = new THREE.TextureLoader()
    for (const channel of ['nor_gl', 'arm']) {
      const scan = loader.load(`./assets/terrain/${channel}.jpg`, texture => {
        if (disposed) return
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.repeat.set(3, 3)
        texture.anisotropy = 4
        for (const { material } of meshes) {
          if (channel === 'nor_gl') {
            material.bumpMap = null
            material.normalMap = texture
            material.normalScale.setScalar(.42)
          } else {
            material.aoMap = material.roughnessMap = texture
            material.aoMapIntensity = .65
          }
          material.needsUpdate = true
        }
      })
      scans.push(scan)
    }
  }

  return {
    group,
    update(_dt, _time, snap) {
      const wet = snap.weather === 'neon-rain' ? snap.intensity ?? 0 : 0
      for (const mesh of meshes) {
        const dx = mesh.position.x - snap.player.px / 16
        const dz = mesh.position.z - snap.player.py / 16
        mesh.geometry = dx*dx + dz*dz < 42*42 ? relief : chunkGeometry
        mesh.material.roughness = .97 - .63*wet
        mesh.material.color.setScalar(1 - .25*wet)
      }
    },
    dispose() {
      disposed = true
      for (const scan of scans) scan.dispose()
      relief.dispose()
      chunkGeometry.dispose()
      for (const mesh of meshes) group.remove(mesh)
      meshes.length = 0
    },
  }
}
