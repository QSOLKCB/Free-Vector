// SPDX-License-Identifier: Apache-2.0
import {test, expect} from 'bun:test';
import {CHAPTERS, OPERATIONS, FACTIONS, ENDINGS, standing, consequence,
  scores, resolveEnding, response} from '../src/sovereign-story.js';
import {planRoute} from '../src/stellar.js';

const keys = ['mutual', 'office', 'bond'];
const hearings = OPERATIONS.filter(op => op.choices.length);

test('v1 catalogue has one custody source and physically available targets for each operation', () => {
  expect(CHAPTERS.map(c => c.id)).toEqual(['cs1','cs2','cs3','cs4','cs5','cs6']);
  expect(OPERATIONS).toHaveLength(18);
  expect(hearings.map(o => o.id)).toEqual(['cs03','cs06','cs09','cs12','cs15','cs18']);
  expect(FACTIONS.map(f => f.id)).toEqual(keys);
  expect(ENDINGS.map(e => e.id)).toEqual(keys);
  expect(new Set(FACTIONS.map(f => f.colour)).size).toBe(3);
  expect(new Set(OPERATIONS.map(o => o.kind)).size).toBe(18);
  const labels = new Set();
  let system = 'reach', total = 0, crossings = 0;
  for (const [i, op] of OPERATIONS.entries()) {
    expect(op.id).toBe('cs' + String(i+1).padStart(2,'0'));
    expect(op.chapter).toBe(Math.floor(i/3)+1);
    expect(op.targets).toHaveLength(i===17 ? 3 : 2);
    expect(op.surface).toBe(i===0 || i===3);
    const route = planRoute(system, op.system);
    expect(route.ok).toBe(true);
    crossings += route.gates.length;
    system = op.system;
    if (op.surface) expect(system).toBe('reach');
    if (op.chapter===5) expect(system).toBe('reach');
    expect(op.evidence.id).toBe('case:v1/'+op.id);
    expect(op.evidence.interpretations.length).toBeGreaterThanOrEqual(2);
    expect(op.radio.length).toBeGreaterThanOrEqual(2);
    expect(Object.isFrozen(op.evidence.interpretations)).toBe(true);
    for (const text of [op.title,op.brief,op.objective,op.debrief,op.evidence.title,op.evidence.claim,
        ...op.radio,...op.evidence.interpretations,...op.choices.map(c=>c.id)]) {
      expect(text.length).toBeGreaterThan(4);
      expect(labels.has(text)).toBe(false);
      labels.add(text);
    }
    if (op.choices.length) expect(op.choices.map(c=>c.faction)).toEqual(keys);
    total += op.reward;
  }
  expect(system).toBe('reach');
  expect(crossings).toBe(4);
  expect(total).toBe(6585);
  expect(total+40*18).toBeLessThan(12000);
});

test('standing and decision previews are bounded, repeatable and free of side effects', () => {
  expect([-100,-30,-29,0,29,30,100].map(standing)).toEqual(
    ['contested','contested','open','open','open','trusted','trusted']);
  const op = hearings[0];
  const context = Object.freeze({rep:Object.freeze({mutual:99, office:-100, bond:-98})});
  const prev = consequence(op, op.choices[0], context);
  expect(prev.delta).toEqual({mutual:1, office:0, bond:-2});
  expect(prev.standing).toBe('trusted');
  expect(prev).toEqual(consequence(op, op.choices[0], context));
  expect(()=>consequence(op, hearings[1].choices[0], context)).toThrow();
  expect(()=>consequence(op, {...op.choices[0],faction:'bond'}, context)).toThrow();
  expect(consequence(op, {...op.choices[0],summary:'invented'}, context)).toEqual(prev);
});

