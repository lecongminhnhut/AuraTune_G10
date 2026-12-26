export const cinematicEase = 'cubic-bezier(.2, .68, .24, 1)'
export const cinematicTiming = { cut: 560, cover: 460, compactCover: 400, coverWait: 950 }

const shots = {
  home: { x: -.8, y: .45, z: 26, truck: 3.3, dolly: 5.7, light: .8 },
  explore: { x: 1.5, y: .3, z: 27, truck: -3, dolly: 5, light: 1.6 },
  artist: { x: -1.9, y: .85, z: 25, truck: 2.9, dolly: 4.1, light: -1.8 },
  album: { x: 1.8, y: -.15, z: 25, truck: -2.6, dolly: 4.2, light: -1.6 },
  playlist: { x: .2, y: -.6, z: 27, truck: 2.3, dolly: 4.2, light: .8 },
  search: { x: .4, y: .65, z: 28.5, truck: -1.6, dolly: 2.6, light: 1.5 },
  library: { x: -.6, y: -.25, z: 28, truck: 1.7, dolly: 2.8, light: 1 },
  player: { x: -.9, y: .65, z: 22.5, truck: 0, dolly: 0, light: -3.2 },
  quiet: { x: .25, y: .1, z: 28, truck: 1.8, dolly: 2.8, light: 1 },
}

export const clampProgress = value => Math.max(0, Math.min(1, value))
const easeProgress = value => value * value * (3 - 2 * value)

export function routeShot(pathname) {
  const segment = pathname.split('/')[1]
  if (!segment) return 'home'
  if (segment === 'genres') return 'explore'
  if (segment === 'albums') return 'album'
  if (segment === 'playlists') return 'playlist'
  return segment !== 'player' && Object.hasOwn(shots, segment) ? segment : 'quiet'
}

export function scrollProgress(top, range, openingRange) {
  return { progress: clampProgress(top / Math.max(range, 1)), opening: openingRange ? clampProgress(top / openingRange) : 0 }
}

// Each route frames the same three-dimensional sets with its own dolly and light cue.
export function frameCamera(shot, progress, opening, amplitude, arrival, frame) {
  const scene = shots[shot] ?? shots.quiet
  const travel = easeProgress(clampProgress(progress))
  const passingHero = easeProgress(clampProgress(opening))
  frame.x = (scene.x + scene.truck * travel + 1.4 * passingHero) * amplitude
  frame.y = (scene.y + .7 * Math.sin(travel * Math.PI) - 1.5 * travel - .9 * passingHero) * amplitude
  frame.z = 26 + (scene.z - 26 - scene.dolly * travel - 2.1 * passingHero + 3.1 * arrival) * amplitude
  frame.light = scene.light + travel * 1.9 - 1.85 * arrival
  return frame
}
