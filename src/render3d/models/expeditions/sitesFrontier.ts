/**
 * L11 — Frontier / fleet / coast expedition sites (SITES keys NOT owned by L10).
 *
 * Data-driven site kit: a small library of detailed reusable modules
 * (tower, lamp, shrine, machine, hull, platform, mill, tent, arch, dome,
 * crane, bell-frame, mirror-rack, ...) is composed by a zone/keyword
 * classifier and a per-id signature table. A handful of hero sites
 * (the mirrorland fleet, Mirrorbell, Fogwhistle, Tidemill, Stormwatch,
 * Overlook, Heliograph, Bloomvault, Terminus) get hand-built models.
 *
 * Coordinates: SITES[id].x/y are TILE indices (verified against
 * src/scenes/expeditionArt.ts which draws at `world(site)` = x*16+8 px).
 * The layer therefore places roots at pxToU(world(site).x/y) = tile centre,
 * matching World3D structure placement.
 *
 * Deterministic: all variation comes from the per-id FNV seed; no
 * Math.random, no canvas textures. Every mesh casts/receives shadows.
 */
import * as THREE from 'three'
import { SITES, type SiteId } from '../../../data/expedition'
import { world } from '../../../systems/state'
import { pxToU } from '../../coords'
import { registerModel } from '../../core/ModelRegistry'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type {
  BuiltModel,
  LayerDeps,
  ModelContext,
  ModelFactory,
  Palette3D,
  SiteModelDesc,
  WorldLayer,
} from '../../contracts'

// ---------------------------------------------------------------------------
// Owned id set (every SITES key except the L10 core set)
// ---------------------------------------------------------------------------

/** L10 owns the core 8 + outer 3 sites. Kept here as the lane boundary. */
export const L10_SITE_IDS = [
  'lantern',
  'station',
  'signalhive',
  'yard',
  'nursery',
  'tide',
  'solarspur',
  'rootvault',
  'sporeloom',
  'reefpost',
  'tidewell',
] as const

const L10_SET: ReadonlySet<string> = new Set(L10_SITE_IDS)

/** All SITES ids owned by L11, in SITES declaration order. */
export const FRONTIER_SITE_IDS: SiteId[] = (Object.keys(SITES) as SiteId[]).filter(
  id => !L10_SET.has(id),
)

const FRONTIER_SET: ReadonlySet<string> = new Set(FRONTIER_SITE_IDS)

// ---------------------------------------------------------------------------
// Per-site accent colours (mirrors the accent table in expeditionArt.ts)
// ---------------------------------------------------------------------------

const SITE_ACCENT: Record<string, number> = {
  heliograph: 0xe9a66f,
  terminus: 0xb9a6ff,
  bloomvault: 0xa9dfa5,
  viaduct: 0xc9a06a,
  eastreach: 0xffd88a,
  tidepools: 0x8ad8c8,
  wainwright: 0xa8c8d8,
  milepost: 0xd8a88a,
  keepermark: 0xf2d8b8,
  switchtower: 0xb8d8a8,
  tithehouse: 0xd8c29a,
  shrine: 0xf2b88a,
  bargereserve: 0x6ab8a8,
  tollgate: 0x7ab893,
  dredgerfloat: 0xd8b87a,
  sumplight: 0x7ad8e8,
  tidesap: 0xe8a858,
  mirrorcrag: 0xf2e4b8,
  lanternshoal: 0xf2d87a,
  sunkengalley: 0x8aa8b8,
  duewaterbell: 0xd8b8e8,
  canopylattice: 0xa8e8c8,
  riggersroost: 0xd8a878,
  stormglassspine: 0x9ae8b8,
  gloamlamp: 0xf2c87a,
  beachedbuoy: 0xe86a5a,
  drainagepans: 0xe8d8a8,
  sunkendome: 0x8ae8c8,
  auroralmirror: 0xa8e8f2,
  caravanrest: 0xe8b87a,
  countinghouse: 0xd8c89a,
  pumphouse: 0x9ac8d8,
  lightstair: 0xffe8a8,
  strandwarden: 0xe8d8a8,
  eelgrasslamp: 0x6ae8c8,
  gristkeeper: 0xc8b088,
  tidemill: 0xa8926a,
  wardenswharf: 0x8ab8c8,
  raincatch: 0x6ac8e8,
  duneanchor: 0xe8a86a,
  seedstock: 0xd8a86a,
  scalehouse: 0xd8c898,
  bondhouse: 0x9ab8d8,
  stormwatch: 0xe8c898,
  verdantwall: 0x7ae8a8,
  wrecklight: 0xe88a6a,
  mourninglight: 0x9ad8e8,
  prismshelf: 0xa8e8f2,
  tunersrest: 0xffc888,
  dawnlighter: 0xffd898,
  lamptender: 0xd8a86a,
  glasswright: 0xff9a58,
  wardsmith: 0xff8a4a,
  smithslean: 0xc89868,
  stormcount: 0xe8a86a,
  countersrest: 0xc8a878,
  emberward: 0xff8a4a,
  wardkeepershollow: 0xa89878,
  pilgrimcache: 0xd8c8a8,
  pilgrimrest: 0xb8a888,
  glassmirage: 0x8ac8c8,
  waystationnine: 0xc8a868,
  brinebarge: 0xd8e8e8,
  mirrormere: 0xaee8e8,
  burnedwaystation: 0x8a5a3a,
  longboat: 0x8a6a4a,
  fleetanchorage: 0xf4c87a,
  fogwhistle: 0xb88a4a,
  saltwrightbarge: 0xe8f4f4,
  commodorebarge: 0xd8e8e8,
  mirrorbell: 0x6a9a7a,
  overlook: 0xd8b8f2,
}

function accentFor(id: string): number {
  return SITE_ACCENT[id] ?? 0xe8c898
}

// ---------------------------------------------------------------------------
// Theme classifier (zone + name + id keywords), ordered so specific
// fleet/hero keywords win over broad light/mirror words.
// ---------------------------------------------------------------------------

export type FrontierTheme =
  | 'fleet'
  | 'mill'
  | 'catchment'
  | 'prism'
  | 'organic'
  | 'rail'
  | 'lamp'
  | 'stone'
  | 'outpost'

export interface ClassifyInput {
  zone?: string
  name?: string
}

/**
 * Pure theme classifier. `id` is the SITES key; the optional site fields
 * default to the live SITES row. Exported for tests and the orchestrator.
 */
export function classifyFrontierSite(id: string, site?: ClassifyInput): FrontierTheme {
  const row: ClassifyInput = site ?? (SITES[id as SiteId] as ClassifyInput | undefined) ?? {}
  const text = `${id} ${row.name ?? ''} ${row.zone ?? ''}`.toLowerCase()
  const has = (...patterns: RegExp[]): boolean => patterns.some(re => re.test(text))

  // Watercraft / fleet graveyard. "wrecklight" is a false beacon tower, not a wrecked hull.
  if (
    has(
      /barge/,
      /galley/,
      /longboat/,
      /fleet/,
      /commodore/,
      /mirrorbell/,
      /fogwhistle/,
      /anchorage/,
      /sunkengalley/,
      /brinebarge/,
    ) ||
    (/wreck/.test(text) && !/wrecklight/.test(text))
  ) {
    return 'fleet'
  }
  if (has(/mill/, /waterwheel/)) return 'mill'
  if (has(/rain/, /catch/)) return 'catchment'
  if (has(/prism/, /aurora/, /mirror/, /glassmirage/)) return 'prism'
  if (has(/hive/, /spore/, /tide/, /well/, /canopy/, /lattice/, /sap/, /dome/, /bloom/, /verdant/)) {
    return 'organic'
  }
  if (has(/viaduct/, /terminus/, /eastreach/, /switchtower/, /rail/)) return 'rail'
  if (has(/lamp/, /light/, /beacon/, /dawn/, /dusk/, /gloam/, /lantern/, /buoy/)) return 'lamp'
  if (has(/dune/, /stone/, /count/, /pillar/, /mark/, /pilgrim/, /ember/, /cairn/)) return 'stone'
  return 'outpost'
}

// ---------------------------------------------------------------------------
// Deterministic seed
// ---------------------------------------------------------------------------

export function seedForSite(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 1_000_000
}

// ---------------------------------------------------------------------------
// Kit: shared per-build state, material cache and primitive helpers
// ---------------------------------------------------------------------------

export interface Kit {
  ctx: ModelContext
  mats: MaterialLibrary
  pal: Palette3D
  accent: number
  rng: () => number
  anims: Array<(dt: number, time: number) => void>
  pulses: Map<THREE.MeshStandardMaterial, number>
  glow: THREE.Object3D
  label: THREE.Object3D
  glowSet: boolean
}

interface MatOpts {
  roughness?: number
  metalness?: number
  emissive?: number
  emissiveIntensity?: number
  transparent?: boolean
  opacity?: number
  side?: THREE.Side
  flatShading?: boolean
}

interface GeoOpts extends MatOpts {
  cast?: boolean
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeKit(ctx: ModelContext, accent: number): Kit {
  return {
    ctx,
    mats: ctx.materials,
    pal: ctx.materials.palette,
    accent,
    rng: mulberry32(ctx.seed >>> 0),
    anims: [],
    pulses: new Map(),
    glow: new THREE.Object3D(),
    label: new THREE.Object3D(),
    glowSet: false,
  }
}

// Material cache is scoped to the owning MaterialLibrary: a fresh library
// per world/test must never reuse materials from a disposed library.
const materialCache = new WeakMap<MaterialLibrary, Map<string, THREE.MeshStandardMaterial>>()

function libCache(k: Kit): Map<string, THREE.MeshStandardMaterial> {
  let cache = materialCache.get(k.mats)
  if (!cache) {
    cache = new Map()
    materialCache.set(k.mats, cache)
  }
  return cache
}

function mat(k: Kit, color: number, opts: MatOpts = {}): THREE.MeshStandardMaterial {
  const cache = libCache(k)
  const key = [
    color,
    opts.roughness ?? '',
    opts.metalness ?? '',
    opts.emissive ?? '',
    opts.emissiveIntensity ?? '',
    opts.transparent ? 1 : 0,
    opts.opacity ?? '',
    opts.side ?? '',
    opts.flatShading ? 1 : 0,
  ].join('|')
  const hit = cache.get(key)
  if (hit) return hit
  const m = k.mats.colored(color, {
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : 0,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flatShading ?? false,
  })
  cache.set(key, m)
  return m
}

function addMesh(
  k: Kit,
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts: GeoOpts = {},
): THREE.Mesh {
  const { cast = true, ...mo } = opts
  const mesh = new THREE.Mesh(geo, mat(k, color, mo))
  mesh.position.set(x, y, z)
  mesh.castShadow = cast
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function box(
  k: Kit,
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts: GeoOpts = {},
): THREE.Mesh {
  return addMesh(k, parent, new THREE.BoxGeometry(w, h, d), color, x, y, z, opts)
}

function cyl(
  k: Kit,
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts: GeoOpts = {},
): THREE.Mesh {
  return addMesh(k, parent, new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, opts)
}

function sph(
  k: Kit,
  parent: THREE.Object3D,
  r: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts: GeoOpts = {},
  ws = 14,
  hs = 10,
): THREE.Mesh {
  return addMesh(k, parent, new THREE.SphereGeometry(r, ws, hs), color, x, y, z, opts)
}

function torus(
  k: Kit,
  parent: THREE.Object3D,
  r: number,
  tube: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts: GeoOpts = {},
  arc = Math.PI * 2,
  radial = 8,
  tubular = 20,
): THREE.Mesh {
  return addMesh(
    k,
    parent,
    new THREE.TorusGeometry(r, tube, radial, tubular, arc),
    color,
    x,
    y,
    z,
    opts,
  )
}

/** Emissive bulb that also moves the canonical glow anchor. */
function bulb(
  k: Kit,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color?: number,
  r = 0.16,
): THREE.Mesh {
  const c = color ?? k.accent
  const m = sph(k, parent, r, c, x, y, z, {
    emissive: c,
    emissiveIntensity: 2.2,
    roughness: 0.3,
    cast: false,
  }, 12, 8)
  const sm = m.material as THREE.MeshStandardMaterial
  k.pulses.set(sm, 2.2)
  glowAt(k, x, y, z)
  return m
}

function glowAt(k: Kit, x: number, y: number, z: number): void {
  k.glow.position.set(x, y, z)
  k.glowSet = true
}

/** Register a spinning object around its local Z axis (wheel/torus axis). */
function spinZ(k: Kit, obj: THREE.Object3D, speed: number): void {
  k.anims.push((dt) => {
    obj.rotation.z += dt * speed
  })
}

// ---------------------------------------------------------------------------
// Shared palette constants (frontier material language)
// ---------------------------------------------------------------------------

const C = {
  stone: 0x8a8175,
  stoneLight: 0xa3988a,
  stoneDark: 0x5f584e,
  concrete: 0x6f675c,
  metal: 0x718096,
  metalDark: 0x39415a,
  iron: 0x2c3346,
  copper: 0xc9814c,
  copperDark: 0x8a5536,
  gold: 0xf2c14e,
  rust: 0x9c5a3c,
  bronze: 0x9a7a3a,
  bronzeGreen: 0x5a8a6a,
  wood: 0x8a5a3b,
  woodLight: 0xa87a52,
  woodDark: 0x5b3a26,
  timber: 0x6a4a2a,
  cloth: 0x85717c,
  clothDark: 0x544b60,
  sand: 0xd8a06b,
  sandDark: 0xb07a4e,
  salt: 0xe8f2f2,
  water: 0x2f86b0,
  waterDark: 0x14304a,
  glass: 0x9fd4d6,
  mirror: 0xcfe4ea,
  leaf: 0x4f8a5b,
  leafLight: 0x6fb377,
  bio: 0x7ff0c8,
  warm: 0xffc987,
  warmHot: 0xffe6b8,
  coal: 0x2a201c,
  brick: 0x8a5a48,
  brickDark: 0x6a3a2e,
} as const

const BASE_Y = 0.18

interface ZoneGround {
  base: number
  top: number
  scatter: 'rock' | 'dune' | 'salt' | 'moss' | 'ruin'
}

const ZONE_GROUND: Record<string, ZoneGround> = {
  flats: { base: 0x9c6b46, top: 0xc98d5c, scatter: 'dune' },
  ruins: { base: 0x5d5666, top: 0x837a90, scatter: 'ruin' },
  dunes: { base: 0xb07a4e, top: 0xd8b07a, scatter: 'dune' },
  canopy: { base: 0x3c4a36, top: 0x5c7350, scatter: 'moss' },
  coast: { base: 0x6f6250, top: 0x9a8a72, scatter: 'salt' },
  strand: { base: 0xc4b48e, top: 0xe6dcc0, scatter: 'salt' },
}

// ---------------------------------------------------------------------------
// Ground pad + deterministic scatter
// ---------------------------------------------------------------------------

function buildGround(k: Kit, parent: THREE.Object3D, radius: number, zone: string): void {
  const g = ZONE_GROUND[zone] ?? ZONE_GROUND.flats
  const base = cyl(k, parent, radius + 0.28, radius + 0.5, 0.24, 22, g.base, 0, 0.12, 0, {
    roughness: 1,
  })
  base.scale.z = 0.84
  const top = cyl(k, parent, radius * 0.95, radius + 0.12, 0.1, 22, g.top, 0, 0.22, 0, {
    roughness: 1,
  })
  top.scale.z = 0.84

  const count = 5 + Math.floor(k.rng() * 4)
  for (let i = 0; i < count; i++) {
    const a = k.rng() * Math.PI * 2
    const rad = radius * (0.62 + k.rng() * 0.36)
    const x = Math.cos(a) * rad
    const z = Math.sin(a) * rad * 0.84
    const kind = g.scatter
    if (kind === 'moss') {
      // mossy hummock + grass blades
      sph(k, parent, 0.22 + k.rng() * 0.16, C.leaf, x, 0.26, z, { roughness: 1, flatShading: true }, 8, 6)
      for (let b = 0; b < 3; b++) {
        const blade = cyl(k, parent, 0.012, 0.03, 0.34 + k.rng() * 0.2, 5, C.leafLight,
          x + (k.rng() - 0.5) * 0.3, 0.42, z + (k.rng() - 0.5) * 0.3, { roughness: 1 })
        blade.rotation.z = (k.rng() - 0.5) * 0.5
      }
    } else if (kind === 'salt') {
      if (k.rng() > 0.45) {
        const cry = addMesh(k, parent, new THREE.OctahedronGeometry(0.12 + k.rng() * 0.12), C.salt,
          x, 0.3, z, { roughness: 0.35, metalness: 0.05, flatShading: true })
        cry.rotation.set(k.rng(), k.rng(), k.rng())
      } else {
        const rock = addMesh(k, parent, new THREE.DodecahedronGeometry(0.14 + k.rng() * 0.16, 0), C.stoneLight,
          x, 0.28, z, { roughness: 1, flatShading: true })
        rock.scale.y = 0.7
      }
    } else if (kind === 'ruin') {
      const block = box(k, parent, 0.3 + k.rng() * 0.3, 0.18 + k.rng() * 0.2, 0.24 + k.rng() * 0.2,
        C.stoneDark, x, 0.3, z, { roughness: 1 })
      block.rotation.y = k.rng() * Math.PI
    } else {
      const rock = addMesh(k, parent, new THREE.DodecahedronGeometry(0.12 + k.rng() * 0.18, 0),
        k.rng() > 0.5 ? C.sandDark : C.stone, x, 0.28, z, { roughness: 1, flatShading: true })
      rock.scale.y = 0.65
      rock.rotation.y = k.rng() * Math.PI
    }
  }
}

// ---------------------------------------------------------------------------
// Small reusable props
// ---------------------------------------------------------------------------

function propCrate(k: Kit, parent: THREE.Object3D, s = 1, color: number = C.wood): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 0.72 * s, 0.56 * s, 0.6 * s, color, 0, 0.28 * s, 0)
  // slats + edge battens
  box(k, g, 0.76 * s, 0.08 * s, 0.64 * s, C.woodDark, 0, 0.5 * s, 0)
  for (const sx of [-1, 1]) {
    box(k, g, 0.08 * s, 0.58 * s, 0.64 * s, C.woodDark, sx * 0.32 * s, 0.29 * s, 0)
  }
  box(k, g, 0.74 * s, 0.07 * s, 0.06 * s, C.woodLight, 0, 0.3 * s, 0.31 * s)
  parent.add(g)
  return g
}

function propBarrel(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  cyl(k, g, 0.26 * s, 0.3 * s, 0.66 * s, 12, C.wood, 0, 0.33 * s, 0)
  for (const y of [0.14, 0.52]) {
    cyl(k, g, 0.305 * s, 0.305 * s, 0.07 * s, 12, C.iron, 0, y * s, 0, { metalness: 0.7, roughness: 0.45 })
  }
  cyl(k, g, 0.24 * s, 0.24 * s, 0.05 * s, 12, C.woodDark, 0, 0.67 * s, 0)
  parent.add(g)
  return g
}

function propSack(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  sph(k, g, 0.3 * s, 0xb8925a, 0, 0.26 * s, 0, { roughness: 1, flatShading: true }, 10, 8)
  cyl(k, g, 0.1 * s, 0.16 * s, 0.16 * s, 8, 0xa8844e, 0, 0.52 * s, 0, { roughness: 1 })
  parent.add(g)
  return g
}

function propChest(k: Kit, parent: THREE.Object3D, trim: number = C.copper, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 0.9 * s, 0.42 * s, 0.56 * s, C.woodDark, 0, 0.21 * s, 0)
  box(k, g, 0.94 * s, 0.16 * s, 0.6 * s, C.wood, 0, 0.48 * s, 0)
  for (const sx of [-0.28, 0.28]) {
    box(k, g, 0.08 * s, 0.56 * s, 0.62 * s, trim, sx * s, 0.3 * s, 0, { metalness: 0.55, roughness: 0.4 })
  }
  box(k, g, 0.12 * s, 0.16 * s, 0.06 * s, C.metalDark, 0, 0.36 * s, 0.3 * s, { metalness: 0.7 })
  parent.add(g)
  return g
}

