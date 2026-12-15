// SPDX-License-Identifier: Apache-2.0
// Dockside projection only. The board keeps presentation choices in the port's
// preferences. The campaign journal owns every receipt, disclosure and award.
import {CHAPTERS, OPERATIONS, FACTIONS, ENDINGS, standing, scores, consequence, response} from './sovereign-story.js';
import {campaignStatus} from './sovereignty.js';
import {confirmOrder} from './confirm.js';
import {SYSTEMS} from './stellar.js';
import {activeCapital} from './capital-ledger.js';
import {WORLDS} from './worlds.js';

const tabs={briefing:'Briefing',chapters:'Chapters',evidence:'Evidence',factions:'Factions',frontier:'Frontier',log:'Log'};
const roman=['I','II','III','IV','V','VI'];
const number=n=>String(n).padStart(2,'0');
const money=n=>n.toLocaleString('en-AU')+' cr';
const opBy=id=>OPERATIONS.find(op=>op.id===id);
const party=id=>FACTIONS.find(f=>f.id===id);
const location=op=>op.surface?'Cinder Reach · Surface':SYSTEMS[op.system].station.name;
const code=op=>'OP '+number(OPERATIONS.indexOf(op)+1);
const signed=n=>n>0?'+'+n:String(n);
const caption=label=>`<div class="cs-label">${label}</div>`;
const title=(label,name)=>`${caption(label)}<h3>${name}</h3>`;
const tally=delta=>FACTIONS.map(f=>`${f.name} ${signed(delta[f.id])}`).join(' · ');
const emblem={
  mutual:'M2 20 16 26 30 20 25 27 16 31 7 27ZM15 2 3 17 15 22ZM18 7 28 17 18 22Z',
  office:'M2 11 16 2 30 11ZM4 13H9V25H4ZM14 13H19V25H14ZM24 13H29V25H24ZM2 27H30V30H2Z',
  bond:'M3 3H11V15L22 3H30L18 16 30 29H21L11 18V29H3ZM20 16 27 10V22Z'
};
function seal(f){
  return `<svg class="cs-emblem" aria-hidden="true" viewBox="0 0 32 32" style="color:${f.colour}"><path fill="currentColor" stroke="none" d="${emblem[f.id]}"/></svg>`;
}

