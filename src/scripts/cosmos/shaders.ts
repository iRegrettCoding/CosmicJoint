/**
 * Everything in the sky is drawn by these programs; there are no images.
 * All of them share a camera: `proj` puts a point on the screen, `ray` gives
 * the direction through a pixel. Distances are in radii of the young star.
 */
const HEAD = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec3 uEye, uR, uU, uF;
uniform vec2 uSh;
uniform float uTan, uAsp, uTime, uPx;
vec4 proj(vec3 w){ vec3 d=w-uEye; float z=dot(d,uF); return vec4(dot(d,uR)/(uTan*uAsp)+uSh.x*z, dot(d,uU)/uTan+uSh.y*z, 0., z); }
vec3 ray(vec2 n){ return normalize(uF+uR*(n.x-uSh.x)*uTan*uAsp+uU*(n.y-uSh.y)*uTan); }
`;

/** Noise read from a small 3D texture: many times cheaper than computing it. */
const NOISE = `
uniform sampler3D uN;
float n3(vec3 x){ vec3 i=floor(x), f=x-i; f=f*f*(3.-2.*f); return textureLod(uN,(i+f+.5)/32.,0.).r; }
float fbm(vec3 x){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n3(x); x=x*2.03+vec3(17.1,9.2,3.7); a*=.5; } return s; }
float ridge(vec3 x){ float s=0.,a=.55; for(int i=0;i<4;i++){ s+=a*(1.-abs(2.*n3(x)-1.)); x=x*2.07+vec3(5.3,11.7,8.1); a*=.5; } return s; }
float dither(vec2 p){ return (fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5)/255.; }
`;

/** Colour of a hot surface, from red giant (0) to blue-white (1). */
const HEAT = `
vec3 heat(float t){
  vec3 c=mix(vec3(.42,.03,.02),vec3(1.,.22,.05),smoothstep(-.25,.16,t));
  c=mix(c,vec3(1.,.55,.16),smoothstep(.12,.42,t));
  c=mix(c,vec3(1.,.86,.55),smoothstep(.36,.68,t));
  c=mix(c,vec3(1.,.98,.95),smoothstep(.62,.86,t));
  return mix(c,vec3(.74,.86,1.),smoothstep(.84,1.05,t));
}`;

const FULL_VS = `${HEAD}
layout(location=0) in vec2 a; out vec2 v;
void main(){ v=a; gl_Position=vec4(a,0.,1.); }`;

/** A square that always faces the camera. */
const BILL_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uC; uniform float uS; out vec2 v;
void main(){ v=a; gl_Position=proj(uC+(uR*a.x+uU*a.y)*uS); }`;