function propLectern(k: Kit, parent: THREE.Object3D, accent: number, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 0.12 * s, 0.8 * s, 0.12 * s, C.timber, 0, 0.4 * s, 0)
  const board = box(k, g, 0.62 * s, 0.08 * s, 0.44 * s, C.wood, 0, 0.86 * s, 0.04 * s)
  board.rotation.x = -0.32
  const plate = box(k, g, 0.46 * s, 0.02 * s, 0.3 * s, C.stoneLight, 0, 0.9 * s, 0.06 * s, {
    metalness: 0.2,
    roughness: 0.6,
  })
  plate.rotation.x = -0.32
  box(k, g, 0.3 * s, 0.03 * s, 0.04 * s, accent, 0, 0.93 * s, 0.12 * s, {
    emissive: accent,
    emissiveIntensity: 0.8,
  })
  parent.add(g)
  return g
}

function propBollard(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  cyl(k, g, 0.1 * s, 0.13 * s, 0.42 * s, 10, C.iron, 0, 0.21 * s, 0, { metalness: 0.6, roughness: 0.5 })
  cyl(k, g, 0.16 * s, 0.12 * s, 0.1 * s, 10, C.metal, 0, 0.45 * s, 0, { metalness: 0.7, roughness: 0.4 })
  parent.add(g)
  return g
}

function propRopeCoil(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    torus(k, g, (0.22 - i * 0.05) * s, 0.035 * s, C.woodLight, 0, 0.05 + i * 0.05 * s, 0,
      { roughness: 1 }, Math.PI * 2, 6, 16)
  }
  parent.add(g)
  return g
}

function propReeds(k: Kit, parent: THREE.Object3D, n = 6, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 0.12 + (i % 3) * 0.08
    const h = (0.7 + (i % 4) * 0.16) * s
    const reed = cyl(k, g, 0.012 * s, 0.028 * s, h, 5, i % 2 ? C.leaf : 0x6e8a52,
      Math.cos(a) * r, h / 2, Math.sin(a) * r, { roughness: 1 })
    reed.rotation.z = Math.cos(a) * 0.12
    reed.rotation.x = Math.sin(a) * 0.12
    if (i % 2 === 0) {
      cyl(k, g, 0.03 * s, 0.02 * s, 0.16 * s, 6, 0x8a6a3a,
        Math.cos(a) * r + 0.04, h + 0.04, Math.sin(a) * r, { roughness: 1 })
    }
  }
  parent.add(g)
  return g
}

function propCrystals(k: Kit, parent: THREE.Object3D, color: number, n = 4, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4
    const r = 0.1 + (i % 2) * 0.14
    const h = (0.3 + (i % 3) * 0.18) * s
    const c = addMesh(k, g, new THREE.OctahedronGeometry(0.12 * s, 0), color,
      Math.cos(a) * r, h * 0.5, Math.sin(a) * r,
      { emissive: color, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.1, flatShading: true })
    c.scale.set(0.7, h / 0.24, 0.7)
    c.rotation.y = a
  }
  parent.add(g)
  return g
}

function propFireRing(k: Kit, parent: THREE.Object3D, lit: boolean, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const rock = addMesh(k, g, new THREE.DodecahedronGeometry(0.1 * s, 0), C.stoneDark,
      Math.cos(a) * 0.34 * s, 0.1 * s, Math.sin(a) * 0.34 * s, { flatShading: true, roughness: 1 })
    rock.scale.y = 0.7
  }
  cyl(k, g, 0.26 * s, 0.26 * s, 0.06 * s, 12, C.coal, 0, 0.05 * s, 0, { roughness: 1 })
  if (lit) {
    sph(k, g, 0.14 * s, 0xff8a4a, 0, 0.2 * s, 0,
      { emissive: 0xff7a2a, emissiveIntensity: 2.4, cast: false }, 10, 8)
    sph(k, g, 0.07 * s, 0xffe6b8, 0.03, 0.26 * s, 0.02,
      { emissive: 0xffe6b8, emissiveIntensity: 3, cast: false }, 8, 6)
    glowAt(k, 0, 0.3 * s, 0)
  }
  parent.add(g)
  return g
}

function propCairn(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  const sizes = [0.3, 0.23, 0.16, 0.1]
  let y = 0
  sizes.forEach((r, i) => {
    const rock = addMesh(k, g, new THREE.DodecahedronGeometry(r * s, 0), i % 2 ? C.stone : C.stoneLight,
      (i % 2 ? 0.03 : -0.02) * s, y + r * 0.7 * s, 0, { flatShading: true, roughness: 1 })
    rock.scale.y = 0.62
    y += r * 0.75 * s
  })
  parent.add(g)
  return g
}

// ---------------------------------------------------------------------------
// Architectural modules
// ---------------------------------------------------------------------------

/** Warm/caged lamp standard; the head is the site glow anchor. */
function modLampPost(
  k: Kit,
  parent: THREE.Object3D,
  opts: { h?: number; color?: number; cage?: number; s?: number } = {},
): THREE.Group {
  const h = opts.h ?? 2.6
  const color = opts.color ?? k.accent
  const cage = opts.cage ?? C.metalDark
  const s = opts.s ?? 1
  const g = new THREE.Group()
  cyl(k, g, 0.16 * s, 0.22 * s, 0.24 * s, 10, C.stoneDark, 0, 0.12 * s, 0)
  cyl(k, g, 0.05 * s, 0.08 * s, h * s, 8, cage, 0, h * s * 0.5 + 0.2 * s, 0, { metalness: 0.6, roughness: 0.45 })
  const headY = h * s + 0.28 * s
  // cage
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(k, g, 0.045 * s, 0.42 * s, 0.045 * s, cage, sx * 0.17 * s, headY, sz * 0.17 * s,
        { metalness: 0.7, roughness: 0.4 })
    }
  }
  box(k, g, 0.42 * s, 0.06 * s, 0.42 * s, cage, 0, headY - 0.22 * s, 0, { metalness: 0.7 })
  box(k, g, 0.46 * s, 0.07 * s, 0.46 * s, cage, 0, headY + 0.22 * s, 0, { metalness: 0.7 })
  cyl(k, g, 0.02 * s, 0.26 * s, 0.18 * s, 4, cage, 0, headY + 0.34 * s, 0, { metalness: 0.7 })
  sph(k, g, 0.15 * s, color, 0, headY, 0,
    { emissive: color, emissiveIntensity: 2.4, cast: false }, 12, 8)
  glowAt(k, 0, headY, 0)
  parent.add(g)
  return g
}

/** Tapered standing stone with optional emissive rune bands. */
function modStandingStone(
  k: Kit,
  parent: THREE.Object3D,
  opts: { h?: number; color?: number; rune?: boolean; s?: number } = {},
): THREE.Group {
  const h = opts.h ?? 2.2
  const s = opts.s ?? 1
  const color = opts.color ?? C.stone
  const g = new THREE.Group()
  cyl(k, g, 0.26 * s, 0.42 * s, h * s, 6, color, 0, h * s * 0.5, 0, { roughness: 0.95, flatShading: true })
  box(k, g, 0.62 * s, 0.16 * s, 0.5 * s, C.stoneDark, 0, h * s + 0.06 * s, 0, { roughness: 1 })
  if (opts.rune) {
    for (let i = 0; i < 3; i++) {
      const y = h * s * (0.35 + i * 0.2)
      box(k, g, 0.2 * s, 0.05 * s, 0.04 * s, k.accent, 0, y, 0.36 * s,
        { emissive: k.accent, emissiveIntensity: 1.5, cast: false })
    }
    glowAt(k, 0, h * s * 0.55, 0.4 * s)
  }
  parent.add(g)
  return g
}

/** Tall fused/glass tally pillar with etched bands. */
function modPillar(k: Kit, parent: THREE.Object3D, opts: { h?: number; glass?: boolean; s?: number } = {}): THREE.Group {
  const h = opts.h ?? 3.4
  const s = opts.s ?? 1
  const g = new THREE.Group()
  const bodyColor = opts.glass ? 0x8a6a52 : C.stone
  cyl(k, g, 0.2 * s, 0.36 * s, h * s, 8, bodyColor, 0, h * s * 0.5, 0,
    opts.glass ? { roughness: 0.25, metalness: 0.15 } : { roughness: 0.95, flatShading: true })
  // highlight stripe
  box(k, g, 0.05 * s, h * 0.82 * s, 0.03 * s, opts.glass ? 0xe8c8a8 : C.stoneLight,
    0.12 * s, h * 0.52 * s, 0.26 * s, { roughness: 0.4 })
  for (let i = 1; i <= 4; i++) {
    const y = (h * i) / 5
    cyl(k, g, 0.3 * s, 0.32 * s, 0.07 * s, 8, C.iron, 0, y * s, 0, { metalness: 0.6, roughness: 0.5 })
    for (const tx of [-0.1, 0.05, 0.2]) {
      box(k, g, 0.05 * s, 0.08 * s, 0.03 * s, k.accent, tx * s, y * s + 0.08 * s, 0.27 * s,
        { emissive: k.accent, emissiveIntensity: 0.7, cast: false })
    }
  }
  box(k, g, 0.5 * s, 0.14 * s, 0.5 * s, C.stoneDark, 0, h * s + 0.07 * s, 0)
  parent.add(g)
  return g
}

/** Masonry arch: two piers, half-torus ring and keystone. */
function modArch(
  k: Kit,
  parent: THREE.Object3D,
  opts: { w?: number; h?: number; color?: number; accent?: number; s?: number } = {},
): THREE.Group {
  const w = opts.w ?? 1.8
  const h = opts.h ?? 1.7
  const s = opts.s ?? 1
  const color = opts.color ?? C.stone
  const accent = opts.accent ?? k.accent
  const g = new THREE.Group()
  const pierW = 0.42 * s
  for (const sx of [-1, 1]) {
    box(k, g, pierW, h * s, 0.56 * s, color, sx * (w * 0.5) * s, h * s * 0.5, 0, { roughness: 0.95 })
    box(k, g, pierW + 0.14 * s, 0.18 * s, 0.66 * s, C.stoneLight, sx * (w * 0.5) * s, h * s + 0.09 * s, 0)
  }
  const ringR = w * 0.5 * s
  const ring = torus(k, g, ringR, 0.2 * s, color, 0, h * s, 0, { roughness: 0.95 }, Math.PI, 8, 20)
  ring.rotation.z = 0
  // keystone
  box(k, g, 0.3 * s, 0.4 * s, 0.62 * s, C.stoneLight, 0, h * s + ringR - 0.05 * s, 0)
  box(k, g, 0.12 * s, 0.16 * s, 0.06 * s, accent, 0, h * s + ringR - 0.05 * s, 0.32 * s,
    { emissive: accent, emissiveIntensity: 1.2, cast: false })
  parent.add(g)
  return g
}

/** Roadside votive shrine: arch, vow plate, offering niche and coffer. */
function modShrine(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 2.6 * s, 0.24 * s, 1.7 * s, C.stoneDark, 0, 0.12 * s, 0)
  modArch(k, g, { w: 1.7, h: 1.5, s: s * 0.95 })
  // vow plate
  box(k, g, 0.7 * s, 0.8 * s, 0.1 * s, C.iron, 0, 1.35 * s, 0.34 * s, { metalness: 0.5, roughness: 0.6 })
  box(k, g, 0.5 * s, 0.06 * s, 0.04 * s, k.accent, 0, 1.55 * s, 0.4 * s,
    { emissive: k.accent, emissiveIntensity: 1.1, cast: false })
  // offering niche with lamp
  box(k, g, 0.5 * s, 0.56 * s, 0.3 * s, C.stoneDark, 0.85 * s, 0.5 * s, 0.2 * s)
  bulb(k, g, 0.85 * s, 0.55 * s, 0.38 * s, 0xffe2a8, 0.1 * s)
  propChest(k, g, k.accent, 0.7 * s).position.set(-0.7 * s, 0.24 * s, 0.35 * s)
  parent.add(g)
  return g
}

/** Gable-roofed hut / bothy / cot. */
function modHut(
  k: Kit,
  parent: THREE.Object3D,
  opts: {
    w?: number
    d?: number
    h?: number
    wall?: number
    roof?: number
    turf?: boolean
    glow?: number
    chimney?: boolean
    s?: number
  } = {},
): THREE.Group {
  const w = opts.w ?? 2.4
  const d = opts.d ?? 2.0
  const h = opts.h ?? 1.5
  const s = opts.s ?? 1
  const wall = opts.wall ?? C.stone
  const g = new THREE.Group()
  box(k, g, (w + 0.3) * s, 0.3 * s, (d + 0.3) * s, C.stoneDark, 0, 0.15 * s, 0)
  box(k, g, w * s, h * s, d * s, wall, 0, (0.3 + h * 0.5) * s, 0, { roughness: 0.95 })
  // corner timbers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(k, g, 0.12 * s, h * s, 0.12 * s, C.woodDark,
        sx * (w * 0.5 - 0.02) * s, (0.3 + h * 0.5) * s, sz * (d * 0.5 - 0.02) * s)
    }
  }
  // gable roof (ridge along Z)
  const roofShape = new THREE.Shape()
  roofShape.moveTo(-(w * 0.5 + 0.22) * s, 0)
  roofShape.lineTo((w * 0.5 + 0.22) * s, 0)
  roofShape.lineTo(0, 0.75 * s)
  roofShape.closePath()
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: (d + 0.4) * s, bevelEnabled: false })
  roofGeo.translate(0, 0, -(d + 0.4) * s * 0.5)
  const roof = new THREE.Mesh(roofGeo, mat(k, opts.roof ?? C.woodDark, { roughness: 0.9 }))
  roof.position.y = (0.3 + h) * s
  roof.castShadow = true
  roof.receiveShadow = true
  g.add(roof)
  if (opts.turf) {
    box(k, g, w * 0.7 * s, 0.12 * s, d * 0.8 * s, C.leaf, 0, (0.3 + h + 0.42) * s, 0, { roughness: 1 })
  }
  // door (+Z face)
  box(k, g, 0.62 * s, 1.1 * s, 0.1 * s, C.woodDark, 0, (0.3 + 0.55) * s, d * 0.5 * s + 0.03 * s)
  box(k, g, 0.08 * s, 0.08 * s, 0.05 * s, C.gold, 0.2 * s, 0.85 * s, d * 0.5 * s + 0.1 * s,
    { metalness: 0.8, roughness: 0.3 })
  // window
  const wc = opts.glow ?? 0xffc987
  box(k, g, 0.5 * s, 0.46 * s, 0.08 * s, C.iron, -w * 0.28 * s, (0.3 + h * 0.62) * s, d * 0.5 * s + 0.02 * s)
  const win = box(k, g, 0.38 * s, 0.34 * s, 0.06 * s, wc, -w * 0.28 * s, (0.3 + h * 0.62) * s, d * 0.5 * s + 0.05 * s,
    { emissive: wc, emissiveIntensity: 1.8, cast: false })
  ;(win.material as THREE.MeshStandardMaterial)
  k.pulses.set(win.material as THREE.MeshStandardMaterial, 1.8)
  glowAt(k, -w * 0.28 * s, (0.3 + h * 0.62) * s, d * 0.5 * s + 0.1 * s)
  if (opts.chimney) {
    box(k, g, 0.34 * s, 0.9 * s, 0.34 * s, C.brick, w * 0.28 * s, (0.3 + h + 0.3) * s, -d * 0.15 * s)
    box(k, g, 0.44 * s, 0.12 * s, 0.44 * s, C.stoneDark, w * 0.28 * s, (0.3 + h + 0.78) * s, -d * 0.15 * s)
  }
  parent.add(g)
  return g
}

/** Watch/signal tower: tapered shaft, platform, optional glazed lamp room. */
function modTower(
  k: Kit,
  parent: THREE.Object3D,
  opts: { h?: number; w?: number; lampRoom?: boolean; crenels?: boolean; color?: number; s?: number } = {},
): THREE.Group {
  const h = opts.h ?? 3.4
  const w = opts.w ?? 1.5
  const s = opts.s ?? 1
  const g = new THREE.Group()
  const shaftH = h * s
  const shaft = cyl(k, g, w * 0.42 * s, w * 0.55 * s, shaftH, 4, opts.color ?? C.stone,
    0, shaftH * 0.5, 0, { roughness: 0.95, flatShading: true })
  shaft.rotation.y = Math.PI / 4
  // bands
  for (const f of [0.33, 0.66]) {
    const band = cyl(k, g, w * 0.5 * s, w * 0.52 * s, 0.1 * s, 4, C.stoneDark, 0, shaftH * f, 0)
    band.rotation.y = Math.PI / 4
  }
  const topY = shaftH
  box(k, g, w * 1.25 * s, 0.18 * s, w * 1.25 * s, C.stoneLight, 0, topY + 0.09 * s, 0)
  if (opts.crenels) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4
      box(k, g, 0.3 * s, 0.34 * s, 0.3 * s, C.stone,
        Math.cos(a) * w * 0.5 * s, topY + 0.34 * s, Math.sin(a) * w * 0.5 * s)
    }
  }
  if (opts.lampRoom) {
    const ly = topY + 0.55 * s
    box(k, g, w * 0.8 * s, 0.7 * s, w * 0.8 * s, C.iron, 0, ly, 0, { metalness: 0.6, roughness: 0.4 })
    const glass = box(k, g, w * 0.62 * s, 0.52 * s, w * 0.62 * s, 0xffe6b8, 0, ly, 0,
      { emissive: 0xffd898, emissiveIntensity: 2, cast: false })
    k.pulses.set(glass.material as THREE.MeshStandardMaterial, 2)
    glowAt(k, 0, ly, 0)
    // cap
    cyl(k, g, 0.02 * s, w * 0.62 * s, 0.4 * s, 4, C.metalDark, 0, ly + 0.55 * s, 0, { metalness: 0.6 })
  }
  parent.add(g)
  return g
}

/** Spoked flywheel; returns the spin group for animation. */
function modFlywheel(k: Kit, parent: THREE.Object3D, r = 0.7, color: number = C.metal, speed = 0.8): THREE.Group {
  const spin = new THREE.Group()
  torus(k, spin, r, 0.07, color, 0, 0, 0, { metalness: 0.7, roughness: 0.35 }, Math.PI * 2, 8, 24)
  torus(k, spin, r * 0.72, 0.04, C.metalDark, 0, 0, 0, { metalness: 0.7, roughness: 0.4 }, Math.PI * 2, 6, 20)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const spoke = box(k, spin, r * 1.5, 0.07, 0.07, C.metalDark, 0, 0, 0, { metalness: 0.7 })
    spoke.rotation.z = a
  }
  cyl(k, spin, 0.14, 0.14, 0.22, 12, C.iron, 0, 0, 0, { metalness: 0.8 })
  parent.add(spin)
  spinZ(k, spin, speed)
  return spin
}

/** Large waterwheel with paddles; axis along local Z (orient the mount). */
function modWaterWheel(k: Kit, parent: THREE.Object3D, r = 1.15): THREE.Group {
  const spin = new THREE.Group()
  torus(k, spin, r, 0.09, C.woodDark, 0, 0, 0, { roughness: 0.85 }, Math.PI * 2, 8, 28)
  torus(k, spin, r * 0.55, 0.06, C.wood, 0, 0, 0, { roughness: 0.85 }, Math.PI * 2, 6, 20)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const spoke = box(k, spin, r * 1.9, 0.08, 0.08, C.woodDark, 0, 0, 0)
    spoke.rotation.z = a
    // paddle at rim
    const paddle = box(k, spin, 0.1, 0.34, 0.5, C.woodLight, Math.cos(a) * r, Math.sin(a) * r, 0)
    paddle.rotation.z = a
  }
  cyl(k, spin, 0.16, 0.16, 0.7, 12, C.iron, 0, 0, 0, { metalness: 0.7 }).rotation.x = Math.PI / 2
  parent.add(spin)
  spinZ(k, spin, 0.5)
  return spin
}

