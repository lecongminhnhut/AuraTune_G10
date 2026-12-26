import { useContext, useLayoutEffect, useRef } from 'react'
import { isAuthPath, useLocation } from '../../utils/navigation.jsx'
import { useVisualPreferences } from './visualPreferences.js'
import { CinematicContext } from './CinematicContext.js'
import { cinematicEase, cinematicTiming } from './cinematicMotion.js'
import { coverDeparture, playCoverTransition } from './coverTransition.js'
import { useCinematicScroll } from './useCinematicScroll.js'

export default function SceneTransition({ children, scrollSuspended = false }) {
  const { pathname, entryKey } = useLocation()
  const { quality, compact } = useVisualPreferences()
  const director = useContext(CinematicContext)
  const scrollRef = useRef(null)
  const pageRef = useRef(null)
  const active = useRef({ pathname, entryKey })
  const positions = useRef(new Map())
  const requestedTop = useRef(null)
  const suspendedPosition = useRef(null)
  const previousPath = useRef(pathname)
  const departure = useRef(null)
  const motion = quality === 'high' || quality === 'low'

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    const record = () => {
      const { entryKey } = active.current
      const suspended = suspendedPosition.current
      const saved = positions.current
      saved.delete(entryKey)
      saved.set(entryKey, suspended?.entryKey === entryKey ? suspended.top : requestedTop.current ?? scroller.scrollTop)
      if (saved.size > 64) saved.delete(saved.keys().next().value)
    }
    const restoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    scroller.addEventListener('scroll', record, { passive: true })
    window.addEventListener('popstate', record)
    return () => {
      scroller.removeEventListener('scroll', record)
      window.removeEventListener('popstate', record)
      window.history.scrollRestoration = restoration
    }
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    const previous = active.current
    active.current = { pathname, entryKey }
    const top = positions.current.get(entryKey) ?? (previous.pathname === pathname ? scroller.scrollTop : 0)
    requestedTop.current = top
    let observer, timeout
    const intentEvents = ['wheel', 'pointerdown', 'touchstart', 'keydown']

    const finish = () => {
      requestedTop.current = null
      observer?.disconnect()
      clearTimeout(timeout)
      for (const event of intentEvents) scroller.removeEventListener(event, finish)
    }
    const restore = () => {
      scroller.scrollTop = top
      if (scroller.scrollTop >= top - 1) finish()
    }

    restore()
    // Back/Forward may reach the loading skeleton before the list can be scrolled.
    if (requestedTop.current != null && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(restore)
      observer.observe(pageRef.current)
      for (const event of intentEvents) scroller.addEventListener(event, finish, { passive: true })
      timeout = setTimeout(finish, 4500)
    } else {
      finish()
    }
    return finish
  }, [pathname, entryKey])

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    if (scrollSuspended) {
      suspendedPosition.current ??= { entryKey, top: requestedTop.current ?? scroller.scrollTop }
      return
    }
    const saved = suspendedPosition.current
    suspendedPosition.current = null
    if (saved?.entryKey === entryKey) scroller.scrollTop = saved.top
  }, [entryKey, scrollSuspended])

  useLayoutEffect(() => {
    const changed = previousPath.current !== pathname
    previousPath.current = pathname
    const incoming = departure.current
    departure.current = null
    if (!changed || !motion || scrollSuspended) return undefined
    const transition = pageRef.current.animate?.([{ opacity: .84 }, { opacity: 1 }], {
      duration: cinematicTiming.cut, easing: cinematicEase,
    })
    const cancelCover = incoming?.pathname === pathname && playCoverTransition(incoming, scrollRef.current, compact)
    return () => { transition?.cancel(); if (cancelCover) cancelCover() }
  }, [pathname, motion, compact, scrollSuspended])

  useCinematicScroll({ scrollerRef: scrollRef, pageRef, director, pathname, motion, suspended: scrollSuspended })

  return (
    <div ref={scrollRef} id="page-content" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin" data-scroll-suspended={scrollSuspended || undefined} data-aura-pan
      onClickCapture={motion ? event => { departure.current = coverDeparture(event) } : undefined}>
      <div ref={pageRef} className={isAuthPath(pathname) ? 'flex min-h-full flex-col [&>*]:grow' : 'min-h-full'} data-aura-pan>{children}</div>
    </div>
  )
}
