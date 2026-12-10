import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import packageConfig from '../../package.json'

describe('desktop release artifact naming', () => {
  it('uses consistent platform, architecture and version naming for configured targets', () => {
    expect(packageConfig.build.linux.artifactName).toBe('${productName}-${version}-linux-${arch}.${ext}')
    expect(packageConfig.build.win.artifactName).toBe('${productName}-${version}-windows-${arch}-setup.${ext}')
    expect(packageConfig.build.mac.artifactName).toBe('${productName}-${version}-mac-${arch}.${ext}')
  })
})

it('keeps production dependency audit enforcement in local CI', () => {
  expect(packageConfig.scripts['audit:prod']).toBe('npm audit --omit=dev')
})

it('allows slow shared CI runners enough time for correctness tests', () => {
  expect(packageConfig.scripts.test).toContain('--testTimeout=15000')
})

it('uses the generated platform icons for desktop packages', () => {
  expect(packageConfig.build.mac.icon).toBe('build/icon.icns')
  expect(packageConfig.build.win.icon).toBe('build/icon.ico')
  expect(packageConfig.build.linux.icon).toBe('build/icon.png')
  for (const icon of [packageConfig.build.mac.icon, packageConfig.build.win.icon, packageConfig.build.linux.icon]) {
    expect(existsSync(resolve(process.cwd(), icon))).toBe(true)
  }
})
