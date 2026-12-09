#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import texturePacker from 'free-tex-packer-core'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const input = join(root, 'art-src/sprites')
const output = join(root, 'public/assets/atlas')

if (!existsSync(input)) {
  console.log('No art-src/sprites directory yet; add PNG sprites and rerun npm run assets:atlas.')
  process.exit(0)
}

const files = readdirSync(input).filter(file => file.toLowerCase().endsWith('.png')).sort()
if (!files.length) {
  console.log('No PNG sprites found in art-src/sprites.')
  process.exit(0)
}

const images = files.map(file => ({ path: file, contents: readFileSync(join(input, file)) }))
const options = {
  textureName: 'neonstead-sprites',
  width: 2048,
  height: 2048,
  exporter: 'Phaser3',
  packer: 'OptimalPacker',
  scaleMethod: 'NEAREST_NEIGHBOR',
  textureFormat: 'png',
}

texturePacker(images, options, (packed, error) => {
  if (error) {
    console.error(error)
    process.exit(1)
  }
  mkdirSync(output, { recursive: true })
  for (const file of packed) writeFileSync(join(output, file.name), file.buffer)
  console.log(`Packed ${files.length} sprites into ${output}`)
})
