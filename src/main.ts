import Phaser from 'phaser'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { GameAudio } from './systems/audio'
import { load, newState } from './systems/state'
import { HudScene } from './ui/HudScene'
import './canvas.css'

if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW registration failed', err))
  })
}

const saved = load()
const audio = new GameAudio()
const ui = new HudScene(saved, audio)
const scene = new ColonyScene(saved ?? newState(), ui, audio)
ui.bind(scene)
window.addEventListener('pagehide', () => scene.saveProgress())
document.addEventListener('visibilitychange', () => {
  audio.maskMusic('hidden', document.hidden)
  if (document.hidden) scene.saveProgress()
})
const plugins = import.meta.env.DEV
  ? (await import('phaser-plugin-inspector')).DefaultPluginsConfig
  : undefined

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  ...VIEW,
  scale: { mode: Phaser.Scale.RESIZE },
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  audio: { noAudio: true },
  scene: [scene, ui],
  ...(plugins ? { plugins } : {}),
  callbacks: {
    postBoot: game => game.canvas.setAttribute('aria-label', 'Neonstead game'),
  },
})

if (import.meta.env.DEV) (window as unknown as { __neonstead: unknown }).__neonstead = { game, scene, ui }
