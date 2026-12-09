export const CHAPTERS = {
  1: {
    number: '01',
    name: 'A Light in the Dust',
    title: 'Somebody heard us.',
    ending: 'The relay catches a voice beneath the storms: “Neonstead, we saw your light. Don’t let them put it out.” Then the ridge answers in lights of its own.',
    next: 'Continue to Chapter 02',
  },
  2: {
    number: '02',
    name: 'Ghosts on the Maglev',
    title: 'Leave the porch light on.',
    ending: 'At dusk the caravan rolls in on silent wheels. A child hands Kael an Ark blanket stitched with forty-seven names. On its tag, where a destination should be, someone has written: VERDANT VAULT.',
    next: 'Continue to Chapter 03',
  },
  3: {
    number: '03',
    name: 'The Vault That Grew Back',
    title: 'One light for every name.',
    ending: 'Your roll call goes out one name at a time. The Ark’s main channel stays silent, but forty-seven cabin lights answer over the ridge. Then an unfamiliar beacon at Ion Coast flashes back: WE COUNTED THEM TOO.',
    next: 'Return to freeroam',
  },
} as const

export const INTRO = 'The Ark went dark at dawn. You wake at Ember Flats with a cracked beacon and a four-person landing manifest. Find Kael Vance and give the survivors a reason to stay.'

export const STORY_CHAPTER = {
  landing: 1, triangulate: 2, glassline: 2, shelter: 2,
  sample: 3, vault: 3, heartbeat: 3, freeroam: 3,
} as const

export type StoryStep = keyof typeof STORY_CHAPTER
export type Chapter = keyof typeof CHAPTERS

export const ARCHIVES = {
  glassline: { x: 23, y: 15, label: 'Read the Glassline dispatch', height: 56 },
  vault: { x: 20, y: 40, label: 'Read the Vault recorder', height: 35 },
} as const
