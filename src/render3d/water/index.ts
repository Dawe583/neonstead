/**
 * L02 — Water + coast layer for the Neonstead 3D remake.
 *
 * Owns (all inside `src/render3d/water/**`):
 *  - the Ion Coast / Saltstrand sea surface: one merged, vertex-coloured sheet
 *    over the exact raw water mask (road/causeway tiles left open so the L01
 *    road deck stays visible) plus two open-ocean chunks beyond the south/east
 *    map borders, animated with a scrolling ripple normal map;
 *  - the stratified shore bluff: a real-3D stepped rock/earth profile swept
 *    along every land/sea edge (the successor of the legacy iso "cliff drop
 *    skirt"), low salt scarp on Saltstrand, taller cliff on the Ion Coast;
 *  - a pulsing foam band at the waterline;
 *  - deterministic sun-glint points on deep water;
 *  - causeway pillars under every ring-road segment that crosses water and
 *    slender piles under the shoreSurvey boardwalk.
 *
 * Frame updates touch uniforms / texture offsets only — no per-frame
 * allocation. Pure coast math lives in `coastMath.ts` and is unit-tested
 * without WebGL.
 *
 * Y-level / mount contract (see lane report):
 *  - L01 terrain is a full-coverage flat y = 0 plane (water tiles are painted
 *    as seabed). The visible water sheet therefore sits at WATER_SURFACE_Y
 *    just above it and is translucent so the baked seabed shows through.
 *  - The shore bluff rises ABOVE y = 0; a downward cliff face would be hidden
 *    by the terrain plane over the water tiles. Pillars extend down to
 *    SKIRT_BOTTOM_Y anyway, so they are correct if a later integration cuts
 *    water-tile holes in the terrain.
 *  - Road decks are L01 texture on the y = 0 plane; this layer never paints
 *    road surface and skips water quads on `isRoad` tiles.
 */
import * as THREE from 'three'
import { ZONES, isRoad } from '../../data/world'
import { hash01 } from '../coords'
import type { LayerDeps, WorldLayer } from '../contracts'
import {
  BLUFF_BAND_COUNT,
  FOAM_Y,
  GLINT_Y,
  SKIRT_BOTTOM_Y,
  WATER_SURFACE_Y,
  buildCoastGrid,
  cornerDepth,
  foamPulse,
  shoreBluffProfile,
  type BridgeSupport,
  type CoastGrid,
} from './coastMath'
import { createFoamTexture, createRippleNormalTexture } from './waterTextures'

export {
  buildCoastGrid,
  classifyCoastTile,
  rawWaterTile,
  shoreCurveX,
  approxShoreDistance,
  shoreBluffProfile,
  bluffCrestHeight,
  foamAlpha,
  foamPulse,
  waveValue,
  waveHeight,
  wavePhase,
  WAVE_PERIOD,
  FOAM_PERIOD,
  WATER_SURFACE_Y,
  FOAM_Y,
  GLINT_Y,
  LAND_TOP_Y,
  SKIRT_BOTTOM_Y,
  type CoastGrid,
  type CoastEdge,
  type CoastClass,
  type BridgeSupport,
  type BluffSegment,
} from './coastMath'

// ---------------------------------------------------------------------------
// Visual constants
// ---------------------------------------------------------------------------

/** World-tile -> UV scale for the ripple normal map. */
const WATER_UV_SCALE = 0.42
const NORMAL_SCALE = 0.62
const WATER_OPACITY = 0.85

const FOAM_WIDTH_MASK = 0.62
const FOAM_WIDTH_OUTER = 1.05
const FOAM_U_SCALE = 0.85

const MAX_GLINTS = 240

// Pillar / pile vertical layout. Caps stop just under the y=0 road plane to
// avoid coplanar z-fighting; columns reach the nominal deep seabed.
const PILLAR_BOTTOM = SKIRT_BOTTOM_Y
const COLUMN_TOP = -0.24
const COLUMN_H = COLUMN_TOP - PILLAR_BOTTOM
const COLUMN_CY = (COLUMN_TOP + PILLAR_BOTTOM) / 2
const CAP_H = 0.22
const CAP_CY = -0.13
const PILE_TOP = 0.12
const PILE_H = PILE_TOP - PILLAR_BOTTOM
const PILE_CY = (PILE_TOP + PILLAR_BOTTOM) / 2

