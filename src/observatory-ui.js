// SPDX-License-Identifier: Apache-2.0
// A browser-only measurement desk. No access to the captain, controls or saved preferences.
import {WORKLOADS} from './observatory-workloads.js';

const tiers=['retro','classic','high','ultra'];
const number=(v,places=0)=>Number.isFinite(v)?v.toFixed(places):'—';
const rate=n=>number(n,n<1?3:1);
const time=s=>Math.floor(s/60)+'m '+String(Math.floor(s%60)).padStart(2,'0')+'s';
const memory=b=>Number.isFinite(b)?number(b/1048576,1)+' MiB':'—';
const resolution=b=>Array.isArray(b)?b.join('×'):'—';
const active=p=>p==='warmup'||p==='running';
const statusText={warmup:'Warming up',running:'Measuring',complete:'Recorded',stopped:'Stopped',failed:'Run failed'};
const title=id=>WORKLOADS.find(w=>w.id===id)?.title??id;
const metric=(name,label)=>`<span>${label}<b data-obs="${name}">—</b></span>`;
const options=rows=>rows.map(([v,s])=>`<option value="${v}">${s}</option>`).join('');
const qualityList=tiers.map(t=>[t,t]);
const graph=(name,label,scale)=>`
  <div class="ob-graph">
    <div><span>${label}</span><b data-obs="${name}">—</b><small>${scale}</small></div>
    <svg role="img" aria-label="${label} over the latest 180 frames" data-plot="${name}" viewBox="0 0 336 68" preserveAspectRatio="none">
      <path class="ob-grid" d="M0 17H336M0 34H336M0 51H336M56 0V68M112 0V68M168 0V68M224 0V68M280 0V68"/>
      <path class="ob-floor"/>
      <path class="ob-line"/>
      <path class="ob-ref"/>
    </svg>
  </div>`;
const graphs=()=>graph('fps','Frame rate','60 FPS goal')+graph('latency','Frame time','16.67 ms budget');
const counters=()=>`
  <div class="ob-counters">
    ${metric('hz','Ticks / s')}${metric('calls','Draws')}${metric('triangles','Triangles')}${metric('particles','Particles')}
    ${metric('voices','Voices')}${metric('gpu','GPU ms')}${metric('heap','JS heap')}${metric('textures','Textures')}
  </div>`;