// An original freight etching. Fixed coordinates keep it out of the game RNG.
function engraving(chapter){
  const light=['#ff9051','#fac84f','#5fe8df','#939aff','#f17862','#ffd665'][chapter-1];
  const towers=Array.from({length:45},(_,i)=>{
    const h=(i*i*5+i*11)%47+13;
    return `<g transform="translate(${i*12},${265-h})"><path fill="#081523" d="M0 0H10V${h}H0ZM4 0v-7h2v7Z"/><path stroke="${light}" stroke-width=".9" d="M1 5h3m2 0h3M2 10h5"/></g>`;
  }).join('');
  return `<svg class="cs-etch" viewBox="0 0 530 277" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="cs-night" x2=".3" y2="1">
        <stop stop-color="#020e1c"/><stop offset=".54" stop-color="#23405a"/><stop offset="1" stop-color="${light}"/>
      </linearGradient>
      <linearGradient id="cs-sun" x2="0" y2="1">
        <stop stop-color="#fff5db"/><stop offset=".65" stop-color="${light}"/><stop offset="1" stop-color="#bd5841"/>
      </linearGradient>
      <pattern id="cs-grain" width="13" height="5" patternUnits="userSpaceOnUse">
        <path stroke="#061426" stroke-width="1" d="M0 2h13"/>
      </pattern>
      <pattern id="cs-dust" width="95" height="48" patternUnits="userSpaceOnUse">
        <path stroke="#fbffff" d="M19 8h2M42 36h1M30 13h1M82 29h2M58 23h1M2 18h2"/>
      </pattern>
    </defs>
    <path fill="url(#cs-night)" d="M0 0h530v277H0Z"/>
    <path fill="url(#cs-dust)" opacity=".65" d="M0 0h530v164H0Z"/>
    <circle cx="364" cy="142" r="109" fill="url(#cs-sun)"/>
    <circle cx="364" cy="142" r="109" fill="url(#cs-grain)" opacity=".32"/>
    <g fill="none" stroke="#cfedff" opacity=".55">
      <ellipse cx="350" cy="115" rx="257" ry="48" transform="rotate(-19 350 115)"/>
      <path d="M18 23v-6h6M504 17h8v8M364 11v13M340 17h47"/>
    </g>
    <path fill="#202c36" d="M0 153 29 147 101 189 155 179 238 237 298 206 334 210 455 161 484 169 530 146V277H0Z"/>
    <path fill="#122336" d="M0 170 52 186 75 181 132 213 217 207 284 241 345 219 392 221 479 193 530 183V277H0Z"/>
    <g fill="#081422" stroke="#081422" stroke-width="3">
      <path d="M52 222V87l14-16h15l35 151ZM57 94 148 112 86 116 23 107Z"/>
      <path fill="none" d="M75 88V54M65 88V34M52 123l-29 69M140 112v39M145 112v39M467 233v-103l-52 9v16M481 213l-7-115-11 35 37-5"/>
      <path d="M130 149h26v13h-26Z"/>
    </g>
    <path stroke="${light}" d="M65 40v-6m10 22v-2M86 117l24 103M18 111l31 5M469 130l5-30M136 151h16"/>
    <g transform="translate(165 130) rotate(-15)">
      <path fill="${light}" d="M5-2 -155 12 5-17ZM5 8 -112 21 5 1Z"/>
      <path fill="#d0fbff" d="M5-5 -124 8 5-11ZM5 6 -94 18 5 3Z"/>
      <path fill="#061421" d="M0-24H60L24-65 66-62 130-23 166-24 205-8 195 1 132 7 54 44 13 47 63 10H0Z"/>
      <path fill="#90adbc" d="M2-24H60L24-65 66-62 129-23 166-24 205-8 125-13 66-17 4-18Z"/>
      <path fill="#203850" d="M38-59 62-56 111-24 68-24ZM14-15H65L91-10 23-6ZM76 4 132 1 53 39 31 40Z"/>
      <path fill="${light}" d="M5-18H10V-2H5ZM5 1H10V8H5ZM157-21 169-19 184-13 156-15ZM91-35 95-33 77-27 70-28ZM83 8 98 7 84 16 69 17Z"/>
      <path stroke="#c2d8dc" fill="none" d="M21 45 72 5 139-1M48-55 70-31 99-26M205-9l9-2"/>
      <path stroke="#72f7ed" stroke-width="3" d="M1-15V-4M1 2V8"/>
    </g>
    ${towers}<path fill="#081523" d="M0 263h530v14H0Z"/>
    <path fill="url(#cs-grain)" opacity=".22" d="M0 0h530v277H0Z"/>
  </svg>`;
}

function routeMap(here,goal){
  const stars=Object.values(SYSTEMS).map(({id,name,color,station},i)=>{
    const local=id===here, active=id===goal;
    return `<g transform="translate(${94+i*191},${i===1?46:80})" text-anchor="middle" fill="${color}">
      <ellipse rx="55" ry="14" transform="rotate(-17)" stroke="${color}" stroke-opacity=".45" fill="none"/>
      <circle r="28" fill="#031526" stroke="${color}" stroke-width="${local||active?2:1}" stroke-dasharray="${local?'none':'4 5'}"/>
      <circle r="21" fill="${color}" opacity=".12"/><circle r="11"/><circle r="6" fill="#fff"/>
      ${active?'<path d="M-6 -40H6L0 -31Z" fill="#ffab70"/>':''}
      <text y="51" font-size="16" font-weight="700">${name}${local?' · Here':''}</text>
      <text y="69" font-size="13" fill="#d9e6ec">${station.name}</text>
    </g>`;
  });
  return `<svg viewBox="0 0 570 174" class="cs-map" aria-label="Reach connects to Lyra, Lyra connects to Veil. Currently in ${SYSTEMS[here].name}." role="img">
    <path d="M94 80 285 46" stroke="#a6edfa" stroke-width="2"/>
    <path d="M285 46 476 80" stroke="#ffc896" stroke-dasharray="6 4" stroke-width="2"/>
    ${stars.join('')}</svg>`;
}