export const STARS_VS = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aM; // size, warmth, chance, twinkle
uniform float uLight; out vec4 vC; out float vBig;
void main(){
  gl_Position=proj(aP);
  // Each star has its own moment to go out
  float on=smoothstep(aM.z*.93,aM.z*.93+.07,uLight);
  float tw=.78+.22*sin(uTime*(1.+aM.w*2.5)+aM.w*40.);
  float s=aM.x*uPx; vBig=smoothstep(5.,13.,s);
  gl_PointSize=max(s,1.2);
  vC=vec4(mix(vec3(.62,.76,1.),vec3(1.,.8,.58),aM.y),on*tw*min(1.,s/1.2));
}`;
export const STARS_FS = `#version 300 es
precision highp float; in vec4 vC; in float vBig; out vec4 o;
void main(){
  vec2 p=gl_PointCoord*2.-1.; float r=length(p);
  float dot_=exp(-r*r*5.);
  float big=exp(-r*r*46.)*1.5+exp(-r*5.)*.32;
  big+=(exp(-abs(p.x)*42.)*exp(-abs(p.y)*4.2)+exp(-abs(p.y)*42.)*exp(-abs(p.x)*4.2))*.55;
  float a=mix(dot_,big,vBig)*smoothstep(1.,.75,r)*vC.a;
  o=vec4(vC.rgb*a+a*a*.35,0.);
}`;

export const GALAXY_VS = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC;
uniform vec3 uFocus; uniform float uScale, uSpin, uAlpha; out vec4 vC;
void main(){
  float c=cos(uSpin), s=sin(uSpin);
  vec3 w=(vec3(aP.x*c-aP.z*s,aP.y,aP.x*s+aP.z*c)-uFocus)*uScale;
  gl_Position=proj(w);
  float z=gl_Position.w;
  float px=aC.a*uPx*14./max(z,.4)*(1.+.12*log(uScale));
  gl_PointSize=clamp(px,1.3,34.);
  vC=vec4(aC.rgb,uAlpha*min(1.,px/1.3)*smoothstep(.6,4.,z));
}`;
export const GALAXY_FS = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main(){ float r=length(gl_PointCoord*2.-1.); float a=exp(-r*r*4.5)*vC.a; o=vec4(vC.rgb*a,0.); }`;

/** The galaxy's glow: spiral arms, dust lanes and the bright heart, on a flat sheet. */
export const GLOW_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uFocus; uniform float uScale, uSpin; out vec2 v;
void main(){ v=a*13.; float c=cos(uSpin), s=sin(uSpin); vec2 q=vec2(v.x*c-v.y*s,v.x*s+v.y*c); gl_Position=proj((vec3(q.x,0.,q.y)-uFocus)*uScale); }`;
export const GLOW_FS = `${HEAD}${NOISE}
in vec2 v; uniform float uAlpha; out vec4 o;
void main(){
  float r=length(v), a=atan(v.y,v.x), w=2.*(a-log(r+.2)/.34);
  float arm=pow(.5+.5*cos(w),1.6), lane=pow(.5+.5*cos(w+1.15),3.);
  float n=fbm(vec3(v*.85,1.)), f=fbm(vec3(v*2.4,7.)+n*2.);
  float fall=exp(-r*.235)*smoothstep(12.5,6.,r);
  vec3 blue=vec3(.2,.38,1.), pink=vec3(1.,.36,.66);
  vec3 c=mix(blue,pink,smoothstep(.46,.68,f)*.75)*arm*fall*(.3+2.*n*n)*1.7;
  c+=vec3(.16,.2,.42)*fall*.55;
  c+=vec3(1.,.72,.42)*(exp(-r*r*.42)*.95+exp(-r*.85)*.6);
  c*=1.-.8*lane*smoothstep(.35,.62,f)*smoothstep(.5,2.2,r);
  c=1.-exp(-c*uAlpha*1.15);
  o=vec4(c+dither(gl_FragCoord.xy),0.);
}`;

/** The cloud a star is born from. uFall 0 = drifting cloud, 1 = fallen into a spinning disc. */
export const NEBULA_VS = FULL_VS;
export const NEBULA_FS = `${HEAD}${NOISE}
in vec2 v; uniform float uAlpha, uFall, uHeart; out vec4 o;
void main(){
  vec3 rd=ray(v); vec3 c0=uEye-rd*dot(uEye,rd);
  vec3 col=vec3(0.); float T=1.;
  for(int i=0;i<6;i++){
    vec3 x=c0+rd*(float(i)-2.5)*1.35;
    float r=length(x);
    float sw=uFall*5./(.6+r)+.1*uTime*.12;
    float cs=cos(sw), sn=sin(sw); x.xz=mat2(cs,-sn,sn,cs)*x.xz;
    x.y*=1.+uFall*5.;
    vec3 q=x*.42*(1.+uFall*.7);
    float w=n3(q*1.3+vec3(0.,uTime*.03,4.));
    float d=fbm(q*1.25+w*1.5+vec3(uTime*.012,0.,0.));
    float edge=exp(-pow(length(x)/(6.4-3.6*uFall),2.));
    d=smoothstep(.4,.72,d*(.52+edge*.74))*edge;
    // Lit from the middle: thinner towards the light is brighter
    float s=fbm(q*1.25*.86+w*1.5+vec3(uTime*.012,0.,0.));
    float lit=clamp(.5+(fbm(q*1.25*1.06+w*1.5+vec3(uTime*.012,0.,0.))-s)*7.,.1,1.7)*(.5+3.6*exp(-r*.38));
    vec3 tint=mix(vec3(.16,.3,1.),vec3(1.,.28,.6),smoothstep(.3,.62,w+.12*sin(r)));
    tint=mix(tint,vec3(1.,.74,.42),exp(-r*.62)*(.55+.45*uFall));
    col+=T*d*tint*lit*.95; T*=1.-d*.5;
  }
  float b=length(c0);
  col+=vec3(1.,.62,.34)*uHeart*(.05/(.05+b*b)+.16*exp(-b*1.1));
  col=1.-exp(-col*uAlpha*1.35);
  o=vec4(col+dither(gl_FragCoord.xy),0.);
}`;