/** Skid-mounted machine: boiler, tank, pipe, gauge and optional flywheel. */
function modMachine(
  k: Kit,
  parent: THREE.Object3D,
  opts: { flywheel?: boolean; accent?: number; s?: number } = {},
): THREE.Group {
  const s = opts.s ?? 1
  const accent = opts.accent ?? k.accent
  const g = new THREE.Group()
  box(k, g, 1.9 * s, 0.18 * s, 1.1 * s, C.iron, 0, 0.09 * s, 0, { metalness: 0.6, roughness: 0.5 })
  // horizontal boiler
  const boiler = cyl(k, g, 0.42 * s, 0.42 * s, 1.3 * s, 16, C.copperDark, -0.2 * s, 0.62 * s, 0,
    { metalness: 0.55, roughness: 0.45 })
  boiler.rotation.z = Math.PI / 2
  for (const bx of [-0.65, 0.25]) {
    const band = cyl(k, g, 0.44 * s, 0.44 * s, 0.08 * s, 16, C.iron, bx * s, 0.62 * s, 0, { metalness: 0.7 })
    band.rotation.z = Math.PI / 2
  }
  // vertical tank
  cyl(k, g, 0.28 * s, 0.32 * s, 0.9 * s, 12, C.metal, 0.62 * s, 0.63 * s, 0.2 * s, { metalness: 0.6, roughness: 0.4 })
  // pipe run
  const pipe = cyl(k, g, 0.07 * s, 0.07 * s, 0.9 * s, 8, C.metalDark, 0.55 * s, 1.15 * s, -0.2 * s,
    { metalness: 0.7 })
  pipe.rotation.z = Math.PI / 2.4
  // gauge
  cyl(k, g, 0.12 * s, 0.12 * s, 0.06 * s, 12, C.iron, 0.62 * s, 1.12 * s, 0.5 * s, { metalness: 0.7 })
  const gauge = cyl(k, g, 0.09 * s, 0.09 * s, 0.02 * s, 12, 0xd8f2f2, 0.62 * s, 1.12 * s, 0.54 * s,
    { emissive: accent, emissiveIntensity: 0.5, cast: false })
  gauge.rotation.x = Math.PI / 2
  if (opts.flywheel) {
    const fw = modFlywheel(k, g, 0.5 * s, C.metal, 1.1)
    fw.position.set(-0.75 * s, 0.62 * s, 0.5 * s)
  }
  parent.add(g)
  return g
}

/** Timber stilt platform / wharf deck. */
function modPlatform(
  k: Kit,
  parent: THREE.Object3D,
  opts: { w?: number; d?: number; posts?: number; rails?: boolean; s?: number } = {},
): THREE.Group {
  const w = opts.w ?? 3.4
  const d = opts.d ?? 2.2
  const s = opts.s ?? 1
  const g = new THREE.Group()
  const deckY = 0.7 * s
  box(k, g, w * s, 0.16 * s, d * s, C.wood, 0, deckY, 0)
  // plank seams
  for (let i = 1; i < 5; i++) {
    box(k, g, w * s, 0.02 * s, 0.03 * s, C.woodDark, 0, deckY + 0.09 * s, -d * 0.5 * s + (d * i) / 5 * s)
  }
  const postXs = [-w * 0.42, 0, w * 0.42]
  const postZs = [-d * 0.4, d * 0.4]
  for (const px of postXs) {
    for (const pz of postZs) {
      cyl(k, g, 0.09 * s, 0.11 * s, deckY, 8, C.woodDark, px * s, deckY * 0.5, pz * s)
    }
  }
  if (opts.rails) {
    for (const pz of [-d * 0.5, d * 0.5]) {
      box(k, g, w * s, 0.07 * s, 0.07 * s, C.timber, 0, deckY + 0.55 * s, pz * s)
      for (const px of [-w * 0.42, 0, w * 0.42]) {
        box(k, g, 0.08 * s, 0.55 * s, 0.08 * s, C.timber, px * s, deckY + 0.3 * s, pz * s)
      }
    }
  }
  parent.add(g)
  return g
}

/** Dockside crane: mast, angled boom, cable, hook and counterweight. */
function modCrane(k: Kit, parent: THREE.Object3D, opts: { h?: number; reach?: number; s?: number } = {}): THREE.Group {
  const h = opts.h ?? 2.6
  const reach = opts.reach ?? 1.8
  const s = opts.s ?? 1
  const g = new THREE.Group()
  box(k, g, 0.5 * s, 0.2 * s, 0.5 * s, C.iron, 0, 0.1 * s, 0)
  cyl(k, g, 0.1 * s, 0.14 * s, h * s, 10, C.metalDark, 0, h * s * 0.5, 0, { metalness: 0.6 })
  const boom = box(k, g, reach * s, 0.14 * s, 0.14 * s, C.metal, reach * 0.42 * s, h * s - 0.1 * s, 0,
    { metalness: 0.6 })
  boom.rotation.z = -0.12
  // brace
  const brace = box(k, g, reach * 0.8 * s, 0.08 * s, 0.08 * s, C.metalDark, reach * 0.3 * s, h * s * 0.72, 0)
  brace.rotation.z = 0.5
  // counterweight
  box(k, g, 0.5 * s, 0.5 * s, 0.4 * s, C.stoneDark, -0.42 * s, h * s - 0.2 * s, 0)
  // cable + hook
  box(k, g, 0.03 * s, 1.1 * s, 0.03 * s, C.iron, reach * 0.86 * s, h * s - 0.75 * s, 0)
  box(k, g, 0.16 * s, 0.22 * s, 0.1 * s, C.metalDark, reach * 0.86 * s, h * s - 1.35 * s, 0, { metalness: 0.7 })
  parent.add(g)
  return g
}

/** A-frame canvas tent. */
function modTent(k: Kit, parent: THREE.Object3D, opts: { w?: number; d?: number; color?: number; s?: number } = {}): THREE.Group {
  const w = opts.w ?? 2.0
  const d = opts.d ?? 1.8
  const s = opts.s ?? 1
  const g = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-w * 0.5 * s, 0)
  shape.lineTo(w * 0.5 * s, 0)
  shape.lineTo(0, 1.3 * s)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d * s, bevelEnabled: false })
  geo.translate(0, 0, -d * s * 0.5)
  const tent = new THREE.Mesh(geo, mat(k, opts.color ?? C.cloth, { roughness: 1 }))
  tent.castShadow = true
  tent.receiveShadow = true
  g.add(tent)
  // ridge pole + front flap
  box(k, g, 0.08 * s, 0.08 * s, (d + 0.3) * s, C.woodDark, 0, 1.3 * s, 0)
  const flap = box(k, g, 0.5 * s, 0.8 * s, 0.06 * s, C.clothDark, 0, 0.42 * s, d * 0.5 * s + 0.02 * s)
  flap.rotation.x = -0.15
  parent.add(g)
  return g
}

/** Half-buried cultivation dome with ribs and airlock. */
function modDome(k: Kit, parent: THREE.Object3D, r = 1.7, accent: number = C.bio): THREE.Group {
  const g = new THREE.Group()
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(k, 0x2f6a58, { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.55 }),
  )
  dome.position.y = 0.1
  dome.castShadow = true
  dome.receiveShadow = true
  g.add(dome)
  // base ring
  torus(k, g, r, 0.1, C.metalDark, 0, 0.12, 0, { metalness: 0.6 }, Math.PI * 2, 8, 28).rotation.x = Math.PI / 2
  // meridian ribs
  for (let i = 0; i < 6; i++) {
    const rib = torus(k, g, r + 0.02, 0.045, C.metalDark, 0, 0.1, 0, { metalness: 0.6 }, Math.PI, 6, 20)
    rib.rotation.y = (i / 6) * Math.PI
  }
  // airlock arch
  box(k, g, 0.8, 0.9, 0.5, C.metalDark, 0, 0.45, r * 0.82)
  box(k, g, 0.56, 0.7, 0.1, 0x122a26, 0, 0.4, r * 0.82 + 0.22)
  bulb(k, g, 0, 0.75, r * 0.82 + 0.28, accent, 0.1)
  parent.add(g)
  return g
}

/** A-frame bell rig with a lathe-profile bell, clapper and rope. */
function modBellFrame(k: Kit, parent: THREE.Object3D, s = 1, bellColor: number = C.bronzeGreen): THREE.Group {
  const g = new THREE.Group()
  const legH = 2.0 * s
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = box(k, g, 0.14 * s, legH, 0.14 * s, C.timber,
        sx * 0.55 * s, legH * 0.5, sz * 0.3 * s)
      leg.rotation.z = -sx * 0.16
    }
  }
  box(k, g, 1.7 * s, 0.18 * s, 0.2 * s, C.woodDark, 0, legH + 0.05 * s, 0)
  // bell via lathe profile
  const profile = [
    new THREE.Vector2(0.02, 0.5),
    new THREE.Vector2(0.16, 0.46),
    new THREE.Vector2(0.2, 0.2),
    new THREE.Vector2(0.3, -0.12),
    new THREE.Vector2(0.36, -0.28),
    new THREE.Vector2(0.3, -0.34),
  ]
  const bell = new THREE.Mesh(new THREE.LatheGeometry(profile, 20),
    mat(k, bellColor, { metalness: 0.75, roughness: 0.38 }))
  bell.position.y = legH - 0.25 * s
  bell.castShadow = true
  bell.receiveShadow = true
  g.add(bell)
  // clapper + chain
  cyl(k, g, 0.02 * s, 0.02 * s, 0.3 * s, 6, C.iron, 0, legH - 0.62 * s, 0)
  sph(k, g, 0.09 * s, C.iron, 0, legH - 0.8 * s, 0, { metalness: 0.8 })
  // halyard rope
  box(k, g, 0.03 * s, 1.1 * s, 0.03 * s, C.woodLight, 0.62 * s, legH - 0.5 * s, 0)
  parent.add(g)
  return g
}

/** Rack of tilted survey/prism mirrors. */
function modMirrorRack(k: Kit, parent: THREE.Object3D, count = 3, s = 1, accent: number = C.mirror): THREE.Group {
  const g = new THREE.Group()
  const spacing = 0.62 * s
  const total = (count - 1) * spacing
  for (let i = 0; i < count; i++) {
    const x = -total * 0.5 + i * spacing
    box(k, g, 0.08 * s, 1.5 * s, 0.08 * s, C.metalDark, x, 0.75 * s, 0)
    const panel = box(k, g, 0.5 * s, 0.72 * s, 0.05 * s, C.mirror, x, 1.45 * s, 0,
      { metalness: 0.95, roughness: 0.08, emissive: accent, emissiveIntensity: 0.12 })
    panel.rotation.x = -0.32
    box(k, g, 0.58 * s, 0.06 * s, 0.08 * s, C.metalDark, x, 1.82 * s, -0.1 * s)
    if (i === Math.floor(count / 2)) {
      const glint = box(k, g, 0.12 * s, 0.12 * s, 0.02 * s, 0xffffff, x - 0.1 * s, 1.55 * s, 0.2 * s,
        { emissive: 0xffffff, emissiveIntensity: 2.4, cast: false })
      glint.rotation.x = -0.32
      glowAt(k, x, 1.55 * s, 0.25 * s)
    }
  }
  box(k, g, total + 0.5 * s, 0.1 * s, 0.3 * s, C.stoneDark, 0, 0.05 * s, 0)
  parent.add(g)
  return g
}

/** Canvas-covered frontier wagon. */
function modWagon(k: Kit, parent: THREE.Object3D, opts: { s?: number; vault?: boolean } = {}): THREE.Group {
  const s = opts.s ?? 1
  const g = new THREE.Group()
  box(k, g, 1.9 * s, 0.34 * s, 0.95 * s, C.wood, 0, 0.55 * s, 0)
  box(k, g, 1.9 * s, 0.1 * s, 1.0 * s, C.woodDark, 0, 0.74 * s, 0)
  // canvas tilt
  const cover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52 * s, 0.52 * s, 1.7 * s, 14, 1, false, 0, Math.PI),
    mat(k, 0xd8c89a, { roughness: 1 }),
  )
  cover.rotation.z = Math.PI / 2
  cover.rotation.y = Math.PI / 2
  cover.position.y = 0.95 * s
  cover.castShadow = true
  cover.receiveShadow = true
  g.add(cover)
  // wheels (axle along Z)
  for (const wx of [-0.62, 0.62]) {
    for (const wz of [-0.52, 0.52]) {
      const wheel = cyl(k, g, 0.3 * s, 0.3 * s, 0.12 * s, 14, C.woodDark, wx * s, 0.3 * s, wz * s)
      wheel.rotation.x = Math.PI / 2
      const hub = cyl(k, g, 0.08 * s, 0.08 * s, 0.14 * s, 8, C.iron, wx * s, 0.3 * s, wz * s, { metalness: 0.7 })
      hub.rotation.x = Math.PI / 2
    }
  }
  // shafts
  box(k, g, 1.1 * s, 0.08 * s, 0.08 * s, C.timber, 1.35 * s, 0.55 * s, 0.3 * s)
  box(k, g, 1.1 * s, 0.08 * s, 0.08 * s, C.timber, 1.35 * s, 0.55 * s, -0.3 * s)
  if (opts.vault) {
    box(k, g, 0.5 * s, 0.5 * s, 0.1 * s, 0x2f5a44, 0, 0.7 * s, 0.5 * s,
      { emissive: C.bio, emissiveIntensity: 0.7 })
    bulb(k, g, 0, 0.72 * s, 0.58 * s, C.bio, 0.08 * s)
  }
  parent.add(g)
  return g
}

/** Rain-catchment funnel head on struts. */
function modFunnel(k: Kit, parent: THREE.Object3D, r = 0.85): THREE.Group {
  const g = new THREE.Group()
  cyl(k, g, r, 0.22, 0.5, 20, C.metal, 0, 1.5, 0, {
    metalness: 0.7,
    roughness: 0.35,
    side: THREE.DoubleSide,
  })
  torus(k, g, r, 0.05, C.metalDark, 0, 1.75, 0, { metalness: 0.7 }).rotation.x = Math.PI / 2
  cyl(k, g, 0.16, 0.16, 0.5, 12, C.metalDark, 0, 1.1, 0, { metalness: 0.7 })
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const leg = cyl(k, g, 0.04, 0.04, 1.1, 6, C.iron, Math.cos(a) * 0.4, 0.55, Math.sin(a) * 0.4)
    leg.rotation.z = Math.cos(a) * 0.18
    leg.rotation.x = -Math.sin(a) * 0.18
  }
  parent.add(g)
  return g
}

/** Beehive brick furnace with glowing mouth and chimney. */
function modFurnace(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  cyl(k, g, 0.85 * s, 1.0 * s, 1.3 * s, 18, C.brick, 0, 0.65 * s, 0, { roughness: 0.95 })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(k, C.brick, { roughness: 0.95 }))
  dome.position.y = 1.3 * s
  dome.castShadow = true
  dome.receiveShadow = true
  g.add(dome)
  for (const y of [0.4, 0.8, 1.2]) {
    torus(k, g, (0.92 - y * 0.05) * s, 0.03 * s, C.brickDark, 0, y * s, 0, { roughness: 1 }, Math.PI * 2, 6, 22)
      .rotation.x = Math.PI / 2
  }
  // mouth
  box(k, g, 0.56 * s, 0.6 * s, 0.1 * s, C.coal, 0, 0.5 * s, 0.92 * s)
  const fire = box(k, g, 0.4 * s, 0.36 * s, 0.06 * s, 0xff9a58, 0, 0.46 * s, 0.96 * s,
    { emissive: 0xff7a2a, emissiveIntensity: 2.6, cast: false })
  k.pulses.set(fire.material as THREE.MeshStandardMaterial, 2.6)
  glowAt(k, 0, 0.5 * s, 1.0 * s)
  // chimney
  box(k, g, 0.34 * s, 1.1 * s, 0.34 * s, C.brick, 0.45 * s, 2.0 * s, -0.2 * s)
  box(k, g, 0.44 * s, 0.12 * s, 0.44 * s, C.brickDark, 0.45 * s, 2.58 * s, -0.2 * s)
  parent.add(g)
  return g
}

/** Smith's anvil on a stone plinth with quench trough. */
function modAnvil(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 0.9 * s, 0.5 * s, 0.7 * s, C.stoneDark, 0, 0.25 * s, 0)
  box(k, g, 0.5 * s, 0.3 * s, 0.34 * s, 0x3a4048, 0, 0.65 * s, 0, { metalness: 0.85, roughness: 0.35 })
  box(k, g, 0.8 * s, 0.16 * s, 0.3 * s, 0x5a6470, 0, 0.86 * s, 0, { metalness: 0.85, roughness: 0.3 })
  const horn = cyl(k, g, 0.02 * s, 0.13 * s, 0.42 * s, 10, 0x5a6470, 0.55 * s, 0.86 * s, 0,
    { metalness: 0.85, roughness: 0.3 })
  horn.rotation.z = -Math.PI / 2
  // quench trough
  box(k, g, 0.9 * s, 0.3 * s, 0.4 * s, C.woodDark, -0.9 * s, 0.15 * s, 0.3 * s)
  box(k, g, 0.74 * s, 0.06 * s, 0.26 * s, 0x3a5c6e, -0.9 * s, 0.28 * s, 0.3 * s,
    { emissive: 0x2a6a8a, emissiveIntensity: 0.4, cast: false })
  parent.add(g)
  return g
}

/** Great beam scale with tilted beam, chains and pans. */
function modScale(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 0.5 * s, 0.2 * s, 0.5 * s, C.stoneDark, 0, 0.1 * s, 0)
  cyl(k, g, 0.12 * s, 0.16 * s, 2.0 * s, 10, C.stone, 0, 1.1 * s, 0)
  const beam = new THREE.Group()
  beam.position.y = 2.05 * s
  beam.rotation.z = 0.12
  box(k, beam, 2.4 * s, 0.12 * s, 0.14 * s, C.metal, 0, 0, 0, { metalness: 0.7 })
  for (const sx of [-1, 1]) {
    box(k, beam, 0.03 * s, 0.5 * s, 0.03 * s, C.iron, sx * 0.95 * s, -0.28 * s, 0)
    cyl(k, beam, 0.34 * s, 0.26 * s, 0.12 * s, 16, C.metalDark, sx * 0.95 * s, -0.58 * s, 0,
      { metalness: 0.7 })
  }
  g.add(beam)
  parent.add(g)
  return g
}

/** Maglev/rail track segment with sleepers. */
function modTrack(k: Kit, parent: THREE.Object3D, len = 4): THREE.Group {
  const g = new THREE.Group()
  for (let x = -len * 0.5; x <= len * 0.5; x += 0.5) {
    box(k, g, 0.16, 0.08, 1.1, C.woodDark, x, 0.06, 0)
  }
  for (const z of [-0.32, 0.32]) {
    box(k, g, len, 0.1, 0.08, C.metal, 0, 0.15, z, { metalness: 0.8, roughness: 0.3 })
  }
  parent.add(g)
  return g
}

