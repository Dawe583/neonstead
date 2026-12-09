import Phaser from 'phaser'
import { INTRO } from './data/story'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { unlockAudio } from './systems/audio'
import { load, newState } from './systems/state'
import { Shell } from './ui/shell'
import './style.css'

const saved = load()
const ui = new Shell(document.querySelector<HTMLElement>('#app')!, Boolean(saved))
const scene = new ColonyScene(saved ?? newState(), ui)
const plugins = import.meta.env.DEV
  ? (await import('phaser-plugin-inspector')).DefaultPluginsConfig
  : undefined

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  ...VIEW,
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  input: { mouse: false, touch: false },
  scene: [scene],
  ...(plugins ? { plugins } : {}),
  callbacks: {
    postBoot(game) {
      game.events.once(Phaser.Core.Events.POST_STEP, () => {
        ui.bind({
          start(resume) {
            unlockAudio()
            scene.startPlay(resume && saved ? saved : newState())
            ui.message(resume ? 'Expedition restored.' : INTRO, 'Warden’s journal')
          },
          perform: () => scene.perform(),
          eat: () => scene.eat(),
          train: () => scene.train(),
          trainCompanion: (crew, skill) => scene.trainCompanion(crew, skill),
          panel: open => scene.panel(open),
          resume: () => scene.resume(),
        })
      })
    },
  },
})
