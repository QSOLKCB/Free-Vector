// SPDX-License-Identifier: Apache-2.0
// Original instruments for FV-008. Only this synthesis pass uses the noise
// sequence. No shared random source, live oscillator or server-side sample.
const rate=24000;
const tau=2*Math.PI;
const sine=x=>Math.sin(tau*x);
const pitch=n=>440*2**((n-69)/12);
const decay=(t,d)=>Math.exp(-d*t);
// Phase integral of an exponentially falling frequency, measured in cycles.
const fall=(t,from,to,k)=>to*t+(from-to)*(1-decay(t,k))/k;

// Lantern Watch and The Drop Hammer. These eight-bar counterpoints enter
// against Redshift Relay's 144 BPM transport and its minor chord sequence.
// Delay tails wrap over the loop seam. Offbeats use the same 2500 frames.
function instrument(c,hammer){
  const row=2500,buffer=c.createBuffer(1,row*16*8,rate);
  const out=buffer.getChannelData(0);
  function note(at,n,level,echo){
    const start=at*row,f=pitch(n),end=row*(hammer?4:7);
    for(let i=0;i<end;i++){
      const t=i/rate;
      const attack=Math.min(1,i/120,(end-1-i)/400);
      const sound=hammer
        ? (.64*sine(fall(t,f*2.7,f,41))+.18*sine(t*f*3.46))*decay(t,14)
        : (.52*Math.sin(tau*t*f+1.4*decay(t,9)*sine(f*1.501*t))+.26*sine(t*f*2.002))*decay(t,5);
      const value=attack*level*sound;
      out[(start+i)%out.length]+=value;
      out[(start+i+echo*row)%out.length]+=.27*value;
    }
  }
  [30,26,33,28,35,26,30,25].forEach((root,bar)=>{
    const third=[30,35,25].includes(root)?3:4;
    if(hammer){
      for(const pos of [0,3,7,8,11,14])note(bar*16+pos,root+(pos%2?19:0),pos%2?.085:.28,1);
    }else{
      const shape=bar%2?[12,7,third,0]:[0,third,7,14];
      for(const [i,pos] of [0,5,9,12].entries())note(bar*16+pos,root+36+shape[i],i===0?.2:.135,3);
    }
  });
  return buffer;
}

export function synthesize(c){
  const bank={lantern:instrument(c,false),hammer:instrument(c,true)};
  let seed=0x82d8c713;
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  }
  function sound(name,seconds,wave){
    const clip=c.createBuffer(1,Math.round(rate*seconds),rate);
    const data=clip.getChannelData(0);
    let rumble=0;
    for(let i=0;i<data.length;i++){
      const hiss=noise();
      rumble+=.055*(hiss-rumble);
      const envelope=Math.min(1,i/48,(data.length-1-i)/240);
      data[i]=envelope*wave(i/rate,hiss,rumble);
    }
    bank[name]=clip;
  }
  // A single continuously retuned drive layer carries gear teeth at low
  // throttle and a rough, raised whine when fuel bypass is open.
  sound('drive',2,(t,h,r)=>.46*sine(42*t+.12*sine(4*t))+.25*sine(83*t)+
    .17*sine(296*t+.24*sine(5*t))+.11*r+.015*h);
  sound('jet',.29,(t,h,r)=>(.17*h+.52*r+.14*sine(fall(t,182,70,11)))*decay(t,14));
  sound('bypass',.64,(t,h,r)=>(.74*r+.1*h+.21*sine(fall(t,54,281,7)))*decay(t,5));
  sound('rail',.83,(t,h,r)=>.4*sine(fall(t,184,43,32))*decay(t,6)+
    .16*sine(fall(t,1300,91,78))*decay(t,32)+.42*r*decay(t,5)+.19*h*decay(t,61));
  sound('plasma',.59,t=>.25*Math.sin(tau*fall(t,452,76,19)+2.1*sine(97*t))*decay(t,7));
  sound('beam',.26,t=>.15*(sine(fall(t,1600,430,26))+.5*sine(872*t))*decay(t,15));
  sound('torpedo',1.12,(t,h,r)=>.39*sine(fall(t,124,32,19))*decay(t,6)+
    (t<.088?0:(.17*sine(fall(t-.088,225,641,1.7))+.18*h+.61*r)*Math.sin(Math.PI*(t-.088)/1.032)**2));
  sound('screen',.48,t=>.25*Math.sin(tau*fall(t,361,1047,21)+2.7*decay(t,5)*sine(127*t))*decay(t,9));
  sound('plate',.63,(t,h,r)=>.44*r*decay(t,12)+.21*h*decay(t,71)+
    (.21*sine(188*t)+.11*sine(510*t)+.08*sine(917*t))*decay(t,9));
  sound('short',.62,(t,h,r)=>(.21*h+.42*r+.1*sine(662*t))*
    (sine(19*t+2*t*t)>.27?1:.1)*decay(t,6));
  sound('reactor',1.8,(t,h,r)=>.23*sine(fall(t,508,39,4))*decay(t,1.8)+
    (.15*h+.74*r)*(.5+.5*sine(8*t))*decay(t,1.8));
  sound('breach',2.4,(t,h,r)=>{
    let value=(.83*r+.09*h)*decay(t,1.7);
    for(const onset of [0,.14,.41,.58]){
      if(t<onset)break;
      const age=t-onset;
      value+=Math.min(1,age*500)*(.28*sine(fall(age,138,31+onset*20,19))+.13*h)*decay(age,5);
    }
    return value;
  });
  sound('cut',.46,(t,h,r)=>(.14*h+.23*r+.16*sine(78*t+.33*sine(165*t)))*
    (.62+.38*sine(42*t))*decay(t,5));
  sound('press',1.23,(t,h,r)=>{
    const phase=t%.41;
    return (.37*r+.21*sine(fall(phase,173,48,38))+.14*sine(351*phase))*
      Math.min(1,phase*600)*decay(phase,10);
  });
  sound('clamp',.83,(t,h,r)=>.3*sine(fall(t,198,58,28))*decay(t,10)+
    .32*r*decay(t,16)+(t<.19?0:.13*sine(554.365*(t-.19))*decay(t-.19,7)));
  sound('field',1.7,t=>.2*(sine(41*t)+.75*sine(fall(t,82,331,1.8))+
    .52*sine(fall(t,323,41,2.7)))*Math.sin(Math.PI*t/1.7)**2);
  return bank;
}