/** Fort/green/windbreak wall segment. */
function modWall(
  k: Kit,
  parent: THREE.Object3D,
  opts: { w?: number; h?: number; variant?: 'fort' | 'green' | 'wind'; s?: number } = {},
): THREE.Group {
  const w = opts.w ?? 3.2
  const h = opts.h ?? 1.5
  const s = opts.s ?? 1
  const v = opts.variant ?? 'fort'
  const g = new THREE.Group()
  if (v === 'green') {
    box(k, g, w * s, h * s, 0.5 * s, 0x2e5c40, 0, h * 0.5 * s, 0, { roughness: 1 })
    for (let i = 0; i < Math.floor(w / 0.5); i++) {
      const x = -w * 0.5 + 0.3 + i * 0.5
      box(k, g, 0.42 * s, (0.5 + (i % 3) * 0.25) * s, 0.62 * s, i % 2 ? C.leaf : C.leafLight,
        x * s, h * 0.5 * s + 0.1 * s, 0, { roughness: 1, flatShading: true })
    }
    for (let i = 0; i < 3; i++) {
      bulb(k, g, (-w * 0.3 + i * w * 0.3) * s, h * 0.7 * s, 0.3 * s, C.bio, 0.07 * s)
    }
  } else if (v === 'wind') {
    box(k, g, w * s, h * s, 0.4 * s, C.stone, 0, h * 0.5 * s, 0, { roughness: 1 })
    for (let i = 1; i < 4; i++) {
      box(k, g, 0.04 * s, h * s, 0.42 * s, C.stoneDark, -w * 0.5 * s + (w * i) / 4 * s, h * 0.5 * s, 0)
    }
  } else {
    box(k, g, w * s, h * s, 0.6 * s, C.stone, 0, h * 0.5 * s, 0, { roughness: 0.95 })
    // glacis base
    box(k, g, w * s, 0.4 * s, 0.8 * s, C.stoneDark, 0, 0.2 * s, 0.08 * s)
    // gun slits
    for (let i = -1; i <= 1; i++) {
      box(k, g, 0.16 * s, 0.4 * s, 0.06 * s, C.coal, i * w * 0.28 * s, h * 0.62 * s, 0.31 * s)
    }
    // crenellations
    const n = Math.max(3, Math.floor(w / 0.7))
    for (let i = 0; i < n; i++) {
      const x = -w * 0.5 + 0.35 + (i * (w - 0.7)) / Math.max(1, n - 1)
      box(k, g, 0.34 * s, 0.3 * s, 0.62 * s, C.stoneLight, x * s, (h + 0.15) * s, 0)
    }
  }
  parent.add(g)
  return g
}

/** Terraced pools / salt pans / still mere / fused glass crater. */
function modPools(
  k: Kit,
  parent: THREE.Object3D,
  variant: 'fossil' | 'salt' | 'mere' | 'glass',
  s = 1,
): THREE.Group {
  const g = new THREE.Group()
  if (variant === 'salt') {
    for (const [px, pz] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]] as const) {
      box(k, g, 1.3 * s, 0.16 * s, 0.8 * s, C.stoneLight, px * s, 0.08 * s, pz * s)
      box(k, g, 1.1 * s, 0.04 * s, 0.62 * s, C.salt, px * s, 0.18 * s, pz * s, { roughness: 0.4 })
    }
    for (const [sx, sz] of [[0, 1.2], [-1.5, 1.1], [1.5, 1.2]] as const) {
      sph(k, g, 0.22 * s, C.salt, sx * s, 0.2 * s, sz * s, { roughness: 0.5, flatShading: true }, 8, 6)
    }
  } else if (variant === 'mere') {
    const water = cyl(k, g, 1.7 * s, 1.7 * s, 0.06 * s, 28, C.waterDark, 0, 0.05 * s, 0,
      { roughness: 0.15, metalness: 0.4, cast: false })
    water.scale.z = 0.78
    const rim = torus(k, g, 1.72 * s, 0.12 * s, C.salt, 0, 0.1 * s, 0, { roughness: 0.6 }, Math.PI * 2, 8, 30)
    rim.rotation.x = Math.PI / 2
    rim.scale.z = 0.78
    // central lens post
    cyl(k, g, 0.05 * s, 0.07 * s, 0.7 * s, 8, C.bronze, 0, 0.4 * s, 0)
    box(k, g, 0.4 * s, 0.24 * s, 0.2 * s, C.copper, 0, 0.8 * s, 0)
    box(k, g, 0.24 * s, 0.12 * s, 0.04 * s, 0xaee8e8, 0, 0.8 * s, 0.11 * s,
      { emissive: 0x9fe8ff, emissiveIntensity: 1.4, cast: false })
    glowAt(k, 0, 0.85 * s, 0.1 * s)
  } else if (variant === 'glass') {
    const sheet = cyl(k, g, 1.8 * s, 1.8 * s, 0.08 * s, 26, 0x1e3030, 0, 0.06 * s, 0,
      { roughness: 0.08, metalness: 0.6, cast: false })
    sheet.scale.z = 0.8
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      const rimSeg = box(k, g, 0.7 * s, 0.22 * s, 0.3 * s, 0x3a3430,
        Math.cos(a) * 1.7 * s, 0.14 * s, Math.sin(a) * 1.35 * s, { roughness: 1 })
      rimSeg.rotation.y = -a
    }
    for (let i = 0; i < 5; i++) {
      const shard = addMesh(k, g, new THREE.ConeGeometry(0.1 * s, 0.3 * s, 4), 0x3a5652,
        (k.rng() - 0.5) * 2.6 * s, 0.2 * s, (k.rng() - 0.5) * 1.8 * s, { flatShading: true })
      shard.rotation.z = (k.rng() - 0.5) * 0.6
    }
  } else {
    // fossil tide pools: three descending terraces
    for (const [ty, tw, td] of [[-0.9, 2.6, 0.9], [0, 3.2, 1.0], [0.9, 3.8, 1.1]] as const) {
      box(k, g, tw * s, 0.3 * s, td * s, C.stoneDark, 0, 0.15 * s, ty * s)
      box(k, g, (tw - 0.3) * s, 0.06 * s, (td - 0.24) * s, 0x3a4a52, 0, 0.32 * s, ty * s,
        { roughness: 0.2, metalness: 0.2, cast: false })
      box(k, g, (tw - 0.5) * s, 0.03 * s, 0.08 * s, 0x8ad8c8, 0, 0.36 * s, ty * s - td * 0.2 * s,
        { emissive: 0x2a8a7a, emissiveIntensity: 0.5, cast: false })
    }
    // fossil shell arcs
    for (const [fx, fz] of [[-1.1, -0.9], [0.6, 0], [-0.5, 0.9], [1.3, -0.8]] as const) {
      torus(k, g, 0.16 * s, 0.05 * s, C.salt, fx * s, 0.38 * s, fz * s, { roughness: 0.8 }, Math.PI, 6, 12)
    }
  }
  parent.add(g)
  return g
}

/** Switchback salt-stone stair climbing a scarp to a lamp platform. */
function modStairs(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  // scarp wall
  box(k, g, 2.6 * s, 2.6 * s, 0.8 * s, C.stoneDark, 0.9 * s, 1.3 * s, -0.5 * s, { roughness: 1 })
  const flights: Array<[number, number, number]> = [[0.4, 0.2, 0.9], [-0.5, 1.0, 0.2], [0.4, 1.8, -0.5]]
  for (const [fx, baseY, fz] of flights) {
    for (let i = 0; i < 5; i++) {
      box(k, g, 1.1 * s, 0.16 * s, 0.34 * s, C.stoneLight,
        fx * s, (baseY + i * 0.16) * s, (fz - i * 0.26) * s)
    }
  }
  // top platform + lamp
  box(k, g, 1.3 * s, 0.16 * s, 1.0 * s, C.stone, 0.9 * s, 2.62 * s, -0.9 * s)
  modLampPost(k, g, { h: 1.1, s: 0.8 * s, color: 0xffe8a8 }).position.set(1.2 * s, 2.7 * s, -1.0 * s)
  parent.add(g)
  return g
}

/** Striped channel buoy with light cage. */
function modBuoy(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < 6; i++) {
    const w = (0.62 - i * 0.07) * s
    cyl(k, g, w * 0.82, w, 0.26 * s, 14, i % 2 ? C.salt : 0xe86a5a, 0, (0.15 + i * 0.24) * s, 0)
  }
  const topY = 1.6 * s
  box(k, g, 0.4 * s, 0.34 * s, 0.4 * s, C.iron, 0, topY, 0, { metalness: 0.6 })
  bulb(k, g, 0, topY, 0, 0xfff2c8, 0.13 * s)
  cyl(k, g, 0.02 * s, 0.3 * s, 0.16 * s, 4, C.metalDark, 0, topY + 0.26 * s, 0)
  parent.add(g)
  return g
}

/** Living-tree receiver lattice: two trunks with glowing resin web. */
function modLattice(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (const tx of [-0.9, 0.9]) {
    cyl(k, g, 0.16 * s, 0.24 * s, 3.2 * s, 9, C.woodDark, tx * s, 1.6 * s, 0, { roughness: 1 })
    sph(k, g, 0.5 * s, C.leaf, tx * s, 3.3 * s, 0, { roughness: 1, flatShading: true }, 10, 8)
  }
  for (const y of [1.2, 1.8, 2.4]) {
    box(k, g, 1.9 * s, 0.07 * s, 0.07 * s, 0x8ac8a8, 0, y * s, 0,
      { emissive: 0x2a8a6a, emissiveIntensity: 0.5 })
  }
  for (const x of [-0.5, 0, 0.5]) {
    box(k, g, 0.06 * s, 1.4 * s, 0.06 * s, 0x8ac8a8, x * s, 1.8 * s, 0,
      { emissive: 0x2a8a6a, emissiveIntensity: 0.4 })
  }
  for (const [nx, ny] of [[-0.5, 1.2], [0, 1.8], [0.5, 2.4], [-0.5, 2.4], [0.5, 1.2]] as const) {
    bulb(k, g, nx * s, ny * s, 0.06 * s, C.bio, 0.08 * s)
  }
  parent.add(g)
  return g
}

/** Resin-tapper leaning trunk with amber channels and pot. */
function modSapTree(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  const trunk = cyl(k, g, 0.2 * s, 0.34 * s, 2.8 * s, 9, C.woodDark, 0, 1.4 * s, 0, { roughness: 1 })
  trunk.rotation.z = 0.12
  for (const y of [1.0, 1.5, 2.0]) {
    box(k, g, 0.06 * s, 0.34 * s, 0.05 * s, 0xe8a858, 0.16 * s, y * s, 0.2 * s,
      { emissive: 0xc87a2a, emissiveIntensity: 0.7, cast: false })
  }
  cyl(k, g, 0.22 * s, 0.16 * s, 0.3 * s, 10, C.wood, 0.3 * s, 0.3 * s, 0.28 * s)
  sph(k, g, 0.16 * s, 0xe8a858, 0.3 * s, 0.42 * s, 0.28 * s,
    { emissive: 0xc87a2a, emissiveIntensity: 0.8, cast: false }, 10, 8)
  parent.add(g)
  return g
}

/** Storm conductor spine with insulator rings and charge vault. */
function modStormSpine(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  box(k, g, 1.6 * s, 0.5 * s, 1.2 * s, C.metalDark, 0, 0.25 * s, 0, { metalness: 0.6 })
  cyl(k, g, 0.08 * s, 0.12 * s, 3.6 * s, 10, C.copperDark, 0, 2.2 * s, 0, { metalness: 0.7 })
  for (const y of [1.6, 2.4, 3.2]) {
    cyl(k, g, 0.3 * s, 0.3 * s, 0.1 * s, 12, C.bio, 0, y * s, 0,
      { emissive: C.bio, emissiveIntensity: 0.9, cast: false })
  }
  // discharge whisk
  box(k, g, 0.04 * s, 0.5 * s, 0.04 * s, C.bio, 0, 4.2 * s, 0, { emissive: C.bio, emissiveIntensity: 1.6 })
  box(k, g, 0.5 * s, 0.04 * s, 0.04 * s, C.bio, 0, 4.4 * s, 0, { emissive: C.bio, emissiveIntensity: 1.6 })
  // charge vault
  box(k, g, 0.8 * s, 0.7 * s, 0.6 * s, 0x3e4a50, 0.5 * s, 0.85 * s, 0.3 * s, { metalness: 0.6 })
  box(k, g, 0.4 * s, 0.3 * s, 0.06 * s, C.bio, 0.5 * s, 0.9 * s, 0.62 * s,
    { emissive: C.bio, emissiveIntensity: 1.5, cast: false })
  glowAt(k, 0.5 * s, 0.9 * s, 0.66 * s)
  parent.add(g)
  return g
}

/** Rigger's high winch tripod with rope drum and hook. */
function modRoost(k: Kit, parent: THREE.Object3D, s = 1): THREE.Group {
  const g = new THREE.Group()
  for (const [lx, lz] of [[-0.8, 0.4], [0.8, 0.4], [0, -0.7]] as const) {
    const leg = cyl(k, g, 0.07 * s, 0.1 * s, 2.6 * s, 8, C.timber, lx * s, 1.3 * s, lz * s)
    leg.rotation.z = -lx * 0.22
    leg.rotation.x = lz * 0.22
  }
  box(k, g, 1.9 * s, 0.16 * s, 0.18 * s, C.woodDark, 0, 2.55 * s, 0)
  cyl(k, g, 0.22 * s, 0.22 * s, 0.5 * s, 12, C.woodLight, 0, 2.3 * s, 0, { roughness: 0.9 }).rotation.z = Math.PI / 2
  box(k, g, 0.03 * s, 0.9 * s, 0.03 * s, C.woodLight, 0, 1.75 * s, 0)
  box(k, g, 0.14 * s, 0.2 * s, 0.1 * s, C.metalDark, 0, 1.25 * s, 0, { metalness: 0.7 })
  // winch crib
  box(k, g, 0.7 * s, 0.6 * s, 0.5 * s, C.woodDark, 0.7 * s, 0.3 * s, 0.2 * s)
  box(k, g, 0.4 * s, 0.26 * s, 0.06 * s, k.accent, 0.7 * s, 0.34 * s, 0.46 * s,
    { emissive: k.accent, emissiveIntensity: 0.8, cast: false })
  parent.add(g)
  return g
}

// ---------------------------------------------------------------------------
// Signature props: one shared builder per kind, mapped per site id.
// This is the data-driven layer that keeps 58 generic sites distinct
// without 58 hand models.
// ---------------------------------------------------------------------------

type SigKind =
  | 'viaduct' | 'halt' | 'fossilPools' | 'brokenWagon' | 'milepost' | 'keeperStone'
  | 'switchTower' | 'titheHouse' | 'roadShrine' | 'bargeReserve' | 'tollGate'
  | 'dredgerRig' | 'sumpRaft' | 'sapTree' | 'mirrorCrag' | 'lanternFloat'
  | 'tideBellFloat' | 'lattice' | 'roostWinch' | 'stormSpine' | 'gloamLamp'
  | 'buoy' | 'saltPans' | 'dome' | 'auroraArray' | 'wheelShrine' | 'countHouse'
  | 'pumpHouse' | 'lightStair' | 'bothy' | 'eelLamp' | 'gristBench' | 'wharfCrane'
  | 'rainTower' | 'anchorRing' | 'wagonTrain' | 'scaleHouse' | 'bondHouse'
  | 'greenWall' | 'falseBeacon' | 'trueBeacon' | 'prismShelf' | 'tentCamp'
  | 'dawnLighter' | 'cot' | 'furnace' | 'anvil' | 'leanTo' | 'tallyPillar'
  | 'windbreak' | 'emberStone' | 'dugout' | 'pilgrimStone' | 'restScrape'
  | 'glassCrater' | 'dugoutStation' | 'burnedRuin' | 'mere'

const SITE_SIG: Record<string, SigKind> = {
  viaduct: 'viaduct',
  eastreach: 'halt',
  tidepools: 'fossilPools',
  wainwright: 'brokenWagon',
  milepost: 'milepost',
  keepermark: 'keeperStone',
  switchtower: 'switchTower',
  tithehouse: 'titheHouse',
  shrine: 'roadShrine',
  bargereserve: 'bargeReserve',
  tollgate: 'tollGate',
  dredgerfloat: 'dredgerRig',
  sumplight: 'sumpRaft',
  tidesap: 'sapTree',
  mirrorcrag: 'mirrorCrag',
  lanternshoal: 'lanternFloat',
  duewaterbell: 'tideBellFloat',
  canopylattice: 'lattice',
  riggersroost: 'roostWinch',
  stormglassspine: 'stormSpine',
  gloamlamp: 'gloamLamp',
  beachedbuoy: 'buoy',
  drainagepans: 'saltPans',
  sunkendome: 'dome',
  auroralmirror: 'auroraArray',
  caravanrest: 'wheelShrine',
  countinghouse: 'countHouse',
  pumphouse: 'pumpHouse',
  lightstair: 'lightStair',
  strandwarden: 'bothy',
  eelgrasslamp: 'eelLamp',
  gristkeeper: 'gristBench',
  wardenswharf: 'wharfCrane',
  raincatch: 'rainTower',
  duneanchor: 'anchorRing',
  seedstock: 'wagonTrain',
  scalehouse: 'scaleHouse',
  bondhouse: 'bondHouse',
  verdantwall: 'greenWall',
  wrecklight: 'falseBeacon',
  mourninglight: 'trueBeacon',
  prismshelf: 'prismShelf',
  tunersrest: 'tentCamp',
  dawnlighter: 'dawnLighter',
  lamptender: 'cot',
  glasswright: 'furnace',
  wardsmith: 'anvil',
  smithslean: 'leanTo',
  stormcount: 'tallyPillar',
  countersrest: 'windbreak',
  emberward: 'emberStone',
  wardkeepershollow: 'dugout',
  pilgrimcache: 'pilgrimStone',
  pilgrimrest: 'restScrape',
  glassmirage: 'glassCrater',
  waystationnine: 'dugoutStation',
  burnedwaystation: 'burnedRuin',
  mirrormere: 'mere',
}

/** Target footprint radius (tiles) used to auto-fit each signature. */
const SIG_FIT: Partial<Record<SigKind, number>> = {
  viaduct: 3.5, halt: 3.2, fossilPools: 2.5, brokenWagon: 2.3, milepost: 1.7,
  keeperStone: 2.1, switchTower: 1.9, titheHouse: 2.3, roadShrine: 1.8,
  bargeReserve: 2.5, tollGate: 2.5, dredgerRig: 2.2, sumpRaft: 2.2, sapTree: 1.5,
  mirrorCrag: 2.7, lanternFloat: 2.0, tideBellFloat: 2.0, lattice: 1.9,
  roostWinch: 1.8, stormSpine: 1.7, gloamLamp: 1.5, buoy: 1.0, saltPans: 2.5,
  dome: 2.2, auroraArray: 2.2, wheelShrine: 1.6, countHouse: 2.3, pumpHouse: 2.3,
  lightStair: 2.3, bothy: 2.0, eelLamp: 1.5, gristBench: 1.9, wharfCrane: 2.7,
  rainTower: 1.7, anchorRing: 2.5, wagonTrain: 3.5, scaleHouse: 2.5, bondHouse: 2.7,
  greenWall: 3.3, falseBeacon: 1.9, trueBeacon: 1.5, prismShelf: 2.5, tentCamp: 2.1,
  dawnLighter: 1.5, cot: 1.7, furnace: 1.9, anvil: 1.7, leanTo: 1.9, tallyPillar: 1.2,
  windbreak: 1.9, emberStone: 1.5, dugout: 2.1, pilgrimStone: 1.3, restScrape: 1.9,
  glassCrater: 2.5, dugoutStation: 2.1, burnedRuin: 1.9, mere: 2.5,
}

