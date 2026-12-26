import { cinematicEase, cinematicTiming } from './cinematicMotion.js'

const detailRoute = /^\/(album|artist|playlist)\/[^/]+$/

export function coverDeparture(event) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return null
  const link = event.target.closest?.('a[href]')
  const card = link?.closest('[data-cinematic-card]')
  if (!card || link.target || link.hasAttribute('download') || link.origin !== location.origin) return null
  if (link.pathname === location.pathname || !detailRoute.test(link.pathname)) return null
  const source = card.querySelector('[data-cinematic-art]')
  const images = source?.querySelectorAll('img')
  const image = images?.length === 1 && images[0]
  if (!image?.complete || !image.naturalWidth) return null
  const from = image.getBoundingClientRect()
  if (!from.width || !from.height) return null
  return { pathname: link.pathname, from, at: performance.now() }
}

export function playCoverTransition(departure, scroller, compact) {
  if (!Element.prototype.animate) return () => {}
  const wait = cinematicTiming.coverWait - (performance.now() - departure.at)
  if (wait <= 0) return () => {}

  let animation, layer, artwork, timer, startTop
  const observer = new MutationObserver(tryArrival)
  const cancelOn = ['wheel', 'pointerdown', 'keydown']
  const onScroll = () => { if (scroller.scrollTop !== startTop) finish() }

  function stopWatching() {
    clearTimeout(timer)
    observer.disconnect()
    scroller.removeEventListener('load', tryArrival, true)
  }

  function finish() {
    stopWatching()
    for (const event of cancelOn) scroller.removeEventListener(event, finish)
    scroller.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', finish)
    artwork?.removeAttribute('data-cinematic-in-flight')
    if (animation) animation.onfinish = null
    animation?.cancel()
    layer?.remove()
  }

  function tryArrival() {
    const destination = scroller.querySelector('[data-cinematic-cover]')
    const images = destination?.querySelectorAll('img')
    const image = images?.length === 1 && images[0]
    if (!image?.complete || !image.naturalWidth) return
    const to = image.getBoundingClientRect()
    const viewport = scroller.getBoundingClientRect()
    if (!to.width || !to.height || to.bottom <= viewport.top || to.top >= viewport.bottom) { finish(); return }
    stopWatching()
    artwork = image

    layer = document.createElement('div')
    layer.className = 'cinematic-cover-flight'
    layer.setAttribute('aria-hidden', 'true')
    layer.style.clipPath = `inset(${viewport.top}px ${innerWidth - viewport.right}px ${innerHeight - viewport.bottom}px ${viewport.left}px)`
    const still = new Image()
    still.alt = ''
    still.referrerPolicy = image.referrerPolicy
    still.src = image.currentSrc || image.src
    const style = getComputedStyle(image)
    Object.assign(still.style, {
      left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`,
      borderRadius: getComputedStyle(image.closest('.artwork-surface') ?? destination).borderRadius,
      objectFit: style.objectFit, objectPosition: style.objectPosition,
    })
    layer.append(still)
    document.body.append(layer)

    // Keep the incoming cover available to assistive technology and preserve its layout.
    artwork.dataset.cinematicInFlight = ''
    const { from } = departure
    animation = still.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: .98 },
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    ], { duration: compact ? cinematicTiming.compactCover : cinematicTiming.cover, easing: cinematicEase, fill: 'both' })
    animation.onfinish = finish
    startTop = scroller.scrollTop
    scroller.addEventListener('scroll', onScroll, { passive: true })
  }

  observer.observe(scroller, { childList: true, subtree: true })
  scroller.addEventListener('load', tryArrival, true)
  timer = setTimeout(finish, wait)
  // The route commit may itself reset scrollTop, so listen for intent while awaiting media.
  for (const event of cancelOn) scroller.addEventListener(event, finish, { passive: true })
  window.addEventListener('resize', finish, { passive: true })
  tryArrival()
  return finish
}
