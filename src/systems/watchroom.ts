import type { State } from './state'
import { weatherAt, type Weather } from './weather'

// These are personal reads, not charts inherited from another cache.
export function watchroomOpen(s: State) {
  return s.story === 'epilogue' && !!s.logDays.burnedwaystation && !!s.logDays.waystationnine
}

export type WatchPost = 'radio' | 'pipe' | 'lamp'
export type Watch = { shift: string; step: 'preview' | 'signal' | 'inside' }
export type WatchAction = {
  kind: 'watch'; key: string; label: string; line: string; next?: Watch; wait?: number
}

const NIGHT = 19.5 * 60
const calls: Record<Weather, { cue: 'pipe' | 'lamp'; line: string }> = {
  'ember-dust': { cue: 'pipe', line: 'Dust right up to my goggles. Can’t see a thing. I can hear your kettle, though.' },
  stormglass: { cue: 'pipe', line: 'Every shard of glass looks like a window. Give me a sound I can follow.' },
  'neon-rain': { cue: 'lamp', line: 'Rain on my hood. Can’t hear a thing. I can see the ridge.' },
  aurora: { cue: 'lamp', line: 'The wind’s howling. I need one light low down, below all that green.' },
  clear: { cue: 'lamp', line: 'I can see the roof from here. Too far for sound. Which window is yours?' },
}

// Resolve again on release. Dawn, nightfall and midnight each invalidate
// an old cue, even if the new forecast happens to be the same.
export function watchAction(s: State, post: WatchPost, visit?: Watch): WatchAction | undefined {
  if (!watchroomOpen(s)) return
  const day = s.day
  const daylight = s.time >= 5.5 * 60 && s.time < NIGHT
  const shift = `${day}:${daylight ? 'day' : s.time < NIGHT ? 'early' : 'late'}`
  const step = visit?.step === 'inside' || visit?.shift === shift ? visit.step : 'start'
  const key = `watch:${shift}:${step}:${post}`
  const base = { kind: 'watch' as const, key }
  if (step === 'inside') {
    if (post === 'pipe') return { ...base, label: 'Warm your hands', next: visit,
      line: 'A second mug has appeared beside the kettle. Pell blows across the top of yours.' }
    if (post === 'lamp') return { ...base, label: 'Look outside', next: visit,
      line: 'Pell turns the lamp toward the crossing. “Somebody else might be coming.”' }
    return { ...base, label: 'Check the watch', next: visit,
      line: 'Mira reads back her new rule. “Leave a bed for the keeper.” The radio clicks off. For once she means it.' }
  }

  const sky = weatherAt('dunes', day, NIGHT)
  const call = calls[sky.kind]
  if (post === 'radio') {
    if (daylight && step !== 'preview') {
      return { ...base, label: 'Call Mira', next: { shift, step: 'preview' },
        line: `Mira: “The third keeper burned her roof for 41 strangers. What did they owe her?” Tonight: ${sky.label}. Wait here until 19:30 to guide Pell, or leave anytime.` }
    }
    return { ...base, label: daylight ? 'Wait until 19:30' : step === 'signal' ? 'Repeat call' : 'Answer radio',
      wait: daylight ? NIGHT : undefined, next: { shift: daylight ? day + ':late' : shift, step: 'signal' },
      line: `Pell, night courier: “${call.line}” Mira: “Tap the stove pipe on the left or flash the lamp on the right.”` }
  }
  if (step !== 'signal') {
    return { ...base, label: post === 'pipe' ? 'Inspect pipe' : 'Inspect lamp', next: step === 'preview' ? visit : undefined,
      line: 'Two ways to guide the night courier. Listen at the radio in the middle first.' }
  }

  const label = post === 'pipe' ? 'Tap stove pipe' : 'Flash lamp'
  if (post !== call.cue) {
    return { ...base, label, next: visit, line: post === 'pipe'
      ? 'Pell: “I can’t hear you from here. Try the lamp on the right.”'
      : 'Pell: “Still can’t pick you out. Tap the stove pipe on the left.”' }
  }
  return { ...base, label, next: { shift, step: 'inside' },
    line: 'Pell steps inside, mailbag first. “What do I owe for the fire?” Mira’s pencil stops. “Could you take my watch? I’d like to sleep.” Pell takes the radio. “Go on, then.”' }
}
