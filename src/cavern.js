// Glasswing Bore. A physical test article built across the central Rift.
// Every part, including the luminous rails, is a closed, full-size solid.
// Nothing here mutates the cached terrain, sites or shared landmark catalogue.
const id='glasswing-v1';
const basalt=0x504654, umber=0x915f52, graphite=0x293343, nickel=0x7d8b97;
const amber=0xff861c, ice=0x42edff, jade=0x37f7bc;
const sides=[-1,1];

function build(){
  const solids=[];
  function part(x0,x1,y0,y1,z0,z1,paint,finish='metal'){
    solids.push(Object.freeze({site:id,form:'solid',finish,paint,
      min:Object.freeze([x0,y0,z0]),max:Object.freeze([x1,y1,z1])}));
  }
  // A continuous rectangular shell per section. The larger middle section's
  // shoulders meet the two smaller end walls across the entire change in bore.
  function shell(start,end,width,bottom,top,outer,crown,coat){
    part(-outer,outer,-50,bottom,start,end,graphite,coat);
    part(-outer,outer,top,crown,start,end,basalt,coat);
    part(-outer,-width,bottom,top,start,end,basalt,coat);
    part(width,outer,bottom,top,start,end,basalt,coat);
  }
  shell(-560,560,308,126,566,400,636,'ore');
  for(const end of sides){
    const a=end<0?-1600:560,b=end<0?-560:1600;
    shell(a,b,112,204,396,400,620,'conduit');
    // Runway rails and illuminated structural frames. Alternate cyan and
    // green lighting so the approach and departure shafts read differently.
    const color=end>0?ice:jade;
    for(const side of sides){
      const pair=(lo,hi)=>side===1?[lo,hi]:[-hi,-lo];
      part(...pair(102,112),222,242,a,b,graphite);
      part(...pair(99,102),228,232,a,b,color,'light');
      part(...pair(51,56),204,206,a,b,amber,'light');
      part(...pair(26,32),394,396,a,b,color,'light');
      for(let j=0;j<8;j++){
        const z=a+65+130*j;
        part(...pair(94,112),242,396,z-7,z+7,nickel);
        part(...pair(79,94),357,396,z-7,z+7,graphite);
        part(...pair(91,94),279,333,z-3,z+3,color,'light');
        part(...pair(66,79),367,396,z-7,z+7,graphite);
      }
    }
    for(let j=0;j<8;j++){
      const z=a+65+130*j;
      part(-66,66,380,396,z-7,z+7,nickel);
      part(-41,41,376,380,z-3,z+3,color,'light');
    }
    // A portal at each end, and two more facing into the chamber.
    for(const z of [end*1610,end*550]){
      const frame=(x0,x1,y0,y1,paint,finish)=>part(x0,x1,y0,y1,z-10,z+10,paint,finish);
      frame(-150,150,388,434,graphite,'hazard');
      frame(-108,108,381,388,color,'light');
      frame(-150,150,170,212,graphite);
      frame(-66,66,434,486,graphite,'glyph');
      frame(-66,66,142,170,graphite,'windows');
      for(const s of sides){
        frame(s*105-39,s*105+39,434,443,nickel);
        frame(s*105-32,s*105+32,443,449,color,'light');
        frame(s*126-24,s*126+24,212,388,nickel,'hazard');
        frame(s*98-4,s*98+4,240,360,color,'light');
        frame(s*177-24,s*177+24,126,467,graphite,'windows');
        frame(s*177-24,s*177+24,467,480,amber,'light');
      }
    }
  }

  // Crystal galleries in the expanded chamber. Stagger the exposed layers
  // and leave a wide central aperture clear for the high-speed crossing.
  for(const s of sides){
    for(let i=0;i<9;i++){
      const z=i*120-480;
      const x=s*(235+Math.round(38*Math.cos(i*1.7+s)));
      const rise=219+Math.round(70*Math.sin(i*2+s));
      part(x-52,x+52,126,rise,z-38,z+38,basalt,'ore');
      part(x-35,x+35,rise,rise+16,z-34,z+34,graphite);
      part(x-30,x+30,rise+16,rise+21,z-30,z+30,ice,'light');
      part(x-26,x+26,rise+21,550,z-22,z+22,i%2?0x319ca5:0x6084c1,'glass');
      part(x-43,x+43,512,566,z-35,z+35,basalt,'ore');
      part(s*86-3,s*86+3,126,130,z-34,z+34,amber,'light');
    }
    part(s*289-19,s*289+19,271,330,-560,560,graphite,'windows');
    part(s*289-19,s*289+19,330,335,-560,560,amber,'light');
  }

  // Buttresses root the bore in the opposite cliffs. The staggered rock
  // courses also enclose the chamber shoulders at z = ±560.
  for(const s of sides){
    for(let i=0;i<20;i++){
      const z=i*160-1600;
      const h=610+Math.round(127*Math.cos(i*.76+s)+68*Math.sin(i*3.2));
      const span=622+Math.round(65*Math.cos(i*1.33));
      const flank=(x0,x1,y0,y1,paint)=>part(...(s>0?[x0,x1]:[-x1,-x0]),y0,y1,z,z+160,paint,'stone');
      flank(400,span,-50,h,umber);
      flank(span,span+184,-50,h-203,basalt);
      flank(span+184,span+315,-50,h-307,umber);
      flank(190,400,620,Math.max(660,h+113),basalt);
      flank(73,190,620,Math.max(655,h+52),umber);
    }
    // Step the rock around the lit portal. Narrow cap stones connect
    // the buttresses overhead without crossing the flight aperture.
    for(const f of sides){
      for(let j=0;j<14;j++){
        const reach=819-j*24,lip=j<10?206+Math.round(9*Math.cos(j+s)):154-36*(j-10);
        const depth=188-j*8+Math.round(18*Math.sin(j*2+s));
        const z=f*(1600+depth/2),y=112+j*38;
        const x0=s>0?lip:-reach,x1=s>0?reach:-lip;
        part(x0,x1,j?y-38:-50,y,z-depth/2,z+depth/2,j%4?umber:basalt,'stone');
      }
    }
    const z=s*1632;
    part(-46,46,568,606,z-32,z+32,basalt,'stone');
  }
  return Object.freeze(solids);
}

// The route lies inside the legacy valley's 103 m elevation cap. The
// chamber's 126 m floor is above every terrain knot touching its footprint.
let shell;
const stations=[
  [1520,'South portal'],[935,'Intake'],[445,'Gallery inlet'],[0,'Glasswing vault'],
  [-785,'Spillway'],[-1500,'North portal'],[-2150,'Clear sky']
];

export function prepareCavern(g){
  g.pos=[0,300,2660];
  g.route=stations.map(([z,name],i)=>({id:id+'/'+i,name,pos:[0,300,z],normal:[0,0,-1],radius:66}));
  g.sites=Object.freeze([...g.sites,Object.freeze({id,name:'Glasswing Bore',x:0,z:0,
    region:'rift',kind:'bore',ground:g.terrain.height(0,0),pos:Object.freeze([0,300,0])})]);
  g.boxes=Object.freeze([...g.boxes,...(shell??=build())]);
}
