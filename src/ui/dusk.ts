import { canvasInk, disk, hash, mix, valueNoise } from '../scenes/pixels'

// A fixed native pixel grid keeps distant windows and stars stable between frames.
export function dusk() {
  const sky = document.createElement('canvas')
  sky.width = 480
  sky.height = 270
  const r = canvasInk(sky.getContext('2d')!, 0, 0)
  const night = 0x171629, amber = 0xffb66d, mint = 0x80ffe6
  const stops = [0x131833, 0x373967, 0x935582, 0xfc846f, 0xffd692]
  for (let y = 0; y < 160; y++) {
    const k = y >> 5
    r(mix(stops[k], stops[Math.min(4, k + 1)], (y % 32) / 32), 0, y, 480, 1)
  }
  for (let i = 0; i < 390; i++) {
    const x = Math.floor(hash(i, 2) * 480), y = Math.floor(hash(i, 4) * 87)
    if (i % 23 === 0) {
      r(mint, x - 1, y, 3, 1, .6)
      r(mint, x, y - 2, 1, 5, .45)
    }
    r(0xfff1cf, x, y, 1, 1, hash(i, 5))
  }
  for (let radius = 95; radius > 34; radius -= 4) disk(r, amber, 312, 103, radius, radius, .045)
  for (let y = -34; y <= 34; y++) {
    const half = Math.round(Math.sqrt(1160 - y * y))
    if (y < 4 || y % 5) r(mix(0xffffcc, amber, (y + 34) / 68), 312 - half, 103 + y, half * 2, 1)
  }
  for (let i = 0; i < 56; i++) {
    const x = Math.floor(hash(i, 7) * 480), y = 50 + Math.floor(hash(i, 8) * 76)
    const w = 10 + Math.floor(hash(i, 9) * 57)
    for (let j = 0; j < w; j++) {
      const size = Math.floor(valueNoise(j / 7, i, 80) * 9 * Math.sin(j * Math.PI / w))
      r(0x743c67, x + j, y - size, 1, size, .48)
    }
    r(0xffba8b, x - 4, y, w + 8, 1, .65)
  }
  // Three receding ridges and the inlet below the relay.
  for (const [layer, color] of [0xb76374, 0x794469, 0x46365a].entries()) {
    for (let x = 0; x < 480; x++) {
      const y = Math.floor(88 + layer * 15 + 35 * valueNoise(x / 47, layer, 22)
        + 10 * valueNoise(x / 9, layer, 15) + 3 * hash(x, layer) + 14 * Math.exp(-(((x - 312) / 36) ** 2)))
      r(color, x, y, 1, 170 - y)
      if (layer === 2 && hash(x, 21) > .84) r(amber, x, y + 2, 2, 1)
    }
  }
  for (let y = 157; y < 270; y++) {
    r(mix(0xe48487, 0x28284d, Math.min(1, (y - 157) / 60)), 0, y, 480, 1)
    for (let j = 0; j < 31; j++) {
      const x = Math.floor(hash(j, y) * 480)
      r(Math.abs(x - 307) < 19 ? 0xffda90 : 0x553467, x, y, 2 + Math.floor(hash(y, j) * 13), 1, .56)
    }
  }
  const tower = 391
  for (let y = 38; y < 179; y++) {
    const d = 1 + Math.floor((y - 38) ** 2 / 1100)
    r(night, tower - d, y, 2, 1)
    r(night, tower + d, y, 2, 1)
    r(amber, tower - d, y, 1, 1)
    r(night, tower + Math.round(d * Math.sin(y / 5)), y, 2, 1)
    if (y % 22 === 0) r(night, tower - d - 2, y, 2 * d + 6, 2)
  }
  for (const y of [63, 107, 151]) {
    r(night, tower - 12, y, 26, 6)
    r(mint, tower - 10, y + 1, 14, 1)
    r(amber, tower + 7, y + 1, 3, 1)
  }
  for (let i = 1; i < 15; i++) disk(r, mint, tower, 37, i, i, .06)
  r(mint, tower - 21, 37, 43, 1, .65)
  r(0xfaffdf, tower - 1, 34, 3, 7)
  for (let x = 0; x < 480; x++) {
    const y = Math.floor(210 - 43 * Math.cos((x - 430) / 66) + 11 * valueNoise(x / 19, 0, 6))
    r(0x292340, x, y, 1, 270 - y)
    if (x > 310) r(night, x, Math.round(92 + (x - tower) * .8 - .008 * (x - tower) ** 2 + (x < tower ? (tower - x) * 2.45 : 0)), 1, 1)
  }
  for (let i = 0; i < 39; i++) {
    const x = 332 + Math.floor(hash(i, 71) * 150), y = 181 + i + Math.floor(hash(i, 72) * 9)
    const w = 9 + Math.floor(hash(i, 73) * 22)
    r(night, x, y, w, 18)
    r(0xad5962, x, y, w, 2)
    r(0xffaf73, x, y, w >> 1, 1)
    r(night, x + 5, y - 5, 2, 5)
    for (let j = 2; j < w - 3; j += 5) {
      r(i % 4 ? amber : mint, x + j, y + 4, 3, 3)
      r(amber, x + j - 1, y + 3, 5, 6, .18)
    }
  }
  for (let x = 0; x < 480; x++) {
    const y = Math.floor(209 + 21 * Math.sin(x / 44) + 14 * valueNoise(x / 21, 0, 79) + hash(x, 55) * 5)
    r(night, x, y, 1, 270 - y)
    if (hash(x, 23) < .1) r(mint, x, y - 2, 2, 1)
  }
  return sky
}
