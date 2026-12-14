// Wall and machinery shaders share the surface world's tileable stone atlas.
// The original landscape works in graded display colours so haze matches it.
import { horizonShader } from './planet-sky.js';
export const wallVertex=`
  attribute float dug;
  varying float interior;
  varying vec3 p,n;
  void main(){
    interior=dug;
    p=position;
    n=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;

const patina=`
  uniform sampler2D stone,atlas;
  uniform vec3 haze;
  uniform float clock,detail,density,lighting,alarm;
  varying vec3 p,n;
  float sq(float x){return x*x;}
  float sat(float x){return clamp(x,0.,1.);}
  float line(float x,float r){
    float w=clamp(fwidth(x)*.62,.08,6.);
    return 1.-smoothstep(r-w,r+w,abs(x));
  }
  float grid(float x,float span){
    return abs(mod(x+.5*span,span)-.5*span);
  }
  float shine(float x,float r){
    return line(x,r)+lighting*.45*exp(-abs(x)/(r*3.4));
  }
  vec3 hazard(vec2 uv){
    float stripe=step(.5,fract((uv.x+uv.y)*.043));
    return mix(vec3(.044,.056,.08),vec3(1.,.58,.10),stripe);
  }
  vec3 signPanel(vec2 uv,float index,vec3 tint){
    vec2 st=texture2D(atlas,vec2(.5+.495*uv.x,1.-(index+.5-.45*uv.y)/8.)).rg;
    return vec3(.016,.037,.064)+vec3(.91,.98,1.)*st.x+tint*st.y;
  }
  vec2 planar(vec3 point){
    return abs(n.y)>.5?point.xz:vec2(abs(n.z)>.5 ? point.x : point.z,point.y);
  }
  vec3 finish(vec3 c){
    return detail<.5?floor(c*25.)/25.:c;
  }
