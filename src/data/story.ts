import type { Cost } from './colony'

export const CHAPTERS = {
  1: {
    number: '01',
    name: 'A Light in the Dust',
    title: 'Somebody heard us.',
    ending: 'The relay catches a voice beneath the storms: “Neonstead, we saw your light. Don’t let them put it out.” Then the ridge answers in lights of its own.',
    unlocked: 'Unlocked: follow the maglev signal into Glassline Ruins and prepare shelter for the caravan.',
    next: 'Continue to Chapter 02',
  },
  2: {
    number: '02',
    name: 'Ghosts on the Maglev',
    title: 'Leave the porch light on.',
    ending: 'At dusk the caravan rolls in on silent wheels. A child hands Kael an Ark blanket stitched with forty-seven names. On its tag, where a destination should be, someone has written: VERDANT VAULT.',
    unlocked: 'Unlocked: the caravan camp in Ember Flats, where Mira, Tobin and Ila now wait.',
    next: 'Continue to Chapter 03',
  },
  3: {
    number: '03',
    name: 'The Vault That Grew Back',
    title: 'One light for every name.',
    ending: 'Your roll call goes out one name at a time. The Ark’s main channel stays silent, but forty-seven cabin lights answer over the ridge. Then an unfamiliar beacon at Ion Coast flashes back: WE COUNTED THEM TOO.',
    unlocked: 'Unlocked: follow the second signal to Ion Coast and trace its hand-set relay chain.',
    next: 'Continue to Chapter 04',
  },
  4: {
    number: '04',
    name: 'The Second Signal',
    title: 'Silence was a shield.',
    ending: 'Kael fits the regulator to the shore link. “She didn’t leave the ship to die. She left us a way in.” Behind the last rank of beacons, a seam of emergency lights traces the Ark’s hull.',
    unlocked: 'Unlocked: board the Ark on Ion Coast and restore power, manifest and gangway in order.',
    next: 'Continue to Chapter 05',
  },
  5: {
    number: '05',
    name: 'The Ark Wakes',
    title: 'You are cleared to come home.',
    ending: 'The Ark answers in forty-seven voices, played back from the roll call you sent. Then its doors open. People on the beach hold up lanterns, and for the first time since landing, the ship’s lights are the ones guiding them home.',
    unlocked: 'Unlocked: freeplay epilogue — colony upgrades, settler requests, caches and crew training remain available.',
    next: 'Keep playing',
  },
} as const

export const INTRO = 'The Ark went dark at dawn. You wake at Ember Flats with a cracked beacon and a four-person landing manifest. Find Kael Vance and give the survivors a reason to stay.'

export const FIRST_JOURNAL = 'Day one. The beacon is cracked, the manifest is four names long, and the fire is still warm. Kael Vance went up the west road before the light died. Start there.'

export const STORY_CHAPTER = {
  landing: 1, triangulate: 2, glassline: 2, shelter: 2,
  sample: 3, vault: 3, heartbeat: 3,
  secondSignal: 4, shoreLog: 4, rig: 4, sunspoke: 4, shoreLink: 4,
  briefing: 5, arkPower: 5, arkManifest: 5, arkOpen: 5, epilogue: 5,
} as const

export type StoryStep = keyof typeof STORY_CHAPTER
export type Chapter = keyof typeof CHAPTERS

export const RELIEF_MINUTES = 20
export const WARD_DESK = { x: 11, y: 53 } as const
// The existing three-tile shore building faces the road north of Tidemark’s locker.
export const GALLEY = { x: 82, y: 65 } as const

// One-way land sleds beside the Fogwhistle. Both stop two tiles south of a record.
export const SLEDS = {
  fleetanchorage: { x: 81, y: 88, name: 'Anchorage', minutes: 30 },
  longboat: { x: 85, y: 88, name: 'Longboat', minutes: 60 },
} as const
export type SledId = keyof typeof SLEDS

// The beacon itself is out in the water. Both ends of its line are on land.
export const NIGHT_LINE = { reel: { x: 78, y: 50 }, horn: { x: 82, y: 54 } } as const

export const ARCHIVES = {
  tunnelB: { x: 9, y: 19, label: `Ride trolley to camp · ${RELIEF_MINUTES} min`, name: 'Tunnel B tower', height: 56 },
  glassline: { x: 23, y: 15, label: 'Read the Glassline dispatch', name: 'Glassline dispatch', height: 56 },
  vault: { x: 20, y: 40, label: 'Read the Vault recorder', name: 'Vault recorder', height: 35 },
  shoreLog: { x: 76, y: 37, label: 'Decode the shore beacon', name: 'Ion Coast beacon', height: 47 },
  sunspoke: { x: 84, y: 20, label: 'Recover the Sunspoke regulator', name: 'Sunspoke solar field', height: 36 },
} as const

export const ARK = { x: 73, y: 52 } as const

export const ARK_STATIONS = {
  arkPower: {
    x: 71, y: 53, label: 'Route shore power',
    response: 'The pumps shudder awake. RECOVERY MODE: 47 PASSENGERS MARKED ABSENT. The old system will seal the gangway unless you correct the manifest.',
  },
  arkManifest: {
    x: 73, y: 53, label: 'Upload the roll call',
    response: 'One by one, forty-seven amber entries turn green. ALL PASSENGERS ACCOUNTED FOR. The last lock is yours to release.',
  },
  arkOpen: {
    x: 75, y: 53, label: 'Release the gangway',
  },
} as const

export type ArkStation = keyof typeof ARK_STATIONS

export const ARK_PROJECTS = {
  medbay: {
    x: 72, y: 52, label: 'Restore Ark medbay', cost: { emberRoot: 2, circuit: 1 } satisfies Cost,
    response: 'The medbay lights cycle from amber to white. Emberroot resin seals the old filters, and the first clean oxygen metrics in years stabilize across the ward.',
    effect: '+2 maximum energy',
  },
  hydroponics: {
    x: 74, y: 52, label: 'Restart Ark hydroponics', cost: { crop: 2, seed: 1 } satisfies Cost,
    response: 'You thread Lumenleaf cuttings into the Ark’s dormant growth lattice. By morning the first leaf rack is glowing again.',
    effect: '+1 Lumenleaf each morning',
  },
  fabricator: {
    x: 73, y: 51, label: 'Restore Ark fabricator', cost: { alloy: 2, circuit: 2 } satisfies Cost,
    response: 'You reseat the Ark’s compact extrusion head and feed its calibration lattice through the colony relay. The first clean circuit traces click out of the press.',
    effect: '+1 Circuit from each foundry smelting',
  },
  signalArchive: {
    x: 72, y: 51, label: 'Restore Ark signal archive', cost: { alloy: 1, circuit: 2 } satisfies Cost,
    response: 'You rebuild the Ark’s signal archive and Lyra threads the colony relay into its stored interference. Old static resolves into a usable cartographic memory.',
    effect: '+1 Circuit from sky scans · two-night scanner forecasts',
  },
  shuttleBay: {
    x: 75, y: 51, label: 'Restore Ark shuttle bay', cost: { alloy: 2, circuit: 1 } satisfies Cost,
    response: 'You clear the Ark’s compact shuttle cradle and Jax reinspects its relay-guided launch rails. The old navigation cradle wakes with a clean route memory.',
    effect: 'Relay-guided travel costs 30 minutes',
  },
} as const
export type ArkProjectId = keyof typeof ARK_PROJECTS
export const arkProjectOrder: ArkProjectId[] = ['medbay', 'hydroponics', 'fabricator', 'signalArchive', 'shuttleBay']
