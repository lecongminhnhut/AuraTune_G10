import { useEffect, useState } from 'react'

export const brandPalette = { primary: '#a477fa', secondary: '#5cbff5', key: [.76, .23], fill: [.22, .76] }

const cache = new Map()
const SAMPLE_SIZE = 32
const CACHE_LIMIT = 24

function ambientColor(rgb) {
  const peak = Math.max(...rgb)
  const intensity = Math.min(2.6, Math.max(1, 175 / Math.max(peak, 1)))
  return '#' + rgb.map(channel => Math.round(channel * intensity).toString(16).padStart(2, '0')).join('')
}

function lightOrigin({ x, y, light }) {
  const inset = value => .13 + .74 * value
  return [inset(x / light), inset(y / light)]
}

export function paletteFromPixels(pixels, width = SAMPLE_SIZE) {
  const buckets = Array.from({ length: 13 }, () => ({ weight: 0, rgb: [0, 0, 0], light: 0, x: 0, y: 0 }))
  const height = Math.ceil(pixels.length / 4 / width)
  for (let i = 0; i < pixels.length; i += 4) {
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const [r, g, b] = rgb
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const chroma = max - min
    if (pixels[i + 3] < 128 || max < 20) continue

    let index = 12
    if (chroma >= 18) {
      const hue = max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma
      index = Math.floor(((hue + 6) % 6) * 2)
    }
    const bucket = buckets[index]
    const weight = (pixels[i + 3] / 255) * (0.3 + chroma / 255)
    const light = weight * (max / 255) ** 2
    const pixel = i / 4
    bucket.weight += weight
    bucket.light += light
    bucket.x += ((pixel % width + .5) / width) * light
    bucket.y += ((Math.floor(pixel / width) + .5) / height) * light
    for (let channel = 0; channel < 3; channel++) bucket.rgb[channel] += rgb[channel] * weight
  }
  const [first, second] = buckets.sort((a, b) => b.weight - a.weight)
  if (!first.weight) return brandPalette

  const colorOf = (bucket) => bucket.rgb.map(value => value / bucket.weight)
  const primary = colorOf(first)
  const hasFill = second.weight >= first.weight * 0.22
  const secondary = hasFill ? colorOf(second) : primary.map(value => value * 0.7 + 33)
  const key = lightOrigin(first)
  const fill = hasFill ? lightOrigin(second) : key.map(value => 1 - value)
  return { primary: ambientColor(primary), secondary: ambientColor(secondary), key, fill }
}

export function paletteStyle(palette = brandPalette) {
  const percent = value => `${(value * 100).toFixed(1)}%`
  return {
    '--aura-primary': palette.primary, '--aura-secondary': palette.secondary,
    '--aura-key-x': percent(palette.key[0]), '--aura-key-y': percent(palette.key[1]),
    '--aura-fill-x': percent(palette.fill[0]), '--aura-fill-y': percent(palette.fill[1]),
  }
}

async function readCover(source) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 24000)
  let image, objectUrl
  try {
    const response = await fetch(source, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
    })
    if (!response.ok) return null
    const blob = await response.blob()
    // SVG and some browser decoders need the HTML image path.
    image = typeof createImageBitmap === 'function' ? await createImageBitmap(blob, {
      resizeWidth: SAMPLE_SIZE, resizeHeight: SAMPLE_SIZE, resizeQuality: 'medium',
    }).catch(() => null) : null
    if (!image) {
      objectUrl = URL.createObjectURL(blob)
      image = new Image()
      image.src = objectUrl
      await image.decode()
    }
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SAMPLE_SIZE
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
    return paletteFromPixels(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data)
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
    image?.close?.()
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
}

export function getCoverPalette(source) {
  if (cache.has(source)) return cache.get(source)

  const request = readCover(source)
  cache.set(source, request)
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value)
  request.then(palette => {
    if (!palette && cache.get(source) === request) cache.delete(source)
  })
  return request
}

export function useCoverPalette(source) {
  const [palette, setPalette] = useState(brandPalette)
  useEffect(() => {
    if (!source) {
      setPalette(brandPalette)
      return
    }
    let current = true
    getCoverPalette(source).then(result => {
      if (current) setPalette(result ?? brandPalette)
    })
    return () => { current = false }
  }, [source])
  return source ? palette : brandPalette
}
