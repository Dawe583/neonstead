import { STRUCTURES } from './colony'
import { SITES } from './expedition'
import { GALLEY } from './story'
import type { Action, Point } from '../systems/state'
import type { WatchPost } from '../systems/watchroom'

export const ROOM_SIZE = { width: 256, height: 176 }
export const ROOM_SPAWN = { x: 128, y: 146 }
export const ROOM_EXIT = { x: 128, y: 169 }

export type Furnishing = {
  kind: 'bed' | 'shelf' | 'stove' | 'plant' | 'table' | 'crate' | 'forge' | 'bench' | 'barrel' | 'anvil' | 'bedCrop' | 'plot' | 'chalkboard' | 'counter' | 'tank' | 'console' | 'scope' | 'coldBox' | 'bell' | 'messTable' | 'shutter'
  x: number; y: number; w: number; h: number; color?: number
}
export type Station = Point & { action: Action | { type: 'watch'; id: WatchPost }; label?: string }
type Interior = {
  name: string
  exterior: Point
  doorX: number
  palette: { wall: number; floor: number; trim: number; accent: number }
  furnishings: Furnishing[]
  stations: Station[]
}

export const INTERIORS = {
  habitat: {
    name: STRUCTURES.habitat.name, exterior: STRUCTURES.habitat, doorX: 7,
    palette: { wall: 0x73505c, floor: 0x805749, trim: 0xb58268, accent: 0xe78b78 },
    furnishings: [
      { kind: 'bed', x: 24, y: 49, w: 31, h: 39, color: 0xb55b67 },
      { kind: 'bed', x: 65, y: 49, w: 31, h: 39, color: 0x667d8b },
      { kind: 'shelf', x: 111, y: 46, w: 34, h: 19 },
      { kind: 'stove', x: 175, y: 50, w: 25, h: 23 },
      { kind: 'plant', x: 217, y: 57, w: 14, h: 16 },
      { kind: 'table', x: 170, y: 106, w: 41, h: 25 },
      { kind: 'crate', x: 24, y: 122, w: 23, h: 21 },
      { kind: 'plant', x: 218, y: 129, w: 14, h: 16 },
    ],
    stations: [
      { x: 39, y: 92, action: { type: 'camp' }, label: 'Sleep until morning' },
      { x: 190, y: 134, action: { type: 'secure' }, label: 'Secure shelters' },
    ],
  },
  condenser: {
    name: STRUCTURES.condenser.name, exterior: STRUCTURES.condenser, doorX: 0,
    palette: { wall: 0x4f5f68, floor: 0x4f6670, trim: 0x8ea5a4, accent: 0x8fe7df },
    furnishings: [
      { kind: 'tank', x: 23, y: 47, w: 34, h: 50 },
      { kind: 'barrel', x: 64, y: 57, w: 17, h: 27 },
      { kind: 'shelf', x: 108, y: 46, w: 39, h: 19 },
      { kind: 'bench', x: 165, y: 56, w: 66, h: 24 },
      { kind: 'crate', x: 24, y: 119, w: 28, h: 20 },
      { kind: 'barrel', x: 58, y: 125, w: 17, h: 20 },
      { kind: 'counter', x: 168, y: 108, w: 62, h: 27 },
      { kind: 'plant', x: 218, y: 132, w: 13, h: 15 },
    ],
    stations: [{ x: 58, y: 101, action: { type: 'condense' }, label: 'Fill canteen' }],
  },
  refinery: {
    name: STRUCTURES.refinery.name, exterior: STRUCTURES.refinery, doorX: 8,
    palette: { wall: 0x594653, floor: 0x54505d, trim: 0x9d726a, accent: 0xfaae68 },
    furnishings: [
      { kind: 'forge', x: 22, y: 47, w: 64, h: 43 },
      { kind: 'shelf', x: 107, y: 46, w: 39, h: 19 },
      { kind: 'bench', x: 166, y: 56, w: 65, h: 24 },
      { kind: 'crate', x: 24, y: 117, w: 30, h: 19 },
      { kind: 'barrel', x: 58, y: 124, w: 16, h: 19 },
      { kind: 'anvil', x: 176, y: 112, w: 29, h: 22 },
      { kind: 'barrel', x: 214, y: 125, w: 17, h: 21 },
    ],
    stations: [{ x: 198, y: 85, action: { type: 'smelt' }, label: 'Smelt spare alloy' }],
  },
  greenhouse: {
    name: STRUCTURES.greenhouse.name, exterior: STRUCTURES.greenhouse, doorX: 0,
    palette: { wall: 0x365855, floor: 0x546e5c, trim: 0x91b58e, accent: 0xb7e296 },
    furnishings: [
      { kind: 'bedCrop', x: 23, y: 52, w: 65, h: 30 },
      { kind: 'plot', x: 166, y: 52, w: 65, h: 30 },
      { kind: 'shelf', x: 109, y: 46, w: 37, h: 18 },
      { kind: 'bedCrop', x: 23, y: 106, w: 65, h: 30, color: 0xd69ee7 },
      { kind: 'bedCrop', x: 166, y: 106, w: 65, h: 30, color: 0xe6bd7b },
      { kind: 'barrel', x: 104, y: 106, w: 16, h: 21 },
    ],
    stations: [{ x: 198, y: 86, action: { type: 'nursery' } }],
  },
  relay: {
    name: STRUCTURES.relay.name, exterior: STRUCTURES.relay, doorX: 0,
    palette: { wall: 0x53506a, floor: 0x4d5266, trim: 0x8e91ad, accent: 0x9de6e2 },
    furnishings: [
      { kind: 'console', x: 98, y: 47, w: 60, h: 40 },
      { kind: 'shelf', x: 24, y: 48, w: 48, h: 21 },
      { kind: 'bench', x: 173, y: 55, w: 58, h: 24 },
      { kind: 'crate', x: 25, y: 115, w: 31, h: 22 },
      { kind: 'barrel', x: 63, y: 125, w: 17, h: 20 },
      { kind: 'counter', x: 170, y: 107, w: 60, h: 28 },
      { kind: 'plant', x: 218, y: 132, w: 13, h: 15 },
    ],
    stations: [
      { x: 128, y: 94, action: { type: 'tune' }, label: 'Tune relay' },
      { x: 75, y: 94, action: { type: 'calibrate', id: 'amber' }, label: 'Amber phase' },
      { x: 181, y: 94, action: { type: 'calibrate', id: 'cyan' }, label: 'Cyan phase' },
      { x: 215, y: 88, action: { type: 'calibrate', id: 'violet' }, label: 'Violet phase' },
    ],
  },
  observatory: {
    name: STRUCTURES.observatory.name, exterior: STRUCTURES.observatory, doorX: 0,
    palette: { wall: 0x465a61, floor: 0x4d5f66, trim: 0x8ca4a2, accent: 0xb8e9d8 },
    furnishings: [
      { kind: 'scope', x: 104, y: 45, w: 48, h: 52 },
      { kind: 'shelf', x: 24, y: 48, w: 48, h: 21 },
      { kind: 'chalkboard', x: 178, y: 47, w: 52, h: 25 },
      { kind: 'crate', x: 25, y: 116, w: 31, h: 22 },
      { kind: 'barrel', x: 64, y: 125, w: 17, h: 20 },
      { kind: 'counter', x: 170, y: 108, w: 60, h: 27 },
      { kind: 'plant', x: 218, y: 132, w: 13, h: 15 },
    ],
    stations: [
      { x: 128, y: 103, action: { type: 'scan' }, label: 'Scan sky currents' },
      { x: 204, y: 78, action: { type: 'forecast' }, label: 'Read weather planning board' },
    ],
  },
  maglev: {
    name: STRUCTURES.maglev.name, exterior: STRUCTURES.maglev, doorX: 5,
    palette: { wall: 0x4a4262, floor: 0x463f5c, trim: 0x7d77a0, accent: 0xb9a6ff },
    furnishings: [
      { kind: 'bench', x: 24, y: 52, w: 58, h: 20 },
      { kind: 'chalkboard', x: 100, y: 45, w: 56, h: 25 },
      { kind: 'console', x: 178, y: 48, w: 40, h: 26 },
      { kind: 'crate', x: 26, y: 116, w: 28, h: 20 },
      { kind: 'shelf', x: 184, y: 106, w: 48, h: 19 },
      { kind: 'plant', x: 222, y: 132, w: 13, h: 15 },
    ],
    stations: [
      { x: 128, y: 76, action: { type: 'sweep' }, label: 'Sweep the maglev line' },
    ],
  },
  lodge: {
    name: STRUCTURES.lodge.name, exterior: STRUCTURES.lodge, doorX: 6,
    palette: { wall: 0x5c5148, floor: 0x544a40, trim: 0x9a8868, accent: 0xe8c88a },
    furnishings: [
      { kind: 'table', x: 24, y: 52, w: 52, h: 26 },
      { kind: 'chalkboard', x: 96, y: 44, w: 64, h: 26 },
      { kind: 'scope', x: 186, y: 46, w: 34, h: 30 },
      { kind: 'shelf', x: 24, y: 104, w: 44, h: 19 },
      { kind: 'crate', x: 80, y: 112, w: 26, h: 20 },
      { kind: 'bench', x: 150, y: 108, w: 62, h: 22 },
      { kind: 'bed', x: 150, y: 132, w: 34, h: 22, color: 0x8a7a5c },
      { kind: 'plant', x: 222, y: 132, w: 13, h: 15 },
    ],
    stations: [
      { x: 167, y: 128, action: { type: 'camp' }, label: 'Sleep until morning' },
    ],
  },
  galley: {
    name: 'Tobin’s Galley', exterior: GALLEY, doorX: 3,
    palette: { wall: 0x455b67, floor: 0x80544a, trim: 0xbe8758, accent: 0xffc475 },
    furnishings: [
      { kind: 'coldBox', x: 31, y: 48, w: 50, h: 36 },
      { kind: 'console', x: 105, y: 49, w: 46, h: 35 },
      { kind: 'bell', x: 177, y: 47, w: 46, h: 37 },
      { kind: 'stove', x: 24, y: 118, w: 26, h: 24 },
      { kind: 'shelf', x: 62, y: 121, w: 34, h: 22 },
      { kind: 'messTable', x: 164, y: 120, w: 52, h: 24 },
      { kind: 'plant', x: 219, y: 130, w: 12, h: 16 },
    ],
    stations: [
      { x: 128, y: 94, action: { type: 'galley', id: 'radio' } },
      { x: 56, y: 94, action: { type: 'galley', id: 'box' } },
      { x: 200, y: 94, action: { type: 'galley', id: 'bell' } },
    ],
  },
  watchroom: {
    name: 'Nine’s Watchroom', exterior: SITES.waystationnine, doorX: 0,
    palette: { wall: 0x585160, floor: 0x805642, trim: 0xae845b, accent: 0xffc867 },
    furnishings: [
      { kind: 'stove', x: 32, y: 48, w: 36, h: 36 },
      { kind: 'bench', x: 73, y: 60, w: 29, h: 18 },
      { kind: 'console', x: 105, y: 49, w: 46, h: 35 },
      { kind: 'shutter', x: 185, y: 47, w: 42, h: 37 },
      { kind: 'bed', x: 23, y: 111, w: 35, h: 39, color: 0x4f948b },
      { kind: 'barrel', x: 174, y: 120, w: 20, h: 24 },
      { kind: 'crate', x: 199, y: 116, w: 29, h: 22 },
    ],
    stations: [
      { x: 128, y: 94, action: { type: 'watch', id: 'radio' } },
      { x: 50, y: 94, action: { type: 'watch', id: 'pipe' } },
      { x: 206, y: 94, action: { type: 'watch', id: 'lamp' } },
    ],
  },
  lantern: {
    name: SITES.lantern.name, exterior: SITES.lantern, doorX: 0,
    palette: { wall: 0x69505d, floor: 0x775952, trim: 0xab846a, accent: 0xffbf78 },
    furnishings: [
      { kind: 'shelf', x: 23, y: 48, w: 51, h: 29 },
      { kind: 'chalkboard', x: 100, y: 45, w: 56, h: 25 },
      { kind: 'shelf', x: 181, y: 48, w: 51, h: 29 },
      { kind: 'crate', x: 24, y: 97, w: 36, h: 22 },
      { kind: 'crate', x: 37, y: 121, w: 27, h: 23 },
      { kind: 'barrel', x: 70, y: 125, w: 18, h: 20 },
      { kind: 'counter', x: 169, y: 101, w: 63, h: 29 },
      { kind: 'barrel', x: 211, y: 134, w: 20, h: 17 },
    ],
    stations: [{ x: 128, y: 75, action: { type: 'site-log', id: 'lantern' } }],
  },
} satisfies Record<string, Interior>

export type InteriorId = keyof typeof INTERIORS
export const interiorIds = Object.keys(INTERIORS) as InteriorId[]