/** A star: boiling surface, darker towards the edge, with its corona around it. */
export const SUN_VS = BILL_VS;
export const SUN_FS = `${HEAD}${NOISE}${HEAT}
in vec2 v; uniform float uExt, uTemp, uGrain, uCorona, uFlare, uAlpha; out vec4 o;
void main(){
  vec2 p=v*uExt; float r=length(p);
  float aa=fwidth(r)*1.2, body=1.-smoothstep(1.-aa,1.,r);
  vec3 c=vec3(0.);
  if(body>0.){
    float z=sqrt(max(0.,1.-r*r));
    vec3 n=uR*p.x+uU*p.y-uF*z;
    float t=uTime*.07, cs=cos(t), sn=sin(t); n.xz=mat2(cs,-sn,sn,cs)*n.xz;
    float w=fbm(n*2.1+uTime*.03);
    float g=ridge(n*uGrain+w*2.2+vec3(0.,uTime*.05,0.));
    float fine=n3(n*uGrain*5.+uTime*.2);
    float spot=smoothstep(.6,.74,fbm(n*1.7+9.));
    float k=uTemp+(g-.62)*.75+(fine-.5)*.14-spot*.28-pow(1.-z,2.2)*.3;
    c=heat(k)*(.5+.55*smoothstep(-.1,.9,k))*(.42+.62*pow(z,.6));
    c+=heat(uTemp+.1)*pow(1.-z,3.5)*.45;
    c*=1.+uFlare*.7;
  }
  // Corona: soft falloff with streamers that slowly turn
  vec2 d=p/max(r,.001); float e=max(r-1.,0.);
  float ray_=n3(vec3(d*2.6,uTime*.06))*.65+n3(vec3(d*7.,uTime*.1+3.))*.35;
  float glow=exp(-e*(5.2-2.2*ray_))*.8+exp(-e*1.55)*(.12+.42*ray_*ray_)+.05/(.25+e*e*3.);
  glow*=smoothstep(uExt,uExt*.45,r)*uCorona*(1.+uFlare*1.6);
  vec3 halo=mix(heat(uTemp+.05),heat(uTemp-.22),smoothstep(0.,1.3,e))*glow;
  o=vec4((c*body+halo*(1.-body))*uAlpha,body*uAlpha);
}`;

