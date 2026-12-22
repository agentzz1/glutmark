import * as THREE from 'three';
import * as MAP from './map.js';
import {clamp,smooth,fbm,noise,rng} from './util.js';
import {TEAM} from './data.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export const U={time:{value:0},fow:{value:null},focus:{value:new THREE.Vector3()},cam:{value:new THREE.Vector3()},fade:{value:1},fowOn:{value:1},alb:[],nrm:[],height:{value:null}};
export const SUN=new THREE.Vector3(-.52,.68,-.42).normalize();

// ---------- prozedurale PBR-Texturen (GPU) ----------
const NOISE=`
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 float a=h2(mod(i,P)).x,b=h2(mod(i+vec2(1,0),P)).x,c=h2(mod(i+vec2(0,1),P)).x,d=h2(mod(i+1.,P)).x;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,float P){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,P);p*=2.;P*=2.;a*=.5;}return s;}
vec4 vor(vec2 p,float P){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P);vec2 o=h2(c+3.7)*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(a,b,id);}`;
const ALB=`precision highp float;varying vec2 vUv;uniform int kind;${''}
vec4 mat(vec2 u){vec3 c;float h;
 if(kind==0){float a=fbm(u*8.,8.),s=vn(vec2(u.x*150.+vn(u*24.,24.)*6.,u.y*36.),6.),s2=vn(vec2(u.x*40.,u.y*160.+a*6.),40.);h=a*.5+max(s,s2)*.5;
  c=mix(vec3(.026,.036,.016),vec3(.095,.115,.048),h*1.2);c=mix(c,vec3(.20,.17,.06),smoothstep(.55,.8,fbm(u*4.+3.,4.))*.6);vec4 v=vor(u*46.,46.);float l=smoothstep(.3,.1,v.x)*step(.8,h2(v.zw).x);c=mix(c,vec3(.24,.14,.05),l*.8);h+=l*.15;}
 else if(kind==1){float a=fbm(u*6.,6.);vec4 v=vor(u*26.,26.),w=vor(u*70.,70.);float p=smoothstep(.42,.12,v.x)*step(.55,h2(v.zw).y),q=smoothstep(.4,.1,w.x)*step(.5,h2(w.zw).x);h=a*.5+p*.4+q*.15;
  c=mix(vec3(.075,.058,.042),vec3(.19,.152,.115),a+fbm(u*40.,40.)*.5-.25);c=mix(c,mix(vec3(.2,.18,.16),vec3(.34,.3,.26),h2(v.zw).x),p*.8);c=mix(c,vec3(.27,.24,.2),q*.4);}
 else if(kind==2){vec2 w=u+vec2(vn(u*5.,5.),vn(u*5.+9.,5.))*.06;vec4 v=vor(w*9.,9.);float e=v.y-v.x;h=smoothstep(.02,.2,e);float a=fbm(u*28.,28.),t=h2(v.zw).x;c=mix(vec3(.17,.155,.14),vec3(.33,.30,.26),t)*(.6+a*.8);
  float cr=smoothstep(.03,.0,abs(vn(u*14.,14.)-.5));h=h*(.72+t*.2)+a*.18-cr*.08;c=mix(vec3(.05,.055,.025),c,smoothstep(.03,.16,e));}
 else if(kind==3){float a=fbm(u*5.,5.),r=1.-abs(fbm(u*7.+2.,7.)*2.-1.),st=vn(vec2(u.x*3.,u.y*26.+a*7.),26.);float b2=fbm(u*22.+a*3.*0.,22.),e=smoothstep(.1,.45,b2);h=a*.42+r*.36+st*.2+b2*.3-.14;
  c=mix(vec3(.075,.078,.082),vec3(.33,.325,.31),h*1.3-.1);c=mix(c,vec3(.24,.19,.13),smoothstep(.55,.75,fbm(u*3.+7.,3.))*.3);c*=.6+.35*e;}
 else{float s=vn(vec2(u.x*220.,u.y*7.),7.),s2=vn(vec2(u.x*9.,u.y*190.),9.),a=fbm(u*9.,9.);vec4 v=vor(u*18.,18.);float d=smoothstep(.3,.0,v.x)*step(.75,h2(v.zw).x);h=.6+s*.07+s2*.07+a*.25-d*.35;c=vec3(h);}
 return vec4(c,h);}`;
