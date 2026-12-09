const gameUrl = process.env.NEONSTEAD_DEV_URL || 'neonstead://game/index.html'

function assetName(raw) {
  const url = new URL(raw)
  if (url.protocol !== 'neonstead:' || url.host !== 'game' || url.username || url.password) return undefined
  if (url.pathname === '/index.html') return 'index.html'
  if (/^\/assets\/[\w.-]+\.(?:js|css)$/.test(url.pathname)) return url.pathname.slice(1)
  return undefined
}

function fullscreenShortcut({ type, key, alt, control, meta, shift }) {
  return type === 'keyDown' && !control && !meta && !shift &&
    ((key === 'F11' && !alt) || (key === 'Enter' && Boolean(alt)))
}

module.exports = { assetName, fullscreenShortcut, gameUrl }
