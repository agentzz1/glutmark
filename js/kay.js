// KayKit-Figuren (CC0, Kay Lousberg): alle Einzelteile werden zu EINEM SkinnedMesh verschmolzen.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as SK from 'three/addons/utils/SkeletonUtils.js';
import {patch,U} from './world.js';
import {TEAM} from './data.js';
export const SETUP={
 korrgan:{f:'barbarian',show:/2H_Axe|Hat|Cape/,s:1.34,h:3.1,idle:'2H_Melee_Idle',run:'Running_A',atk:['2H_Melee_Attack_Slice','2H_Melee_Attack_Chop'],cast:['2H_Melee_Attack_Chop','Block','Dodge_Forward','2H_Melee_Attack_Chop'],spin:'2H_Melee_Attack_Spin',hue:0,sat:.95},
 veyla:{f:'rogue',show:/2H_Crossbow|Cape/,s:1.12,h:2.6,idle:'2H_Ranged_Aiming',run:'Running_B',atk:['2H_Ranged_Shoot'],cast:['2H_Ranged_Shoot','2H_Ranged_Shoot','Dodge_Forward','Spellcast_Raise'],hue:1.5,sat:.8},
 ilmaru:{f:'mage',show:/2H_Staff|Hat|Cape/,s:1.14,h:3,idle:'Idle',run:'Running_A',atk:['Spellcast_Shoot'],cast:['Spellcast_Shoot','Spellcast_Raise','Dodge_Forward','Spellcast_Long'],hue:.15,sat:.95},
 rhaska:{f:'rogue_hooded',show:/^Knife|Cape/,s:1.14,h:2.6,idle:'Idle_Combat',run:'Running_B',atk:['Dualwield_Melee_Attack_Slice','Dualwield_Melee_Attack_Stab'],cast:['Dualwield_Melee_Attack_Slice','Dodge_Forward','Throw','Dualwield_Melee_Attack_Chop'],spin:'2H_Melee_Attack_Spin',hue:-2.1,sat:1.15},
 melee:{f:'skeleton_warrior',show:/Helmet/,s:.82,h:1.95,idle:'Idle_Combat',run:'Running_A',atk:['1H_Melee_Attack_Slice_Diagonal','1H_Melee_Attack_Chop'],arm:[['skeleton_blade','handslotr'],['skeleton_shield_small_a','handslotl']],bone:1,hue:0,sat:1},
 caster:{f:'skeleton_mage',show:/Hat/,s:.8,h:1.95,idle:'Idle',run:'Walking_D_Skeletons',atk:['Spellcast_Shoot'],arm:[['skeleton_staff','handslotr']],bone:1,hue:0,sat:1}};
const P={},CL={};let ok=false;export const kayReady=()=>ok;
export async function loadKay(prog){const L=new GLTFLoader(),get=n=>L.loadAsync('assets/'+n+'.glb');const files=[...new Set(Object.values(SETUP).map(s=>s.f)),'anims','skeleton_blade','skeleton_shield_small_a','skeleton_staff'];let n=0;const G={};await Promise.all(files.map(async f=>{G[f]=await get(f);prog?.(++n/files.length);}));
 for(const c of G.anims.animations)CL[c.name]=c;
 for(const id in SETUP){const S=SETUP[id],root=SK.clone(G[S.f].scene);root.updateMatrixWorld(true);let sk=null;root.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o.skeleton;});const parts=[];let map=null;const bi=n=>sk.bones.findIndex(b=>b.name==n);
  const rigid=(g,b,m,team)=>{g=g.clone();const M=new THREE.Matrix4().copy(sk.boneInverses[b]).invert().multiply(m);g.applyMatrix4(M);const c=g.attributes.position.count,I=new Uint16Array(c*4),W=new Float32Array(c*4);for(let i=0;i<c;i++){I[i*4]=b;W[i*4]=1;}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));push(g,team);};
  const push=(g,team)=>{const o=new THREE.BufferGeometry(),c=g.attributes.position.count;for(const k of['position','normal','uv','skinIndex','skinWeight']){const a=g.attributes[k],f=new (k=='skinIndex'?Uint16Array:Float32Array)(c*a.itemSize);for(let i=0;i<c;i++)for(let q=0;q<a.itemSize;q++)f[i*a.itemSize+q]=a.getComponent(i,q);o.setAttribute(k,new THREE.BufferAttribute(f,a.itemSize));}o.setAttribute('aT',new THREE.BufferAttribute(new Float32Array(c).fill(team),1));o.setIndex(g.index.clone());parts.push(o);};
  root.traverse(o=>{if(!o.isMesh)return;map||=o.material.map;const eye=/Eyes/.test(o.name)?2:/Cape|Cloak/.test(o.name)?1:0;if(o.isSkinnedMesh){const g=o.geometry.clone();push(g,eye);}else if(S.show.test(o.name)){let b=o.parent,m=o.matrix.clone();while(b&&bi(b.name)<0){m.premultiply(b.matrix);b=b.parent;}if(b)rigid(o.geometry,bi(b.name),m,eye);}});
  for(const[w,b]of S.arm||[])G[w].scene.traverse(o=>{if(o.isMesh)rigid(o.geometry,bi(b),new THREE.Matrix4(),0);});
  const geo=mergeGeometries(parts);geo.computeBoundingSphere();geo.boundingSphere.radius*=1.5;const kill=[];root.traverse(o=>{if(o.isMesh)kill.push(o);});kill.forEach(o=>o.removeFromParent());map.anisotropy=4;P[id]={root,geo,map,names:sk.bones.map(b=>b.name),inv:sk.boneInverses,mats:{},S};}
 ok=true;}