`;

export const wallFragment=patina+`
  ${horizonShader}
  uniform bool graded;
  uniform vec3 skyTint;

  vec3 exteriorHaze(){
    return graded ? aerialHaze(normalize(p-cameraPosition),haze,skyTint) : haze;
  }
  uniform vec3 accent,lightBand,rock,mist,origin,hub,vault,hero,beam,guide;
  uniform int district;
  uniform vec4 portal[3];
  uniform float rise[3],surge;
  varying float interior;

  // Stained service panels share a continuous 3D coordinate system across
  // box joins. A stepped shadow on either side of each seam suggests relief.
  float plates(vec2 uv,vec4 map){
    vec2 size=vec2(32.,20.);
    vec2 q=mod(uv,size);
    float grime=.72+map.r*.36+map.g*.2;
    float seam=max(line(q.x,.8),line(q.y,.65));
    float lip=max(line(q.x-1.2,.35),line(q.y-1.5,.38));
    float bolt=detail>1.?line(length(abs(q-.5*size)-vec2(13.,7.)),.55):0.;
    float fade=1.-smoothstep(420.,1200.,length(p-cameraPosition));
    return grime+fade*(.19*lip-.58*seam-.38*bolt);
  }

  vec3 exterior(vec3 q,vec2 uv,vec4 map,float d){
    vec4 crag=texture2D(stone,uv/734.);
    float grit=map.r-.5;
    vec4 silt=texture2D(stone,uv*vec2(.002,.0078)+crag.rg*.054);
    float scar=smoothstep(.6,.99,1.-silt.a);
    float layer=.5+.5*sin(uv.y*.048+crag.r*7.+grit*2.);
    float veins=(1.-map.a)*.22+(1.-crag.a)*.18;
    float strata=crag.r*.62+.2*layer+.73*grit+.36-veins;
    float shade=.54+.55*max(0.,dot(n,vec3(.55,.42,-.72)));
    vec3 c=rock*max(.18,strata-.36*scar+.84*(silt.g-.5))*shade;
    c+=vec3(.31,.07,.045)*smoothstep(.64,.78,crag.r+silt.r*.39);
    c+=vec3(.13,.17,.22)*(.64+.33*n.y);
    float rim=max(0.,q.y-880.+crag.r*135.)*.002;
    c+=rim*vec3(.27,.32,.38)*max(0.,n.y);
    if(district==2)c+=vec3(.94,.19,.04)*sq(1.-crag.a)*smoothstep(.48,.75,map.b);
    // Three wall-space charts. The west portal faces -X. Portal coordinates
    // come from the actual passage. Paint always stops at the physical jamb.
    for(int i=0;i<3;i++){
      vec3 delta=p-portal[i].xyz;
      vec2 st=vec2(i==2?delta.z:delta.x*n.z,delta.y);
      if(abs(i==2?delta.x:delta.z)>.05||abs(st.x)>610.||abs(st.y)>550.)continue;
      vec2 r=abs(st)-vec2(portal[i].w,rise[i]);
      float frame=max(r.x,r.y);
      float shell=max(frame,(r.x+r.y+90.)*.59);
      if(shell<168.){
        vec3 paint=mix(accent,vec3(1.,.13,.04),alarm);
        float edge=grid(shell+11.,37.);
        float grain=plates(uv,map);
        vec3 casing=vec3(.18,.22,.29)*grain;
        casing+=vec3(.24,.26,.28)*line(edge,5.);
        casing+=paint*(shine(frame-8.,3.)+shine(shell-158.,1.8)+shine(shell-82.,2.));
        if(frame<2.)casing=vec3(.028,.045,.058);
        if(shell>118.&&shell<136.)casing=hazard(st);
        if(r.x>22.&&r.x<74.&&abs(st.y)<155.){
          casing*=.35;
          float arrow=abs(st.x)-abs(mod(st.y+40.,80.)-40.)*.57;
          casing+=lightBand*shine(arrow-275.,5.);
        }
        vec2 panel=vec2(st.x/211.,(st.y-rise[i]-47.)/35.);
        if(max(abs(panel.x),abs(panel.y))<1.)casing=signPanel(panel,float(district),paint);
        c=mix(c,casing,1.-smoothstep(159.,168.,shell));
      }
    }
    float fog=1.-exp(-sq(d*density));
    return mix(c,exteriorHaze(),pow(fog,.58));
  }

  vec3 deck(vec3 q,vec4 map,float d){
    float etched=plates(q.xz,map);
    float run=grid(q.x,260.);
    float rib=grid(q.z,105.);
    vec3 paint=mix(lightBand,vec3(.33,1.,.67),alarm);
    vec3 base=vec3(.12,.16,.225)*etched;
    if(district==2||district==4){
      // Flowing geothermal seams and the flooded lower galleries use the
      // physical floor. Their ripples never displace the collision surface.
      vec2 v=q.xz*.006;
      vec4 flow=texture2D(stone,v+vec2(.003*clock,.045*clock));
      float channel=1.-smoothstep(28.,31.,run);
      if(q.y< -330.)channel=1.;
      vec3 liquid;
      if(district==2){
        float heat=flow.r+.32*flow.g-.48*flow.a+.25*map.b;
        liquid=mix(vec3(.39,.055,.046),vec3(1.,.29,.018),smoothstep(.17,.52,heat));
        liquid=mix(liquid,vec3(1.3,.87,.22),smoothstep(.63,.85,heat));
        base+=vec3(.49,.07,.009)*exp(-abs(run-28.)*.024);
      }else{
        float wave=sin(18.*flow.b+v.y*8.+clock);
        float specular=pow(abs(wave),14.);
        float reflections=exp(-grid(q.x+23.*wave,260.)*.024)*(.8+.27*wave);
        liquid=vec3(.019,.18,.235)*(.6+flow.g)+paint*(.085*specular+.43*reflections);
      }
      base=mix(base,liquid,channel);
    }else if(district==3){
      base=mix(base,vec3(.28,.22,.31)*map.a,.61);
      base+=accent*pow(1.-map.a,4.)*.34;
    }else if(district==1){
      float y=length(p.xz-vault.xz);
      float r=grid(y,170.);
      base+=vec3(.16,.21,.26)*line(r,24.);
      base+=accent*shine(r-23.,1.3);
      base*=etched;
    }else{
      float sleepers=line(grid(q.z,14.),3.5);
      base+=vec3(.13,.14,.15)*sleepers*line(run,35.);
      base+=vec3(.31,.34,.36)*line(run-22.,4.);
    }
    base+=paint*(shine(run-62.,1.8)+shine(run-70.,.55)*line(rib,31.));
    if(run>82.&&run<119.){
      float chevron=grid(q.z-abs(run-100.)*.72,110.);
      base+=paint*shine(chevron,3.)*(.56+.42*sin(q.z*.011+clock*5.));
    }
    if(surge>0.&&length(p.xz-vault.xz)<1220.){
      base=mix(base,hazard(q.xz),surge*(.38+.33*sin(15.*clock)));
      base+=vec3(.55,.07,.02)*surge;
    }
    return base;
  }

  vec3 lining(vec3 q,vec2 uv,vec4 map,float d){
    vec3 lamps=mix(accent,vec3(1.,.095,.025),alarm);
    vec3 running=mix(lightBand,vec3(.33,1.,.68),alarm);
    float panel=plates(uv,map);
    float pitch=district==1?220.:145.;
    float rib=grid(uv.x,pitch);
    float level=grid(q.y,210.);
    float trench=grid(uv.y,90.);
    float pulse=alarm*(.48+.35*sin(5.*clock));
    vec3 c;
    if(n.y>.5){
      c=deck(q,map,d);
    }else if(n.y<-.5){
      float y=grid(q.z,pitch);
      float x=grid(q.x,220.);
      c=vec3(.096,.125,.16)*panel;
      c+=vec3(.115,.14,.15)*line(y,14.);
      c+=running*(shine(x-80.,3.)+shine(x-67.,.7))*smoothstep(11.,14.,y);
      c+=lamps*shine(y-13.,2.5)*line(x,45.);
      if(district>=2){
        c=mix(c,rock*map.r*map.a*.58,smoothstep(16.,47.,abs(x-80.)));
        c+=lamps*pow(1.-map.a,7.)*.27;
      }
    }else{
      c=vec3(.13,.165,.235)*panel;
      if(district==0){
        // Freight lanes. Rows of occupied cab windows, conveyor slats and
        // paired signal arrows around the horizon.
        float aperture=line(grid(uv.x,20.),6.)*line(grid(uv.y,11.),2.5);
        float windows=line(level-77.,18.)*smoothstep(19.,24.,rib);
        c=mix(c,vec3(.018,.029,.043)+running*aperture*(.43+.62*map.b),windows);
        c+=vec3(.15,.20,.23)*line(level-50.,9.)*line(grid(uv.x,8.),2.);
      }else if(district==1){
        // Porcelain pressure panels and dark service cuts in the research bays.
        float gap=line(grid(uv.y,100.),8.);
        c+=vec3(.26,.29,.33)*panel*(1.-gap);
        c+=running*line(grid(uv.x,74.),13.)*shine(grid(uv.y,100.),1.7);
      }else if(district==2){
        // Heat exchanger jackets, hot mastic and rotary vent hubs.
        float jacket=grid(uv.x,32.);
        c=vec3(.33,.18,.136)*(.64+.44*cos(jacket*.18))*panel;
        c+=lamps*shine(jacket-15.,.9)*.64;
      }else if(district==3){
        vec4 crystal=texture2D(stone,uv/890.);
        float edge=pow(1.-crystal.a,3.);
        c=vec3(.28,.19,.48)*(.27+.66*crystal.b+.34*map.r);
        c+=mix(accent,running,crystal.b)*(1.28*edge+.13*sq(1.-map.a));
      }else{
        float sheet=texture2D(stone,uv*vec2(.008,.001)+vec2(0.,clock*.08)).r;
        c=vec3(.058,.27,.22)*map.a*panel;
        c+=vec3(.05,.41,.54)*smoothstep(.4,.66,sheet)*smoothstep(31.,35.,rib);
      }
      c=mix(c,vec3(.22,.26,.33)*panel,line(rib,13.));
      c+=lamps*shine(rib-11.,2.4)*line(level,80.);
      c+=running*shine(level-99.,1.7);
      // Illuminated warning bars face the side passages.
      if(district==2||district==4){
        vec2 v=vec2(rib-46.,level-57.);
        float r=length(v);
        if(r<26.){
          float fan=.5+.5*cos(atan(v.y,v.x+.001)*10.+clock*4.+r*.15);
          c=vec3(.032,.041,.059)+lamps*(.4*line(r-22.,2.)+fan*.32*line(r-13.,5.));
        }
      }
      if(abs(n.x)>.5&&abs(q.y)<28.){
        float u=grid(q.z-(guide.z>hero.z+35.?-.69:.69)*abs(q.y),68.);
        c=mix(c,vec3(.038,.05,.075)+lamps*shine(u,4.),line(q.y,22.)*smoothstep(14.,18.,rib));
      }
      // Mark side doors for pilots cutting across the chamber rather than
      // following the straight freight corridor. Surface labels face inward.
      if(abs(n.z)>.5&&abs(q.x)<220.&&abs(q.y-260.)<36.&&abs(q.z)>800.){
        vec2 signUV=vec2(q.x*n.z/220.,(q.y-260.)/36.);
        c=signPanel(signUV,5.,running);
      }
    }
    vec3 eye=hero-p;
    float facing=sat(dot(beam,-normalize(eye)));
    float torch=sq(sq(facing))*max(0.,dot(normalize(eye),n))*exp(-length(eye)*.0028);
    c+=vec3(.24,.255,.265)*torch*panel;
    c+=lamps*(.10+pulse*.31)*exp(-trench*.065);
    if(detail>1.){
      float r=length(vault-p);
      c+=accent*(.063+.028*sin(2.*clock))*exp(-abs(r-650.)*.004);
      c+=lightBand*.22*exp(-length(guide-p)*.003);
    }
    float fog=1.-exp(-sq(d*.00058));
    vec3 air=mix(mist,vec3(.44,.048,.025),pulse);
    return mix(c,air,fog*.92);
  }

  void main(){
    vec3 q=p-origin;
    vec2 uv=planar(q);
    float d=length(cameraPosition-p);
    vec4 map=texture2D(stone,uv/164.);
    vec3 c;
    if(interior>1.5){
      float ridge=grid(uv.y,88.);
      float seam=grid(uv.x,33.);
      float grain=plates(uv,map);
      vec3 enamel=mix(accent,vec3(1.,.06,.03),alarm);
      c=vec3(.12,.173,.219)*grain*(.79+.23*n.y);
      c+=vec3(.24,.22,.24)*line(ridge,13.)*grain;
      c+=vec3(.29,.33,.35)*line(seam,4.);
      c+=enamel*.56*shine(seam-4.,1.33)*smoothstep(14.,17.,ridge);
      c+=lightBand*.7*shine(ridge-11.,2.);
      if(ridge<4.&&abs(n.y)<.5)c=.67*hazard(uv);
      if(district==3){
        c+=accent*pow(1.-map.a,3.)*.8;
        c+=vec3(.13,.04,.18)*map.g;
      }
      bool outside=abs(q.z)>3600.||abs(q.x)>2400.;
      if(outside&&q.y>480.)c+=enamel*(.68+.56*sin(3.*clock));
      c=mix(c,outside?exteriorHaze():mist,1.-exp(-sq(d*(outside?density:.00058))));
    }else{
      c=interior>.5?lining(q,uv,map,d):exterior(q,uv,map,d);
    }
    gl_FragColor=vec4(finish(c),1.);
  }
