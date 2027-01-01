/**
 * createRailLayer — the Glassline maglev track as real 3D geometry.
 *
 * Along the data-driven centre line (railPath.ts) this builds:
 *  - a raised ballast embankment prism with sloped shoulders (the old art's
 *    "raised 2.75D ballast bed" / RAIL_BED),
 *  - a ballast cap, instanced sleepers, twin steel rails and a cyan guide
 *    strip + rim strips,
 *  - square guideway junction blocks at the two right-angle corners,
 *  - end sills at the two line termini,
 *  - the colony station's track-side platform EDGE (coping + tactile strip +
 *    edge lights). The station building itself is L08's.
 *
 * The line is at grade on the flat colony map; the only grade-separated
 * structure in the source data is the Hollow Viaduct road bridge OVER the
 * rail (expedition site `viaduct`, owned by the expedition-site lane), so no
 * rail viaduct is fabricated here. The embankment is the elevated segment.
 */
import * as THREE from 'three'
import type { LayerDeps, WorldLayer } from '../../contracts'
import {
  CAP_TOP_Y,
  COLONY_STATION_U,
  RAIL_CENTER_Y,
  SLEEPER_Y,
  TRACK,
  buildRailPath,
  type RailSegment,
} from './railPath'

export interface RailLayerOptions {
  /** Build the colony station platform edge (default true). */
  stationEdges?: boolean
}

export interface RailLayer extends WorldLayer {
  /** Centre-line path the geometry was built from. */
  path: ReturnType<typeof buildRailPath>
  /** Shared cyan guide/rim material; orchestrator may dim it when unpowered. */
  glowMaterial: THREE.MeshStandardMaterial
  /** Whether the Glassline is powered (cyan guide glow on). Defaults true. */
  readonly powered: boolean
  /** Toggle the powered guide/rim glow from live maglev state. */
  setPowered: (powered: boolean) => void
}

