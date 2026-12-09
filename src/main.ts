import Phaser from 'phaser'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { load, newState } from './systems/state'
import { HudScene } from './ui/HudScene'
import './canvas.css'

const saved = load()
const ui = new HudScene(saved)
const scene = new ColonyScene(saved ?? newState(), ui)
ui.bind(scene)

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  ...VIEW,
  scale: { mode: Phaser.Scale.RESIZE },
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  scene: [scene, ui],
  callbacks: {
    postBoot: game => game.canvas.setAttribute('aria-label', 'Neonstead game'),
  },
})