/** A world lit by its star. Kinds: 0 rock, 1 ocean, 2 gas giant, 3 ice. */
export const PLANET_VS = BILL_VS;
export const PLANET_FS = `${HEAD}${NOISE}
in vec2 v; uniform vec3 uLit, uA, uB, uG; uniform float uKind, uTurn, uAlpha, uSeed; out vec4 o;
void main(){
  vec2 p=v*1.22; float r=length(p), aa=fwidth(r)*1.2;
  float body=1.-smoothstep(1.-aa,1.,r);
  float z=sqrt(max(0.,1.-r*r));
  vec3 n=uR*p.x+uU*p.y-uF*z, s=n;
  float cs=cos(uTurn), sn=sin(uTurn); s.xz=mat2(cs,-sn,sn,cs)*s.xz; s+=uSeed;
  vec3 c; float shine=0.;
  if(uKind<.5){ float h=ridge(s*2.6); float k=smoothstep(.66,.5,n3(s*4.7)); c=mix(uA,uB,h)*(.55+.6*fbm(s*7.))*(1.-.35*k); }
  else if(uKind<1.5){ float land=smoothstep(.5,.56,fbm(s*1.9)+.06*fbm(s*8.)); c=mix(uA,uB,land); shine=1.-land; float cl=smoothstep(.5,.74,fbm(s*2.6+vec3(uTime*.02,0.,0.)+fbm(s*3.))); c=mix(c,vec3(1.),cl*.85); shine*=1.-cl; }
  else if(uKind<2.5){ float w=fbm(vec3(s.x*1.4,s.y*4.,s.z*1.4)); float b=n3(vec3(4.,(s.y+w*.17)*9.,2.)); c=mix(uA,uB,smoothstep(.2,.8,b)); c=mix(c,vec3(1.,.96,.9),smoothstep(.62,.95,n3(vec3(s.x*3.,(s.y+w*.1)*21.,s.z*3.)))*.45); }
  else { float h=ridge(s*1.8); c=mix(uA,uB,smoothstep(.45,.85,h)); c+=.12*smoothstep(.8,1.,ridge(s*4.)); }
  float l=dot(n,uLit), day=smoothstep(-.12,.55,l);
  vec3 hv=normalize(uLit-uF);
  c=c*(day*1.3+.045)+shine*pow(max(dot(n,hv),0.),38.)*vec3(1.,.9,.72)*.9;
  float rim=pow(1.-z,2.6);
  c+=uG*rim*(day*1.1+.05);
  float e=max(r-1.,0.);
  vec3 air=uG*exp(-e*17.)*.62*smoothstep(-.5,.6,dot(normalize(uR*p.x+uU*p.y),uLit))*step(.0001,e)*smoothstep(1.22,1.05,r);
  o=vec4((c*body+air*(1.-body))*uAlpha,body*uAlpha);
}`;

