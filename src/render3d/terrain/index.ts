/**
 * L01 Terrain lane barrel.
 *
 * World3D integration:
 *   import { createTerrainLayer } from './terrain'
 *   const terrain = createTerrainLayer({ materials: this.materials, quality: 'high' })
 *   scene.add(terrain.group)
 *   // in dispose: terrain.dispose()
 * The layer replaces the temporary flat ground plane + clearing disc in
 * World3D (the orchestrator removes those; this lane cannot edit World3D).
 */
export { createTerrainLayer } from './createTerrainLayer'
export { paintChunk } from './paintTerrain'
export * from './terrainMath'
export * from './terrainPalette'
