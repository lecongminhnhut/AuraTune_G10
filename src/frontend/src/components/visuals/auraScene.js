import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, Line, LineBasicMaterial,
  PerspectiveCamera, Points, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector2, WebGLRenderer,
} from 'three'
import { createBrandPass } from './brandScene.js'

const POINT_LIMIT = 540
const CAMERA_DISTANCE = 26
const fieldScale = Math.tan(22 * Math.PI / 180)

const starVertex = /* glsl */ `
  attribute vec3 variation;
  varying vec2 star;
  uniform float time;
  uniform float aspect;
  uniform float pixelRatio;
  uniform float energy;
  uniform vec2 pointer;

  void main() {
    vec3 point = position;
    point.x *= aspect;
    point.xy += vec2(sin(time * .25 + variation.y), cos(time * .19 + variation.y)) * .19;
    vec4 view = modelViewMatrix * vec4(point, 1.0);
    vec4 clip = projectionMatrix * view;
    vec2 away = clip.xy / clip.w - pointer;
    float reaction = exp(-12.0 * dot(away, away));
    clip.xy += away * reaction * clip.w * .11;
    float pulse = .68 + .32 * sin(time * (1.0 + variation.z) + variation.y);
    star = vec2(variation.z, (.42 + .42 * pulse + .16 * reaction) * (1.0 + .16 * energy));
    gl_PointSize = clamp(variation.x * pixelRatio * 40.0 / -view.z, 1.0, 9.0 * pixelRatio);
    gl_Position = clip;
  }
`

const starFragment = /* glsl */ `
  varying vec2 star;
  uniform vec3 primary;
  uniform vec3 secondary;

  void main() {
    float radius = length(gl_PointCoord - .5) * 2.0;
    float glow = exp(-4.7 * radius * radius) * (1.0 - smoothstep(.6, 1.0, radius));
    vec3 tint = mix(primary, secondary, star.x);
    gl_FragColor = vec4(mix(tint, vec3(.85, .83, .96), .28), glow * star.y);
    #include <colorspace_fragment>
  }
`

function createParticles() {
  const positions = new Float32Array(POINT_LIMIT * 3)
  const variation = new Float32Array(POINT_LIMIT * 3)
  for (let i = 0; i < POINT_LIMIT; i++) {
    const offset = i * 3
    const depth = -Math.random() * 68
    const extent = (CAMERA_DISTANCE - depth) * fieldScale
    positions[offset] = (Math.random() * 2.24 - 1.12) * extent
    positions[offset + 1] = (Math.random() * 2.18 - 1.09) * extent
    positions[offset + 2] = depth
    variation[offset] = Math.random() < .065 ? 4.8 : 1.6 + Math.random() * 2
    variation[offset + 1] = Math.random() * 6.28
    variation[offset + 2] = Math.random()
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('variation', new BufferAttribute(variation, 3))
  const material = new ShaderMaterial({
    vertexShader: starVertex,
    fragmentShader: starFragment,
    uniforms: {
      time: { value: 0 }, aspect: { value: 1 }, pixelRatio: { value: 1 }, energy: { value: 0 },
      pointer: { value: new Vector2(-4, -4) },
      primary: { value: new Color() }, secondary: { value: new Color() },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 1
  return points
}

function createAmbientLighting() {
  const width = 48
  const data = new Uint8Array(width * width * 4)
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      const radius = Math.min(1, Math.hypot(2 * x / (width - 1) - 1, 2 * y / (width - 1) - 1))
      data[index] = data[index + 1] = data[index + 2] = 255
      data[index + 3] = Math.round(255 * (1 - radius * radius) ** 4)
    }
  }
  const texture = new DataTexture(data, width, width)
  texture.needsUpdate = true
  const halos = Array.from({ length: 3 }, () => new Sprite(new SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, blending: AdditiveBlending,
  })))
  return { texture, halos }
}

function createStreak() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 3.5, -1.35, 0]), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1]), 3))
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending })
  const streak = new Line(geometry, material)
  streak.visible = false
  return streak
}