/** Flat things that circle: the disc of dust a star is born in, and planets' rings. uSide picks the far (-1) or near (1) half. */
export const DISC_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uC, uX, uZ; uniform float uS; out vec2 v; out float vD;
void main(){ v=a; vec3 q=(uX*a.x+uZ*a.y)*uS; vD=-dot(q,uF); gl_Position=proj(uC+q); }`;
export const DISC_FS = `${HEAD}${NOISE}
in vec2 v; in float vD; uniform float uKind, uIn, uAlpha, uSide; uniform vec3 uA; out vec4 o;
float swirl(vec2 p,float r,float ph){ float a=atan(p.y,p.x)+ph*2.6/pow(r*6.+.4,1.5); return fbm(vec3(vec2(cos(a),sin(a))*r*7.,r*16.)); }
void main(){
  if(vD*uSide<0.) discard;
  float r=length(v); if(r>1.||r<uIn) discard;
  float edge=smoothstep(uIn,uIn+.05,r)*smoothstep(1.,.72,r);
  if(uKind<.5){
    // Two copies fade in and out, so the swirl never winds itself up
    float t=uTime*.16, f1=fract(t), f2=fract(t+.5);
    float n=mix(swirl(v,r,f2*6.),swirl(v,r,f1*6.),1.-abs(2.*f1-1.));
    float gap=1.-.8*exp(-pow((r-.45)*24.,2.))-.7*exp(-pow((r-.68)*20.,2.));
    float d=edge*gap*smoothstep(.22,.75,n);
    vec3 c=mix(vec3(1.,.82,.55),vec3(1.,.34,.52),smoothstep(.1,.5,r)); c=mix(c,vec3(.24,.36,1.),smoothstep(.42,.95,r));
    c*=d*(.16/(r*r+.05)+.55)*1.5;
    o=vec4((1.-exp(-c))*uAlpha,d*.5*uAlpha);
  } else {
    float b=n3(vec3(3.,r*46.,1.))*.7+n3(vec3(8.,r*120.,1.))*.3;
    float d=edge*smoothstep(.22,.6,b)*(1.-.9*exp(-pow((r-.8)*50.,2.)));
    o=vec4(uA*(.5+.7*b)*d,d*.8)*uAlpha;
  }
}`;

/** A streaming beam along an axis: a young star's jets, a pulsar's lighthouse. */
export const BEAM_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uC, uX; uniform float uL, uW; out vec2 v;
void main(){ v=a; vec3 s=normalize(cross(uX,uF)); gl_Position=proj(uC+uX*a.y*uL+s*a.x*uW); }`;
export const BEAM_FS = `${HEAD}${NOISE}
in vec2 v; uniform vec3 uA; uniform float uAlpha, uWide; out vec4 o;
void main(){
  float y=abs(v.y), w=mix(.05,.42,pow(y,uWide)); float x=v.x/w;
  float n=n3(vec3(v.x*7.,y*9.-uTime*2.4,sign(v.y)*3.))*.6+n3(vec3(v.x*16.,y*24.-uTime*4.,1.))*.4;
  float a=exp(-x*x*1.6)*pow(1.-y,1.5)*smoothstep(0.,.05,y)*(.35+1.1*n)*uAlpha;
  o=vec4(uA*a+vec3(1.)*exp(-x*x*9.)*a*.5,0.);
}`;

/** What's left after a supernova: glowing threads on expanding shells. */
export const REMNANT_VS = FULL_VS;
export const REMNANT_FS = `${HEAD}${NOISE}
in vec2 v; uniform float uAlpha, uRad, uAge; out vec4 o;
void main(){
  vec3 rd=ray(v); float tc=-dot(uEye,rd); vec3 c0=uEye+rd*tc; float b=length(c0);
  vec3 col=vec3(0.); float torn=.72+.62*n3(c0/max(b,.001)*1.7+uAge*.12)*(1.-.25*n3(c0/uRad*3.));
  for(int i=0;i<3;i++){
    float k=float(i), R=uRad*(1.-.2*k)*torn;
    float h=R*R-b*b; if(h<=0.) continue; h=sqrt(h);
    float soft=smoothstep(0.,.5,h/R), thin=soft*min(1.9,R/(h+.25*R));
    for(int s=0;s<2;s++){
      vec3 q=(c0+rd*h*(s==0?-1.:1.))/R;
      float lump=fbm(q*1.6+k*7.);
      float th=ridge(q*(2.6+k)+lump*1.9+vec3(uAge*.35,k*3.,0.));
      float d=pow(smoothstep(.6,.97,th),2.4)*(.15+2.6*lump*lump)*1.7;
      vec3 t=k<.5?mix(vec3(.25,.45,1.),vec3(.5,.9,1.),lump):k<1.5?mix(vec3(1.,.3,.62),vec3(1.,.55,.75),lump):vec3(1.,.72,.34);
      col+=t*d*thin*(s==0?.8:.5);
    }
  }
  float in_=exp(-pow(b/(uRad*.62),2.));
  col+=vec3(.22,.32,1.)*in_*.42*(.5+fbm(c0*1.2/uRad*3.));
  col+=vec3(.45,.65,1.)*exp(-pow((b-uRad*1.12*torn)/(uRad*.11),2.))*.12;
  o=vec4(1.-exp(-col*uAlpha)+dither(gl_FragCoord.xy),0.);
}`;