function markup(){
  return `
    <div class="ob-bench">
      <div class="ob-title">
        <div>
          <small>Free-Vector &nbsp; / &nbsp; FV–010</small>
          <h2>Flight observatory</h2>
        </div>
        <button id="obs-back">Main menu</button>
      </div>
      <div class="ob-columns">
        <div class="ob-plan">
          <div class="ob-band"><b>Flight plan</b><span id="obs-seed"></span></div>
          <label>Workload<select id="obs-workload">${options(WORKLOADS.map((w,i)=>[w.id,String(i+1).padStart(2,'0')+' · '+w.title]))}</select></label>
          <p id="obs-brief"></p>
          <div class="ob-pair">
            <label>Mode<select id="obs-mode"><option value="single">One tier</option><option value="compare">Compare four</option></select></label>
            <label>Quality<select id="obs-quality">${options(qualityList)}</select></label>
            <label>Duration<select id="obs-seconds">
              ${options([[1,'1 s · Probe'],[5,'5 s · Probe'],[15,'15 s'],[60,'1 min'],[1200,'20 min'],[1800,'30 min'],[3600,'60 min']])}
            </select></label>
            <label>Counters<select id="obs-detail"><option value="full">Live</option><option value="minimal">Minimal</option></select></label>
          </div>
          <div class="ob-toggles">
            <label><input type="checkbox" id="obs-audio" checked>Sound</label>
            <label><input type="checkbox" id="obs-particles" checked>Particles</label>
          </div>
          <p id="obs-notes"></p>
          <button id="obs-run" class="primary">Run flight</button>
          <p id="obs-error" role="alert"></p>
        </div>
        <div class="ob-data">
          <div class="ob-band"><b data-obs="title">Flight recorder</b><span class="ob-state" data-obs="verdict">Not run</span></div>
          <div class="ob-plots">${graphs()}</div>
          <p data-obs="notes">Start a flight to plot measured intervals. Dashed lines mark the 60 FPS goal. A dash means no reading.</p>
          ${counters()}
          <div class="ob-counters">
            ${metric('p50','Median ms')}${metric('p95','P95 ms')}${metric('p99','P99 ms')}${metric('max','Max ms')}
            ${metric('low1','1% low FPS')}${metric('low01','0.1% low FPS')}${metric('ticks','Total ticks')}${metric('frames','Intervals')}
          </div>
          <div class="ob-source">
            <small>WebGL 2 &nbsp; / &nbsp; <b data-obs="display">Drawing buffer</b></small>
            <span data-obs="renderer">The renderer and drawing buffer are recorded with each flight.</span>
            <div data-obs="run"></div>
          </div>
        </div>
      </div>
      <div class="ob-history">
        <div class="ob-band"><b>Run log</b><button id="obs-export" disabled>Export JSON</button></div>
        <p id="obs-annotation">This session keeps eight summaries and the latest full trace. Runs leave your preferences and career unchanged.</p>
        <div id="obs-records"></div>
      </div>
    </div>
    <div class="ob-running" hidden>
      <div class="ob-scope">
        <div class="ob-band"><b data-obs="title"></b><span data-obs="phase"></span></div>
        <span data-obs="elapsed"></span>
        <progress max="1" value="0" aria-label="Progress through this recording"></progress>
        <div class="ob-plots">${graphs()}</div>
        ${counters()}
        <p data-obs="notes"></p>
      </div>
      <button id="obs-stop">Stop run &nbsp; / &nbsp; Esc</button>
    </div>`;
}

function plot(node,values,target){
  const top=Math.max(target*1.2,...values);
  const y=v=>(67-v/top*65).toFixed(2);
  const x=i=>values.length<2?'0':(i*336/(values.length-1)).toFixed(2);
  const line=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join('');
  node.querySelector('.ob-line').setAttribute('d',line);
  node.querySelector('.ob-floor').setAttribute('d',values.length<2?'':line+'V68H0Z');
  node.querySelector('.ob-ref').setAttribute('d','M0 '+y(target)+'H336');
}

function display(panel,values){
  for(const el of panel.querySelectorAll('[data-obs]')){
    const name=el.dataset.obs;
    if(name in values)el.textContent=values[name];
  }
}

function update(panel,snapshot,live){
  const {config,renderer,intervalsMs=[]}=snapshot;
  const m=live?snapshot:snapshot.metrics??{};
  const r=live?snapshot.resources:snapshot.resources?.last;
  const samples=intervalsMs.slice(-180).filter(x=>Number.isFinite(x)&&x>0);
  const ms=live?snapshot.lastMs:m.meanMs;
  const bytes=r?.textureBytes;
  const name=title(config.id)+' · '+config.quality;
  const settings=[config.detail,config.audio?'sound':'muted',config.particles?'particles':'no particles'];
  display(panel,{
    title:name,fps:rate(m.fps),latency:number(ms,2)+' ms',hz:rate(m.ticksPerSecond),
    calls:number(r?.calls),triangles:number(r?.triangles),particles:number(r?.particles),
    voices:number(r?.voices),gpu:number(live?snapshot.gpuMs:snapshot.gpu?.meanMs,2),
    heap:memory(r?.heapBytes),textures:number(r?.textures),
    notes:live?`${number(snapshot.frames)} intervals · ${number(snapshot.transitionCount)} transitions`:
      `Run means · last ${samples.length} intervals plotted. ${number(r?.geometries)} geometries · ${memory(bytes)} estimated texture storage.`,
    p50:number(m.p50Ms,2),p95:number(m.p95Ms,2),p99:number(m.p99Ms,2),max:number(m.maxMs,2),
    low1:rate(m.low1Fps),low01:rate(m.low01Fps),ticks:number(snapshot.ticks),frames:number(snapshot.frames),
    display:resolution(renderer?.buffer)+' · '+number(renderer?.dpr,2)+'× DPR',
    run:number(snapshot.elapsedMs/1000,1)+' s measured · '+settings.join(' · '),
    renderer:renderer?.device||'Renderer unavailable',verdict:snapshot.status
  });
  panel.dataset.status=snapshot.status;
  plot(panel.querySelector('[data-plot="fps"]'),samples.map(v=>1000/v),60);
  plot(panel.querySelector('[data-plot="latency"]'),samples,1000/60);
}