export function bakeTextures(r,size){
  const tri=(fs,u)=>new FullScreenQuad(new THREE.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fs,depthTest:false}));
  const ua={kind:{value:0}},A=tri(ALB.replace('uniform int kind;','uniform int kind;'+NOISE)+'void main(){gl_FragColor=mat(vUv);}',ua),un={t:{value:null},px:{value:1/size},s:{value:1}};
  const N=tri('precision highp float;varying vec2 vUv;uniform sampler2D t;uniform float px,s;float h(vec2 o){return texture2D(t,vUv+o*px).a;}void main(){float x=h(vec2(-1,0))-h(vec2(1,0)),y=h(vec2(0,-1))-h(vec2(0,1));vec3 n=normalize(vec3(x*s,y*s,1.));float c=h(vec2(0)),b=(h(vec2(6,0))+h(vec2(-6,0))+h(vec2(0,6))+h(vec2(0,-6)))*.25;gl_FragColor=vec4(n*.5+.5,clamp(1.-(b-c)*3.,0.,1.));}',un);
  const an=r.capabilities.getMaxAnisotropy();
  for(let k=0;k<5;k++){const mk=type=>{const t=new THREE.WebGLRenderTarget(size,size,{type,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:Math.min(8,an)});return t;};
    const a=mk(THREE.HalfFloatType),n=mk(THREE.UnsignedByteType);ua.kind.value=k;r.setRenderTarget(a);A.render(r);un.t.value=a.texture;un.s.value=[5,6,7,7,3][k]*size/1024;r.setRenderTarget(n);N.render(r);U.alb[k]={value:a.texture};U.nrm[k]={value:n.texture};}
  r.setRenderTarget(null);}

// ---------- Shader-Patches ----------
const FOWF=`float fw=1.;if(uFowOn>.5){vec2 fu=(vW.xz+vec2(100.,65.))/vec2(200.,130.);fw=texture2D(uFow,clamp(fu,.004,.996)).r;fw=smoothstep(.05,.95,fw);}
 {float l=dot(outgoingLight,vec3(.3,.6,.1));outgoingLight=mix(mix(outgoingLight,vec3(l)*vec3(.72,.86,1.12),.55)*.36,outgoingLight,fw);}`;
