import { Vector3 } from '../vendor/three/three.core.min.js';

// First root of |a + t(b-a) - centre|² = r². A launch inside the shield hits at t=0.
export function sphereEntry(a, b, centre, radius) {
  const offset = new Vector3().fromArray(a).sub(new Vector3().fromArray(centre));
  const delta = new Vector3().fromArray(b).sub(new Vector3().fromArray(a));
  const c = offset.lengthSq() - radius * radius;
  if (c <= 0) return 0;
  const p = offset.dot(delta);
  if (p >= 0) return null;
  const disc = p * p - delta.lengthSq() * c;
  if (disc < 0) return null;
  const t = c / (-p + Math.sqrt(disc));
  return t <= 1 ? t : null;
}
