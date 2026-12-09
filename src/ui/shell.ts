import { CREW, ITEMS, STRUCTURES, crewOrder, structureOrder } from '../data/colony'
import type { CrewId, Item } from '../data/colony'
import { SITES, siteIds } from '../data/expedition'
import { CHAPTERS, INTRO } from '../data/story'
import type { Chapter } from '../data/story'
import { HEIGHT, WIDTH, ZONES, isRoad, terrain, zoneAt } from '../data/world'
import { TILE, chapter, crewLevel, maxEnergy, objective, playerLevel, skillPoints, storyTarget } from '../systems/state'
import type { State } from '../systems/state'
import { drawPortrait } from '../entities/portraits'
import type { ColonyUI } from '../scenes/ColonyScene'

const hotbar: Item[] = ['alloy', 'circuit', 'seed', 'crop']

function minimap() {
  const shade = { flats: '#ae7d6b', ruins: '#6d648e', dunes: '#aa795f', canopy: '#4c806d', coast: '#53798c' }
  let cells = ''
  for (let y = 0; y < HEIGHT; y += 2) for (let x = 0; x < WIDTH; x += 2) {
    const fill = terrain(x, y) === 'water' ? '#2d4758' : isRoad(x, y) ? '#bca293' : shade[zoneAt(x, y)]
    cells += `<path fill="${fill}" d="M${x} ${y}h2v2h-2z"/>`
  }
  const sites = siteIds.map(id => {
    const { x, y, name } = SITES[id]
    return `<rect id="map-site-${id}" x="${x - 1.5}" y="${y - 1.5}" width="3" height="3" fill="#302935" stroke="#f2bde7" stroke-width=".8"><title>${name}</title></rect>`
  }).join('')
  return `<svg class="minimap" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Regional map with player, objective, and landmark markers">${cells}${sites}
    <rect id="map-goal" width="3" height="3" fill="#ffd396" stroke="#503e56" stroke-width=".7"/>
    <circle id="map-player" r="2.1" fill="#dffef3" stroke="#354249" stroke-width=".8"/></svg>`
}

export class Shell implements ColonyUI {
  private endingChapter?: Chapter

  private get<T extends HTMLElement = HTMLElement>(id: string) {
    return this.root.querySelector<T>('#' + id)!
  }

