export const CREW = {
  kael: {
    name: 'Kael Vance', role: 'Field engineer', color: '#ed996e', x: 39, y: 30,
    work: { x: 39, y: 30 }, rest: { x: 41, y: 30 },
    perk: 'Salvager · +1 alloy from wrecks at Lv. 2',
    intro: 'A home that survives the night. That’s my kind of miracle. Put me to work, Warden.',
    rain: 'Rain finds every bad seam eventually. Better it finds them while I still have daylight and dry fingers.',
    aurora: 'The aurora makes the roof plates look green. If a night can hold that much light, a house can hold a little hope.',
    dust: 'Dust shows every gap in a roofline. Annoying, useful, and cheaper than an inspection drone.',
    stormglass: 'Stormglass makes every rivet look freshly welded. Beautiful charge, terrible night to hold a ladder.',
    waiting: '',
    dialogue: [
      'A straight weld is a promise. The frontier remembers the ones you break.',
      'The caravan asked what we wanted for the beds. I said help with the roof when it rains. Fair trade.',
      'I ran a thumb over every name on that blanket. My hands remember things my head won’t.',
      'The captain put a hand crank on every hatch. People used to laugh at her for that.',
      'The first job aboard is to take the locks off the mess hall. After that, I’m putting the kettle on.',
    ],
  },
  nova: {
    name: 'Nova 7', role: 'Systems medic', color: '#69dbc4', x: 46, y: 25,
    work: { x: 46, y: 25 }, rest: { x: 45, y: 27 },
    perk: 'Recovery · +2 max energy at Lv. 2',
    intro: 'I was built to keep people alive. Nobody specified they had to be the people who built me.',
    rain: 'Neon rain is chemically dramatic and medically tedious. Stay under cover unless you enjoy glowing coughs.',
    aurora: 'Aurora exposure is harmless in short intervals. I am still counting your intervals, Warden.',
    dust: 'Ember dust irritates the lungs and improves nobody\'s judgment. Masks are not optional decoration.',
    stormglass: 'Stormglass is still dust, merely more theatrical about it. Masks remain mandatory, wonder remains optional.',
    waiting: 'A habitat first. I can treat a dust cough, Warden. I cannot treat an entire atmosphere.',
    dialogue: [
      'Your pulse is elevated. That is not a criticism. Probably.',
      'The caravan asked for a doctor. I prepared a list of my certifications. They asked for my name instead.',
      'I have made forty-seven patient files. The prognosis field is blank. That is deliberate.',
      'The roll call told us who lived. I would like the Ark to learn why that matters.',
      'The Ark finally amended those forty-seven files. It asked me how to spell everyone’s names.',
    ],
  },
  lyra: {
    name: 'Lyra Voss', role: 'Signal cartographer', color: '#d091dc', x: 56, y: 26,
    work: { x: 56, y: 26 }, rest: { x: 56, y: 29 },
    perk: 'Tuner · 1 fewer circuit for the relay at Lv. 2',
    intro: 'There’s a voice under the static. I can map it, but I’ll need a relay that can hear past the ridge.',
    rain: 'The rain bends the static into ribbons. Somewhere under all that color, the real signal keeps its rhythm.',
    aurora: 'The aurora is loud if you know how to listen. Tonight the sky is practically drawing the map for me.',
    dust: 'The dust scatters the signal sideways. I can still trace it, but the map comes out orange.',
    stormglass: 'The stormglass is writing a map in two colors. If we listen carefully, the static will admit which one is true.',
    waiting: 'The ridge carries sound beautifully. Unfortunately it doesn’t carry water. Build a condenser; then I can stay and listen.',
    dialogue: [
      'The signal pauses for exactly three breaths. I don’t think it’s a recording.',
      'I used to draw maps for ships that never stopped. It’s strange drawing one for people who want to stay.',
      'Everyone remembers the day the Ark went quiet. I want them to remember how it sounded when we called back.',
      'I marked the coast in pencil. The signal moves every time the tide comes in.',
      'I’ve retired the map that called this coast empty. The new one starts with the gangway.',
    ],
  },
  jax: {
    name: 'Jax Calder', role: 'Rigger and pilot', color: '#f0c571', x: 57, y: 35,
    work: { x: 57, y: 35 }, rest: { x: 55, y: 34 },
    perk: 'Efficient rig · activation costs no energy at Lv. 2',
    intro: 'Nobody wanted to fly into that storm. I’m Nobody. Give me a lift crew and I’ll raise your antenna.',
    rain: 'I have flown worse rain, but never prettier rain. Still not taking the rig up in it.',
    aurora: 'Flying through an aurora feels like steering through a campfire song. Beautiful, bright, and absolutely not tonight.',
    dust: 'Dust storms are just sand trying to become weather. I respect the ambition and stay grounded.',
    stormglass: 'Stormglass lightning makes the rig look brave. I am letting the rig believe that from inside the shelter.',
    waiting: 'I can land in a sandstorm, but I refuse to drink one. Get a condenser online and you’ve got a pilot.',
    dialogue: [
      'Rule one of frontier flying: if it rattles, it’s still attached.',
      'I used to race the maglev. Lost every time. Pretty sure that’s why I smiled when I saw it rolling again.',
      'I painted a light on the landing pad. The brush slipped. Now it’s a crooked arrow pointing home.',
      'We used to call the solar crews sunspokes. Nobody could keep a charge through a dust storm like they could.',
      'First ship I’ve ever brought in without touching the controls. I could get used to that.',
    ],
  },
} as const
export type CrewId = keyof typeof CREW
export const crewOrder: CrewId[] = ['kael', 'nova', 'lyra', 'jax']

