// A profile is immutable for one sortie. The explicit query switch only opens
// the editor. Parameters never come from the URL or shared player preferences.
export const labEnabled = new URLSearchParams(globalThis.location?.search).get('lab') === '1';

// Label, reference, minimum, maximum and editor step. The throttle interval
// always contains launch speed and keeps the entire trial inside 65–620 m/s.
const groups = {
  'Steering · stick and keys': {
    pitchRamp: ['Pitch ramp /s', 10, 2, 30, .5],
    yawRamp: ['Yaw ramp /s', 10, 2, 30, .5],
    rollRamp: ['Roll ramp /s', 10, 2, 30, .5],
    pitchRate: ['Pitch rad/s', 2, .5, 4, .1],
    yawRate: ['Yaw rad/s', 1.8, .5, 4, .1],
    rollRate: ['Roll rad/s', 3.4, .5, 6, .1],
    level: ['Enable roll assistance', false]
  },
  'Propulsion': {
    min: ['Minimum m/s', 65, 65, 145, 5],
    max: ['Full throttle m/s', 330, 180, 330, 5],
    boost: ['Boost m/s', 620, 350, 620, 5],
    acceleration: ['Acceleration m/s²', 175, 50, 350, 5],
    braking: ['Braking m/s²', 235, 50, 450, 5],
    ignition: ['Boost acceleration m/s²', 440, 100, 600, 5]
  },
  'Camera and effects': {
    fov: ['Vertical view °', 62, 48, 95, 1],
    chase: ['Chase offset m', 30, 20, 65, 1],
    damping: ['Camera lag s', 0, 0, .5, .01],
    glow: ['Allow engine glow', true],
    speedFx: ['Boost view multiplier', 1, 0, 2, .1],
    speedAudio: ['Speed audio multiplier', 1, 0, 2, .1]
  }
};
const fields = Object.assign({}, ...Object.values(groups));
const keys = Object.keys(fields);
export const REFERENCE = Object.freeze(Object.fromEntries(keys.map(k => [k, fields[k][1]])));
const format = 'free-vector.lab.v1';
let next = REFERENCE;
export const currentProfile = () => next;

// Never merge untrusted fields into the live game or fill partial profiles
// with today's defaults. Stable key order also makes byte comparisons useful.
export function validateProfile(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== keys.length) throw Error('Expected a complete lab profile');
  const result = {};
  for (const key of keys) {
    const [label, def, lo, hi, step] = fields[key];
    const value = data[key];
    const valid = typeof def === 'boolean' ? typeof value === 'boolean'
      : Number.isFinite(value) && lo <= value && value <= hi &&
        Math.abs(Math.round((value - lo) / step) * step + lo - value) < 1e-9;
    if (!Object.hasOwn(data, key) || !valid) throw Error('Invalid field · ' + label);
    result[key] = value;
  }
  return Object.freeze(result);
}

export function exportProfile(data) {
  return JSON.stringify({format, profile: validateProfile(data)}, null, 2) + '\n';
}

export function importProfile(text) {
  if (typeof text !== 'string' || text.length > 4096) throw Error('Invalid profile size');
  const data = JSON.parse(text);
  if (data?.format !== format || Object.keys(data).length !== 2) throw Error('Unknown lab format');
  return validateProfile(data.profile);
}

// Identical input schedule for the reference and the trial, no live game state.
// Inject the simulation functions here so gameplay never imports a runner.
export function compareProfiles(createGame, step, trial, seed = 49619) {
  if (!Number.isInteger(seed) || (seed >>> 0) !== seed) throw Error('Expected an unsigned 32-bit seed');
  const runs = [
    [150, { throttle: 1 }], [32, { pitch: .45 }], [35, { yaw: .24 }],
    [50, { roll: .65 }], [180, { boost: true }], [240, { throttle: -1 }]
  ];
  function fly(profile) {
    const g = createGame(seed, 'free', { profile, start: 'rift' });
    const samples = [];
    for (const [ticks, input] of runs) {
      for (let i = 0; i < ticks && g.status === 'flying'; i++) step(g, input);
      samples.push({tick: g.tick, pos: g.pos.slice(), q: g.q.slice(), speed: g.speed,
        shield: g.shield, status: g.status, reason: g.reason});
      if (g.status !== 'flying') break;
    }
    return {profile, samples};
  }
  return {format: 'free-vector.lab-comparison.v1', seed, mode: 'free', start: 'rift',
    runs, reference: fly(REFERENCE), trial: fly(validateProfile(trial))};
}

