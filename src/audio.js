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
  // Three eight-bar variations share Redshift's chord changes and clock.
  // Wrap delayed notes back across the join, including the last bar.
  function variation(pattern) {
    const buffer = context.createBuffer(1, 8 * 16 * row, RATE);
    const track = buffer.getChannelData(0);
    for (let bar = 0; bar < roots.length; bar++) {
      const root = roots[bar], third = [30,35,25].includes(root) ? 3 : 4;
      pattern(root, third, (clip, step, level) => {
        const start = (bar * 16 + step) * row;
        for (let i=0; i<clip.length; i++) track[(start+i)%track.length] += level * clip[i];
      });
    }
    return buffer;
  }
  const horizon = variation((root, third, add) => {
    for (const interval of [0, third, 7]) add(tone(root+24+interval,16,'pad'), 0, .08);
    for (const step of [2,10]) {
      const bell = tone(root+36+(step===2 ? 7 : third),5,'lead');
      add(bell, step, .094);
      add(bell, step+3, .04);
    }
  });
  const warning = variation((root, third, add) => {
    for (const k of [0,2,6,8,10,14]) {
      add(tone(root+12+(k%8===6 ? 7 : 0), 1.6, 'bass'), k, .23);
      add(hat, k+1, .08);
    }
  });
  const pursuit = variation((root, third, add) => {
    for (const k of [0,4,8,12]) add(kick,k,.28);
    for (const k of [1,5,7,9,13,15]) {
      add(tone(root+24+(k%8===7 ? third : 7), .9, 'lead'), k, .13);
      add(snare,k,.07);
    }
  });
  // Fault Line shares the transport with Redshift. Pairs of struck, detuned
  // plates land on opposite sides of the bass pulse, with a staggered echo.
  const underside = variation((root, third, add) => {
    for (const k of [0,3,6,10,12]) add(tone(root,2,'bass'),k,.27);
    for (const k of [0,4,7,8,11]) add(kick,k,k%4 ? .14 : .31);
    for (const k of [2,6,10,14]) add(hat,k,.12);
    for (const [k,n] of [[1,7],[5,third],[8,0],[13,12]]) {
      const f=hz(root+24+n);
      const bell=sample(row*5, t=>Math.exp(-9*t)*Math.sin(TAU*f*t+
        2.8*Math.exp(-17*t)*Math.sin(TAU*f*2.71*t)));
      add(bell,k,.19);
      add(bell,k+3,.074);
    }
  });
  return {tracks:[song,horizon,warning,pursuit], underside};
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
  combatEffects(put, chime);
  radioBank(put);
  put('deflect', .45, t =>
    .41*Math.exp(-10*t)*Math.sin(TAU*(394*t-102*t*t)+1.6*Math.sin(TAU*42*t)));
  put('shield-burst', .29, t =>
    (.31*noise()+.32*Math.sin(TAU*(118*t+5*(1-Math.exp(-31*t))))) * Math.exp(-11*t));
  put('union-bolt', .23, t => .29 * Math.sin(TAU*(620*t+16*(1-Math.exp(-40*t)))) *
    (1+.45*Math.sin(TAU*157*t)) * Math.exp(-13*t));
  // Instrument returns and the short cracking transient are separate from
  // the bore motor. Keep the original effect and tracker sequences intact.
  chime('assay', [71, 83, 90], .065, .25);
  chime('oreCollect', [61, 69, 76, 85], .068, .26);
  put('oreCut', .48, t =>
    (.44*Math.sin(TAU*(86*t+5*(1-Math.exp(-53*t))))+.52*rumble())*Math.exp(-9*t)
    +(.22*noise()+.21*Math.sin(TAU*642*t))*Math.exp(-24*t));
  return clips;
}