export function patch(m,key,{wind=0,fade=0,frag='',vert='',decl='',vdecl='',uniforms={},normal='',rough='',emis=''}={}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uTime:U.time,uFow:U.fow,uFowOn:U.fowOn,uFocus:U.focus,uFade:U.fade},uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uTime;uniform vec3 uFocus;'+vdecl)
     .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert)
     .replace('#include <project_vertex>',(wind?`{vec4 q=vec4(0.,0.,0.,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
 float w=sin(uTime*1.3+q.x*.21+q.z*.17)+.5*sin(uTime*3.1+q.x*.7+position.y*2.);transformed.xz+=vec2(w,w*.6)*${wind.toFixed(3)}*position.y*position.y;}`:'')+`
 #include <project_vertex>
 {vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
 vW=(modelMatrix*q).xyz;}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D uFow;uniform float uFowOn,uTime,uFade;uniform vec3 uFocus;\n'+decl)
     .replace('#include <map_fragment>',(fade?`{vec3 a=uFocus+vec3(0.,1.,0.),d=cameraPosition-a,q=vW-a;float t=dot(q,d)/dot(d,d);float r=length(q-d*t);if(uFade>.5&&t>.02&&r<3.4&&vW.y>uFocus.y+1.3){float n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));if(n>smoothstep(1.6,3.4,r)+.12)discard;}}`:'')+'\n#include <map_fragment>\n'+frag)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normal)
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+emis)
     .replace('#include <opaque_fragment>',FOWF+'\n#include <opaque_fragment>');};
  m.customProgramCacheKey=()=>'gm-'+key;return m;}
const TRI=`uniform sampler2D tA,tN;
void tri(vec3 p,vec3 n,float sc,out vec4 c,out vec3 nn,out float ao){vec3 b=pow(abs(n),vec3(5.));b/=b.x+b.y+b.z;p*=sc;vec4 x=texture2D(tA,p.zy),y=texture2D(tA,p.xz),z=texture2D(tA,p.xy);c=x*b.x+y*b.y+z*b.z;
 vec4 a=texture2D(tN,p.zy),d=texture2D(tN,p.xz),e=texture2D(tN,p.xy);vec3 nx=a.xyz*2.-1.,ny=d.xyz*2.-1.,nz=e.xyz*2.-1.;nn=normalize(n+(vec3(0.,nx.y,nx.x)*b.x+vec3(ny.x,0.,ny.y)*b.y+vec3(nz.xy,0.)*b.z)*1.3);ao=a.w*b.x+d.w*b.y+e.w*b.z;}`;
/** Stein mit Weltkoordinaten-Projektion – Vertexfarbe tönt, aGlow leuchtet. */
export function stoneMat(kind=3,scale=.3,moss=.6,fade=1,key='stone'){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});
  return patch(m,key+kind+fade,{fade,uniforms:{tA:U.alb[kind],tN:U.nrm[kind],uSc:{value:scale},uMoss:{value:moss}},decl:TRI+'uniform float uSc,uMoss;varying float vGlow;varying vec3 vNW;vec4 tc;vec3 tn;float tao;',vdecl:'attribute float aGlow;varying float vGlow;varying vec3 vNW;',
   vert:`vGlow=aGlow;{vec3 q=normal;
#ifdef USE_INSTANCING
 q=mat3(instanceMatrix)*q;
#endif
 vNW=normalize(mat3(modelMatrix)*q);}`,
   frag:`vec3 NW=normalize(vNW);if(!gl_FrontFacing)NW=-NW;tri(vW,NW,uSc,tc,tn,tao);diffuseColor.rgb*=tc.rgb*2.6;float mo=smoothstep(.45,.85,tn.y+(tc.a-.5)*.8)*uMoss*(1.-step(.01,vGlow));diffuseColor.rgb=mix(diffuseColor.rgb*(.4+.6*tao),vec3(.05,.075,.02)*(.6+tc.a),mo);`,
   rough:'roughnessFactor=mix(.95,.62,tc.a);',normal:'normal=normalize((viewMatrix*vec4(tn,0.)).xyz);',emis:'totalEmissiveRadiance+=vColor*vGlow*(.8+.2*sin(uTime*2.+vW.y));'});}
const col=(g,hex,glow=0)=>{const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));g.setAttribute('aGlow',new THREE.BufferAttribute(new Float32Array(n).fill(glow),1));return g;};
const put=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>{const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),typeof s=='number'?new THREE.Vector3(s,s,s):new THREE.Vector3(...s));g=g.clone().applyMatrix4(m);return g;};
export function rock(seed,det=2,amp=.45){let g=new THREE.IcosahedronGeometry(1,det);g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let k=1+(fbm(x*1.3+seed*7+20,(y+z*1.7)*1.3+20,3)-.5)*2*amp;k-=Math.max(0,noise(x*2+seed+50,z*2+y+50)-.6)*amp;p.setXYZ(i,x*k,y*k*.85,z*k);}g.computeVertexNormals();g=g.toNonIndexed();return g;}
const clean=l=>mergeGeometries(l.map(g=>{g=g.index?g.toNonIndexed():g;for(const k in g.attributes)if(!['position','normal','color','aGlow'].includes(k))g.deleteAttribute(k);return g;}));
const cyl=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s),box=(a,b,c)=>new THREE.BoxGeometry(a,b,c,1,1,1);

// ---------- Himmel ----------
export function makeSky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{sun:{value:SUN},t:U.time},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=gl_Position.w*.99999;}',
  fragmentShader:'precision highp float;varying vec3 d;uniform vec3 sun;uniform float t;'+NOISE+`void main(){vec3 n=normalize(d);float h=max(n.y,0.),s=max(dot(n,sun),0.);vec3 c=mix(vec3(.72,.64,.6),vec3(.17,.26,.42),pow(h,.45));c=mix(c,vec3(.10,.09,.10),smoothstep(0.,-.25,n.y));
 c+=vec3(1.,.55,.25)*pow(s,6.)*.55+vec3(1.,.8,.55)*pow(s,60.)*2.+vec3(1.,.9,.75)*smoothstep(.9992,.9997,s)*40.;
 if(n.y>.01){vec2 p=n.xz/(n.y+.22)*2.2+t*.006;float f=fbm(p+40.,512.);float k=smoothstep(.46,.74,f);c=mix(c,mix(vec3(.38,.3,.36),vec3(1.5,.98,.7),smoothstep(.75,.4,f)+pow(s,4.)*.5),k*.8*smoothstep(.01,.16,n.y));}gl_FragColor=vec4(c,1.);}`});
  const o=new THREE.Mesh(new THREE.SphereGeometry(400,48,24),m);o.frustumCulled=false;o.renderOrder=-1;return o;}

// ---------- Vegetationstexturen ----------
function leafTex(pine){const S=256,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),R=rng(pine?3:8);
  if(pine){x.lineCap='round';for(let i=0;i<34;i++){const t=i/34,y=S*(1-t*.97),L=S*.46*(1-t*.75);for(const s of[-1,1]){const ex=S/2+s*L,ey=y-L*.55;x.strokeStyle='#4b3a26';x.lineWidth=2;x.beginPath();x.moveTo(S/2,y);x.lineTo(ex,ey);x.stroke();
     for(let k=0;k<16;k++){const q=k/16,px=S/2+s*L*q,py=y-L*.55*q,v=90+R()*130;x.strokeStyle=`rgb(${v*.8|0},${v|0},${v*.62|0})`;x.lineWidth=2.2;for(const w of[-.9,.25]){x.beginPath();x.moveTo(px,py);x.lineTo(px+s*Math.cos(w)*13,py-Math.sin(w)*13-5);x.stroke();}}}}x.strokeStyle='#54402a';x.lineWidth=5;x.beginPath();x.moveTo(S/2,S);x.lineTo(S/2,12);x.stroke();}
  else for(let i=0;i<120;i++){const a=R()*6.28,r=Math.sqrt(R())*S*.4,px=S/2+Math.cos(a)*r,py=S/2+Math.sin(a)*r,l=13+R()*13,v=120+R()*125;x.save();x.translate(px,py);x.rotate(R()*6.28);x.fillStyle=`rgb(${v|0},${v*.96|0},${v*.8|0})`;x.beginPath();x.moveTo(-l,0);x.quadraticCurveTo(0,-l*.75,l,0);x.quadraticCurveTo(0,l*.75,-l,0);x.fill();x.strokeStyle='rgba(40,30,10,.45)';x.lineWidth=1;x.beginPath();x.moveTo(-l,0);x.lineTo(l,0);x.stroke();x.restore();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function treeGeo(pine,seed){const R=rng(seed),cards=[],add=(w,h,m,c)=>{const g=new THREE.PlaneGeometry(w,h);if(pine)g.translate(0,h/2,0);g.applyMatrix4(m);const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const v=new THREE.Vector3(p.getX(i)-c.x,(p.getY(i)-c.y)*.8+.5,p.getZ(i)-c.z).normalize();n.setXYZ(i,v.x,v.y,v.z);}cards.push(g);};
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=(x,y,z)=>new THREE.Vector3(x,y,z),one=V(1,1,1);
  if(pine){for(let l=0;l<11;l++){const t=l/10,y=1+t*5.6,L=2.3*(1-t*.82),n=Math.round(8-t*3);for(let i=0;i<n;i++){const a=(i+R()*.5)/n*6.283+l;for(const roll of[-.45,.45]){E.set(1.75+R()*.2-t*.5,a,roll,'YXZ');add(L*.95,L,M.compose(V(0,y,0),Q.setFromEuler(E),one),V(0,y-.9,0));}}}}
  else{const blobs=[[0,4.3,0,1.6]];for(let i=0;i<5;i++){const a=i/5*6.28+R();blobs.push([Math.cos(a)*1.5,3.3+R()*1.1,Math.sin(a)*1.5,1.15+R()*.3]);}for(const[x,y,z,r]of blobs)for(let i=0;i<20;i++){const u=R()*2-1,a=R()*6.28,s=Math.sqrt(1-u*u),d=V(s*Math.cos(a),u*.8,s*Math.sin(a));E.set(R()*6.28,R()*6.28,R()*6.28);add(1.5,1.5,M.compose(V(x+d.x*r*.8,y+d.y*r*.8,z+d.z*r*.8),Q.setFromEuler(E),one),V(0,3.2,0));}}
  const trunk=[put(cyl(.09,.3,pine?6.6:3.4,7),0,pine?3.2:1.6,0)];if(!pine)for(let i=0;i<4;i++){const a=i*1.6+R();trunk.push(put(cyl(.05,.13,2,5),Math.cos(a)*.6,3.1,Math.sin(a)*.6,Math.sin(a)*.65,0,-Math.cos(a)*.65));}
  for(let i=0;i<4;i++){const a=i*1.57+R();trunk.push(put(cyl(.04,.14,.9,5),Math.cos(a)*.28,.15,Math.sin(a)*.28,Math.sin(a)*1,0,-Math.cos(a)*1));}
  return{leaf:mergeGeometries(cards),trunk:clean(trunk.map(g=>col(g,0x7a5a40)))};}

// ---------- Welt ----------
export function buildWorld(scene,q){
  const R=rng(42),stat={};
  // Terrain
  {const st=q.terrain,X=136,Z=92,nx=Math.round(2*X/st),nz=Math.round(2*Z/st),g=new THREE.PlaneGeometry(2*X,2*Z,nx,nz);g.rotateX(-Math.PI/2);const p=g.attributes.position,n=p.count,sp=new Float32Array(n*4),ao=new Float32Array(n);
   for(let i=0;i<n;i++){const x=p.getX(i),z=p.getZ(i),f=MAP.field(x,z),h=MAP.heightFrom(f,x,z);p.setY(i,h);const nz1=fbm(x*.35+5,z*.35+5,3)-.5;
     const lane=smooth(3.8,1.8,f.lane+nz1*4.5),jg=smooth(1.8,.6,f.jung+nz1*3)*.75,cob=Math.max(smooth(17.5,14,f.base+nz1*3),lane*smooth(.56,.7,noise(x*.16,z*.16))*.9),mud=smooth(1.2,-.6,f.water);
     sp[i*4]=Math.max(lane,jg,mud)*(1-cob);sp[i*4+1]=cob;sp[i*4+2]=smooth(.2,1.1,f.d)*smooth(3.4,1.2,f.d);sp[i*4+3]=mud;ao[i]=1-.5*smooth(-2.2,0,f.d)*smooth(1.8,.2,f.d);}
   g.setAttribute('aSp',new THREE.BufferAttribute(sp,4));g.setAttribute('aAO',new THREE.BufferAttribute(ao,1));g.computeVertexNormals();
   const u={};for(let k=0;k<4;k++){u['A'+k]=U.alb[k];u['N'+k]=U.nrm[k];}
   const m=patch(new THREE.MeshStandardMaterial({roughness:1}),'terrain',{fade:1,uniforms:u,vdecl:'attribute vec4 aSp;attribute float aAO;varying vec4 vS;varying float vAO;varying vec3 vNW;',vert:'vS=aSp;vAO=aAO;vNW=normal;',
    decl:'uniform sampler2D A0,A1,A2,A3,N0,N1,N2,N3;varying vec4 vS;varying float vAO;varying vec3 vNW;vec3 tn;float tr;',
    frag:`{vec3 N=normalize(vNW);vec2 p=vW.xz*.15;vec4 g=texture2D(A0,p)*.6+texture2D(A0,p*.37+.3)*.4,d=texture2D(A1,p*1.1),c=texture2D(A2,p*.9);
 vec3 b=pow(abs(N),vec3(4.));b/=b.x+b.y+b.z;vec3 q=vW*.13;vec4 r=texture2D(A3,q.zy)*b.x+texture2D(A3,q.xz)*b.y+texture2D(A3,q.xy)*b.z;
 float slope=smoothstep(.80,.62,N.y);vec4 w=vec4(1.-max(max(vS.x,vS.y),max(slope,vS.z)),vS.x,vS.y,max(slope,vS.z*.8));w=max(w,0.);vec4 hh=vec4(g.a,d.a,c.a,r.a)*.55+w*1.25;float mx=max(max(hh.x,hh.y),max(hh.z,hh.w))-.22;w=max(hh-mx,0.)*step(.004,w);w/=w.x+w.y+w.z+w.w+1e-5;
 vec3 al=g.rgb*w.x*1.15+d.rgb*w.y+c.rgb*w.z+r.rgb*w.w;float mv=texture2D(A0,vW.xz*.017).a;al*=mix(.72,1.3,mv);
 vec4 n0=texture2D(N0,p),n1=texture2D(N1,p*1.1),n2=texture2D(N2,p*.9),rx=texture2D(N3,q.zy),ry=texture2D(N3,q.xz),rz=texture2D(N3,q.xy);
 vec2 f=(n0.xy*2.-1.)*w.x+(n1.xy*2.-1.)*w.y+(n2.xy*2.-1.)*w.z*1.3;vec3 o=vec3(f.x,0.,f.y)+(vec3(0.,rx.y*2.-1.,rx.x*2.-1.)*b.x+vec3(ry.x*2.-1.,0.,ry.y*2.-1.)*b.y+vec3(rz.xy*2.-1.,0.)*b.z)*w.w*1.5;tn=normalize(N+o);
 float ca=n0.w*w.x+n1.w*w.y+n2.w*w.z+(rx.w*b.x+ry.w*b.y+rz.w*b.z)*w.w;al*=mix(.45,1.,ca)*vAO;
 float wet=smoothstep(.12,-.2,vW.y)*vS.w;tr=mix(mix(.95,.72,w.z+w.w*.5),.22,wet);al*=mix(1.,.45,wet);diffuseColor.rgb=al;}`,rough:'roughnessFactor=tr;',normal:'normal=normalize((viewMatrix*vec4(tn,0.)).xyz);'});
   const o=new THREE.Mesh(g,m);o.receiveShadow=o.castShadow=true;scene.add(o);stat.terrain=o;}
  // Wasser
  {const d=new Uint16Array(MAP.grid.H.length);MAP.grid.H.forEach((v,i)=>d[i]=THREE.DataUtils.toHalfFloat(v));const t=new THREE.DataTexture(d,MAP.grid.w,MAP.grid.h,THREE.RedFormat,THREE.HalfFloatType);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.height.value=t;
   const g=new THREE.PlaneGeometry(40,84);g.rotateX(-Math.PI/2);const m=patch(new THREE.MeshStandardMaterial({color:0x0b3a40,roughness:.16,metalness:0,transparent:true,envMapIntensity:1.3}),'water',{uniforms:{tH:U.height},decl:'uniform sampler2D tH;float wh(vec2 p){float t=uTime,h=0.;vec2 q=p;float a=.5;for(int i=0;i<5;i++){float f=float(i);vec2 d=vec2(cos(f*2.1+.4),sin(f*2.1+.4));q+=vec2(sin(q.y*.9+t*.35+f),cos(q.x*.9-t*.3+f))*.45;h+=a*sin(dot(q,d)*(1.1+f*.75)+t*(.8+f*.35));a*=.62;}return h;}',
    frag:`float dp=vW.y-texture2D(tH,(vW.xz+vec2(100.,65.))/vec2(200.,130.)).r;float w0=wh(vW.xz);vec2 wa=vec2(wh(vW.xz+vec2(.12,0.))-w0,wh(vW.xz+vec2(0.,.12))-w0)*.8;float cr=length(vW.xz);
 float fo=(1.-smoothstep(.0,.15,dp+w0*.05))*smoothstep(-.03,.02,dp)*(.55+.45*sin(w0*9.+uTime));float cau=pow(1.-min(1.,abs(wh(vW.xz*1.7+7.))*1.5),4.);diffuseColor.rgb=mix(vec3(.05,.21,.2),vec3(.008,.055,.075),smoothstep(0.,.8,dp))+cau*vec3(.03,.09,.08)+fo*vec3(.32,.36,.34);diffuseColor.a=smoothstep(0.,.1,dp)*mix(.5,.9,smoothstep(0.,.9,dp));diffuseColor.a=max(diffuseColor.a,fo*.5);`,
    normal:'normal=normalize((viewMatrix*vec4(normalize(vec3(wa.x*1.1,1.,wa.y*1.1)),0.)).xyz);',emis:'totalEmissiveRadiance+=vec3(.02,.3,.32)*smoothstep(9.,0.,cr)*(.35+.65*cau);'});
   const o=new THREE.Mesh(g,m);o.position.y=MAP.WATER;o.receiveShadow=true;o.renderOrder=1;scene.add(o);}
  // Instanz-Helfer: in Kacheln aufgeteilt, damit das Frustum-Culling greift
  const dummy=new THREE.Object3D(),scatter=(list,geo,mat,{shadow=true,recv=true,tile=34,colors=true}={})=>{const T=new Map();for(const i of list){const k=Math.floor(i.x/tile)+','+Math.floor(i.z/tile);(T.get(k)||T.set(k,[]).get(k)).push(i);}
    for(const l of T.values()){const o=new THREE.InstancedMesh(geo,mat,l.length);l.forEach((i,k)=>{dummy.position.set(i.x,i.y,i.z);dummy.rotation.set(i.rx||0,i.r||0,i.rz||0);dummy.scale.set(i.s*(i.sx||1),i.s*(i.sy||1),i.s);dummy.updateMatrix();o.setMatrixAt(k,dummy.matrix);if(colors&&i.c)o.setColorAt(k,i.c);});o.castShadow=shadow;o.receiveShadow=recv;o.computeBoundingSphere();scene.add(o);}};
  // Bäume & Felsen
  const pineL=[],leafL=[],pineT=[],rocks=[[],[],[]];const hash=new Map();
  for(let i=0;i<9000&&pineL.length+leafL.length<q.trees;i++){const x=(R()*2-1)*128,z=(R()*2-1)*84,f=MAP.field(x,z);if(f.d<1.9)continue;const k=Math.round(x/2.6)+','+Math.round(z/2.6);if(hash.has(k))continue;hash.set(k,1);const inner=smooth(9,3,f.d),y=MAP.heightFrom(f,x,z)-.25,c=new THREE.Color(),pine=noise(x*.05+3,z*.05+8)>.44,side=smooth(-70,70,x);
    if(!pine)c.multiplyScalar(1.35);const s=(.62+R()*.5)*(1-inner*.38)*(z>40?.8:1);if(pine)c.setHSL(.24+side*.16+R()*.04,.4,.2+R()*.09);else c.setHSL(side<.5?.035+R()*.075:.30+R()*.17,side<.5?.5:.28,side<.5?.24+R()*.1:.2+R()*.08);(pine?pineL:leafL).push({x,y,z,s,r:R()*6.28,sy:.9+R()*.35,c});}
  for(let i=0;i<7000;i++){const x=(R()*2-1)*110,z=(R()*2-1)*74,f=MAP.field(x,z);if(f.d<.35||f.d>2.6||R()<.45)continue;const l=rocks[R()*3|0];if(l.length>q.rocks)continue;l.push({x,z,y:MAP.heightFrom(f,x,z)-.2,s:.35+R()*R()*1.5,sy:.8+R()*.9,r:R()*6.28,rx:R()*.5,rz:R()*.5,c:new THREE.Color().setHSL(.08,.08,.8+R()*.2)});}
  const lm=(t,k)=>patch(new THREE.MeshStandardMaterial({map:t,alphaTest:.42,side:THREE.DoubleSide,roughness:.75}),k,{wind:.0045,fade:1,emis:'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.75,.4)*.22;'});
  const bark=stoneMat(1,.6,.35,1,'bark');
  const P=treeGeo(true,5),L=treeGeo(false,9);scatter(pineL,P.leaf,lm(leafTex(true),'pine'));scatter(leafL,L.leaf,lm(leafTex(false),'leaf'));scatter(pineL,P.trunk,bark,{colors:false});scatter(leafL,L.trunk,bark,{colors:false});
  const rm=stoneMat(3,.28,.75);rocks.forEach((l,i)=>scatter(l,col(rock(i+1,q.name=='low'?2:4,.42),0xffffff),rm));
  // Gras
  {const bl=[],G=rng(4);for(let b=0;b<8;b++){const a=G()*6.28,r=G()*.24,h=.26+G()*.3,w=.03,le=.12+G()*.14,g=new THREE.BufferGeometry();const c=Math.cos(a),s=Math.sin(a),x=Math.cos(a*3)*r,z=Math.sin(a*3)*r,v=(o,y,f)=>[x+c*o+s*f,y,z+s*o-c*f];
     g.setAttribute('position',new THREE.Float32BufferAttribute([...v(-w,0,0),...v(w,0,0),...v(-w*.7,h*.55,le*.35),...v(w,0,0),...v(w*.7,h*.55,le*.35),...v(-w*.7,h*.55,le*.35),...v(-w*.7,h*.55,le*.35),...v(w*.7,h*.55,le*.35),...v(0,h,le)],3));const n=new Float32Array(27);for(let i=0;i<9;i++){n[i*3+1]=.95;n[i*3]=c*.3;n[i*3+2]=s*.3;}g.setAttribute('normal',new THREE.BufferAttribute(n,3));bl.push(g);}
   const list=[];for(let i=0;i<q.grass*5&&list.length<q.grass;i++){const x=(R()*2-1)*98,z=(R()*2-1)*62,f=MAP.field(x,z);if(f.d>7||f.water<.9||(f.d>.0&&f.d<1.7))continue;const nz=fbm(x*.35+5,z*.35+5,3)-.5;if(f.lane+nz*4.5<3.2||f.jung+nz*3<1.1||f.base+nz*3<17)continue;if(noise(x*.3+70,z*.3)<.36)continue;
     const side=smooth(-70,70,x),c=new THREE.Color().setHSL(.16+side*.07+R()*.05,.3,.09+R()*.07);if(R()<.025)c.set(side<.5?0x8a6a3c:0x6f8a96);list.push({x,z,y:MAP.heightFrom(f,x,z)-.03,s:.75+R()*.8,r:R()*6.28,c});}
   const m=patch(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85}),'grass',{wind:.22,fade:0,vdecl:'varying float vH;',vert:`vH=position.y;{vec3 q=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 d=q.xz-uFocus.xz;float l=length(d);transformed.xz+=d/(l+.01)*smoothstep(1.5,.2,l)*position.y*1.2;transformed.y*=1.-.5*smoothstep(1.3,.2,l);}`,decl:'varying float vH;',frag:'diffuseColor.rgb*=.4+vH*2.1;',emis:'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.4)*vH*.35;'});
   scatter(list,mergeGeometries(bl),m,{shadow:false,tile:22});}
  // Basen, Säulen, Feuerschalen
  const lights=[],deco=[];for(const t of[0,1]){const c=MAP.BASE[t],h=TEAM[t].hex;for(let i=0;i<14;i++){const a=i/14*6.283+.22,x=c.x+Math.cos(a)*16.4,z=c.z+Math.sin(a)*16.4;if(MAP.field(x,z).lane<6.5||MAP.field(x,z).jung<4)continue;const y=MAP.height(x,z)-.1,br=i%3==0,H=br?2.1:4.6;
     deco.push(col(put(box(1.5,.5,1.5),x,y+.25,z,0,a),0xffffff),col(put(cyl(.42,.52,H,10),x,y+.4+H/2,z,0,0,br?.12:0),0xf4ead8),col(put(box(1.2,.35,1.2),x+(br?-.2:0),y+.5+H,z,0,a,br?.3:0),0xffffff));if(!br){deco.push(col(put(new THREE.OctahedronGeometry(.34),x,y+H+1.35,z,0,a,0,[.7,1.4,.7]),h,3.2));lights.push({x,y:y+H+1.3,z,t});}}
    const s=MAP.SPAWN[t],y=MAP.height(s.x,s.z);deco.push(col(put(cyl(5.2,5.6,.3,40),s.x,y+.02,s.z),0xf0e6d6),col(put(new THREE.TorusGeometry(4.4,.022,6,64),s.x,y+.2,s.z,Math.PI/2),h,2.4),col(put(new THREE.TorusGeometry(2.4,.016,6,48),s.x,y+.2,s.z,Math.PI/2),h,2));
    for(let i=0;i<3;i++){const a=(i-1)*.62+(t?0:Math.PI),x=s.x+Math.cos(a)*6.4,z=Math.sin(a)*6.4;deco.push(col(put(box(1.5,6.5,1.1),x,y+3,z,0,-a,(t?1:-1)*.1),0xe8dcc8),col(put(box(.1,3.4,.05),x+(t?-.82:.82),y+3.2,z,0,-a,(t?1:-1)*.1),h,2.6));}}
  // Ruinen entlang der Lanes
  for(let i=0;i<26;i++){const l=i%2,t=.12+R()*.76,a=MAP.lanePoint(l,t),s=l?1:-1,x=a.x+(R()-.5)*3,z=a.z+s*(6.9+R()*.8),f=MAP.field(x,z);if(f.d<-.8)continue;const y=MAP.heightFrom(f,x,z)-.3,H=1.2+R()*2.6;deco.push(col(put(cyl(.4,.5,H,9),x,y+H/2,z,R()*.25,0,R()*.25),0xe2d8c6),col(put(box(1.3,.5,1.3),x,y+.2,z,0,R()),0xe2d8c6));if(R()<.4)deco.push(col(put(cyl(.4,.42,1.8,9),x+1.5,y+.5,z,1.45,R()*3),0xd8ccb8));}
  const dm=new THREE.Mesh(clean(deco),stoneMat(3,.42,.3,1));dm.castShadow=dm.receiveShadow=true;scene.add(dm);
  return{stat,lights};}

export function structureModel(type,team,tier){const h=TEAM[team].hex,l=[],g=new THREE.Group(),m=structureModel.m||=stoneMat(3,.45,.25,1);
  if(type=='tower'){l.push(col(put(cyl(1.7,2.1,.7,8),0,.3,0),0xfff4e4),col(put(cyl(1.25,1.6,.6,8),0,.9,0),0xe8dccb));for(let i=0;i<4;i++){const a=i*Math.PI/2+.785;l.push(col(put(box(.55,4.6,.75),Math.cos(a)*.95,3.2,Math.sin(a)*.95,0,-a,.1),0xf6ead6),col(put(box(.07,2.8,.05),Math.cos(a)*1.21,3.3,Math.sin(a)*1.21,0,-a,.1),h,2.6),col(put(new THREE.ConeGeometry(.42,1.7,4),Math.cos(a)*1.05,6.2,Math.sin(a)*1.05,0,-a,-.28),0xe0d2bd));}
   l.push(col(put(cyl(.5,.8,4,8),0,3,0),0x8d8272),col(put(cyl(1.35,.9,.5,8),0,5.3,0),0xfff0dc));
   const c=new THREE.Mesh(clean([col(put(new THREE.OctahedronGeometry(.75),0,0,0,0,0,0,[.75,1.5,.75]),h,3.4)]),m),r=new THREE.Mesh(clean([0,1,2,3,4,5].map(i=>col(put(box(.5,.16,.2),Math.cos(i*1.047)*1.35,0,Math.sin(i*1.047)*1.35,0,-i*1.047+1.57,.2),0xffe9c8))),m);c.position.y=r.position.y=7.3;c.name='orb';r.name='ring';g.add(c,r);g.userData={orbY:7.3};if(tier)g.scale.setScalar(1.12);}
  else{l.push(col(put(cyl(3.6,4.3,.8,10),0,.3,0),0xfff4e4),col(put(cyl(2.7,3.2,.6,10),0,.95,0),0xe8dccb));for(let i=0;i<6;i++){const a=i*1.047;l.push(col(put(box(.7,3.4,1),Math.cos(a)*3.1,2.2,Math.sin(a)*3.1,0,-a,.42),0xf6ead6),col(put(new THREE.ConeGeometry(.5,2.4,4),Math.cos(a)*2.2,4.7,Math.sin(a)*2.2,0,-a,.75),0xe6d9c4),col(put(box(.1,2.2,.06),Math.cos(a)*3.5,2.3,Math.sin(a)*3.5,0,-a,.42),h,2.6));}
   const s=[col(put(new THREE.OctahedronGeometry(1.5),0,0,0,0,0,0,[.8,1.75,.8]),h,2.6)];for(let i=0;i<7;i++)s.push(col(put(new THREE.OctahedronGeometry(.32),Math.cos(i*.9)*1.9,Math.sin(i*2.3)*1.3,Math.sin(i*.9)*1.9,i,i,0,[.6,1.6,.6]),h,3));const c=new THREE.Mesh(clean(s),m);c.position.y=4.6;c.name='orb';g.add(c);g.userData={orbY:4.6};}
  const b=new THREE.Mesh(clean(l),m);b.name='body';g.add(b);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});return g;}
