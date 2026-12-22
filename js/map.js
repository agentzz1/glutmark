// Die Karte als Distanzfeld: Terrain, Navigation, Sicht und Minimap lesen alle dieselbe Funktion.
import {clamp,smooth,fbm,noise} from './util.js';
export const HX=100,HZ=65,WATER=-.22;
export const lanePoint=(l,t)=>({x:-78+156*t,z:(l?1:-1)*37*Math.pow(Math.sin(Math.PI*clamp(t,0,1)),.55)});
export const LANES=[0,1].map(l=>Array.from({length:41},(_,i)=>lanePoint(l,i/40)));
export const CAMPS=[[-31,-14],[-31,14],[31,-14],[31,14]].map(([x,z])=>({x,z}));
export const BASE=[{x:-78,z:0},{x:78,z:0}],SPAWN=[{x:-90,z:0},{x:90,z:0}],CORE=[{x:-75,z:0},{x:75,z:0}];
const river=Array.from({length:13},(_,i)=>{const z=-37+i*74/12;return{x:Math.sin(z*.13)*3.2,z};});
const paths=[...LANES.map(p=>({p,r:6.6,k:'lane'})),{p:river,r:4.6,k:'river'}];
for(const c of CAMPS){const sx=Math.sign(c.x),sz=Math.sign(c.z);
  paths.push({p:[{x:sx*41,z:sz*33},{x:sx*36,z:sz*24},c],r:3.1,k:'j'},{p:[c,{x:sx*20,z:sz*9},{x:sx*9,z:sz*5}],r:3.2,k:'j'},
   {p:[c,{x:sx*34,z:0}],r:3.1,k:'j'},{p:[{x:sx*34,z:0},{x:sx*48,z:sz*4},{x:sx*64,z:0}],r:3.1,k:'j'});}
const discs=[{...BASE[0],r:18,k:'base'},{...BASE[1],r:18,k:'base'},{x:0,z:0,r:13.5,k:'lake'},...CAMPS.map(c=>({...c,r:6.6,k:'camp'}))];
function segD(x,z,p){let m=1e9;for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)),q=(x-a.x-dx*t)**2+(z-a.z-dz*t)**2;if(q<m)m=q;}return Math.sqrt(m);}
/** d<0 begehbar, d>0 Wand; lane/base/water sind Abstände für die Bodentexturen */
export function field(x,z){let d=1e9,lane=1e9,water=1e9,jung=1e9;
  for(const p of paths){const q=segD(x,z,p.p);d=Math.min(d,q-p.r);if(p.k=='lane')lane=Math.min(lane,q);else if(p.k=='river')water=Math.min(water,q-3.4);else jung=Math.min(jung,q);}
  for(const c of discs){const q=Math.hypot(x-c.x,z-c.z);d=Math.min(d,q-c.r);if(c.k=='lake')water=Math.min(water,q-11.5);}
  d+=(fbm(x*.16+40,z*.16+7,3)-.5)*3.2;
  const base=Math.min(Math.hypot(x+78,z),Math.hypot(x-78,z));
  return{d,lane,water,jung,base};}
export function heightFrom(f,x,z){let h=(fbm(x*.09,z*.09,3)-.5)*.35*smooth(14,20,f.base);
  h-=smooth(1.6,-2.2,f.water)*.95*smooth(2,-1,f.d);
  const n=fbm(x*.11+9,z*.11+3,4),n2=noise(x*.55,z*.55);
  h+=smooth(-.15,2.1,f.d)*(2.1+n*2.3+n2*.7);
  const edge=smooth(5,34,f.d);h+=edge*(z>0?7:17)*(.45+n*1.1)+edge*n2*1.5;
  return h;}
const S=2,GW=HX*2*S+1,GH=HZ*2*S+1;
export const grid={w:GW,h:GH,H:new Float32Array(GW*GH),D:new Float32Array(GW*GH)};
export const NW=HX*2,NH=HZ*2;export const wall=new Uint8Array(NW*NH);export const block=new Uint8Array(NW*NH);
let ready=false;
export function buildMap(){if(ready){block.set(wall);return;}ready=true;
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const x=i/S-HX,z=j/S-HZ,f=field(x,z);grid.D[j*GW+i]=f.d;grid.H[j*GW+i]=heightFrom(f,x,z);}
  for(let j=0;j<NH;j++)for(let i=0;i<NW;i++)wall[j*NW+i]=grid.D[(j*S+1)*GW+i*S+1]>-.55?1:0;
  block.set(wall);}