function buildSig(k: Kit, kind: SigKind): THREE.Group {
  const g = new THREE.Group()
  switch (kind) {
    case 'viaduct': {
      for (const x of [-2.3, 0, 2.3]) {
        const a = modArch(k, g, { w: 1.9, h: 1.7, s: 1.15 })
        a.position.x = x
      }
      box(k, g, 8.2, 0.32, 1.2, C.brickDark, 0, 2.85, 0)
      box(k, g, 8.2, 0.1, 1.26, C.stoneLight, 0, 3.04, 0)
      for (let i = 0; i < 9; i++) {
        box(k, g, 0.3, 0.16, 0.2, C.brick, -3.8 + i * 0.95, 3.16, (i % 2 ? 0.5 : -0.5))
      }
      bulb(k, g, 0, 1.2, 0.25, 0xffe4b2, 0.09)
      for (const [dx, dz] of [[-3.4, 1.1], [2.8, 1.2], [0.6, 1.3]] as const) {
        box(k, g, 0.4, 0.22, 0.3, C.brickDark, dx, 0.12, dz)
      }
      break
    }
    case 'halt': {
      modPlatform(k, g, { w: 4.6, d: 1.7 }).position.set(0, 0, 0)
      modLampPost(k, g, { h: 3.0, color: 0xffd88a }).position.set(-1.9, 0.78, -0.2)
      // canvas windbreak shelter on the deck
      box(k, g, 1.5, 1.5, 1.2, C.wood, 0.9, 1.55, -0.1)
      const roof = box(k, g, 1.7, 0.12, 1.4, C.cloth, 0.9, 2.36, -0.1)
      roof.rotation.z = 0.12
      box(k, g, 0.6, 1.0, 0.08, C.woodDark, 0.9, 1.3, 0.52)
      // buffer stop
      box(k, g, 0.24, 1.1, 0.24, C.rust, 2.1, 1.3, 0)
      box(k, g, 0.9, 0.2, 0.3, C.woodDark, 2.1, 1.75, 0)
      propCrate(k, g, 0.8).position.set(-0.6, 0.78, 0.4)
      break
    }
    case 'fossilPools': {
      modPools(k, g, 'fossil')
      box(k, g, 0.1, 1.4, 0.1, C.timber, -2.0, 0.7, -1.2)
      const board = box(k, g, 0.8, 0.5, 0.08, C.wood, -2.0, 1.35, -1.2)
      board.rotation.y = 0.3
      box(k, g, 0.5, 0.06, 0.04, 0x8ad8c8, -2.0, 1.4, -1.14, { emissive: 0x4aa898, emissiveIntensity: 0.8 })
      break
    }
    case 'brokenWagon': {
      box(k, g, 2.0, 0.3, 1.0, C.wood, 0, 0.6, 0)
      for (const x of [-0.8, 0, 0.8]) box(k, g, 0.1, 0.5, 1.0, C.woodDark, x, 0.85, 0)
      // loose wheel leaning
      const wheel = cyl(k, g, 0.42, 0.42, 0.14, 16, C.woodDark, 1.2, 0.45, 0.5)
      wheel.rotation.x = Math.PI / 2.4
      torus(k, g, 0.42, 0.05, C.iron, 1.2, 0.45, 0.5, {}, Math.PI * 2, 6, 18).rotation.x = Math.PI / 2.4
      // axle trestles
      for (const x of [-0.7, 0.7]) {
        box(k, g, 0.12, 0.7, 0.12, C.timber, x, 0.35, -0.7).rotation.z = 0.3
        box(k, g, 0.12, 0.7, 0.12, C.timber, x, 0.35, -0.7).rotation.z = -0.3
      }
      propChest(k, g, 0xa8c8d8, 0.9).position.set(0.2, 0.75, 0)
      break
    }
    case 'milepost': {
      modStandingStone(k, g, { h: 2.7, rune: true })
      propLectern(k, g, k.accent, 0.9).position.set(0.85, 0, 0.5)
      // brass calendar drum
      box(k, g, 0.8, 0.2, 0.7, C.stoneDark, -0.8, 0.1, 0.3)
      const drum = cyl(k, g, 0.34, 0.34, 0.5, 18, C.bronze, -0.8, 0.55, 0.3, { metalness: 0.7, roughness: 0.35 })
      drum.rotation.x = Math.PI / 2
      const face = cyl(k, g, 0.26, 0.26, 0.04, 18, C.gold, -0.8, 0.55, 0.57,
        { metalness: 0.8, emissive: 0x6a4a10, emissiveIntensity: 0.4 })
      face.rotation.x = Math.PI / 2
      break
    }
    case 'keeperStone': {
      for (const [x, z, h] of [[-1.2, 0.2, 2.2], [-0.5, -0.5, 2.9], [0.7, -0.4, 2.5], [1.3, 0.3, 1.9]] as const) {
        modStandingStone(k, g, { h }).position.set(x, 0, z)
      }
      box(k, g, 1.1, 1.7, 0.2, C.iron, 0, 0.95, 0.55, { metalness: 0.5 })
      box(k, g, 0.86, 1.46, 0.1, C.stoneDark, 0, 0.95, 0.62)
      box(k, g, 0.3, 0.3, 0.06, k.accent, 0, 1.1, 0.69, { emissive: k.accent, emissiveIntensity: 1.4 })
      // signet standard
      cyl(k, g, 0.04, 0.05, 2.6, 8, C.timber, 1.5, 1.3, -0.3)
      box(k, g, 0.5, 0.4, 0.06, 0xf2d8b8, 1.5, 2.4, -0.3)
      box(k, g, 0.24, 0.2, 0.08, C.copper, 1.5, 2.4, -0.26, { metalness: 0.7 })
      break
    }
    case 'switchTower': {
      box(k, g, 1.7, 1.5, 1.5, C.brick, 0, 0.75, 0)
      for (const y of [0.4, 0.9, 1.3]) box(k, g, 1.72, 0.06, 1.52, C.brickDark, 0, y, 0)
      box(k, g, 2.0, 1.2, 1.7, C.wood, 0, 2.1, 0)
      box(k, g, 2.2, 0.16, 1.9, C.woodDark, 0, 2.78, 0)
      for (const x of [-0.55, 0, 0.55]) {
        box(k, g, 0.34, 0.44, 0.06, C.iron, x, 2.15, 0.86)
        box(k, g, 0.24, 0.32, 0.04, 0xb8d8a8, x, 2.15, 0.9,
          { emissive: 0x6aaa78, emissiveIntensity: 0.9, cast: false })
      }
      // lever frame
      box(k, g, 0.7, 0.9, 0.4, C.woodDark, 1.25, 0.45, 0.5)
      for (const x of [1.05, 1.25, 1.45]) {
        const lever = box(k, g, 0.05, 0.7, 0.05, C.copper, x, 0.95, 0.5)
        lever.rotation.z = 0.2
      }
      break
    }
    case 'titheHouse': {
      modHut(k, g, { w: 2.0, d: 1.7, h: 1.5, wall: 0x7a6248, roof: C.woodDark, glow: 0xffe4b2 })
      // gate arm
      cyl(k, g, 0.09, 0.12, 2.2, 10, C.timber, 1.5, 1.1, 0.6)
      const arm = box(k, g, 2.2, 0.14, 0.14, C.wood, 0.7, 2.0, 0.6)
      arm.rotation.z = 0.08
      for (let i = 0; i < 4; i++) box(k, g, 0.2, 0.16, 0.16, 0xd8c29a, -0.1 + i * 0.5, 2.0, 0.6)
      propChest(k, g, 0xd8c29a, 0.85).position.set(1.1, 0, -0.7)
      break
    }
    case 'roadShrine': {
      modShrine(k, g)
      break
    }
    case 'bargeReserve': {
      // mooring stone with bond plate
      box(k, g, 0.9, 1.7, 0.7, C.stone, -1.2, 0.85, -0.4)
      box(k, g, 0.4, 0.5, 0.08, C.iron, -1.2, 1.1, -0.02, { metalness: 0.6 })
      box(k, g, 0.1, 0.1, 0.04, 0x6ab8a8, -1.2, 1.1, 0.03, { emissive: 0x4aa898, emissiveIntensity: 1.2 })
      for (const x of [0.4, 1.3]) propBollard(k, g, 1.1).position.set(x, 0, 0.5)
      // sagging rope
      const rope = box(k, g, 1.1, 0.05, 0.05, C.woodLight, 0.85, 0.5, 0.5)
      rope.rotation.z = -0.12
      // beached skiff
      const skiff = buildHullGroup(k, { length: 1.7, width: 0.7, depth: 0.35, bow: 0.8, stern: 0.3, color: C.woodDark, deck: false })
      skiff.position.set(0.6, 0.05, -0.7)
      skiff.rotation.y = 0.5
      g.add(skiff)
      propChest(k, g, 0x6ab8a8, 0.8).position.set(-1.2, 0, 0.5)
      break
    }
    case 'tollGate': {
      box(k, g, 0.9, 2.0, 0.8, 0x4e6a58, -1.3, 1.0, 0, { roughness: 0.8 })
      cyl(k, g, 0.3, 0.3, 0.1, 18, C.iron, -1.3, 1.5, 0.42, { metalness: 0.7 }).rotation.x = Math.PI / 2
      cyl(k, g, 0.22, 0.22, 0.04, 18, 0x7ab893, -1.3, 1.5, 0.48,
        { emissive: 0x3a8a68, emissiveIntensity: 0.7 }).rotation.x = Math.PI / 2
      // barrier
      cyl(k, g, 0.09, 0.12, 1.8, 10, C.woodDark, 1.4, 0.9, 0)
      const arm = box(k, g, 2.6, 0.16, 0.16, 0x8a4a3c, 0.1, 1.6, 0)
      arm.rotation.z = 0.1
      for (let i = 0; i < 5; i++) box(k, g, 0.22, 0.18, 0.18, 0xd8c8a8, -0.9 + i * 0.5, 1.62, 0)
      propChest(k, g, 0x7ab893, 0.85).position.set(-0.2, 0, 0.7)
      break
    }
    case 'dredgerRig': {
      modPlatform(k, g, { w: 2.8, d: 1.8 }).position.set(0, 0, 0)
      const crane = modCrane(k, g, { h: 2.0, reach: 1.4, s: 0.85 })
      crane.position.set(0.5, 0.78, -0.2)
      propChest(k, g, 0xd8b87a, 0.8).position.set(-0.8, 0.78, 0.3)
      propBarrel(k, g, 0.8).position.set(-1.1, 0.78, -0.4)
      propBarrel(k, g, 0.7).position.set(1.1, 0.78, 0.4)
      break
    }
    case 'sumpRaft': {
      modPlatform(k, g, { w: 2.8, d: 2.0 })
      modLampPost(k, g, { h: 2.4, color: 0x7ad8e8, s: 0.9 }).position.set(-0.8, 0.78, -0.3)
      // dive cage
      const cage = new THREE.Group()
      for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]] as const) {
        box(k, cage, 0.05, 1.0, 0.05, C.metalDark, x, 0.5, z)
      }
      for (const y of [0.05, 0.95]) box(k, cage, 0.85, 0.05, 0.85, C.metalDark, 0, y, 0)
      cage.position.set(0.8, 0.78, 0.2)
      g.add(cage)
      propChest(k, g, 0x7ad8e8, 0.8).position.set(-0.9, 0.78, 0.5)
      break
    }
    case 'sapTree': {
      modSapTree(k, g)
      box(k, g, 0.9, 0.5, 0.7, C.stoneDark, 0.9, 0.25, 0.3)
      box(k, g, 0.7, 0.3, 0.5, 0xe8a858, 0.9, 0.55, 0.3,
        { emissive: 0xa86a20, emissiveIntensity: 0.6 })
      break
    }
    case 'mirrorCrag': {
      // crag shelf
      const crag = addMesh(k, g, new THREE.DodecahedronGeometry(1.5, 0), C.stoneDark, 0, 0.7, 0,
        { flatShading: true, roughness: 1 })
      crag.scale.set(1.5, 0.8, 1.0)
      box(k, g, 2.8, 0.5, 1.2, C.stone, 0, 1.1, 0)
      for (const [x, y, z, ry] of [[-1.0, 1.7, 0.2, 0.2], [-0.3, 1.9, -0.1, -0.1], [0.5, 1.75, 0.2, 0.15], [1.1, 1.6, -0.1, -0.2]] as const) {
        cyl(k, g, 0.05, 0.07, 0.7, 8, C.metalDark, x, y - 0.35, z)
        const panel = box(k, g, 0.5, 0.4, 0.05, C.mirror, x, y, z,
          { metalness: 0.95, roughness: 0.08, emissive: 0xf2e4b8, emissiveIntensity: 0.15 })
        panel.rotation.y = ry
        panel.rotation.x = -0.2
      }
      propLectern(k, g, 0xf2e4b8, 0.8).position.set(0, 0, 1.3)
      break
    }
    case 'lanternFloat': {
      modPlatform(k, g, { w: 2.8, d: 1.8 })
      cyl(k, g, 0.06, 0.08, 2.2, 8, C.timber, 0, 1.8, 0)
      box(k, g, 1.5, 0.08, 0.08, C.timber, 0, 2.8, 0)
      for (const x of [-0.6, 0.6]) {
        box(k, g, 0.22, 0.3, 0.22, C.iron, x, 2.55, 0)
        bulb(k, g, x, 2.5, 0, 0xf2d87a, 0.12)
      }
      propCrate(k, g, 0.8).position.set(-0.9, 0.78, 0.3)
      break
    }
    case 'tideBellFloat': {
      modPlatform(k, g, { w: 2.6, d: 1.8 })
      const bf = modBellFrame(k, g, 0.85, C.bronzeGreen)
      bf.position.set(-0.3, 0.78, -0.1)
      propChest(k, g, 0xd8b8e8, 0.8).position.set(0.8, 0.78, 0.4)
      break
    }
    case 'lattice': {
      modLattice(k, g)
      break
    }
    case 'roostWinch': {
      modRoost(k, g)
      break
    }
    case 'stormSpine': {
      modStormSpine(k, g)
      break
    }
    case 'gloamLamp': {
      modLampPost(k, g, { h: 3.2, color: 0xf2c87a })
      cyl(k, g, 0.3, 0.36, 0.4, 12, C.stoneDark, -0.7, 0.2, 0.3)
      cyl(k, g, 0.24, 0.24, 0.08, 12, 0xf2c87a, -0.7, 0.44, 0.3,
        { emissive: 0xc89030, emissiveIntensity: 0.8 })
      const wheel = modFlywheel(k, g, 0.34, C.metalDark, 0.4)
      wheel.position.set(0.6, 0.5, 0.3)
      propChest(k, g, 0xf2c87a, 0.8).position.set(0.5, 0, -0.5)
      break
    }
    case 'buoy': {
      modBuoy(k, g)
      for (const [x, z] of [[-0.7, 0.4], [0.7, 0.5], [0.4, -0.5]] as const) {
        torus(k, g, 0.14, 0.04, C.iron, x, 0.08, z, {}, Math.PI * 2, 6, 14)
      }
      propCrate(k, g, 0.7, 0x6a4e3a).position.set(0.8, 0, -0.3)
      break
    }
    case 'saltPans': {
      modPools(k, g, 'salt')
      // sluice crib on stilts
      for (const x of [1.7, 2.3]) for (const z of [-0.4, 0.4]) box(k, g, 0.1, 0.9, 0.1, C.woodDark, x, 0.45, z)
      box(k, g, 1.0, 0.8, 0.9, C.wood, 2.0, 1.2, 0)
      box(k, g, 1.1, 0.12, 1.0, C.woodDark, 2.0, 1.66, 0)
      box(k, g, 0.5, 0.3, 0.06, 0xe8d8a8, 2.0, 1.2, 0.47, { emissive: 0x8a7a40, emissiveIntensity: 0.5 })
      break
    }
    case 'dome': {
      modDome(k, g, 1.7)
      for (const [x, z] of [[-1.4, 0.8], [1.3, 0.9], [0, 1.5]] as const) {
        cyl(k, g, 0.12, 0.2, 0.5, 7, C.woodDark, x, 0.25, z)
        sph(k, g, 0.16, C.bio, x, 0.55, z, { emissive: C.bio, emissiveIntensity: 1.2, cast: false }, 8, 6)
      }
      break
    }
    case 'auroraArray': {
      for (const x of [-1.0, 0, 1.0]) {
        cyl(k, g, 0.05, 0.07, 0.9, 8, C.metalDark, x, 0.45, 0)
        const petal = box(k, g, 0.7, 0.7, 0.06, 0xa8e8f2, x, 1.3, 0,
          { metalness: 0.6, roughness: 0.15, emissive: 0x6ac8e8, emissiveIntensity: 0.5 })
        petal.rotation.x = -0.35
        petal.rotation.z = x * 0.12
      }
      box(k, g, 0.5, 0.5, 0.4, C.metalDark, 0, 0.25, 0.6)
      box(k, g, 0.2, 0.3, 0.06, 0xa8e8f2, 0, 0.3, 0.82, { emissive: 0x8fe8ff, emissiveIntensity: 1.8 })
      glowAt(k, 0, 0.4, 0.85)
      break
    }
    case 'wheelShrine': {
      // stone circle
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        box(k, g, 0.34, 0.22, 0.26, C.stone, Math.cos(a) * 1.2, 0.11, Math.sin(a) * 0.9)
      }
      cyl(k, g, 0.08, 0.1, 1.8, 8, C.timber, 0, 0.9, -0.2)
      const wheel = modFlywheel(k, g, 0.55, C.woodDark, 0.25)
      wheel.position.set(0, 1.85, -0.2)
      bulb(k, g, 0, 1.85, 0.05, 0xe8b87a, 0.12)
      box(k, g, 0.5, 0.4, 0.4, C.woodDark, 0.7, 0.2, 0.5)
      box(k, g, 0.3, 0.08, 0.2, k.accent, 0.7, 0.32, 0.72, { emissive: k.accent, emissiveIntensity: 0.8 })
      break
    }
    case 'countHouse': {
      modHut(k, g, { w: 2.8, d: 2.2, h: 1.8, wall: 0x6e6656, roof: 0x46403c, glow: 0xd8c89a })
      // tally frame
      for (const x of [1.5, 2.1]) box(k, g, 0.08, 1.3, 0.08, C.timber, x, 0.65, 0.9)
      for (const y of [0.5, 0.8, 1.1]) {
        box(k, g, 0.7, 0.06, 0.06, C.woodLight, 1.8, y, 0.9)
        sph(k, g, 0.07, C.gold, 1.65 + ((y * 10) % 3) * 0.15, y, 0.9, { metalness: 0.6 }, 8, 6)
      }
      box(k, g, 0.4, 0.24, 0.06, C.coal, -0.9, 0.9, 1.13)
      break
    }
    case 'pumpHouse': {
      modHut(k, g, { w: 2.0, d: 1.7, h: 1.4, wall: 0x5c5348, roof: 0x4a4340, glow: 0x9ac8d8 })
      const fw = modFlywheel(k, g, 0.75, C.metal, 1.2)
      fw.position.set(1.25, 1.0, 0.2)
      // pipe run
      const pipe = cyl(k, g, 0.09, 0.09, 1.4, 10, C.metalDark, -0.9, 0.3, 1.0, { metalness: 0.7 })
      pipe.rotation.z = Math.PI / 2
      // brake lever
      box(k, g, 0.08, 0.9, 0.08, C.woodDark, 0.7, 0.7, 0.9)
      box(k, g, 0.2, 0.1, 0.1, C.gold, 0.7, 1.15, 0.9)
      break
    }
    case 'lightStair': {
      modStairs(k, g)
      break
    }
    case 'bothy': {
      modHut(k, g, { w: 2.4, d: 2.0, h: 1.5, wall: 0x6a6a72, roof: C.stoneDark, turf: true, glow: 0x9ff2cf })
      modLampPost(k, g, { h: 2.4, color: 0xffe8a8, s: 0.85 }).position.set(1.7, 0, 0.6)
      // rota board
      box(k, g, 0.7, 0.8, 0.08, C.wood, -1.5, 1.0, 0.9)
      for (const y of [0.8, 1.0, 1.2]) box(k, g, 0.5, 0.05, 0.03, 0xe8d8a8, -1.5, y, 0.95)
      // stores hatch
      box(k, g, 0.6, 0.5, 0.1, C.woodDark, -0.7, 0.35, 1.02)
      break
    }
    case 'eelLamp': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        propReeds(k, g, 3, 1.1).position.set(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.7)
      }
      cyl(k, g, 0.05, 0.08, 1.6, 8, C.metalDark, 0, 0.8, 0)
      sph(k, g, 0.34, 0xbfe8f2, 0, 1.85, 0,
        { emissive: 0x6ae8c8, emissiveIntensity: 1.6, roughness: 0.15, transparent: true, opacity: 0.85 }, 16, 12)
      bulb(k, g, 0, 1.85, 0, 0xe8fff8, 0.12)
      cyl(k, g, 0.2, 0.26, 0.14, 12, C.metalDark, 0, 1.5, 0)
      propCrate(k, g, 0.7).position.set(0.8, 0, 0.4)
      break
    }
    case 'gristBench': {
      // lean-to
      for (const x of [-1.1, 1.1]) box(k, g, 0.1, 1.7, 0.1, C.timber, x, 0.85, -0.4)
      const roof = box(k, g, 2.6, 0.1, 1.3, C.woodDark, 0, 1.75, -0.2)
      roof.rotation.x = 0.18
      // bench with carved lid
      box(k, g, 1.8, 0.14, 0.5, C.woodLight, 0, 0.62, 0.3)
      for (const x of [-0.7, 0.7]) box(k, g, 0.12, 0.6, 0.4, C.woodDark, x, 0.3, 0.3)
      for (let i = 0; i < 5; i++) box(k, g, 0.04, 0.02, 0.3, C.woodDark, -0.6 + i * 0.3, 0.7, 0.3)
      propCairn(k, g, 0.8).position.set(1.3, 0, 0.5)
      for (let i = 0; i < 4; i++) box(k, g, 0.5, 0.08, 0.12, C.leaf, -1.2 + i * 0.5, 0.06, 1.0)
      break
    }
    case 'wharfCrane': {
      modPlatform(k, g, { w: 4.2, d: 2.4, rails: false })
      const crane = modCrane(k, g, { h: 2.8, reach: 2.0 })
      crane.position.set(-1.4, 0.78, -0.4)
      for (const x of [0.6, 1.5]) propBollard(k, g, 1).position.set(x, 0.78, 0.8)
      propCrate(k, g, 0.9).position.set(0.4, 0.78, -0.5)
      propCrate(k, g, 0.7).position.set(1.2, 0.78, -0.6)
      break
    }
    case 'rainTower': {
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
        cyl(k, g, 0.06, 0.08, 1.8, 8, C.iron, x, 0.9, z)
      }
      cyl(k, g, 0.62, 0.62, 1.2, 18, C.metal, 0, 2.3, 0, { metalness: 0.6, roughness: 0.4 })
      for (const y of [1.8, 2.8]) cyl(k, g, 0.64, 0.64, 0.08, 18, C.metalDark, 0, y, 0, { metalness: 0.7 })
      modFunnel(k, g, 0.8).position.set(0, 2.6, 0)
      box(k, g, 0.3, 0.24, 0.06, 0x9ff2cf, 0, 2.2, 0.63, { emissive: 0x4ac898, emissiveIntensity: 1.1 })
      cyl(k, g, 1.1, 1.1, 0.12, 22, 0x3a5c6e, 0, 0.08, 0, { roughness: 0.3, cast: false })
      break
    }
    case 'anchorRing': {
      // central anchor stone
      box(k, g, 1.5, 0.9, 1.1, C.stone, 0, 0.45, 0, { roughness: 0.95 })
      torus(k, g, 0.3, 0.07, C.metal, 0, 0.6, 0.58, { metalness: 0.8 }, Math.PI * 2, 8, 20)
      for (let i = 0; i < 5; i++) box(k, g, 0.05, 0.18, 0.03, C.coal, -0.4 + i * 0.2, 0.25, 0.57)
      // four mooring posts in a ring
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        const x = Math.cos(a) * 1.9
        const z = Math.sin(a) * 1.5
        cyl(k, g, 0.1, 0.14, 1.5, 10, C.metalDark, x, 0.75, z, { metalness: 0.6 })
        torus(k, g, 0.14, 0.04, C.metal, x, 1.55, z, { metalness: 0.8 }, Math.PI * 2, 6, 16)
        bulb(k, g, x, 1.55, z, 0xe8a86a, 0.07)
      }
      break
    }
    case 'wagonTrain': {
      const w1 = modWagon(k, g, { vault: true })
      w1.position.set(-2.3, 0, 0.2)
      const w2 = modWagon(k, g)
      w2.position.set(0, 0, -0.2)
      w2.rotation.y = 0.06
      const w3 = modWagon(k, g)
      w3.position.set(2.3, 0, 0.1)
      w3.rotation.y = -0.05
      break
    }
    case 'scaleHouse': {
      box(k, g, 2.2, 1.8, 1.8, C.stone, 0.7, 0.9, -0.3, { roughness: 0.95 })
      box(k, g, 2.4, 0.2, 2.0, C.stoneLight, 0.7, 1.9, -0.3)
      box(k, g, 0.7, 1.2, 0.1, C.woodDark, 1.2, 0.6, 0.62)
      modScale(k, g, 1.05).position.set(-1.3, 0, 0.4)
      for (const x of [-2.3, -1.9]) box(k, g, 0.1, 1.1, 0.1, C.timber, x, 0.55, -0.6)
      propCrate(k, g, 0.8).position.set(1.8, 0, 0.8)
      break
    }
    case 'bondHouse': {
      modHut(k, g, { w: 3.4, d: 2.0, h: 1.7, wall: 0x5a5148, roof: C.woodDark, glow: 0x9ab8d8 })
      // vault door + seal
      box(k, g, 1.0, 1.4, 0.12, C.iron, 0, 0.85, 1.04, { metalness: 0.7 })
      cyl(k, g, 0.22, 0.22, 0.06, 20, 0x9ab8d8, 0, 1.0, 1.12,
        { emissive: 0x5a8ac8, emissiveIntensity: 1.2, metalness: 0.6 }).rotation.x = Math.PI / 2
      for (const x of [-1.5, 1.5]) {
        box(k, g, 0.12, 1.2, 0.12, C.timber, x, 0.6, 1.1)
        box(k, g, 0.3, 0.24, 0.06, 0xd8c898, x, 1.0, 1.18)
      }
      propCrate(k, g, 0.8).position.set(2.0, 0, 0.4)
      propBarrel(k, g, 0.8).position.set(-2.0, 0, 0.5)
      break
    }
    case 'greenWall': {
      modWall(k, g, { w: 4.2, h: 2.6, variant: 'green' })
      // resin gate
      box(k, g, 1.3, 2.2, 0.7, C.metalDark, 0, 1.1, 0.1)
      box(k, g, 1.0, 1.9, 0.1, 0x1e4a34, 0, 1.0, 0.48, { emissive: 0x2a8a5a, emissiveIntensity: 0.5 })
      box(k, g, 0.9, 0.08, 0.06, C.bio, 0, 1.5, 0.55, { emissive: C.bio, emissiveIntensity: 1.4 })
      cyl(k, g, 0.05, 0.07, 2.8, 8, C.timber, 2.4, 1.4, 0)
      box(k, g, 0.5, 0.7, 0.06, C.leafLight, 2.4, 2.5, 0)
      break
    }
    case 'falseBeacon': {
      // splayed timber legs
      for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]] as const) {
        const leg = box(k, g, 0.14, 3.0, 0.14, C.woodDark, x * 0.8, 1.5, z * 0.8)
        leg.rotation.z = -x * 0.12
        leg.rotation.x = z * 0.12
      }
      for (const y of [1.0, 1.8]) box(k, g, 1.5, 0.1, 0.1, C.timber, 0, y, 0)
      box(k, g, 1.5, 0.14, 1.3, C.wood, 0, 2.5, 0)
      // cage room
      box(k, g, 1.0, 0.8, 0.9, C.iron, 0, 3.0, 0, { metalness: 0.6 })
      bulb(k, g, 0, 3.0, 0, 0xe88a6a, 0.2)
      for (let i = -1; i <= 1; i++) box(k, g, 0.05, 0.8, 0.95, C.metalDark, i * 0.32, 3.0, 0)
      const roof = box(k, g, 1.3, 0.12, 1.2, C.woodDark, 0, 3.5, 0)
      roof.rotation.z = 0.08
      // salvage heap
      box(k, g, 0.9, 0.3, 0.6, C.metalDark, 1.3, 0.15, 0.6)
      torus(k, g, 0.4, 0.07, C.woodDark, -1.3, 0.5, 0.5, {}, Math.PI, 6, 14)
      break
    }
    case 'trueBeacon': {
      cyl(k, g, 0.3, 0.42, 2.4, 10, 0xc8c8d0, 0, 1.2, 0, { roughness: 0.8 })
      for (const y of [0.7, 1.4, 2.0]) cyl(k, g, 0.34, 0.36, 0.08, 10, C.metal, 0, y, 0)
      box(k, g, 0.8, 0.7, 0.8, C.iron, 0, 2.75, 0, { metalness: 0.6 })
      bulb(k, g, 0, 2.75, 0, 0x9ad8e8, 0.2)
      cyl(k, g, 0.02, 0.5, 0.3, 4, C.stoneDark, 0, 3.25, 0)
      // memorial stones
      for (let i = 0; i < 4; i++) {
        box(k, g, 0.26, 0.6, 0.14, C.stoneLight, -1.4 + i * 0.4, 0.3, 0.7)
      }
      // garden rows
      for (let r = 0; r < 3; r++) {
        box(k, g, 1.2, 0.1, 0.2, C.leaf, 1.3, 0.05, -0.4 + r * 0.35)
        for (let i = 0; i < 4; i++) sph(k, g, 0.07, C.leafLight, 0.85 + i * 0.3, 0.16, -0.4 + r * 0.35, {}, 6, 5)
      }
      break
    }
    case 'prismShelf': {
      box(k, g, 2.4, 0.5, 0.9, C.stoneDark, 0, 0.25, 0)
      box(k, g, 2.0, 0.3, 0.7, C.stone, 0, 0.65, 0)
      for (let i = 0; i < 3; i++) {
        const x = -0.7 + i * 0.7
        box(k, g, 0.5, 1.1, 0.08, C.metalDark, x, 1.4, 0)
        const pane = box(k, g, 0.38, 0.9, 0.05, 0xa8e8f2, x, 1.45, 0.05,
          { emissive: 0x6ac8e8, emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.2 })
        pane.rotation.x = -0.12
      }
      for (const x of [1.2, 1.5]) {
        box(k, g, 0.03, 0.5, 0.03, C.iron, x, 0.9, 0.3)
        cyl(k, g, 0.1, 0.1, 0.16, 8, C.metal, x, 0.6, 0.3, { metalness: 0.7 })
      }
      box(k, g, 0.7, 0.5, 0.5, C.cloth, -1.5, 0.25, 0.2)
      break
    }
    case 'tentCamp': {
      modTent(k, g, { color: 0x6e5a44 })
      propFireRing(k, g, true, 0.9).position.set(1.2, 0, 0.6)
      // drying line
      box(k, g, 0.06, 1.3, 0.06, C.timber, -1.2, 0.65, -0.8)
      box(k, g, 0.06, 1.3, 0.06, C.timber, 1.2, 0.65, -0.8)
      box(k, g, 2.5, 0.04, 0.04, C.woodLight, 0, 1.3, -0.8)
      for (const [x, c] of [[-0.6, 0xa8e8f2], [0, C.cloth], [0.6, 0xa8e8f2]] as const) {
        box(k, g, 0.34, 0.42, 0.04, c, x, 1.05, -0.8)
      }
      propChest(k, g, C.woodLight, 0.7).position.set(-1.2, 0, 0.7)
      break
    }
    case 'dawnLighter': {
      cyl(k, g, 0.14, 0.22, 3.4, 10, C.copperDark, 0, 1.7, 0, { metalness: 0.6 })
      for (const y of [1.0, 2.0]) box(k, g, 0.9, 0.08, 0.08, C.copper, 0, y, 0)
      modFunnel(k, g, 0.55).position.set(0, 2.5, 0)
      // lamp head
      box(k, g, 0.5, 0.55, 0.5, C.copperDark, 0, 3.5, 0, { metalness: 0.6 })
      bulb(k, g, 0, 3.5, 0, 0xffd898, 0.18)
      for (const x of [-0.2, 0, 0.2]) box(k, g, 0.04, 0.55, 0.54, C.iron, x, 3.5, 0)
      cyl(k, g, 0.02, 0.3, 0.2, 4, C.copper, 0, 3.9, 0)
      box(k, g, 0.6, 0.4, 0.4, C.woodDark, 0.5, 0.2, 0.3)
      break
    }
    case 'cot': {
      modHut(k, g, { w: 1.5, d: 1.5, h: 1.6, wall: 0x6e5a44, roof: C.woodDark, glow: 0xffc888 })
      box(k, g, 0.5, 0.12, 0.4, C.stone, 0, 0.06, 0.95)
      cyl(k, g, 0.14, 0.16, 0.4, 10, C.copperDark, 0.8, 0.2, 0.6)
      cyl(k, g, 0.1, 0.12, 0.3, 10, C.copper, 1.0, 0.15, 0.3)
      box(k, g, 0.9, 0.1, 0.3, C.woodLight, 0.9, 0.5, -0.5)
      break
    }
    case 'furnace': {
      modFurnace(k, g)
      for (let i = 0; i < 3; i++) {
        const pipe = cyl(k, g, 0.03, 0.03, 1.4, 6, C.metal, -1.3 + i * 0.18, 0.9, 0.3)
        pipe.rotation.z = 0.12
      }
      for (let i = 0; i < 5; i++) {
        addMesh(k, g, new THREE.OctahedronGeometry(0.1 + (i % 2) * 0.05), 0xa8e8f2,
          1.2 + (i % 3) * 0.2, 0.12, 0.5 + Math.floor(i / 3) * 0.2,
          { emissive: 0x4aa8c8, emissiveIntensity: 0.5, flatShading: true })
      }
      break
    }
    case 'anvil': {
      modAnvil(k, g)
      // tool post
      box(k, g, 0.1, 1.3, 0.1, C.timber, 1.1, 0.65, -0.3)
      box(k, g, 0.06, 0.5, 0.06, C.metal, 1.0, 1.2, -0.3)
      box(k, g, 0.2, 0.12, 0.1, C.metalDark, 1.0, 1.42, -0.3)
      propSack(k, g, 0.9).position.set(-1.3, 0, -0.4)
      propSack(k, g, 0.7).position.set(-1.5, 0, 0.1)
      break
    }
    case 'leanTo': {
      for (const x of [-1.0, 1.0]) box(k, g, 0.1, 1.6, 0.1, C.timber, x, 0.8, 0.5)
      box(k, g, 2.3, 1.4, 0.1, C.woodDark, 0, 0.7, -0.5)
      const roof = box(k, g, 2.5, 0.1, 1.5, C.wood, 0, 1.65, 0)
      roof.rotation.x = 0.22
      // bunk
      box(k, g, 1.4, 0.16, 0.5, C.wood, -0.2, 0.35, 0)
      box(k, g, 1.0, 0.12, 0.44, C.clothDark, -0.2, 0.48, 0)
      propFireRing(k, g, false, 0.8).position.set(0.6, 0, 1.0)
      cyl(k, g, 0.1, 0.1, 0.16, 10, C.metal, 1.0, 0.08, 0.7)
      break
    }
    case 'tallyPillar': {
      modPillar(k, g, { h: 3.6, glass: true })
      box(k, g, 0.7, 0.4, 0.5, C.stoneDark, 0.7, 0.2, 0.3)
      for (const x of [0.5, 0.7, 0.9]) box(k, g, 0.05, 0.12, 0.03, C.coal, x, 0.25, 0.56)
      box(k, g, 0.1, 1.0, 0.1, C.timber, -0.9, 0.5, -0.3)
      box(k, g, 0.5, 0.16, 0.06, C.wood, -0.9, 0.95, -0.3)
      break
    }
    case 'windbreak': {
      modWall(k, g, { w: 2.4, h: 1.0, variant: 'wind' })
      box(k, g, 1.0, 0.14, 0.4, C.clothDark, 0.2, 0.12, 0.7)
      box(k, g, 0.8, 0.1, 0.36, C.cloth, 0.2, 0.22, 0.7)
      cyl(k, g, 0.12, 0.12, 0.24, 10, C.metal, 0.9, 0.12, 0.8)
      for (let i = 0; i < 3; i++) {
        const stick = box(k, g, 0.04, 0.7, 0.04, C.woodLight, -0.8 + i * 0.15, 0.4, 0.4)
        stick.rotation.z = 0.2
      }
      propCairn(k, g, 0.7).position.set(-1.3, 0, 0.5)
      break
    }
    case 'emberStone': {
      cyl(k, g, 0.5, 0.62, 2.0, 7, 0x8a5a48, 0, 1.0, 0, { roughness: 0.95, flatShading: true })
      for (const y of [0.7, 1.3]) cyl(k, g, 0.52, 0.56, 0.08, 7, 0xff8a4a, 0, y, 0,
        { emissive: 0xc84a1a, emissiveIntensity: 0.8 })
      box(k, g, 0.7, 0.12, 0.3, C.timber, 0.55, 1.1, 0.2)
      box(k, g, 0.4, 0.4, 0.08, C.bronze, 0.55, 0.85, 0.32, { metalness: 0.6 })
      propFireRing(k, g, true, 0.7).position.set(-0.9, 0, 0.5)
      cyl(k, g, 0.05, 0.06, 1.4, 8, C.timber, 1.1, 0.7, -0.3)
      for (const y of [0.5, 0.8, 1.1]) box(k, g, 0.24, 0.16, 0.04, 0xc8b898, 1.1, y, -0.24)
      break
    }
    case 'dugout': {
      // sod mound
      sph(k, g, 1.4, 0x6e5a44, 0, 0.5, 0, { roughness: 1, flatShading: true }, 16, 10).scale.set(1.3, 0.7, 1.0)
      box(k, g, 1.0, 0.9, 0.2, C.woodDark, 0, 0.45, 1.15)
      box(k, g, 0.7, 0.7, 0.1, C.coal, 0, 0.4, 1.26)
      box(k, g, 0.2, 0.1, 0.2, C.stoneDark, 0.7, 1.25, -0.2)
      // desk nook
      box(k, g, 0.7, 0.1, 0.4, C.wood, 0.9, 0.5, 0.9)
      box(k, g, 0.4, 0.3, 0.04, 0xc8b898, 0.9, 0.7, 0.95)
      for (const x of [-0.8, -0.6]) box(k, g, 0.16, 0.24, 0.16, C.woodLight, x, 0.9, 1.0)
      break
    }
    case 'pilgrimStone': {
      modStandingStone(k, g, { h: 2.6 })
      // stone boot
      box(k, g, 0.4, 0.24, 0.5, C.stoneDark, 0.5, 0.12, 0.3)
      box(k, g, 0.24, 0.16, 0.2, C.coal, 0.5, 0.2, 0.42)
      // staff
      const staff = cyl(k, g, 0.03, 0.04, 2.2, 7, C.woodLight, -0.5, 1.1, 0.2)
      staff.rotation.z = 0.12
      box(k, g, 0.2, 0.14, 0.04, C.cloth, -0.62, 1.9, 0.2)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        addMesh(k, g, new THREE.DodecahedronGeometry(0.1, 0), C.stoneDark,
          Math.cos(a) * 0.9, 0.08, Math.sin(a) * 0.7, { flatShading: true })
      }
      break
    }
    case 'restScrape': {
      const hollow = cyl(k, g, 1.1, 1.1, 0.08, 20, 0x4a3a2e, 0, 0.04, 0, { roughness: 1 })
      hollow.scale.z = 0.8
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        box(k, g, 0.3, 0.16, 0.22, C.stone, Math.cos(a) * 1.1, 0.1, Math.sin(a) * 0.85)
      }
      // bedroll
      const roll = cyl(k, g, 0.18, 0.18, 0.9, 12, C.cloth, -0.3, 0.2, 0)
      roll.rotation.z = Math.PI / 2
      sph(k, g, 0.16, 0x8a6a3a, 0.6, 0.18, 0.2, {}, 10, 8)
      propFireRing(k, g, false, 0.7).position.set(0.5, 0, -0.5)
      box(k, g, 0.24, 0.1, 0.12, C.woodDark, -0.7, 0.06, 0.5)
      box(k, g, 0.24, 0.1, 0.12, C.woodDark, -0.4, 0.06, 0.55)
      break
    }
    case 'glassCrater': {
      modPools(k, g, 'glass')
      cyl(k, g, 0.04, 0.06, 1.5, 8, C.timber, -1.9, 0.75, -0.8)
      box(k, g, 0.3, 0.2, 0.06, C.copper, -1.9, 1.3, -0.8)
      cyl(k, g, 0.05, 0.05, 0.5, 8, C.copper, -1.6, 0.25, -0.6)
      break
    }
    case 'dugoutStation': {
      // dugout mound with sod roof
      box(k, g, 2.8, 1.3, 2.0, 0x5a4a38, 0, 0.65, 0)
      box(k, g, 3.0, 0.24, 2.2, 0x4a3a2e, 0, 1.35, 0)
      box(k, g, 2.7, 0.14, 1.9, C.leaf, 0, 1.52, 0)
      // stone door frame
      box(k, g, 0.7, 1.1, 0.12, C.stoneLight, 0, 0.55, 1.02)
      box(k, g, 0.5, 0.9, 0.1, C.coal, 0, 0.45, 1.08)
      // clockwork locker
      box(k, g, 0.5, 0.6, 0.3, C.metalDark, 0.8, 0.3, 1.0)
      cyl(k, g, 0.16, 0.16, 0.05, 14, C.gold, 0.8, 0.4, 1.17, { metalness: 0.8 }).rotation.x = Math.PI / 2
      // IX post
      box(k, g, 0.12, 1.6, 0.12, C.timber, -1.5, 0.8, 0.6)
      box(k, g, 0.4, 0.3, 0.06, C.woodLight, -1.5, 1.5, 0.6)
      // hitching rail
      for (const x of [1.4, 2.0]) box(k, g, 0.1, 0.7, 0.1, C.timber, x, 0.35, -0.8)
      box(k, g, 0.8, 0.08, 0.08, C.woodLight, 1.7, 0.65, -0.8)
      break
    }
    case 'burnedRuin': {
      // ash drift
      sph(k, g, 1.3, 0x3a3430, 0, 0.1, 0, { roughness: 1, flatShading: true }, 14, 8).scale.y = 0.25
      // standing charred door frame
      box(k, g, 0.16, 1.8, 0.16, 0x1a1614, -0.4, 0.9, 0.3)
      box(k, g, 0.16, 1.8, 0.16, 0x1a1614, 0.4, 0.9, 0.3)
      box(k, g, 1.1, 0.16, 0.16, 0x1a1614, 0, 1.75, 0.3)
      // collapsed beams
      const b1 = box(k, g, 0.16, 2.2, 0.16, 0x241c18, -0.8, 0.7, -0.3)
      b1.rotation.z = 0.5
      const b2 = box(k, g, 0.16, 1.8, 0.16, 0x241c18, 0.9, 0.5, -0.2)
      b2.rotation.z = -0.7
      box(k, g, 2.0, 0.14, 0.14, 0x1a1614, 0, 0.12, -0.7)
      // floor vault
      box(k, g, 0.7, 0.2, 0.6, C.stoneDark, 0.8, 0.1, 0.7)
      box(k, g, 0.4, 0.06, 0.34, C.coal, 0.8, 0.22, 0.7)
      box(k, g, 0.3, 0.2, 0.04, C.metal, 0.4, 1.3, 0.4)
      break
    }
    case 'mere': {
      modPools(k, g, 'mere')
      propLectern(k, g, 0xaee8e8, 0.85).position.set(-1.9, 0, 0.4)
      propCrystals(k, g, C.salt, 5, 0.9).position.set(1.7, 0, 0.8)
      break
    }
    default:
      break
  }
  return g
}

