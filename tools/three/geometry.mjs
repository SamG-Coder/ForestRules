// Structural access lets the host keep its own Three.js version and renderer.
export function surfaceFromMesh(
  mesh,
  {
    channel = 'uv',
    name = mesh.name || 'surface',
    uvAt,
    weights,
    threshold = 0,
    transformUV = ([u, v]) => [u, v],
  } = {},
) {
  if (mesh.isInstancedMesh || mesh.isSkinnedMesh)
    throw Error('Provide each deformed instance in world coordinates')
  mesh.updateWorldMatrix(true, false)
  const geom = mesh.geometry,
    p = geom.getAttribute('position'),
    t = geom.getAttribute(channel),
    m = mesh.matrixWorld.elements
  if (!p || !t || t.count !== p.count) throw Error('Missing vertex positions or matching UVs')
  const position = new Float64Array(3 * p.count),
    uv = new Float64Array(2 * p.count)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    for (let k = 0; k < 3; k++) position[3 * i + k] = m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12]
    uv.set(transformUV([t.getX(i), t.getY(i)], i), 2 * i)
  }
  const index = geom.index ? geom.index.array.slice() : Uint32Array.from({ length: p.count }, (_, i) => i)
  if (mesh.matrixWorld.determinant() < 0)
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
  return { position, index, uv, uvAt, name, weights, threshold }
}
export function countObjectIds(bytes) {
  if (bytes.length % 4) throw Error('Expected RGBA8 IDs')
  const counts = new Map()
  for (let i = 0; i < bytes.length; i += 4) {
    const id = bytes[i] + 256 * bytes[i + 1] + 65536 * bytes[i + 2]
    if (id) counts.set(id - 1, (counts.get(id - 1) || 0) + 1)
  }
  return counts
}
export function applyCamera(camera, p, aspect) {
  const r = Math.PI / 180
  camera.position.set(p.x, p.y, p.z)
  camera.rotation.set(p.pitch * r, -p.yaw * r, 0, 'YXZ')
  camera.near = p.near
  camera.far = p.far
  if (p.span) {
    const h = p.span / 2 / Math.min(1, aspect),
      w = h * aspect
    camera.left = -w
    camera.right = w
    camera.top = h
    camera.bottom = -h
  } else {
    camera.fov = p.fov
    camera.aspect = aspect
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
}
