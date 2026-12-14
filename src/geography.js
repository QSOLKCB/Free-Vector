function smooth(a, b, x) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// Quadrants share a winding north-south fault. Store continuous material
// fractions at terrain vertices. The Great Rift owns the remaining fraction.
export function weights(x, z) {
  const local = x - 1120 * Math.sin(z * .00036) - 307 * Math.sin(z * .0014)
  const outer = smooth(2800, 8700, Math.abs(local))
  const south = smooth(-4200, 4200, z - 1570 * Math.sin(x * .00031))
  const north = outer * (1 - south)
  return local > 0 ? [0,north,0,outer*south] : [north,0,outer*south,0]
}
const regions = ['ash', 'iron', 'verdant', 'glass']
export function region(x, z) {
  const w = weights(x, z)
  const max = Math.max(...w)
  return max > 1 - w[0] - w[1] - w[2] - w[3] ? regions[w.indexOf(max)] : 'rift'
}