/** Trapezoid embankment prism: cross-section in (world Z, Y), extruded along X. */
function embankmentGeometry(length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const wb = TRACK.bedBottomW / 2
  const wt = TRACK.bedTopW / 2
  const h = TRACK.embankmentH
  // Shape X becomes world Z after the rotateY below; shape Y is world Y.
  shape.moveTo(-wb, 0)
  shape.lineTo(wb, 0)
  shape.lineTo(wt, h)
  shape.lineTo(-wt, h)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 1 })
  // Extrusion runs along geometry +Z; centre it, then map +Z -> world +X and
  // shape +X -> world -Z (symmetric section, so the sign flip is harmless).
  geo.translate(0, 0, -length / 2)
  geo.rotateY(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function trackBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** True when a segment endpoint is shared with another segment (a corner). */
function isJunctionNode(
  seg: RailSegment,
  which: 0 | 1,
  segments: RailSegment[],
): boolean {
  const x = which === 0 ? seg.ux0 : seg.ux1
  const z = which === 0 ? seg.uz0 : seg.uz1
  return segments.some(other => {
    if (other.id === seg.id) return false
    const near = (ax: number, az: number) => Math.hypot(ax - x, az - z) < 0.02
    return near(other.ux0, other.uz0) || near(other.ux1, other.uz1)
  })
}

/**
 * Build one straight track run inside a segment group whose origin is the
 * segment midpoint and whose local +X follows the run heading.
 */
function buildSegmentTrack(
  seg: RailSegment,
  segments: RailSegment[],
  mats: LayerDeps['materials'],
  glowMat: THREE.MeshStandardMaterial,
  sleeperGeo: THREE.BoxGeometry,
  sleeperMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group()
  group.name = `transport-rail-segment-${seg.id}`
  group.position.set(seg.midU.x, 0, seg.midU.z)
  // Local +X must map to the heading direction (cos h, 0, sin h): rot.y = -h.
  group.rotation.y = -seg.heading

  const junctionA = isJunctionNode(seg, 0, segments)
  const junctionB = isJunctionNode(seg, 1, segments)
  const insetA = junctionA ? JUNCTION_INSET : 0
  const insetB = junctionB ? JUNCTION_INSET : 0
  const localStart = -seg.lengthU / 2 + insetA
  const localEnd = seg.lengthU / 2 - insetB
  const span = Math.max(0.1, localEnd - localStart)
  const center = (localStart + localEnd) / 2

  const ballastMat = mats.colored(0x4a3f52, { roughness: 0.96, metalness: 0.02 })
  const capMat = mats.colored(0x5b4e63, { roughness: 0.92, metalness: 0.04 })
  const railMat = mats.colored(0xaab6c6, { roughness: 0.26, metalness: 0.92 })

  // Raised embankment + cap.
  const embankment = new THREE.Mesh(embankmentGeometry(span), ballastMat)
  embankment.position.x = center
  embankment.castShadow = true
  embankment.receiveShadow = true
  group.add(embankment)
  group.add(trackBox(span, TRACK.capH, TRACK.capW, capMat, center, TRACK.embankmentH + TRACK.capH / 2, 0))

  // Cyan rim strips along both cap shoulders (the old powered rim glow).
  for (const side of [-1, 1]) {
    group.add(trackBox(
      span, 0.022, 0.035, glowMat,
      center, CAP_TOP_Y + 0.012, side * (TRACK.capW / 2 - 0.06),
    ))
  }

  // Instanced sleepers across the run.
  const sleeperCount = Math.max(1, Math.floor((span - 0.4) / TRACK.sleeperSpacing) + 1)
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount)
  sleepers.castShadow = true
  sleepers.receiveShadow = true
  const dummy = new THREE.Object3D()
  for (let i = 0; i < sleeperCount; i++) {
    const x = localStart + 0.28 + i * TRACK.sleeperSpacing
    dummy.position.set(x, SLEEPER_Y, 0)
    dummy.rotation.set(0, 0, 0)
    dummy.updateMatrix()
    sleepers.setMatrixAt(i, dummy.matrix)
  }
  sleepers.instanceMatrix.needsUpdate = true
  group.add(sleepers)

  // Twin steel rails.
  for (const side of [-1, 1]) {
    group.add(trackBox(
      span, TRACK.railH, TRACK.railW, railMat,
      center, RAIL_CENTER_Y, side * TRACK.gauge / 2,
    ))
  }

  // Central cyan guide strip between the rails.
  group.add(trackBox(
    span, TRACK.guideH, TRACK.guideW, glowMat,
    center, CAP_TOP_Y + TRACK.sleeperH + TRACK.guideH / 2 + 0.005, 0,
  ))

  // End sill / parapet at a free line terminus (junction ends get a shared
  // block). Thin along the track, wide across the bed, outer face flush.
  if (!junctionA) {
    group.add(trackBox(0.34, 0.5, TRACK.capW + 0.28, capMat, -seg.lengthU / 2 + 0.17, 0.25, 0))
  }
  if (!junctionB) {
    group.add(trackBox(0.34, 0.5, TRACK.capW + 0.28, capMat, seg.lengthU / 2 - 0.17, 0.25, 0))
  }

  return group
}

/** Distance a run's bed stops short of a shared corner node. */
const JUNCTION_INSET = 0.95

/** Square guideway junction block at a right-angle corner. */
function buildJunctionBlock(x: number, z: number, mats: LayerDeps['materials']): THREE.Group {
  const g = new THREE.Group()
  g.name = 'transport-rail-junction'
  g.position.set(x, 0, z)
  const baseMat = mats.colored(0x4a3f52, { roughness: 0.96 })
  const capMat = mats.colored(0x5b4e63, { roughness: 0.92 })
  const hubMat = mats.colored(0x39415a, { roughness: 0.45, metalness: 0.7 })
  g.add(trackBox(2.1, TRACK.embankmentH, 2.1, baseMat, 0, TRACK.embankmentH / 2, 0))
  g.add(trackBox(1.9, TRACK.capH, 1.9, capMat, 0, TRACK.embankmentH + TRACK.capH / 2, 0))
  // Rotated diamond guide plate + central switch hub.
  const plate = trackBox(1.15, 0.06, 1.15, hubMat, 0, CAP_TOP_Y + 0.03, 0)
  plate.rotation.y = Math.PI / 4
  g.add(plate)
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.16, 16), hubMat)
  hub.position.y = CAP_TOP_Y + 0.12
  hub.castShadow = true
  g.add(hub)
  return g
}

/**
 * Colony station track-side platform edge: coping beam, tactile warning
 * strip and small cyan edge lamps. Sits on the south side of the row-31
 * track, between the rails and the L08 station building at tile (34,32).
 */
