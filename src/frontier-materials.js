// SPDX-License-Identifier: Apache-2.0
// Display-space grades for the six physical worlds. Reuse the same seamless
// stone atlas, normals, depth and relief probes as the Reach. No extra maps.
import { SKY_STYLE } from './planets.js';

export const seas=`
  // Negative interpolated terrain height is the water column. No geographic
  // quadrant can emit Reach lava or Veil Falls foam on another planet.
  if(planetStyle==${SKY_STYLE.aurora}){
    // Fractured lake ice. Even the specular layer is fixed to world space.
    vec4 ice=texture2D(stone,pos.xz*.00049);
    vec4 chips=texture2D(stone,pos.xz*.0031+.019*ice.rb);
    float joint=1.-smoothstep(.015,.19,ice.a+.06*chips.b);
    float shelf=1.-smoothstep(1.,30.,depth);
    float snow=smoothstep(.45,.8,ice.r+.21*(chips.b-.5)+.32*shelf);
    vec3 n=normalize(vec3((chips.r-.5)*.28,1.,(chips.g-.5)*.31));
    float glint=max(0.,dot(reflect(-viewW,n),sun));
    col=mix(vec3(.14,.49,.70),vec3(.76,.89,.98),snow);
    col+=vec3(.08,.26,.29)*(joint+.6*pow(glint,16.));
    col+=vec3(.026,.06,.085)*(chips.g+chips.b+.75*ice.b-.9);
  }else if(planetStyle==${SKY_STYLE.eclipse}){
    // Rivers of incandescent glass, broad dark crust and broken plate edges.
    float scale=texture2D(stone,pos.xz*.00045+waves.rb*.008+clock*.001).a;
    float split=1.-smoothstep(.02,.28,scale+.12*waves.g);
    float rift=smoothstep(.44,.81,drift.r+.50*waves.z+.32*split);
    float crust=rift+.27*split+.16*chop.r;
    col=mix(vec3(.89,.128,.02),vec3(.28,.06,.071),min(1.,crust));
    col+=vec3(.9,.63,.123)*(.5+.49*chop.g)*max(split,1.-crust);
    col+=vec3(.42,.32,.016)*(1.-smoothstep(.0,8.,depth));
  }else if(planetStyle==${SKY_STYLE.lagoon}){
    // Atoll shelves break from pale reef to aquamarine, then deep ocean.
    vec3 shoal=mix(vec3(.57,.96,.85),ocean,smoothstep(0.,25.,depth));
    vec3 cove=mix(shoal,vec3(.034,.27,.46),smoothstep(25.,125.,depth));
    cove*=.86+.33*waves.x+.35*(drift.r-.5)+.42*(chop.g-.5);
    col=mix(cove,haze,fresnel*(.32+.34*drift.b));
    float breaker=(1.-smoothstep(1.,17.,depth+waves.z*6.));
    float surf=breaker*(.2+.71*foam+.63*smoothstep(.40,.64,chop.b+waves.y*.4));
    col=mix(col,vec3(1.,1.,.91),min(.87,surf));
    col+=vec3(1.,.985,.84)*(pow(spec,172.)+ripple*.13);
  }else{
    // Briny mineral pools and the blue-black liquids on Noctis.
    float shine=dot(col,vec3(.24,.62,.14));
    col=ocean*shine*(planetStyle==${SKY_STYLE.night}?.87:1.24)+.46*haze*fresnel;
    col+=vec3(.28,.59,.76)*foam*(1.-smoothstep(3.,25.,depth));
  }
`;

