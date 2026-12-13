// Everything is generated locally. Sampled instruments allow a whole bar to
// stay on the audio clock even when the renderer misses a frame.
const RATE = 24000;
const TAU = Math.PI * 2;
const unit = n => Math.min(1, Math.max(0, n));
const hz = note => 440 * 2 ** ((note - 69) / 12);
const smooth = (param, value, now, lag = .035) => param.setTargetAtTime(value, now, lag);

function noiseSource() {
  let word = 0x43524e44;
  return () => {
    word ^= word << 13;
    word ^= word >>> 17;
    word ^= word << 5;
    return word / 2147483648;
  };
}

function sample(length, wave) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = wave(i / RATE, i) * Math.min(1, i / 55, (length - i - 1) / 170);
  }
  return out;
}

// Redshift Relay • 144 BPM, 32 bars in F# minor. Render the pattern once,
// including wrapped echo tails, then let Web Audio loop it sample-accurately.
function tracker(context) {
  const row = 2500; // one sixteenth at 24 kHz
  const length = 32 * 16 * row;
  const song = context.createBuffer(2, length, RATE);
  const left = song.getChannelData(0), right = song.getChannelData(1);
  const noise = noiseSource();
  const kick = sample(6400, t =>
    Math.sin(TAU * (49 * t + 2.7 * (1 - Math.exp(-55 * t)))) * Math.exp(-15 * t));
  let prev = 0;
  const hat = sample(5000, t => {
    const v = noise(), high = v - prev;
    prev = v;
    return high * Math.exp(-30 * t);
  });
  const snare = sample(6400, t =>
    noise() * Math.exp(-19 * t) + .7 * Math.sin(TAU * 172 * t) * Math.exp(-28 * t));
  const bank = new Map();
  function tone(note, rows, voice) {
    const key = [note, rows, voice].join('/');
    if (!bank.has(key)) {
      const f = hz(note);
      bank.set(key, sample(row * rows, (t, i) => {
        const p = f * t;
        const fade = Math.min(1, (row * rows - i) / 720);
        if (voice === 'pad') {
          return Math.min(1, i / row, (row * rows - i) / (2 * row)) *
            (Math.sin(TAU * p) + .4 * Math.sin(TAU * p * 2.004));
        }
        if (voice === 'bass') {
          const edge = 2 * (p * 2 % 1) - 1;
          return (Math.sin(TAU * p) + .42 * edge * Math.exp(-10 * t)) * Math.exp(-4 * t) * fade;
        }
        // Slightly detuned, stepped triangle and a narrow pulse.
        const tri = 1 - 4 * Math.abs(.5 - p * 1.003 % 1);
        const pulse = p % 1 < .35 ? .65 : -.35;
        return (Math.round(tri * 12) / 12 + .6 * pulse) * Math.exp(-6 * t) * fade;
      }));
    }
    return bank.get(key);
  }

  function mix(clip, beat, level, pan = 0) {
    const start = beat * row, l = level * (1 - pan), r = level * (1 + pan);
    for (let i = 0; i < clip.length; i++) {
      const j = (start + i) % length;
      left[j] += clip[i] * l;
      right[j] += clip[i] * r;
    }
  }

  const roots = [30, 26, 33, 28, 35, 26, 30, 25];
  const minor = [0, 3, 7], major = [0, 4, 7];
  for (let bar = 0; bar < 32; bar++) {
    const b = bar * 16, root = roots[bar % 8];
    const chord = [30, 35, 25].includes(root) ? minor : major;
    const breakDown = bar >= 16 && bar < 20;
    chord.forEach((n, j) => mix(tone(root + 12 + n, 16, 'pad'), b, .044, (j - 1) * .5));
    for (const k of breakDown ? [0] : [0, 3, 8, bar % 2 ? 11 : 10]) mix(kick, b + k, .42);
    for (const k of breakDown ? [12] : [4, 12]) mix(snare, b + k, .20);
    if (bar % 4 === 3) {
      for (const k of [13, 14, 15]) mix(snare, b + k, .045 * (k - 12), .25);
    }
    for (let k = 0; k < 16; k += breakDown ? 4 : 2) {
      mix(hat, b + k, k % 4 ? .09 : .044, k % 4 ? -.32 : .32);
    }
    for (const k of breakDown ? [0, 8] : [0, 2, 5, 6, 8, 10, 13, 15]) {
      mix(tone(root + (k === 6 ? 12 : k === 15 ? 7 : 0), breakDown ? 7 : 1.8, 'bass'), b + k, .24);
    }
    const phrase = bar < 8 ? [2, 0, 1, 2] : [0, 1, 2, 3, 2, 1];
    const steps = bar % 2 ? [0, 3, 6, 10, 12, 14] : [0, 2, 5, 7, 10, 13];
    phrase.forEach((index, j) => {
      if (breakDown && j % 2) return;
      const note = root + (bar >= 24 ? 36 : 24) + (index === 3 ? 12 : chord[index]);
      const lead = tone(note, j === phrase.length - 1 ? 3 : 1.7, 'lead');
      const at = b + steps[j];
      mix(lead, at, .112, j % 2 ? -.15 : .15);
      mix(lead, at + 3, .043, -.7);
      mix(lead, at + 6, .020, .7);
    });
  }
  return song;
}

