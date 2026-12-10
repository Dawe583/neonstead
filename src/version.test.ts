import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { APP_VERSION } from './version'

it('exposes the package semantic version to the running game', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  expect(APP_VERSION).toBe(pkg.version)
  expect(APP_VERSION).toMatch(/^0\.\d+\.\d+$/)
})
