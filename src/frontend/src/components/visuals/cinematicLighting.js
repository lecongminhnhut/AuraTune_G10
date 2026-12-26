import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, LineBasicMaterial, LineSegments,
  Mesh, PlaneGeometry, ShaderMaterial, Sprite, SpriteMaterial, Vector2, Vector3,
} from 'three'

const beamVertex = /* glsl */ `
  varying vec2 uvPosition;

  void main() {
    uvPosition = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const beamFragment = /* glsl */ `
  varying vec2 uvPosition;
  uniform vec3 tint;
  uniform float strength;

  void main() {
    float distance = uvPosition.x;
    float crossSection = (uvPosition.y - .5) / (.10 + .48 * distance);
    float haze = exp(-5.8 * crossSection * crossSection);
    float edges = smoothstep(0.0, .09, distance) * (1.0 - smoothstep(.38, 1.0, distance));
    float core = exp(-19.0 * crossSection * crossSection) * (1.0 - distance);
    gl_FragColor = vec4(mix(tint, vec3(.74, .80, 1.0), .14 * core), (haze + .19 * core) * edges * strength);
    #include <colorspace_fragment>
  }
`

function diffusionTexture() {
  const size = 48
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      const radius = Math.min(1, Math.hypot(2 * x / (size - 1) - 1, 2 * y / (size - 1) - 1))
      data[index] = data[index + 1] = data[index + 2] = 255
      data[index + 3] = Math.round(255 * (1 - radius * radius) ** 4)
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.needsUpdate = true
  return texture
}

function createLight(geometry, texture) {
  const beam = new Mesh(geometry, new ShaderMaterial({
    vertexShader: beamVertex,
    fragmentShader: beamFragment,
    uniforms: { tint: { value: new Color() }, strength: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }))
  const halo = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  beam.renderOrder = halo.renderOrder = -1
  return { beam, halo }
}

function createGrooves() {
  const positions = [], colors = []
  const rings = 9, steps = 68
  for (let ring = 0; ring < rings; ring++) {
    const radius = 12.4 + ring * 1.95
    const vertex = index => {
      const position = index / steps
      const angle = (-.13 + 1.77 * position) * Math.PI
      const reflection = .32 + .68 * Math.sin(Math.PI * position) ** 2
      positions.push(radius * Math.cos(angle), radius * Math.sin(angle), ring * -.38)
      colors.push(1, 1, 1, reflection * Math.sin(Math.PI * position) * (ring % 3 === 0 ? 1 : .5))
    }
    for (let index = 0; index < steps; index++) { vertex(index); vertex(index + 1) }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4))
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending })
  return new LineSegments(geometry, material)
}

export function createCinematicLighting(scene) {
  const texture = diffusionTexture()
  const plane = new PlaneGeometry(1, 1)
  const key = createLight(plane, texture)
  const fill = createLight(plane, texture)
  const grooves = createGrooves()
  const projected = new Vector3()
  const keyScreen = new Vector2()
  scene.add(key.halo, fill.halo, key.beam, fill.beam, grooves)

  const place = ({ beam, halo }, camera, origin, elapsed, color, offset, strength, compact) => {
    const x = (origin.x - .5) * 39 * camera.aspect + offset + Math.sin(elapsed * .23) * 1.2
    const y = (.5 - origin.y) * 34 + Math.cos(elapsed * .18) * 1.2
    const angle = Math.atan2(-4.4 - y, -4.1 - x)
    const length = 38 + Math.abs(x) * .53
    halo.position.set(x, y, -31)
    halo.scale.set(49 * (compact ? .72 : 1), 33, 1)
    halo.material.color.copy(color)
    halo.material.opacity = strength * 1.1
    beam.scale.set(length, compact ? 17 : 25, 1)
    beam.position.set(x + Math.cos(angle) * length * .48, y + Math.sin(angle) * length * .48, -29)
    beam.rotation.z = angle
    beam.material.uniforms.tint.value.copy(color)
    beam.material.uniforms.strength.value = strength
  }

  function render({ camera, elapsed, primary, secondary, keyOrigin, fillOrigin, offset, energy, theatre, travel, arrival, compact, high, pointerX }) {
    const breath = energy * (.013 + .012 * Math.sin(elapsed * 1.3))
    place(key, camera, keyOrigin, elapsed, primary, offset - theatre * 2.1, .18 + .15 * theatre + .06 * arrival + breath, compact)
    place(fill, camera, fillOrigin, elapsed + 11, secondary, offset * -.8, .10 + .06 * theatre + breath, compact)
    fill.beam.visible = high && !compact
    projected.copy(key.halo.position).project(camera)
    keyScreen.set(projected.x, projected.y)
    grooves.position.set((6 - 13 * theatre) * camera.aspect, -9 + theatre * 7 - travel * 2.6, -27 + theatre * 8)
    grooves.rotation.set(-1.13 + theatre * .16 + .11 * travel, -.21 + .15 * theatre + pointerX * .08, .24 + elapsed * .022)
    grooves.scale.setScalar(compact ? .68 : .92)
    grooves.material.color.copy(secondary).lerp(primary, .54)
    grooves.material.opacity = .14 + .12 * theatre + .09 * arrival
  }

  function dispose() {
    plane.dispose()
    texture.dispose()
    grooves.geometry.dispose()
    grooves.material.dispose()
    for (const light of [key, fill]) {
      light.beam.material.dispose()
      light.halo.material.dispose()
    }
  }

  return { render, keyScreen, dispose }
}
