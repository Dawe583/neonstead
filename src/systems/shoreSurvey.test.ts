import { afterEach, describe, expect, it, vi } from 'vitest'
import { CREW, START, STRUCTURES, type Structure } from '../data/colony'
import { SITES, siteIds } from '../data/expedition'
import { HEIGHT, WIDTH, terrain } from '../data/world'
import { fieldAction } from './fieldAction'
import { actionLabel, canOccupy, currentTarget, exportPortableState, importPortableState, interact, load, loadSlot, newState, save, saveSlot, targets, world, type Point, type State } from './state'

const K = { x: 293, y: 109 }, N = { x: 286, y: 98 }, W = { x: 286, y: 107 }, G = { x: 286, y: 112 }
const lever = { x: 290, y: 111 }, proof = { x: 284, y: 104 }, edge = { x: 285, y: 107 }
const open = () => Object.assign(newState(), { sites: { verdantwall: 'recovered' } } as Partial<State>)
const at = (s: State, p: Point) => Object.assign(s, world(p))
const near = (s: State, p: Point) => currentTarget(at(s, p))
const dry = (s: State, p: Point) => { const q = world(p); return canOccupy(s, q.x, q.y) }
const prompt = (s: State, p: Point) => fieldAction(s, undefined, near(s, p))
function doAt(s: State, p: Point, label: string) {
  const target = near(s, p)
  expect(target?.type, `missing shoreline action at ${p.x},${p.y}`).toBe('shore-survey')
  expect(actionLabel(s, target!)).toBe(label)
  return interact(s, target!)
}
function align(s = open()) {
  doAt(s, K, 'Take the survey slate')
  doAt(s, G, 'Compare the lower gauge')
  doAt(s, N, 'Sight the stone cut')
  doAt(s, W, 'Check the witness nail')
  doAt(s, lever, 'Turn sight: Lower to Middle')
  doAt(s, lever, 'Turn sight: Middle to Upper')
  doAt(s, K, 'Check sight: Upper')
  return s
}
const launch = () => { const s = align(); doAt(s, K, 'Open Public Footway'); return s }
const expectNoReward = (before: State, after: State) => {
  for (const k of ['inventory', 'xp', 'day', 'time', 'energy', 'story', 'sites', 'frontierCompleteDay', 'logTrail'] as const) expect(after[k], k).toEqual(before[k])
}
const activeDeck = (x: number, y: number) => x >= 283 && x <= 285 && y >= 100 && y <= 107 && !(x === 285 && y >= 101 && y <= 103)
afterEach(() => vi.unstubAllGlobals())

