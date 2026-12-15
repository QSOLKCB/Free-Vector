// SPDX-License-Identifier: Apache-2.0
// One local, type-free texture sheet. Coordinates start at the lower left,
// so the same stencil can run upright down a flank or point along local -Z.
import * as T from '../vendor/three/three.module.min.js';

export const PLATE=0, CHEVRON=1, LOUVRE=2, DRIVE=3, BEARING=4, BREACH=5, COIL=6, WINDOWS=7;
export const REGISTRY=Object.freeze({
  shrike:8, longhaul:9, resolute:10, ironclad:11, vanguard:12, dreadstar:13, ark:14, berth:15
});
const marks=['14','31','46','53','60','89','02','97'];
const digits=[
  '75557','26227','71747','71717','55711',
  '74717','74757','71111','75757','75717'
];
const steel=0x647182, ice=0xdaf4ff, coal=0x192534, amber=0xffb234, white=0xffffff;
function stencil(mark,x,y){
  const u=Math.floor((x-8)/7),v=Math.floor((y-7)/10);
  if(u<0||u>=7||u===3||v<0||v>=5)return;
  const code=digits[Number(mark[u<3?0:1])][4-v];
  if(code&(4>>(u%4)))return white;
}
function pigment(tile,x,y){
  if(tile>=8)return stencil(marks[tile-8],x,y);
  const u=(x-31.5)/31.5,v=(y-31.5)/31.5;
  const r=Math.hypot(u,v),a=Math.atan2(u,v);
  switch(tile){
    case PLATE:return white;
    case CHEVRON:return (x+Math.floor(y*.36))%16<8?coal:white;
    case LOUVRE:
      if(x<3||y<3||x>60||y>60)return coal;
      if(x<6||y<6||x>57||y>57)return steel;
      if(x===32||x===31)return 0x45596c;
      return y%8<3?0x0b1521:y%8<6?0x344252:y%8<7?0x748696:coal;
    case DRIVE:{
      if(r>1)return;
      const jet=Math.cos(24*a);
      if(r>.95)return steel;
      if(r>.84)return jet>.89?coal:0x98f6ff;
      if(r>.71)return jet<.36?coal:0x278ea9;
      if(r>.67)return ice;
      if(r>.49)return jet>.5?0x1ee0ff:0x37befc;
      if(r>.35)return 0x89ebff;
      return white;
    }
    case BEARING:
      if(r>1)return;
      if(v>.13&&Math.abs(u)<.095)return amber;
      if(r>.88)return Math.cos(a*16)>.81?ice:steel;
      if(r>.84||r<.36)return coal;
      if(r>.76||r<.49)return 0x93abb8;
      return 0x34415a;
    case BREACH:{
      // A deterministic heat fracture fixed in object space. No particles
      // and no calls to the simulation's random source.
      const edge=r+.086*Math.sin(7*a)+.048*Math.cos(17*a);
      if(edge>.86)return;
      const split=Math.sin(4*a+Math.sin(14*r)*.5+Math.cos(23*r)*.3);
      if(split>.963&&edge<.65)return edge<.31?amber:0xf75420;
      if(edge>.65)return 0x51332c;
      return edge<.35?0x170f19:0x311e24;
    }
    case COIL:
      if(Math.abs(u)>.86||Math.abs(v)>.91)return steel;
      if(y%10<2||x%20<3)return coal;
      return y%10<5?white:0xc5d1d2;
    case WINDOWS:
      if(x%8<2||y%16<9||(Math.floor(x/8)+Math.floor(y/16)*2)%5===0)return;
      return (x+y*3)%29<5?0xffdfa8:ice;
  }
}
export function shipSheet(){
  const rgba=new Uint8Array(256*256*4);
  for(let k=0;k<16;k++)for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const c=pigment(k,x,y);
    if(c===undefined)continue;
    const i=4*((64*(k>>2)+y)*256+64*(k%4)+x);
    rgba[i]=c>>16;rgba[i+1]=c>>8;rgba[i+2]=c;rgba[i+3]=255;
  }
  const map=new T.DataTexture(rgba,256,256);
  map.name='Registry, service plates and discharge rings';
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