// ---------------------------------------------------------------------------
// Context props + generic theme composer
// ---------------------------------------------------------------------------

type ContextKind =
  | 'crateStack' | 'barrel' | 'lamp' | 'bollards' | 'reeds' | 'cairn'
  | 'fire' | 'lectern' | 'sacks' | 'crystals' | 'rope' | 'stones'

const CONTEXT_POOL: Record<FrontierTheme, ContextKind[]> = {
  fleet: ['bollards', 'rope', 'crateStack', 'barrel'],
  mill: ['sacks', 'barrel', 'crateStack'],
  catchment: ['barrel', 'crateStack', 'stones'],
  prism: ['crystals', 'lectern', 'crateStack'],
  organic: ['reeds', 'crystals', 'stones'],
  rail: ['crateStack', 'barrel', 'lectern'],
  lamp: ['crateStack', 'bollards', 'barrel'],
  stone: ['cairn', 'stones', 'lectern'],
  outpost: ['crateStack', 'barrel', 'fire', 'lectern', 'sacks'],
}

const FALLBACK_SIG: Record<FrontierTheme, SigKind> = {
  fleet: 'bargeReserve',
  mill: 'pumpHouse',
  catchment: 'rainTower',
  prism: 'prismShelf',
  organic: 'lattice',
  rail: 'halt',
  lamp: 'gloamLamp',
  stone: 'tallyPillar',
  outpost: 'tentCamp',
}