// Open-ocean chunks beyond the map border (Saltstrand south, Ion east).
const OCEAN_FAR = 400
const SOUTH_OCEAN_X0 = 48
const SOUTH_OCEAN_Z0 = 256
const SOUTH_OCEAN_Z1 = 344
const EAST_OCEAN_X0 = 320
const EAST_OCEAN_Z0 = 32
const EAST_OCEAN_Z1 = 256

// ---------------------------------------------------------------------------
// Water surface
// ---------------------------------------------------------------------------

function writeDepthColor(
  d: number,
  shallow: THREE.Color,
  mid: THREE.Color,
  deep: THREE.Color,
  out: THREE.Color,
): THREE.Color {
  if (d <= 2.2) return out.copy(shallow)
  if (d <= 9) return out.copy(shallow).lerp(mid, (d - 2.2) / 6.8)
  if (d <= 20) return out.copy(mid).lerp(deep, (d - 9) / 11)
  return out.copy(deep)
}

function buildWaterGeometry(
  grid: CoastGrid,
  shallow: THREE.Color,
  mid: THREE.Color,
  deep: THREE.Color,
): THREE.BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const tmp = new THREE.Color()

  const vertex = (x: number, z: number, depth: number): void => {
    writeDepthColor(depth, shallow, mid, deep, tmp)
    positions.push(x, WATER_SURFACE_Y, z)
    colors.push(tmp.r, tmp.g, tmp.b)
    uvs.push(x * WATER_UV_SCALE, z * WATER_UV_SCALE)
  }

  // Two triangles per quad with +Y winding: (A,D,B) and (B,D,C), where
  // A=(x0,z0) B=(x1,z0) C=(x1,z1) D=(x0,z1).
  const quad = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    depthAt: (gx: number, gz: number) => number,
  ): void => {
    vertex(x0, z0, depthAt(x0, z0))
    vertex(x0, z1, depthAt(x0, z1))
    vertex(x1, z0, depthAt(x1, z0))
    vertex(x1, z0, depthAt(x1, z0))
    vertex(x0, z1, depthAt(x0, z1))
    vertex(x1, z1, depthAt(x1, z1))
  }

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const i = y * grid.width + x
      if (!grid.water[i]) continue
      // Road/causeway tiles keep their L01 road surface: no water sheet over
      // the deck (the raw mask still marks them as water for supports).
      if (isRoad(x, y)) continue
      quad(x, y, x + 1, y + 1, (gx, gz) => cornerDepth(gx, gz, grid))
    }
  }

  // Open ocean beyond the map edges; depth ramps toward the horizon so the
  // vertex-colour gradient continues past the surveyed mask.
  quad(SOUTH_OCEAN_X0, SOUTH_OCEAN_Z0, OCEAN_FAR, SOUTH_OCEAN_Z1,
    (_gx, gz) => 8 + Math.max(0, gz - SOUTH_OCEAN_Z0) * 0.5)
  quad(EAST_OCEAN_X0, EAST_OCEAN_Z0, OCEAN_FAR, EAST_OCEAN_Z1,
    (gx, _gz) => 8 + Math.max(0, gx - EAST_OCEAN_X0) * 0.5)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// ---------------------------------------------------------------------------
// Stratified shore bluff (swept stepped profile)
// ---------------------------------------------------------------------------

function buildBandColors(palette: LayerDeps['materials']['palette']): {
  coast: THREE.Color[]
  strand: THREE.Color[]
} {
  const coast = [
    palette.sand,
    0xa89682,
    palette.dirt,
    palette.rust,
    palette.metalDark,
  ].map((hex) => new THREE.Color(hex))
  const strand = [
    new THREE.Color(ZONES.strand.color),
    new THREE.Color(0xd8cbb2),
    new THREE.Color(palette.sand),
    new THREE.Color(palette.sandDark),
    new THREE.Color(0x6e6459),
  ]
  return { coast, strand }
}

