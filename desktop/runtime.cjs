const gameUrl = process.env.NEONSTEAD_DEV_URL || 'neonstead://game/index.html'

function assetName(raw) {
  let url
  try {
    url = new URL(raw)
  } catch {
    return undefined
  }
  if (url.protocol !== 'neonstead:' || url.host !== 'game' || url.username || url.password) return undefined
  if (url.pathname === '/index.html') return 'index.html'
  if (url.pathname === '/manifest.webmanifest' || url.pathname === '/sw.js') return url.pathname.slice(1)
  if (!/^\/(?:assets|icons)\/[\w./-]+$/.test(url.pathname)) return undefined
  const asset = url.pathname.slice(1)
  if (asset.includes('%') || asset.includes('\\') || asset.split('/').some(part => !part || part === '..')) return undefined
  return asset
}

function fullscreenShortcut({ type, key, alt, control, meta, shift }) {
  return type === 'keyDown' && !control && !meta && !shift &&
    ((key === 'F11' && !alt) || (key === 'Enter' && Boolean(alt)))
}

module.exports = { assetName, fullscreenShortcut, gameUrl }