export const ITEMS = {
  alloy: { name: 'Alloy', color: '#f5aa77' },
  circuit: { name: 'Circuits', color: '#75ddcc' },
  seed: { name: 'Glowseed', color: '#d69ee7' },
  crop: { name: 'Lumenleaf', color: '#b8df8f' },
  emberSeed: { name: 'Emberseed', color: '#e89b66' },
  emberRoot: { name: 'Emberroot', color: '#f0bd78' },
} as const
export type Item = keyof typeof ITEMS
export type Inventory = Record<Item, number>
export type Cost = Partial<Inventory>

export const DECORATIONS = {
  waylights: {
    name: 'Waylight string', x: 48, y: 26, cost: { alloy: 1, circuit: 1 },
    detail: 'Warm caravan lanterns trace the colony path.',
    memory: 'Mira tied the first lantern here while the caravan brakes cooled. Every bulb after it marked somebody who chose to stay one more night.'
  },
  memorialPlanter: {
    name: 'Memorial planter', x: 49, y: 37, cost: { crop: 1, emberRoot: 1 },
    detail: 'Ark-grown flowers brighten the square.',
    memory: 'Ila planted the first cutting beside a name the caravan could not carry any farther. The flowers opened when the colony stopped whispering it.'
  },
  signalBanner: {
    name: 'Signal banner', x: 53, y: 27, cost: { alloy: 1, circuit: 1 },
    detail: 'A relay pennant marks the settled frontier.',
    memory: 'The banner cloth once marked the last safe ridge before the flats. Now it marks the road home instead of the edge of the map.'
  },
  memoryBench: {
    name: 'Memory bench', x: 44, y: 34, cost: { crop: 1, alloy: 1 },
    detail: 'A quiet bench faces the first campfire and the people who made it home.',
    memory: 'Tobin cut the bench legs from a wagon rail that crossed the salt flats twice. He says tired wood makes the best place to rest.'
  },
  beaconWindchime: {
    name: 'Beacon windchime', x: 47, y: 28, cost: { alloy: 1, circuit: 1 },
    detail: 'Small relay chimes answer the wind with soft signal-light color.',
    memory: 'The chimes use relay glass cracked in the first landing storm. When the wind moves them, Lyra says the colony sounds like a signal learning to breathe.'
  },
  arkMemoryArch: {
    name: 'Ark memory arch', x: 45, y: 27, cost: { alloy: 1, circuit: 1 },
    detail: 'A small alloy arch carries the Ark’s first colony lights into the square.',
    memory: 'Nova shaped the arch from a hatch rib too scarred to fly again. Kael objected until she showed him how the old metal still caught every new lantern below it.'
  },
  seedTapestry: {
    name: 'Seed tapestry', x: 52, y: 35, cost: { crop: 1, emberRoot: 1 },
    detail: 'Dyed seed rows record what the colony learned to grow.',
    memory: 'Ila stitched the first rows from seeds that failed, sprouted and finally fed somebody. She calls it a field ledger soft enough to hang in the wind.'
  },
  tideGlassLantern: {
    name: 'Tide-glass lantern', x: 43, y: 31, cost: { alloy: 1, crop: 1 },
    detail: 'Blue-green glass holds a small coastal light against the dust.',
    memory: 'Tobin found the glass fused beside the ion coast and swore it still remembered the tide. Mira polished it until the whole settlement could borrow that memory.'
  },
} as const
export type DecorationId = keyof typeof DECORATIONS
export const decorationOrder: DecorationId[] = ['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern']

