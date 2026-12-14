// Presentation only. The counters never participate in a flight tick or replay.

// Count unique RGBA8 maps, including shader uniforms and every generated mip.
// The scene can reference many copies of a single material or texture.
export function textureBytes(scene) {
  const materials = new Set(), maps = new Set()
  function inspect(material) {
    if (!material || materials.has(material)) return
    materials.add(material)
    if (material.map) maps.add(material.map)
    for (const u of Object.values(material.uniforms ?? {})) {
      if (u.value?.isTexture) maps.add(u.value)
    }
  }
  scene.traverse(({material}) => {
    if (Array.isArray(material)) material.forEach(inspect)
    else inspect(material)
  })
  let bytes = 0
  for (const tex of maps) {
    let {width, height} = tex.image ?? {}
    while (width > 0 && height > 0) {
      bytes += width * height * 4
      if (!tex.generateMipmaps || (width === 1 && height === 1)) break
      width = Math.max(1, Math.floor(width / 2))
      height = Math.max(1, Math.floor(height / 2))
    }
  }
  return bytes
}

const mib = n => (n / 1048576).toFixed(2)
const ms = n => Number(n ?? 0).toFixed(2)

// A single, bounded accumulation window. No interval timers or event listeners.
export function createDiagnostics(search = location.search, doc = document) {
  const params = new URLSearchParams(search)
  if (params.get('stats') !== '1' && params.get('lab') !== '1') {
    return { reset() {}, frame() {} }
  }
  const box = doc.createElement('pre')
  box.id = 'flight-diagnostics'
  box.style.cssText = `position:fixed;left:2%;top:33%;z-index:5;margin:0;padding:.7em;
    pointer-events:none;background:#031321e6;color:#aafaff;border-left:2px solid #72eef2;
    font:600 clamp(9px,1vw,14px)/1.5 monospace;text-align:left;letter-spacing:0`
  doc.body.append(box)
  let start, frames, ticks, elapsed
  function reset() {
    box.hidden = true
    start = undefined
    frames = ticks = elapsed = 0
  }
  function frame(now, steps, simMs, read) {
    if (start === undefined) {
      start = now
      return
    }
    frames++
    ticks += steps
    elapsed += simMs
    const span = now - start
    if (span < 250) return
    const s = read()
    const tile = s.terrain ?? {}
    const cache = tile.cache
    const lines = [
      `${(1000 * frames / span).toFixed(1)} FPS  ${ms(span / frames)} ms/frame`,
      `${Math.round(1000 * ticks / span)} Hz  ${ticks ? ms(elapsed * 1000 / ticks) : '—'} µs/tick`,
      `${s.calls} calls  ${s.triangles} triangles`,
      `${s.textures} maps  ~${mib(s.textureBytes)} MiB`,
      `${tile.chunks} tiles  ${tile.lodChunks} coarse  ${tile.predictChunks} ahead`,
      `${mib(tile.geometryBytes)} MiB terrain  ${tile.disposed} freed`,
      `Stream ${ms(tile.transitionMs)} ms  peak ${ms(tile.maxTransitionMs)}`
    ]
    if (cache) lines.push(`Cache ${cache.cacheChunks}/${cache.capacity}  ${(cache.hitRate * 100).toFixed(1)}% hits`)
    box.textContent = lines.join('\n')
    box.hidden = false
    start = now
    frames = ticks = elapsed = 0
  }
  reset()
  return {reset, frame}
}