export function campaignBoard({p,root,prefs,to,button,selectTab,perform,sortie,canCampaign,text,key,message,receipts}){
  const c=p.sovereignty, status=campaignStatus(p), system=p.jump?.system??'reach';
  const op=status.pending??status.op, heavy=activeCapital(p);
  const capacity=canCampaign?'':'Journal near capacity. Export your pilot and retain enough space to return.';
  const currentReceipt=receipts.at(-1);
  const landing=message&&message===currentReceipt?.text&&currentReceipt.action.type==='campaignFlight';
  // Show the debrief once at arrival and keep it accessible from the log.
  if(landing)prefs.caseView={page:'briefing',debrief:currentReceipt.action.op};
  const view=prefs.caseView??{page:'briefing'}, page=view.page;
  const press=(id,...args)=>button('cs-'+id,...args);
  const link=(id,label,fn,cls='',active)=>press(id,label,fn,'',cls,active);
  function visit(page,opts={}){
    prefs.caseView={page,...opts};
    selectTab('campaign',to);
  }
  function submit(type,extra={}){
    delete prefs.caseView;
    perform({type,rev:p.rev,...extra},'campaign',to);
  }
  function issue(id,label,action,check,extra={},cls='cs-action'){
    const send=()=>submit(action,extra);
    return press(id,label,check?()=>confirmOrder(root,...check,send):send,
      action==='campaignAccept'||action==='campaignStart'?capacity:'',cls);
  }
  function introduction(){
    const title='Corporate<br>Sovereignty';
    const exit=p.jump?.contract||system!=='reach'?'jump':heavy?'fleet':'overview';
    return `<section class="cs cs-grid cs-intro" aria-label="Corporate Sovereignty">
      <div class="cs-poster">${engraving(1)}
        <div class="cs-name">${caption('Free Vector  /  Independent Pilot')}<h2>${title}</h2></div>
        <div class="cs-stub">06 chapters &nbsp; / &nbsp; 18 operations &nbsp; / &nbsp; 03 resolutions</div>
      </div>
      <section class="cs-panel cs-offer">
        ${caption('Freight offer &nbsp; / &nbsp; D41 &nbsp; · &nbsp; Cinder Reach')}
        <h3>A second signature</h3>
        <p>Eight seals on a shipment of steel. One too many names on the receipt. Follow a disputed cargo from the factories of Cinder Reach to the far side of Veil.</p>
        <blockquote>“${OPERATIONS[0].radio[0].split(' · ').at(-1)}”<cite>— Mina Teal, shift checker</cite></blockquote>
        <p>Join for free. Fly your own ship, examine competing accounts and decide who sees each document. You can step away between assignments or fly in Peaceful mode throughout.</p>
        <p>Opening this case adds new entries to this pilot’s log. Export a copy in Logbook first to keep playing older builds.</p>
        ${capacity?`<p class="cs-warn">${capacity}</p>`:''}
        <div class="cs-buttons">${issue('open','Open case','campaignStart',['Open Corporate Sovereignty?','Add the optional case to this pilot. Your progress remains independent of earlier Story episodes. There is no fee or deadline.','Open case'])}
        ${link('pass','Decline for now',()=>selectTab(exit,to))}</div>
      </section></section>`;
  }
  if(!c)return introduction();

  const record=id=>c.receipts.find(r=>r.op===id);
  const decision=id=>c.decisions.find(d=>d.op===id);
  const chapter=n=>CHAPTERS[n-1];
  const group=n=>OPERATIONS.filter(o=>o.chapter===n);
  const evidence=id=>c.evidence.find(e=>e.op===id);
  const archive=id=>visit('chapters',{chapter:opBy(id).chapter,id});
  const outcome=ENDINGS.find(e=>e.id===c.ending);
  const selectRoute=(route,mode='route')=>{
    prefs.jgTarget=route;
    prefs.jgVisit=p.jump?.arrivals??0;
    prefs.jgMode=mode;
    prefs.jgLayer='atlas';
    selectTab('jump',to);
  };
  function directions(o){
    if(p.jump?.contract)return link('route','Review dispatch',()=>selectRoute(p.jump.contract.to,'jobs'));
    if(p.mission)return link('route','Flight contract',()=>selectTab('contracts',to));
    if(system!=='reach')return link('route','Plot gate route',()=>selectRoute(heavy&&o.system==='veil'?'reach':o.system));
    if(heavy&&(o.surface||o.system==='veil'||p.station!=='cinderEast'))return link('route','Return to fighter',()=>selectTab('fleet',to));
    if(p.world!=='cinder'){
      if(p.berth)return link('route','Plan descent',()=>selectTab('overview',WORLDS[p.world].hub));
      return link('route','Review carrier',()=>{prefs.world='cinder';selectTab('system',to);});
    }
    if(o.surface)return link('route','Plan descent',()=>selectTab('overview','pad'));
    if(!p.network)return link('route','Join network at Concourse',()=>selectTab('overview',to));
    if(p.station!=='cinderEast')return link('route','Set bearing · Sawtooth',()=>selectTab('overview','cinderEast'));
    return link('route','Open Atlas',()=>selectRoute(o.system));
  }
  function launch(o,practice=false){
    const setup=prefs.sortieOptions??{peaceful:true,wing:true,assist:true};
    function option(id,yes,no){
      return link(id,setup[id]?yes:no,()=>{
        prefs.sortieOptions={...setup,[id]:!setup[id]};
        visit(page,view);
      },'cs-switch',setup[id]);
    }
    const start=()=>sortie(practice?{...setup,practice:o.id}:{...setup});
    return `<div class="cs-settings">
      ${option('peaceful','Peaceful','Frontier')+option('wing','Wing on','Wing off')+option('assist','Guided','Manual')}
      </div>
      <p class="cs-detail">${setup.assist?'Centre controls for automatic flight and extraction.':'Hold inside each target at low speed, then cross the recovery gate.'}
      ${text(key?.('assistFleet')??'J')} / R3 toggles guidance. Esc pauses. Extract within three minutes of flight.</p>
      ${practice?press('replay','Launch archive practice',start,'','cs-action'):
        `${capacity?`<p class="cs-warn">${capacity}</p>`:''}
        ${press('launch','Launch sortie',start,capacity,'cs-action')}`}`;
  }
  function briefing(o){
    const ch=chapter(o.chapter), blocked=status.block, comment=response(o,c);
    return `<div class="cs-grid"><section class="cs-cover">
      ${engraving(o.chapter)}
      <div class="cs-overlay">${title('Chapter '+roman[o.chapter-1]+' / '+ch.title,o.title)}</div>
      <div class="cs-copy"><p>${o.brief}</p><blockquote>${o.radio[0]}</blockquote>${comment?`<p>${comment}</p>`:''}</div>
    </section>
    <section class="cs-panel">${caption(code(o)+' · '+SYSTEMS[o.system].name+' / '+location(o))}
      <div class="cs-line"><h3>${status.accepted?'On assignment':'New offer'}</h3><strong>+${money(o.reward+status.bonus)}</strong></div>
      <p>${o.objective}</p>
      <ol class="cs-steps">${[...o.targets,'Extract at the marked gate'].map(t=>`<li>${t}</li>`).join('')}</ol>
      <p class="cs-detail">Mission cover restores the dispatched hull and stores after local sorties. No free repairs to existing damage. Failure or abort keeps your last dock.</p>
      ${status.bonus?`<p>Includes ${money(status.bonus)} for ${[status.sponsor?party(status.sponsor).name+' sponsorship':'',status.bonus%25?'corroboration':''].filter(Boolean).join(' and ')}.</p>`:''}
      ${blocked?`<div class="cs-inset"><p class="cs-warn">${text(blocked)}</p>${directions(o)}</div>`:''}
      ${!status.accepted?`${capacity?`<p class="cs-warn">${capacity}</p>`:''}
        <div class="cs-buttons">${issue('take','Take assignment','campaignAccept',null,{op:o.id})}
        ${link('later','Later',()=>selectTab(system!=='reach'||p.jump?.contract?'jump':heavy?'fleet':'overview',to))}</div>`:
        `${blocked?'':launch(o)}${issue('decline','Stand down','campaignDecline',['Stand down?','This offer remains available. Leave the assignment and keep all previous receipts.','Stand down'],{op:o.id},'cs-quiet')}`}
    </section></div>`;
  }
  function mandates(){
    const weight=scores(c.decisions,c.rep,c.evidence);
    return `<div class="cs-count">${FACTIONS.map(f=>`<span style="color:${f.colour}">${seal(f)}${f.name} · ${weight[f.id]}</span>`).join('')}</div>
      <p class="cs-detail">Each filed decision carries 10 votes. The final mandate carries 20. Trusted parties gain 5 once. The latest vote among tied parties decides a tie.</p>`;
  }
  function choices(o){
    return `<section class="cs-panel">
      ${title('Chapter '+roman[o.chapter-1]+' · Decision required',chapter(o.chapter).question)}
      <p>${o.evidence.title} · Decide who may use the three copies from this chapter. Confirming seals the decision for this career.</p>
      <div class="cs-three">${o.choices.map((choice,i)=>{
        const f=party(choice.faction),effect=consequence(o,choice,c);
        return `<section class="cs-card" style="--brand:${f.colour}">
          <div class="cs-party">${seal(f)}${f.name}</div><p>${choice.summary}</p>
          <p class="cs-detail">${tally(effect.delta)}</p>
          ${issue('choice-'+i,choice.label,'campaignDecide',[choice.label+'?',choice.summary+' This decision is final.','File decision'],{op:o.id,choice:choice.id},'cs-vote')}
        </section>`;
      }).join('')}</div>
      ${mandates()}
    </section>`;
  }

  function result(o){
    const r=record(o.id),d=decision(o.id);
    return `<section class="cs-panel">
      <div class="cs-line"><div>${title(code(o)+' · Extracted / Rev '+r.rev,o.title)}</div><strong>+${money(r.reward)}</strong></div>
      <p>${text(r.summary)}</p>
      <div class="cs-inset">${caption('Filed · '+o.evidence.title)}
        <p>${o.evidence.claim}</p>
        <p class="cs-detail">${text(r.route)} · ${(r.ticks/120).toFixed(1)} s · ${text(r.vessel)}${r.bonus?' · Includes '+money(r.bonus)+' supplement':''}</p>
      </div>
      ${d?`<p>${text(d.summary)}</p><p class="cs-detail">${tally(d.delta)}</p>`:''}
      <div class="cs-buttons">
        ${!status.pending||o!==status.pending?link('next',outcome?'Read resolution':status.pending?'Review decision':'Next briefing',()=>visit('briefing'),'cs-action'):''}
        ${link('read','Examine evidence',()=>visit('evidence',{id:o.id}))}
      </div>
    </section>`;
  }
  function closeout(){
    return `<div class="cs-grid">
      <div class="cs-cover">${engraving(6)}
        <div class="cs-overlay">${title('Your resolution · '+party(outcome.id).name,outcome.title)}</div>
        <div class="cs-copy"><p>${outcome.summary}</p><blockquote>${outcome.epilogue}</blockquote></div>
      </div>
      <section class="cs-panel">
        ${title('D41 / Closed','An independent pilot')}
        <p>Your career continues at this berth. Return to flight or revisit an operation from Chapters in unpaid archive practice.</p>
        ${mandates()}
        <div class="cs-line">${caption('18 extractions · 6 decisions')}<strong>${money(c.paid)} earned</strong></div>
        <div class="cs-buttons">${link('sandbox','Return to career',()=>selectTab(system!=='reach'||p.jump?.contract?'jump':heavy?'fleet':'overview',to),'cs-action')}
        ${link('archive','Open archive',()=>visit('chapters',{chapter:1}))}</div>
      </section>
    </div>`;
  }
  function brief(){
    if(outcome)return closeout();
    if(status.pending)return `${result(op)}${choices(op)}`;
    if(view.debrief&&record(view.debrief)){
      const closed=opBy(view.debrief);
      return `<div class="cs-grid">${result(closed)}<section class="cs-panel">
        ${title('Debrief / '+SYSTEMS[closed.system].name,'Channel clear')}
        <blockquote>${closed.radio.at(-1)}</blockquote>
        <p>Next assignment · ${op.title} at ${location(op)}. Your current ship and earnings remain available between assignments.</p>
        ${status.block?`<p class="cs-warn">${text(status.block)}</p>${directions(op)}`:''}
      </section></div>`;
    }
    return briefing(op);
  }
  function chapters(){
    const n=view.chapter??op?.chapter??1;
    const ch=chapter(n);
    const list=group(n), picked=list.find(o=>o.id===view.id)??(list.includes(op)?op:list[0]);
    const done=record(picked.id);
    return `<div class="cs-grid">
      <section class="cs-panel">${caption('Operation index')}
        <div class="cs-pager">${CHAPTERS.map((ch,i)=>link('chapter-'+(i+1),roman[i],()=>visit('chapters',{chapter:i+1}),'',i+1===n)).join('')}</div>
        ${title(ch.theme,ch.title)}
        <div class="cs-index">${list.map(o=>link('op-'+o.id,
          `<span>${code(o)} · ${o.title}</span><em>${record(o.id)?'Filed':o===op?'Current':'Later'}</em>`,
          ()=>visit('chapters',{chapter:n,id:o.id}),'',picked===o)).join('')}</div>
      </section>
      <section class="cs-panel">
        ${title(code(picked)+' / '+location(picked),picked.title)}
        ${done?`<p>${picked.debrief}</p>
          <p class="cs-detail">Pilot archive · Practice with a temporary fighter. No payments, purchases or save changes.</p>
          ${launch(picked,true)}
          ${link('file','Read filed copy',()=>visit('evidence',{id:picked.id}))}`:
          picked===op?`<p>${picked.objective}</p>${link('current','Current briefing',()=>visit('briefing'),'cs-action')}`:
          `<p>Briefing sealed. Complete earlier operations and file each chapter decision to open this dispatch.</p>`}
      </section>
    </div>`;
  }
  function documents(){
    const chosen=evidence(view.id)??c.evidence.at(-1);
    if(!chosen)return `<section class="cs-panel">${title('D41 / Archive','No filed copies')}
      <p>Extract with a document to record its source, alternative interpretations and delivery. The log records only successful returns.</p>
      ${link('first','Current briefing',()=>visit('briefing'))}</section>`;
    const o=opBy(chosen.op),file=o.evidence,d=c.decisions.find(entry=>entry.choice===chosen.state);
    const notes=c.observations.filter(r=>chosen.corroboration.includes(r.id));
    return `<div class="cs-grid cs-files">
      <section class="cs-panel">${title('Document room',c.evidence.length+' / 18 recovered')}
        <div class="cs-index">${[...c.evidence].reverse().map(e=>link('file-'+e.op,
          `<span>${opBy(e.op).evidence.title}</span><em>Rev ${e.rev}</em>`,
          ()=>visit('evidence',{id:e.op}),'',e===chosen)).join('')}</div>
      </section>
      <article class="cs-paper">
        ${title(text(chosen.id)+' · '+(d?'Disclosed':text(chosen.state)),file.title)}
        <p>${file.origin} · ${location(o)}</p>
        <div>${caption('Statement in this copy')}<p>${file.claim}</p></div>
        <div>${caption('Possible readings')}<ul>${file.interpretations.map(line=>`<li>${line}</li>`).join('')}</ul></div>
        <div>${caption('Custody · '+code(o)+' / Rev '+chosen.rev)}
          <p>${text(chosen.source)} · ${text(chosen.route)} · ${text(chosen.berth)}</p>
          ${notes.map(r=>`<p>Rev ${r.rev} · ${text(r.summary)}</p>`).join('')}
        </div>
        ${d?`<div>${caption('Decision · Rev '+d.rev)}<p>${text(d.summary)}</p></div>`:''}
        ${chosen.state==='sealed'?link('seal','Review choices',()=>visit('briefing')):link('review','Review operation',()=>archive(o.id))}
      </article>
    </div>`;
  }
  function factions(){
    return `<section class="cs-panel">
      ${title('D41 / Petitioners','Three interests')}
      <p>Each filed decision changes standing, bounded from −100 to +100. At +30 a trusted party can sponsor a follow-up for 25 cr. At −30 it files an objection. These terms apply only to this inquiry.</p>
      <div class="cs-three">${FACTIONS.map(f=>{
        const rep=c.rep[f.id], state=standing(rep),latest=c.decisions.at(-1);
        return `<section class="cs-card" style="--brand:${f.colour}">
          <div class="cs-party">${seal(f)}${f.name}</div>
          ${caption(f.regions.map(id=>SYSTEMS[id].name).join(' · '))}
          <div class="cs-rep" style="--score:${50+rep/2}%"></div>
          <div class="cs-line"><strong>${signed(rep)} · ${state}</strong>${latest?`<span>Last decision ${signed(latest.delta[f.id])}</span>`:''}</div>
          <p>${f.interest}</p><p>${f.relations}</p>
          ${caption(state==='contested'?'Written objection':'Contract interest')}
          <p>${state==='contested'?f.objection:f.contract}</p>
        </section>`;
      }).join('')}</div>
      ${mandates()}
      ${link('why','See decision history',()=>visit('log'))}
    </section>`;
  }
  function frontier(){
    return `<div class="cs-grid">
      <section class="cs-panel">
        ${title('Campaign chart · '+SYSTEMS[system].name,'Gate network')}
        ${routeMap(system,op?.system)}
        <p>Reach ↔ Lyra supports heavy ships. Lyra ↔ Veil requires your regular ship. Rime and Ione provide orbital service only.</p>
        ${op?`<p>${code(op)} · ${location(op)}${status.block?' · '+text(status.block):''}</p>`:''}
        ${op&&status.block?directions(op):link('back','Current case',()=>visit('briefing'))}
      </section>
      <section class="cs-panel">
        ${title('Competing claims','Regional influence')}
        <p>While a restriction is active, only its steward can sponsor local case work. Ordinary markets stay open.</p>
        ${Object.values(SYSTEMS).map(s=>{
          const r=c.regions[s.id],active=r.through>c.receipts.length;
          return `<div class="cs-inset">${caption(s.name+' / '+s.security)}
            <p>${tally(r.influence)}</p>
            ${r.access?`<p>${party(r.authority).name} · ${text(r.access)}</p>`:''}
            ${active?`<p class="cs-warn">Through OP ${number(r.through)} · ${text(r.disruption)}</p>`:'<p class="cs-detail">No active restriction</p>'}
          </div>`;
        }).join('')}
      </section>
    </div>`;
  }
  function log(){
    return `<section class="cs-panel">
      <div class="cs-line">${title('Case ledger · '+c.receipts.length+' returns','Dispatch log')}
        <strong>${money(c.paid)} earned · ${money(c.fund)} in trust</strong>
      </div>
      ${c.receipts.length?'':'<p>No extractions yet. Accept the current dispatch in Briefing.</p>'}
      ${[...c.receipts].reverse().map(r=>{
        const o=opBy(r.op),d=decision(r.op);
        return `<section class="cs-inset">
          <div class="cs-line">${caption(code(o)+' · '+o.title+' / Rev '+r.rev)}<strong>+${money(r.reward)}</strong></div>
          <p>${text(r.summary)} · ${text(r.route)} · ${(r.ticks/120).toFixed(1)} s</p>
          ${d?`<div>${caption('Decision · '+party(d.faction).name+' / Rev '+d.rev)}
          <p>${text(d.summary)}</p><p>${tally(d.delta)}</p>
          <p class="cs-detail">${text(d.disruption)} ${text(d.access)}</p></div>`:''}
          ${link('receipt-'+r.op,'Inspect '+code(o),()=>visit('evidence',{id:r.op}))}
        </section>`;
      }).join('')}
    </section>`;
  }
  const panel={briefing:brief,chapters,evidence:documents,factions,frontier,log};
  return `<section class="cs" aria-label="Corporate Sovereignty">
    <div class="cs-top">
      <div class="cs-id">Corporate Sovereignty <span>${number(c.receipts.length)} / 18</span></div>
      <div class="cs-tools" role="group" aria-label="Case sections">${Object.entries(tabs).map(([id,label])=>
        link(id,label,()=>visit(id),'',page===id)).join('')}</div>
    </div>
    ${panel[page]()}
  </section>`;
}
