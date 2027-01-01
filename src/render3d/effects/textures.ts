/**
 * Canvas paint callbacks for effect textures.
 *
 * These are pure draw functions (no document access at module load). The layer
 * factory passes them to MaterialLibrary.canvasTexture(), which is the only
 * place a canvas/document is created. Tests never call these.
 */

/** Soft radial white dot used by every pooled point cloud and glow sprite. */
export function paintSoftDot(ctx: CanvasRenderingContext2D, size: number): void {
  const c = size / 2
  const g = ctx.createRadialGradient(c, c, 0, c, c, c)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.62, 'rgba(255,255,255,0.32)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
}

/** Neon chevron (selection marker) painted in white; SpriteMaterial tints it. */
export function paintChevron(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(255,255,255,1)'
  ctx.lineWidth = size * 0.11
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgba(140,235,255,0.95)'
  ctx.shadowBlur = size * 0.16
  ctx.beginPath()
  ctx.moveTo(size * 0.22, size * 0.4)
  ctx.lineTo(size * 0.5, size * 0.66)
  ctx.lineTo(size * 0.78, size * 0.4)
  ctx.stroke()
  // Crisp inner pass keeps the V readable over bright terrain.
  ctx.shadowBlur = 0
  ctx.lineWidth = size * 0.045
  ctx.beginPath()
  ctx.moveTo(size * 0.27, size * 0.42)
  ctx.lineTo(size * 0.5, size * 0.62)
  ctx.lineTo(size * 0.73, size * 0.42)
  ctx.stroke()
}
