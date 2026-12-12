// Line-oriented local bridge. No browser, sockets or Blender add-on dependencies.
import { createInterface } from 'node:readline'
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { WIDTH, HEIGHT, terrain, decoration, zoneAt, blocks, landmarks, maglevRailAt } from '../src/data/world'
import { SITES } from '../src/data/expedition'
import { fieldAction } from '../src/systems/fieldAction'
import { INTERIORS, ROOM_SPAWN, type InteriorId } from '../src/data/interiors'
import { canOccupyInterior, leavingInterior } from '../src/systems/interiors'
import { weatherAt } from '../src/systems/weather'
import { newState, tick, currentTarget, interact, targets, storyTarget, objective, canOccupy,
  exportPortableState, importPortableState, eatCrop, TILE } from '../src/systems/state'

const path = process.env.NEONSTEAD_SAVE || join(homedir(), '.neonstead-blender.json')
let s = newState()
let room: {id:InteriorId,point:{x:number,y:number}} | undefined
let message = 'Find Kael west of camp.'
const tile = (n: number) => n / TILE - .5
const send = (v: unknown) => console.log(JSON.stringify(v))
function map() {
  const tiles = Array.from({length: HEIGHT}, (_,y) => Array.from({length: WIDTH}, (_,x) =>
    [terrain(x,y), zoneAt(x,y), decoration(x,y), maglevRailAt(x,y)]))
  return { interiors:INTERIORS, tiles, blocks: blocks(), landmarks, sites: Object.values(SITES).map(({x,y,name})=>({x,y,name})) }
}

function update(line: string) {
  const {cmd, dx=0, dy=0, dt=0} = JSON.parse(line)
  if (cmd === 'map') return map()
  if (cmd === 'load') {
    const restored = existsSync(path) && importPortableState(readFileSync(path,'utf8'))
    if (restored) { s = restored; room = undefined }
    message = restored ? 'Expedition restored.' : 'No valid Blender save.'
  }
  if (cmd === 'save') {
    writeFileSync(path+'.tmp', exportPortableState(s), {mode:0o600})
    renameSync(path+'.tmp',path)
    message = 'Expedition saved.'
  }
  if (cmd === 'eat') message = eatCrop(s)
  if (cmd === 'meal') message = interact(s,{type:'meal'})
  // Substep movement even on machines where a viewport frame takes longer than one tile.
  const elapsed = Math.max(0, Math.min(.38, dt))
  tick(s,elapsed)
  const n = Math.max(1,Math.ceil(elapsed/.06))
  const step = elapsed * 54 / (n*Math.max(1,Math.hypot(dx,dy)))
  for (let i=0;i<n;i++) {
    const p = room?.point ?? s
    const free = (x:number,y:number) => room ? canOccupyInterior(room.id,x,y) : canOccupy(s,x,y)
    if (free(p.x+dx*step,p.y)) p.x += dx*step
    if (free(p.x,p.y+dy*step)) p.y += dy*step
    if (room && leavingInterior(p)) { room = undefined; break }
  }
  const prompt = () => fieldAction(s,room,currentTarget(s))
  if (cmd === 'use') {
    const chosen = prompt()
    if (chosen?.kind === 'enter') {
      room = {id:chosen.id,point:{...ROOM_SPAWN}}
      message = INTERIORS[room.id].name
    } else if (chosen?.kind === 'exit') {
      room = undefined
      message = 'Back outside.'
    } else if (chosen) message = interact(s,chosen.kind === 'station' ? chosen.action : chosen.target)
  }
  const around = room ? [] : targets(s).filter(a=>Math.hypot(a.x-tile(s.x),a.y-tile(s.y))<19)
  const action = prompt()?.label ?? ''
  const zone = zoneAt(Math.floor(s.x/TILE),Math.floor(s.y/TILE))
  return {x:tile(s.x),y:tile(s.y),zone,room,weather:weatherAt(zone,s.day,s.time).label,
    time:s.time,day:s.day,story:s.story,energy:s.energy,inventory:s.inventory,
    structures:s.structures,crew:Object.keys(s.crew),message,action,goal:storyTarget(s),
    objective:objective(s),around:around.map(a=>({x:a.x,y:a.y,type:a.type,id:'id' in a ? a.id : undefined}))}
}
for await (const line of createInterface({input: process.stdin})) {
  try { send(update(line)) } catch (e) { send({error:String(e)}) }
}