/**
 * The black hole. Every pixel's ray is bent step by step, the way light really
 * falls past one, so the far side of the disc appears above and below it.
 */
export const HOLE_VS = FULL_VS;
export const holeFs = (steps: number) => `${HEAD}${NOISE}
in vec2 v; uniform float uAlpha, uSky, uFlare; out vec4 o;
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 sky(vec3 d){
  vec3 s=vec3(0.);
  for(int i=0;i<2;i++){ vec3 g=d*(38.+34.*float(i)); vec3 id=floor(g); float h=h1(id+float(i)*7.);
    float m=smoothstep(.2,0.,length(g-id-.5))*step(.93,h)*1.6; s+=m*mix(vec3(.6,.75,1.),vec3(1.,.8,.6),fract(h*91.))*fract(h*533.); }
  return s;
}
float streak(float a,float r,float ph){ a-=ph*7./pow(r,1.5); return fbm(vec3(cos(a)*r*.75,sin(a)*r*.75,r*2.7)); }
void main(){
  vec3 rd=ray(v), p=uEye, q=rd; float far=length(uEye), B=15.;
  float tc=-dot(uEye,rd), b=length(uEye+rd*tc);
  vec3 col=vec3(0.); float T=1.; bool gone=false; int hits=0;
  if(far<=B||(b<B&&tc>0.)){
    if(far>B) p+=rd*(tc-sqrt(B*B-b*b));
    vec3 L=cross(p,q); float h2=dot(L,L);
    float t=uTime*.11, f1=fract(t), f2=fract(t+.5), mixer=1.-abs(2.*f1-1.);
    for(int i=0;i<${steps};i++){
      float r2=dot(p,p), r=sqrt(r2);
      if(r<1.){ gone=true; break; }
      if(r>B*1.02&&dot(p,q)>0.) break;
      float dt=clamp(r*mix(.075,.16,smoothstep(1.5,3.6,r)),.04,1.4)*mix(.6,1.,smoothstep(0.,.9,abs(p.y)));
      vec3 was=p; q-=1.5*h2*p/(r2*r2*r)*dt; p+=q*dt;
      // Warm haze just above the disc
      col+=T*vec3(1.,.42,.14)*.0075*dt*exp(-abs(p.y)*2.6)*smoothstep(10.5,3.,r)*smoothstep(1.4,2.8,r)*6.;
      if(was.y*p.y<0.&&hits<2){
        hits++;
        vec3 c=mix(was,p,was.y/(was.y-p.y)); float cr=length(c.xz);
        if(cr>2.45&&cr<10.5){
          float a=atan(c.z,c.x);
          float n=mix(streak(a,cr,f2*5.),streak(a,cr,f1*5.),mixer);
          float d=smoothstep(2.45,3.1,cr)*smoothstep(10.5,5.2,cr);
          float k=clamp((cr-2.45)/6.5,0.,1.);
          vec3 e=mix(vec3(1.,.93,.82),vec3(1.,.5,.17),smoothstep(0.,.38,k)); e=mix(e,vec3(.92,.2,.3),smoothstep(.34,1.,k));
          // The side coming towards us is brighter
          vec3 go=normalize(vec3(-c.z,0.,c.x)); float dop=1./(1.+dot(go,normalize(q))*.52/sqrt(max(cr-1.2,.6))*1.35);
          float pow3=dop*dop*dop;
          float al=d*smoothstep(.2,.78,n+.14*(1.-k));
          col+=T*e*al*pow3*(2.9/(cr*.42))*(1.+uFlare); T*=1.-al*.82;
        }
      }
    }
  }
  if(!gone) col+=T*sky(normalize(q))*uSky;
  col=1.-exp(-col*1.25);
  o=vec4(col*uAlpha+dither(gl_FragCoord.xy),0.);
}`;

