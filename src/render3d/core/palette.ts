import type { Palette3D } from '../contracts'

/**
 * Neonstead frontier palette for the high-detail 3D client.
 * Warm dust/copper base with mint/cyan neon accents and a violet night.
 * Numbers are hex literals consumed by THREE.Color.
 */
export const PALETTE: Palette3D = {
  sand: 0xd8a06b,
  sandDark: 0xb07a4e,
  dirt: 0x7c543a,
  road: 0x47404c,
  roadLine: 0xe7b14c,
  copper: 0xc9814c,
  rust: 0x9c5a3c,
  metal: 0x718096,
  metalDark: 0x39415a,
  teal: 0x2fa89b,
  mint: 0x7fe3c8,
  cyan: 0x67e8f9,
  neonPink: 0xff7ab8,
  gold: 0xf2c14e,
  wood: 0x8a5a3b,
  woodDark: 0x5b3a26,
  foliage: 0x4f8a5b,
  foliageBiolume: 0x7ff0c8,
  water: 0x2f86b0,
  waterDeep: 0x14304a,
  night: 0x14122b,
  fog: 0x2b2342,
}

/** CSS counterparts for the React HUD (kept in sync with tokens.css). */
export const CSS_ACCENT = {
  mint: '#7fe3c8',
  cyan: '#67e8f9',
  gold: '#f2c14e',
  pink: '#ff7ab8',
  copper: '#c9814c',
} as const
