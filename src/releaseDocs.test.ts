import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { APP_VERSION } from './version'

it('keeps release documentation aligned with the package version', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  expect(lock.version).toBe(APP_VERSION)
  expect(lock.packages[''].version).toBe(APP_VERSION)
  expect(readFileSync('CHANGELOG.md', 'utf8')).toContain(`## [${APP_VERSION}]`)
  expect(readFileSync('docs/RELEASE.md', 'utf8')).toContain(`Neonstead \`${APP_VERSION}\``)
})

it('documents the required launch verification surfaces', () => {
  const release = readFileSync('docs/RELEASE.md', 'utf8')
  for (const surface of ['New game', 'Continue', 'Migration', 'Epilogue', 'Controls', 'Accessibility', 'English copy', 'Performance', 'Resize/fullscreen', 'Desktop package', 'Web build']) {
    expect(release).toContain(surface)
  }
  expect(release).toContain('window.__neonstead.version')
})