function effects(context) {
  const noise = noiseSource();
  const clips = Object.create(null);
  function put(name, seconds, wave) {
    const length = Math.round(seconds * RATE);
    const buffer = context.createBuffer(1, length, RATE);
    buffer.copyToChannel(sample(length, wave), 0);
    clips[name] = buffer;
  }
  let low = 0;
  const rumble = () => (low += (noise() - low) * .1);
  put('fire', .24, t =>
    (.48 * Math.sin(TAU * (140 * t + 32 * (1 - Math.exp(-39 * t)))) +
      .35 * Math.sin(TAU * 90 * t) + .16 * noise()) * Math.exp(-20 * t));
  put('hit', .18, t =>
    (.45 * Math.sin(TAU * 1374 * t) + .28 * Math.sin(TAU * 1812 * t) + .21 * noise()) * Math.exp(-28 * t));
  put('destroy', 1.33, t =>
    (.63 * Math.sin(TAU * (36 * t + 4 * (1 - Math.exp(-23 * t)))) * Math.exp(-6 * t) +
      1.85 * rumble() * Math.exp(-3.8 * t) + .35 * noise() * Math.exp(-14 * t)));
  put('impact', .65, t =>
    (.55 * Math.sin(TAU * (240 * t - 143 * t * t)) + .98 * rumble()) * Math.exp(-7 * t));
  function chime(name, notes, gap, level) {
    put(name, gap * (notes.length + 1), t => {
      let value = 0;
      for (let i = 0; i < notes.length; i++) {
        const age = t - gap * i;
        if (age >= 0) value += Math.sin(TAU * hz(notes[i]) * age) * Math.exp(-2 * age / gap);
      }
      return value * level;
    });
  }
  chime('menu', [78, 85], .055, .24);
  chime('discover', [73, 78, 85], .1, .24);
  chime('checkpoint', [78, 90], .07, .24);
  chime('warning', [81, 81], .14, .27);
  chime('won', [66, 69, 73, 78, 81, 85], .15, .39);
  chime('lost', [54, 50, 49, 42], .26, .45);
  return clips;
}

// Continuous beds change level as the pilot flies. Spatial layers also pan
// towards the strongest nearby emitter of the same type. No nodes per site.
const emitters = {
  vent: 'ash', mine: 'iron', power: 'iron', fuel: 'iron', falls: 'falls'
};
export function soundField(game, altitude) {
  const mix = {rift: 0, glass: 0, ash: 0, verdant: 0, iron: 0, falls: 0};
  const pan = {iron: 0, ash: 0, falls: 0};
  if (!game?.terrain?.region) return {mix, pan};
  const [x, y, z] = game.pos;
  const [qx, qy, qz, qw] = game.q;
  // Ship's local +X in world coordinates. A roll through 180° reverses pan.
  const rx = 1 - 2 * (qy*qy + qz*qz);
  const ry = 2 * (qx*qy + qz*qw);
  const rz = 2 * (qx*qz - qy*qw);
  const region = game.terrain.region(x, z);
  mix[region] = .025 + .09 * (1 - unit(altitude / 600));
  const strongest = {iron: 0, ash: 0, falls: 0};
  for (const site of game.sites) {
    const layer = emitters[site.kind];
    if (!layer || site.id === 'ruin') continue;
    const dx = site.x - x, dz = site.z - z;
    const reach = layer === 'falls' ? 1100 : 1650;
    if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) continue;
    const dy = (site.ground ?? y - altitude) - y;
    const distance = Math.hypot(dx, dy, dz);
    const strength = 1 - distance / reach;
    if (strength <= strongest[layer]) continue;
    strongest[layer] = strength;
    pan[layer] = .85 * (rx*dx + ry*dy + rz*dz) / Math.max(80, distance);
  }
  for (const layer of Object.keys(pan)) mix[layer] += .35 * strongest[layer];
  return {mix, pan};
}

// One four-second sample per layer. Make the noise and envelopes locally and
// keep the beat outside the machine loop so the tracker remains distinct.
function ambience(c, destination, gain, loop) {
  const noise = noiseSource();
  const layers = {};
  function bed(name, waveform, directional = false) {
    const clip = c.createBuffer(1, RATE * 4, RATE);
    clip.copyToChannel(sample(clip.length, waveform), 0);
    const pan = directional ? c.createStereoPanner() : null;
    pan?.connect(destination);
    const level = gain(pan || destination);
    loop(clip, level);
    layers[name] = {level, pan};
  }
  function filtered(rate) {
    let value = 0;
    return () => (value += rate * (noise() - value));
  }
  const wave = (t, f) => Math.sin(TAU * f * t);
  const gust = filtered(.12), lava = filtered(.026), water = filtered(.38);
  bed('rift', t => (.8 + .2 * wave(t, .5)) *
    (gust() + .17 * wave(t, 118.25) + .13 * wave(t, 119)));
  bed('ash', t => (2.2 * lava() + .25 * wave(t, 41) + .1 * wave(t, 63.5)) *
    (.8 + .2 * wave(t, 3.25)), true);
  bed('iron', t => .25 * wave(t, 91) + .14 * wave(t, 182.75) +
    (.35 * noise() + .29 * wave(t, 372)) * Math.exp(-10 * (t * 3 % 1)), true);
  bed('glass', t => .09 * noise() + (.45 + .4 * wave(t, .75)) *
    (.17 * wave(t, 740) + .18 * wave(t, 1108) + .09 * wave(t, 1479)));
  bed('verdant', t => .1 * noise() + .32 * wave(t + .0005 * wave(t, 23), 622) *
    Math.exp(-7 * (t * 1.25 % 1)) + .13 * wave(t, 185));
  bed('falls', t => (water() + .12 * noise()) * (.8 + .17 * wave(t, .75)), true);
  return layers;
}

