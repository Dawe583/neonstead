#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sfxr } from 'jsfxr'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(root, 'art-src/audio')
const presets = ['pickupCoin', 'laserShoot', 'explosion', 'powerUp', 'hitHurt', 'jump', 'blipSelect', 'click']

mkdirSync(output, { recursive: true })
for (const preset of presets) {
  const wave = sfxr.toWave(sfxr.generate(preset))
  const base64 = wave.dataURI.split(',')[1]
  writeFileSync(join(output, `${preset}.wav`), Buffer.from(base64, 'base64'))
}
console.log(`Rendered ${presets.length} jsfxr reference sounds into art-src/audio`)
