import { describe, expect, it } from 'vitest'
import { assetName, fullscreenShortcut, gameUrl } from './runtime.cjs'

describe('desktop runtime', () => {
  it('serves the game and its bundled scripts and styles from a stable origin', () => {
    expect(assetName(gameUrl)).toBe('index.html')
    expect(assetName('neonstead://game/assets/index-bf90_A.js')).toBe('assets/index-bf90_A.js')
    expect(assetName('neonstead://game/assets/index-bf90_A.css')).toBe('assets/index-bf90_A.css')
    expect(assetName('neonstead://game/assets/image.png')).toBe('assets/image.png')
    expect(assetName('neonstead://game/assets/fx/campfire.png')).toBe('assets/fx/campfire.png')
    expect(assetName('neonstead://game/assets/fx/campfire.json')).toBe('assets/fx/campfire.json')
    expect(assetName('neonstead://game/icons/icon-192.png')).toBe('icons/icon-192.png')
    expect(assetName('neonstead://game/manifest.webmanifest')).toBe('manifest.webmanifest')
    expect(assetName('neonstead://game/sw.js')).toBe('sw.js')
    expect(assetName('neonstead://game/assets/../desktop/main.cjs')).toBeUndefined()
    expect(assetName('neonstead://game/assets/%2e%2e%2findex.js')).toBeUndefined()
    expect(assetName('neonstead://elsewhere/index.html')).toBeUndefined()
    expect(assetName('https://game/index.html')).toBeUndefined()
    expect(assetName('not a url')).toBeUndefined()
  })

  it('matches only the desktop fullscreen shortcuts on key down', () => {
    expect(fullscreenShortcut({ type: 'keyDown', key: 'F11' })).toBe(true)
    expect(fullscreenShortcut({ type: 'keyDown', key: 'Enter', alt: true })).toBe(true)
    expect(fullscreenShortcut({ type: 'keyDown', key: 'F11', control: true })).toBe(false)
    expect(fullscreenShortcut({ type: 'keyDown', key: 'Enter' })).toBe(false)
    expect(fullscreenShortcut({ type: 'keyUp', key: 'F11' })).toBe(false)
  })
})