// A modal isolates Escape from flight controls. The draft belongs to this
// invocation and is discarded on cancel. No permanent global handlers.
export function showLab() {
  if (!labEnabled || document.getElementById('flight-lab')) return;
  const make = (tag, parent, text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  const dialog = make('dialog', document.body);
  dialog.id = 'flight-lab';
  dialog.className = 'panel';
  dialog.style.width = 'min(920px, 94vw)';
  make('style', dialog, `
    #flight-lab::backdrop{background:#020c15c9}
    #flight-lab form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(238px,100%),1fr));gap:20px}
    #flight-lab label{display:flex;justify-content:space-between;align-items:center;gap:6px;min-height:40px;color:#d8e7ed;border-bottom:1px solid #7897a329;font-size:14px}
    #flight-lab input[type=number]{width:74px;background:#08141c;color:var(--ice);border:1px solid #4b6272;padding:6px;font:bold 13px monospace}
    #flight-lab .lab-buttons{display:flex;flex-wrap:wrap;gap:8px}
    #flight-lab button{flex:auto;font-size:12px;padding:0 14px}
    #flight-lab p{line-height:1.5;color:#d8e7ed}
    #flight-lab [role=status]{color:var(--ice);font:13px monospace;min-height:2em}
  `);
  make('small', dialog, 'Development  /  Kestrel 07');
  make('h2', dialog, 'Flight laboratory');
  make('p', dialog, 'Tune the next launch or restart. This session only. Mouse sensitivity and accessibility controls remain in Settings.');
  const form = make('form', dialog);
  form.onsubmit = e => e.preventDefault();
  const controls = {};
  for (const [heading, entries] of Object.entries(groups)) {
    const column = make('div', form);
    make('small', column, heading);
    for (const [key, [label, def, min, max, step]] of Object.entries(entries)) {
      const el = make('input', make('label', column, label));
      el.name = key;
      if (typeof def === 'boolean') el.type = 'checkbox';
      else Object.assign(el, {type: 'number', min, max, step, required: true});
      controls[key] = el;
    }
  }
  const status = make('p', dialog);
  status.setAttribute('role', 'status');
  const controlsRow = make('div', dialog);
  controlsRow.className = 'lab-buttons';
  const action = (label, fn) => {
    const button = make('button', controlsRow, label);
    button.onclick = async () => {
      try { await fn(); } catch (err) { status.textContent = err.message; }
    };
    return button;
  };
  const fill = (profile, message) => {
    for (const key of keys) {
      const el = controls[key];
      if (el.type === 'checkbox') el.checked = profile[key];
      else el.value = profile[key];
    }
    status.textContent = message;
  };
  const read = () => {
    if (!form.reportValidity()) throw Error('Resolve the indicated value first.');
    return validateProfile(Object.fromEntries(keys.map(k => {
      const el = controls[k];
      return [k, el.type === 'checkbox' ? el.checked : el.valueAsNumber];
    })));
  };
  form.oninput = () => { status.textContent = 'Draft · apply to use on the next flight.'; };
  const pick = make('input', dialog);
  Object.assign(pick, {type: 'file', accept: '.json,application/json', hidden: true});
  pick.onchange = async () => {
    const file = pick.files[0];
    if (!file) return;
    try {
      if (file.size > 4096) throw Error('Profile exceeds 4 KiB');
      fill(importProfile(await file.text()), 'Imported draft · apply to use on the next flight.');
    } catch (err) { status.textContent = 'Import failed · ' + err.message; }
    pick.value = '';
  };
  action('FV-001 reference', () => fill(REFERENCE, 'First Flight defaults · apply to use on the next flight.'));
  action('Import JSON', () => pick.click());
  action('Export JSON', () => {
    const payload = new Blob([exportProfile(read())], {type: 'application/json'});
    const a = make('a', dialog);
    const url = a.href = URL.createObjectURL(payload);
    a.download = 'Kestrel-07-profile.json';
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Draft exported. Applying it is a separate step.';
  });
  action('Cancel', () => dialog.close());
  action('Apply', () => { next = read(); dialog.close(); }).className = 'primary';
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => dialog.remove();
  fill(next, keys.every(key => next[key] === REFERENCE[key])
    ? 'FV-001 reference selected.' : 'Custom profile selected.');
  dialog.showModal();
}
