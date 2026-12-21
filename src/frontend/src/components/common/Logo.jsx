import { useContext, useEffect, useRef } from 'react'
import still from '../../assets/auratune-at.svg'
import { BrandMotionContext } from '../visuals/brandMotionContext.js'

export default function Logo({
  variant = 'standard',
  wordmark = variant === 'standard' || variant === 'hero',
  decorative = false,
  animated = true,
}) {
  const targets = useContext(BrandMotionContext)
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!animated || !targets || !canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    let visible = !window.IntersectionObserver
    const update = () => {
      const width = canvas.clientWidth
      if (visible && width) targets.set(canvas, { context, width })
      else {
        targets.delete(canvas)
        delete canvas.dataset.brandFrame
      }
    }
    const intersection = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    const resize = window.ResizeObserver && new ResizeObserver(update)
    intersection?.observe(canvas)
    resize?.observe(canvas)
    if (!resize) window.addEventListener('resize', update)
    update()

    return () => {
      intersection?.disconnect()
      resize?.disconnect()
      window.removeEventListener('resize', update)
      targets.delete(canvas)
      delete canvas.dataset.brandFrame
    }
  }, [animated, targets])

  const iconOnly = !decorative && !wordmark
  return (
    <span className="aura-logo" data-brand-variant={variant} role={iconOnly ? 'img' : undefined} aria-label={iconOnly ? 'AuraTune' : undefined} aria-hidden={decorative || undefined}>
      <span className="aura-logo-mark" aria-hidden="true">
        {animated && targets && <canvas ref={canvasRef} width={1} height={1} className="aura-logo-motion" />}
        <img className="aura-logo-still" src={still} alt="" draggable={false} />
      </span>
      {wordmark && <span className="aura-wordmark">AuraTune</span>}
    </span>
  )
}