function buildContext(k: Kit, kind: ContextKind): THREE.Group {
  const g = new THREE.Group()
  switch (kind) {
    case 'crateStack':
      propCrate(k, g, 0.85)
      propCrate(k, g, 0.65).position.set(0.12, 0.48, -0.05)
      break
    case 'barrel':
      propBarrel(k, g, 0.9)
      break
    case 'lamp':
      modLampPost(k, g, { h: 2.3, s: 0.85 })
      break
    case 'bollards':
      propBollard(k, g, 1).position.set(-0.3, 0, 0)
      propBollard(k, g, 1).position.set(0.3, 0, 0)
      break
    case 'reeds':
      propReeds(k, g, 7, 1)
      break
    case 'cairn':
      propCairn(k, g, 0.9)
      break
    case 'fire':
      propFireRing(k, g, false, 0.9)
      break
    case 'lectern':
      propLectern(k, g, k.accent, 0.9)
      break
    case 'sacks':
      propSack(k, g, 0.9).position.set(-0.2, 0, 0)
      propSack(k, g, 0.75).position.set(0.25, 0, 0.1)
      break
    case 'crystals':
      propCrystals(k, g, k.accent, 5, 1)
      break
    case 'rope':
      propRopeCoil(k, g, 1)
      propBollard(k, g, 0.8).position.set(0.4, 0, 0)
      break
    case 'stones':
      for (let i = 0; i < 3; i++) {
        const rock = addMesh(k, g, new THREE.DodecahedronGeometry(0.16 + i * 0.05, 0), C.stone,
          (i - 1) * 0.3, 0.14, (i % 2) * 0.2, { flatShading: true })
        rock.scale.y = 0.7
      }
      break
  }
  return g
}

const PLACE_Y = 0.22

function composeGeneric(k: Kit, root: THREE.Group, id: string, theme: FrontierTheme): void {
  const sigKind = SITE_SIG[id] ?? FALLBACK_SIG[theme]
  const sig = buildSig(k, sigKind)

  // Auto-fit the signature into a consistent diorama footprint.
  const bounds = new THREE.Box3().setFromObject(sig)
  const size = bounds.getSize(new THREE.Vector3())
  const footprint = Math.max(size.x, size.z, 0.4)
  const target = SIG_FIT[sigKind] ?? 1.7
  const scale = THREE.MathUtils.clamp((target * 2) / footprint, 0.42, 1.6)
  sig.scale.setScalar(scale)
  const sigRadius = (footprint * scale) / 2
  const radius = THREE.MathUtils.clamp(sigRadius + 1.0, 2.2, 4.5)

  const zone = (SITES[id as SiteId] as { zone?: string } | undefined)?.zone ?? 'flats'
  buildGround(k, root, radius, zone)

  sig.position.set(0, PLACE_Y, -0.1)
  root.add(sig)

  // 2-3 context modules/props in deterministic side/back slots.
  const pool = CONTEXT_POOL[theme]
  const slotDefs = [
    { x: -radius * 0.62, z: radius * 0.46 },
    { x: radius * 0.62, z: radius * 0.46 },
    { x: 0, z: -radius * 0.74 },
  ]
  const order = [0, 1, 2]
  // deterministic shuffle of slots
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(k.rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const count = 2 + Math.floor(k.rng() * 2)
  const used = new Set<ContextKind>()
  for (let i = 0; i < count; i++) {
    let kind = pool[Math.floor(k.rng() * pool.length)]
    let guard = 0
    while (used.has(kind) && guard < pool.length) {
      kind = pool[(pool.indexOf(kind) + 1) % pool.length]
      guard++
    }
    if (used.has(kind)) continue
    used.add(kind)
    const ctxGroup = buildContext(k, kind)
    const slot = slotDefs[order[i % order.length]]
    ctxGroup.position.set(slot.x, PLACE_Y, slot.z)
    root.add(ctxGroup)
  }
}

// ---------------------------------------------------------------------------
// Hull geometry (real station-lofted boat hulls, not stacked boxes)
// ---------------------------------------------------------------------------

export interface HullOptions {
  length: number
  width: number
  depth: number
  /** 0..1 how sharp the bow tapers (1 = knife-sharp). */
  bow?: number
  /** 0..1 how much the stern narrows (barges stay blunt). */
  stern?: number
  /** End rise (sheer). */
  sheer?: number
  color?: number
  deck?: boolean
  ribs?: boolean
  salt?: boolean
}

function smooth01(u: number): number {
  return u * u * (3 - 2 * u)
}

/**
 * Lofted open hull with 5-point cross-sections (top/chine/keel).
 * Length runs along X; bow is +X, stern -X.
 */
function buildHullGroup(k: Kit, o: HullOptions): THREE.Group {
  const L = o.length
  const W = o.width
  const D = o.depth
  const bow = o.bow ?? 0.85
  const stern = o.stern ?? 0.25
  const sheer = o.sheer ?? 0.35
  const stations = 9
  const verts: number[] = []
  const idx: number[] = []

  for (let i = 0; i < stations; i++) {
    const t = i / (stations - 1)
    let wScale = 1
    if (t < 0.4) {
      wScale = 1 - stern + stern * smooth01(t / 0.4)
    } else if (t > 0.55) {
      wScale = 1 - bow * smooth01((t - 0.55) / 0.45)
    }
    const x = -L / 2 + t * L
    const yTop = sheer * Math.pow(Math.abs(t * 2 - 1), 2) * 0.8
    const depth = D * (0.72 + 0.28 * wScale)
    const hw = (W / 2) * wScale
    const chineW = hw * 0.82
    verts.push(
      x, yTop, hw, // 0 top port
      x, yTop - depth * 0.55, chineW, // 1 chine port
      x, yTop - depth, 0, // 2 keel
      x, yTop - depth * 0.55, -chineW, // 3 chine starboard
      x, yTop, -hw, // 4 top starboard
    )
  }
  // strips between stations
  for (let i = 0; i < stations - 1; i++) {
    for (let seg = 0; seg < 4; seg++) {
      const a = i * 5 + seg
      const b = i * 5 + seg + 1
      const c = (i + 1) * 5 + seg + 1
      const d = (i + 1) * 5 + seg
      idx.push(a, b, d, b, c, d)
    }
  }
  // transom caps (fan) at both ends
  for (const end of [0, stations - 1]) {
    const base = end * 5
    for (let seg = 1; seg < 4; seg++) {
      if (end === 0) idx.push(base, base + seg, base + seg + 1)
      else idx.push(base, base + seg + 1, base + seg)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()

  const g = new THREE.Group()
  const hull = new THREE.Mesh(
    geo,
    mat(k, o.color ?? C.wood, { roughness: 0.85, side: THREE.DoubleSide, flatShading: true }),
  )
  hull.castShadow = true
  hull.receiveShadow = true
  g.add(hull)

  // gunwale rails
  for (const sz of [-1, 1]) {
    box(k, g, L * 0.9, 0.08, 0.08, C.woodDark, 0, 0.06, sz * W * 0.46)
  }
  if (o.deck !== false) {
    box(k, g, L * 0.84, 0.08, W * 0.74, C.woodDark, 0, -0.02, 0)
    for (let i = -2; i <= 2; i++) {
      box(k, g, 0.03, 0.02, W * 0.7, C.wood, i * L * 0.15, 0.03, 0)
    }
  }
  if (o.ribs) {
    for (let i = 1; i < stations - 1; i++) {
      const x = -L / 2 + (i / (stations - 1)) * L
      box(k, g, 0.08, 0.08, W * 0.66, C.woodDark, x, -D * 0.55, 0)
    }
  }
  if (o.salt) {
    for (const sz of [-1, 1]) {
      box(k, g, L * 0.86, 0.1, 0.05, C.salt, 0, -0.12, sz * W * 0.47, { roughness: 0.5 })
    }
  }
  return g
}

// ---------------------------------------------------------------------------
// Hero sites — hand-composed, distinct silhouettes (not generic recipes)
// ---------------------------------------------------------------------------

function heroLongboat(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.4, 'coast')
  const hull = buildHullGroup(k, { length: 3.6, width: 1.3, depth: 0.7, bow: 0.9, stern: 0.5, color: 0x7a6248, deck: false, ribs: true })
  hull.rotation.x = Math.PI
  hull.position.set(0, 0.22, 0)
  g.add(hull)
  // keel beam now on top
  box(k, g, 3.2, 0.12, 0.12, C.woodDark, 0, 0.98, 0)
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    box(k, g, 0.1, 0.1, 1.1, C.woodDark, x, 0.72, 0)
  }
  // scattered oars trailing west
  for (let i = 0; i < 4; i++) {
    const oar = new THREE.Group()
    const shaft = cyl(k, oar, 0.025, 0.025, 1.7, 6, C.woodLight, 0, 0, 0)
    shaft.rotation.z = Math.PI / 2
    box(k, oar, 0.34, 0.04, 0.14, C.wood, 0.95, 0, 0)
    oar.position.set(-1.6 - i * 0.25, 0.12, 1.0 + (i % 2) * 0.35)
    oar.rotation.y = 0.25 + i * 0.12
    g.add(oar)
  }
  // bow locker + stroke oar
  box(k, g, 0.5, 0.36, 0.44, C.woodDark, 1.5, 0.4, 0.2)
  bulb(k, g, 1.5, 0.62, 0.42, 0xffd898, 0.08)
  return g
}

function heroFogwhistle(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.2, 'coast')
  const D = 0.6
  const hull = buildHullGroup(k, { length: 3.0, width: 1.2, depth: D, bow: 0.7, stern: 0.3, color: 0x6a5a44, salt: true })
  hull.position.y = D + 0.08
  g.add(hull)
  const deckY = D + 0.14
  // three bronze whistle pipes
  const pipes: Array<[number, number]> = [[-0.55, 1.5], [0, 2.0], [0.55, 1.25]]
  for (const [x, h] of pipes) {
    cyl(k, g, 0.09, 0.12, h, 12, C.bronze, x, deckY + h / 2, 0, { metalness: 0.8, roughness: 0.3 })
    cyl(k, g, 0.05, 0.2, 0.28, 14, 0xb88a4a, x, deckY + h + 0.12, 0, { metalness: 0.8, roughness: 0.3 })
  }
  box(k, g, 0.7, 0.4, 0.5, C.woodDark, 0.2, deckY + 0.2, 0.4)
  bulb(k, g, 0.2, deckY + 0.45, 0.62, 0xffd898, 0.09)
  propLectern(k, g, 0xb88a4a, 0.8).position.set(1.0, deckY, -0.2)
  return g
}

function heroSaltwright(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.9, 'coast')
  const D = 0.7
  const hull = buildHullGroup(k, { length: 4.2, width: 1.7, depth: D, bow: 0.2, stern: 0.2, color: 0x6a5a44, salt: true })
  hull.position.y = D + 0.08
  g.add(hull)
  const deckY = D + 0.14
  // evaporation pans racked in two rows
  for (let i = 0; i < 4; i++) {
    const x = -1.4 + i * 0.9
    box(k, g, 0.72, 0.1, 0.5, C.stoneLight, x, deckY + 0.05, -0.25)
    box(k, g, 0.6, 0.03, 0.38, 0xb8d8d8, x, deckY + 0.11, -0.25, { roughness: 0.25, metalness: 0.2, cast: false })
  }
  // lens condensers
  for (const x of [-1.0, 0.9]) {
    cyl(k, g, 0.05, 0.07, 1.1, 8, C.timber, x, deckY + 0.55, 0.45)
    const lens = box(k, g, 0.5, 0.36, 0.06, 0x8ad8e8, x, deckY + 1.15, 0.45,
      { metalness: 0.4, roughness: 0.1, emissive: 0x2a8aaa, emissiveIntensity: 0.5 })
    lens.rotation.x = -0.3
  }
  bulb(k, g, -1.0, deckY + 1.2, 0.55, 0xd8f4f4, 0.08)
  propChest(k, g, 0xe8f4f4, 0.8).position.set(1.6, deckY, 0.3)
  return g
}

function heroCommodore(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.3, 'coast')
  const D = 1.1
  const hull = buildHullGroup(k, { length: 4.8, width: 1.8, depth: D, bow: 0.85, stern: 0.35, sheer: 0.5, color: 0x6a5a44, salt: true })
  hull.position.y = D + 0.05
  g.add(hull)
  const deckY = D + 0.12
  // stern castle
  box(k, g, 1.3, 1.0, 1.3, C.wood, -1.5, deckY + 0.5, 0)
  box(k, g, 1.4, 0.14, 1.4, C.woodDark, -1.5, deckY + 1.05, 0)
  for (const z of [-0.35, 0.35]) {
    box(k, g, 0.06, 0.34, 0.3, C.iron, -0.83, deckY + 0.6, z)
    box(k, g, 0.04, 0.26, 0.22, 0x8ad8e8, -0.79, deckY + 0.6, z,
      { emissive: 0x3a8aaa, emissiveIntensity: 0.9, cast: false })
  }
  bulb(k, g, -0.78, deckY + 0.62, 0, 0x9fe0ff, 0.08)
  // wheel post + wheel
  cyl(k, g, 0.05, 0.07, 0.8, 8, C.timber, 0.2, deckY + 0.4, 0)
  const wheel = modFlywheel(k, g, 0.28, C.woodDark, 0)
  wheel.position.set(0.2, deckY + 0.85, 0.12)
  // mast stub + pennant
  cyl(k, g, 0.06, 0.09, 2.0, 8, C.timber, -0.4, deckY + 1.0, 0)
  box(k, g, 0.7, 0.28, 0.04, C.cloth, -0.05, deckY + 1.8, 0)
  propCrate(k, g, 0.8).position.set(1.3, deckY, 0.3)
  return g
}

function heroMirrorbell(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.7, 'coast')
  const D = 0.5
  const hull = buildHullGroup(k, { length: 3.6, width: 1.5, depth: D, bow: 0.3, stern: 0.3, color: 0x5a4a38, salt: true })
  hull.position.y = D + 0.06
  g.add(hull)
  const deckY = D + 0.12
  const frame = modBellFrame(k, g, 1.25, C.bronzeGreen)
  frame.position.set(-0.2, deckY, 0)
  propChest(k, g, C.copper, 0.9).position.set(1.1, deckY, 0.4)
  propLectern(k, g, 0x6a9a7a, 0.8).position.set(-1.3, deckY, 0.4)
  // keeper lantern on the frame
  bulb(k, g, 0.7, deckY + 1.7, 0.3, 0xffe2a8, 0.1)
  return g
}

