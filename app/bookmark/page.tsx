'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { DialRoot, useDialKitController } from 'dialkit'
import 'dialkit/styles.css'

/* ──────────────────────────────────────────────────────────────
   Scatter bookmark card playground  (v4.6)

   v4.6 additions — batch mode:
   - CSV import: "name" and "quote" columns (header optional,
     first/last name columns supported, quotes with commas/embedded
     newlines handled).
   - Batch editor panel: per-card editable rows, active-card
     preview, multi-select, bulk actions (delete, set quote,
     append to name), add card.
   - The DialKit name/quote controls edit the *active* card when
     batch mode is on; the panel and card stay in sync.
   - Batch export: single multi-page PDF of all cards. If a spot
     finish is active, also a matching multi-page mask PDF. Same
     page size / bleed / crop marks, so the two files register.
   ────────────────────────────────────────────────────────────── */

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'
const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const USER_FONT = 'BookmarkUserFont'
const BLUE = '#2f81f7'

const CHARSETS: Record<string, string> = {
  reference:
    'abcdefghijklmnopqrstuvwxyz' +
    'opqgjnydbmuvxzrcwopqgjnydbmuvxzrcw' +
    '[]()[]()[]()' +
    ':;.,_<>=:;.,_<>=-',
  letters: 'abcdefghijklmnopqrstuvwxyz',
  code: '{}[]()<>/\\|;:=+-*&^%$#@!?~.,_',
  binary: '01',
  kana: 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
  dots: '·.:•∙˙',
}

const FORMATS: Record<string, [number, number]> = {
  'bookmark 2:5': [300, 750],
  'slim 1:4': [210, 840],
  'card 4:3': [580, 500],
  square: [600, 600],
}

interface Palette {
  page: string
  card: string
  dimA: string
  dimB: string
  bright: string
  text: string
  edge: string
}

const PALETTES: Record<string, Palette> = {
  amber: { page: '#080604', card: '#120e09', dimA: '#33291d', dimB: '#3a2f21', bright: '#6b5a42', text: '#ffb347', edge: '#1f1710' },
  moss: { page: '#050706', card: '#0c110e', dimA: '#232e27', dimB: '#28342c', bright: '#4a5c50', text: '#7bd88f', edge: '#141c17' },
  rose: { page: '#070405', card: '#140b0e', dimA: '#33242a', dimB: '#3a2a31', bright: '#66494f', text: '#ff7a9c', edge: '#1f1317' },
  violet: { page: '#060509', card: '#0d0b15', dimA: '#272538', dimB: '#2d2a42', bright: '#4f4b72', text: '#a78bfa', edge: '#181526' },
  paper: { page: '#cfc8b8', card: '#efe9dc', dimA: '#cfc7b4', dimB: '#c4bba6', bright: '#9a917c', text: '#1f4fd8', edge: '#d9d2c1' },
}

const RICH_BLACK_PRESETS: Record<string, [number, number, number]> = {
  safe: [0.30, 0.30, 0.30],
  balanced: [0.40, 0.30, 0.30],
  dense: [0.60, 0.40, 0.40],
}

const FOIL_BG: Record<string, string> = {
  'spot-uv': 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.15))',
  'gold-foil':
    'linear-gradient(135deg, #6b4d1f 0%, #d4a84b 12%, #f7e08a 22%, #d4a84b 32%, #8b6914 42%, #f7e08a 52%, #ffedaa 62%, #d4a84b 72%, #8b6914 82%, #f7e08a 92%, #d4a84b 100%)',
  'silver-foil':
    'linear-gradient(135deg, #555 0%, #ccc 12%, #fff 22%, #aaa 32%, #666 42%, #eee 52%, #fff 62%, #ccc 72%, #666 82%, #eee 92%, #ccc 100%)',
  'rose-foil':
    'linear-gradient(135deg, #8b4f5a 0%, #e8b4c0 12%, #ffd6e0 22%, #e8b4c0 32%, #a86b78 42%, #ffd6e0 52%, #ffe8ee 62%, #e8b4c0 72%, #a86b78 82%, #ffd6e0 92%, #e8b4c0 100%)',
  'holo-foil': 'conic-gradient(from 0deg, #ff6b6b, #ffd93d, #6bcb77, #4d96ff, #9d4edd, #ff6b6b)',
}

const SPOT_NAMES: Record<string, string> = {
  'spot-uv': 'SpotUV',
  'gold-foil': 'GoldFoil',
  'silver-foil': 'SilverFoil',
  'rose-foil': 'RoseGoldFoil',
  'holo-foil': 'HoloFoil',
}

const GRAIN_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.5'/></svg>`
)}")`

/* ── types + helpers ─────────────────────────────────────────── */

type RGB = [number, number, number]

interface CardItem {
  id: string
  name: string
  quote: string
}

function toRGB(c: string): RGB {
  let h = c.trim()
  if (h.startsWith('#')) h = h.slice(1)
  if (h.length === 3) h = h.split('').map((x) => x + x).join('')
  const n = parseInt(h.slice(0, 6), 16)
  if (h.length < 6 || Number.isNaN(n)) return [128, 128, 128]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbStr([r, g, b]: RGB): string {
  return `rgb(${r}, ${g}, ${b})`
}

function mix(a: RGB, b: RGB, t: number): string {
  const k = Math.min(1, Math.max(0, t))
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(
    a[2] + (b[2] - a[2]) * k
  )})`
}

function simulateCmyk([r, g, b]: RGB): RGB {
  const rr = r / 255, gg = g / 255, bb = b / 255
  const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb
  const sf = 0.85
  const to255 = (c: number) => Math.round(Math.min(1, Math.max(0, c)) * 255)
  return [to255(lum + (rr - lum) * sf), to255(lum + (gg - lum) * sf), to255(lum + (bb - lum) * sf)]
}

function rgbToCmyk(r: number, g: number, b: number, rb: [number, number, number]): [number, number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255
  let C = 1 - rn
  let M = 1 - gn
  let Y = 1 - bn
  let K = Math.min(C, M, Y)
  if (K < 1) {
    C = (C - K) / (1 - K)
    M = (M - K) / (1 - K)
    Y = (Y - K) / (1 - K)
  }
  const lum = 0.299 * rn + 0.587 * gn + 0.114 * bn
  const saturation = Math.max(C, M, Y) - Math.min(C, M, Y)
  const darkFactor = clamp01((0.85 - lum) / 0.6)
  const neutralFactor = clamp01(1 - saturation / 0.5)
  const t = darkFactor * neutralFactor
  if (t > 0.001) {
    C = C * (1 - t) + rb[0] * t
    M = M * (1 - t) + rb[1] * t
    Y = Y * (1 - t) + rb[2] * t
    K = K + (1 - K) * t
  }
  return [
    Math.round(clamp01(C) * 255),
    Math.round(clamp01(M) * 255),
    Math.round(clamp01(Y) * 255),
    Math.round(clamp01(K) * 255),
  ]
}

function maskTo1Bit(gray: Uint8Array, w: number, h: number): Uint8Array {
  const rowBytes = Math.ceil(w / 8)
  const out = new Uint8Array(rowBytes * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (gray[y * w + x] < 128) {
        out[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
  }
  return out
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const round1 = (x: number) => Math.round(x * 10) / 10
const smooth = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

function hash(x: number, y: number, seed: number, k: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed * 131 + k, 2147483647)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  n ^= n >>> 16
  return (n >>> 0) / 4294967296
}

function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = smooth(x - xi)
  const fy = smooth(y - yi)
  const a = hash(xi, yi, seed, 9)
  const b = hash(xi + 1, yi, seed, 9)
  const c = hash(xi, yi + 1, seed, 9)
  const d = hash(xi + 1, yi + 1, seed, 9)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`
}

function roundedPath(ctx: CanvasRenderingContext2D, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(k, 0)
  ctx.arcTo(w, 0, w, h, k)
  ctx.arcTo(w, h, 0, h, k)
  ctx.arcTo(0, h, 0, 0, k)
  ctx.arcTo(0, 0, w, 0, k)
  ctx.closePath()
}

function graphemes(s: string): string[] {
  const I = Intl as unknown as {
    Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> }
  }
  if (I.Segmenter) {
    return Array.from(new I.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment)
  }
  return Array.from(s)
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/* ── CSV parsing ─────────────────────────────────────────────── */

function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let cell = ''
  let i = 0
  let inQuote = false
  while (i < text.length) {
    const c = text[i]
    if (inQuote) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 2; continue }
        inQuote = false; i++; continue
      }
      cell += c; i++; continue
    }
    if (c === '"') { inQuote = true; i++; continue }
    if (c === ',') { row.push(cell); cell = ''; i++; continue }
    if (c === '\r') { i++; continue }
    if (c === '\n') { row.push(cell); out.push(row); row = []; cell = ''; i++; continue }
    cell += c; i++
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); out.push(row) }
  return out.filter((r) => r.some((c) => c.trim() !== ''))
}