// Independent oracle. Rows express +22, -4 and -8 by mandate. Compare
// (weighted votes, trust threshold, last supporting chapter) lexicographically.
// Do not use production standing, score calculation or tie resolution here.
function oracle(path) {
  const matrix = [[22,-4,-8],[-8,22,-4],[-4,-8,22]];
  const ranks = keys.map((key,i) => {
    let rep = 0, votes = 0, last = -1;
    for (const [j, pick] of path.entries()) {
      rep = Math.max(-100, Math.min(100, rep+matrix[pick][i]));
      if (pick===i) { votes += j===5 ? 2 : 1; last = j; }
    }
    return {key, rep, votes, trusted:Number(rep>=30), last};
  });
  const [winner] = ranks.slice().sort((a,b) => b.votes-a.votes || b.trusted-a.trusted || b.last-a.last);
  return {ranks, winner:winner.key};
}

function run(path) {
  const rep = {mutual:0, office:0, bond:0}, decisions = [], evidence = [];
  for (const [i,pick] of path.entries()) {
    const op = hearings[i], choice = op.choices[pick];
    const {delta} = consequence(op, choice, {rep});
    for (const key of keys) rep[key]+=delta[key];
    decisions.push({op:op.id, choice:choice.id, faction:choice.faction});
    evidence.push({op:op.id, id:op.evidence.id, state:choice.id});
  }
  return [decisions,rep,evidence];
}

test('all 729 six-chapter paths match the independent voting and reputation model', () => {
  const tally = {mutual:0,office:0,bond:0};
  let dissent = 0, breaks = 0, tiedVotes = 0;
  for (let serial=0;serial<3**6;serial++) {
    const path = hearings.map((_,i)=>Math.floor(serial/(3**i))%3);
    const {ranks,winner} = oracle(path), args = run(path);
    const observed = scores(...args);
    for (const {key,rep,votes,trusted} of ranks) {
      expect(args[1][key]).toBe(rep);
      expect(observed[key]).toBe(votes*10+trusted*5);
    }
    const ending = resolveEnding(...args);
    expect(ending).toBe(winner);
    expect(resolveEnding(...JSON.parse(JSON.stringify(args)))).toBe(ending);
    tally[ending]++;
    if (ending!==keys[path[5]]) dissent++;
    const highest = Math.max(...ranks.map(r=>r.votes));
    if (ranks.filter(r=>r.votes===highest).length>1) tiedVotes++;
    if (keys.filter(k=>observed[k]===observed[ending]).length>1) breaks++;
  }
  expect(tally).toEqual({mutual:243,office:243,bond:243});
  // In v1 every 3–3–1 vote split yields one trusted three-vote party.
  // The equal-score fallback is defensive. No admitted history needs it.
  expect(dissent).toBe(246);
  expect(tiedVotes).toBe(120);
  expect(breaks).toBe(0);
});

test('votes cannot consume another exhibit, a missing disclosure or a contradictory record', () => {
  const first = run([0,1,1,2,2,2]);
  expect(()=>resolveEnding(...run([0,1,1,2,2]))).toThrow();
  for (const alter of [
      ([d])=>d.reverse(), ([d])=>d[2]=d[1], ([d])=>d[1].faction='bond',
      ([,,e])=>e[0].state='sealed', ([,,e])=>e[1].id=e[2].id, ([,,e])=>e.pop(),
      ([,,e])=>e.push({...e[2],state:'cs09-mutual'})
  ]) {
    const copy = structuredClone(first);
    alter(copy);
    expect(()=>resolveEnding(...copy)).toThrow();
  }
});

test('the next briefing remembers its own mandate across all fifteen branches', () => {
  const lines = new Set();
  for (const i of [3,6,9,12,15]) {
    const op = OPERATIONS[i];
    expect(response(op,null)).toBe('');
    expect(response(op,{decisions:[]})).toBe('');
    for (const choice of [0,1,2]) {
      const [decisions] = run(Array(6).fill(choice));
      const line = response(op,{decisions});
      expect(line).toContain(' · ');
      expect(line.length).toBeLessThan(115);
      expect(response(op,{decisions:decisions.slice(0,i/3)})).toBe(line);
      expect(response(OPERATIONS[i+1],{decisions})).toBe('');
      lines.add(line);
    }
  }
  expect(lines.size).toBe(15);
});
