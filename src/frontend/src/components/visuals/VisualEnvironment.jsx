import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { useCoverPalette } from './coverPalette.js'
import { useParallax } from './useParallax.js'
import { VisualContext, useVisualPreferenceState } from './visualPreferences.js'
import { BrandMotionContext } from './brandMotionContext.js'

const Global3DBackground = memo(function Global3DBackground({ quality, adaptive, compact, palette, playing, pointer, brandTargets }) {
  const animated = quality === 'high' || quality === 'low'
  return (
    <div className="aura-environment" aria-hidden="true">
      {animated && <AtmosphereCanvas quality={quality} adaptive={adaptive} compact={compact} palette={palette} playing={playing} pointer={pointer} brandTargets={brandTargets} />}
    </div>
  )
})

function AtmosphereCanvas({ quality, adaptive, compact, palette, playing, pointer, brandTargets }) {
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const state = useRef(null)
  const downgraded = useRef(false)
  state.current = { quality, adaptive, compact, palette, playing }

  useEffect(() => {
    sceneRef.current?.resize(adaptive && downgraded.current ? 'low' : quality, compact)
  }, [quality, adaptive, compact])

  useEffect(() => {
    const canvas = canvasRef.current
    let cancelled = false, lost = false, loading = false, frame = 0, lastTime = 0, nextFrameAt = 0
    let context
    let sampleStart = 0, sampleFrames = 0

    const stop = () => {
      cancelAnimationFrame(frame)
      frame = lastTime = nextFrameAt = 0
      sampleStart = sampleFrames = 0
    }
    const loop = (now) => {
      const scene = sceneRef.current
      if (!scene || cancelled || lost || document.hidden) { stop(); return }
      const current = state.current
      if (current.adaptive && current.quality === 'high' && !downgraded.current) {
        if (!sampleStart) sampleStart = now
        sampleFrames++
        const windowMs = now - sampleStart
        if (windowMs >= 2200) {
          downgraded.current = sampleFrames * 1000 / windowMs < 33
          if (downgraded.current) resize()
          sampleStart = sampleFrames = 0
        }
      }
      if (now >= nextFrameAt) {
        const high = current.quality === 'high' && !(current.adaptive && downgraded.current)
        const interval = 1000 / (high ? 48 : 28)
        const gap = lastTime ? now - lastTime : interval
        scene.render(Math.min(gap / 1000, .05), { ...current, pointer: pointer.current, now, brandTargets })
        lastTime = now
        nextFrameAt = Math.max(now - interval, nextFrameAt) + interval
      }
      frame = requestAnimationFrame(loop)
    }
    const start = () => {
      if (!frame && sceneRef.current && !cancelled && !lost && !document.hidden) frame = requestAnimationFrame(loop)
    }
    const resize = () => {
      const { quality, adaptive, compact } = state.current
      sceneRef.current?.resize(adaptive && downgraded.current ? 'low' : quality, compact)
    }
    const showStillLogos = () => {
      for (const logo of brandTargets.keys()) delete logo.dataset.brandFrame
    }
    const release = () => {
      showStillLogos()
      if (sceneRef.current) sceneRef.current.dispose()
      else context?.getExtension('WEBGL_lose_context')?.loseContext()
      sceneRef.current = null
      context = null
    }
    const initialize = async () => {
      if (loading || cancelled || document.hidden) return
      loading = true
      try {
        context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })
        if (!context) return
        const { createAuraScene } = await import('./auraScene.js')
        if (cancelled) return
        sceneRef.current = createAuraScene(canvas, context)
        resize()
        if (!lost) canvas.dataset.engine = 'webgl'
        start()
      } catch {
        canvas.dataset.engine = 'fallback'
        release()
      }
    }
    const visibility = () => { if (document.hidden) stop(); else if (sceneRef.current) start(); else initialize() }
    const contextLost = (event) => {
      event.preventDefault()
      lost = true
      canvas.dataset.engine = 'fallback'
      showStillLogos()
      stop()
    }
    const contextRestored = () => {
      lost = false
      if (sceneRef.current) {
        canvas.dataset.engine = 'webgl'
        resize()
        start()
      }
    }

    canvas.addEventListener('webglcontextlost', contextLost)
    canvas.addEventListener('webglcontextrestored', contextRestored)
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', visibility)
    const waitForPaint = window.requestIdleCallback
      ? window.requestIdleCallback(initialize, { timeout: 850 })
      : window.setTimeout(initialize, 160)

    return () => {
      cancelled = true
      if (window.requestIdleCallback) window.cancelIdleCallback(waitForPaint)
      else window.clearTimeout(waitForPaint)
      stop()
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      release()
    }
  }, [pointer, brandTargets])

  return <canvas ref={canvasRef} className="aura-canvas" data-engine="fallback" />
}

export default function VisualEnvironment({ artwork, playing, suspendBrand, children, style, ...shellAttributes }) {
  const { preference, quality, setPreference, compact, reducedMotion, limitedBrandMotion } = useVisualPreferenceState()
  const [hasPlayed, setHasPlayed] = useState(false)
  useEffect(() => { if (playing) setHasPlayed(true) }, [playing])
  const palette = useCoverPalette(quality !== 'off' && (playing || hasPlayed) ? artwork : null)
  const shell = useRef(null)
  const animated = quality === 'high' || quality === 'low'
  const animateLogo = animated && !suspendBrand && (preference !== 'auto' || !limitedBrandMotion)
  const pointer = useParallax(shell, animated)
  const brandTargets = useMemo(() => new Map(), [])
  const preferences = useMemo(() => ({ preference, quality, setPreference, reducedMotion }), [preference, quality, setPreference, reducedMotion])

  return (
    <VisualContext.Provider value={preferences}>
      <BrandMotionContext.Provider value={animateLogo ? brandTargets : null}>
        <div {...shellAttributes} className="aura-shell h-dvh overflow-hidden text-white" ref={shell} data-aura-quality={quality} data-aura-pan style={{ ...style, '--aura-primary': palette.primary, '--aura-secondary': palette.secondary }}>
          <Global3DBackground quality={quality} adaptive={preference === 'auto'} compact={compact} palette={palette} playing={playing} pointer={pointer} brandTargets={brandTargets} />
          {children}
        </div>
      </BrandMotionContext.Provider>
    </VisualContext.Provider>
  )
}
