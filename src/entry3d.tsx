import { createRoot } from 'react-dom/client'
import App from './ui2/App'

const container = document.getElementById('root')
if (!container) throw new Error('3D entry: #root container missing')

const query = new URLSearchParams(location.search)
const gl = document.createElement('canvas').getContext('webgl2')
if (!gl || query.has('perf') || query.has('classic')) {
  const fallback = new URL('./classic.html', location.href)
  fallback.search = location.search
  location.replace(fallback)
} else {
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  createRoot(container).render(<App />)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.warn)
  }
}