  constructor(private root: HTMLElement, resumable: boolean, musicEnabled: boolean) {
    root.innerHTML = `
      <header class="mast">
        <a class="brand" href="./" aria-label="Neonstead title screen"><i aria-hidden="true"></i>NEON<span>STEAD</span></a>
        <span class="mast-label">FRONTIER COLONY RPG <b> / </b> PROTOTYPE 0.1</span>
        <span class="mast-status"><i></i> LOCAL SAVE ENABLED</span>
      </header>
      <div class="titleline">
        <div><p class="eyebrow">CHAPTER <b id="chapter-number">01</b> <span> / </span> THE FRONTIER ARCHIVE</p><h1 id="chapter-name">${CHAPTERS[1].name}</h1></div>
        <span class="tag">SECTOR NS–01 <b>˙</b> PLAYABLE DEMO</span>
      </div>
      <div class="layout">
        <section class="play-area" aria-label="Game">
          <div class="frame-edge">
            <span id="zone"><i></i> Ember Flats</span>
            <div class="frame-meta">
              <span id="clock">DAY 01 / 08:00</span>
              <button id="music" type="button" aria-pressed="${musicEnabled}" aria-keyshortcuts="M" title="Toggle ambient music"><kbd>M</kbd> Music <span id="music-state" aria-hidden="true">${musicEnabled ? 'On' : 'Off'}</span></button>
            </div>
          </div>
          <div class="viewport">
            <div id="game" aria-label="Neonstead game world"></div>
            <div id="title" class="overlay">
              <div class="card intro">
                <p class="eyebrow">✦ &nbsp; A NEONSTEAD STORY</p>
                <h2>Build a home.<br>Hear the <em>signal.</em></h2>
                <p>${INTRO}</p>
                <div class="intro-actions">
                  ${resumable ? '<button id="continue" class="primary" disabled>Continue expedition <span>→</span></button>' : ''}
                  <button id="new" class="${resumable ? 'secondary' : 'primary'}" disabled>${resumable ? 'New expedition' : 'Start expedition <span>→</span>'}</button>
                </div>
              </div>
            </div>
            <div id="finale" class="overlay" hidden>
              <div class="card intro">
                <p id="ending-number" class="eyebrow"></p>
                <h2><em id="ending-title"></em></h2>
                <p id="ending-text"></p>
                <button id="resume-story" class="primary"><span id="ending-next"></span><span aria-hidden="true">→</span></button>
              </div>
            </div>
          </div>
          <div class="controls"><span><kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Move</span><button id="interact" disabled><kbd>E</kbd><span id="prompt">Approach a point of interest</span></button><button id="food" disabled><kbd>4</kbd> Eat Lumenleaf</button></div>
          <div class="dialogue">
            <canvas id="portrait" width="24" height="24" aria-hidden="true" hidden></canvas>
            <div class="dialogue-copy" role="status"><p id="speaker" class="eyebrow">Field log</p><p id="line">Follow the gold marker to your next objective.</p></div>
            <button id="dismiss" class="icon-button" aria-label="Dismiss message (Esc)" disabled><kbd>Esc</kbd> ×</button>
          </div>
          <div class="pack">
            <div class="section-head"><h2>Field pack</h2><span>INVENTORY</span></div>
            <div class="slots">${hotbar.map((id, i) => `<div class="slot" style="--item:${ITEMS[id].color}"><span class="item-icon item-${id}" aria-hidden="true"></span><span><small>${String(i + 1).padStart(2, '0')}</small>${ITEMS[id].name}</span><strong id="inv-${id}">0</strong></div>`).join('')}</div>
          </div>
        </section>
        <aside class="sidebar" aria-label="Colony status">
          <section class="panel mission"><div class="section-head"><h2>Mission log</h2><span id="mission-chapter">CH. 01 / 05</span></div><p id="objective"></p><div id="buildings" class="buildings"></div></section>
          <section class="panel"><div class="section-head"><h2>Expedition</h2><span id="rank">WARDEN · LV 1</span></div>
            <div class="meter-label"><span>ENERGY</span><span id="energy-value"></span></div><div class="meter"><div id="energy"></div></div>
            <div class="meter-label"><span>EXPERIENCE</span><span id="xp-value"></span></div><div class="meter xp"><div id="xp"></div></div>
            <button id="train" class="train" disabled>Train Endurance <span id="points"></span></button>
          </section>
          <section class="panel"><div class="section-head"><h2>Crew manifest</h2><span id="crew-count">0 / 4</span></div><div id="crew"></div></section>
          <section class="panel navigation"><div class="section-head"><h2>Sector map</h2><span id="charted">01 / 05</span></div>
            ${minimap()}<div class="legend"><span>● Warden</span><span>□ Landmark</span><span>◆ Objective</span></div>
            <div class="legend"><span id="site-count"></span></div>
          </section>
        </aside>
      </div>
      <footer><span>NEONSTEAD <b> / </b> EMBER FLATS SIGNAL STATION</span><span>BUILT FOR THE FRONTIER <b>✦</b></span></footer>
    `
  }

