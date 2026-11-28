// scatter-field.ts
export type RGB = [number, number, number]
export interface Box { x0: number; y0: number; x1: number; y1: number }

export interface ScatterCell {
  col: number; row: number; cx: number; cy: number
  ch: string; jx: number; jy: number
  tier: 0 | 1 | 2; strength: number; bold: boolean
  sprinkle: boolean; phase: number
}

export interface ScatterFieldConfig {
  width: number; height: number
  cols: number; rows: number; cellWidth: number; cellHeight: number
  originX: number; originY: number
  seed: number; charset: string
  density: number; spread: number; softness: number
  center: { x: number; y: number }
  clump: number; clumpScale: number; wander: number
  brightness: number; variation: number; brightShare: number; boldness: number
  edge: { top: number; right: number; bottom: number; left: number; feather: number }
  blank?: Set<number> | number[]
  sprinkle?: number; sprinkleRadius?: number; sprinkleBox?: Box
}

export interface ScatterPalette {
  background: RGB; dimA: RGB; dimB: RGB
  bright: RGB; sprinkle: RGB; text: RGB
}

export interface PaintOpts {
  fontFamily: string; fontSize: number; weight: string
  timeMs?: number; shimmer?: number
}

export interface DecodeGlyph {
  ch: string; cx: number; cy: number; size: number
  thr: number; bold?: boolean; weight?: string
}

export interface GridMetrics {
  fs: number; cw: number; lh: number
  cols: number; rows: number
  x0: number; y0: number; width: number; height: number
}

export interface GridTextItem {
  kind: 'name' | 'quote'
  text: string
  x: number; y: number; width: number
  align: string; weight: string
}

export interface GridTextLayout {
  glyphs: DecodeGlyph[]
  blank: Set<number>
  boxes: { name: Box | null; quote: Box | null }
  union: Box | null
}

/* ── helpers ──────────────────────────────────────────────── */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t) }

export function hash(x: number, y: number, seed: number, k: number): number {
  let n =
    Math.imul(x | 0, 374761393) +
    Math.imul(y | 0, 668265263) +
    Math.imul(seed * 131 + k, 2147483647)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  n ^= n >>> 16
  return (n >>> 0) / 4294967296
}

function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y)
  const fx = smooth(x - xi), fy = smooth(y - yi)
  const a = hash(xi,     yi,     seed, 9)
  const b = hash(xi + 1, yi,     seed, 9)
  const c = hash(xi,     yi + 1, seed, 9)
  const d = hash(xi + 1, yi + 1, seed, 9)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

export function mixRgb(a: RGB, b: RGB, t: number): string {
  const k = clamp01(t)
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`
}

export function rgbStr([r, g, b]: RGB): string {
  return `rgb(${r}, ${g}, ${b})`
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`
}

/* ── grid text layout ─────────────────────────────────────── */

function wrapGrid(text: string, maxCols: number): string[][] {
  const out: string[][] = []
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean)
    let line: string[] = []
    for (const w of words) {
      let g = Array.from(w)
      while (g.length > maxCols) {
        if (line.length) { out.push(line); line = [] }
        out.push(g.slice(0, maxCols))
        g = g.slice(maxCols)
      }
      if (!line.length) line = g
      else if (line.length + 1 + g.length <= maxCols) line = [...line, ' ', ...g]
      else { out.push(line); line = g }
    }
    if (line.length) out.push(line)
  }
  return out
}

