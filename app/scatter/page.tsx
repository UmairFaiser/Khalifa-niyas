'use client'

import { useEffect, useRef, useState } from 'react'
import { DialRoot, useDialKitController } from 'dialkit'
import 'dialkit/styles.css'
import {
  buildScatterField,
  layoutGridText,
  paintScatterField,
  rgbStr,
  hash,
  clamp01,
  type RGB,
  type ScatterPalette,
  type GridMetrics,
  type GridTextItem,
} from './scatter-field'

const USER_FONT = 'ScatterUserFont'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'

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

function hexToRgb(hex: string): RGB {
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map(x => x + x).join('')
  const n = parseInt(h, 16)
  if (Number.isNaN(n)) return [128, 128, 128]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export default function ScatterPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef<() => void>(() => {})
  const replayRef = useRef<() => void>(() => {})
  const rafRef = useRef(0)
  const startMsRef = useRef(0)
  const progressRef = useRef(1)
  const decodeSecRef = useRef(1.6)
  const decodeOnRef = useRef(true)
  const actionRef = useRef<(p: string) => void>(() => {})
  const fontFaceRef = useRef<FontFace | null>(null)

  const [bump, setBump] = useState(0)
  const [fontState, setFontState] = useState<{ name: string; ok: boolean } | null>(null)
  const [fontVersion, setFontVersion] = useState(0)
  const [status, setStatus] = useState('')
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1200, h: 800 },
  )

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const ctrl = useDialKitController(
    'Scatter',
    {
      reshuffle: { type: 'action' },
      replay: { type: 'action' },
      downloadPng: { type: 'action' },

      text: {
        name: 'TORCH',
        brackets: true,
        quote: 'Look closely. Every ordinary thing hides a lit room.',
        nameY: [38, 0, 100, 0.1],
        quoteY: [47, 0, 100, 0.1],
        width: [60, 8, 100, 0.5],
        align: { type: 'select', options: ['center', 'left', 'right'] },
      },

      textDetail: {
        _collapsed: true,
        clearPad: [1, 0, 20, 0.5],
        blankSpaces: true,
        decode: true,
        decodeSeconds: [1.6, 0.3, 6, 0.1],
      },

      scatter: {
        charset: { type: 'select', options: ['reference', 'letters', 'code', 'binary', 'kana', 'dots'] },
        fontSize: [12, 6, 28, 1],
        lineHeight: [1.45, 1, 3, 0.05],
        tracking: [0, -2, 12, 0.1],
        density: [0.96, 0, 1, 0.01],
        spread: [150, 10, 300, 1],
        softness: [0.4, 0, 1, 0.01],
        center: { type: 'select', options: ['center', 'text'] },
        clump: [0, 0, 1, 0.01],
        clumpScale: [120, 30, 400, 1],
        wander: [0, 0, 8, 0.1],
        brightness: [1, 0.2, 1.8, 0.01],
        variation: [0.15, 0, 1, 0.01],
        brightShare: [0.06, 0, 0.4, 0.01],
        boldness: [0.04, 0, 1, 0.01],
        weight: { type: 'select', options: ['300', '400', '500'] },
        blueSprinkle: [0, 0, 1, 0.01],
        sprinkleRadius: [6, 1, 20, 1],
        seed: [1337, 0, 9999, 1],
      },

      edges: {
        _collapsed: true,
        top: [40, 0, 400, 1],
        right: [40, 0, 400, 1],
        bottom: [40, 0, 400, 1],
        left: [40, 0, 400, 1],
        feather: [40, 0, 240, 1],
      },

      colors: {
        _collapsed: true,
        pageBg: '#0a0a09',
        cardBg: '#10100e',
        scatterDark: '#2e2e29',
        scatterLight: '#30302c',
        scatterBright: '#5f605a',
        text: '#2f81f7',
      },
    },
    {
      id: 'scatter-page',
      persist: true,
      onAction: (path) => actionRef.current(path),
    },
  )

  const v = ctrl.values
  const n = (x: unknown) => Number(x)
  const s = (x: unknown) => String(x)
  const b = (x: unknown) => Boolean(x)

  const fam = fontState?.ok ? `"${USER_FONT}", ${MONO}` : MONO

  // Keep refs fresh for the rAF loop (avoids stale closures)
  decodeSecRef.current = n(v.textDetail.decodeSeconds)
  decodeOnRef.current = b(v.textDetail.decode)

  // Serialize everything that affects the render
  const rebuildKey = JSON.stringify({ v, bump, viewport, fontVersion, fam })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = viewport.w
    const H = viewport.h
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    canvas.style.width = `${W}px`
    canvas.style.height = `${H}px`

    const pageBg = s(v.colors.pageBg)

    // ── grid ─────────────────────────────────────────────
    const fs = n(v.scatter.fontSize)
    const tracking = n(v.scatter.tracking)
    const lh = fs * n(v.scatter.lineHeight)
    ctx.font = `300 ${fs}px ${fam}`
    if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px'
    const cw = Math.max(2, ctx.measureText('0').width + tracking)
    const cols = Math.max(1, Math.floor(W / cw))
    const rows = Math.max(1, Math.floor(H / lh))
    const grid: GridMetrics = {
      fs, cw, lh, cols, rows,
      x0: (W - cols * cw) / 2,
      y0: (H - rows * lh) / 2,
      width: W, height: H,
    }

    // ── text items ───────────────────────────────────────
    const items: GridTextItem[] = []
    const nameText = s(v.text.name).trim()
    const quoteText = s(v.text.quote).trim()
    if (nameText) items.push({
      kind: 'name',
      text: b(v.text.brackets) ? `[ ${nameText} ]` : nameText,
      x: 50, y: n(v.text.nameY),
      width: n(v.text.width),
      align: s(v.text.align),
      weight: '700',
    })
    if (quoteText) items.push({
      kind: 'quote',
      text: quoteText,
      x: 50, y: n(v.text.quoteY),
      width: n(v.text.width),
      align: s(v.text.align),
      weight: '600',
    })

    const seed = n(v.scatter.seed) + bump
    const layout = layoutGridText(ctx, fam, grid, items, {
      clearPad: n(v.textDetail.clearPad),
      blankSpaces: b(v.textDetail.blankSpaces),
      seed,
    })

    // ── scatter field ────────────────────────────────────
    const palette: ScatterPalette = {
      background: hexToRgb(s(v.colors.cardBg)),
      dimA: hexToRgb(s(v.colors.scatterDark)),
      dimB: hexToRgb(s(v.colors.scatterLight)),
      bright: hexToRgb(s(v.colors.scatterBright)),
      sprinkle: hexToRgb(s(v.colors.text)),
      text: hexToRgb(s(v.colors.text)),
    }

    const center =
      s(v.scatter.center) === 'text'
        ? { x: W / 2, y: (H * (n(v.text.nameY) + n(v.text.quoteY))) / 200 }
        : { x: W / 2, y: H / 2 }

    const cells = buildScatterField({
      width: W, height: H,
      cols, rows, cellWidth: cw, cellHeight: lh,
      originX: grid.x0, originY: grid.y0,
      seed,
      charset: CHARSETS[s(v.scatter.charset)] ?? CHARSETS.reference,
      density: n(v.scatter.density),
      spread: n(v.scatter.spread),
      softness: n(v.scatter.softness),
      center,
      clump: n(v.scatter.clump),
      clumpScale: n(v.scatter.clumpScale),
      wander: n(v.scatter.wander),
      brightness: n(v.scatter.brightness),
      variation: n(v.scatter.variation),
      brightShare: n(v.scatter.brightShare),
      boldness: n(v.scatter.boldness),
      edge: {
        top: n(v.edges.top), right: n(v.edges.right),
        bottom: n(v.edges.bottom), left: n(v.edges.left),
        feather: n(v.edges.feather),
      },
      blank: layout.blank,
      sprinkle: n(v.scatter.blueSprinkle),
      sprinkleRadius: n(v.scatter.sprinkleRadius),
      sprinkleBox: layout.union ?? undefined,
    })

    // ── background cache ─────────────────────────────────
    const bg = document.createElement('canvas')
    bg.width = canvas.width
    bg.height = canvas.height
    const bgCtx = bg.getContext('2d')!
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    bgCtx.fillStyle = rgbStr(palette.background)
    bgCtx.fillRect(0, 0, W, H)
    paintScatterField(bgCtx, cells, palette, {
      fontFamily: fam,
      fontSize: fs,
      weight: s(v.scatter.weight),
    })

    // ── drawFrame ────────────────────────────────────────
    const decodeChars = Array.from(CHARSETS[s(v.scatter.charset)] ?? CHARSETS.reference)
    const dimStr = rgbStr(palette.dimB)
    const textStr = rgbStr(palette.text)
    const scatterWeight = s(v.scatter.weight)

    const drawFrame = () => {
      const prog = progressRef.current
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bg, 0, 0)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.textBaseline = 'alphabetic'
      ctx.textAlign = 'center'

      const frame = Math.floor(performance.now() / 80)
      for (const g of layout.glyphs) {
        if (g.ch === ' ') continue
        if (prog >= g.thr) {
          ctx.font = `${g.weight ?? '700'} ${g.size}px ${fam}`
          ctx.fillStyle = textStr
          ctx.fillText(g.ch, g.cx, g.cy)
        } else {
          const ch =
            decodeChars[
              Math.floor(
                hash(Math.round(g.cx), Math.round(g.cy), seed, 20 + frame) * decodeChars.length,
              )
            ] ?? '.'
          ctx.font = `${scatterWeight} ${g.size}px ${fam}`
          ctx.fillStyle = dimStr
          ctx.fillText(ch, g.cx, g.cy)
        }
      }
    }

    drawRef.current = drawFrame
    drawFrame()

    // ── replay handle ────────────────────────────────────
    replayRef.current = () => {
      startMsRef.current = performance.now()
      progressRef.current = 0
      cancelAnimationFrame(rafRef.current)
      const step = (now: number) => {
        const prog = decodeOnRef.current
          ? clamp01((now - startMsRef.current) / 1000 / Math.max(0.1, decodeSecRef.current))
          : 1
        progressRef.current = prog
        drawFrame()
        if (prog < 1) rafRef.current = requestAnimationFrame(step)
      }
      rafRef.current = requestAnimationFrame(step)
    }

    document.body.style.background = pageBg
    return () => cancelAnimationFrame(rafRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebuildKey])

  // Auto-play on mount
  useEffect(() => {
    if (decodeOnRef.current) replayRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  actionRef.current = (path: string) => {
    if (path.endsWith('reshuffle')) {
      setBump((x) => x + 1 + Math.floor(Math.random() * 40))
    } else if (path.endsWith('replay')) {
      replayRef.current()
    } else if (path.endsWith('downloadPng')) {
      const c = canvasRef.current
      if (!c) return
      c.toBlob((blob) => {
        if (!blob) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'scatter-wallpaper.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }, 'image/png')
    }
  }

  const onFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const face = new FontFace(USER_FONT, buf)
      await face.load()
      if (fontFaceRef.current) document.fonts.delete(fontFaceRef.current)
      document.fonts.add(face)
      fontFaceRef.current = face
      setFontState({ name: file.name, ok: true })
      setFontVersion((x) => x + 1)
      setStatus(`Loaded font: ${file.name}`)
      setTimeout(() => setStatus(''), 3000)
    } catch {
      setFontState({ name: file.name, ok: false })
      setStatus(`Failed to load ${file.name}`)
      setTimeout(() => setStatus(''), 3000)
    }
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{ display: 'block', width: '100vw', height: '100vh' }}
      />

      <div
        data-ui
        style={{
          position: 'fixed',
          left: 16,
          bottom: 16,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          fontFamily: MONO,
          fontSize: 12,
          color: '#aaa',
        }}
      >
        <label
          style={{
            padding: '6px 10px',
            border: '1px solid #333',
            borderRadius: 4,
            cursor: 'pointer',
            background: 'rgba(0,0,0,0.5)',
          }}
        >
          {fontState?.ok ? `Font: ${fontState.name}` : 'Load font file'}
          <input
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            onChange={onFontFile}
            style={{ display: 'none' }}
          />
        </label>
        {fontState?.ok && (
          <button
            onClick={() => {
              if (fontFaceRef.current) document.fonts.delete(fontFaceRef.current)
              fontFaceRef.current = null
              setFontState(null)
              setFontVersion((x) => x + 1)
            }}
            style={{
              padding: '6px 10px',
              border: '1px solid #333',
              borderRadius: 4,
              cursor: 'pointer',
              background: 'rgba(0,0,0,0.5)',
              color: '#e5484d',
            }}
          >
            Clear font
          </button>
        )}
        {status && <span style={{ color: '#7bd88f' }}>✓ {status}</span>}
      </div>

      <DialRoot position="top-right" theme="dark" />
    </>
  )
}