/** The visitor's name, riding a ring around the star. */
export const RING_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uC, uX, uZ; uniform float uS, uH, uSlide; out vec2 v; out float vD;
void main(){
  float t=a.x*6.2831853; vec3 Y=normalize(cross(uZ,uX));
  vec3 q=(uX*cos(t)+uZ*sin(t))*uS+Y*a.y*uH; vD=-dot(uX*cos(t)+uZ*sin(t),uF);
  v=vec2(-a.x*2.+uSlide,.5-a.y*.5); gl_Position=proj(uC+q);
}`;
export const RING_FS = `#version 300 es
precision highp float; in vec2 v; in float vD; uniform sampler2D uT; uniform vec3 uA; uniform float uAlpha, uSide; out vec4 o;
void main(){ if(vD*uSide<0.) discard; float t=texture(uT,v).r, e=smoothstep(.43,.47,abs(v.y-.5)), k=uAlpha*(uSide>0.?1.:.34); float l=max(t,e*.8); o=vec4(mix(vec3(.016,.02,.05),uA,l)*k,k*max(.8,l)); }`;

export const LINE_VS = `${HEAD}
layout(location=0) in vec2 a; uniform vec3 uC, uX, uZ; uniform float uS; out float vD;
void main(){ float t=a.x*6.2831853; vec3 q=uX*cos(t)+uZ*sin(t); vD=-dot(q,uF); gl_Position=proj(uC+q*uS); }`;
export const LINE_FS = `#version 300 es
precision highp float; in float vD; uniform vec3 uA; uniform float uAlpha; out vec4 o;
void main(){ o=vec4(uA*uAlpha*(.55+.45*vD),0.); }`;

/** A round glow, for flashes and small bright things. */
export const FLARE_VS = BILL_VS;
export const FLARE_FS = `#version 300 es
precision highp float; in vec2 v; uniform vec3 uA; uniform float uAlpha, uHard; out vec4 o;
void main(){ float r=length(v); float a=(exp(-r*r*uHard)+exp(-r*4.)*.5)*smoothstep(1.,.5,r)*uAlpha; o=vec4(uA*a+vec3(1.)*exp(-r*r*uHard*3.)*uAlpha*.7,0.); }`;

export const SPARK_VS = `${HEAD}
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC;
out vec4 vC;
void main(){ gl_Position=proj(aP.xyz); gl_PointSize=clamp(aP.w*uPx/max(gl_Position.w,.2),1.,60.); vC=aC; }`;
export const SPARK_FS = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main(){ float r=length(gl_PointCoord*2.-1.); float a=(exp(-r*r*14.)*1.2+exp(-r*4.)*.35)*smoothstep(1.,.6,r)*vC.a; o=vec4(vC.rgb*a+a*a*.4,0.); }`;

/** One star per extra order: they fly in and take their place in a spiral. */
export const TALLY_VS = `${HEAD}
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; // place + number, colour + size
uniform float uCount, uSpin; out vec4 vC;
void main(){
  float k=clamp((uCount-aP.w)/(6.+uCount*.12),0.,1.); k=1.-pow(1.-k,3.);
  float r=length(aP.xz), a=atan(aP.z,aP.x)+uSpin+(1.-k)*2.4;
  float R=mix(r+15.,r,k); vec3 w=vec3(cos(a)*R,aP.y+(1.-k)*2.,sin(a)*R);
  gl_Position=proj(w);
  float tw=.8+.2*sin(uTime*2.+aP.w*7.);
  gl_PointSize=clamp(aC.a*uPx/max(gl_Position.w,.5),2.,46.);
  vC=vec4(aC.rgb,step(aP.w,uCount-.001)*min(1.,k*2.)*tw);
}`;

export const BLIT_VS = FULL_VS;
export const BLIT_FS = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uT; uniform float uAlpha; out vec4 o;
void main(){ o=vec4(texture(uT,v*.5+.5).rgb*uAlpha+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,0.); }`;