function summary(report){
  const {config,renderer,resources,frames,ticks,phase,status,metrics,elapsedMs,transitionCount,errors,warnings,gpu}=report;
  const probe=config.seconds<15||config.warmup<2;
  return {id:config.id,quality:config.quality,detail:config.detail,seconds:config.seconds,config,phase,
    build:'FV-015',status:probe?'INCOMPLETE':status,metrics,frames,ticks,elapsedMs,transitionCount,resources,errors,warnings,gpu,
    reason:probe?'Diagnostic probe outside the reference protocol':undefined,
    renderer:renderer?.device,rendererInfo:renderer,tailMs:report.intervalsMs?.slice(-180)??[]};
}

function download(data){
  const link=document.createElement('a');
  link.download='Free-Vector-Observatory-'+Date.now()+'.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}

// Keep the same native selectors as the port and flight settings so the
// shared controller layer can disarm and re-arm on a change of context.
export function createObservatoryUI(root,api){
  const select=selector=>root.querySelector(selector);
  const field=name=>select('#obs-'+name);
  let openPanel=false,desk,inFlight,displayed=null,nextDraw=0,latest=null;
  let history=[],queue=[],comparison=[];
  function settings(){
    const scene=WORKLOADS.find(w=>w.id===field('workload').value);
    const seconds=Number(field('seconds').value);
    const multi=field('mode').value==='compare';
    field('seed').textContent='Seed '+scene.seed;
    field('brief').textContent=scene.brief;
    field('quality').disabled=multi;
    field('run').textContent=multi?'Run all four tiers':'Run flight';
    const span=seconds>=1200?'Long observation. Use the workstation runner for endurance qualification. ':
      seconds<15?'Short diagnostic probe. ':'';
    const config=multi?'Retro → Classic → High → Ultra. Each starts with a fresh 2 s warm-up. ':'One 2 s warm-up. ';
    field('notes').textContent=span+config+'Total target '+time((seconds+2)*(multi?4:1))+'.';
  }
  function rows(){
    const buttons=history.slice().reverse().map(row=>{
      const button=document.createElement('button');
      button.dataset.status=row.status;
      for(const text of [title(row.id)+' · '+row.seconds+' s',row.quality,rate(row.metrics?.fps)+' FPS',row.status]){
        const cell=document.createElement('span');
        cell.textContent=text;
        button.append(cell);
      }
      button.onclick=()=>{
        update(desk,{...row,renderer:row.rendererInfo,intervalsMs:row.tailMs},false);
        select('.ob-data').scrollIntoView({block:'nearest'});
      };
      return button;
    });
    field('records').replaceChildren(...buttons);
    field('export').disabled=!latest;
  }
  function finish(){
    latest=api.report();
    const row=summary(latest);
    history.push(row);
    if(history.length>8)history.shift();
    if(row.phase!=='complete'){
      queue=[];
      field('error').textContent=row.errors?.join(' · ')||'Stopped early. The incomplete result remains in the run log.';
    }
    if(comparison.length||queue.length)comparison.push(row);
    if(queue.length)return;
    scope(false);
    update(desk,{...latest,status:row.status},false);
    rows();
    if(comparison.length===4){
      const cards=comparison.filter(r=>r.phase==='complete');
      const best=cards.length===4&&row.seconds>=15&&cards.filter(r=>r.status==='PASS'&&r.metrics?.p95Ms<=1000/60).at(-1);
      field('annotation').textContent=best?
        `${title(row.id)} · ${best.quality.toUpperCase()} was the highest tested tier at 60 FPS with P95 within 16.67 ms. Verify with longer runs.`:
        'No recommendation. Compare four complete runs of at least 15 s against the mean FPS and P95 targets.';
    }else field('annotation').textContent='Select a run to inspect it. Export keeps the last eight summaries and the latest full recording. Leaving the desk clears them.';
    comparison=[];
    field('run').focus({preventScroll:true});
  }
  function scope(running){
    desk.hidden=running;
    inFlight.hidden=!running;
    root.classList.toggle('ob-flying',running);
    if(running)field('stop').focus({preventScroll:true});
  }
  function begin(config){
    try{
      api.start(config);
      displayed=null;
      nextDraw=0;
    }catch(error){
      queue=[];comparison=[];
      scope(false);
      field('error').textContent=error.message;
    }
  }
  function run(){
    if(queue.length||active(api.status()?.phase))return;
    const id=field('workload').value;
    const seed=WORKLOADS.find(w=>w.id===id).seed;
    const multi=field('mode').value==='compare';
    const config={id,seed,seconds:Number(field('seconds').value),warmup:2,detail:field('detail').value,
      audio:field('audio').checked,particles:field('particles').checked};
    queue=(multi?tiers:[field('quality').value]).map(quality=>({...config,quality}));
    field('error').textContent='';
    begin(queue.shift());
    render();
  }
  function render(){
    if(!openPanel)return;
    const state=api.status();
    const phase=state?.phase;
    if(!phase||phase==='idle')return;
    if(active(phase)){
      const now=performance.now();
      if(displayed===phase&&(now<nextDraw||select('.ob-scope').hidden))return;
      nextDraw=now+250;
      displayed=phase;
      const live=api.live();
      if(!live?.config)return;
      const minimal=live.config.detail==='minimal';
      select('.ob-scope').hidden=minimal;
      if(inFlight.hidden)scope(true);
      if(minimal)return;
      const warm=phase==='warmup';
      const elapsed=(warm?live.warmupMs:live.elapsedMs)/1000;
      const duration=warm?live.config.warmup:live.config.seconds;
      const index=comparison.length+1;
      const group=queue.length||comparison.length?' · Tier '+index+' / 4':'';
      const wall=duration>=1200?'Endurance':'Wall time';
      update(inFlight,live,true);
      display(inFlight,{phase:statusText[phase],elapsed:wall+' '+time(elapsed)+' / '+time(duration)+group});
      select('progress').value=Math.min(1,elapsed/Math.max(.001,duration));
    }else if(displayed!==phase&&phase in statusText){
      displayed=phase;
      finish();
    }else if(queue.length)begin(queue.shift());
  }
  function back(){
    if(!openPanel)return;
    if(active(api.status()?.phase)){
      queue=[];
      api.stop();
      render();
    }else if(queue.length){
      queue=[];comparison=[];
      scope(false);rows();
    }else api.exit();
  }
  function open(){
    if(openPanel)return;
    root.innerHTML=markup();
    root.hidden=false;
    openPanel=true;
    desk=select('.ob-bench');
    inFlight=select('.ob-running');
    field('quality').value=tiers.includes(api.quality)?api.quality:'high';
    field('seconds').value='15';
    for(const name of ['mode','workload','seconds'])field(name).oninput=settings;
    field('run').onclick=run;
    field('stop').onclick=back;
    field('back').onclick=back;
    field('export').onclick=()=>download({schema:'free-vector.observatory.session.v1',rows:history,latest});
    root.onkeydown=e=>{
      if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
    };
    settings();
    field('workload').focus({preventScroll:true});
    root.scrollTop=0;
  }
  function close(){
    root.hidden=true;
    root.classList.remove('ob-flying');
    root.replaceChildren();
    root.onkeydown=null;
    history=[];comparison=[];queue=[];
    latest=desk=inFlight=displayed=null;
    openPanel=false;
  }
  return {open,close,render,back};
}