export const surfaces=`
  vec3 albedo;
  vec3 radiance=vec3(0.);
  float lightFalloff=.88;
  float face=clamp(steep+.19*(warp.r-.5),0.,1.);
  float trench=1.-smoothstep(0.,.31,stoneDetail.a);
  if(planetStyle==${SKY_STYLE.aurora}){
    float bare=smoothstep(.41,.83,face+grit*.42+.27*weather.r-.00028*pos.y);
    vec3 blueIce=mix(vec3(.11,.33,.51),vec3(.35,.79,.94),bands.g);
    vec3 snow=mix(vec3(.56,.77,.89),vec3(.94,.99,1.),weather.b);
    albedo=mix(snow,mix(lowRock,blueIce,rock.r),bare);
    radiance+=vec3(.021,.075,.12)*(1.-bare);
    lightFalloff=.56;
  }else if(planetStyle==${SKY_STYLE.twins}){
    // Quartz ribbons follow the contours, with a cold flicker on turn.
    float geode=pow(.5+.5*sin(.048*h+5.*bands.g+4.*weather.r),5.)*steep;
    albedo=mix(highRock,lowRock,clamp(.19+.57*face+.53*(weather.r-.42),0.,1.));
    float flash=pow(max(0.,dot(n,eye)),8.)*(.49+min(.51,grain));
    radiance+=vec3(.39,.28,.53)*(geode*.52+flash*.51+.25*trench);
    radiance+=vec3(.095,.057,.18)*(1.-face);
  }else if(planetStyle==${SKY_STYLE.dust}){
    float crest=.5+.5*cos(pos.x*.22+pos.z*.084+4.*warp.r+17.*rock.g);
    float ridge=.13*crest*(1.-smoothstep(80.,590.,dist));
    float cap=smoothstep(.55,.81,bands.g-.08*steep);
    vec3 dunes=mix(vec3(.99,.68,.29),vec3(.83,.36,.14),weather.r)+ridge;
    albedo=mix(dunes,mix(lowRock,highRock,.57*cap),max(.46*cap,face));
    // The secondary amber sun picks out the shaded slopes.
    float companion=max(0.,dot(n,companionLight));
    radiance+=vec3(.33,.22,.075)*companion*(.4+.6*light.y);
    lightFalloff=.56;
  }else if(planetStyle==${SKY_STYLE.lagoon}){
    float canopy=smoothstep(.29,.69,.54*rock.r+.46*weather.b+.22*grain);
    float ridge=max(steep,smoothstep(580.,1020.,pos.y+grit*113.));
    vec3 jungle=mix(vec3(.11,.43,.23),highRock,canopy);
    vec3 cliff=mix(vec3(.11,.21,.23),vec3(.71,.75,.57),bands.r);
    vec3 beach=vec3(.98,.86,.60)*(.78+.4*rock.r);
    albedo=mix(beach,mix(jungle,cliff,ridge),smoothstep(4.,32.,pos.y+grit*28.));
  }else if(planetStyle==${SKY_STYLE.eclipse}){
    float lava=1.-smoothstep(0.,45.,pos.y+grit*31.);
    float seam=trench*smoothstep(.56,.73,weather.b);
    float heat=(.34*seam+.74*lava)*(.81+.15*sin(clock*1.71+6.1*warp.g));
    albedo=mix(vec3(.107,.079,.119),vec3(.43,.314,.30),bands.b+.27*face);
    radiance=vec3(1.18,.19,.03)*heat;
  }else{
    // Blue hour has a cool fill light. Mineral seams keep crater rims legible.
    float rim=pow(1.-clamp(dot(eye,n),0.,1.),3.);
    float veins=smoothstep(.54,.83,weather.r+.18*bands.b)*trench;
    albedo=mix(lowRock,highRock,clamp(.18+.87*weather.b-.34*face,0.,1.));
    radiance=vec3(.041,.076,.135)+vec3(.06,.48,.64)*(.39*rim+.71*veins);
  }
  albedo*=max(.37,1.+mottling*lightFalloff*(.82+.19*detail));
  float sunlit=max(0.,dot(n,sun)+.23*grain)*light.x;
  vec3 fillLight=mix(vec3(.51,.50,.58),haze,.24)*(.86+.14*n.y);
  col=albedo*(fillLight+sunlit*vec3(.72,.69,.59))*light.y+radiance;
  col+=vec3(.13,.14,.16)*smoothstep(.78,.98,stoneDetail.b+grain*.33)*(.22+sunlit);
`;
