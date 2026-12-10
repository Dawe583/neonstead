export function lightingActive(darkness: number, warmth: number) {
  return darkness >= .03 || warmth >= .02
}