export function layoutGridText(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  grid: GridMetrics,
  items: GridTextItem[],
  opts: { clearPad: number; blankSpaces: boolean; seed: number }
): GridTextLayout {
  const glyphs: DecodeGlyph[] = []
  const blank = new Set<number>()
  const boxes: { name: Box | null; quote: Box | null } = { name: null, quote: null }

  for (const item of items) {
    if (!item.text.trim()) continue
    const start = glyphs.length
    ctx.font = `${item.weight} ${grid.fs}px ${fontFamily}`
    setSpacing(ctx, 0)

    const maxCols = Math.max(4, Math.min(grid.cols, Math.round((grid.cols * item.width) / 100)))
    const lines = wrapGrid(item.text, maxCols)
    const n = lines.length
    const top = clamp(Math.round((item.y / 100) * grid.rows - n / 2), 0, Math.max(0, grid.rows - n))
    const aCol = (item.x / 100) * grid.cols

    lines.forEach((ln, i) => {
      const len = ln.length
      const raw = item.align === 'left' ? aCol : item.align === 'right' ? aCol - len : aCol - len / 2
      const c0 = clamp(Math.round(raw), 0, Math.max(0, grid.cols - len))
      const r = top + i
      ln.forEach((ch, j) => {
        const c = c0 + j
        glyphs.push({
          ch,
          cx: grid.x0 + (c + 0.5) * grid.cw,
          cy: grid.y0 + (r + 0.5) * grid.lh + grid.fs * 0.33,
          size: grid.fs,
          thr: 0,
          weight: item.weight,
        })
        if (ch !== ' ' || opts.blankSpaces) blank.add(r * grid.cols + c)
      })
    })

    let box: Box | null = null
    for (let i = start; i < glyphs.length; i++) {
      const g = glyphs[i]
      const gw = ctx.measureText(g.ch).width
      const gb: Box = {
        x0: g.cx - gw / 2, x1: g.cx + gw / 2,
        y0: g.cy - g.size * 0.85, y1: g.cy + g.size * 0.3,
      }
      box = box
        ? { x0: Math.min(box.x0, gb.x0), x1: Math.max(box.x1, gb.x1),
            y0: Math.min(box.y0, gb.y0), y1: Math.max(box.y1, gb.y1) }
        : gb

      if (g.ch === ' ' && !opts.blankSpaces) continue

      const pad = opts.clearPad
      const gx0 = g.cx - gw / 2 - pad
      const gx1 = g.cx + gw / 2 + pad
      const gy0 = g.cy - g.size * 0.8 - pad
      const gy1 = g.cy + g.size * 0.25 + pad
      const cc0 = clamp(Math.floor((gx0 - grid.x0) / grid.cw) - 1, 0, grid.cols - 1)
      const cc1 = clamp(Math.ceil((gx1 - grid.x0) / grid.cw) + 1, 0, grid.cols - 1)
      const rr0 = clamp(Math.floor((gy0 - grid.y0) / grid.lh) - 1, 0, grid.rows - 1)
      const rr1 = clamp(Math.ceil((gy1 - grid.y0) / grid.lh) + 1, 0, grid.rows - 1)
      const hw = grid.cw * 0.45
      const hh = grid.fs * 0.5
      for (let r = rr0; r <= rr1; r++) {
        for (let c = cc0; c <= cc1; c++) {
          const cx = grid.x0 + (c + 0.5) * grid.cw
          const cy = grid.y0 + (r + 0.5) * grid.lh
          if (cx + hw > gx0 && cx - hw < gx1 && cy + hh > gy0 && cy - hh < gy1) {
            blank.add(r * grid.cols + c)
          }
        }
      }
    }
    boxes[item.kind] = box
  }

  const total = glyphs.length || 1
  glyphs.forEach((g, i) => {
    g.thr = clamp01((i / total) * 0.5 + hash(Math.round(g.cx), Math.round(g.cy), opts.seed, 11) * 0.5) * 0.9
  })

  const bs = [boxes.name, boxes.quote].filter((x): x is Box => !!x)
  const union = bs.length
    ? {
        x0: Math.min(...bs.map(x => x.x0)),
        y0: Math.min(...bs.map(x => x.y0)),
        x1: Math.max(...bs.map(x => x.x1)),
        y1: Math.max(...bs.map(x => x.y1)),
      }
    : null

  return { glyphs, blank, boxes, union }
}

/* ── field builder ────────────────────────────────────────── */

