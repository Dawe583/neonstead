export const LIGHTING_TICK = 100

export function lightingActive(darkness: number, warmth: number) {
  return darkness >= .03 || warmth >= .02
}

export function bloomVisible(darkness: number, warmth: number, lights: { daytime?: boolean }[]) {
  return (lightingActive(darkness, warmth) && darkness > .01) || lights.some(light => light.daytime)
}

export function bloomAlpha(strength: number, darkness: number, daytime = false) {
  return strength * (daytime ? .65 + .2 * darkness : .42 * darkness)
}

export function bloomFrameSize(radius: number) {
  const diameter = radius * 1.1
  return Math.max(24, Math.min(112, Math.ceil(diameter / 4) * 4))
}