  bind(callbacks: { start(saved: boolean): void; perform(): void; eat(): void; train(): void; resume(): void; music(): boolean }) {
    const begin = (resume: boolean) => {
      this.get('title').hidden = true
      callbacks.start(resume)
    }
    this.get<HTMLButtonElement>('new').disabled = false
    this.get('new').onclick = () => {
      if (!this.root.querySelector('#continue') || window.confirm('Start over and replace your saved expedition?')) begin(false)
    }
    const resume = this.root.querySelector<HTMLButtonElement>('#continue')
    if (resume) {
      resume.disabled = false
      resume.onclick = () => begin(true)
    }
    this.get('dismiss').onclick = () => this.dismiss()
    this.get('resume-story').onclick = () => {
      this.endingChapter = undefined
      this.get('finale').hidden = true
      callbacks.resume()
    }
    this.get('interact').onclick = callbacks.perform
    this.get('food').onclick = callbacks.eat
    this.get('train').onclick = callbacks.train
    const toggleMusic = () => {
      const enabled = callbacks.music()
      this.get('music').setAttribute('aria-pressed', String(enabled))
      this.get('music-state').textContent = enabled ? 'On' : 'Off'
    }
    this.get('music').onclick = toggleMusic
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') this.dismiss()
      if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyM') toggleMusic()
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)
        && this.get('title').hidden && this.get('finale').hidden) event.preventDefault()
    })
  }

  prompt(label?: string) {
    const prompt = this.get('prompt')
    const text = label ?? 'Approach a point of interest'
    if (prompt.textContent !== text) prompt.textContent = text
    this.get<HTMLButtonElement>('interact').disabled = !label
  }

  update(s: State) {
    const playing = this.get('title').hidden && this.get('finale').hidden
    const set = (id: string, content: string) => {
      const el = this.get(id)
      if (el.textContent !== content) el.textContent = content
    }
    const pad = (n: number) => String(n).padStart(2, '0')
    const zone = ZONES[zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))]
    const activeChapter = CHAPTERS[this.endingChapter ?? chapter(s)]
    set('chapter-number', activeChapter.number)
    set('chapter-name', activeChapter.name)
    set('mission-chapter', 'CH. ' + activeChapter.number + ' / 05')
    set('zone', '◆  ' + zone.name)
    this.get('zone').style.color = zone.color
    set('clock', 'DAY ' + pad(s.day) + ' / ' + pad(Math.floor(s.time / 60)) + ':' + pad(Math.floor(s.time % 60)))
    set('objective', this.endingChapter ? 'Chapter complete · ' + activeChapter.next : objective(s))
    set('rank', 'WARDEN · LV ' + playerLevel(s))
    set('crew-count', Object.keys(s.crew).length + ' / 4')
    set('charted', pad(s.discovered.length) + ' / 05')
    set('site-count', 'Caches recovered ' + siteIds.filter(id => s.sites[id] === 'recovered').length + ' / ' + siteIds.length)
    set('energy-value', s.energy + ' / ' + maxEnergy(s))
    set('xp-value', (s.xp % 100) + ' / 100 XP')
    set('points', skillPoints(s) + ' SP')
    this.get('energy').style.width = s.energy / maxEnergy(s) * 100 + '%'
    this.get('xp').style.width = s.xp % 100 + '%'
    this.get<HTMLButtonElement>('train').disabled = !playing || skillPoints(s) < 1
    const food = this.get<HTMLButtonElement>('food')
    food.disabled = !playing || s.inventory.crop < 1 || s.energy >= maxEnergy(s)
    food.title = s.inventory.crop < 1 ? 'No Lumenleaf in your pack' : s.energy >= maxEnergy(s) ? 'Energy is already full' : 'Restore up to 4 energy'
    for (const id of hotbar) set('inv-' + id, String(s.inventory[id]))
    const buildings = structureOrder.map(id => `<div class="${s.structures.includes(id) ? 'online' : ''}"><i></i>${STRUCTURES[id].name}</div>`).join('')
    if (this.get('buildings').innerHTML !== buildings) this.get('buildings').innerHTML = buildings
    const manifest = crewOrder.map(id => {
      const member = CREW[id]
      const xp = s.crew[id]
      const stamp = xp === undefined ? 'AWAY' : `LV ${crewLevel(xp)} · ${xp} XP`
      return `<div class="crew-row ${xp === undefined ? 'away' : ''}" style="--crew:${member.color}"><i></i><div><strong>${member.name}</strong><small>${member.role}</small>${xp === undefined ? '' : `<small class="perk">${member.perk}</small>`}</div><span>${stamp}</span></div>`
    }).join('')
    if (this.get('crew').innerHTML !== manifest) this.get('crew').innerHTML = manifest
    const player = this.root.querySelector('#map-player')!
    player.setAttribute('cx', String(s.x / TILE))
    player.setAttribute('cy', String(s.y / TILE))
    const goal = storyTarget(s)
    const marker = this.root.querySelector('#map-goal')!
    marker.setAttribute('visibility', goal ? 'visible' : 'hidden')
    if (goal) {
      marker.setAttribute('x', String(goal.x - 1))
      marker.setAttribute('y', String(goal.y - 1))
    }
    for (const id of siteIds) {
      const site = this.root.querySelector('#map-site-' + id)!
      site.setAttribute('fill', s.sites[id] === 'recovered' ? '#9de4c3' : s.sites[id] === 'charted' ? '#f2bde7' : '#302935')
    }
  }

  message(text: string, name = 'Field log', portrait?: CrewId) {
    const avatar = this.get<HTMLCanvasElement>('portrait')
    avatar.hidden = !portrait
    if (portrait) drawPortrait(avatar, portrait)
    this.get('speaker').textContent = name
    this.get('speaker').style.color = portrait ? CREW[portrait].color : ''
    this.get('line').textContent = text
    this.get<HTMLButtonElement>('dismiss').disabled = false
  }

  private dismiss() {
    const button = this.get<HTMLButtonElement>('dismiss')
    if (button.disabled) return
    this.message('No recent field message.')
    button.disabled = true
  }

  ending(id: Chapter) {
    const milestone = CHAPTERS[id]
    this.endingChapter = id
    this.get('ending-number').textContent = '✦  CHAPTER ' + milestone.number + ' COMPLETE'
    this.get('ending-title').textContent = milestone.title
    this.get('ending-text').textContent = milestone.ending
    this.get('ending-next').textContent = milestone.next
    this.dismiss()
    this.get('finale').hidden = false
    this.get('resume-story').focus({ preventScroll: true })
  }
}
