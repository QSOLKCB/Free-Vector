// SPDX-License-Identifier: Apache-2.0
// Read the current bindings each time the pilot opens the guide. There is no
// tutorial flag, simulation input or career transaction associated with it.
export function steeringKeys(key){
  return ['left','right','up','down'].map(key).join(' / ');
}

export function weaponKeys(key){
  const slots=Array.from({length:7},(_,i)=>key('slot'+(i+1)));
  return slots.join('')==='1234567'?'1–7':slots.join(' ');
}

export function flightCards(key){
  return [
    {id:'flight',label:'Flight',title:'First flight in the Kestrel',steps:[
      ['Steer',`Click the flight view to capture the mouse. Move gently or use ${steeringKeys(key)}. Roll with ${key('bankLeft')} / ${key('bankRight')}.`],
      ['Set speed',`${key('faster')} increases throttle, ${key('slower')} eases off. Hold ${key('boost')} for a burst of speed. On a standard pad, steer with the left stick and throttle with the right.`],
      ['Track a drone',`Follow the amber arrow. Hold left click or ${key('fire')} for three hits per drone. Esc pauses the flight. Change bindings under Settings → Keys or Controllers.`]
    ]},
    {id:'chart',label:'Chart',title:'From the map to the ring',steps:[
      ['Plan',`In ordinary flight, ${key('map')} freezes time on the chart. Click to set a waypoint. Clear it to follow the route again. Press ${key('map')}, then Resume.`],
      ['Find a port',`In Independent Pilot, choose First bearing before launch. With no contract, ${key('port')} cycles service gates. On a job, finish the objective first.`],
      ['Land','Fly through the lit service ring to dock. Clear your starting port by more than 600 m before returning to it. A waypoint alone cannot land your ship.']
    ]},
    {id:'trade',label:'Trade',title:'Courier Deck to Meridian',steps:[
      ['Load','Start Independent Pilot. At Courier Deck, buy one unit of Machine Parts in Market. Leave four free spaces for sealed freight.'],
      ['Deliver',`Book Priority freight in Contracts. Choose Peaceful on the Concourse. Launch, hold ${key('faster')} and fly straight through the ring at Meridian on the surface.`],
      ['Reinvest','Docking pays the contract. Sell your own parts in Market. Install gear in Outfitter. In Shipyard, compare Trade in with Keep both, which stores your previous ship here.']
    ]},
    {id:'career',label:'Career',title:'Keep your captain',steps:[
      ['Save','Port orders save as you confirm them. Dock to bank a flight. Discarding a flight restores your last berth and leaves any booked job active.'],
      ['Back up','Use Logbook → Export save before moving files, browsers or signing a charter. Use Import file in the new copy. An older save cannot rewind the same active captain.'],
      ['Choose your path','The Campaign tab offers Corporate Sovereignty. Open the case or keep flying independently. Story on the main menu follows a separate adventure.']
    ]},
    {id:'mining',label:'Mining',title:'Your first surface seam',steps:[
      ['Equip','Join the network on the Concourse, then sign the free Industry charter. Install the 400 CR field cutter in Outfitter. Leave three spaces free.'],
      ['Survey',`With no flight contract, use Industry → Survey → Mark for launch. Fly to the seam, face it, hold ${key('brake')} to brake and ${key('scan')} to scan.`],
      ['Recover',`Within 900 m at 90 m/s or less, hold ${key('mine')} to drill, then ${key('collect')} to collect. Check Loaded before docking. Loose ore is lost. Sell lots or refine in Works.`]
    ]},
    {id:'fleet',label:'Fleet',title:'Command a heavy ship',steps:[
      ['Practise','Choose Fleet Academy → Knife range to try a Shrike without buying one. Choose Peaceful to practise docking.'],
      ['Engage',`In combat, select a hostile with ${key('target')} and a subsystem with ${key('subsystem')}. Fire with ${key('fire')}. In ordinary fighter combat, ${weaponKeys(key)} selects a weapon and ${key('secondary')} fires secondary.`],
      ['Recover',`Clear the launch ring by 400 m. For a guided return, release steering and throttle, then press ${key('dock')}. For a manual pass, hold ${key('brake')} to slow and enter the green slip from outside.`]
    ]},
    {id:'jump',label:'Jump',title:'From Reach to Lyra',steps:[
      ['Climb',`Finish local jobs. At Courier Deck join the network, set First bearing to Sawtooth Yards, then hold ${key('faster')} + ${key('boost')} on the launch heading through the orbital ring.`],
      ['Cross','In Atlas, sign the free jump charter. Choose Lyra, check the fee, select Auto and launch. Leave the controls neutral. The ship must cross the lit gate.'],
      ['Arrive',`Follow guidance to Spindle. Press ${key('dock')} to toggle guidance. Dock to save the voyage. A heavy ship can fly Reach ↔ Lyra. Switch to a regular ship for Veil.`]
    ]}
  ];
}

export function showGuide(root,key){
  root.className='pilot-guide';
  const topics=document.createElement('div'), page=document.createElement('article');
  topics.setAttribute('role','group');
  topics.setAttribute('aria-label','First flight topics');
  page.id='pilot-card';
  page.setAttribute('aria-live','polite');
  page.setAttribute('aria-atomic','true');
  root.append(topics,page);
  const cards=flightCards(key);
  cards.forEach(({id,label,title,steps},index)=>{
    const button=document.createElement('button');
    button.textContent=label;
    // Reuse the menu's shoulder buttons and D-pad tab handling.
    button.dataset.tab='pilot-'+id;
    button.setAttribute('aria-controls',page.id);
    button.onclick=()=>{
      for(const item of topics.children)item.removeAttribute('aria-current');
      button.setAttribute('aria-current','page');
      const heading=document.createElement('h3'), list=document.createElement('ol');
      heading.textContent=title;
      for(const [name,text] of steps){
        const row=document.createElement('li'), lead=document.createElement('strong');
        lead.textContent=name;
        row.append(lead,' ',text);
        list.append(row);
      }
      page.replaceChildren(heading,list);
    };
    button.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const next=topics.children[(index+(e.key==='ArrowLeft'?-1:1)+cards.length)%cards.length];
      next.focus();
      next.click();
    };
    topics.append(button);
  });
  topics.firstChild.click();
  topics.firstChild.focus({preventScroll:true});
}
