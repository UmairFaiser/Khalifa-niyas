'use client'
// ScatterField.tsx
// Canvas wrapper around scatter-field.ts.
// Handles DPR, resize, requestAnimationFrame, and the decode animation.
// Frame behaviour note: changing `config`, `palette`, or `paint` restarts
// the decode animation. If you want a static field that only replays on
// playKey, pass `decode={undefined}` and drive your own overlay.

import { useEffect, useRef, type CSSProperties } from 'react'
import {
  buildScatterField,
  paintScatterField,
  paintDecodeFrame,
  rgbStr,
  type ScatterFieldConfig,
  type ScatterCell,
  type ScatterPalette,
  type PaintOpts,
  type DecodeGlyph,
} from './scatter-field'

export interface ScatterFieldProps {
  width: number
  height: number
  config: Omit<ScatterFieldConfig, 'width' | 'height'>
  palette: ScatterPalette
  paint: Omit<PaintOpts, 'timeMs' | 'shimmer'>

  decode?: {
    glyphs: DecodeGlyph[]
    durationMs: number
    playKey: string | number
    charset?: string[]
  }

  shimmer?: { amplitude: number }

  className?: string
  style?: CSSProperties
}

const MAX_DPR = 2

export function ScatterField({
  width,
  height,
  config,
  palette,
  paint,
  decode,
  shimmer,
  className,
  style,
}: ScatterFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cellsRef = useRef<ScatterCell[]>([])

  const dpr =
    typeof window === 'undefined'
      ? 1
      : Math.min(window.devicePixelRatio || 1, MAX_DPR)

  // Rebuild cells when geometry or config changes
  useEffect(() => {
    cellsRef.current = buildScatterField({ width, height, ...config })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, config])

  // Resize backing store
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
  }, [width, height, dpr])

  // Draw loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let cancelled = false
    const startMs = performance.now()

    const step = (now: number) => {
      if (cancelled) return

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = rgbStr(palette.background)
      ctx.fillRect(0, 0, width, height)

      const tMs = now - startMs
      const progress = decode
        ? Math.min(1, tMs / Math.max(1, decode.durationMs))
        : 1

      const timeMs = shimmer ? tMs : undefined
      const shimmerAmp = shimmer?.amplitude

      if (decode) {
        paintDecodeFrame(
          ctx,
          cellsRef.current,
          decode.glyphs,
          progress,
          Math.floor(now / 80),
          Array.from(decode.charset ?? config.charset),
          config.seed,
          palette,
          { ...paint, timeMs, shimmer: shimmerAmp },
        )
      } else {
        paintScatterField(ctx, cellsRef.current, palette, {
          ...paint,
          timeMs,
          shimmer: shimmerAmp,
        })
      }

      const keepGoing =
        (decode && progress < 1) ||
        (!!shimmer && (shimmer.amplitude ?? 0) > 0)

      if (keepGoing) raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    width,
    height,
    dpr,
    config,
    palette,
    paint,
    decode?.playKey,
    decode?.durationMs,
    decode?.glyphs,
    shimmer?.amplitude,
  ])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width, height, display: 'block', ...style }}
    />
  )
}