// All combat clips are rendered once at startup. Keep a separate noise stream
// so the historical range and tracker still play their original samples.
function combatEffects(put, chime) {
  const noise = noiseSource();
  const sine = phase => Math.sin(TAU * phase);
  const decay = (time, speed) => Math.exp(-time * speed);
  // Integrate an exponential pitch slide in cycles to avoid phase jumps.
  const glide = (time, base, delta, speed) => base*time + delta*(1 - decay(time, speed))/speed;
  const filtered = rate => {
    let last = 0;
    return () => (last += rate * (noise() - last));
  };
  const low = filtered(.047), air = filtered(.22);

  // Orbital pulse heads. Keep their envelopes deterministic without
  // consuming samples from the original combat noise sequence.
  put('pulsar',.16,t=>(.27*sine(glide(t,288,970,42))+
    .25*sine(glide(t,432,1380,51)))*decay(t,24));
  put('daystar',.39,t=>(.34*sine(glide(t,177,740,27))+
    .24*sine(glide(t,67,104,9))+.08*sine(1890*t))*decay(t,11));

  // Slot 1 keeps the original Pulse Cannon. The Ion Blaster is a short,
  // bright FM chirp. Leave room between successive burst pulses.
  put('fire2', .105, t => (.36 * sine(glide(t, 460, 1420, 61) +
    .22 * sine(700*t) * decay(t, 50)) + .13 * noise()) * decay(t, 31));
  // Plasma has two detuned, descending carriers against a swelling bass note.
  put('fire3', .55, t => {
    const p = glide(t, 115, 700, 19);
    return (.29*sine(p) + .26*sine(p*1.027) + .28*sine(65*t) + .19*air()) * decay(t, 6.8);
  });
  // Fusion accelerates from a bass transient into a noisy plume.
  put('fire4', .65, t => .46*sine(glide(t, 53, 191, 49))*decay(t, 12) +
    (.78*air() + .19*sine(glide(t, 460, -355, 7))) * (1 - decay(t, 48))*decay(t, 6));
  // Hunter replies to the lock cue with a pair of whistles above its wake.
  put('fire5', .52, t => (.29*sine(glide(t, 1130, -730, 12)) +
    .21*sine(glide(t, 1710, -1350, 7)) + .48*air()) * decay(t, 8.4));
  // A second pressure beat marks the Shockwave Torpedo.
  put('fire6', .85, t => {
    const beat = s => (.4*sine(glide(s, 51, 265, 48)) + .28*sine(106*s) + .5*low()) * decay(s, 7);
    return beat(t) + (t < .142 ? 0 : .77*beat(t - .142));
  });
  // Singularity slides a stack of detuned octaves into a beating chord.
  put('fire7', 1.08, t => {
    const p = glide(t, 46, 450, 10);
    return (.24*sine(p) + .2*sine(2.06*p) + .18*sine(4.1*p) + .15*sine(8*p)
      + .4*low()) * (.82 + .18*sine(14*t)) * decay(t, 3);
  });

  // A short metallic note means registered damage. An obstruction gives
  // only a soft hiss, never a confirmation note.
  const rings = [1374, 2140, 817, 466, 1232, 318, 672];
  for (let i = 0; i < rings.length; ++i) {
    const f = rings[i];
    put('hit'+(i+1), i < 2 ? .15 : .34, t =>
      (.46*sine(f*t) + .27*sine(1.48*f*t) + .19*noise())*decay(t, i < 2 ? 26 : 13));
  }
  put('miss', .23, t => (.24*air() + .22*low())*decay(t, 17));
  put('blast', .72, t => (.48*sine(glide(t, 56, 194, 36)) + 1.24*low() +
    .33*noise()*decay(t, 16)) * decay(t, 6));
  put('rupture', 1.56, t => .45*sine(glide(t, 40, 247, 31))*decay(t, 8)
    + (1.48*low() + .58*air()*decay(t, 5)) * decay(t, 2.6) * (.82+.18*sine(8*t)));
  put('collapse', 1.28, t => (1.42*low() + .31*sine(glide(t, 55, 425, 35))
    + .24*sine(174*t + .38*sine(213*t))*decay(t, 4)) * decay(t, 3.9));
  put('shatter', 1.06, t => (.39*sine(641*t) + .21*sine(1682*t) +
    .17*sine(2356*t) + .88*air()) * decay(t, 6) + low()*decay(t, 4));

  // Pickup motifs use the soundtrack's F# minor palette.
  chime('lock', [90, 90], .048, .22);
  chime('pickup-weapon', [61, 66, 73, 78], .084, .34);
  chime('pickup-ammo', [73, 73, 78], .05, .30);
  chime('pickup-shield', [66, 69, 73], .115, .33);
  chime('pickup-fuel', [54, 61, 66], .064, .37);
  chime('pickup-guard', [73, 78, 85, 90], .11, .32);
  chime('pickup-power', [66, 78, 69, 81, 73, 85], .057, .32);

  // A short falling rasp for a hostile bolt. Seekers announce themselves
  // with two rising sweeps over a longer, filtered exhaust sound.
  put('incoming-bolt', .29, t => {
    const p = glide(t, 242, 1430, 21);
    return (.36*sine(p + .31*sine(185*t)) + .19*sine(1.47*p) + .18*air()) * decay(t, 14);
  });
  put('incoming-seeker', .70, t => {
    const rise = u => sine(glide(u, 1280, -935, 7)) * decay(u, 8);
    return .33*rise(t) + (t < .16 ? 0 : .29*rise(t-.16)) + .62*air()*decay(t, 4.8);
  });

  // Six Shipyard voices generated once, shared by all volleys and echoes.
  put('fire8', .23, t => (.36*sine(760*t)+.28*sine(1139*t)+.29*air())*decay(t,18));
  put('fire9', .26, t => (.52*sine(glide(t,1720,-1390,19))+.22*sine(2640*t))*decay(t,15));
  put('fire10', .42, t => (.51*sine(258*t+.62*sine(176*t))+.24*air())*decay(t,10));
  put('fire11', .57, t => {
    const chirp = u => u<0 ? 0 : .46*sine(glide(u,880,-720,17))*decay(u,17);
    return chirp(t)+chirp(t-.07)+chirp(t-.14)+.32*air()*decay(t,5);
  });
  put('fire12', .89, t => (.44*sine(glide(t,60,562,24))+.25*sine(91*t)+.4*low())*decay(t,4));
  put('fire13', .68, t => {
    const tone = u => u<0 ? 0 : (.47*sine(740*u)+.27*sine(1110*u))*decay(u,12);
    return tone(t)+.72*tone(t-.11)+.48*tone(t-.22);
  });
  [1720,2410,586,970,248,1190].forEach((f,i)=>
    put('hit'+(8+i),.28,t=>(.47*sine(f*t)+.21*sine(1.51*f*t)+.14*noise())*decay(t,16)));
  chime('counter',[85,73,78],.065,.24);
}