`;

export const machineVertex=`
  attribute float machineType;
  varying float kind;
  varying vec3 p,n,local;
  void main(){
    kind=machineType;
    local=2.*position;
    n=normal;
    vec4 v=instanceMatrix*vec4(position,1.);
    p=v.xyz;
    gl_Position=projectionMatrix*modelViewMatrix*v;
  }
`;

export const machineFragment=patina+`
  varying vec3 local;
  varying float kind;
  uniform float danger;
  void main(){
    vec2 uv=planar(p),f=planar(local);
    float edge=max(abs(f.x),abs(f.y));
    float field=1.-smoothstep(.54,.64,edge);
    float grime=texture2D(stone,uv*.017).g;
    vec3 c=mix(hazard(uv),vec3(.19,.23,.28)*(.76+grime*.48),field);
    float lamp=.8+.22*sin(5.*clock);
    vec3 alert=mix(vec3(1.,.27,.065),vec3(1.,.026,.01),max(alarm,danger));
    if(kind>5.5){
      c=vec3(.14,.17,.24)*(.6+grime);
      c+=vec3(.34,.73,1.)*shine(grid(p.y,51.),2.);
    }else if(kind>4.5){
      float seal=1.-smoothstep(.04,.07,abs(abs(f.y)-abs(f.x)));
      c+=alert*seal*lamp;
      if(abs(f.x)<.62&&abs(f.y)<.19)c=signPanel(f/vec2(.62,.19),7.,alert);
    }else{
      float vane=.5+.5*cos(11.*atan(f.y,f.x+.001)+3.*length(f)+clock*3.);
      float rotor=step(3.5,kind)*line(length(f)*50.-16.,11.);
      c+=rotor*alert*(.21+.72*vane);
      c+=alert*line(grid(uv.y,73.),4.)*lamp*field;
    }
    c+=alert*line(edge*70.-65.,3.)*lamp;
    float fog=1.-exp(-sq(length(cameraPosition-p)*.00061));
    gl_FragColor=vec4(finish(mix(c,vec3(.15,.16,.24),fog)),1.);
  }
`;
