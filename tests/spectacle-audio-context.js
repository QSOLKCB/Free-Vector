// SPDX-License-Identifier: Apache-2.0
// Instrumentation for logic replays only. No sound output and no fake
// measurements. Native signal and lifecycle checks live in the browser.
const param=()=>({value:1,setTargetAtTime(value){this.value=value;}});
export class AudioProbe {
  sampleRate=48000;
  currentTime=0;
  state='running';
  active=new Set();
  destination={};
  counts={nodes:0,buffers:0,samples:0};
  node(extra={}){
    this.counts.nodes++;
    return {outputs:new Set(),connect(n){this.outputs.add(n);return n;},
      disconnect(n){if(n)this.outputs.delete(n);else this.outputs.clear();},...extra};
  }
  createGain(){return this.node({gain:param()});}
  createStereoPanner(){return this.node({pan:param()});}
  createBiquadFilter(){return this.node({frequency:param()});}
  createDynamicsCompressor(){return this.node({threshold:param(),knee:param(),ratio:param()});}
  createConvolver(){return this.node();}
  createWaveShaper(){return this.node();}
  createBuffer(channels,length,rate){
    this.counts.buffers++;this.counts.samples+=channels*length;
    const data=Array.from({length:channels},()=>new Float32Array(length));
    return {duration:length/rate,sampleRate:rate,length,getChannelData:i=>data[i],
      copyToChannel:(values,i)=>data[i].set(values)};
  }
  createBufferSource(){
    const c=this;
    return this.node({playbackRate:param(),loop:false,start(at=c.currentTime){
      if(this.started)throw Error('Source started twice.');
      c.active.add(this);this.started=true;
      this.end=this.loop?Infinity:Math.max(c.currentTime,at)+this.buffer.duration/this.playbackRate.value;
    },stop(at=c.currentTime){
      if(!this.started)throw Error('Stopped before start.');
      this.end=at;
      if(at<=c.currentTime&&c.active.delete(this))this.onended?.();
    }});
  }
  advance(seconds){
    if(this.state!=='running')return;
    this.currentTime+=seconds;
    for(const v of this.active)if(v.end<=this.currentTime){
      this.active.delete(v);v.onended?.();
    }
  }
  async suspend(){this.state='suspended';}
  async resume(){this.state='running';}
  async close(){this.active.clear();this.state='closed';}
}
