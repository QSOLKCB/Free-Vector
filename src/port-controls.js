// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/OFFLINE-GAMES, VAGRANT_STARS/js/controller.js
// 2ccc87108316327ff19b622d62952114d555aee7
// Copyright 2026 QSOL–IMC / Trent Slade and contributors.
// Modified for Free-Vector. Retain the historical standard-pad sampler
// for compatibility checks. The game polls its shared input source in main.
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

function change(field) {
  // Settings use input, while route/market selectors use change. Do not
  // forward an event into a detached control after a handler rebuilt its UI.
  field.dispatchEvent(new Event('input',{bubbles:true}));
  if (field.isConnected !== false) field.dispatchEvent(new Event('change',{bubbles:true}));
}

function adjust(field, direction) {
  if (field.matches('select')) {
    for (let i=1; i<field.length; ++i) {
      const next=(field.selectedIndex+i*direction+field.length)%field.length;
      if (field.options?.[next]?.matches(':disabled')) continue;
      field.selectedIndex=next;
      change(field);
      break;
    }
  } else if (field.type==='number' || field.type==='range') {
    const before=field.value;
    if (field.step==='any') return;
    if (direction>0) field.stepUp();
    else field.stepDown();
    if (before!==field.value) change(field);
  } else if (field.type==='checkbox') {
    if (field.checked!==(direction>0)) field.click();
  } else if (field.matches('.pd-journal')) {
    field.scrollTop+=direction*field.clientHeight*.8;
  } else return false;
  return true;
}

// Keep ordinary focusable controls. Every transaction goes through the same
// button as a pointer or keyboard action, once per fresh press.
export function stepMenu(sample, root, back) {
  if (!root || root.inert || root.hidden) return;
  const {pressed,nav,horizontal}=sample;
  const tabsBy=Number(pressed.has('tabRight'))-Number(pressed.has('tabLeft'));
  const close=pressed.has('back')||pressed.has('pause');
  if (!nav&&!horizontal&&!close&&!tabsBy&&!pressed.has('use')) return;
  const doc=root.ownerDocument;
  const modal=doc.querySelector?.('dialog[open]');
  if (modal && modal!==root) return;
  if (close) return back();

  const controls='button:enabled, select:enabled, input:enabled:is([type=range],[type=checkbox],[type=number]), .pd-journal';
  const items=[...root.querySelectorAll(controls)].filter(e=>e.getClientRects().length&&!e.closest('[hidden],[inert]'));
  if (!items.length) return;
  const active=e=>e.matches('[aria-current="page"]')||e.matches('.active');
  let at=items.indexOf(doc.activeElement);
  const hadFocus=at>=0;
  if (!hadFocus) at=Math.max(0,items.findIndex(active));
  if (nav) at=(at+nav+items.length)%items.length;
  const focus=items[at];
  focus.focus({preventScroll:true});
  focus.scrollIntoView({block:'nearest',inline:'nearest'});
  if (nav || focus.isConnected===false || doc.activeElement!==focus) return;

  if (horizontal && !tabsBy && adjust(focus,horizontal)) return;
  if (tabsBy || horizontal) {
    const tabs=items.filter(e=>e.hasAttribute('data-tab'));
    if (!tabs.length) return;
    const index=Math.max(0,tabs.findIndex(active));
    const tab=tabs[(index+(tabsBy||horizontal)+tabs.length)%tabs.length];
    tab.focus({preventScroll:true});
    tab.click();
    if (tab.isConnected) tab.scrollIntoView({block:'nearest'});
    return;
  }
  // Without a focused control the first press only restores focus. A fresh
  // press is needed for activation, including after focus loss or re-render.
  if (hadFocus && pressed.has('use') && pressed.size===1 &&
      (focus.matches('button')||focus.type==='checkbox')) focus.click();
}

// No polling here. A single sample in main serves flight and every menu.
// Space activates a native button on release. Remember which button got the
// original keydown and suppress a stale release after a panel/focus change.
export function portControls(root, back) {
  let space=null;
  function key(e) {
    if (root.inert || root.hidden) return;
    const dialog=document.querySelector('dialog[open]');
    if (dialog && dialog.id!=='pilot-confirm') return;
    if (!dialog && e.key==='Escape' && !e.repeat && !e.defaultPrevented) {
      e.preventDefault();
      back();
      return;
    }
    if (!(dialog??root).contains(e.target)) return;
    if (e.repeat && (e.key==='Enter'||e.key===' ')) e.preventDefault();
    if (e.key===' ' && !e.repeat && !e.defaultPrevented) space=e.target;
  }
  function release(e) {
    if (e.key!==' ') return;
    if (space!==e.target && e.target.matches?.('button')) e.preventDefault();
    space=null;
  }
  const blur=()=>{space=null;};
  document.addEventListener('keydown',key);
  document.addEventListener('keyup',release);
  window.addEventListener('blur',blur);
  return () => {
    document.removeEventListener('keydown',key);
    document.removeEventListener('keyup',release);
    window.removeEventListener('blur',blur);
  };
}