function csvToCards(rows: string[][]): CardItem[] {
  if (rows.length === 0) return []
  const header = rows[0].map((s) => s.trim().toLowerCase())
  const hasHeader = header.some((h) => /name|first|last|quote|message|text|student|caption/i.test(h))

  let nameCol = 0
  let quoteCol = 1
  let firstNameCol = -1
  let lastNameCol = -1
  let startRow = 0

  if (hasHeader) {
    startRow = 1
    const find = (re: RegExp) => header.findIndex((h) => re.test(h))
    const nameIdx = find(/^name$/i)
    const firstIdx = find(/^first[\s_-]?name$|^first$|^given$/i)
    const lastIdx = find(/^last[\s_-]?name$|^last$|^surname$|^family$/i)
    const quoteIdx = find(/^quote$|^message$|^text$|^caption$/i)
    if (nameIdx >= 0) nameCol = nameIdx
    else if (firstIdx >= 0 && lastIdx >= 0) { firstNameCol = firstIdx; lastNameCol = lastIdx }
    if (quoteIdx >= 0) quoteCol = quoteIdx
  }

  const cards: CardItem[] = []
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r]
    let name = ''
    if (firstNameCol >= 0 && lastNameCol >= 0) {
      name = `${row[firstNameCol] ?? ''} ${row[lastNameCol] ?? ''}`.trim()
    } else {
      name = (row[nameCol] ?? '').trim()
    }
    const quote = (row[quoteCol] ?? '').trim()
    if (!name && !quote) continue
    cards.push({
      id: `card-${Date.now()}-${r}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      quote,
    })
  }
  return cards
}

/* ── params ──────────────────────────────────────────────────── */

interface ItemP {
  text: string
  x: number
  y: number
  size: number
  width: number
  align: string
  tracking: number
}

interface Params {
  width: number
  height: number
  radius: number
  seed: number
  cardBg: string
  dimA: string
  dimB: string
  bright: string
  textColor: string
  fam: string
  charset: string
  fontSize: number
  tracking: number
  lineHeight: number
  wander: number
  brightness: number
  variation: number
  brightShare: number
  boldness: number
  scatterWeight: string
  density: number
  spread: number
  softness: number
  center: string
  clump: number
  clumpScale: number
  sprinkle: number
  sprinkleRadius: number
  edgeTop: number
  edgeRight: number
  edgeBottom: number
  edgeLeft: number
  edgeFeather: number
  nameP: ItemP & { brackets: boolean }
  quoteP: ItemP & { lineHeight: number; weight: string }
  snap: boolean
  clearPad: number
  blankSpaces: boolean
  decode: boolean
  decodeSeconds: number
  softProof: boolean
}

interface Tilt {
  follow: boolean
  amount: number
  smoothing: number
  restX: number
  restY: number
  floating: number
  glare: number
  shadow: number
}

interface PrintOpts {
  widthMm: number
  dpi: number
  bleedMm: number
  cropMarks: boolean
  safeMm: number
  richBlack: string
}

/* ── grid + text layout ──────────────────────────────────────── */

interface Metrics {
  fs: number
  cw: number
  lh: number
  cols: number
  rows: number
  x0: number
  y0: number
}

function gridMetrics(ctx: CanvasRenderingContext2D, p: Params): Metrics {
  const fs = p.fontSize
  ctx.font = `${p.scatterWeight} ${fs}px ${p.fam}`
  setSpacing(ctx, 0)
  const cw = Math.max(2, ctx.measureText('0').width + p.tracking)
  const lh = fs * p.lineHeight
  const cols = Math.max(1, Math.floor(p.width / cw))
  const rows = Math.max(1, Math.floor(p.height / lh))
  return { fs, cw, lh, cols, rows, x0: (p.width - cols * cw) / 2, y0: (p.height - rows * lh) / 2 }
}

interface Glyph {
  ch: string
  cx: number
  y: number
  size: number
  kind: 'name' | 'quote'
  w: number
  thr: number
}

interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

interface Layout {
  glyphs: Glyph[]
  boxes: { name: Box | null; quote: Box | null }
  union: Box | null
  blank: Set<number>
}

function wrapGrid(text: string, maxCols: number): string[][] {
  const out: string[][] = []
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean)
    let line: string[] = []
    for (const w of words) {
      let g = graphemes(w)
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

interface Gl {
  ch: string
  adv: number
  step: number
}

function wrapPx(ctx: CanvasRenderingContext2D, text: string, maxW: number, tr: number): Gl[][] {
  const mk = (ch: string): Gl => {
    const adv = ctx.measureText(ch).width
    return { ch, adv, step: adv + tr }
  }
  const sp = mk(' ')
  const out: Gl[][] = []
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean)
    let line: Gl[] = []
    let lw = 0
    for (const w of words) {
      const gl = graphemes(w).map(mk)
      const ww = gl.reduce((a, g) => a + g.step, 0)
      if (line.length && lw + sp.step + ww > maxW) { out.push(line); line = []; lw = 0 }
      if (line.length) { line.push(sp); lw += sp.step }
      if (ww > maxW) {
        for (const g of gl) {
          if (line.length && lw + g.step > maxW) { out.push(line); line = []; lw = 0 }
          line.push(g); lw += g.step
        }
      } else { line.push(...gl); lw += ww }
    }
    if (line.length) out.push(line)
  }
  return out
}

function computeLayout(ctx: CanvasRenderingContext2D, p: Params, m: Metrics): Layout {
  const glyphs: Glyph[] = []
  const boxes: { name: Box | null; quote: Box | null } = { name: null, quote: null }
  const blank = new Set<number>()

  const nm = p.nameP.text.trim()
  const list: { kind: 'name' | 'quote'; it: ItemP; text: string; lineHeight: number; weight: string }[] = []
  if (nm) {
    list.push({ kind: 'name', it: p.nameP, text: p.nameP.brackets ? `[ ${nm} ]` : nm, lineHeight: 1.3, weight: '700' })
  }
  if (p.quoteP.text.trim()) {
    list.push({ kind: 'quote', it: p.quoteP, text: p.quoteP.text, lineHeight: p.quoteP.lineHeight, weight: p.quoteP.weight })
  }

  for (const { kind, it, text, lineHeight, weight } of list) {
    const size = p.snap ? m.fs : it.size
    const tr = p.snap ? 0 : it.tracking
    ctx.font = `${weight} ${size}px ${p.fam}`
    setSpacing(ctx, 0)
    const start = glyphs.length

    if (p.snap) {
      const maxCols = Math.max(4, Math.min(m.cols, Math.round((m.cols * it.width) / 100)))
      const lines = wrapGrid(text, maxCols)
      const n = lines.length
      const top = clamp(Math.round((it.y / 100) * m.rows - n / 2), 0, Math.max(0, m.rows - n))
      const aCol = (it.x / 100) * m.cols
      lines.forEach((ln, i) => {
        const len = ln.length
        const raw = it.align === 'left' ? aCol : it.align === 'right' ? aCol - len : aCol - len / 2
        const c0 = clamp(Math.round(raw), 0, Math.max(0, m.cols - len))
        const r = top + i
        ln.forEach((ch, j) => {
          const c = c0 + j
          glyphs.push({
            ch, cx: m.x0 + (c + 0.5) * m.cw, y: m.y0 + (r + 0.5) * m.lh + m.fs * 0.33,
            size: m.fs, kind, w: ctx.measureText(ch).width, thr: 0,
          })
          if (ch !== ' ' || p.blankSpaces) blank.add(r * m.cols + c)
        })
      })
    } else {
      const maxW = Math.max(20, (p.width * it.width) / 100)
      const lines = wrapPx(ctx, text, maxW, tr)
      const lineH = size * lineHeight
      const blockH = lines.length * lineH
      const tx = (p.width * it.x) / 100
      const ty = (p.height * it.y) / 100
      lines.forEach((ln, i) => {
        const lw = ln.reduce((a, g) => a + g.step, 0) - tr
        let x = it.align === 'left' ? tx : it.align === 'right' ? tx - lw : tx - lw / 2
        const base = ty - blockH / 2 + i * lineH + lineH / 2 + size * 0.33
        for (const g of ln) {
          glyphs.push({ ch: g.ch, cx: x + g.adv / 2, y: base, size, kind, w: g.adv, thr: 0 })
          x += g.step
        }
      })
    }

    let b: Box | null = null
    for (let i = start; i < glyphs.length; i++) {
      const g = glyphs[i]
      const gb = { x0: g.cx - g.w / 2, x1: g.cx + g.w / 2, y0: g.y - g.size * 0.85, y1: g.y + g.size * 0.3 }
      b = b
        ? { x0: Math.min(b.x0, gb.x0), x1: Math.max(b.x1, gb.x1), y0: Math.min(b.y0, gb.y0), y1: Math.max(b.y1, gb.y1) }
        : gb
      if (p.snap) continue
      if (g.ch === ' ' && !p.blankSpaces) continue
      const pad = p.clearPad
      const gx0 = g.cx - g.w / 2 - pad
      const gx1 = g.cx + g.w / 2 + pad
      const gy0 = g.y - g.size * 0.8 - pad
      const gy1 = g.y + g.size * 0.25 + pad
      const c0 = clamp(Math.floor((gx0 - m.x0) / m.cw) - 1, 0, m.cols - 1)
      const c1 = clamp(Math.ceil((gx1 - m.x0) / m.cw) + 1, 0, m.cols - 1)
      const r0 = clamp(Math.floor((gy0 - m.y0) / m.lh) - 1, 0, m.rows - 1)
      const r1 = clamp(Math.ceil((gy1 - m.y0) / m.lh) + 1, 0, m.rows - 1)
      const hw = m.cw * 0.45
      const hh = m.fs * 0.5
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const cx = m.x0 + (c + 0.5) * m.cw
          const cy = m.y0 + (r + 0.5) * m.lh
          if (cx + hw > gx0 && cx - hw < gx1 && cy + hh > gy0 && cy - hh < gy1) blank.add(r * m.cols + c)
        }
      }
    }
    boxes[kind] = b
  }

  const total = glyphs.length || 1
  glyphs.forEach((g, i) => {
    g.thr = clamp01((i / total) * 0.5 + hash(Math.round(g.cx), Math.round(g.y), p.seed, 11) * 0.5) * 0.9
  })

  const bs = [boxes.name, boxes.quote].filter((x): x is Box => !!x)
  const union = bs.length
    ? {
        x0: Math.min(...bs.map((x) => x.x0)),
        y0: Math.min(...bs.map((x) => x.y0)),
        x1: Math.max(...bs.map((x) => x.x1)),
        y1: Math.max(...bs.map((x) => x.y1)),
      }
    : null

  return { glyphs, boxes, union, blank }
}

let measureCtx: CanvasRenderingContext2D | null = null
function measureLayout(p: Params): Layout | null {
  if (typeof document === 'undefined') return null
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return null
  return computeLayout(measureCtx, p, gridMetrics(measureCtx, p))
}

/* ── the main draw ───────────────────────────────────────────── */

function draw(canvas: HTMLCanvasElement, p: Params, ratio: number, progress: number, now: number, bleed = 0) {
  const W = p.width
  const H = p.height
  canvas.width = Math.round((W + bleed * 2) * ratio)
  canvas.height = Math.round((H + bleed * 2) * ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(ratio, 0, 0, ratio, bleed * ratio, bleed * ratio)

  const proof = (c: RGB): RGB => (p.softProof ? simulateCmyk(c) : c)
  const bgRGB = proof(toRGB(p.cardBg))
  const tiers: RGB[] = [proof(toRGB(p.dimA)), proof(toRGB(p.dimB)), proof(toRGB(p.bright))]
  const txtRGB = proof(toRGB(p.textColor))

  ctx.fillStyle = rgbStr(bgRGB)
  ctx.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2)

  const diag = Math.hypot(W, H)
  const chars = Array.from(CHARSETS[p.charset] ?? CHARSETS.reference)
  const m = gridMetrics(ctx, p)
  const layout = computeLayout(ctx, p, m)
  const { fs, cw, lh, cols, rows, x0, y0 } = m

  const fontLight = `${p.scatterWeight} ${fs}px ${p.fam}`
  const fontBold = `700 ${fs}px ${p.fam}`
  let curFont = ''
  const use = (f: string) => {
    if (f !== curFont) { ctx.font = f; curFont = f }
  }
  setSpacing(ctx, 0)

  const snapX = (v: number) => Math.round(v * ratio) / ratio
  const snapY = (v: number) => Math.round(v * ratio) / ratio

  let sx = W / 2
  let sy = H / 2
  if (p.center === 'text') {
    sx = (W * p.quoteP.x) / 100
    sy = (H * p.quoteP.y) / 100
  }
  const R = Math.max(1, ((p.spread / 100) * diag) / 2)
  const soft = clamp01(p.softness)
  const ramp = (d: number, mm: number, f: number) => (d <= mm ? 0 : f <= 0 ? 1 : smooth((d - mm) / f))
  const frame = Math.floor(now / Math.max(50, fs * 6))
  const HU = 3

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (layout.blank.has(r * cols + c)) continue
      const cx = x0 + (c + 0.5) * cw
      const cy = y0 + (r + 0.5) * lh
      const wx = Math.floor(cx / HU)
      const wy = Math.floor(cy / HU)
      const hk = (k: number) => hash(wx, wy, p.seed, k)

      const edge =
        ramp(cx, p.edgeLeft, p.edgeFeather) *
        ramp(W - cx, p.edgeRight, p.edgeFeather) *
        ramp(cy, p.edgeTop, p.edgeFeather) *
        ramp(H - cy, p.edgeBottom, p.edgeFeather)
      if (edge <= 0.001) continue

      const d = Math.hypot(cx - sx, cy - sy)
      const inner = R * (1 - soft)
      const fall = d <= inner ? 1 : d >= R ? 0 : 1 - smooth((d - inner) / Math.max(1, R - inner))

      let dens = p.density * fall
      if (p.clump > 0) {
        const nv = vnoise(cx / p.clumpScale, cy / p.clumpScale, p.seed)
        dens *= 1 - p.clump + p.clump * smooth(nv * 1.5 - 0.25)
      }
      if (hk(0) > dens * edge) continue

      const ch = chars[Math.floor(hk(1) * chars.length)] ?? '.'
      const jx = (hk(2) - 0.5) * p.wander
      const jy = (hk(3) - 0.5) * p.wander

      const roll = hk(4)
      const tier = roll < p.brightShare ? 2 : hk(8) < 0.6 ? 0 : 1
      const v5 = hk(5)
      let strength = p.brightness * (1 - p.variation * (1 - v5)) * Math.max(0.35, edge)
      const bold = hk(6) < p.boldness
      let rgb = tiers[tier]

      if (p.sprinkle > 0 && layout.union) {
        const u = layout.union
        const dd = Math.max(u.x0 - cx, cx - u.x1, u.y0 - cy, cy - u.y1, 0) / cw
        const prob = p.sprinkle * (1 - smooth(dd / Math.max(1, p.sprinkleRadius)))
        if (hk(7) < prob) { rgb = txtRGB; strength = Math.max(strength, 0.9) }
      }

      use(bold ? fontBold : fontLight)
      ctx.fillStyle = mix(bgRGB, rgb, clamp01(strength))
      ctx.fillText(ch, snapX(cx + jx), snapY(cy + fs * 0.33 + jy))
    }
  }

  for (const g of layout.glyphs) {
    if (progress >= g.thr) {
      if (g.ch === ' ') continue
      use(g.kind === 'name' ? `700 ${g.size}px ${p.fam}` : `${p.quoteP.weight} ${g.size}px ${p.fam}`)
      ctx.fillStyle = rgbStr(txtRGB)
      ctx.fillText(g.ch, snapX(g.cx), snapY(g.y))
    } else {
      const ch = chars[Math.floor(hash(Math.round(g.cx), Math.round(g.y), p.seed, 20 + frame) * chars.length)] ?? '.'
      use(`${p.scatterWeight} ${g.size}px ${p.fam}`)
      ctx.fillStyle = mix(bgRGB, tiers[1], 1)
      ctx.fillText(ch, snapX(g.cx), snapY(g.y))
    }
  }
  setSpacing(ctx, 0)
}

function drawSpotMask(p: Params, onName: boolean, onQuote: boolean): string {
  const W = p.width, H = p.height
  const off = document.createElement('canvas')
  const ratio = 2
  off.width = W * ratio
  off.height = H * ratio
  const ctx = off.getContext('2d')
  if (!ctx) return ''
  ctx.scale(ratio, ratio)
  const m = gridMetrics(ctx, p)
  const layout = computeLayout(ctx, p, m)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  setSpacing(ctx, 0)
  for (const g of layout.glyphs) {
    if (g.ch === ' ') continue
    if (g.kind === 'name' && !onName) continue
    if (g.kind === 'quote' && !onQuote) continue
    ctx.font = g.kind === 'name' ? `700 ${g.size}px ${p.fam}` : `${p.quoteP.weight} ${g.size}px ${p.fam}`
    ctx.fillText(g.ch, g.cx, g.y)
  }
  return off.toDataURL('image/png')
}

function drawPrintMask(p: Params, onName: boolean, onQuote: boolean, ratio: number, bleed: number) {
  const W = p.width, H = p.height
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((W + bleed * 2) * ratio)
  canvas.height = Math.round((H + bleed * 2) * ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.setTransform(ratio, 0, 0, ratio, bleed * ratio, bleed * ratio)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2)

  const m = gridMetrics(ctx, p)
  const layout = computeLayout(ctx, p, m)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#000000'
  setSpacing(ctx, 0)
  for (const g of layout.glyphs) {
    if (g.ch === ' ') continue
    if (g.kind === 'name' && !onName) continue
    if (g.kind === 'quote' && !onQuote) continue
    ctx.font = g.kind === 'name' ? `700 ${g.size}px ${p.fam}` : `${p.quoteP.weight} ${g.size}px ${p.fam}`
    ctx.fillText(g.ch, g.cx, g.y)
  }

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] < 128 ? 0 : 255
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/* ── PDF builders ────────────────────────────────────────────── */

interface PdfImage {
  data: Uint8Array
  filter: 'FlateDecode' | 'DCTDecode' | null
  w: number
  h: number
  colorSpace?: 'DeviceRGB' | 'DeviceGray' | 'DeviceCMYK'
}

function buildPdf(
  img: PdfImage, pageW: number, pageH: number,
  bleedBox: number[], trimBox: number[], title: string
): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let len = 0
  const push = (u: Uint8Array) => { chunks.push(u); len += u.length }
  const str = (s: string) => push(enc.encode(s))
  const f = (n: number) => n.toFixed(3)
  const box = (b: number[]) => b.map(f).join(' ')
  const cs = img.colorSpace ?? 'DeviceRGB'
  const filterClause = img.filter ? `/Filter /${img.filter} ` : ''
  const safeTitle = title.replace(/[\\()]/g, (m) => '\\' + m).replace(/[^\x20-\x7e]/g, '?')

  str('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  offsets[1] = len
  str('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  offsets[2] = len
  str('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  offsets[3] = len
  str(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pageW)} ${f(pageH)}] /BleedBox [${box(bleedBox)}] /TrimBox [${box(trimBox)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n`
  )
  const content = `q ${f(pageW)} 0 0 ${f(pageH)} 0 0 cm /Im0 Do Q`
  offsets[4] = len
  str(`4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)
  offsets[5] = len
  str(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /${cs} /BitsPerComponent 8 ${filterClause}/Length ${img.data.length} >>\nstream\n`
  )
  push(img.data)
  str('\nendstream\nendobj\n')
  const infoOff = len
  str(`6 0 obj\n<< /Title (${safeTitle}) /Producer (Scatter Bookmark Playground) >>\nendobj\n`)
  const xref = len
  let x = 'xref\n0 7\n0000000000 65535 f \n'
  for (let i = 1; i <= 5; i++) x += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  x += `${String(infoOff).padStart(10, '0')} 00000 n \n`
  x += `trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF`
  str(x)
  return new Blob(chunks as unknown as BlobPart[], { type: 'application/pdf' })
}