export const DECORATION_VARIANTS = {
  ember: {
    name: 'Ember',
    lantern: 0xffc674, glow: 0xffc074, accent: 0xff9fbc, secondary: 0xffd071,
    signal: 0x79e6dc, violet: 0xd7a8ff, leaf: 0xcde992, highlight: 0xfff1bb,
  },
  tide: {
    name: 'Tide',
    lantern: 0x9fdcff, glow: 0x79e6dc, accent: 0x79e6dc, secondary: 0xd7a8ff,
    signal: 0xffd071, violet: 0x9fdcff, leaf: 0xcde992, highlight: 0xf3ffff,
  },
  bloom: {
    name: 'Bloom',
    lantern: 0xcde992, glow: 0xcde992, accent: 0xff9fbc, secondary: 0xffd071,
    signal: 0x9ff6dc, violet: 0xff9fbc, leaf: 0x9ff6dc, highlight: 0xffffe8,
  },
} as const
export type DecorationVariantId = keyof typeof DECORATION_VARIANTS
export const decorationVariantOrder: DecorationVariantId[] = ['ember', 'tide', 'bloom']

export const STRUCTURES = {
  habitat: { name: 'Field Habitat', x: 42, y: 25, cost: { alloy: 3, circuit: 1 } },
  condenser: { name: 'Water Condenser', x: 51, y: 25, cost: { alloy: 3, circuit: 2 } },
  relay: { name: 'Signal Relay', x: 55, y: 30, cost: { alloy: 4, circuit: 3 } },
  refinery: { name: 'Scrap Foundry', x: 40, y: 28, cost: { alloy: 1, circuit: 1 } },
  observatory: { name: 'Sky Scanner', x: 50, y: 31, cost: { alloy: 2 } },
  greenhouse: { name: 'Glowhouse', x: 46, y: 36, cost: { alloy: 2, circuit: 1 } },
  maglev: { name: 'Maglev Station', x: 34, y: 32, cost: { alloy: 4, circuit: 2 } },
  lodge: { name: 'Surveyor’s Lodge', x: 58, y: 33, cost: { alloy: 3, circuit: 2 } },
} as const
export type Structure = keyof typeof STRUCTURES
export const structureOrder: Structure[] = ['habitat', 'condenser', 'relay']
export const facilityOrder: Structure[] = [...structureOrder, 'refinery', 'observatory', 'greenhouse', 'maglev', 'lodge']

export type Tier = 1 | 2 | 3
export const tierLabel = { 1: 'I', 2: 'II', 3: 'III' } as const
export const FACILITIES = {
  habitat: [
    'Shelters the crew and opens recruitment for Nova 7.',
    '+2 maximum energy.',
    '+4 maximum energy total.',
  ],
  condenser: [
    'Supplies clean water to the hydroponic bed.',
    'Watering costs no energy.',
    'Crops ripen immediately after watering.',
  ],
  relay: [
    'Receives the first transmission.',
    '+10 XP for each recruit at dawn.',
    '+20 XP for each recruit at dawn.',
  ],
  refinery: ['Produces 1 alloy at dawn.', 'Produces 2 alloy at dawn.', 'Produces 3 alloy at dawn.'],
  observatory: ['Recovers 1 circuit at dawn.', 'Recovers 2 circuits at dawn.', 'Recovers 3 circuits at dawn.'],
  greenhouse: ['+1 Lumenleaf per harvest.', '+2 Lumenleaf per harvest.', '+3 Lumenleaf per harvest.'],
  maglev: [
    'Powers the maglev line to the Glassline terminus platform.',
    'Maglev rides cost no energy and run in half the time.',
    'The terminus cache handshake stays open permanently.',
  ],
  lodge: [
    'Charted cache locks reveal their hints immediately.',
    'Frontier care cooldowns shorten by one day.',
    'Recovered caches yield one bonus of their first supply.',
  ],
} satisfies Record<Structure, [string, string, string]>

export const WRECKS = [
  { x: 37, y: 26, alloy: 3, circuit: 1 },
  { x: 42, y: 34, alloy: 3, circuit: 2 },
  { x: 58, y: 30, alloy: 4, circuit: 3 },
  { x: 37, y: 35, alloy: 2, circuit: 1 },
  { x: 17, y: 12, alloy: 3, circuit: 3 },
  { x: 79, y: 13, alloy: 3, circuit: 1 },
  { x: 16, y: 44, alloy: 1, circuit: 2 },
  { x: 75, y: 47, alloy: 2, circuit: 3 },
  { x: 70, y: 190, alloy: 2, circuit: 2 },
  { x: 105, y: 216, alloy: 3, circuit: 1 },
  { x: 150, y: 218, alloy: 2, circuit: 3 },
  { x: 200, y: 196, alloy: 3, circuit: 2 },
  { x: 246, y: 224, alloy: 2, circuit: 2 }, { x: 290, y: 242, alloy: 3, circuit: 1 }
] as const
export const PLOT = { x: 49, y: 33 }
export const CAMP = { x: 45, y: 31 }
export const SUPPLY = { x: 52, y: 35 }
export const START = { x: 47, y: 31 }