export class FlightAudio {
  levels = [.72, .8, .38];
  voices = new Set();
  active = false;

  start() {
    if (!globalThis.AudioContext) return;
    if (!this.context) this.init();
    this.active = true;
    this.context.resume().catch(() => {});
    this.volume(...this.levels);
  }

  init() {
    const c = this.context = new AudioContext();
    const gain = (destination, value = 0) => {
      const node = c.createGain();
      node.gain.value = value;
      node.connect(destination);
      return node;
    };
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -7;
    limiter.knee.value = 5;
    limiter.ratio.value = 10;
    limiter.connect(c.destination);
    this.master = gain(limiter);
    this.fx = gain(this.master);
    this.music = gain(this.master);
    this.clips = effects(c);

    const loop = (buffer, destination) => {
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(destination);
      source.start();
      return source;
    };
    this.engine = gain(this.fx);
    this.wind = gain(this.fx);
    const air = c.createBuffer(1, RATE * 3, RATE);
    air.copyToChannel(sample(air.length, noiseSource()), 0);
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.connect(this.wind);
    loop(air, this.filter);
    // Seamless, harmonically related turbine tones with a slow beat.
    const core = c.createBuffer(1, RATE, RATE);
    const wave = core.getChannelData(0);
    for (let i = 0; i < wave.length; i++) {
      const p = TAU * i / RATE;
      wave[i] = .48 * Math.sin(p * 57) + .3 * Math.sin(p * 115) +
        .14 * Math.sin(p * 173) + .08 * Math.sin(p * 457);
    }
    this.turbine = loop(core, this.engine);
    loop(tracker(c), this.music);
    this.ambient = gain(this.fx, 1);
    this.layers = ambience(c, this.ambient, gain, loop);
  }

  volume(master, effects, music) {
    this.levels = [master, effects, music].map(unit);
    if (!this.context) return;
    const now = this.context.currentTime;
    smooth(this.master.gain, this.active ? this.levels[0] : 0, now, .01);
    smooth(this.fx.gain, this.levels[1], now);
    smooth(this.music.gain, this.levels[2], now);
  }

  update(speed, boosting, altitude, game, profile) {
    if (!this.active) return;
    const now = this.context.currentTime;
    const thrust = unit((profile?.speedAudio ?? 1) * speed / 620);
    const near = 1 - unit(altitude / 180);
    const lag = boosting ? .055 : .17;
    smooth(this.turbine.playbackRate, .74 + 1.37 * thrust + (boosting ? .23 : 0), now, lag);
    smooth(this.engine.gain, .105 + .125 * thrust, now, .05);
    smooth(this.filter.frequency, 320 + 970 * thrust + near * 670 + (boosting ? 1340 : 0), now, lag);
    smooth(this.wind.gain, .095 + .22 * thrust + near * (.08 + .15 * thrust) +
      (boosting ? .23 : 0), now, lag);
    const {mix, pan} = soundField(game, altitude);
    for (const name in this.layers) {
      const layer = this.layers[name];
      smooth(layer.level.gain, mix[name], now, .21);
      if (layer.pan) smooth(layer.pan.pan, pan[name], now, .1);
    }
  }

  cue(name) {
    if (!this.active || !this.clips[name] || this.voices.size >= 24) return;
    const voice = this.context.createBufferSource();
    voice.buffer = this.clips[name];
    voice.connect(this.fx);
    this.voices.add(voice);
    voice.onended = () => {
      voice.disconnect();
      this.voices.delete(voice);
    };
    voice.start();
  }

  pause() {
    if (!this.active) return;
    this.active = false;
    const now = this.context.currentTime;
    smooth(this.master.gain, 0, now, .006);
    smooth(this.engine.gain, 0, now, .006);
    smooth(this.wind.gain, 0, now, .006);
    for (const name in this.layers) smooth(this.layers[name].level.gain, 0, now, .006);
    for (const voice of this.voices) voice.stop(now + .04);
  }

  dispose() {
    this.active = false;
    this.voices.clear();
    this.context?.close().catch(() => {});
    this.context = this.master = this.music = this.fx = this.engine =
      this.wind = this.filter = this.turbine = this.clips = this.layers = this.ambient = null;
  }
}
