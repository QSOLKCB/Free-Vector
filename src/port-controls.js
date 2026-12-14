// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/OFFLINE-GAMES, VAGRANT_STARS/js/controller.js
// 2ccc87108316327ff19b622d62952114d555aee7
// Copyright 2026 QSOL–IMC / Trent Slade and contributors.
// Modified for Free-Vector. Dock controls only, raw stick thresholds instead
// of a deadzone dependency, native selects, and no simultaneous activation.
const BUTTONS = ['use', 'back', '', '', '', '', '', '', '', 'pause', '', '', 'up', 'down', 'left', 'right'];
export class PilotGamepad {
  constructor() { this.identity = ''; this.reset(); }
  reset() { this.armed = false; this.previous = new Set(); this.navHeld = 0; this.repeatAt = 0; }
  sample(pads = [], now = 0) {
    const out = {pressed: new Set(), nav: 0, horizontal: 0};
    const pad = Array.from(pads).find(p => p && p.connected !== false && p.mapping === 'standard');
    if (!pad) { this.identity = ''; this.reset(); return out; }
    const identity = `${pad.index}:${pad.id}`;
    if (identity !== this.identity) { this.identity = identity; this.reset(); }
    const value = i => { const b = pad.buttons[i]; return Number.isFinite(b?.value) ? Math.max(0, Math.min(1, b.value)) : Number(!!b?.pressed); };
    if (!this.armed) {
      this.armed = !pad.buttons.some((_, i) => value(i) > 0.1) && pad.axes.every(v => Math.abs(v) <= 0.18);
      return out;
    }
    const held = new Set(BUTTONS.filter((key, i) => key && value(i) > 0.5));
    out.pressed = new Set([...held].filter(k => !this.previous.has(k))); this.previous = held;
    const nav = held.has('down') || pad.axes[1] > 0.59 ? 1 : held.has('up') || pad.axes[1] < -0.59 ? -1 : 0;
    if (nav && (nav !== this.navHeld || now >= this.repeatAt)) { out.nav = nav; this.repeatAt = now + (nav !== this.navHeld ? 400 : 150); }
    this.navHeld = nav;
    out.horizontal = out.pressed.has('right') ? 1 : out.pressed.has('left') ? -1 : 0;
    return out;
  }
}

// Keep ordinary focusable controls. Every transaction goes through the same
// button as a pointer or keyboard action, once per fresh press.
export function stepMenu(sample, root, back) {
  if (sample.pressed.has('back') || sample.pressed.has('pause')) return back();
  if (!sample.nav && !sample.horizontal && !sample.pressed.has('use')) return;
  const items = [...root.querySelectorAll('button:enabled, select:enabled')].filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  if (!items.length) return;
  let at = items.indexOf(root.ownerDocument.activeElement);
  if (at < 0) at = Math.max(0, items.findIndex(e => e.matches('[aria-current="page"]')));
  if (sample.nav) at = (at + sample.nav + items.length) % items.length;
  const focus = items[at];
  focus.focus({preventScroll: true});
  focus.scrollIntoView({block:'nearest'});
  if (sample.horizontal && focus.matches('select')) {
    focus.selectedIndex = (focus.selectedIndex + sample.horizontal + focus.length) % focus.length;
    focus.dispatchEvent(new Event('change', {bubbles:true}));
  } else if (sample.horizontal) {
    const tabs = items.filter(e => e.hasAttribute('data-tab'));
    if (tabs.length) tabs[(tabs.findIndex(e => e.matches('[aria-current="page"]')) + sample.horizontal + tabs.length) % tabs.length].click();
  } else if (!sample.nav && sample.pressed.has('use') && focus.matches('button')) focus.click();
}

export function portControls(root, back) {
  const controller = new PilotGamepad();
  function poll(now) {
    frame = requestAnimationFrame(poll);
    if (root.inert || document.hidden || !document.hasFocus() || document.querySelector('dialog[open]')) return controller.reset();
    let pads;
    try { pads = navigator.getGamepads?.(); } catch { return controller.reset(); }
    stepMenu(controller.sample(pads, now), root, back);
  }
  let frame = requestAnimationFrame(poll);
  function key(e) {
    if (root.inert || root.hidden || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented) { e.preventDefault(); back(); }
    if (e.repeat && root.contains(e.target) && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  }
  // Clicking the relief or the backdrop can move focus to the page body.
  document.addEventListener('keydown', key);
  return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', key); };
}
