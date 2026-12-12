import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const {version} = JSON.parse(readFileSync('package.json'))
await build({entryPoints:['blender/engine.ts'], platform:'node', format:'esm', bundle:true,
  outfile:'blender/out/engine.mjs', define:{__NEONSTEAD_VERSION__: JSON.stringify(version)}})
const mode = process.argv[2] || 'play'
if (mode === 'bundle') process.exit(0)
if (!['play','check','render'].includes(mode)) throw Error('Expected play, check, render or bundle')
const options = mode === 'play' ? [] : ['-b']
const result = spawnSync(process.env.BLENDER || 'blender', [...options,'--factory-startup','-t','4',
  '--python-exit-code','1','-P','blender/frontier.py','--',mode], {
    stdio:'inherit',env:{...process.env, NEONSTEAD_NODE:process.execPath}})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
