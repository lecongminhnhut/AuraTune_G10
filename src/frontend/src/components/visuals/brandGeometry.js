import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const A = [[-.86, -.51], [-.48, .52], [-.23, .52], [.14, -.51], [-.107, -.51], [-.174, -.316], [-.538, -.316], [-.606, -.51]]
const COUNTER = [[-.471, -.116], [-.356, .229], [-.24, -.116]]
const T = [[-.096, .52], [.852, .52], [.785, .311], [.516, .311], [.516, -.51], [.286, -.51], [.286, .311], [-.02, .311]]
const GOLDEN = (1 + Math.sqrt(5)) / 2
const FACET_NORMALS = [-1, 1].flatMap(sign => [-GOLDEN, GOLDEN].flatMap(long => [
  new Vector3(0, sign, long).normalize(),
  new Vector3(sign, long, 0).normalize(),
  new Vector3(long, 0, sign).normalize(),
]))

function smoothstep(min, max, value) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)))
  return t * t * (3 - 2 * t)
}

function polygonDistance(x, y, polygon) {
  let inside = false
  let distance = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j]
    const [bx, by] = polygon[i]
    const dx = bx - ax
    const dy = by - ay
    const fraction = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    distance = Math.min(distance, (x - ax - dx * fraction) ** 2 + (y - ay - dy * fraction) ** 2)
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * dx / dy) inside = !inside
  }
  return Math.sqrt(distance) * (inside ? -1 : 1)
}

function surfaceRadii(direction) {
  const { x, y, z } = direction
  const cube = 1 / (Math.abs(x) ** 10 + Math.abs(y) ** 10 + Math.abs(z) ** 10) ** .1
  const facet = .89 / Math.max(...FACET_NORMALS.map(normal => normal.dot(direction)))
  const angle = Math.atan2(y, x)
  const organic = 1 + (1 - z * z) * (.108 * Math.cos(3 * angle - .6 + z * 2) + .075 * Math.sin(2 * angle + z))
    + .08 * Math.sin((x - y * .5) * 4 + z * 2)
  return [1, cube * .985, facet, organic]
}

export function createBrandGeometry() {
  // The same welded surface carries the bevel, grooves and letterforms through every morph.
  const reference = new BoxGeometry(2, 2, 2, 54, 54, 54)
  reference.deleteAttribute('normal')
  reference.deleteAttribute('uv')
  const geometry = mergeVertices(reference)
  reference.dispose()
  const positions = geometry.attributes.position
  const shapes = Array.from({ length: 4 }, () => new BufferAttribute(new Float32Array(positions.array.length), 3))
  const colors = new BufferAttribute(new Float32Array(positions.array.length), 3)
  const direction = new Vector3()
  const navy = new Color('#0a193e')
  const blue = new Color('#234e9b')
  const purple = new Color('#5f63fd')
  const cyan = new Color('#a2e8ff')
  const etch = new Color('#02091d')
  const color = new Color()
  const metal = new Color()

  for (let i = 0; i < positions.count; i++) {
    direction.fromBufferAttribute(positions, i).normalize()
    const { x, y, z } = direction
    const letterA = Math.max(polygonDistance(x, y, A), -polygonDistance(x, y, COUNTER))
    const distance = Math.min(letterA, polygonDistance(x, y, T))
    const front = smoothstep(.12, .43, z)
    const bevel = 1 - smoothstep(-.064, .023, distance)
    const groove = smoothstep(-.058, .012, distance) * (1 - smoothstep(.018, .085, distance))
    const relief = front * (.242 * bevel - .054 * groove)

    surfaceRadii(direction).forEach((radius, shape) => {
      shapes[shape].setXYZ(i, x * radius, y * radius, z * radius * .91 + relief)
    })

    color.copy(navy).lerp(blue, smoothstep(-.8, .78, y - x * .27))
    color.lerp(etch, front * groove * .88)
    metal.copy(purple).lerp(cyan, smoothstep(-.62, .60, y - x * .10))
    color.lerp(metal, front * (1 - smoothstep(-.038, .021, distance)))
    colors.setXYZ(i, color.r, color.g, color.b)
  }

  const [sphere, ...targets] = shapes
  const normals = targets.map(position => {
    const target = new BufferGeometry()
    target.setIndex(geometry.index)
    target.setAttribute('position', position)
    target.computeVertexNormals()
    const attribute = target.attributes.normal
    target.dispose()
    return attribute
  })
  geometry.setAttribute('position', sphere)
  geometry.setAttribute('color', colors)
  geometry.computeVertexNormals()
  geometry.morphAttributes.position = targets
  geometry.morphAttributes.normal = normals
  return geometry
}
