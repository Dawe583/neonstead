import Phaser from 'phaser'
import { CHAPTER } from './data/colony'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { GameAudio } from './systems/audio'
import { load, newState } from './systems/state'
import { Shell } from './ui/shell'
import './style.css'

const saved = load()
const audio = new GameAudio()
const ui = new Shell(document.querySelector<HTMLElement>('#app')!, Boolean(saved), audio.musicEnabled)
const scene = new ColonyScene(saved ?? newState(), ui, audio)
window.addEventListener('pagehide', () => scene.saveProgress())
document.addEventListener('visibilitychange', () => {
  audio.maskMusic('hidden', document.hidden)
  if (document.hidden) scene.saveProgress()
})

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  ...VIEW,
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  audio: { noAudio: true },
  input: { mouse: false, touch: false },
  scene: [scene],
  callbacks: {
    postBoot(game) {
      game.events.once(Phaser.Core.Events.POST_STEP, () => {
        ui.bind({
          start(resume) {
            scene.startPlay(resume && saved ? saved : newState())
            ui.message(resume ? 'Expedition restored.' : CHAPTER.intro, 'Warden’s journal')
            void audio.unlock().then(() => audio.play('start'))
          },
          perform: () => scene.perform(),
          eat: () => scene.eat(),
          train: () => scene.train(),
          resume: () => scene.resume(),
          music() {
            const enabled = audio.toggleMusic()
            void audio.unlock()
            return enabled
          },
        })
      })
    },
  },
})
