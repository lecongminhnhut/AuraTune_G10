import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function trackScroll(scroller, onProgress) {
  const update = ({ progress }) => onProgress(progress)
  return ScrollTrigger.create({
    scroller,
    start: 0,
    end: () => Math.max(1, scroller.scrollHeight - scroller.clientHeight),
    onUpdate: update,
    onRefresh: update,
  })
}