function buildStationEdge(mats: LayerDeps['materials'], glowMat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  g.name = 'transport-station-platform-edge'
  g.position.set(COLONY_STATION_U.x, 0, COLONY_STATION_U.z)
  const concrete = mats.colored(0x8a8175, { roughness: 0.9 })
  const coping = mats.colored(0xa79c8c, { roughness: 0.82 })
  const tactile = mats.colored(0xe7b14c, { roughness: 0.7, metalness: 0.1 })
  const length = 5.6
  // Edge wall / coping beam (track side is local -Z? rail runs along X and
  // the station lies south = +Z, so the platform edge is on +Z).
  g.add(trackBox(length, 0.62, 0.5, concrete, 0, 0.31, 1.02))
  g.add(trackBox(length + 0.12, 0.1, 0.6, coping, 0, 0.67, 1.02))
  // Tactile warning strip just behind the coping.
  g.add(trackBox(length - 0.3, 0.035, 0.2, tactile, 0, 0.735, 0.86))
  // Tactile bumps as one instanced mesh.
  const bumpGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.025, 8)
  const bumps = new THREE.InstancedMesh(bumpGeo, tactile, 24)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 24; i++) {
    const bx = -length / 2 + 0.35 + (i % 12) * ((length - 0.7) / 11)
    const bz = 0.86 + (i < 12 ? -0.045 : 0.045)
    dummy.position.set(bx, 0.765, bz)
    dummy.updateMatrix()
    bumps.setMatrixAt(i, dummy.matrix)
  }
  bumps.instanceMatrix.needsUpdate = true
  bumps.castShadow = true
  g.add(bumps)
  // Edge lamps along the coping.
  for (let i = 0; i < 5; i++) {
    const lx = -length / 2 + 0.5 + i * ((length - 1) / 4)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glowMat)
    lamp.position.set(lx, 0.78, 0.74)
    g.add(lamp)
  }
  return g
}

/** Create the Glassline rail layer. */
export function createRailLayer(deps: LayerDeps, options: RailLayerOptions = {}): RailLayer {
  const path = buildRailPath()
  const group = new THREE.Group()
  group.name = 'transport-rail-layer'

  const glowMaterial = deps.materials.standard({
    color: 0x0e3a44,
    emissive: new THREE.Color(0x67e8f9),
    emissiveIntensity: 1.1,
    roughness: 0.4,
    metalness: 0.1,
  })

  // Shared sleeper geometry/material across every run.
  const sleeperGeo = new THREE.BoxGeometry(TRACK.sleeperD, TRACK.sleeperH, TRACK.sleeperW)
  const sleeperMat = deps.materials.colored(0x38303f, { roughness: 0.95 })

  for (const seg of path.segments) {
    group.add(buildSegmentTrack(seg, path.segments, deps.materials, glowMaterial, sleeperGeo, sleeperMat))
  }

  // Junction blocks at shared corner nodes (deduplicated).
  const seen = new Set<string>()
  for (const seg of path.segments) {
    for (const [ux, uz] of [[seg.ux0, seg.uz0], [seg.ux1, seg.uz1]] as const) {
      const key = `${ux.toFixed(2)},${uz.toFixed(2)}`
      if (seen.has(key)) continue
      const shared = path.segments.some(other =>
        other.id !== seg.id &&
        (Math.hypot(other.ux0 - ux, other.uz0 - uz) < 0.02 ||
          Math.hypot(other.ux1 - ux, other.uz1 - uz) < 0.02))
      if (shared) {
        seen.add(key)
        group.add(buildJunctionBlock(ux, uz, deps.materials))
      }
    }
  }

  if (options.stationEdges !== false) {
    group.add(buildStationEdge(deps.materials, glowMaterial))
  }

  let powered = true

  return {
    group,
    path,
    glowMaterial,
    get powered() {
      return powered
    },
    setPowered(on: boolean) {
      powered = on
    },
    update: (_dt, time) => {
      // Powered line breathes gently; an unpowered Glassline keeps its dark
      // guide strips but no cyan emission (matches the baked 2D rail, whose
      // cyan rim only renders when the maglev station is live).
      glowMaterial.emissiveIntensity = powered ? 0.95 + Math.sin(time * 2.1) * 0.25 : 0
    },
    dispose: () => {
      group.traverse(o => {
        if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
          o.geometry.dispose()
        }
      })
    },
  }
}