function buildBluffGeometry(
  grid: CoastGrid,
  coastBands: THREE.Color[],
  strandBands: THREE.Color[],
): THREE.BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const profiles = {
    coast: shoreBluffProfile('coast'),
    strand: shoreBluffProfile('strand'),
  }

  for (const edge of grid.edges) {
    // Leave a gap where a road meets the shore (causeway crossing).
    if (!edge.outer && edge.lx >= 0 && edge.ly >= 0 && isRoad(edge.lx, edge.ly)) continue

    const horizontal = edge.nz !== 0
    const fixed = horizontal ? edge.z1 : edge.x1
    const lo = horizontal ? Math.min(edge.x1, edge.x2) : Math.min(edge.z1, edge.z2)
    const hi = horizontal ? Math.max(edge.x1, edge.x2) : Math.max(edge.z1, edge.z2)
    const profile = edge.strand ? profiles.strand : profiles.coast
    const bands = edge.strand ? strandBands : coastBands

    // Shared profile points so adjacent segments / quads stay crack-free.
    const points = [
      { d: profile[0].d0, y: profile[0].y0 },
      ...profile.map((s) => ({ d: s.d1, y: s.y1 })),
    ]
    // Landward direction is the inverse of the land->water edge normal.
    const mx = -edge.nx
    const mz = -edge.nz

    const vertex = (along: number, pointIndex: number): void => {
      const gx = horizontal ? along : fixed
      const gz = horizontal ? fixed : along
      const p = points[pointIndex]
      const dJit = (hash01(gx, gz, 400 + pointIndex * 19) - 0.5) * 0.05
      const yJit = (hash01(gx, gz, 300 + pointIndex * 17) - 0.5) * 0.045
      const x = gx + mx * (p.d + dJit)
      const z = gz + mz * (p.d + dJit)
      positions.push(x, p.y + yJit, z)
    }
    const shadeFor = (along: number, pointIndex: number): number => {
      const gx = horizontal ? along : fixed
      const gz = horizontal ? fixed : along
      return 0.9 + hash01(gx, gz, 500 + pointIndex * 23) * 0.14
    }
    const pushColoredVertex = (along: number, pointIndex: number, band: number): void => {
      vertex(along, pointIndex)
      const c = bands[Math.min(BLUFF_BAND_COUNT - 1, Math.max(0, band))]
      const shade = shadeFor(along, pointIndex)
      colors.push(c.r * shade, c.g * shade, c.b * shade)
    }

    for (let a = lo; a < hi; a++) {
      for (let j = 0; j < profile.length; j++) {
        const band = profile[j].band
        // Quad (a,j) (a+1,j) (a,j+1) + (a+1,j) (a+1,j+1) (a,j+1).
        pushColoredVertex(a, j, band)
        pushColoredVertex(a + 1, j, band)
        pushColoredVertex(a, j + 1, band)
        pushColoredVertex(a + 1, j, band)
        pushColoredVertex(a + 1, j + 1, band)
        pushColoredVertex(a, j + 1, band)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// ---------------------------------------------------------------------------
// Foam band
// ---------------------------------------------------------------------------

function buildFoamGeometry(grid: CoastGrid): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []

  const stripVertex = (
    along: number,
    fixed: number,
    horizontal: boolean,
    nx: number,
    nz: number,
    off: number,
    u: number,
    v: number,
  ): void => {
    const x = (horizontal ? along : fixed) + nx * off
    const z = (horizontal ? fixed : along) + nz * off
    positions.push(x, FOAM_Y, z)
    uvs.push(u, v)
  }

  for (const edge of grid.edges) {
    const horizontal = edge.nz !== 0
    const fixed = horizontal ? edge.z1 : edge.x1
    const lo = horizontal ? Math.min(edge.x1, edge.x2) : Math.min(edge.z1, edge.z2)
    const hi = horizontal ? Math.max(edge.x1, edge.x2) : Math.max(edge.z1, edge.z2)
    const width = edge.outer ? FOAM_WIDTH_OUTER : FOAM_WIDTH_MASK

    for (let a = lo; a < hi; a++) {
      const u0 = a * FOAM_U_SCALE
      const u1 = (a + 1) * FOAM_U_SCALE
      // Inner edge (v=0) hugs the border; outer edge (v=1) spreads onto water.
      const inner = 0.02
      const outer = 0.02 + width
      stripVertex(a, fixed, horizontal, edge.nx, edge.nz, inner, u0, 0)
      stripVertex(a, fixed, horizontal, edge.nx, edge.nz, outer, u0, 1)
      stripVertex(a + 1, fixed, horizontal, edge.nx, edge.nz, inner, u1, 0)
      stripVertex(a + 1, fixed, horizontal, edge.nx, edge.nz, inner, u1, 0)
      stripVertex(a, fixed, horizontal, edge.nx, edge.nz, outer, u0, 1)
      stripVertex(a + 1, fixed, horizontal, edge.nx, edge.nz, outer, u1, 1)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeBoundingSphere()
  return geo
}

// ---------------------------------------------------------------------------
// Glint points
// ---------------------------------------------------------------------------

function buildGlintGeometry(grid: CoastGrid, quality: LayerDeps['quality']): THREE.BufferGeometry {
  const densityScale = quality === 'high' ? 1 : quality === 'balanced' ? 0.6 : 0.3
  const cap = Math.round(MAX_GLINTS * densityScale)
  const candidates: number[] = []
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const i = y * grid.width + x
      if (!grid.water[i]) continue
      if (grid.landDistance[i] < 6) continue
      if (hash01(x, y, 91) < 0.05) candidates.push(i)
    }
  }
  // Deterministic stride selection so the cap keeps spatial spread.
  const picked: number[] = []
  if (candidates.length <= cap) {
    picked.push(...candidates)
  } else {
    const stride = candidates.length / cap
    for (let k = 0; k < cap; k++) picked.push(candidates[Math.floor(k * stride)])
  }

  const positions = new Float32Array(picked.length * 3)
  const phases = new Float32Array(picked.length)
  const sizes = new Float32Array(picked.length)
  picked.forEach((tile, k) => {
    const tx = tile % grid.width
    const ty = Math.floor(tile / grid.width)
    const jx = (hash01(tx, ty, 92) - 0.5) * 0.7
    const jz = (hash01(tx, ty, 93) - 0.5) * 0.7
    positions[k * 3] = tx + 0.5 + jx
    positions[k * 3 + 1] = GLINT_Y
    positions[k * 3 + 2] = ty + 0.5 + jz
    phases[k] = hash01(tx, ty, 94) * Math.PI * 2
    sizes[k] = 0.6 + hash01(tx, ty, 95) * 0.9
  })

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geo.computeBoundingSphere()
  return geo
}

function createGlintMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xd8f4ff) },
    },
  ]) as { [uniform: string]: THREE.IUniform }
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      #include <fog_pars_vertex>
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float wave = 0.5 + 0.5 * sin(uTime * 2.3 + aPhase);
        vTwinkle = pow(wave, 8.0);
        gl_PointSize = aSize * 13.0;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vTwinkle;
      #include <fog_pars_fragment>
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float alpha = smoothstep(0.5, 0.05, d) * vTwinkle;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
        #include <fog_fragment>
      }
    `,
  })
}

// ---------------------------------------------------------------------------
// Causeway supports
// ---------------------------------------------------------------------------

function buildSupportMeshes(
  deps: LayerDeps,
  supports: BridgeSupport[],
  geometries: THREE.BufferGeometry[],
  instanced: THREE.InstancedMesh[],
): THREE.Group {
  const group = new THREE.Group()
  group.name = 'coast-causeway-supports'
  const road = supports.filter((s) => s.kind === 'road')
  const footway = supports.filter((s) => s.kind === 'footway')
  const dummy = new THREE.Object3D()

  if (road.length > 0) {
    const columnGeo = new THREE.CylinderGeometry(0.2, 0.3, COLUMN_H, 8)
    const capGeo = new THREE.BoxGeometry(0.9, CAP_H, 0.9)
    geometries.push(columnGeo, capGeo)
    const concrete = deps.materials.standard({ color: 0x8d8578, roughness: 0.95, metalness: 0.02 })
    const columns = new THREE.InstancedMesh(columnGeo, concrete, road.length)
    const caps = new THREE.InstancedMesh(capGeo, concrete, road.length)
    road.forEach((s, i) => {
      dummy.position.set(s.x, COLUMN_CY, s.z)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      columns.setMatrixAt(i, dummy.matrix)
      dummy.position.set(s.x, CAP_CY, s.z)
      dummy.updateMatrix()
      caps.setMatrixAt(i, dummy.matrix)
    })
    columns.instanceMatrix.needsUpdate = true
    caps.instanceMatrix.needsUpdate = true
    columns.castShadow = true
    columns.receiveShadow = true
    caps.castShadow = true
    caps.receiveShadow = true
    // Instance matrices spread the pillars across the whole map while the
    // shared geometry stays centred on the origin; never cull on that sphere.
    columns.frustumCulled = false
    caps.frustumCulled = false
    columns.name = 'causeway-pillars'
    caps.name = 'causeway-caps'
    group.add(columns, caps)
    instanced.push(columns, caps)
  }

  if (footway.length > 0) {
    const pileGeo = new THREE.CylinderGeometry(0.09, 0.13, PILE_H, 7)
    geometries.push(pileGeo)
    const wood = deps.materials.standard({ color: deps.materials.palette.woodDark, roughness: 0.9 })
    const piles = new THREE.InstancedMesh(pileGeo, wood, footway.length)
    footway.forEach((s, i) => {
      dummy.position.set(s.x, PILE_CY, s.z)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      piles.setMatrixAt(i, dummy.matrix)
    })
    piles.instanceMatrix.needsUpdate = true
    piles.castShadow = true
    piles.receiveShadow = true
    piles.frustumCulled = false
    piles.name = 'footway-piles'
    group.add(piles)
    instanced.push(piles)
  }

  return group
}

// ---------------------------------------------------------------------------
// Layer factory
// ---------------------------------------------------------------------------

export function createWaterLayer(deps: LayerDeps): WorldLayer {
  const grid = buildCoastGrid()
  const palette = deps.materials.palette

  const shallow = new THREE.Color(palette.water).lerp(new THREE.Color(0xffffff), 0.42)
  const mid = new THREE.Color(palette.water)
  const deep = new THREE.Color(palette.waterDeep)

  const normalTexture = createRippleNormalTexture(deps.materials)
  const foamTexture = createFoamTexture(deps.materials)

  const bandColors = buildBandColors(palette)
  const waterGeo = buildWaterGeometry(grid, shallow, mid, deep)
  const bluffGeo = buildBluffGeometry(grid, bandColors.coast, bandColors.strand)
  const foamGeo = buildFoamGeometry(grid)
  const glintGeo = buildGlintGeometry(grid, deps.quality)

  const waterMaterial = deps.materials.standard({
    color: 0xffffff,
    vertexColors: true,
    normalMap: normalTexture,
    normalScale: new THREE.Vector2(NORMAL_SCALE, NORMAL_SCALE),
    roughness: 0.2,
    metalness: 0.0,
    transparent: true,
    opacity: WATER_OPACITY,
    side: THREE.DoubleSide,
  })
  const bluffMaterial = deps.materials.standard({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
  })
  const foamMaterial = new THREE.MeshBasicMaterial({
    map: foamTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
    side: THREE.DoubleSide,
  })
  const glintMaterial = createGlintMaterial()

  const water = new THREE.Mesh(waterGeo, waterMaterial)
  water.name = 'water-sea-surface'
  water.receiveShadow = true
  water.renderOrder = 1

  const bluff = new THREE.Mesh(bluffGeo, bluffMaterial)
  bluff.name = 'water-stratified-shore'
  bluff.castShadow = true
  bluff.receiveShadow = true

  const foam = new THREE.Mesh(foamGeo, foamMaterial)
  foam.name = 'water-foam-band'
  foam.renderOrder = 3

  const glints = new THREE.Points(glintGeo, glintMaterial)
  glints.name = 'water-sun-glints'
  glints.renderOrder = 4

  const geometries: THREE.BufferGeometry[] = [waterGeo, bluffGeo, foamGeo, glintGeo]
  const instanced: THREE.InstancedMesh[] = []
  const supportsGroup = buildSupportMeshes(deps, grid.supports, geometries, instanced)

  const group = new THREE.Group()
  group.name = 'layer-water-coast'
  group.add(water, bluff, foam, glints, supportsGroup)

  return {
    group,
    update(_dt: number, time: number): void {
      const t = Number.isFinite(time) ? time : 0
      // Texture-offset / uniform animation only; no per-frame allocation.
      normalTexture.offset.set((t * 0.012) % 1, (t * 0.009) % 1)
      foamTexture.offset.x = (t * 0.025) % 1
      foamMaterial.opacity = 0.68 + 0.24 * foamPulse(t)
      glintMaterial.uniforms.uTime.value = t
    },
    dispose(): void {
      for (const geo of geometries) geo.dispose()
      for (const mesh of instanced) mesh.dispose()
      foamMaterial.dispose()
      glintMaterial.dispose()
      // Materials/textures created through deps.materials are owned by the
      // MaterialLibrary and released with it.
    },
  }
}
