// Export the same hierarchical meshes and material colors used by the live world.
// Vite resolves the existing TypeScript modules without a second package tree.
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { resolve } from 'node:path'

const dir = resolve(process.argv[2] ?? 'art-src/models')
await mkdir(dir, { recursive: true })
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const vite = await createServer({
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})
try {
  const load = (path) => vite.ssrLoadModule('/src/' + path)
  const { MaterialLibrary } = await load('render3d/core/MaterialLibrary.ts')
  const { createActorForView } = await load('render3d/actors/index.ts')
  await load('render3d/models/index.ts')
  const { createModel } = await load('render3d/core/ModelRegistry.ts')
  const { facilityOrder, crewOrder } = await load('data/colony.ts')
  const { caravanOrder } = await load('data/caravan.ts')
  const { buildRoom } = await load('render3d/room.ts')
  const { interiorIds } = await load('data/interiors.ts')
  const materials = new MaterialLibrary()
  const ctx = { quality: 'high', materials, palette: materials.palette, seed: 42, time: 0 }
  async function save(name, root) {
    root.updateMatrixWorld(true)
    const glb = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true })
    await writeFile(resolve(dir, name + '.glb'), new Uint8Array(glb))
    console.log(name)
  }
  for (const id of ['warden', ...crewOrder, ...caravanOrder]) {
    const kind = id === 'warden' ? 'warden' : crewOrder.includes(id) ? 'crew' : 'settler'
    const rig = createActorForView({ id, kind, roleId: id, isPlayer: false }, ctx)
    rig.ring.visible = false
    await save('actor-' + id, rig.root)
    rig.dispose?.()
  }
  for (const id of facilityOrder) {
    const model = createModel('building:' + id, { kind: id, tier: 3, progress: 1, seed: 42 }, ctx)
    await save('facility-' + id, model.root)
    model.dispose?.()
  }
  for (const id of interiorIds) {
    const room = buildRoom(id)
    await save('room-' + id, room.group)
    room.dispose()
  }
  materials.dispose()
} finally {
  await vite.close()
}
