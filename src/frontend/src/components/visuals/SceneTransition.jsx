import { useLayoutEffect, useRef } from 'react'
import { isAuthPath, useLocation } from '../../utils/navigation.jsx'
import { useVisualPreferences } from './visualPreferences.js'

export default function SceneTransition({ children }) {
  const { pathname, entryKey } = useLocation()
  const { quality } = useVisualPreferences()
  const scrollRef = useRef(null)
  const pageRef = useRef(null)
  const active = useRef({ pathname, entryKey })
  const positions = useRef(new Map())
  const requestedTop = useRef(null)
  const motion = quality === 'high' || quality === 'low'

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    const record = () => {
      const { entryKey } = active.current
      const saved = positions.current
      saved.delete(entryKey)
      saved.set(entryKey, requestedTop.current ?? scroller.scrollTop)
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
    if (!motion) return
    const transition = pageRef.current.animate?.([{ opacity: .58 }, { opacity: 1 }], {
      duration: 245, easing: 'ease-out',
    })
    return () => transition?.cancel()
  }, [pathname, motion])

  return (
    <div ref={scrollRef} id="page-content" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin" data-aura-pan>
      <div ref={pageRef} className={isAuthPath(pathname) ? 'flex min-h-full flex-col [&>*]:grow' : 'min-h-full'} data-aura-pan>{children}</div>
    </div>
  )
}
