import { useEffect } from 'react'
import { routeShot, scrollProgress } from './cinematicMotion.js'

const chapterSelector = '[data-aura-reveal], [data-cinematic-chapter], [data-cinematic-stagger]'

function watchChapters(scroller, page) {
  if (!window.IntersectionObserver) return () => {}

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      target.dataset.cinematicEntered = ''
      observer.unobserve(target)
    }
  }, { root: scroller, rootMargin: '0px 0px -6% 0px' })
  const observe = node => {
    if (!(node instanceof Element)) return
    if (node.matches(chapterSelector) && !node.hasAttribute('data-cinematic-entered')) observer.observe(node)
    node.querySelectorAll(chapterSelector).forEach(element => {
      if (!element.hasAttribute('data-cinematic-entered')) observer.observe(element)
    })
  }
  const mutations = new MutationObserver(records => {
    for (const { addedNodes, removedNodes } of records) {
      for (const node of addedNodes) observe(node)
      for (const node of removedNodes) {
        if (!(node instanceof Element) || page.contains(node)) continue
        if (node.matches(chapterSelector)) observer.unobserve(node)
        node.querySelectorAll(chapterSelector).forEach(element => observer.unobserve(element))
      }
    }
  })
  observe(page)
  mutations.observe(page, { childList: true, subtree: true })
  return () => { observer.disconnect(); mutations.disconnect() }
}

export function useCinematicScroll({ scrollerRef, pageRef, director, pathname, motion, suspended }) {
  useEffect(() => {
    if (!motion || suspended || !director) return undefined
    const scroller = scrollerRef.current
    const page = pageRef.current
    const shot = routeShot(pathname)
    const state = director.current
    state.shot = shot
    state.path = pathname

    let trigger, stopped, lastOpening, range, openingRange
    const measure = () => {
      range = scroller.scrollHeight - scroller.clientHeight
      openingRange = shot === 'home' ? (page.querySelector('.home-hero')?.offsetHeight ?? 0) * .92 : 0
    }
    const update = (driverProgress) => {
      const { progress, opening } = scrollProgress(scroller.scrollTop, range, openingRange)
      state.progress = driverProgress ?? progress
      state.opening = opening
      const nextOpening = opening.toFixed(3)
      if (openingRange && nextOpening !== lastOpening) {
        page.style.setProperty('--cinematic-opening', nextOpening)
        lastOpening = nextOpening
      }
    }
    const onScroll = () => update()
    const resize = () => {
      measure()
      if (trigger) trigger.refresh()
      else update()
    }
    resize()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    const sizes = window.ResizeObserver && new ResizeObserver(resize)
    sizes?.observe(scroller)
    sizes?.observe(page)
    if (!sizes) window.addEventListener('resize', resize, { passive: true })
    const stopChapters = watchChapters(scroller, page)

    // Native scroll sampling is available before (or without) the lazy GSAP bundle.
    import('./cinematicScroll.js').then(({ trackScroll }) => {
      if (stopped) return
      trigger = trackScroll(scroller, update)
      scroller.removeEventListener('scroll', onScroll)
    }).catch(() => {})

    return () => {
      stopped = true
      trigger?.kill()
      sizes?.disconnect()
      if (!sizes) window.removeEventListener('resize', resize)
      stopChapters()
      scroller.removeEventListener('scroll', onScroll)
      page.style.removeProperty('--cinematic-opening')
    }
  }, [scrollerRef, pageRef, director, pathname, motion, suspended])
}