function heroGalley(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.9, 'coast')
  // still water patch in the ribs
  const water = cyl(k, g, 2.6, 2.6, 0.05, 28, C.waterDark, 0, 0.05, 0, { roughness: 0.15, metalness: 0.4, cast: false })
  water.scale.z = 0.7
  // keel + ribs
  box(k, g, 3.8, 0.18, 0.22, C.woodDark, 0, 0.22, 0)
  for (let i = 0; i < 5; i++) {
    const x = -1.6 + i * 0.8
    const rib = torus(k, g, 0.85, 0.09, C.wood, x, 0.28, 0, { roughness: 0.9 }, Math.PI, 6, 18)
    rib.rotation.y = Math.PI / 2
    rib.scale.set(1, 0.85 + (i % 2) * 0.15, 1)
    for (const sz of [-1, 1]) {
      sph(k, g, 0.07, 0xc8dcd4, x + (i % 2) * 0.05, 0.5 + (i % 3) * 0.2, sz * 0.7, {}, 7, 5)
    }
  }
  // tilted mast + manifest plank
  const mast = cyl(k, g, 0.06, 0.09, 2.6, 8, C.woodDark, -0.3, 1.3, 0)
  mast.rotation.z = 0.22
  const plank = box(k, g, 0.5, 0.34, 0.06, C.woodLight, -0.05, 1.9, 0.12)
  plank.rotation.z = 0.22
  // strongbox in the ribs
  propChest(k, g, 0x8aa8b8, 0.95).position.set(0.7, 0.2, 0.2)
  bulb(k, g, 0.7, 0.55, 0.5, 0x9fd8e8, 0.09)
  // broken planks
  for (const [x, z, r] of [[-1.8, 0.9, 0.4], [1.7, -0.8, -0.3], [0.2, 1.2, 0.1]] as const) {
    const p = box(k, g, 1.1, 0.07, 0.18, C.woodDark, x, 0.12, z)
    p.rotation.y = r
  }
  return g
}

function heroBrineBarge(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.7, 'coast')
  const D = 0.8
  const hull = buildHullGroup(k, { length: 4.0, width: 1.6, depth: D, bow: 0.15, stern: 0.15, color: 0x5a4a38, salt: true })
  hull.position.y = D + 0.06
  g.add(hull)
  const deckY = D + 0.12
  // broken mast
  cyl(k, g, 0.07, 0.1, 1.7, 8, C.timber, -0.4, deckY + 0.85, 0)
  box(k, g, 1.1, 0.1, 0.1, C.woodDark, -0.4, deckY + 1.5, 0)
  // helm post + fused manifest plate
  cyl(k, g, 0.05, 0.07, 0.9, 8, C.timber, 1.1, deckY + 0.45, 0)
  box(k, g, 0.44, 0.34, 0.06, 0xc8c8b8, 1.1, deckY + 0.85, 0.05)
  bulb(k, g, 1.1, deckY + 0.85, 0.1, 0xd8e8e8, 0.07)
  propBarrel(k, g, 0.9).position.set(-1.4, deckY, 0.3)
  propBarrel(k, g, 0.75).position.set(-1.0, deckY, -0.3)
  propCrystals(k, g, C.salt, 5, 0.9).position.set(1.6, deckY, -0.3)
  return g
}

function heroAnchorage(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.1, 'coast')
  modPlatform(k, g, { w: 5.2, d: 1.7 }).position.set(0, 0, 0)
  for (const x of [-1.8, 0, 1.8]) propBollard(k, g, 1.1).position.set(x, 0.78, 0.5)
  // hanging rest lanterns
  for (const x of [-1.6, 1.4]) {
    cyl(k, g, 0.05, 0.07, 1.5, 8, C.timber, x, 1.5, -0.5)
    box(k, g, 0.7, 0.07, 0.07, C.timber, x + 0.25, 2.2, -0.5)
    bulb(k, g, x + 0.55, 2.05, -0.5, 0xf4c87a, 0.13)
  }
  // berth-master board
  box(k, g, 0.1, 1.4, 0.1, C.timber, 2.2, 0.7, -0.4)
  box(k, g, 0.8, 0.55, 0.08, 0x3a4a4a, 2.2, 1.4, -0.4)
  box(k, g, 0.5, 0.05, 0.03, 0xd8e8e8, 2.2, 1.5, -0.35)
  propChest(k, g, C.woodLight, 0.9).position.set(-0.4, 0.78, 0.3)
  return g
}

function heroTidemill(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.9, 'coast')
  // millpond
  const pond = cyl(k, g, 1.7, 1.7, 0.06, 26, C.water, -1.3, 0.06, 1.5, { roughness: 0.15, metalness: 0.3, cast: false })
  pond.scale.z = 0.7
  // stone millhouse
  box(k, g, 2.2, 1.8, 1.8, C.stone, 0.5, 0.9, -0.3, { roughness: 0.95 })
  const roofShape = new THREE.Shape()
  roofShape.moveTo(-1.25, 0); roofShape.lineTo(1.25, 0); roofShape.lineTo(0, 0.8); roofShape.closePath()
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.1, bevelEnabled: false })
  roofGeo.translate(0, 0, -1.05)
  const roof = new THREE.Mesh(roofGeo, mat(k, C.woodDark, { roughness: 0.9 }))
  roof.position.set(0.5, 1.8, -0.3)
  roof.castShadow = true
  roof.receiveShadow = true
  g.add(roof)
  // door + loft window
  box(k, g, 0.6, 1.1, 0.1, C.woodDark, 0.5, 0.55, 0.62)
  box(k, g, 0.5, 0.44, 0.08, 0xffe8a8, 0.5, 1.5, 0.62, { emissive: 0xffd898, emissiveIntensity: 1.8, cast: false })
  glowAt(k, 0.5, 1.5, 0.7)
  // waterwheel on the front wall
  const wheel = modWaterWheel(k, g, 1.15)
  wheel.position.set(-0.9, 1.15, 0.75)
  const axle = cyl(k, g, 0.12, 0.12, 0.7, 12, C.iron, -0.9, 1.15, 0.5, { metalness: 0.7 })
  axle.rotation.x = Math.PI / 2
  // sluice channel
  box(k, g, 1.4, 0.14, 0.5, C.stoneDark, -1.9, 0.12, 1.0)
  box(k, g, 1.2, 0.05, 0.34, C.water, -1.9, 0.2, 1.0, { cast: false })
  propSack(k, g, 0.9).position.set(1.8, 0, 0.7)
  propSack(k, g, 0.75).position.set(2.1, 0, 0.3)
  return g
}

function heroStormwatch(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.5, 'coast')
  // bastion wall
  modWall(k, g, { w: 4.6, h: 1.8, variant: 'fort' }).position.set(0.3, 0, -0.9)
  // gate arch in front of the wall
  const arch = modArch(k, g, { w: 1.5, h: 1.5, s: 1.1 })
  arch.position.set(0.6, 0, 0.1)
  box(k, g, 1.0, 1.3, 0.1, C.woodDark, 0.6, 0.65, 0.35)
  // corner watch tower
  const tower = modTower(k, g, { h: 3.0, w: 1.3, lampRoom: true, crenels: true })
  tower.position.set(-2.0, 0, -0.9)
  // signal flag line
  box(k, g, 2.6, 0.04, 0.04, C.iron, -0.7, 3.0, -0.9)
  box(k, g, 0.3, 0.2, 0.04, 0xe8c898, 0.4, 2.95, -0.9)
  propCrate(k, g, 0.9).position.set(2.4, 0, 0.4)
  propCrate(k, g, 0.7).position.set(2.9, 0, 0.0)
  return g
}

function heroOverlook(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 3.5, 'coast')
  // stilts
  for (const [x, z] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]] as const) {
    cyl(k, g, 0.09, 0.12, 2.2, 8, C.woodDark, x, 1.1, z)
  }
  box(k, g, 2.6, 0.2, 2.1, C.wood, 0, 2.2, 0)
  // map room
  box(k, g, 2.2, 1.3, 1.7, 0x6a5c50, 0, 2.95, 0)
  // big etched map window
  box(k, g, 1.7, 0.85, 0.08, C.iron, 0, 3.0, 0.88)
  box(k, g, 1.5, 0.68, 0.05, 0x3a4a58, 0, 3.0, 0.93,
    { emissive: 0x4a3a6a, emissiveIntensity: 0.5 })
  for (const y of [2.85, 3.1]) box(k, g, 1.3, 0.03, 0.03, 0xd8b8f2, 0, y, 0.97,
    { emissive: 0xb896e8, emissiveIntensity: 0.8, cast: false })
  for (const x of [-0.5, 0.2, 0.6]) box(k, g, 0.03, 0.6, 0.03, 0xd8b8f2, x, 3.0, 0.97,
    { emissive: 0xb896e8, emissiveIntensity: 0.8, cast: false })
  bulb(k, g, -0.3, 3.05, 1.0, 0xfff2c8, 0.07)
  // roof + antenna
  box(k, g, 2.5, 0.16, 2.0, C.woodDark, 0, 3.68, 0)
  cyl(k, g, 0.03, 0.04, 1.1, 6, C.metalDark, 0, 4.3, 0)
  bulb(k, g, 0, 4.9, 0, 0xd8b8f2, 0.08)
  // telescope east
  const scope = cyl(k, g, 0.09, 0.12, 0.9, 12, C.bronze, 1.35, 3.2, 0.2, { metalness: 0.7 })
  scope.rotation.z = -1.1
  propCrate(k, g, 0.8).position.set(-1.3, 0, 0.9)
  return g
}

function heroHeliograph(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.2, 'dunes')
  // central mast tower
  box(k, g, 0.7, 3.4, 0.7, 0x655b66, 0, 1.7, 0)
  for (const y of [0.8, 1.7, 2.6]) box(k, g, 0.78, 0.1, 0.78, C.metalDark, 0, y, 0)
  box(k, g, 2.8, 0.12, 0.12, C.metalDark, 0, 3.4, 0)
  for (const x of [-1.05, -0.35, 0.35, 1.05]) {
    const mirror = box(k, g, 0.5, 0.5, 0.06, C.mirror, x, 3.4, 0,
      { metalness: 0.95, roughness: 0.08, emissive: 0xffe2a6, emissiveIntensity: 0.25 })
    mirror.rotation.x = -0.35
  }
  bulb(k, g, 0, 3.5, 0.1, 0xffe2a6, 0.1)
  // equipment cabinet + shutter
  box(k, g, 0.9, 1.1, 0.6, 0x76616a, 0.7, 0.55, 0.5)
  box(k, g, 0.7, 0.1, 0.5, C.copper, 0.7, 1.15, 0.5)
  // low mirror racks
  const r1 = modMirrorRack(k, g, 3, 0.8)
  r1.position.set(-2.3, 0, 0.7)
  r1.rotation.y = 0.3
  const r2 = modMirrorRack(k, g, 3, 0.8)
  r2.position.set(2.3, 0, 0.7)
  r2.rotation.y = -0.3
  modLampPost(k, g, { h: 2.2, color: 0xe9a66f, s: 0.8 }).position.set(-2.9, 0, -0.8)
  modLampPost(k, g, { h: 2.2, color: 0xe9a66f, s: 0.8 }).position.set(2.9, 0, -0.8)
  propCrate(k, g, 0.8).position.set(-1.2, 0, 1.2)
  propCrate(k, g, 0.7).position.set(1.4, 0, 1.3)
  return g
}

function heroBloomvault(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.3, 'canopy')
  // terraced garden steps
  const terraces: Array<[number, number, number]> = [[5.0, 1.1, 1.1], [4.2, 0.9, 0.3], [3.4, 0.8, -0.5]]
  for (const [w, d, z] of terraces) {
    box(k, g, w, 0.4, d, C.stoneDark, 0, 0.2, z)
    box(k, g, w - 0.2, 0.1, d - 0.15, C.leaf, 0, 0.44, z)
  }
  // vault hall at the back
  box(k, g, 2.8, 1.8, 1.6, 0x5d7163, 0, 0.9, -1.5)
  box(k, g, 3.0, 0.2, 1.8, C.stoneDark, 0, 1.85, -1.5)
  // arched door
  box(k, g, 0.8, 1.2, 0.1, 0x24382e, 0, 0.7, -0.68)
  torus(k, g, 0.4, 0.08, C.stoneLight, 0, 1.3, -0.66, {}, Math.PI, 6, 16)
  // seed pod windows
  for (const x of [-0.9, 0, 0.9]) {
    box(k, g, 0.4, 0.5, 0.08, 0x315044, x, 1.2, -0.68)
    sph(k, g, 0.13, 0xa9dfa5, x, 1.2, -0.62,
      { emissive: 0x6ac878, emissiveIntensity: 1.4, cast: false }, 10, 8)
  }
  glowAt(k, 0, 1.2, -0.6)
  // front columns
  for (const x of [-1.6, -0.55, 0.55, 1.6]) {
    cyl(k, g, 0.1, 0.13, 1.7, 8, 0x617263, x, 0.85, -0.2)
  }
  // side vault cabinets + lamps
  box(k, g, 0.9, 1.3, 0.7, 0x6a5d58, -2.3, 0.65, -0.8)
  box(k, g, 0.9, 1.3, 0.7, 0x526d66, 2.3, 0.65, -0.8)
  modLampPost(k, g, { h: 2.0, color: 0xa9dfa5, s: 0.8 }).position.set(-2.6, 0, 0.8)
  modLampPost(k, g, { h: 2.0, color: 0xe9a66f, s: 0.8 }).position.set(2.6, 0, 0.8)
  return g
}

function heroTerminus(k: Kit): THREE.Group {
  const g = new THREE.Group()
  buildGround(k, g, 4.7, 'ruins')
  // track + platform
  modTrack(k, g, 5.4).position.set(0, 0, 1.5)
  box(k, g, 5.4, 0.5, 1.5, C.concrete, -0.3, 0.25, 0.2)
  box(k, g, 5.4, 0.08, 0.12, 0xb9a6ff, -0.3, 0.53, 0.92, { emissive: 0x6a4aaa, emissiveIntensity: 0.7 })
  // station hall
  box(k, g, 2.6, 2.3, 1.7, 0x605877, -1.4, 1.15, -1.0)
  box(k, g, 2.8, 0.2, 1.9, 0x43394f, -1.4, 2.4, -1.0)
  for (const x of [-2.1, -1.4, -0.7]) {
    box(k, g, 0.42, 0.7, 0.08, 0x373849, x, 1.5, -0.12)
    box(k, g, 0.3, 0.56, 0.05, 0x709297, x, 1.5, -0.07,
      { emissive: 0x3a6a78, emissiveIntensity: 0.8, cast: false })
  }
  box(k, g, 0.7, 1.2, 0.1, 0x2a2438, -1.4, 0.6, -0.12)
  // platform canopy
  for (const x of [-2.4, 1.8]) cyl(k, g, 0.07, 0.09, 2.0, 8, C.metalDark, x, 1.0, 0.3)
  box(k, g, 4.6, 0.14, 1.3, 0x43394f, -0.3, 2.05, 0.3)
  box(k, g, 4.6, 0.06, 0.1, 0xba9bbb, -0.3, 2.14, 0.9)
  // signal gantry
  for (const x of [1.9, 2.7]) cyl(k, g, 0.07, 0.09, 2.6, 8, C.metalDark, x, 1.3, 1.5)
  box(k, g, 1.2, 0.1, 0.1, C.metalDark, 2.3, 2.6, 1.5)
  const sigColors = [0xff8fc7, 0x76d8e0, 0xffe4b2]
  sigColors.forEach((c, i) => {
    box(k, g, 0.22, 0.3, 0.16, C.iron, 1.95 + i * 0.35, 2.35, 1.5)
    bulb(k, g, 1.95 + i * 0.35, 2.35, 1.6, c, 0.08)
  })
  modLampPost(k, g, { h: 2.4, color: 0xb9a6ff, s: 0.85 }).position.set(-2.6, 0.5, 0.6)
  return g
}

const HERO_BUILDERS: Partial<Record<string, (k: Kit) => THREE.Group>> = {
  longboat: heroLongboat,
  fogwhistle: heroFogwhistle,
  saltwrightbarge: heroSaltwright,
  commodorebarge: heroCommodore,
  mirrorbell: heroMirrorbell,
  sunkengalley: heroGalley,
  brinebarge: heroBrineBarge,
  fleetanchorage: heroAnchorage,
  tidemill: heroTidemill,
  stormwatch: heroStormwatch,
  overlook: heroOverlook,
  heliograph: heroHeliograph,
  bloomvault: heroBloomvault,
  terminus: heroTerminus,
}

// ---------------------------------------------------------------------------
// Composer entry + model factory
// ---------------------------------------------------------------------------

/**
 * Build one frontier site model. Works for every owned id; hero ids use
 * their hand builder, all others the data-driven theme composer.
 */
export function buildFrontierSite(siteId: string, ctx: ModelContext): BuiltModel {
  if (!FRONTIER_SET.has(siteId)) {
    throw new Error(
      `sitesFrontier: "${siteId}" is not an L11 frontier site (L10 owns the core set; unknown id)`,
    )
  }
  const id = siteId
  const k = makeKit(ctx, accentFor(id))
  const root = new THREE.Group()
  root.name = `site:${id}`

  const hero = HERO_BUILDERS[id]
  if (hero) {
    root.add(hero(k))
  } else {
    const theme = classifyFrontierSite(id)
    composeGeneric(k, root, id, theme)
  }

  // Guarantee a glow anchor even for compositions without an explicit bulb.
  if (!k.glowSet) {
    const bb = new THREE.Box3().setFromObject(root)
    const gx = THREE.MathUtils.clamp(bb.max.x * 0.62, 1.1, 2.6)
    const gz = THREE.MathUtils.clamp(bb.max.z * 0.62, 1.1, 2.6)
    cyl(k, root, 0.12, 0.16, 0.5, 8, C.metalDark, gx, 0.25, gz)
    bulb(k, root, gx, 0.6, gz, k.accent, 0.13)
  }

  k.glow.name = 'glow'
  k.label.name = 'label'
  root.add(k.glow)
  root.add(k.label)

  const bounds = new THREE.Box3().setFromObject(root)
  const topY = Number.isFinite(bounds.max.y) ? bounds.max.y : 2
  k.label.position.set(0, topY + 0.7, 0)

  // Shared pulse animation for every emissive material in this model.
  k.anims.push((_dt, time) => {
    for (const [m, base] of k.pulses) {
      m.emissiveIntensity = base * (0.72 + 0.28 * Math.sin(time * 2.3 + (ctx.seed % 9) * 0.7))
    }
  })

  return {
    root,
    anchors: { glow: k.glow, label: k.label },
    update: (dt, time) => {
      for (const anim of k.anims) anim(dt, time)
    },
  }
}

/** Registry factory: desc.siteId (or the `site:<id>` kind) selects the site. */
export const siteFrontierFactory: ModelFactory<SiteModelDesc> = (desc, ctx) => {
  const raw =
    desc.siteId ??
    (desc.kind.startsWith('site:') ? desc.kind.slice('site:'.length) : desc.kind)
  return buildFrontierSite(raw, ctx)
}

// Register one `site:<id>` kind for every owned id.
for (const id of FRONTIER_SITE_IDS) {
  registerModel<SiteModelDesc>(`site:${id}`, siteFrontierFactory)
}

// ---------------------------------------------------------------------------
// World layer — places all owned sites at their tile-centre coordinates.
// ---------------------------------------------------------------------------

/**
 * Build the L11 frontier-sites layer. Coordinates follow the same rule as
 * colony structures: SITES tile index -> world() pixels (x*16+8) -> pxToU,
 * i.e. the tile centre in 3D units.
 */
export function createFrontierSitesLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'frontier-sites-layer'
  const models: BuiltModel[] = []

  for (const id of FRONTIER_SITE_IDS) {
    const ctx: ModelContext = {
      quality: deps.quality,
      time: 0,
      seed: seedForSite(id),
      palette: deps.materials.palette,
      materials: deps.materials,
    }
    const built = buildFrontierSite(id, ctx)
    const p = world(SITES[id])
    built.root.position.set(pxToU(p.x), 0, pxToU(p.y))
    built.root.name = `frontier-site:${id}`
    group.add(built.root)
    models.push(built)
  }

  return {
    group,
    update: (dt, time) => {
      for (const m of models) m.update?.(dt, time)
    },
    dispose: () => {
      // Materials are shared/owned by the MaterialLibrary; only geometries
      // created by this layer are disposed here.
      group.traverse(o => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
      group.clear()
      models.length = 0
    },
  }
}
