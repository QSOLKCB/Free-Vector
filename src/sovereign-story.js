// SPDX-License-Identifier: Apache-2.0
// Corporate Sovereignty v1. These definitions also reconstruct historical
// journals. Keep published IDs, decision weights and consequence rules stable.
import { INQUIRY } from './sovereign-inquiry.js';
import { CHARTER } from './sovereign-charter.js';

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

export const CHAPTERS = freeze([
  {id:'cs1', title:'The Second Manifest', theme:'Discovery', question:'Who may read a disputed bill?'},
  {id:'cs2', title:'Industrial Monopoly', theme:'Resource control', question:'Who takes the next furnace shift?'},
  {id:'cs3', title:'The Silent Convoy', theme:'Investigation', question:'What can a single survivor establish?'},
  {id:'cs4', title:'Frontier Sovereignty', theme:'Independence', question:'Who can stop a pilot carrying the file?'},
  {id:'cs5', title:'The Corporate Fleet', theme:'Escalation', question:'Who keeps the right to refuse?'},
  {id:'cs6', title:'The Last Ledger', theme:'Resolution', question:'Who should answer for an order once it leaves the desk?'}
]);

export const OPERATIONS = freeze([...INQUIRY, ...CHARTER].map(op => ({
  surface:false, ...op,
  evidence:{id:'case:v1/'+op.id, ...op.evidence},
  choices:(op.choices ?? []).map(choice => ({id:op.id+'-'+choice.faction, ...choice}))
})));

export const FACTIONS = freeze([
  {
    id:'mutual', name:'Open Keel', colour:'#70efca', voice:'Tov · shift delegate',
    interest:'A pilots’ mutual wants crews to compare rates and carry their own release papers. Small ships still need someone to cover the watch.',
    regions:['reach','veil'], relations:'Trades sightings with the Office. Challenges exclusive Kiln & Spur terms.',
    contract:'Cooperative escort', objection:'The crews demand their own copy before taking the watch.'
  },
  {
    id:'office', name:'Passage Office', colour:'#98caff', voice:'Orla Iss · examiner',
    interest:'The port examiners want an appeal recognised at every berth. A complete register can also expose a witness to the wrong clerk.',
    regions:['reach','lyra','veil'], relations:'Needs independent testimony. Accepts insurer bonds under seal.',
    contract:'Custody inspection', objection:'Orla files a written reservation about access to the record.'
  },
  {
    id:'bond', name:'Kiln & Spur', colour:'#ffb65d', voice:'Hale · claims agent',
    interest:'A freight insurer wants predictable deliveries and fewer idle furnaces. Its guarantee gives it a say over who sails first.',
    regions:['lyra','reach'], relations:'Honours Office rulings. Opposes Open Keel’s rate disclosures.',
    contract:'Underwritten dispatch', objection:'Hale contests the mandate and declines to underwrite the inquiry.'
  }
]);

export const ENDINGS = freeze([
  {
    id:'mutual', title:'The Open Counter',
    summary:'Independent crews keep paired counterfoils at every participating berth. A checker can withdraw a name without releasing a freight lien. Keeping the books now costs each crew a turn on watch.',
    epilogue:'Mina · Your watch starts when you get around to it, pilot. Until then I’ve left the book open at a clean page.'
  },
  {
    id:'office', title:'A Hearing at Every Port',
    summary:'The signatories recognise a common appeals desk. Mina’s refusal is the first order entered separately from the cargo. The clerk can now call a company to account, and can require a witness to identify themselves.',
    epilogue:'Orla · File one is closed. A hauler from Rime just pulled ticket two. She came all that way to hear us call her by name.'
  },
  {
    id:'bond', title:'The Underwriter’s Mark',
    summary:'Kiln & Spur guarantees participating loads and honours a bearer’s refusal immediately. The freight moves again. The insurer now decides which future tenders qualify for its protection.',
    epilogue:'Hale · Mina sent the renewal back. She crossed out one line, signed the rest and asked me to initial the change. I did.'
  }
]);

export function standing(rep) {
  return rep >= 30 ? 'trusted' : rep <= -30 ? 'contested' : 'open';
}

