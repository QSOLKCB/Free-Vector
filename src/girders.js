// Solid approach pylons and structural ribs. Each is wholly outside the
// dug mountain or wholly in one room. Faces can touch, never overlap.
export function girders(f){
  const site='mount:v1/'+f.id;
  function pier(origin,x,y,z,w,h,d,swap=false){
    const extent=swap?[d,h,w]:[w,h,d];
    const xyz=swap?[z,y,x]:[x,y,z];
    const min=xyz.map((v,i)=>origin[i]+v-extent[i]/2);
    const max=min.map((v,i)=>v+extent[i]);
    f.boxes.push({min,max,facility:f.id,site,role:'pier'});
  }
  for(const sign of [-1,1]){
    for(const {pos,normal} of f.portals){
      const west=!!normal[0], outward=normal[2]||normal[0];
      function post(x,y,z,w,h,d){pier(pos,x*sign,y,z*outward,w,h,d,west);}
      post(330,-105,41,78,910,82);
      post(274,0,17,34,438,34);
      post(330,437,41,26,174,34);
      post(330,573,41,9,98,12);
      post(329,-368,139,132,384,114);
      post(329,204,104,78,130,44);
      for(const y of [-119,-27,65])post(330,y,101,48,52,38);
    }
    // Leave the full gate, egress and diagonal links open on their
    // respective branch sides. No placement rolls or corrective retries.
    const arena=f.nodes.arena;
    const links={rift:[-1,0],iron:[1,0],ash:[-1,-1],glass:[0,0],verdant:[0,1]}[f.id];
    for(const z of [-640,-330,330,640]){
      if(sign===links[z>0?0:1])continue;
      // Full-height members at the outside corners and a return flange.
      pier(arena,sign*843,0,z,74,900,70);
      pier(arena,sign*786,0,z,40,900,94);
      pier(arena,sign*690,389,z,152,122,92);
      pier(arena,sign*690,-389,z,152,122,92);
    }
    for(const node of ['gate','escape']){
      const position=f.nodes[node];
      for(const z of [-144,144]){
        const side=node==='gate'?{iron:1,glass:-1}[f.id]:{ash:-1,verdant:1}[f.id];
        if(side===sign)continue;
        pier(position,sign*225,0,z,30,400,34);
        for(const y of [-184,184])pier(position,sign*105,y,z,210,32,34);
      }
    }
    for(const z of [-340,340])if(sign!==-1||z!==-340)
      pier(f.nodes.hub,sign*466,0,z,68,650,62);
    // Equipment banks along the back of the cavern, different by industry.
    for(const z of [-1,1]){
      if(sign===links[z>0?0:1])continue;
      const r=f.id==='glass'?5:f.id==='ash'?4:3;
      for(let i=0;i<r;i++){
        const height=f.id==='iron'?725:f.id==='glass'?220+(i*173)%395:
          f.id==='verdant'?276:f.id==='ash'?674:433;
        const x=sign*(320+i*89);
        pier(arena,x,-450+height/2,z*776,68,height,88);
      }
    }
  }
}