export function createAuraScene(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: false, powerPreference: 'low-power' })
  const scene = new Scene()
  const camera = new PerspectiveCamera(44, 1, 0.5, 120)
  camera.position.z = CAMERA_DISTANCE
  renderer.setClearColor(0x000000, 0)
  const brand = createBrandPass(renderer)

  const points = createParticles()
  const { halos, texture } = createAmbientLighting()
  const streak = createStreak()
  halos[0].scale.set(63, 34, 1)
  halos[1].scale.set(52, 36, 1)
  halos[2].scale.set(66, 26, 1)
  streak.renderOrder = 2
  scene.add(...halos, points, streak)

  const { uniforms } = points.material
  const targetPrimary = new Color()
  const targetSecondary = new Color()
  let currentPalette, quality, compact, elapsed = 0, energy = 0
  let nextStreak = 5 + Math.random() * 7
  let streakStartX = 0, streakStartY = 0

  const resize = (mode, smallScreen) => {
    quality = mode
    compact = smallScreen
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const high = mode === 'high'
    const pixelBudget = high ? 1650000 : 820000
    const limit = high && !compact ? 1.6 : 1.15
    const ratio = Math.min(window.devicePixelRatio || 1, limit, Math.sqrt(pixelBudget / (width * height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    uniforms.aspect.value = camera.aspect
    uniforms.pixelRatio.value = ratio
    points.geometry.setDrawRange(0, high ? (compact ? 295 : POINT_LIMIT) : (compact ? 150 : 235))
    halos[2].visible = high
  }

  const render = (dt, { palette, playing, pointer, now, brandTargets }) => {
    elapsed += dt
    const active = now - pointer.at < 1200
    const swing = 1 - Math.exp(-dt * 3.2)
    const x = active ? pointer.x * .8 + pointer.dragX * 1.25 : 0
    const y = active ? -pointer.y * .6 - pointer.dragY * .85 : 0
    camera.position.x += (x - camera.position.x) * swing
    camera.position.y += (y - camera.position.y) * swing
    camera.lookAt(camera.position.x * .3, camera.position.y * .3, -15)
    uniforms.pointer.value.set(active ? pointer.x : -4, active ? -pointer.y : -4)

    if (currentPalette !== palette) {
      targetPrimary.set(palette.primary)
      targetSecondary.set(palette.secondary)
      if (!currentPalette) {
        uniforms.primary.value.copy(targetPrimary)
        uniforms.secondary.value.copy(targetSecondary)
      }
      currentPalette = palette
    }
    const colorBlend = 1 - Math.exp(-dt * 2.1)
    const primary = uniforms.primary.value.lerp(targetPrimary, colorBlend)
    const secondary = uniforms.secondary.value.lerp(targetSecondary, colorBlend)
    energy += ((playing ? 1 : 0) - energy) * swing
    uniforms.time.value = elapsed
    uniforms.energy.value = energy

    const spread = camera.aspect
    halos[0].position.set(8.6 * spread + Math.sin(elapsed * .13) * 2.6, 9 + Math.cos(elapsed * .21) * 2, -23)
    halos[1].position.set(-11.2 * spread + Math.cos(elapsed * .18) * 2.5, -8.7, -32)
    halos[2].position.set(Math.sin(elapsed * .11) * 10, -1.3, -49)
    halos[0].material.color.copy(primary)
    halos[1].material.color.copy(secondary)
    halos[2].material.color.copy(primary).lerp(secondary, .42)
    const breath = energy * (.012 + .009 * Math.sin(elapsed * 1.7))
    halos[0].material.opacity = .14 + breath
    halos[1].material.opacity = .115 + breath
    halos[2].material.opacity = .055 + breath

    const flight = elapsed - nextStreak
    streak.visible = quality === 'high' && !compact && flight >= 0 && flight < 1.1
    if (streak.visible) {
      streak.position.set(streakStartX + flight * 12, streakStartY - flight * 4.6, -17)
      streak.material.color.copy(secondary).lerp(primary, .24)
      streak.material.opacity = Math.sin(flight / 1.1 * Math.PI) * .52
    } else if (flight >= 1.1) {
      nextStreak = elapsed + 7 + Math.random() * 10
      streakStartX = (Math.random() * 21 - 18) * spread
      streakStartY = 2 + Math.random() * 12
    }
    brand.render(now, quality, brandTargets)
    renderer.render(scene, camera)
  }

  const dispose = () => {
    brand.dispose()
    points.geometry.dispose()
    points.material.dispose()
    streak.geometry.dispose()
    streak.material.dispose()
    for (const halo of halos) halo.material.dispose()
    texture.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return { render, resize, dispose }
}