// Short, synthetic radio calls. Each voiced phone excites three resonances
// once per glottal period. Slide the resonances into the next phone to make
// diphthongs. Bursts and fricatives use a separate deterministic noise stream.
// The complete dialogue is subtitled, even with the effects bus muted.
function radioBank(put) {
  const phones = {
    m:[250,1050,2100,.63], n:[275,1660,2480,.62], ng:[280,1250,2300,.62],
    a:[760,1200,2680], ae:[730,1700,2540], eh:[550,1920,2610],
    i:[290,2270,2890], ih:[400,2020,2520], u:[315,905,2180],
    uh:[560,1300,2300], oo:[425,1110,2300], aw:[525,870,2410],
    w:[280,610,2030,.8], y:[300,2390,3100,.85],
    r:[415,1190,1430], l:[325,1140,2780,.78],
    b:[270,910,2340,.35], d:[320,1700,2500,.4], g:[300,1180,2060,.37],
  };
  const hiss = {s:.19, sh:.15, th:.06, f:.10, v:.082, h:.06, k:.28, t:.29};
  const phrases = {
    // Mara
    mayday:[196,'m90 eh130 i100 d55 eh180 i130'],
    thanks:[183,'th110 ae180 ng75 k42 _24 y75 u220'],
    clear:[180,'k47 l95 i180 r165'],
    // Kite
    station:[143,'a108 n86 _48 s120 t37 eh114 i77 sh95 uh62 n110'],
    break:[159,'b65 r92 eh162 i100 _68 k52'],
    contact:[160,'k45 a116 n74 _42 t40 ae174 _51 k28 t36'],
    // Vale
    hunt:[117,'g53 oo122 d70 _44 h67 uh151 n66 t45 ih80 ng135'],
    signal:[122,'s96 ih98 g75 n78 uh65 l86 _62 f75 a150 oo64 n70 d59'],
    warning:[127,'w90 aw179 r80 n78 ih71 ng125'],
    // Facility PA
    lockdown:[103,'l70 a151 k55 _51 d42 a135 oo91 n139'],
    evacuate:[111,'i76 v68 ae108 k63 y70 u118 eh109 i71 t76'],
  };
  const noise = noiseSource();
  for (const [id,[pitch,score]] of Object.entries(phrases)) {
    let end=0, index=0, pulse=0, last=0, low=0;
    const line = ('_85 '+score+' _74').split(' ').map(part => {
      const [,phone,duration]=part.match(/^([a-z_]+)(\d+)$/);
      const start=end;
      end+=Number(duration)*RATE/1000;
      return {phone,start,end};
    });
    put('radio-'+id, end/RATE, (time, i) => {
      if (i>=line[index].end) index++;
      const {phone,start,end:stop}=line[index];
      const v=noise(), high=v-last;
      last=v;
      low+=.24*(v-low);
      const age=(i-start)/RATE, tail=(stop-i)/RATE;
      if (!index || index===line.length-1) {
        // Open with a carrier pip and close with a short squelch tail.
        return (.19*low + (index ? 0 : .135*Math.sin(TAU*1320*time)))*
          Math.min(1,120*tail)*Math.exp(-20*age);
      }
      const shape=phones[phone];
      if (!shape) {
        const source=phone==='s' ? high : phone==='sh' ? v : 2.7*low;
        const decay=phone==='k'||phone==='t' ? Math.exp(-54*age) : 1;
        return (hiss[phone]??0)*source*decay*Math.min(1,200*age,180*tail);
      }
      // Falling inflection with slight pitch movement between syllables.
      const f=pitch*(1.09-.22*i/end+.055*Math.sin(18*time));
      pulse+=1/RATE;
      if (pulse>=1/f) pulse-=1/f;
      const next=phones[line[index+1].phone];
      const blend=next ? unit(1-tail/.042) : 0;
      const ring = (j,width) => {
        const centre=shape[j]+(next ? blend*(next[j]-shape[j]) : 0);
        return Math.sin(TAU*centre*pulse)*Math.exp(-width*pulse);
      };
      const edge=Math.min(1, phones[line[index-1].phone] ? 1 : age*105, next ? 1 : tail*95);
      const vocal=(.43*ring(0,375)+.28*ring(1,480)+.15*ring(2,640))*(shape[3]??1);
      return Math.tanh(1.65*vocal)*edge*.79+.022*low;
    });
  }
}