export function buildScatterField(cfg: ScatterFieldConfig): ScatterCell[] {
  const cells: ScatterCell[] = []
  const chars = Array.from(cfg.charset)
  if (chars.length === 0) return cells

  const blank = cfg.blank instanceof Set ? cfg.blank : new Set(cfg.blank ?? [])
  const diag = Math.hypot(cfg.width, cfg.height)
  const R = Math.max(1, ((cfg.spread / 100) * diag) / 2)
  const soft = clamp01(cfg.softness)
  const inner = R * (1 - soft)

  const ramp = (d: number, mm: number, f: number) =>
    d <= mm ? 0 : f <= 0 ? 1 : smooth((d - mm) / f)

  const HU = 3

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      if (blank.has(r * cfg.cols + c)) continue
      const cx = cfg.originX + (c + 0.5) * cfg.cellWidth
      const cy = cfg.originY + (r + 0.5) * cfg.cellHeight
      const wx = Math.floor(cx / HU), wy = Math.floor(cy / HU)
      const hk = (k: number) => hash(wx, wy, cfg.seed, k)

      const edge =
        ramp(cx, cfg.edge.left, cfg.edge.feather) *
        ramp(cfg.width - cx, cfg.edge.right, cfg.edge.feather) *
        ramp(cy, cfg.edge.top, cfg.edge.feather) *
        ramp(cfg.height - cy, cfg.edge.bottom, cfg.edge.feather)
      if (edge <= 0.001) continue

      const d = Math.hypot(cx - cfg.center.x, cy - cfg.center.y)
      const fall = d <= inner ? 1 : d >= R ? 0 : 1 - smooth((d - inner) / Math.max(1, R - inner))

      let dens = cfg.density * fall
      if (cfg.clump > 0) {
        const nv = vnoise(cx / cfg.clumpScale, cy / cfg.clumpScale, cfg.seed)
        dens *= 1 - cfg.clump + cfg.clump * smooth(nv * 1.5 - 0.25)
      }
      if (hk(0) > dens * edge) continue

      const ch = chars[Math.floor(hk(1) * chars.length)] ?? '.'
      const roll = hk(4)
      const tier: 0 | 1 | 2 = roll < cfg.brightShare ? 2 : hk(8) < 0.6 ? 0 : 1
      const v5 = hk(5)
      let strength = cfg.brightness * (1 - cfg.variation * (1 - v5)) * Math.max(0.35, edge)

      let sprinkle = false
      if ((cfg.sprinkle ?? 0) > 0 && cfg.sprinkleBox) {
        const u = cfg.sprinkleBox
        const dd = Math.max(u.x0 - cx, cx - u.x1, u.y0 - cy, cy - u.y1, 0) / cfg.cellWidth
        const prob = (cfg.sprinkle as number) * (1 - smooth(dd / Math.max(1, cfg.sprinkleRadius ?? 1)))
        if (hk(7) < prob) { sprinkle = true; strength = Math.max(strength, 0.9) }
      }

      cells.push({
        col: c, row: r, cx, cy, ch,
        jx: (hk(2) - 0.5) * cfg.wander,
        jy: (hk(3) - 0.5) * cfg.wander,
        tier, strength,
        bold: hk(6) < cfg.boldness,
        sprinkle,
        phase: hk(9) * Math.PI * 2,
      })
    }
  }
  return cells
}

/* ── painting ─────────────────────────────────────────────── */

export function paintScatterField(
  ctx: CanvasRenderingContext2D,
  cells: ScatterCell[],
  palette: ScatterPalette,
  opts: PaintOpts,
): void {
  const tiers = [palette.dimA, palette.dimB, palette.bright]
  const fontLight = `${opts.weight} ${opts.fontSize}px ${opts.fontFamily}`
  const fontBold = `700 ${opts.fontSize}px ${opts.fontFamily}`
  let cur = ''
  const use = (f: string) => { if (f !== cur) { ctx.font = f; cur = f } }

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'

  const shimmer = opts.shimmer ?? 0
  const t = opts.timeMs ?? 0

  for (const cell of cells) {
    use(cell.bold ? fontBold : fontLight)
    let strength = cell.strength
    if (shimmer > 0) {
      const wave = Math.sin(t * 0.001 + cell.phase + cell.cx * 0.006 + cell.cy * 0.006)
      strength = clamp01(strength * (1 + shimmer * wave))
    }
    const rgb = cell.sprinkle ? palette.sprinkle : tiers[cell.tier]
    ctx.fillStyle = mixRgb(palette.background, rgb, clamp01(strength))
    ctx.fillText(cell.ch, cell.cx + cell.jx, cell.cy + opts.fontSize * 0.33 + cell.jy)
  }
}

export function paintDecodeFrame(
  ctx: CanvasRenderingContext2D,
  cells: ScatterCell[],
  glyphs: DecodeGlyph[],
  progress: number,
  frame: number,
  chars: string[],
  seed: number,
  palette: ScatterPalette,
  opts: PaintOpts,
): void {
  paintScatterField(ctx, cells, palette, opts)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'
  let curFont = ''
  const use = (f: string) => { if (f !== curFont) { ctx.font = f; curFont = f } }
  const dimStr = rgbStr(palette.dimB)

  for (const g of glyphs) {
    if (g.ch === ' ') continue
    if (progress >= g.thr) {
      const w = g.weight ?? (g.bold ? '700' : opts.weight)
      use(`${w} ${g.size}px ${opts.fontFamily}`)
      ctx.fillStyle = rgbStr(palette.text)
      ctx.fillText(g.ch, g.cx, g.cy)
    } else {
      const ch =
        chars[Math.floor(hash(Math.round(g.cx), Math.round(g.cy), seed, 20 + frame) * chars.length)] ?? '.'
      use(`${opts.weight} ${g.size}px ${opts.fontFamily}`)
      ctx.fillStyle = dimStr
      ctx.fillText(ch, g.cx, g.cy)
    }
  }
}