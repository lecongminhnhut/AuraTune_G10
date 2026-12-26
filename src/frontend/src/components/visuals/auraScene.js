import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Line, LineBasicMaterial,
  PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from 'three'
import { createBrandPass } from './brandScene.js'
import { createCinematicLighting } from './cinematicLighting.js'
import { clampProgress, frameCamera } from './cinematicMotion.js'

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
  uniform vec2 lightOrigin;

  void main() {
    vec3 point = position;
    point.x *= aspect;
    point.xy += vec2(sin(time * .25 + variation.y), cos(time * .19 + variation.y)) * .19;
    vec4 view = modelViewMatrix * vec4(point, 1.0);
    vec4 clip = projectionMatrix * view;
    vec2 away = clip.xy / clip.w - pointer;
    float reaction = exp(-12.0 * dot(away, away));
    clip.xy += away * reaction * clip.w * .11;
    vec2 ray = vec2(-.28, -.58) - lightOrigin;
    vec2 toPoint = clip.xy / clip.w - lightOrigin;
    float distance = clamp(dot(toPoint, ray) / max(dot(ray, ray), .05), 0.0, 1.0);
    vec2 across = toPoint - ray * distance;
    float lit = exp(-9.0 * dot(across, across)) * (1.0 - distance * .5);
    float pulse = .78 + .22 * sin(time * (.52 + variation.z) + variation.y);
    star = vec2(variation.z, (.24 + .36 * lit + .18 * pulse + .13 * reaction) * (1.0 + .18 * energy));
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
      lightOrigin: { value: new Vector2() },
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
  const studio = createCinematicLighting(scene)
  const streak = createStreak()
  streak.renderOrder = 2
  scene.add(points, streak)

  const { uniforms } = points.material
  const targetPrimary = new Color()
  const targetSecondary = new Color()
  const keyOrigin = new Vector2(), fillOrigin = new Vector2()
  const targetKey = new Vector2(), targetFill = new Vector2()
  const cameraFrame = {}
  const brandAngle = new Vector2()
  let currentPalette, quality, compact, currentScene, cutStart = 0
  let elapsed = 0, energy = 0, theatre = 0, travel = 0, opening = 0, lightOffset = 0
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
  }

  const render = (dt, { palette, playing, fullscreen, motion, pointer, now, brandTargets }) => {
    elapsed += dt
    const shot = fullscreen ? 'player' : motion.shot
    const sceneId = fullscreen ? 'player' : motion.path
    if (currentScene !== sceneId) { currentScene = sceneId; cutStart = elapsed }
    const arrival = (1 - clampProgress((elapsed - cutStart) / (shot === 'home' ? .98 : .68))) ** 2
    const active = now - pointer.at < 1200
    const amount = compact ? .47 : quality === 'high' ? 1 : .75
    const swing = 1 - Math.exp(-dt * 4.8)
    const pointerX = active ? pointer.x : 0
    const pointerY = active ? pointer.y : 0
    travel += ((fullscreen ? 0 : motion.progress) - travel) * swing
    opening += ((!fullscreen && shot === 'home' ? motion.opening : 0) - opening) * swing
    theatre += ((fullscreen ? 1 : 0) - theatre) * swing
    frameCamera(shot, travel, opening, amount, arrival, cameraFrame)
    const x = cameraFrame.x + (pointerX * .8 + (active ? pointer.dragX * 1.35 : 0)) * amount
    const y = cameraFrame.y - (pointerY * .62 + (active ? pointer.dragY * 1.05 : 0)) * amount
    camera.position.x += (x - camera.position.x) * swing
    camera.position.y += (y - camera.position.y) * swing
    camera.position.z += (cameraFrame.z - camera.position.z) * swing
    camera.lookAt(camera.position.x * .3, camera.position.y * .3, -15)
    camera.updateMatrixWorld()
    lightOffset += (cameraFrame.light - lightOffset) * swing
    uniforms.pointer.value.set(active ? pointerX : -4, active ? -pointerY : -4)

    if (currentPalette !== palette) {
      targetPrimary.set(palette.primary)
      targetSecondary.set(palette.secondary)
      targetKey.fromArray(palette.key)
      targetFill.fromArray(palette.fill)
      if (!currentPalette) {
        uniforms.primary.value.copy(targetPrimary)
        uniforms.secondary.value.copy(targetSecondary)
        keyOrigin.copy(targetKey)
        fillOrigin.copy(targetFill)
      }
      currentPalette = palette
    }
    const colorBlend = 1 - Math.exp(-dt * 2.1)
    const primary = uniforms.primary.value.lerp(targetPrimary, colorBlend)
    const secondary = uniforms.secondary.value.lerp(targetSecondary, colorBlend)
    keyOrigin.lerp(targetKey, colorBlend)
    fillOrigin.lerp(targetFill, colorBlend)
    energy += ((playing ? 1 : 0) - energy) * swing
    uniforms.time.value = elapsed
    uniforms.energy.value = energy

    studio.render({ camera, elapsed, primary, secondary, keyOrigin, fillOrigin, offset: lightOffset,
      energy, theatre, travel, arrival, compact, high: quality === 'high', pointerX })
    uniforms.lightOrigin.value.copy(studio.keyScreen)

    const flight = elapsed - nextStreak
    streak.visible = quality === 'high' && !compact && flight >= 0 && flight < 1.1
    if (streak.visible) {
      streak.position.set(streakStartX + flight * 12, streakStartY - flight * 4.6, -17)
      streak.material.color.copy(secondary).lerp(primary, .24)
      streak.material.opacity = Math.sin(flight / 1.1 * Math.PI) * .52
    } else if (flight >= 1.1) {
      nextStreak = elapsed + 7 + Math.random() * 10
      streakStartX = (Math.random() * 21 - 18) * camera.aspect
      streakStartY = 2 + Math.random() * 12
    }
    const logoX = active && pointer.overLogo ? pointerX : 0
    const logoY = active && pointer.overLogo ? pointerY : 0
    brandAngle.x += ((opening * .84 + logoX * .58) * amount - brandAngle.x) * swing
    brandAngle.y += ((opening * -.32 + logoY * .52) * amount - brandAngle.y) * swing
    brand.render(elapsed * 1000, quality, brandTargets, brandAngle)
    renderer.render(scene, camera)
  }

  const dispose = () => {
    brand.dispose()
    points.geometry.dispose()
    points.material.dispose()
    streak.geometry.dispose()
    streak.material.dispose()
    studio.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return { render, resize, dispose }
}