export function height(x,z){const u=clamp((x+HX)*S,0,GW-1.001),v=clamp((z+HZ)*S,0,GH-1.001),i=u|0,j=v|0,f=u-i,g=v-j,H=grid.H,k=j*GW+i;
  return(H[k]*(1-f)+H[k+1]*f)*(1-g)+(H[k+GW]*(1-f)+H[k+GW+1]*f)*g;}
export const cell=(x,z)=>{const i=Math.floor(x+HX),j=Math.floor(z+HZ);return i<0||j<0||i>=NW||j>=NH?-1:j*NW+i;};
export const blocked=(x,z,g=block)=>{const c=cell(x,z);return c<0||g[c]===1;};
export function stamp(x,z,r,on){for(let j=Math.floor(z-r);j<=z+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++)
  if(Math.hypot(i+.5-x,j+.5-z)<r){const c=cell(i+.5,j+.5);if(c>=0)block[c]=on?1:wall[c];}}
export function los(ax,az,bx,bz,g=block){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/.4);for(let i=1;i<=n;i++){const t=i/n;if(blocked(ax+(bx-ax)*t,az+(bz-az)*t,g))return false;}return true;}
export function nearestFree(x,z){if(!blocked(x,z))return{x,z};for(let r=1;r<45;r++)for(let k=0;k<r*8;k++){const a=k/(r*8)*6.2832,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;if(!blocked(X,Z))return{x:X,z:Z};}return{x,z};}
const G=new Float32Array(NW*NH),from=new Int32Array(NW*NH),mark=new Int32Array(NW*NH);let run=0;
export function findPath(ax,az,bx,bz){
  const e=nearestFree(bx,bz);if(los(ax,az,e.x,e.z))return[e];const s0=nearestFree(ax,az),s=cell(s0.x,s0.z),t=cell(e.x,e.z);run+=2;
  const ti=t%NW,tj=(t/NW)|0,hp=[],hf=[];
  const push=(c,f)=>{let i=hp.length;hp.push(c);hf.push(f);while(i>0){const p=(i-1)>>1;if(hf[p]<=f)break;hp[i]=hp[p];hf[i]=hf[p];i=p;}hp[i]=c;hf[i]=f;};
  const pop=()=>{const r=hp[0],c=hp.pop(),f=hf.pop(),n=hp.length;if(n){let i=0;for(;;){let k=2*i+1;if(k>=n)break;if(k+1<n&&hf[k+1]<hf[k])k++;if(hf[k]>=f)break;hp[i]=hp[k];hf[i]=hf[k];i=k;}hp[i]=c;hf[i]=f;}return r;};
  const H=c=>{const dx=Math.abs(c%NW-ti),dz=Math.abs(((c/NW)|0)-tj);return Math.max(dx,dz)+.414*Math.min(dx,dz);};
  G[s]=0;mark[s]=run;from[s]=-1;push(s,H(s));let ok=false;
  while(hp.length){const c=pop();if(c===t){ok=true;break;}if(mark[c]===run+1)continue;mark[c]=run+1;const ci=c%NW;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ni=ci+di,n=c+di+dj*NW;if(ni<0||ni>=NW||n<0||n>=block.length||block[n]||mark[n]===run+1)continue;
      if(di&&dj&&(block[c+di]||block[c+dj*NW]))continue;const g=G[c]+(di&&dj?1.414:1);if(mark[n]!==run||g<G[n]){G[n]=g;mark[n]=run;from[n]=c;push(n,g+H(n));}}}
  if(!ok)return[e];
  const pts=[];for(let c=t;c!==-1;c=from[c])pts.push({x:c%NW+.5-HX,z:((c/NW)|0)+.5-HZ});pts.reverse();pts[pts.length-1]=e;
  const out=[];let a={x:ax,z:az},i=0;while(i<pts.length){let k=i;while(k+1<pts.length&&k-i<40&&los(a.x,a.z,pts[k+1].x,pts[k+1].z))k++;out.push(pts[k]);a=pts[k];i=k+1;}
  return out;}
// Sichtfeld: 2er-Raster, Strahlen von jeder verbündeten Einheit
export const VW=HX,VH=HZ;
export function castVision(vis,x,z,r){for(let k=0;k<72;k++){const a=k/72*6.28319,dx=Math.cos(a),dz=Math.sin(a);let w=0;
  for(let d=0;d<=r;d+=1.2){const X=x+dx*d,Z=z+dz*d,i=(X+HX)>>1,j=(Z+HZ)>>1;if(i<0||j<0||i>=VW||j>=VH)break;vis[j*VW+i]=255;if(blocked(X,Z,wall)&&++w>2)break;}}}