function mat(p,team){if(p.mats[team])return p.mats[team];const S=p.S,m=new THREE.MeshStandardMaterial({map:p.map,roughness:.7,envMapIntensity:1.2,side:THREE.DoubleSide}),tc=new THREE.Color(TEAM[team]?.hex??0x66ff9a);
 patch(m,'kay',{uniforms:{uTeam:{value:tc},tA:U.alb[4],uHue:{value:S.hue},uSat:{value:S.sat},uBone:{value:S.bone?1:0}},vdecl:'attribute float aT;varying float vT;varying vec3 vB,vBN;',vert:'vT=aT;vB=position;vBN=normal;',decl:'uniform vec3 uTeam;uniform sampler2D tA;uniform float uHue,uSat,uBone;varying float vT;varying vec3 vB,vBN;float dh,mt;',
  frag:`{vec3 b=pow(abs(normalize(vBN)),vec3(4.));b/=b.x+b.y+b.z;vec3 p=vB*.62;dh=texture2D(tA,p.zy).r*b.x+texture2D(tA,p.xz).r*b.y+texture2D(tA,p.xy).r*b.z;vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=(mx-mn)/(mx+.001);mt=smoothstep(.34,.16,sa)*smoothstep(.03,.12,mx)*(1.-uBone*.75);
  bool skin=c.r>.45&&c.r>c.b*1.35&&c.g>c.b;if(!skin&&uHue!=0.){float cs=cos(uHue),sn=sin(uHue);vec3 k=vec3(.57735);c=max(c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs),0.);}c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,uSat);if(vT>.5&&vT<1.5)c=uTeam*(.18+.55*dot(c,vec3(.33)));c*=mix(1.,smoothstep(.3,.8,dh)*1.2+.3,.3);diffuseColor.rgb=mix(c*.82,c*1.15,mt);}`,
  rough:'roughnessFactor=mix(.82,.34,mt)+(.62-dh)*.5;roughnessFactor=clamp(roughnessFactor,.15,1.);',normal:'{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(dh),hy=dFdy(dh);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);normal=normalize(abs(de)*normal-sign(de)*(hx*r1+hy*r2)*.006);}',
  emis:'if(vT>1.5)totalEmissiveRadiance+=uTeam*5.;{float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=mix(vec3(.6,.5,.42),uTeam,.6)*rim*.5;}'});
 const o=m.onBeforeCompile;m.onBeforeCompile=s=>{o(s);s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mt*.9;').replace('float fw=1.;if(uFowOn>.5)','float fw=1.;if(false)');};return p.mats[team]=m;}
export function makeKay(id,team){const p=P[id],r=SK.clone(p.root),by={};r.traverse(o=>by[o.name]=o);const m=new THREE.SkinnedMesh(p.geo,mat(p,team));m.bind(new THREE.Skeleton(p.names.map(n=>by[n]),p.inv.map(x=>x.clone())),new THREE.Matrix4());m.castShadow=m.receiveShadow=true;const g=new THREE.Group(),tilt=new THREE.Group();tilt.add(r,m);g.add(tilt);g.scale.setScalar(p.S.s);
 return{kay:1,g,tilt,mesh:m,id,S:p.S,D:{h:p.S.h,scale:p.S.s},mix:new THREE.AnimationMixer(r),act:{},cur:null,key:''};}
const play=(M,name,{once,dur,fade=.12,key=name,speed=1}={})=>{if(M.key===key){if(!once&&M.cur)M.cur.timeScale=speed;return;}const c=CL[name]||CL.Idle,a=M.act[name]||=M.mix.clipAction(c);M.key=key;const old=M.cur;a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=true;a.timeScale=dur?c.duration/dur:speed;a.play();if(old&&old!==a){a.crossFadeFrom(old,fade,false);}M.cur=a;};
export function animateKay(M,s,t,dt){const S=M.S;let y=0;
 if(s.dead>=0){play(M,S.bone?'Death_B':'Death_A',{once:1,key:'dead'});y=-Math.max(0,s.dead-1.7)*1.1;}
 else if(s.stun)play(M,'Hit_A',{key:'stun',speed:.6});else if(s.recall)play(M,'Spellcast_Raise',{key:'recall',speed:.5});else if(s.spin>0)play(M,S.spin||S.atk[0],{once:1,dur:.5,key:'spin'});
 else if(s.dash)play(M,'Dodge_Forward',{once:1,dur:.42,key:'dash',fade:.05});
 else if(s.cast>=0&&s.cast<1&&S.cast)play(M,S.cast[s.castI],{once:1,dur:.55,key:'c'+s.castI+(s.n||0),fade:.06});
 else if(s.swing>=0)play(M,S.atk[(s.combo?1:0)%S.atk.length],{once:1,dur:Math.min(1.1,s.swingD*.92),key:'a'+s.combo+s.sn,fade:.07});
 else if(s.moving)play(M,S.run,{speed:(s.speed||7)/(S.bone?5.2:6.4),fade:.15});else play(M,S.idle,{fade:.2});
 M.mix.update(dt);M.tilt.position.y+=(y-M.tilt.position.y)*(1-Math.exp(-14*dt));}
