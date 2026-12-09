declare module 'jsfxr' {
  export type SfxrSound = Record<string, number | boolean>
  export const sfxr: {
    generate(algorithm: string, options?: Record<string, number>): SfxrSound
    play(sound: SfxrSound): unknown
  }
}
