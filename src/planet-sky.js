// SPDX-License-Identifier: Apache-2.0
import { SKY_STYLE } from './planets.js';

// All bodies live on the celestial sphere. The frame is fixed once per
// departure, so a roll, orbit or gate diversion never moves a moon.
export const planetSky = `
  const int AURORA = ${SKY_STYLE.aurora};
  const int TWINS = ${SKY_STYLE.twins};
  const int DUST = ${SKY_STYLE.dust};
  const int LAGOON = ${SKY_STYLE.lagoon};
  const int ECLIPSE = ${SKY_STYLE.eclipse};
  const int NIGHT = ${SKY_STYLE.night};
  uniform int styleId;
  uniform vec2 bearing;
  uniform vec3 middleSky;
  uniform vec3 zenith;
  uniform vec3 accent;

  // Lit mineral moon with a penumbra, mottled maria and a thin limb.
  vec3 moon(vec3 sky, vec3 d, vec3 axis, float radius, vec3 tint, float phase) {
    vec3 c=normalize(axis);
    float t=dot(d,c);
    if(t<.82) return sky;
    vec3 v=(t*d-c)/radius;
    float r=length(v);
    if(r>1.4) return sky;
    float h=sqrt(max(0.,1.-r*r));
    vec3 n=v-h*d;
    vec3 light=normalize(vec3(phase,.55,.15));
    float diffuse=dot(n,light);
    vec2 p=vec2(n.x+.37*n.z,n.y-.3*n.z);
    vec2 stone=textureLod(weather,p*.54,0.).rg;
    float maria=textureLod(weather,p*.13+.015*stone,0.).r;
    float albedo=.44+.46*stone.r+.32*stone.g+.34*smoothstep(.29,.59,maria);
    float glare=exp(-21.*abs(r-1.))*(.24+.76*smoothstep(-.55,.7,diffuse));
    vec3 disc=mix(zenith,sky,.32)+tint*albedo*smoothstep(-.17,.8,diffuse);
    disc+=tint*.31*pow(1.-h,3.);
    return mix(sky,disc,.91*(1.-smoothstep(.989,1.006,r)))+glare*tint*.48;
  }

  vec3 star(vec3 d, vec3 centre, float radius, vec3 warmth) {
    float r=length(d-normalize(centre))/radius;
    return warmth*(1.85*(1.-smoothstep(.94,1.,r))+.7*exp(-r*.34)+.4*exp(-r*.08));
  }

  vec3 destinationSky(vec3 sky,vec3 rayDir) {
    vec3 d=vec3(dot(rayDir.xz,vec2(-bearing.y,bearing.x)),rayDir.y,dot(rayDir.xz,bearing));
    float y=d.y;
    if(y<=0.) return sky;
    vec3 horizonLight=sky;
    // Extra star layers remain stable as the camera rotates.
    if(styleId==NIGHT||styleId==AURORA||styleId==TWINS){
      vec2 p=d.xz/(y+1.);
      float stars=textureLod(weather,p*1.34,0.).b+.57*textureLod(weather,p*2.32,0.).b;
      sky+=stars*mix(.36,1.22,float(styleId==NIGHT))*smoothstep(.02,.34,y);
    }
    if(styleId==AURORA){
      // Two polar curtains, drifting slowly in different directions.
      vec2 p=d.xz/(.55+y);
      for(int i=0;i<2;i++){
        float k=float(i);
        vec2 uv=vec2(.48*p.x+.009*time*(1.-k*1.7),.4*p.y+.63*k);
        float fold=textureLod(weather,uv*.34,0.).r;
        float lower=.17+.12*k+.115*sin(4.*p.x+3.*fold+1.2*k)+.37*(fold-.5);
        float h=y-lower;
        float filament=textureLod(weather,vec2(uv.x*2.6+.16*fold,uv.y*.16),0.).r;
        float curtain=smoothstep(-.012,.03,h)*exp(-max(h,0.)*11.)*smoothstep(.02,.16,y);
        sky+=mix(accent,vec3(.55,.34,.92),smoothstep(.015,.18,h))*curtain*(.21+filament);
      }
      sky=moon(sky,d,vec3(-.40,.272,1.),.093,vec3(.8,.95,1.),.82);
    }else if(styleId==TWINS){
      sky=moon(sky,d,vec3(.355,.26,1.),.157,accent,-.82);
      sky=moon(sky,d,vec3(.087,.226,1.),.058,vec3(.6,.89,1.),-.82);
    }else if(styleId==DUST){
      vec3 primary=star(d,vec3(-.32,.18,1.),.075,accent);
      vec3 secondary=star(d,vec3(-.16,.24,1.),.027,vec3(.98,.61,.29));
      if(frontier){
        // Preserve legible discs in Aurelia's bright yellow dust.
        vec2 ridge=d.xz/(.32+y)+vec2(.003*time,0.);
        float dust=textureLod(weather,ridge*.41,0.).r;
        sky=mix(sky,zenith,.34*smoothstep(.015,.23,y));
        sky+=.52*primary+.75*secondary;
        sky+=vec3(.19,.104,.06)*dust*exp(-abs(y-.095)*23.);
      }else{
        sky+=primary;
        sky+=secondary;
      }
    }else if(styleId==LAGOON){
      sky=moon(sky,d,vec3(-.44,.35,1.),.228,accent,.73);
    }else if(styleId==ECLIPSE){
      vec3 c=normalize(vec3(.19,.25,1.));
      float r=length(d-c)/.118;
      float corona=exp(-max(r-1.,0.)*2.5);
      vec2 spoke=(d.xy-c.xy)/max(.001,r);
      float rays=textureLod(weather,spoke*2.3,0.).g;
      sky+=accent*(.65*corona*(.5+rays)+1.4*exp(-abs(1.-r)*24.));
      sky=mix(zenith*.6+.065*peach,sky,smoothstep(.949,.989,r));
    }else if(styleId==NIGHT){
      // A diagonal galactic band, with dark seams between the star clouds.
      vec2 p=d.xz/(.75+y);
      vec2 nebula=textureLod(weather,p*.35,0.).rg;
      float lane=dot(d,normalize(vec3(.39,1.,-.34)))+.36*(nebula.r-.5);
      float veil=exp(-abs(lane)*9.)*(.36+.9*nebula.g)*smoothstep(.015,.21,y);
      sky+=mix(accent,vec3(.83,.38,1.),nebula.r)*veil*smoothstep(.27,.78,nebula.r);
      sky=moon(sky,d,vec3(-.31,.32,1.),.109,accent,1.);
    }
    return mix(horizonLight,sky,smoothstep(.0,.088,y));
  }
`;

// Use the same bands of distant haze on the sky and at the edge of the
// terrain window. These are colour variations only, never solid silhouettes.
export const horizonShader = `
  vec3 aerialHaze(vec3 d,vec3 horizon,vec3 tint){
    float low=smoothstep(.0,.24,-d.y);
    float shelf=.024*sin(9.*d.x+5.*d.z)+.009*sin(33.*d.z-11.*d.x);
    float band=smoothstep(.025,.16,-d.y+shelf);
    float density=mix(low,band,.42)*(1.-smoothstep(3500.,6000.,cameraPosition.y));
    return mix(horizon,tint,.58*density);
  }
`;
