import {expect,test} from 'bun:test';
import {viewport,project,unproject,zoom,selectPoint,course,tacticalChart} from '../src/chart.js';
import {layout} from '../src/atlas.js';

test('north-up navigation projects and selects every site at either world size',()=>{
  for(const extent of [32000,64000]){
    const overview=viewport(extent);
    const sites=layout(49619,extent).map(s=>({...s,pos:[s.x,505,s.z]}));
    expect(project(overview,-extent,-extent)).toEqual([0,0]);
    expect(project(overview,extent,extent)).toEqual([1,1]);
    for(const site of sites){
      const [u,v]=project(overview,site.x,site.z);
      const point=unproject(overview,u,v);
      expect(point[0]).toBeCloseTo(site.x,8);
      expect(point[1]).toBeCloseTo(site.z,8);
      const mark=selectPoint({sites},overview,u,v,500);
      expect(mark).toEqual({name:site.name,pos:site.pos});
      expect(mark.pos).not.toBe(site.pos);
    }
  }
});

test('cursor anchor survives zoom, pan stays on map, no snap to off-map sites',()=>{
  let view=viewport(64000);
  const fixed=unproject(view,.33,.72);
  for(let i=0;i<10;i++){
    view=zoom(view,.5,.33,.72);
    const [x,z]=unproject(view,.33,.72);
    expect(x).toBeCloseTo(fixed[0],8);
    expect(z).toBeCloseTo(fixed[1],8);
  }
  expect(view.span).toBe(2048);
  expect(zoom(view,100)).toEqual(viewport(64000));
  expect(viewport(32000,-90000,80000,6000)).toEqual({extent:32000,x:-29000,z:29000,span:6000});
  const g={sites:[{name:'Hidden',x:-3001,z:0,pos:[-3001,400,0]}],terrain:{height:()=>399}};
  expect(selectPoint(g,viewport(32000,0,0,6000),0,.5,100)).toEqual({name:'Pilot mark',pos:[-3000,549,0]});
});

test('bearing uses the horizontal plane, distance includes altitude',()=>{
  for(const [x,z,heading] of [[0,-1,'000°'],[1,0,'090°'],[0,1,'180°'],[-1,0,'270°'],[-1,-5000,'000°']]){
    expect(course([0,0,0],[x,0,z]).bearing).toBe(heading);
  }
  expect(course([0,0,0],[0,450,0])).toEqual({bearing:'—',distance:'450 M'});
  expect(course([0,0,0],[3000,4000,0]).distance).toBe('5.00 KM');
});

test('paused map uses one raster, releases captures and listeners and changes only the waypoint',()=>{
  const globals=['document','requestAnimationFrame','cancelAnimationFrame'];
  const previous=globals.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
  try{
    const callbacks=new Map(),events=new Map();
    let counter=0,captured=0,samples=0;
    globalThis.requestAnimationFrame=fn=>{callbacks.set(++counter,fn);return counter;};
    globalThis.cancelAnimationFrame=id=>callbacks.delete(id);
    const paint=()=>{for(const fn of callbacks.values())fn();callbacks.clear();};
    const noop=()=>{};
    const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
      {get:(obj,key)=>obj[key]??noop});
    globalThis.document={createElement:()=>({getContext:()=>context})};
    const canvas={
      style:{},setAttribute:noop,
      getBoundingClientRect:()=>({left:0,top:0,width:1160,height:760}),
      addEventListener(type,fn){expect(events.has(type)).toBe(false);events.set(type,fn);},
      removeEventListener(type,fn){expect(events.get(type)).toBe(fn);events.delete(type);},
      setPointerCapture(id){captured=id;},hasPointerCapture:id=>captured===id,
      releasePointerCapture(){captured=0;},
    };
    const send=(type,x,y)=>events.get(type)({type,button:0,pointerId:1,clientX:x,clientY:y,deltaY:-1,preventDefault:noop});
    const chart=tacticalChart(canvas,context,()=>({w:1160,h:760}),noop,noop,noop);
    const g={terrain:{extent:64000,mapHeight(){samples++;return 0;},height:()=>40},
      pos:[0,80,100],q:[0,0,0,1],sites:[],targets:[],visited:[],discovered:[],waypoint:null,progress:0,tick:901};
    const before=JSON.stringify(g);
    chart.map(g);chart.map(g);
    const initial=samples;
    expect(initial).toBeGreaterThan(0);
    expect(initial).toBeLessThan(65536);
    send('pointermove',400,380);
    send('pointerdown',400,380);
    send('pointerup',400,380);
    paint();
    expect(g.waypoint.pos).toEqual([0,190,0]);
    expect(samples).toBe(initial);
    expect(JSON.stringify({...g,waypoint:null})).toBe(before);
    send('wheel',400,380);paint();
    expect(samples).toBe(2*initial);
    send('pointerdown',400,380);
    send('pointermove',500,350);paint();
    expect(samples).toBe(2*initial);
    send('pointerup',500,350);paint();
    expect(g.waypoint.pos).toEqual([0,190,0]);
    expect(samples).toBe(3*initial);
    for(let i=0;i<5;i++){
      chart.map(g);
      send('pointerdown',400,380);
      chart.closeMap();
      expect(callbacks.size).toBe(0);
      expect(events.size).toBe(0);
      expect(captured).toBe(0);
      expect(canvas.style.pointerEvents).toBe('');
    }
  }finally{
    globals.forEach((name,i)=>{
      if(previous[i])Object.defineProperty(globalThis,name,previous[i]);
      else delete globalThis[name];
    });
  }
});