export function combatClip(name, event) {
  const id = event?.weapon;
  if (name === 'radio') return 'radio-'+event.code;
  if (name === 'hit' && event.ally) return 'shield-burst';
  if (name === 'incoming' && event.ally) return 'union-bolt';
  if (name === 'incoming') return event.kind === 'seeker' ? 'incoming-seeker' : 'incoming-bolt';
  if (name === 'pickup') return 'pickup-' + event.kind;
  if (name === 'destroy') {
    switch (event?.kind) {
      case 'fuel': case 'power': return 'rupture';
      case 'crystal': return 'shatter';
      case 'drone': return 'destroy';
      default: return 'collapse';
    }
  }
  if (name === 'hit') return id ? 'hit' + id : 'hit';
  if (name === 'fire' && id === 1 && event.emitter) return event.emitter;
  if (name === 'fire' && id !== 1) return name + id;
  return name;
}

// Sample the listener pose at event time. Project onto the Kestrel's
// starboard axis, including roll, with a soft centre near the cockpit.
export function combatPosition(game, point) {
  const [x,y,z] = game.pos;
  const [qx,qy,qz,qw] = game.q;
  const dx = point[0]-x, dy = point[1]-y, dz = point[2]-z;
  const distance = Math.hypot(dx,dy,dz);
  const right = (1-2*(qy*qy+qz*qz))*dx + 2*(qx*qy+qz*qw)*dy + 2*(qx*qz-qy*qw)*dz;
  return {pan: .92 * right / Math.max(45, distance), level: 1 / (1 + (distance / 1640)**2)};
}

