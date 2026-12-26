import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, DataTexture, DirectionalLight,
  EquirectangularReflectionMapping, Line, LineBasicMaterial, LinearFilter, Mesh, MeshPhysicalMaterial,
  OrthographicCamera, Scene, Vector4,
} from 'three'
import { createBrandGeometry } from './brandGeometry.js'

export const BRAND_LOOP_MS = 8800
const TURN = Math.PI * 2

export function sampleBrandMorph(elapsedMs, weights) {
  const phase = (elapsedMs % BRAND_LOOP_MS) / BRAND_LOOP_MS
  const segment = phase * 4
  const from = Math.floor(segment)
  const t = segment - from
  const mix = t * t * t * (10 + t * (-15 + t * 6))
  weights.fill(0)
  if (from > 0) weights[from - 1] = 1 - mix
  if (from < 3) weights[from] = mix
  return phase * TURN
}

function studioReflections() {
  const width = 128
  const height = 64
  const pixels = new Uint8Array(width * height * 4)
  for (let row = 0; row < height; row++) {
    const y = row / height
    for (let column = 0; column < width; column++) {
      const x = column / width
      const cyan = Math.exp(-((x - .29) ** 2 * 155 + (y - .69) ** 2 * 29))
      const violet = Math.exp(-((x - .78) ** 2 * 135 + (y - .38) ** 2 * 48))
      const white = Math.exp(-((x - .53) ** 2 * 32 + (y - .82) ** 2 * 375))
      const offset = (column + row * width) * 4
      pixels[offset] = 6 + cyan * 86 + violet * 75 + white * 140
      pixels[offset + 1] = 12 + cyan * 149 + violet * 28 + white * 163
      pixels[offset + 2] = Math.min(255, 26 + cyan * 205 + violet * 157 + white * 177)
      pixels[offset + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, width, height)
  texture.mapping = EquirectangularReflectionMapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

function energyArc() {
  const count = 67
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const fraction = i / (count - 1)
    const angle = (.65 + fraction * 1.43) * Math.PI
    positions.set([Math.cos(angle) * 1.28, Math.sin(angle) * 1.28, 0], i * 3)
    colors.set([.37 - fraction * .25, .20 + fraction * .52, 1, Math.sin(fraction * Math.PI) ** 2], i * 4)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 4))
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending })
  return new Line(geometry, material)
}

export function createBrandScene() {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1.37, 1.37, 1.37, -1.37, .1, 12)
  camera.position.set(0, 0, 5)
  const reflections = studioReflections()
  scene.environment = reflections

  const material = new MeshPhysicalMaterial({
    vertexColors: true,
    metalness: .69,
    roughness: .295,
    clearcoat: .87,
    clearcoatRoughness: .24,
    iridescence: .22,
    iridescenceIOR: 1.42,
    envMapIntensity: 1.18,
    emissive: '#10214b',
    emissiveIntensity: .31,
  })
  const emblem = new Mesh(createBrandGeometry(), material)
  const orbit = energyArc()
  const key = new DirectionalLight('#b9e9ff', 2.35)
  const rim = new DirectionalLight('#7e60ff', 2.7)
  rim.position.set(1.2, -.6, -1.9)
  const fill = new DirectionalLight('#39adff', 1.15)
  fill.position.set(2, -.8, 2)
  scene.add(emblem, orbit, key, rim, fill, new AmbientLight('#8b94ff', .48))

  const pose = (elapsedMs, angle) => {
    const beat = sampleBrandMorph(elapsedMs, emblem.morphTargetInfluences)
    camera.position.set((angle?.x ?? 0) * .65, (angle?.y ?? 0) * .65, 5)
    camera.lookAt(0, 0, 0)
    emblem.rotation.set(.105 + Math.sin(beat) * .08, -.16 + Math.cos(beat) * .115, -.018 + Math.sin(beat) * .034)
    const pulse = .5 + Math.sin(2 * beat - .6) * .5
    key.position.set(-2.6 + Math.cos(beat) * .63, 3.3, 2.7)
    material.envMapIntensity = 1.12 + .18 * pulse
    orbit.rotation.set(1.11 + .15 * Math.sin(beat), -.26 + .11 * Math.cos(beat), .42 + .27 * Math.sin(beat))
    orbit.material.opacity = .42 + .16 * pulse
  }

  const dispose = () => {
    emblem.geometry.dispose()
    material.dispose()
    orbit.geometry.dispose()
    orbit.material.dispose()
    reflections.dispose()
  }
  return { scene, camera, pose, dispose }
}

export function createBrandPass(renderer) {
  const viewport = new Vector4()
  const scissor = new Vector4()
  const tileViewport = new Vector4()
  let brand
  let start
  let nextFrame = 0
  let failed = false

  const render = (now, quality, targets, angle) => {
    if (failed || !targets.size || now < nextFrame) return
    const high = quality === 'high'
    const interval = 1000 / (high ? 30 : 20)
    nextFrame = Math.max(now - interval, nextFrame) + interval
    start ??= now
    const ratio = renderer.getPixelRatio()
    let resolution = 1
    for (const { width } of targets.values()) resolution = Math.max(resolution, width)
    resolution = Math.ceil(Math.min(high ? 284 : 168, resolution * (high ? 1.7 : 1.25)))

    renderer.getViewport(viewport)
    renderer.getScissor(scissor)
    const scissorTest = renderer.getScissorTest()
    const tile = Math.min(viewport.z, viewport.w, Math.ceil(resolution / ratio))
    try {
      brand ??= createBrandScene()
      brand.pose(now - start, angle)
      renderer.setViewport(0, 0, tile, tile)
      renderer.setScissor(0, 0, tile, tile)
      renderer.setScissorTest(true)
      renderer.render(brand.scene, brand.camera)
      const source = renderer.domElement
      const pixels = renderer.getCurrentViewport(tileViewport).z
      if (!pixels || renderer.getContext().isContextLost()) return
      // Copy the small tile before the backdrop clears the shared WebGL canvas.
      for (const [canvas, { context, width }] of targets) {
        const size = Math.min(pixels, Math.ceil(width * (high ? 1.7 : 1.25)))
        if (canvas.width !== size) canvas.width = canvas.height = size
        context.clearRect(0, 0, size, size)
        context.drawImage(source, 0, source.height - pixels, pixels, pixels, 0, 0, size, size)
        if (!canvas.hasAttribute('data-brand-frame')) canvas.dataset.brandFrame = ''
      }
    } catch {
      failed = true
      for (const canvas of targets.keys()) delete canvas.dataset.brandFrame
      brand?.dispose()
      brand = undefined
    } finally {
      renderer.setViewport(viewport)
      renderer.setScissor(scissor)
      renderer.setScissorTest(scissorTest)
    }
  }

  return { render, dispose: () => brand?.dispose() }
}