describe('An Honest Marker · actions and persisted route', () => {
  it('offers the quest only after recovering the Verdant Wall, never with an unknown extension or a mere chart', () => {
    const s = newState()
    expect(near(s, K)).toBeUndefined()
    s.sites.verdantwall = 'charted'
    expect(near(s, K)).toBeUndefined()
    s.sites.verdantwall = 'recovered'
    expect(near(s, K)?.type).toBe('shore-survey')
    s.shoreSurvey = { v: 9, stage: 'open', marks: 7 }
    expect(near(s, K)).toBeUndefined()
    expect(dry(s, proof)).toBe(false)
  })
  it('collects three independent marks in any order, with duplicate reads doing nothing', () => {
    const s = open()
    const before = structuredClone(s)
    doAt(s, K, 'Take the survey slate')
    doAt(s, W, 'Check the witness nail')
    expect(near(s, W)).toBeUndefined()
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'survey', marks: 2 })
    expect(near(s, lever)).toBeUndefined()
    doAt(s, G, 'Compare the lower gauge')
    doAt(s, N, 'Sight the stone cut')
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'survey', marks: 7 })
    expect(dry(s, proof)).toBe(false)
    expectNoReward(before, s)
  })
  it('gives a fresh prompt after a turn, rejects stale checks and gives nonpunitive lower/middle feedback', () => {
    const s = open()
    doAt(s, K, 'Take the survey slate')
    doAt(s, N, 'Sight the stone cut'); doAt(s, W, 'Check the witness nail'); doAt(s, G, 'Compare the lower gauge')
    const held = near(s, K)!
    const key = prompt(s, K)?.key
    expect(doAt(s, K, 'Check sight: Lower')).toContain('two marks')
    doAt(s, lever, 'Turn sight: Lower to Middle')
    expect(prompt(s, K)?.key).not.toEqual(key)
    expect(interact(s, held)).toContain('has changed')
    expect(doAt(s, K, 'Check sight: Middle')).toContain('one mark')
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'survey', marks: 7 })
    doAt(s, lever, 'Turn sight: Middle to Upper')
    expect(doAt(s, K, 'Check sight: Upper')).toContain('Both fixed marks agree')
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'aligned', marks: 7 })
    expect(dry(s, proof)).toBe(false)
  })
  it('opens only on separate commission, requires signing on the deck then standing on the original dry south stone', () => {
    const s = align()
    const before = structuredClone(s)
    const offered = near(s,K)!
    at(s,N)
    expect(interact(s, offered)).toContain('has changed')
    expect(dry(s, proof)).toBe(false)
    const opening = near(s,K)!
    expect(interact(s, opening)).toContain('boards are down')
    expect(interact(s, opening)).toContain('has changed')
    expect(near(s,W)).toBeUndefined()
    expect(dry(s, proof)).toBe(true)
    doAt(s, proof, 'Plant the through sign')
    expect(near(s, edge)).toBeUndefined()
    doAt(s, W, 'Sign off at the south landing')
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'done', marks: 7 })
    expect(near(s,W)).toBeUndefined()
    expect(dry(s, proof)).toBe(true)
    expectNoReward(before,s)
  })

  it.each([
    { x: 4576, y: 1663 }, // north dry lip at the edge of the three-tile notch
    { x: 4576, y: 1680 }, // south dry lip by the return stone
  ])('does not present a board-side action from dry shore at $x,$y', position => {
    const s = launch()
    expect(canOccupy({ ...s, shoreSurvey: undefined }, position.x, position.y)).toBe(true)
    Object.assign(s, position)
    const field = fieldAction(s, undefined, currentTarget(s))
    expect(field?.label).not.toBe('Plant the through sign')
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'open', marks: 7 })
  })
  it('refuses a previously advertised sign action after returning to dry shore', () => {
    const s = launch()
    const sign = near(s, proof)!
    expect(actionLabel(s, sign)).toBe('Plant the through sign')
    Object.assign(s, { x: 4576, y: 1680 })
    interact(s, sign)
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'open', marks: 7 })
  })
  it('lets a walker sign from the south boards, backtrack, reload and still finish', () => {
    const s = at(launch(), W)
    expect(prompt(s, W)).toBeUndefined()
    const southernBoard = { x: 285, y: 105 }
    expect(dry(s, southernBoard)).toBe(true)
    doAt(s, southernBoard, 'Plant the through sign')
    // Walk back north before returning to the dry south landing. Existing signed
    // v42 saves need no extra heading, timer, or visit token to complete.
    at(s, { x: 286, y: 100 })
    const restored = importPortableState(exportPortableState(s))!
    expect(restored).toEqual(s)
    doAt(restored, W, 'Sign off at the south landing')
    expect(restored.shoreSurvey).toEqual({ v: 1, stage: 'done', marks: 7 })
  })

  it('round-trips optional state, restores committed deck coordinates, and safely relocates corrupt or disabled branches', () => {
    const old = at(open(), W)
    const fromOld = importPortableState(exportPortableState(old))!
    expect(fromOld).toEqual(old)
    expect(Object.hasOwn(fromOld,'shoreSurvey')).toBe(false)
    const s = at(launch(), proof)
    expect(importPortableState(exportPortableState(s))).toEqual(s)
    expect(importPortableState(exportPortableState({...s, saveVersion: 43}))).toBeNull()
    for (const shoreSurvey of [{v:2,stage:'open',marks:7}, {v:1,stage:'open',marks:6}, {v:1,stage:'berth',marks:7}]) {
      const restored = importPortableState(exportPortableState({...s,shoreSurvey}))!
      expect(restored).toMatchObject({ ...world({ x: 286, y: 103 }), shoreSurvey })
      expect(dry(restored, proof), 'invalid branch cannot make water walkable').toBe(false)
    }
    const unrecovered = importPortableState(exportPortableState({...s, sites: {}}))!
    expect(unrecovered).toMatchObject(world({ x: 286, y: 103 }))
    expect(dry(unrecovered, proof)).toBe(false)
  })
  it('keeps marks and commission between autosave and slots without carrying the tentative notch or restoring invalid saves', () => {
    const data = new Map<string,string>()
    vi.stubGlobal('localStorage', { getItem:(k:string)=>data.get(k)??null, setItem:(k:string,v:string)=>data.set(k,v), removeItem:(k:string)=>data.delete(k) })
    const s = open()
    doAt(s,K,'Take the survey slate')
    doAt(s,N,'Sight the stone cut'); doAt(s,W,'Check the witness nail'); doAt(s,G,'Compare the lower gauge')
    doAt(s,lever,'Turn sight: Lower to Middle')
    save(s)
    const loaded=load()!
    expect(loaded.shoreSurvey).toEqual({v:1,stage:'survey',marks:7})
    expect(actionLabel(loaded, near(loaded,K)!)).toEqual('Check sight: Lower')
    const built = at(launch(),proof)
    expect(saveSlot(built,1)).toBe(true)
    const slot = loadSlot(1)!
    expect(slot).toMatchObject(built)
    expect(dry(slot,proof)).toBe(true)
  })
  it('adds exactly 21 audited water cells and no old closures even with all facilities and recoveries', () => {
    const s = launch()
    s.structures = Object.keys(STRUCTURES) as Structure[]
    s.crew = Object.fromEntries(Object.keys(CREW).map(id => [id, 0]))
    s.sites = Object.fromEntries(siteIds.map(id=>[id,'recovered']))
    const old = {...s,shoreSurvey:undefined}
    const establishedTargets = targets(old).filter(a=>a.type!=='shore-survey')
    expect(targets(s).filter(a=>a.type!=='shore-survey')).toEqual(establishedTargets)
    const changed: Point[] = []
    const mask = new Uint8Array(WIDTH*HEIGHT)
    for(let y=0;y<HEIGHT;y++) for(let x=0;x<WIDTH;x++) {
      const p={x,y};const newDry=dry(s,p);mask[y*WIDTH+x]=+newDry
      if(newDry!==dry(old,p)) changed.push(p)
    }
    expect(changed).toHaveLength(21)
    expect(changed.every(p=>activeDeck(p.x,p.y)&&terrain(p.x,p.y)==='water'&&dry(s,p))).toBe(true)
    const from = (p: Point) => p.y * WIDTH + p.x
    const q=[from(START)];const seen=new Set(q)
    for(let i=0;i<q.length;i++) for(const n of [q[i]+1,q[i]-1,q[i]+WIDTH,q[i]-WIDTH]) if(mask[n]&&!seen.has(n)){seen.add(n);q.push(n)}
    expect(changed.every(p=>seen.has(from(p)))).toBe(true)
    for (const id of ['smithslean','wardsmith','verdantwall','scalehouse'] as const) for(const p of [SITES[id].log,SITES[id].cache]) expect(seen.has(from(p)),id).toBe(true)
  })
})