// Continuous beds change level as the pilot flies. Spatial layers also pan
// towards the strongest nearby emitter of the same type. No nodes per site.
const emitters = {
  vent: 'ash', mine: 'iron', power: 'iron', fuel: 'iron', falls: 'falls'
};
// Revoice the same six loops on the carrier worlds. Each has a two-part
// bed and a playback ratio. Terrain emitters can still rise above the bed.
const frontiers={
  iskra:     {rate:1.25,  bed:{rift:.084, glass:.047}},
  vesper:    {rate:.75,   bed:{glass:.104, iron:.029}},
  aurelia:   {rate:1.125, bed:{rift:.051, iron:.074}},
  pelagos:   {rate:.938,  bed:{falls:.125, verdant:.044}},
  brimstone: {rate:.875,  bed:{ash:.134, rift:.036}},
  noctis:    {rate:.625,  bed:{verdant:.033, glass:.091}}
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
  const bed=frontiers[game.worldId]?.bed;
  mix[region] = (.025 + .09 * (1 - unit(altitude / 600))) * (bed ? .38 : 1);
  if(bed){
    const level=(1-.74*unit(y/6000))*(.62+.38*(1-unit(altitude/1200)));
    for(const layer in bed)mix[layer]+=level*bed[layer];
    if(game.career?.thermal)mix.ash+=.12;
  }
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
    const source=loop(clip, level);
    layers[name] = {level, pan, source};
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

// Mix levels [original, slow chords, syncopated pulse, pursuit percussion].
// Every combination shares one transport, including across a pause or retry.
const arrangements = {
  original:    [1, 0, 0, 0],
  title:       [.85, .68, 0, 0],
  exploration: [.33, .9, 0, 0],
  tension:     [.55, .32, .8, 0],
  combat:      [.93, 0, .37, .84],
  recovery:    [.12, 1, 0, 0],
  tunnel:      [.06, .5, 0, .1],
  chamber:     [.28, .1, .33, .51],
  escape:      [.42, .1, .76, .82],
};

function trafficEngines(context, output, gain, loop) {
  const motors={};
  for (const side of ['union','dominion']) {
    const clip=context.createBuffer(1,RATE,RATE);
    const data=clip.getChannelData(0);
    for (let i=0; i<data.length; i++) {
      const phase=TAU*i/RATE;
      data[i]=side==='union' ? .52*Math.sin(85*phase)+.21*Math.sin(171*phase)+.18*Math.sin(341*phase)
        : .49*Math.sin(137*phase+.9*Math.sin(29*phase))+.29*Math.sin(206*phase)+.18*Math.sin(411*phase);
    }
    const pan=context.createStereoPanner();
    pan.connect(output);
    const level=gain(pan);
    motors[side]={level,pan,source:loop(clip,level)};
  }
  return motors;
}

// Bound the mix to one passing engine per side, irrespective of fleet size.
// Listen to committed positions only. Stereo follows the Kestrel's roll.
export function passingEngine(game, side) {
  const result={pan:0, level:0, rate:1};
  const c=game?.combat;
  if (!game?.living || !c) return result;
  function scan(craft) {
    for (const t of craft??[]) {
      if (!t.air || t.hp===0 || t.arrived) continue;
      const [x,y,z]=t.pos;
      const dx=x-game.pos[0], dy=y-game.pos[1], dz=z-game.pos[2];
      const distance=Math.hypot(dx,dy,dz);
      const level=.21*unit(1-distance/1160)**2;
      if (level<=result.level) continue;
      const [vx,vy,vz]=t.vel;
      const radial=(dx*vx+dy*vy+dz*vz)/Math.max(distance,1);
      const base=({guardian:.6,heavy:.78,cargo:.55,scout:1.42})[t.kind]??1;
      result.rate=base*(.89+.31*unit((400-radial)/800));
      result.pan=combatPosition(game,t.pos).pan;
      result.level=level;
    }
  }
  if (side==='union') { scan(c.allies); scan(c.freighters); }
  else scan(c.objects);
  return result;
}

// Room effects are made once per context, on the first Underworld sortie.
// A finite synthetic stereo response yields a hard first reflection then
// a diffuse tail. No feedback path and no emitter allocated per doorway.
function roomAcoustics(a) {
  const c=a.context, noise=noiseSource();
  const bus=(output)=>{
    const n=c.createGain();
    n.gain.value=0;
    n.connect(output);
    return n;
  };
  const impulse=c.createBuffer(2,Math.round(c.sampleRate*.85),c.sampleRate);
  for (let channel=0;channel<2;channel++){
    const data=impulse.getChannelData(channel);
    for(let i=0;i<data.length;i++){
      const t=i/c.sampleRate;
      if(t>.061)data[i]=noise()*.019*Math.exp(-7*(t-.061));
    }
    for(const [time,level] of [[.036,.53],[.091,.36],[.174,.22],[.25,.11]])
      data[Math.floor((time+channel*.007)*c.sampleRate)]+=level;
  }
  const convolver=c.createConvolver(), damp=c.createBiquadFilter();
  convolver.normalize=false;
  convolver.buffer=impulse;
  damp.type='lowpass';
  damp.frequency.value=4300;
  const send=bus(damp), wet=bus(a.fx);
  a.engine.connect(send);
  damp.connect(convolver).connect(wet);

  function layer(clip,output,start=0){
    const level=bus(output);
    const source=c.createBufferSource();
    source.loop=true;
    source.buffer=clip;
    source.connect(level);
    source.start(start,Math.max(0,c.currentTime-start)%clip.duration);
    return level;
  }
  const stem=layer(a.underside,a.score,a.downbeat);
  const bed=(destination,wave)=>{
    const clip=c.createBuffer(1,4*RATE,RATE);
    clip.copyToChannel(sample(clip.length,wave),0);
    return layer(clip,destination);
  };
  const pan=c.createStereoPanner();
  pan.connect(a.ambient);
  let low=0;
  const reactor=bed(pan,t=>{
    low+=.02*(noise()-low);
    return (.33*Math.sin(TAU*55*t)+.19*Math.sin(TAU*110.25*t)+low)*
      (.75+.25*Math.sin(TAU*t*1.5));
  });
  // Slow rising siren over a shorter, alternating two-note machinery bell.
  const siren=bed(a.fx,t=>.42*Math.sin(TAU*(490*t-24*Math.cos(TAU*t)))*
    (.55-.45*Math.cos(TAU*t)));
  const bell=bed(a.fx,t=>.6*Math.sin(TAU*(t%.5)*(t%1<.5?640:848))*Math.exp(-10*(t%.5)));
  return {stem,send,wet,reactor,pan,siren,bell};
}

export function acousticZone(game){
  const u=game?.under;
  if(!u?.inside) return null;
  const f=u.facilities[u.near];
  const source=combatPosition(game,f.nodes.arena);
  return {
    scene:u.alarm?'escape':game.living.music==='combat'?'chamber':'tunnel',
    space:['arena','hub','secret'].includes(u.node),
    strength:source.level,pan:source.pan,region:f.id
  };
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

    const loop = (buffer, destination, at=0) => {
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(destination);
      source.start(at);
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
    const {tracks,underside} = tracker(c);
    this.underside=underside;
    const downbeat = this.downbeat = c.currentTime + .035;
    this.score = gain(this.music,1);
    this.stems = tracks.map((clip,i) => {
      const level = gain(this.score,i===0 ? 1 : 0);
      loop(clip,level,downbeat);
      return level;
    });
    this.scene='original';
    this.motors=trafficEngines(c,this.fx,gain,loop);
    this.ambient = gain(this.master);
    this.radio = gain(this.master);
    this.layers = ambience(c, this.ambient, gain, loop);
    this.ambientRate=1;
  }

  arrange(name) {
    if (this.scene===name) return;
    this.scene=name;
    arrangements[name].forEach((v,i) =>
      smooth(this.stems[i].gain,v,this.context.currentTime,name==='combat' ? .09 : .33));
  }

  title() {
    // A quick return from a result can beat the delayed result fade.
    if (this.active && this.scene!=='title') this.pause();
    this.start();
    if (this.active) this.arrange('title');
  }

  volume(master, effects, music, radio = effects, environment = effects) {
    this.levels = [master, effects, music, radio, environment].map(unit);
    if (!this.context) return;
    const now = this.context.currentTime;
    smooth(this.master.gain, this.active ? this.levels[0] : 0, now, .01);
    smooth(this.fx.gain, this.levels[1], now);
    smooth(this.music.gain, this.levels[2], now);
    smooth(this.radio.gain, this.levels[3], now);
    smooth(this.ambient.gain, this.levels[4], now);
  }

  update(speed, boosting, altitude, game, profile, windLevel = 1) {
    if (!this.active) return;
    const now = this.context.currentTime;
    const zone=acousticZone(game);
    this.arrange(zone?.scene ?? game?.living?.music ?? 'original');
    if(game?.under && !this.room) this.room=roomAcoustics(this);
    if(this.room){
      const r=this.room;
      smooth(r.stem.gain,zone ? .96 : 0,now,.23);
      smooth(r.send.gain,zone ? 1 : 0,now,.066);
      smooth(r.wet.gain,zone ? (zone.space ? .52 : .33) : 0,now,.14);
      smooth(r.reactor.gain,zone ? .34*zone.strength : 0,now,.12);
      smooth(r.pan.pan,zone?.pan??0,now,.08);
      smooth(r.siren.gain,game?.under?.alarm&&game.status==='flying' ? .38 : 0,now,.06);
      smooth(r.bell.gain,game?.under?.warning&&game.status==='flying' ? .32 : 0,now,.045);
    }
    for (const side in this.motors) {
      const motor=this.motors[side];
      const {level, pan, rate}=passingEngine(game,side);
      smooth(motor.source.playbackRate,rate,now,.08);
      smooth(motor.pan.pan,pan,now,.06);
      smooth(motor.level.gain,level,now,.08);
    }
    const thrust = unit((profile?.speedAudio ?? 1) * speed / 620);
    const near = 1 - unit(altitude / 180);
    const thin=game?.orbit?unit((game.pos[1]-9200)/5900):0;
    const vacuum=thin*thin*(3-2*thin);
    const lag = boosting ? .055 : .17;
    smooth(this.turbine.playbackRate, .74 + 1.37 * thrust + (boosting ? .23 : 0) - .22*vacuum, now, lag);
    smooth(this.engine.gain, .105 + .125 * thrust, now, .05);
    smooth(this.filter.frequency, 320 + 970 * thrust + near * 670 + (boosting ? 1340 : 0), now, lag);
    smooth(this.wind.gain, windLevel * (1-vacuum) * (zone ? .34 : 1) * (.095 + .22 * thrust + near * (.08 + .15 * thrust) +
      (boosting ? .23 : 0)), now, lag);
    const {mix, pan} = soundField(game, altitude);
    if(zone){
      for(const name in mix)mix[name]*=.12;
      mix.iron+=zone.region==='iron'||zone.region==='rift' ? .31 : .13;
      if(zone.region==='ash')mix.ash+=.48;
      if(zone.region==='glass')mix.glass+=.32;
      if(zone.region==='verdant')mix.falls+=.32;
    }
    // Reuse the six local beds for a filtered cabin tone and suspended
    // chimes. Their transport keeps running across repeated re-entries.
    if(vacuum){
      for(const name in mix)mix[name]*=1-vacuum;
      mix.glass+=.44*vacuum;
      mix.rift+=.12*vacuum;
      mix.ash+=.13*vacuum;
    }
    // The pilot hears the hull-mounted cutter, even in vacuum. No extra
    // transport or unbounded queue of cue voices while holding a control.
    const work=game?.prospect;
    if(work?.mode==='cut'&&work.beam){
      mix.iron+=.56;
      pan.iron=0;
    }else if(work?.mode==='scan')mix.glass+=.29;
    else if(work?.mode==='collect')mix.iron+=.22;
    const rate=(frontiers[game?.worldId]?.rate??1)*(1-.31*vacuum);
    for (const name in this.layers) {
      const layer = this.layers[name];
      if(this.ambientRate!==rate)smooth(layer.source.playbackRate,rate,now,.23);
      smooth(layer.level.gain, mix[name], now, .21);
      if (layer.pan) smooth(layer.pan.pan, pan[name], now, .1);
    }
    this.ambientRate=rate;
  }

  cue(name, event, game) {
    if (!this.active) return;
    const combat = game?.combat && event;
    const clip = this.clips[combat ? combatClip(name, event) : name];
    if (!clip) return;
    // Incoming cues can use two reserved slots during a crowded cascade.
    // Preserve room for an impact or pickup and the result.
    const background=combat && (event.ally || name==='incoming' && event.target && event.target!=='player');
    const cap = !combat || name==='won' || name==='lost' ? 24 :
      background && name!=='destroy' ? 16 :
      name==='radio' || name==='destroy' || name==='pickup' || name==='impact' ? 23 :
      name==='incoming' ? 22 : 20;
    if (this.voices.size >= cap) return;
    const c = this.context;
    const voice = c.createBufferSource();
    voice.buffer = clip;
    let gain, panner;
    if (combat && ['hit','miss','destroy','blast','incoming','deflect'].includes(name)) {
      const {pan, level} = combatPosition(game, event.pos);
      gain = c.createGain();
      gain.gain.value = background ? .58 * level : level;
      panner = c.createStereoPanner();
      panner.pan.value = pan;
      voice.connect(gain).connect(panner).connect(this.fx);
    } else voice.connect(name==='radio' && this.radio || this.fx);
    if (game?.under?.inside && this.room && (panner || name==='fire' || name==='impact'))
      (panner || voice).connect(this.room.send);
    if (name==='radio') {
      this.transmission?.stop();
      this.transmission=voice;
      if (this.score) smooth(this.score.gain,.46,c.currentTime,.04);
    }
    this.voices.add(voice);
    voice.onended = () => {
      voice.disconnect();
      gain?.disconnect();
      panner?.disconnect();
      this.voices.delete(voice);
      if (this.transmission===voice) {
        this.transmission=null;
        if (this.score) smooth(this.score.gain,1,c.currentTime,.19);
      }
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
    for (const side in this.motors) smooth(this.motors[side].level.gain,0,now,.006);
    if(this.room)for(const name of ['stem','send','wet','reactor','siren','bell'])
      smooth(this.room[name].gain,0,now,.006);
    this.transmission=null;
    if (this.score) smooth(this.score.gain,1,now,.08);
    for (const voice of this.voices) voice.stop(now + .04);
  }

  dispose() {
    this.active = false;
    this.voices.clear();
    this.underside=this.room=this.radio=null;
    this.transmission=this.motors=this.stems=this.score=null;
    this.context?.close().catch(() => {});
    this.context = this.master = this.music = this.fx = this.engine =
      this.wind = this.filter = this.turbine = this.clips = this.layers = this.ambient = null;
  }
}
