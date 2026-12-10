#!/usr/bin/env node
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const effects = [
  'fire/campfire',
  'lightning/plasma-ball',
  'scifi/hologram',
  'scifi/energy-core',
]
const fps = 12
const seed = 7
const staging = join(root, '.pixel-effects-tmp')
const output = join(root, 'public/assets/fx')

rmSync(staging, { recursive: true, force: true })
mkdirSync(output, { recursive: true })

const render = join(root, 'node_modules/pixelfx/tools/render.mjs')
const result = spawnSync(process.execPath, [
  render,
  ...effects,
  '--sheet',
  '--fps', String(fps),
  '--seed', String(seed),
  '--out', staging,
], { cwd: root, stdio: 'inherit' })

if (result.status !== 0) process.exit(result.status ?? 1)

for (const id of effects) {
  const [category, name] = id.split('/')
  copyFileSync(
    join(staging, category, name, `${name}.json`),
    join(output, `${name}.json`),
  )
  // Lossless WebP keeps the exact pixels while substantially reducing startup transfer size.
  const webp = spawnSync('cwebp', [
    '-lossless', '-z', '9', '-mt', '-quiet',
    join(staging, category, name, `${name}.png`),
    '-o', join(output, `${name}.webp`),
  ], { cwd: root, stdio: 'inherit' })
  if (webp.status !== 0) {
    console.error('cwebp is required to encode lossless WebP sprite sheets')
    process.exit(webp.status ?? 1)
  }
}

rmSync(staging, { recursive: true, force: true })
console.log(`Rendered ${effects.length} pixelfx sprite sheets at ${fps} fps into public/assets/fx`)