// Access to the papers changes whose commercial interests the inquiry serves.
// The strongest objection cycles by interest. No ordinary market account moves.
const objector = {mutual:'bond', office:'mutual', bond:'office'};
export function consequence(operation, choice, context) {
  const op = OPERATIONS.find(o => o.id === operation?.id);
  const item = op?.choices.find(c => c.id === choice?.id);
  if (!item || item.faction !== choice.faction) throw RangeError('Choice outside this hearing.');
  const delta = {};
  for (const {id} of FACTIONS) {
    const before = context?.rep?.[id] ?? 0;
    const change = id === item.faction ? 22 : id === objector[item.faction] ? -8 : -4;
    delta[id] = Math.min(100, Math.max(-100, before + change)) - before;
  }
  return {
    delta, summary:item.summary, region:op.system, disruption:op.disruption, access:item.access,
    standing:standing((context?.rep?.[item.faction] ?? 0) + delta[item.faction])
  };
}

// The caller supplies the replayed case, never a request's claimed faction,
// standing or vote count. Filed choices must match their particular exhibits.
const hearings = OPERATIONS.filter(op => op.choices.length);
export function scores(decisions, rep, evidence) {
  const score = {};
  for (const {id} of FACTIONS) score[id] = standing(rep[id]) === 'trusted' ? 5 : 0;
  for (const [index, vote] of decisions.entries()) {
    const op = hearings[index];
    const choice = op?.choices.find(c => c.id === vote.choice);
    const files = op && evidence.filter(e => e.id === op.evidence.id || e.op === op.id);
    if (!choice || op.id !== vote.op || choice.faction !== vote.faction || files.length !== 1 ||
        files[0].id !== op.evidence.id || files[0].op !== op.id || files[0].state !== choice.id) {
      throw RangeError('Mandate has no matching filed exhibit.');
    }
    score[choice.faction] += index === hearings.length-1 ? 20 : 10;
  }
  return score;
}

export function resolveEnding(decisions, rep, evidence) {
  if (decisions.length !== hearings.length) throw RangeError('Incomplete hearing.');
  const score = scores(decisions, rep, evidence);
  const highest = Math.max(...Object.values(score));
  // The latest mandate among tied parties decides. No catalogue-order bias.
  return decisions.findLast(d => score[d.faction] === highest).faction;
}

// The next chapter opens on the consequences of an actual decision. Reopen
// an earlier briefing against its own mandate, never against the latest one.
const replies = freeze({
  cs04: {
    mutual:'Mina · That masked copy reached the loaders. Two people knew my shift from the hour alone.',
    office:'Mina · They let me read my own tally once. No pencil allowed in the room.',
    bond:'Hale · Our desk has the figures. We can cover the load if the furnace takes it.'
  },
  cs07: {
    mutual:'Tov · First turn went to a single tug. We lost an hour resetting the clamps, but she got in.',
    office:'Orla · The queue is open. A medical supplier has already appealed its place.',
    bond:'Hale · The pooled order filled a whole furnace. One owner is still looking for a sponsor.'
  },
  cs10: {
    mutual:'Bannock · Six crews called in to search. Two more called to ask what I was paid to talk.',
    office:'Orla · I have both clock records under seal and a waiting room full of families.',
    bond:'Bannock · My file is clear. Did we just make it harder to find the other pilot?'
  },
  cs13: {
    mutual:'Tov · We have volunteers on both ends. One skipped a paying run to stand watch.',
    office:'Orla · The writ opened the channel. Now every name on the list is in my keeping.',
    bond:'Hale · Wake is on our guarantee. The dispatchers put her last because she carries no steel.'
  },
  cs16: {
    mutual:'Mina · I can quote the refusal clause to you. Can I make the desk believe this photocopy?',
    office:'Orla · The exhibit is safe. I put my own name on the request to take it back out.',
    bond:'Hale · Our captains read out the refusal clause now. I can’t speak for the other fleets.'
  }
});

export function response(op, context) {
  const lines = replies[op.id];
  if (!lines) return '';
  const hearing = hearings[op.chapter-2];
  const record = context?.decisions.find(d => d.op === hearing.id);
  const vote = hearing.choices.find(c => c.id === record?.choice && c.faction === record.faction);
  return vote ? lines[vote.faction] : '';
}