interface BatchPage {
  img: PdfImage
  pageW: number
  pageH: number
  bleedBox: number[]
  trimBox: number[]
}

function buildMultiPagePdf(pages: BatchPage[], title: string): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = [0]
  let len = 0
  const push = (u: Uint8Array) => { chunks.push(u); len += u.length }
  const str = (s: string) => push(enc.encode(s))
  const f = (n: number) => n.toFixed(3)
  const box = (b: number[]) => b.map(f).join(' ')
  const safeTitle = title.replace(/[\\()]/g, (m) => '\\' + m).replace(/[^\x20-\x7e]/g, '?')
  const N = pages.length
  const infoObj = 3 + N * 3

  str('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')

  offsets[1] = len
  str('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  offsets[2] = len
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  str(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${N} >>\nendobj\n`)

  for (let i = 0; i < N; i++) {
    const p = pages[i]
    const pageNum = 3 + i * 3
    const contentNum = pageNum + 1
    const imgNum = pageNum + 2
    const cs = p.img.colorSpace ?? 'DeviceRGB'
    const filterClause = p.img.filter ? `/Filter /${p.img.filter} ` : ''

    offsets[pageNum] = len
    str(
      `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.pageW)} ${f(p.pageH)}] ` +
      `/BleedBox [${box(p.bleedBox)}] /TrimBox [${box(p.trimBox)}] ` +
      `/Resources << /XObject << /Im0 ${imgNum} 0 R >> >> /Contents ${contentNum} 0 R >>\nendobj\n`
    )

    const content = `q ${f(p.pageW)} 0 0 ${f(p.pageH)} 0 0 cm /Im0 Do Q`
    offsets[contentNum] = len
    str(`${contentNum} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)

    offsets[imgNum] = len
    str(
      `${imgNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.img.w} /Height ${p.img.h} ` +
      `/ColorSpace /${cs} /BitsPerComponent 8 ${filterClause}/Length ${p.img.data.length} >>\nstream\n`
    )
    push(p.img.data)
    str('\nendstream\nendobj\n')
  }

  offsets[infoObj] = len
  str(`${infoObj} 0 obj\n<< /Title (${safeTitle}) /Producer (Scatter Bookmark Playground) >>\nendobj\n`)

  const xref = len
  const total = infoObj + 1
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`
  for (let i = 1; i < total; i++) x += `${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`
  x += `trailer\n<< /Size ${total} /Root 1 0 R /Info ${infoObj} 0 R >>\nstartxref\n${xref}\n%%EOF`
  str(x)

  return new Blob(chunks as unknown as BlobPart[], { type: 'application/pdf' })
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

interface Dims {
  heightMm: number
  markMm: number
  dpi: number
  ppm: number
  ratio: number
  bleedL: number
}

function computeDims(p: Params, pr: PrintOpts): Dims {
  const heightMm = (pr.widthMm * p.height) / p.width
  const markMm = pr.cropMarks ? 5 : 0
  const maxSideMm = Math.max(pr.widthMm, heightMm) + 2 * (pr.bleedMm + markMm)
  const dpi = Math.min(pr.dpi, 14000 / (maxSideMm / 25.4))
  const ppm = dpi / 25.4
  const ratio = (ppm * pr.widthMm) / p.width
  const bleedL = (pr.bleedMm * p.width) / pr.widthMm
  return { heightMm, markMm, dpi, ppm, ratio, bleedL }
}

function drawCropMarks(
  ctx: CanvasRenderingContext2D, slug: number, ppm: number, pr: PrintOpts,
  widthMm: number, heightMm: number, markMm: number, ink: string
) {
  const tx0 = slug + pr.bleedMm * ppm
  const ty0 = tx0
  const tx1 = tx0 + widthMm * ppm
  const ty1 = ty0 + heightMm * ppm
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, 0.1 * ppm)
  const near = (pr.bleedMm + 1) * ppm
  const far = (pr.bleedMm + markMm) * ppm
  for (const [cx, sxn] of [[tx0, -1], [tx1, 1]] as [number, number][]) {
    for (const [cy, syn] of [[ty0, -1], [ty1, 1]] as [number, number][]) {
      ctx.beginPath()
      ctx.moveTo(cx + sxn * near, cy)
      ctx.lineTo(cx + sxn * far, cy)
      ctx.moveTo(cx, cy + syn * near)
      ctx.lineTo(cx, cy + syn * far)
      ctx.stroke()
    }
  }
}

function baseName(p: Params, pr: PrintOpts, dims: Dims): string {
  const slug = p.nameP.text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'card'
  return `bookmark-${slug}-${pr.widthMm}x${round1(dims.heightMm)}mm-${Math.round(dims.dpi)}dpi`
}

function renderArtworkCanvas(p: Params, pr: PrintOpts, dims: Dims) {
  const { markMm, ppm, ratio, bleedL, heightMm } = dims
  const off = document.createElement('canvas')
  draw(off, { ...p, softProof: false }, ratio, 1, 0, bleedL)

  const slug = Math.round(markMm * ppm)
  const out = document.createElement('canvas')
  out.width = off.width + slug * 2
  out.height = off.height + slug * 2
  const ctx = out.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = pr.cropMarks ? '#ffffff' : p.cardBg
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(off, slug, slug)
  if (pr.cropMarks) drawCropMarks(ctx, slug, ppm, pr, pr.widthMm, heightMm, markMm, '#000')
  return { canvas: out, ctx, slug }
}

function renderMaskCanvas(p: Params, pr: PrintOpts, dims: Dims, onName: boolean, onQuote: boolean) {
  const { markMm, ppm, ratio, bleedL, heightMm } = dims
  const maskCanvas = drawPrintMask(p, onName, onQuote, ratio, bleedL)
  const slug = Math.round(markMm * ppm)
  const out = document.createElement('canvas')
  out.width = maskCanvas.width + slug * 2
  out.height = maskCanvas.height + slug * 2
  const ctx = out.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(maskCanvas, slug, slug)
  if (pr.cropMarks) drawCropMarks(ctx, slug, ppm, pr, pr.widthMm, heightMm, markMm, '#000')
  return { canvas: out, ctx, slug }
}

function artworkImageFromCanvas(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  useCmyk: boolean, rb: [number, number, number]
): Promise<PdfImage> {
  const rgba = ctx.getImageData(0, 0, w, h).data
  if (useCmyk) {
    const cmyk = new Uint8Array((rgba.length / 4) * 4)
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 4) {
      const [C, M, Y, K] = rgbToCmyk(rgba[i], rgba[i + 1], rgba[i + 2], rb)
      cmyk[j] = C; cmyk[j + 1] = M; cmyk[j + 2] = Y; cmyk[j + 3] = K
    }
    return deflate(cmyk).then((data) => ({
      data, filter: 'FlateDecode' as const, w, h, colorSpace: 'DeviceCMYK' as const,
    }))
  }
  const rgb = new Uint8Array((rgba.length / 4) * 3)
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]
  }
  return deflate(rgb).then((data) => ({
    data, filter: 'FlateDecode' as const, w, h, colorSpace: 'DeviceRGB' as const,
  }))
}

async function exportArtwork(p: Params, pr: PrintOpts, kind: 'pdf' | 'png') {
  const dims = computeDims(p, pr)
  const rendered = renderArtworkCanvas(p, pr, dims)
  if (!rendered) return
  const { canvas: out, ctx } = rendered
  const base = baseName(p, pr, dims)

  if (kind === 'png') {
    out.toBlob((b) => b && saveBlob(b, `${base}.png`), 'image/png')
    return
  }

  const pt = 72 / 25.4 / dims.ppm
  const pageW = out.width * pt
  const pageH = out.height * pt
  const m = dims.markMm * (72 / 25.4)
  const b = (dims.markMm + pr.bleedMm) * (72 / 25.4)
  const bleedBox = [m, m, pageW - m, pageH - m]
  const trimBox = [b, b, pageW - b, pageH - b]

  const canCmyk = pr.richBlack !== 'off' && typeof CompressionStream !== 'undefined'
  const rb = RICH_BLACK_PRESETS[pr.richBlack] ?? RICH_BLACK_PRESETS.balanced
  let img: PdfImage
  if (typeof CompressionStream !== 'undefined') {
    img = await artworkImageFromCanvas(ctx, out.width, out.height, canCmyk, rb)
  } else {
    const url = out.toDataURL('image/jpeg', 0.98)
    const bin = atob(url.split(',')[1])
    const arr = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
    img = { data: arr, filter: 'DCTDecode', w: out.width, h: out.height }
  }
  const tag = canCmyk ? `CMYK ${pr.richBlack}` : 'RGB'
  saveBlob(buildPdf(img, pageW, pageH, bleedBox, trimBox, `Artwork (${tag}) — ${base}`), `${base}.pdf`)
}

async function exportMask(p: Params, pr: PrintOpts, onName: boolean, onQuote: boolean, finish: string) {
  const dims = computeDims(p, pr)
  const rendered = renderMaskCanvas(p, pr, dims, onName, onQuote)
  if (!rendered) return
  const { canvas: out, ctx } = rendered

  const rgba = ctx.getImageData(0, 0, out.width, out.height).data
  const gray = new Uint8Array(rgba.length / 4)
  for (let i = 0, j = 0; i < rgba.length; i += 4, j++) gray[j] = rgba[i]

  const pt = 72 / 25.4 / dims.ppm
  const pageW = out.width * pt
  const pageH = out.height * pt
  const m = dims.markMm * (72 / 25.4)
  const b = (dims.markMm + pr.bleedMm) * (72 / 25.4)
  const bleedBox = [m, m, pageW - m, pageH - m]
  const trimBox = [b, b, pageW - b, pageH - b]

  let img: PdfImage
  if (typeof CompressionStream !== 'undefined') {
    img = { data: await deflate(gray), filter: 'FlateDecode', w: out.width, h: out.height, colorSpace: 'DeviceGray' }
  } else {
    img = { data: gray, filter: null, w: out.width, h: out.height, colorSpace: 'DeviceGray' }
  }

  const base = baseName(p, pr, dims)
  const tag = finish.toUpperCase()
  saveBlob(buildPdf(img, pageW, pageH, bleedBox, trimBox, `Spot mask (${finish}) — ${base}`), `${base}-${tag}-MASK.pdf`)
}

async function exportBatch(
  p: Params, pr: PrintOpts, cards: CardItem[],
  kind: 'art' | 'mask', spot: { finish: string; onName: boolean; onQuote: boolean }
) {
  const dims = computeDims(p, pr)
  const pt = 72 / 25.4 / dims.ppm
  const canCmyk = pr.richBlack !== 'off' && typeof CompressionStream !== 'undefined'
  const rb = RICH_BLACK_PRESETS[pr.richBlack] ?? RICH_BLACK_PRESETS.balanced
  const pages: BatchPage[] = []
  const m = dims.markMm * (72 / 25.4)
  const b = (dims.markMm + pr.bleedMm) * (72 / 25.4)

  for (const card of cards) {
    const cardParams: Params = {
      ...p,
      nameP: { ...p.nameP, text: card.name },
      quoteP: { ...p.quoteP, text: card.quote },
      softProof: false,
    }

    if (kind === 'art') {
      const rendered = renderArtworkCanvas(cardParams, pr, dims)
      if (!rendered) continue
      const pageW = rendered.canvas.width * pt
      const pageH = rendered.canvas.height * pt
      const img = await artworkImageFromCanvas(rendered.ctx, rendered.canvas.width, rendered.canvas.height, canCmyk, rb)
      pages.push({ img, pageW, pageH, bleedBox: [m, m, pageW - m, pageH - m], trimBox: [b, b, pageW - b, pageH - b] })
    } else {
      const rendered = renderMaskCanvas(cardParams, pr, dims, spot.onName, spot.onQuote)
      if (!rendered) continue
      const pageW = rendered.canvas.width * pt
      const pageH = rendered.canvas.height * pt
      const rgba = rendered.ctx.getImageData(0, 0, rendered.canvas.width, rendered.canvas.height).data
      const gray = new Uint8Array(rgba.length / 4)
      for (let i = 0, j = 0; i < rgba.length; i += 4, j++) gray[j] = rgba[i]
      let img: PdfImage
      if (typeof CompressionStream !== 'undefined') {
        img = { data: await deflate(gray), filter: 'FlateDecode', w: rendered.canvas.width, h: rendered.canvas.height, colorSpace: 'DeviceGray' }
      } else {
        img = { data: gray, filter: null, w: rendered.canvas.width, h: rendered.canvas.height, colorSpace: 'DeviceGray' }
      }
      pages.push({ img, pageW, pageH, bleedBox: [m, m, pageW - m, pageH - m], trimBox: [b, b, pageW - b, pageH - b] })
    }
  }

  if (pages.length === 0) return
  const base = `bookmark-batch-${cards.length}cards-${pr.widthMm}x${round1(dims.heightMm)}mm-${Math.round(dims.dpi)}dpi`
  const suffix = kind === 'art' ? '' : `-${SPOT_NAMES[spot.finish] || 'SPOT'}-MASK`
  const title = kind === 'art' ? `Artwork batch (${cards.length})` : `Mask batch (${cards.length})`
  saveBlob(buildMultiPagePdf(pages, `${title} — ${base}`), `${base}${suffix}.pdf`)
}

/* ── in-page guide copy ──────────────────────────────────────── */

const GUIDE: { group: string; items: [string, string][] }[] = [
  {
    group: 'Actions',
    items: [
      ['reshuffle', 'New random pattern of letters.'],
      ['replay', 'Plays the decode again.'],
      ['download', 'Saves the card face as a rounded PNG for screens.'],
      ['printPdf', 'Artwork PDF for print. DeviceCMYK with rich black when print.richBlack is on (recommended).'],
      ['printPng', 'Artwork as PNG.'],
      ['printMaskPdf', 'Separate mask PDF: 100% K where foil/UV goes. Same dims/bleed/crop marks.'],
      ['printSpotPdf', 'Single PDF with the spot finish as a real /Separation colour channel.'],
      ['printBundle', 'Artwork PDF + separate mask PDF together. Universally accepted.'],
      ['resetView', 'Zoom back to 100% and re-centre.'],
    ],
  },
  {
    group: 'batch (CSV of cards)',
    items: [
      ['batchMode', 'Turns on batch editing. The left panel switches to a card list. The DialKit name/quote controls edit the ACTIVE card.'],
      ['Import CSV', 'In the batch panel. Expects a name column and a quote/message/text column. Header row is optional. Also handles "first name"+"last name" columns. Commas inside quotes and multi-line quotes work.'],
      ['Active card', 'Click any row to preview it on the canvas. The DialKit name/quote controls will edit this card.'],
      ['Bulk select', 'Tick the checkboxes. Bulk actions appear: delete, set quote, append to name.'],
      ['Export all artwork', 'One multi-page PDF, one page per card, same page size/bleed/crop marks. Print shops prefer this to 24 separate files.'],
      ['Export all masks', 'Matching multi-page mask PDF (only when a spot finish is active).'],
    ],
  },
  {
    group: 'view',
    items: [
      ['zoom', 'Zoom the card. Scroll or pinch. Drag to pan when zoomed. Double-click resets.'],
      ['editText', 'Drag text boxes on the card, or resize / change wrap width.'],
      ['cardOnly', 'Hides everything except the card. Press H to toggle, Esc to leave.'],
      ['background', 'Backdrop behind the card.'],
      ['showGuides', 'Dashed safe-area line on the card (not exported).'],
      ['printPreview', 'Warm paper backdrop, dulled colours (CMYK), ink-spread blur, safe-area guides.'],
    ],
  },
  {
    group: 'canvas (card size)',
    items: [
      ['format', 'Card shape preset.'],
      ['customWidth / customHeight', 'Card size in px when format is "custom".'],
      ['cornerRadius', 'Screen preview corner radius. The printer cuts the corners.'],
      ['exportScale', 'Resolution of the screen PNG.'],
    ],
  },
  {
    group: 'print',
    items: [
      ['widthMm', 'Real width of the printed card. Height follows the card shape.'],
      ['dpi', 'Print resolution. 300 standard, 600 crisper for fine letters.'],
      ['bleedMm', 'Extra background past the cut line. 3 mm typical.'],
      ['cropMarks', 'Trim marks in a white margin. Every export uses the same setting.'],
      ['safeMm', 'Keep important things this far inside the edge.'],
      ['minReadablePt', 'Warning when any letters fall below this.'],
      ['richBlack', 'How dark neutral areas are built. "Off" = RGB. "Safe" 30/30/30/100, "Balanced" 40/30/30/100 (recommended on coated), "Dense" 60/40/40/100 (very deep, coated only). Total ink stays under 240%.'],
    ],
  },
  {
    group: 'finishes (preview only)',
    items: [
      ['cardFinish', 'Matte / gloss / soft-touch / holo. Whole-card preview.'],
      ['spotFinish', 'Spot UV / gold / silver / rose / holo foil. Only the target glyphs glow.'],
      ['onName', 'Spot finish on the name letters.'],
      ['onQuote', 'Spot finish on the quote letters.'],
      ['sheenStrength', 'Strength of the moving metallic highlight.'],
    ],
  },
  {
    group: 'card3d (the 3D feel)',
    items: [
      ['tiltFollowsCursor', 'Card turns toward your mouse.'],
      ['tiltAmount', 'Maximum tilt angle in degrees.'],
      ['smoothness', 'Easing per frame. Low = lazy and floaty.'],
      ['restRotateX / restRotateY', 'Fixed pose when the mouse is away.'],
      ['perspective', 'Camera distance.'],
      ['thickness', 'Card thickness in px.'],
      ['floating', 'Slow idle bobbing.'],
      ['glare', 'Soft sheen that slides as it tilts.'],
      ['shadow / shadowBlur', 'Shadow under the card.'],
    ],
  },
  {
    group: 'name and quote',
    items: [
      ['text', 'In batch mode this edits the ACTIVE card.'],
      ['brackets (name)', 'Wraps the name like [ NAME ].'],
      ['x / y', 'Position in % of the card.'],
      ['size', 'Letter size in px.'],
      ['width', 'How wide the text may run before it wraps.'],
      ['align', 'Left, centre or right.'],
      ['tracking', 'Extra space between letters.'],
      ['lineHeight / weight (quote)', 'Row spacing and boldness.'],
    ],
  },
  {
    group: 'text (shared)',
    items: [
      ['snapToGrid', 'On = text locks to the scatter cells.'],
      ['clearPad', 'Extra empty space around each text letter.'],
      ['blankSpaces', 'On = gaps between words are empty.'],
      ['decode / decodeSeconds', 'Letters flicker and settle on load.'],
    ],
  },
  {
    group: 'scatter (the letters)',
    items: [
      ['charset', 'Character set for the scatter.'],
      ['density', 'How full the grid is.'],
      ['spread', 'How far the scatter reaches from its centre.'],
      ['softness', 'How gradually the scatter thins at the edge.'],
      ['center', 'Card centre or the quote.'],
      ['clump / clumpScale', 'Break the scatter into patches.'],
      ['fontSize / tracking / lineHeight', 'Letter size, spacing, row spacing.'],
      ['wander', 'Random wobble.'],
      ['brightness / variation', 'Brightness and variation.'],
      ['brightShare', 'Share of brighter-tone letters.'],
      ['boldness', 'Share of bold letters.'],
      ['weight', 'Stroke weight of the scatter.'],
      ['blueSprinkle / sprinkleRadius', 'Blue letters near the text.'],
      ['fontName', 'Installed font, e.g. JetBrains Mono.'],
      ['seed', 'Pattern number.'],
    ],
  },
  {
    group: 'edges (blank borders)',
    items: [
      ['top / right / bottom / left', 'Blank strip kept free of scatter.'],
      ['feather', 'How softly the letters fade into those strips.'],
    ],
  },
  {
    group: 'colors',
    items: [
      ['palette', '"custom" uses the pickers below.'],
      ['pageBg / cardBg', 'Page background and card face colour.'],
      ['scatterDark / scatterLight / scatterBright', 'The three scatter tones.'],
      ['text', 'Colour of the name and quote.'],
      ['edge', 'Colour of the card thickness.'],
    ],
  },
  {
    group: 'Printing notes',
    items: [
      ['Rich black', 'Pure K prints as flat dark grey. Turn print.richBlack on (balanced 40/30/30/100) so your dark card looks premium, not muddy.'],
      ['Spot format', 'Two conventions: separate mask PDF (printBundle) or a spot channel inside the artwork (printSpotPdf). If unsure send both and ask.'],
      ['Colour profile', 'The PDF is DeviceCMYK when richBlack is on. Ask for a physical proof — worth every cent on a dark card with foil.'],
      ['Foil on tiny text', 'Reads poorly below ~8 pt.'],
      ['Batch export', 'One multi-page PDF for all cards, one page per row. Send that single file with the mask file. Tell the printer "N pages = N cards".'],
      ['Sample message', '"Two PDFs attached. Artwork = printed card (CMYK rich black). Mask = foil location. N pages each, one per card. Please apply [finish] to the mask, [laminate] the rest, proof before run."'],
    ],
  },
]

/* ── page ────────────────────────────────────────────────────── */

type Kind = 'name' | 'quote'

export default function Page() {
  const mainRef = useRef<HTMLElement>(null)
  const panRef = useRef<HTMLDivElement>(null)
  const faceRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLDivElement>(null)
  const glareRef = useRef<HTMLDivElement>(null)
  const spotSheenRef = useRef<HTMLDivElement>(null)
  const paramsRef = useRef<Params | null>(null)
  const printRef = useRef<PrintOpts | null>(null)
  const tiltRef = useRef<Tilt | null>(null)
  const finishGlareMultRef = useRef(1)
  const actionRef = useRef<(path: string) => void>(() => {})
  const fontFaceRef = useRef<FontFace | null>(null)
  const progressRef = useRef(1)
  const startRef = useRef(0)
  const kickRef = useRef<() => void>(() => {})
  const panPos = useRef({ x: 0, y: 0 })
  const zoomRef = useRef(1)
  const ctrlRef = useRef<{ setValue: (path: string, v: number | string | boolean) => void } | null>(null)
  const cardOnlyRef = useRef(false)
  const spotRef = useRef({ finish: 'none', onName: false, onQuote: false })
  const csvInputRef = useRef<HTMLInputElement>(null)

  // batch state
  const [cards, setCards] = useState<CardItem[]>([])
  const [activeIdx, setActiveIdx] = useState(0)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [batchBusy, setBatchBusy] = useState(false)

  const [bump, setBump] = useState(0)
  const [guideOpen, setGuideOpen] = useState(true)
  const [userFont, setUserFont] = useState<{ name: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [maskUrl, setMaskUrl] = useState('')
  const [leftTab, setLeftTab] = useState<'guide' | 'batch'>('guide')

  const ctrl = useDialKitController(
    'Card',
    {
      reshuffle: { type: 'action' },
      replay: { type: 'action' },
      download: { type: 'action' },
      printPdf: { type: 'action' },
      printPng: { type: 'action' },
      printMaskPdf: { type: 'action' },
      printSpotPdf: { type: 'action' },
      printBundle: { type: 'action' },
      resetView: { type: 'action' },

      view: {
        zoom: [1, 0.3, 5, 0.01],
        editText: false,
        cardOnly: false,
        batchMode: false,
        background: { type: 'select', options: ['color', 'checker', 'white', 'black'] },
        showGuides: false,
        printPreview: false,
      },

      canvas: {
        format: { type: 'select', options: ['bookmark 2:5', 'slim 1:4', 'card 4:3', 'square', 'custom'] },
        customWidth: [300, 120, 900, 1],
        customHeight: [750, 160, 1200, 1],
        cornerRadius: [18, 0, 60, 1],
        exportScale: { type: 'select', options: ['2x', '1x', '3x', '4x'] },
      },

      print: {
        _collapsed: true,
        widthMm: [50, 20, 300, 0.5],
        dpi: { type: 'select', options: ['300', '600', '150'] },
        bleedMm: [3, 0, 10, 0.5],
        cropMarks: false,
        safeMm: [4, 0, 15, 0.5],
        minReadablePt: [5, 3, 8, 0.5],
        richBlack: { type: 'select', options: ['balanced', 'off', 'safe', 'dense'] },
      },

      finishes: {
        _collapsed: true,
        card: { type: 'select', options: ['none', 'matte', 'gloss', 'soft-touch', 'holo'] },
        spot: { type: 'select', options: ['none', 'spot-uv', 'gold-foil', 'silver-foil', 'rose-foil', 'holo-foil'] },
        onName: true,
        onQuote: false,
        sheenStrength: [0.6, 0, 1.5, 0.01],
      },

      card3d: {
        tiltFollowsCursor: true,
        tiltAmount: [14, 0, 40, 0.5],
        smoothness: [0.1, 0.02, 0.4, 0.01],
        restRotateX: [0, -40, 40, 0.5],
        restRotateY: [0, -40, 40, 0.5],
        perspective: [1100, 400, 3000, 10],
        thickness: [10, 0, 40, 1],
        floating: [0.8, 0, 4, 0.1],
        glare: [0.1, 0, 0.6, 0.01],
        shadow: [0.6, 0, 1, 0.01],
        shadowBlur: [34, 0, 100, 1],
      },

      name: {
        text: 'TORCH',
        brackets: true,
        x: [50, 0, 100, 0.1],
        y: [38, 0, 100, 0.1],
        size: [14, 6, 120, 0.1],
        width: [80, 8, 100, 0.5],
        align: { type: 'select', options: ['center', 'left', 'right'] },
        tracking: [3, 0, 20, 0.1],
      },

      quote: {
        text: 'Look closely. Every ordinary thing hides a lit room.',
        x: [50, 0, 100, 0.1],
        y: [47, 0, 100, 0.1],
        size: [16, 6, 120, 0.1],
        width: [72, 8, 100, 0.5],
        align: { type: 'select', options: ['center', 'left', 'right'] },
        lineHeight: [1.45, 0.9, 3, 0.05],
        weight: { type: 'select', options: ['600', '400', '500', '700'] },
        tracking: [0, 0, 20, 0.1],
      },

      text: {
        snapToGrid: false,
        clearPad: [1, 0, 20, 0.5],
        blankSpaces: true,
        decode: true,
        decodeSeconds: [1.6, 0.3, 6, 0.1],
      },

      scatter: {
        charset: { type: 'select', options: ['reference', 'letters', 'code', 'binary', 'kana', 'dots'] },
        density: [0.96, 0, 1, 0.01],
        spread: [125, 10, 200, 1],
        softness: [0.4, 0, 1, 0.01],
        center: { type: 'select', options: ['center', 'text'] },
        clump: [0, 0, 1, 0.01],
        clumpScale: [120, 30, 400, 1],
        fontSize: [12, 6, 28, 1],
        tracking: [0, -2, 12, 0.1],
        lineHeight: [1.45, 1, 3, 0.05],
        wander: [0, 0, 8, 0.1],
        brightness: [1, 0.2, 1.8, 0.01],
        variation: [0.15, 0, 1, 0.01],
        brightShare: [0.06, 0, 0.4, 0.01],
        boldness: [0.04, 0, 1, 0.01],
        weight: { type: 'select', options: ['300', '400', '500'] },
        blueSprinkle: [0, 0, 1, 0.01],
        sprinkleRadius: [6, 1, 20, 1],
        fontName: '',
        seed: [1337, 0, 9999, 1],
      },

      edges: {
        _collapsed: true,
        top: [12, 0, 400, 1],
        right: [12, 0, 400, 1],
        bottom: [12, 0, 400, 1],
        left: [12, 0, 400, 1],
        feather: [20, 0, 240, 1],
      },

      colors: {
        _collapsed: true,
        palette: { type: 'select', options: ['custom', 'amber', 'moss', 'rose', 'violet', 'paper'] },
        pageBg: '#0a0a09',
        cardBg: '#10100e',
        scatterDark: '#2e2e29',
        scatterLight: '#30302c',
        scatterBright: '#5f605a',
        text: BLUE,
        edge: '#1a1a17',
      },
    },
    {
      id: 'scatter-card-v4',
      persist: true,
      onAction: (path: string) => actionRef.current(path),
    }
  )
  const v = ctrl.values
  ctrlRef.current = ctrl

  const n = (x: unknown) => Number(x)
  const s = (x: unknown) => String(x)
  const b = (x: unknown) => Boolean(x)

  const fmt = FORMATS[s(v.canvas.format)]
  const pal = PALETTES[s(v.colors.palette)]
  const W = fmt ? fmt[0] : n(v.canvas.customWidth)
  const H = fmt ? fmt[1] : n(v.canvas.customHeight)

  const localName = s(v.scatter.fontName).trim()
  const fam = [userFont?.ok ? `"${USER_FONT}"` : '', localName ? `"${localName}"` : '', MONO]
    .filter(Boolean)
    .join(', ')

  const cardBg = pal?.card ?? s(v.colors.cardBg)
  const edgeColor = pal?.edge ?? s(v.colors.edge)
  const pageBg = pal?.page ?? s(v.colors.pageBg)

  const cardOnly = b(v.view.cardOnly)
  const edit = b(v.view.editText) && !cardOnly
  const zoom = n(v.view.zoom)
  zoomRef.current = zoom
  cardOnlyRef.current = cardOnly
  const printPreview = b(v.view.printPreview)
  const batchMode = b(v.view.batchMode)

  const cardFinish = s(v.finishes.card)
  const spotFinish = s(v.finishes.spot)
  const spotOnName = b(v.finishes.onName)
  const spotOnQuote = b(v.finishes.onQuote)
  const sheenStrength = n(v.finishes.sheenStrength)
  const spotActive = spotFinish !== 'none' && (spotOnName || spotOnQuote)
  spotRef.current = { finish: spotFinish, onName: spotOnName, onQuote: spotOnQuote }

  // active card for batch mode
  const safeActiveIdx = cards.length > 0 ? Math.min(activeIdx, cards.length - 1) : 0
  const activeCard = batchMode && cards.length > 0 ? cards[safeActiveIdx] : null
  const activeCardRef = useRef<CardItem | null>(null)
  const safeActiveIdxRef = useRef(0)
  activeCardRef.current = activeCard
  safeActiveIdxRef.current = safeActiveIdx

  const updateCard = (idx: number, patch: Partial<CardItem>) => {
    setCards((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)))
  }

  // sync panel → active card (only after user changes panel values)
  const lastPanelRef = useRef({ name: s(v.name.text), quote: s(v.quote.text) })
  useEffect(() => {
    const panelName = s(v.name.text)
    const panelQuote = s(v.quote.text)
    const last = lastPanelRef.current
    lastPanelRef.current = { name: panelName, quote: panelQuote }
    if (!batchMode) return
    const card = activeCardRef.current
    if (!card) return
    if (panelName === last.name && panelQuote === last.quote) return
    if (panelName !== card.name) updateCard(safeActiveIdxRef.current, { name: panelName })
    if (panelQuote !== card.quote) updateCard(safeActiveIdxRef.current, { quote: panelQuote })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.name.text, v.quote.text])

  // sync active card → panel (on card switch)
  useEffect(() => {
    if (!batchMode) return
    const card = activeCardRef.current
    if (!card) return
    if (s(v.name.text) !== card.name) ctrlRef.current?.setValue('name.text', card.name)
    if (s(v.quote.text) !== card.quote) ctrlRef.current?.setValue('quote.text', card.quote)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeActiveIdx, batchMode])

  const activeName = activeCard?.name ?? s(v.name.text)
  const activeQuote = activeCard?.quote ?? s(v.quote.text)

  const params: Params = {
    width: W, height: H, radius: n(v.canvas.cornerRadius), seed: n(v.scatter.seed) + bump,
    cardBg,
    dimA: pal?.dimA ?? s(v.colors.scatterDark),
    dimB: pal?.dimB ?? s(v.colors.scatterLight),
    bright: pal?.bright ?? s(v.colors.scatterBright),
    textColor: pal?.text ?? s(v.colors.text),
    fam,
    charset: s(v.scatter.charset),
    fontSize: n(v.scatter.fontSize),
    tracking: n(v.scatter.tracking),
    lineHeight: n(v.scatter.lineHeight),
    wander: n(v.scatter.wander),
    brightness: n(v.scatter.brightness),
    variation: n(v.scatter.variation),
    brightShare: n(v.scatter.brightShare),
    boldness: n(v.scatter.boldness),
    scatterWeight: s(v.scatter.weight),
    density: n(v.scatter.density),
    spread: n(v.scatter.spread),
    softness: n(v.scatter.softness),
    center: s(v.scatter.center),
    clump: n(v.scatter.clump),
    clumpScale: n(v.scatter.clumpScale),
    sprinkle: n(v.scatter.blueSprinkle),
    sprinkleRadius: n(v.scatter.sprinkleRadius),
    edgeTop: n(v.edges.top),
    edgeRight: n(v.edges.right),
    edgeBottom: n(v.edges.bottom),
    edgeLeft: n(v.edges.left),
    edgeFeather: n(v.edges.feather),
    nameP: {
      text: activeName, brackets: b(v.name.brackets),
      x: n(v.name.x), y: n(v.name.y), size: n(v.name.size),
      width: n(v.name.width), align: s(v.name.align), tracking: n(v.name.tracking),
    },
    quoteP: {
      text: activeQuote,
      x: n(v.quote.x), y: n(v.quote.y), size: n(v.quote.size),
      width: n(v.quote.width), align: s(v.quote.align), tracking: n(v.quote.tracking),
      lineHeight: n(v.quote.lineHeight), weight: s(v.quote.weight),
    },
    snap: b(v.text.snapToGrid),
    clearPad: n(v.text.clearPad),
    blankSpaces: b(v.text.blankSpaces),
    decode: b(v.text.decode),
    decodeSeconds: n(v.text.decodeSeconds),
    softProof: printPreview,
  }
  paramsRef.current = params

  const print: PrintOpts = {
    widthMm: n(v.print.widthMm),
    dpi: parseInt(s(v.print.dpi), 10) || 300,
    bleedMm: n(v.print.bleedMm),
    cropMarks: b(v.print.cropMarks),
    safeMm: n(v.print.safeMm),
    richBlack: s(v.print.richBlack),
  }
  printRef.current = print
  const minReadablePt = n(v.print.minReadablePt)

  const perspective = n(v.card3d.perspective)
  const thickness = Math.round(n(v.card3d.thickness))
  tiltRef.current = {
    follow: b(v.card3d.tiltFollowsCursor) && !edit,
    amount: n(v.card3d.tiltAmount),
    smoothing: n(v.card3d.smoothness),
    restX: edit ? 0 : n(v.card3d.restRotateX),
    restY: edit ? 0 : n(v.card3d.restRotateY),
    floating: edit ? 0 : n(v.card3d.floating),
    glare: n(v.card3d.glare),
    shadow: cardOnly ? 0 : n(v.card3d.shadow),
  }
  finishGlareMultRef.current =
    cardFinish === 'matte' ? 0.3 :
    cardFinish === 'gloss' ? 1.6 :
    cardFinish === 'soft-touch' ? 0.5 :
    cardFinish === 'holo' ? 1.3 : 1

  const shadowBlur = n(v.card3d.shadowBlur)
  const exportScale = parseInt(s(v.canvas.exportScale), 10) || 2

  const applyPan = () => {
    const el = panRef.current
    if (el) el.style.transform = `translate(${panPos.current.x}px, ${panPos.current.y}px) scale(${zoomRef.current})`
  }

  const flashStatus = (msg: string) => {
    setStatus(msg)
    window.setTimeout(() => setStatus(''), 4500)
  }

  const openCsvPicker = () => csvInputRef.current?.click()

  const onCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const text = await f.text()
      const rows = parseCsv(text)
      const newCards = csvToCards(rows)
      if (newCards.length === 0) {
        flashStatus('No rows found. Expect columns "name" and "quote".')
        return
      }
      setCards((prev) => [...prev, ...newCards])
      if (!batchMode) ctrlRef.current?.setValue('view.batchMode', true)
      setLeftTab('batch')
      flashStatus(`Imported ${newCards.length} cards.`)
    } catch (err) {
      flashStatus(`CSV import failed: ${String(err).slice(0, 60)}`)
    }
  }

  const addBlankCard = () => {
    const id = `card-${Date.now()}-new`
    setCards((prev) => [...prev, { id, name: 'NEW', quote: 'New quote' }])
    setActiveIdx(cards.length)
  }

  const deleteSelected = () => {
    const next = cards.filter((_, i) => !selected.has(i))
    setCards(next)
    setSelected(new Set())
    if (activeIdx >= next.length) setActiveIdx(Math.max(0, next.length - 1))
  }

  const applyQuoteToSelected = () => {
    const q = window.prompt(`Set quote for ${selected.size} selected card(s):`, '')
    if (q === null) return
    setCards((prev) => prev.map((c, i) => (selected.has(i) ? { ...c, quote: q } : c)))
  }

  const appendToNames = () => {
    const suffix = window.prompt(
      `Append text to the END of ${selected.size} name(s).\n\nExample: " - Class of 2025"`,
      ''
    )
    if (suffix === null) return
    setCards((prev) => prev.map((c, i) => (selected.has(i) ? { ...c, name: c.name + suffix } : c)))
  }

  const exportAllArtwork = async () => {
    const p = paramsRef.current
    const pr = printRef.current
    if (!p || !pr) return
    if (cards.length === 0) { flashStatus('No cards to export.'); return }
    setBatchBusy(true)
    try {
      await exportBatch(p, pr, cards, 'art', spotRef.current)
      flashStatus(`Batch artwork PDF downloaded (${cards.length} pages).`)
    } catch (e) {
      flashStatus(`Batch export failed: ${String(e).slice(0, 80)}`)
    } finally {
      setBatchBusy(false)
    }
  }

  const exportAllMasks = async () => {
    const p = paramsRef.current
    const pr = printRef.current
    const sp = spotRef.current
    if (!p || !pr) return
    if (cards.length === 0) { flashStatus('No cards to export.'); return }
    if (sp.finish === 'none' || (!sp.onName && !sp.onQuote)) {
      flashStatus('Set a spot finish and a target first.'); return
    }
    setBatchBusy(true)
    try {
      await exportBatch(p, pr, cards, 'mask', sp)
      flashStatus(`Batch mask PDF downloaded (${cards.length} pages).`)
    } catch (e) {
      flashStatus(`Batch export failed: ${String(e).slice(0, 80)}`)
    } finally {
      setBatchBusy(false)
    }
  }

  actionRef.current = (path: string) => {
    const p = paramsRef.current
    if (path.endsWith('reshuffle')) {
      setBump((x) => x + 1 + Math.floor(Math.random() * 40))
    } else if (path.endsWith('replay')) {
      startRef.current = performance.now()
      progressRef.current = p?.decode ? 0 : 1
      kickRef.current()
    } else if (path.endsWith('resetView')) {
      panPos.current = { x: 0, y: 0 }
      zoomRef.current = 1
      ctrlRef.current?.setValue('view.zoom', 1)
      applyPan()
    } else if (path.endsWith('printMaskPdf')) {
      const pr = printRef.current
      const sp = spotRef.current
      if (!p || !pr) return
      if (sp.finish === 'none' || (!sp.onName && !sp.onQuote)) {
        flashStatus('Pick a spot finish and at least one target to export a mask.')
        return
      }
      setBusy(true)
      exportMask(p, pr, sp.onName, sp.onQuote, sp.finish)
        .then(() => flashStatus(`Mask PDF downloaded — ${SPOT_NAMES[sp.finish] || 'SPOT'}-MASK.pdf`))
        .catch((e) => flashStatus(`Mask export failed: ${String(e).slice(0, 80)}`))
        .finally(() => setBusy(false))
    } else if (path.endsWith('printSpotPdf')) {
      flashStatus('Spot PDF is available per-card. For batch, use "Export all masks".')
    } else if (path.endsWith('printBundle')) {
      const pr = printRef.current
      const sp = spotRef.current
      if (!p || !pr) return
      setBusy(true)
      ;(async () => {
        try {
          await exportArtwork(p, pr, 'pdf')
          if (sp.finish !== 'none' && (sp.onName || sp.onQuote)) {
            await new Promise((r) => setTimeout(r, 350))
            await exportMask(p, pr, sp.onName, sp.onQuote, sp.finish)
            flashStatus(`Bundle downloaded — artwork + ${SPOT_NAMES[sp.finish]}-MASK.pdf`)
          } else {
            flashStatus('Artwork downloaded. (No spot finish selected.)')
          }
        } catch (e) {
          flashStatus(`Export failed: ${String(e).slice(0, 80)}`)
        } finally {
          setBusy(false)
        }
      })()
    } else if (path.endsWith('printPdf') || path.endsWith('printPng')) {
      const pr = printRef.current
      if (!p || !pr) return
      setBusy(true)
      exportArtwork(p, pr, path.endsWith('printPdf') ? 'pdf' : 'png')
        .then(() =>
          flashStatus(
            path.endsWith('printPdf')
              ? `Artwork PDF downloaded (${pr.richBlack === 'off' ? 'RGB' : `CMYK ${pr.richBlack}`}).`
              : 'Artwork PNG downloaded.'
          )
        )
        .catch((e) => flashStatus(`Export failed: ${String(e).slice(0, 80)}`))
        .finally(() => setBusy(false))
    } else if (path.endsWith('download')) {
      if (!p) return
      const off = document.createElement('canvas')
      draw(off, { ...p, softProof: false }, exportScale, 1, 0)
      const out = document.createElement('canvas')
      out.width = off.width
      out.height = off.height
      const octx = out.getContext('2d')
      if (!octx) return
      roundedPath(octx, out.width, out.height, p.radius * exportScale)
      octx.clip()
      octx.drawImage(off, 0, 0)
      const slug = p.nameP.text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'bookmark'
      out.toBlob((blob) => {
        if (blob) {
          saveBlob(blob, `bookmark-${slug}@${exportScale}x.png`)
          flashStatus('Screen PNG downloaded.')
        }
      }, 'image/png')
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    draw(canvas, params, Math.min(window.devicePixelRatio || 1, 2), progressRef.current, performance.now())
  })

  useEffect(() => {
    let raf = 0
    let running = false
    const step = (now: number) => {
      const p = paramsRef.current
      const canvas = canvasRef.current
      if (!p || !canvas) { running = false; return }
      const prog = clamp01((now - startRef.current) / 1000 / Math.max(0.1, p.decodeSeconds))
      progressRef.current = prog
      draw(canvas, p, Math.min(window.devicePixelRatio || 1, 2), prog, now)
      if (prog < 1) raf = requestAnimationFrame(step)
      else running = false
    }
    kickRef.current = () => {
      if (running) return
      running = true
      raf = requestAnimationFrame(step)
    }
    if (paramsRef.current?.decode) {
      startRef.current = performance.now()
      progressRef.current = 0
      kickRef.current()
    }
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const target = { x: 0, y: 0 }
    const cur = { rx: 0, ry: 0 }
    let raf = 0
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const onMove = (e: PointerEvent) => {
      const card = cardRef.current
      if (!card) return
      const r = card.getBoundingClientRect()
      const px = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)
      const py = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2)
      target.x = clamp(px, -1, 1)
      target.y = clamp(py, -1, 1)
    }
    const onLeave = () => { target.x = 0; target.y = 0 }

    const tick = (t: number) => {
      const tl = tiltRef.current
      const card = cardRef.current
      if (tl && card) {
        const fl = reduce ? 0 : tl.floating
        const fx = Math.sin(t / 1700) * fl
        const fy = Math.cos(t / 2300) * fl * 1.2
        const bob = Math.sin(t / 1500) * fl * 2

        const trx = tl.restX + (tl.follow ? -target.y * tl.amount : 0) + fx
        const try_ = tl.restY + (tl.follow ? target.x * tl.amount : 0) + fy
        cur.rx += (trx - cur.rx) * tl.smoothing
        cur.ry += (try_ - cur.ry) * tl.smoothing

        card.style.transform = `translate3d(0, ${bob}px, 0) rotateX(${cur.rx}deg) rotateY(${cur.ry}deg)`

        const sh = shadowRef.current
        if (sh) {
          sh.style.transform = `translate(${-cur.ry * 1.8}px, ${34 + cur.rx * 1.4 + bob}px) scale(0.93)`
          sh.style.opacity = String(tl.shadow)
        }

        const mm = Math.max(1, tl.amount)
        const gl = glareRef.current
        if (gl) {
          const gx = 50 + (cur.ry / mm) * 45
          const gy = 50 - (cur.rx / mm) * 45
          gl.style.background = `radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,${
            tl.glare * finishGlareMultRef.current
          }) 0%, rgba(255,255,255,0) 58%)`
        }

        const sh2 = spotSheenRef.current
        if (sh2) {
          const sx = 50 + (cur.ry / mm) * 80
          const sy = 50 - (cur.rx / mm) * 80
          sh2.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255,255,255,1) 0%, rgba(255,255,255,0.35) 22%, rgba(255,255,255,0) 55%)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    window.addEventListener('pointermove', onMove)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'h' || e.key === 'H') ctrlRef.current?.setValue('view.cardOnly', !cardOnlyRef.current)
      else if (e.key === 'Escape' && cardOnlyRef.current) ctrlRef.current?.setValue('view.cardOnly', false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const maskKey = JSON.stringify({
    name: activeName,
    quote: activeQuote,
    snap: v.text.snapToGrid,
    sfs: v.scatter.fontSize,
    slh: v.scatter.lineHeight,
    str: v.scatter.tracking,
    sw: v.scatter.weight,
    spot: spotFinish,
    onN: spotOnName,
    onQ: spotOnQuote,
    W, H, fam,
  })

  useEffect(() => {
    if (!spotActive) { setMaskUrl(''); return }
    const p = paramsRef.current
    if (!p) return
    const url = drawSpotMask(p, spotOnName, spotOnQuote)
    setMaskUrl(url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maskKey])

  const onFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const buf = await f.arrayBuffer()
      const face = new FontFace(USER_FONT, buf)
      await face.load()
      if (fontFaceRef.current) document.fonts.delete(fontFaceRef.current)
      document.fonts.add(face)
      fontFaceRef.current = face
      setUserFont({ name: f.name, ok: true })
    } catch {
      setUserFont({ name: f.name, ok: false })
    }
  }

  const onWheel = (e: React.WheelEvent) => {
    if ((e.target as HTMLElement).closest('[data-ui]')) return
    const el = mainRef.current
    if (!el) return
    const z0 = zoomRef.current
    const z1 = clamp(z0 * Math.exp(-e.deltaY * 0.0015), 0.3, 5)
    const r = el.getBoundingClientRect()
    const cx = e.clientX - r.left - r.width / 2
    const cy = e.clientY - r.top - r.height / 2
    panPos.current = {
      x: cx - (cx - panPos.current.x) * (z1 / z0),
      y: cy - (cy - panPos.current.y) * (z1 / z0),
    }
    zoomRef.current = z1
    ctrlRef.current?.setValue('view.zoom', Math.round(z1 * 100) / 100)
    applyPan()
  }

  const onPanDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-ui]')) return
    if (zoomRef.current <= 1.001) return
    const sx = e.clientX
    const sy = e.clientY
    const p0 = { ...panPos.current }
    const move = (ev: PointerEvent) => {
      panPos.current = { x: p0.x + ev.clientX - sx, y: p0.y + ev.clientY - sy }
      applyPan()
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const onDouble = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-ui]')) return
    actionRef.current('resetView')
  }

  const startDrag = (e: React.PointerEvent, kind: Kind, mode: 'move' | 'scale' | 'width', box: Box) => {
    e.stopPropagation()
    e.preventDefault()
    const face = faceRef.current
    const pp = paramsRef.current
    if (!face || !pp) return
    const rect = face.getBoundingClientRect()
    const item = kind === 'name' ? pp.nameP : pp.quoteP
    const start = { x: item.x, y: item.y, size: item.size, width: item.width }
    const boxPx = Math.max(60, ((box.x1 - box.x0) / pp.width) * rect.width)
    const sx = e.clientX
    const sy = e.clientY
    const set = (k: string, val: number) => ctrlRef.current?.setValue(`${kind}.${k}`, round1(val))
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      if (mode === 'move') {
        set('x', clamp(start.x + (dx / rect.width) * 100, 0, 100))
        set('y', clamp(start.y + (dy / rect.height) * 100, 0, 100))
      } else if (mode === 'scale') {
        set('size', clamp(start.size * clamp(1 + dx / boxPx, 0.2, 6), 6, 120))
      } else {
        const k = item.align === 'center' ? 2 : 1
        set('width', clamp(start.width + (k * dx * 100) / rect.width, 8, 100))
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const radiusCss = `${(params.radius / W) * 100}% / ${(params.radius / H) * 100}%`
  const edgeRGB = toRGB(edgeColor)
  const edgeRGBdisp = printPreview ? simulateCmyk(edgeRGB) : edgeRGB
  const layers = Array.from({ length: thickness }, (_, i) => (
    <div
      key={i}
      style={{
        position: 'absolute', inset: 0, borderRadius: radiusCss,
        background: mix(edgeRGBdisp, [0, 0, 0], (i / Math.max(1, thickness)) * 0.5),
        transform: `translateZ(${-(i + 1)}px)`,
      }}
    />
  ))

  const layout = edit ? measureLayout(params) : null

  const bgMode = s(v.view.background)
  const rawBg: React.CSSProperties =
    bgMode === 'checker'
      ? { background: 'repeating-conic-gradient(#2b2b2b 0% 25%, #1d1d1d 0% 50%) 50% / 24px 24px' }
      : { background: bgMode === 'white' ? '#ffffff' : bgMode === 'black' ? '#000000' : pageBg }
  const bgStyle: React.CSSProperties = printPreview
    ? { background: 'radial-gradient(circle at 50% 40%, #f4eee0 0%, #e6dfd0 100%)' }
    : rawBg

  const canvasFilter = useMemo(() => {
    const parts: string[] = []
    if (printPreview) parts.push('saturate(0.9)', 'contrast(0.96)', 'brightness(0.98)', 'blur(0.3px)')
    if (cardFinish === 'matte') parts.push('saturate(0.85)', 'contrast(0.97)', 'brightness(0.95)')
    else if (cardFinish === 'gloss') parts.push('saturate(1.15)', 'contrast(1.03)')
    else if (cardFinish === 'soft-touch') parts.push('saturate(0.9)', 'brightness(0.96)')
    else if (cardFinish === 'holo') parts.push('saturate(1.18)', 'contrast(1.02)')
    return parts.length ? parts.join(' ') : undefined
  }, [printPreview, cardFinish])

  const heightMm = (print.widthMm * H) / W
  const mmPerPx = print.widthMm / W
  const pt = (px: number) => px * mmPerPx * (72 / 25.4)
  const scatterPt = pt(params.fontSize)
  const quotePt = pt(params.snap ? params.fontSize : params.quoteP.size)
  const namePt = pt(params.snap ? params.fontSize : params.nameP.size)

  const warnings: string[] = []
  const smallParts: string[] = []
  if (namePt < minReadablePt) smallParts.push(`name ${namePt.toFixed(1)}`)
  if (quotePt < minReadablePt) smallParts.push(`quote ${quotePt.toFixed(1)}`)
  if (scatterPt < minReadablePt) smallParts.push(`scatter ${scatterPt.toFixed(1)}`)
  if (smallParts.length) warnings.push(`${smallParts.join(', ')} pt — under ${minReadablePt} pt`)
  if (print.dpi < 300) warnings.push(`${print.dpi} dpi (300+ recommended)`)
  const tc = toRGB(params.textColor)
  if (Math.max(...tc) - Math.min(...tc) > 160) warnings.push('text colour is very saturated (CMYK shift)')
  if (params.scatterWeight === '300') warnings.push('scatter weight 300 may break up on paper')
  if (spotActive && (spotOnName ? namePt : 0) + (spotOnQuote ? quotePt : 0) < 8) {
    warnings.push('spot finish on very small letters reads poorly')
  }

  const safeL = (print.safeMm / print.widthMm) * 100
  const safeT = (print.safeMm / heightMm) * 100

  const showTabs = cards.length > 0 || batchMode

  return (
    <main
      ref={mainRef}
      onWheel={onWheel}
      onPointerDown={onPanDown}
      onDoubleClick={onDouble}
      style={{
        position: 'fixed', inset: 0, overflow: 'hidden', touchAction: 'none',
        cursor: zoom > 1.001 ? 'grab' : 'default', ...bgStyle,
      }}
    >
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={onCsvFile}
        style={{ display: 'none' }}
      />

      <div
        ref={panRef}
        style={{
          position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          transformOrigin: '50% 50%',
          transform: `translate(${panPos.current.x}px, ${panPos.current.y}px) scale(${zoom})`,
        }}
      >
        <div style={{ position: 'relative', perspective: `${perspective}px` }}>
          {!cardOnly && (
            <div
              ref={shadowRef}
              style={{
                position: 'absolute', inset: 0, borderRadius: radiusCss, background: '#000',
                filter: `blur(${shadowBlur}px)`, pointerEvents: 'none',
              }}
            />
          )}
          <div
            ref={cardRef}
            style={{
              position: 'relative',
              height: `min(${H}px, calc(100vh - ${cardOnly ? 48 : 150}px))`,
              aspectRatio: `${W} / ${H}`,
              maxWidth: 'calc(100vw - 32px)',
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          >
            {layers}
            <div
              ref={faceRef}
              style={{
                position: 'absolute', inset: 0, borderRadius: radiusCss, overflow: 'hidden',
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
                transform: 'translateZ(0.5px)',
                background: cardBg,
                isolation: 'isolate',
              }}
            >
              <canvas
                ref={canvasRef}
                style={{ width: '100%', height: '100%', display: 'block', filter: canvasFilter }}
              />

              {(cardFinish === 'matte' || cardFinish === 'soft-touch') && (
                <div
                  style={{
                    position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: radiusCss,
                    backgroundImage: GRAIN_SVG,
                    backgroundSize: cardFinish === 'soft-touch' ? '70px 70px' : '110px 110px',
                    opacity: cardFinish === 'soft-touch' ? 0.14 : 0.07,
                    mixBlendMode: 'overlay',
                  }}
                />
              )}

              {cardFinish === 'holo' && (
                <div
                  style={{
                    position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: radiusCss,
                    background: 'conic-gradient(from 45deg at 50% 50%, #ff6b6b, #ffd93d, #6bcb77, #4d96ff, #9d4edd, #ff6b6b)',
                    mixBlendMode: 'color-dodge',
                    opacity: 0.22,
                  }}
                />
              )}

              {spotActive && maskUrl && (
                <div
                  style={{
                    position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: radiusCss,
                    WebkitMaskImage: `url("${maskUrl}")`, maskImage: `url("${maskUrl}")`,
                    WebkitMaskMode: 'alpha', maskMode: 'alpha',
                    WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
                    WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
                    background: FOIL_BG[spotFinish],
                    mixBlendMode: spotFinish === 'spot-uv' ? 'screen' : 'normal',
                    opacity: spotFinish === 'spot-uv' ? 0.55 : 1,
                  }}
                />
              )}

              {spotActive && maskUrl && (
                <div
                  ref={spotSheenRef}
                  style={{
                    position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: radiusCss,
                    WebkitMaskImage: `url("${maskUrl}")`, maskImage: `url("${maskUrl}")`,
                    WebkitMaskMode: 'alpha', maskMode: 'alpha',
                    WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
                    WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
                    mixBlendMode: 'screen',
                    opacity: sheenStrength,
                  }}
                />
              )}

              <div
                ref={glareRef}
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'screen' }}
              />

              {(b(v.view.showGuides) || printPreview) && !cardOnly && (
                <div
                  style={{
                    position: 'absolute', left: `${safeL}%`, right: `${safeL}%`,
                    top: `${safeT}%`, bottom: `${safeT}%`,
                    border: `1px dashed ${printPreview ? 'rgba(180,120,40,0.75)' : 'rgba(47,129,247,0.7)'}`,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {edit && layout &&
                (['name', 'quote'] as const).map((k) => {
                  const bx = layout.boxes[k]
                  if (!bx) return null
                  return (
                    <div
                      key={k}
                      data-ui
                      onPointerDown={(e) => startDrag(e, k, 'move', bx)}
                      style={{
                        position: 'absolute',
                        left: `${(bx.x0 / W) * 100}%`, top: `${(bx.y0 / H) * 100}%`,
                        width: `${((bx.x1 - bx.x0) / W) * 100}%`, height: `${((bx.y1 - bx.y0) / H) * 100}%`,
                        outline: `1px dashed ${BLUE}`, outlineOffset: 4,
                        cursor: 'move', touchAction: 'none',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute', left: -4, top: -22,
                          fontFamily: MONO, fontSize: 10, color: BLUE, pointerEvents: 'none',
                        }}
                      >
                        {k}
                      </span>
                      {!params.snap && (
                        <div
                          data-ui
                          title="Resize text"
                          onPointerDown={(e) => startDrag(e, k, 'scale', bx)}
                          style={{
                            position: 'absolute', right: -12, bottom: -12,
                            width: 10, height: 10, background: BLUE, borderRadius: 2,
                            cursor: 'nwse-resize', touchAction: 'none',
                          }}
                        />
                      )}
                      <div
                        data-ui
                        title="Wrap width"
                        onPointerDown={(e) => startDrag(e, k, 'width', bx)}
                        style={{
                          position: 'absolute', right: -12, top: '50%', marginTop: -5,
                          width: 6, height: 10, background: BLUE, borderRadius: 2,
                          cursor: 'ew-resize', touchAction: 'none',
                        }}
                      />
                    </div>
                  )
                })}
            </div>
          </div>
        </div>
      </div>

      {!cardOnly && (
        <>
          <div
            data-ui
            style={{
              position: 'fixed', left: 16, bottom: 16, display: 'flex', flexWrap: 'wrap',
              gap: 8, alignItems: 'center', fontFamily: MONO, fontSize: 12,
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            <button onClick={() => setGuideOpen((o) => !o)} style={btn}>
              {guideOpen ? 'Hide panel' : 'Show panel'}
            </button>
            <label style={{ ...btn, cursor: 'pointer' }}>
              Load font file
              <input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={onFontFile} style={{ display: 'none' }} />
            </label>
            <button onClick={() => ctrl.setValue('view.cardOnly', true)} style={btn}>
              Card only (H)
            </button>
            <button onClick={() => ctrl.setValue('view.printPreview', !printPreview)} style={btn}>
              {printPreview ? 'Exit print preview' : 'Print preview'}
            </button>
            <button onClick={openCsvPicker} style={{ ...btn, color: BLUE }}>
              {cards.length > 0 ? `Import more (${cards.length})` : 'Import CSV'}
            </button>
            {userFont && (
              <span style={{ color: userFont.ok ? '#8a8a82' : '#e5484d' }}>
                {userFont.ok ? userFont.name : `could not load ${userFont.name}`}
              </span>
            )}
            <span style={{ color: '#7a7a72' }}>
              {busy || batchBusy
                ? 'Preparing print file…'
                : `Print ${print.widthMm}×${round1(heightMm)} mm · ${print.dpi} dpi · ${
                    print.richBlack === 'off' ? 'RGB' : `CMYK rich black (${print.richBlack})`
                  } · bleed ${print.bleedMm} mm · scatter ${scatterPt.toFixed(1)} pt, name ${namePt.toFixed(1)} pt, quote ${quotePt.toFixed(1)} pt`}
            </span>
            {status && (
              <span style={{ flexBasis: '100%', color: '#7bd88f', fontSize: 11 }}>✓ {status}</span>
            )}
            {warnings.length > 0 && (
              <span style={{ flexBasis: '100%', color: '#f0b84a', fontSize: 11 }}>
                ⚠ {warnings.join(' · ')}
              </span>
            )}
          </div>

          {guideOpen && (
            <aside
              data-ui
              onWheel={(e) => e.stopPropagation()}
              style={{
                position: 'fixed', left: 16, top: 16, bottom: 72, width: 340,
                display: 'flex', flexDirection: 'column',
                borderRadius: 12, background: 'rgba(16,16,14,0.94)',
                boxShadow: '0 0 0 1px rgba(255,255,255,0.07)',
                color: '#9a9a92', fontFamily: SANS, fontSize: 12, lineHeight: 1.5,
                overflow: 'hidden',
              }}
            >
              {showTabs && (
                <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
                  <button
                    onClick={() => setLeftTab('guide')}
                    style={{
                      flex: 1, padding: '10px 12px', background: leftTab === 'guide' ? 'rgba(255,255,255,0.04)' : 'transparent',
                      color: leftTab === 'guide' ? '#d6d6d0' : '#7a7a72', border: 'none',
                      fontFamily: SANS, fontSize: 12, cursor: 'pointer',
                      borderBottom: leftTab === 'guide' ? `2px solid ${BLUE}` : '2px solid transparent',
                    }}
                  >
                    Guide
                  </button>
                  <button
                    onClick={() => setLeftTab('batch')}
                    style={{
                      flex: 1, padding: '10px 12px', background: leftTab === 'batch' ? 'rgba(255,255,255,0.04)' : 'transparent',
                      color: leftTab === 'batch' ? '#d6d6d0' : '#7a7a72', border: 'none',
                      fontFamily: SANS, fontSize: 12, cursor: 'pointer',
                      borderBottom: leftTab === 'batch' ? `2px solid ${BLUE}` : '2px solid transparent',
                    }}
                  >
                    Batch {cards.length > 0 ? `(${cards.length})` : ''}
                  </button>
                </div>
              )}

              {leftTab === 'guide' && (
                <div style={{ padding: '14px 16px', overflowY: 'auto', flex: 1, overscrollBehavior: 'contain' }}>
                  <p style={{ margin: '0 0 12px', color: '#d6d6d0', fontSize: 13 }}>
                    What each control does. The panel on the right uses the same names.
                  </p>
                  {GUIDE.map((g) => (
                    <section key={g.group} style={{ marginBottom: 14 }}>
                      <h3 style={{ margin: '0 0 6px', fontSize: 12, color: BLUE, fontWeight: 600 }}>{g.group}</h3>
                      {g.items.map(([k, d]) => (
                        <p key={k} style={{ margin: '0 0 5px' }}>
                          <span style={{ color: '#d6d6d0', fontFamily: MONO }}>{k}</span>{' · '}{d}
                        </p>
                      ))}
                    </section>
                  ))}
                </div>
              )}

              {leftTab === 'batch' && (
                <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                    <button onClick={openCsvPicker} style={{ ...btn, flex: 1 }}>Import CSV</button>
                    <button onClick={addBlankCard} style={btn}>+ Card</button>
                    {cards.length > 0 && (
                      <button
                        onClick={() => { setCards([]); setSelected(new Set()); setActiveIdx(0); flashStatus('Cards cleared.') }}
                        style={{ ...btn, color: '#e5484d' }}
                        title="Clear all cards"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {selected.size > 0 && (
                    <div style={{ padding: 8, background: 'rgba(47,129,247,0.12)', borderRadius: 8, marginBottom: 10 }}>
                      <div style={{ fontSize: 11, color: '#d6d6d0', marginBottom: 6 }}>{selected.size} selected</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button onClick={applyQuoteToSelected} style={{ ...btn, fontSize: 11 }}>Set quote…</button>
                        <button onClick={appendToNames} style={{ ...btn, fontSize: 11 }}>Append to name…</button>
                        <button onClick={deleteSelected} style={{ ...btn, fontSize: 11, color: '#e5484d' }}>Delete</button>
                      </div>
                    </div>
                  )}

                  {cards.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      <button
                        onClick={() => setSelected(new Set(cards.map((_, i) => i)))}
                        style={{ ...btn, fontSize: 10 }}
                      >
                        Select all
                      </button>
                      <button onClick={() => setSelected(new Set())} style={{ ...btn, fontSize: 10 }}>None</button>
                      <span style={{ marginLeft: 'auto', fontSize: 10, color: '#7a7a72', alignSelf: 'center' }}>
                        {cards.length} card{cards.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  )}

                  <div style={{ overflowY: 'auto', flex: 1, overscrollBehavior: 'contain', marginBottom: 10 }}>
                    {cards.length === 0 && (
                      <p style={{ color: '#7a7a72', fontSize: 11, margin: 0 }}>
                        Import a CSV with columns <span style={{ fontFamily: MONO }}>name</span> and <span style={{ fontFamily: MONO }}>quote</span>. Header row optional. Handles quoted commas and multi-line quotes.
                      </p>
                    )}
                    {cards.map((c, i) => (
                      <div
                        key={c.id}
                        onClick={() => setActiveIdx(i)}
                        style={{
                          padding: 8, marginBottom: 4, cursor: 'pointer',
                          background: i === safeActiveIdx ? 'rgba(47,129,247,0.15)' : 'rgba(255,255,255,0.02)',
                          border: `1px solid ${i === safeActiveIdx ? 'rgba(47,129,247,0.4)' : 'transparent'}`,
                          borderRadius: 6,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                          <input
                            type="checkbox"
                            checked={selected.has(i)}
                            onChange={(e) => {
                              const next = new Set(selected)
                              if (e.target.checked) next.add(i); else next.delete(i)
                              setSelected(next)
                            }}
                            onClick={(e) => e.stopPropagation()}
                            style={{ marginTop: 4, accentColor: BLUE }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <input
                              value={c.name}
                              onChange={(e) => updateCard(i, { name: e.target.value })}
                              onClick={(e) => { e.stopPropagation(); setActiveIdx(i) }}
                              placeholder="name"
                              style={inputStyle}
                            />
                            <input
                              value={c.quote}
                              onChange={(e) => updateCard(i, { quote: e.target.value })}
                              onClick={(e) => { e.stopPropagation(); setActiveIdx(i) }}
                              placeholder="quote"
                              style={{ ...inputStyle, color: '#9a9a92', marginTop: 3 }}
                            />
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              const next = cards.filter((_, j) => j !== i)
                              setCards(next)
                              if (activeIdx >= next.length) setActiveIdx(Math.max(0, next.length - 1))
                            }}
                            style={{ ...btn, padding: '2px 6px', fontSize: 10 }}
                            title="Delete this card"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {cards.length > 0 && (
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
                      <button
                        onClick={exportAllArtwork}
                        style={{ ...btn, width: '100%', marginBottom: 6 }}
                        disabled={batchBusy}
                      >
                        {batchBusy ? 'Exporting…' : `Export all artwork (${cards.length} pages)`}
                      </button>
                      {spotActive && (
                        <button
                          onClick={exportAllMasks}
                          style={{ ...btn, width: '100%', color: '#c9a227' }}
                          disabled={batchBusy}
                        >
                          {batchBusy ? 'Exporting…' : `Export all masks (${cards.length} pages)`}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}

          <div data-ui onWheel={(e) => e.stopPropagation()} style={{ display: 'contents' }}>
            <DialRoot position="top-right" theme="dark" />
          </div>
        </>
      )}
    </main>
  )
}

const btn: React.CSSProperties = {
  background: 'rgba(22,22,20,0.95)',
  color: '#c3c3bb',
  border: 'none',
  borderRadius: 8,
  padding: '8px 12px',
  boxShadow: '0 0 0 1px rgba(255,255,255,0.08)',
  fontFamily: 'inherit',
  fontSize: 12,
  cursor: 'pointer',
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'rgba(30,30,28,0.95)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 4,
  padding: '4px 6px',
  color: '#d6d6d0',
  fontFamily: MONO,
  fontSize: 11,
  outline: 'none',
}