// Bot-Verhalten. wantsFight() ist die Stellschraube für den Charakter der Bots.
import * as MAP from './map.js';
import {BUILD,ITEMS} from './data.js';
import {dist} from './util.js';

/** Soll der Bot diesen Kampf annehmen? >0 = ja. ctx: {mine, theirs} = wirksame Leben×Schaden-Werte in der Nähe */
export function wantsFight(g,u,t,ctx){
  const hp=u.hp/u.maxHp,advantage=ctx.mine/(ctx.theirs+1)-1;
  const lowTarget=1-t.hp/t.maxHp;
  return advantage*.9+lowTarget*.9+(hp-.55)*.8-(ctx.underTower?1.5-lowTarget*.8:0);
}
const power=(g,u)=>u.hp*(u.ad*u.as+u.ap*.6+40*u.lvl);
const mv=(g,u,x,z)=>g.command(u,{t:'move',x,z});
export function botThink(g,u){
  for(const i of[3,0,2,1])while(g.rankUp(u,i));
  if(g.atShop(u))for(const id of BUILD[u.hero])if(!u.items.some(i=>i.id==id)){if(!g.buy(u,id))break;}
  const home=MAP.SPAWN[u.team],hp=u.hp/u.maxHp,H=g.heroes;
  if(dist(u,home)<11&&(hp<.92||u.mp<u.maxMp*.7)){mv(g,u,home.x,u.z);return;}
  const foes=H.filter(h=>h.team!==u.team&&!h.dead&&!g.has(h,'stealth')&&dist(h,u)<19),pals=H.filter(h=>h.team===u.team&&!h.dead&&dist(h,u)<17);
  const etw=g.units.find(t=>t.type=='tower'&&t.team!==u.team&&!t.dead&&dist(t,u)<t.range+5);
  const cover=t=>g.units.filter(m=>m.type=='minion'&&m.team===u.team&&!m.dead&&dist(m,t)<t.range).length;
  const near=foes.slice().sort((a,b)=>dist(a,u)-dist(b,u))[0],nd=near?dist(near,u):99;
  const next=BUILD[u.hero].map(id=>ITEMS.find(i=>i.id==id)).find(i=>!u.items.includes(i));
  // Rückzug
  if(hp<.27||(u.retreat&&hp<.8)){u.retreat=hp<.85;if(hp<.35&&u.sum[0]<=0&&nd<12)g.summoner(u,0,u);
    if(near&&nd<8){const ab=u.def.ab;ab.forEach((a,i)=>{if((a.ai=='kite'||a.ai=='escape'||a.ai=='gap'||a.ai=='engage'||a.ai=='shield')&&u.cds[i]<=0)g.cast(u,i,{x:u.x+(u.x-near.x),z:u.z+(u.z-near.z)});});if(hp<.14&&u.sum[1]<=0)g.summoner(u,1,{x:u.x+(home.x-u.x)*.2,z:u.z+(home.z-u.z)*.2});}
    if(nd>17&&(u.lastHurt??-9)<g.t-2.5&&dist(u,home)>25){if(!u.recall)g.recall(u);}else mv(g,u,home.x,home.z);return;}
  u.retreat=false;
  if(next&&u.gold>next.c+250&&nd>18&&dist(u,home)>25&&(hp<.6||u.gold>next.c+700)&&!g.boss?.tgt){if(!u.recall)g.recall(u);return;}
  // Heldenkampf
  if(foes.length){let best=null,bs=-9;for(const t of foes){const under=g.units.find(q=>q.type=='tower'&&q.team===t.team&&!q.dead&&dist(q,t)<q.range+1);
      const s=wantsFight(g,u,t,{mine:pals.reduce((a,p)=>a+power(g,p),0),theirs:foes.reduce((a,p)=>a+power(g,p),0),underTower:!!under&&cover(under)<3})-dist(u,t)*.03;if(s>bs){bs=s;best=t;}}
    const d=dist(u,best);
    if(bs>-.25||d<6)castAt(g,u,best,d,bs);
    if(bs>0&&d<u.range+9){g.command(u,{t:'attack',id:best.id});if(!u.def.melee&&d<u.range*.55&&u.atkCd>.25){const k=4/d;mv(g,u,u.x+(u.x-best.x)*k,u.z+(u.z-best.z)*k);}return;}
    if(bs<-.35&&d<best.range+4){mv(g,u,u.x+(home.x-u.x)*.12,u.z+(home.z-u.z)*.12);return;}}
  // Turmgefahr
  if(etw&&g.canHit(etw)&&cover(etw)<2&&dist(etw,u)<etw.range+2){const l=MAP.LANES[etw.lane],k=u.team?1:-1;const i=nearestWp(l,u);const p=l[Math.max(0,Math.min(40,i+k*4))];mv(g,u,p.x,p.z);return;}
  // Boss gemeinsam
  if(g.boss&&g.t>240&&u.lvl>=6&&hp>.6){const team=H.filter(h=>h.team===u.team&&!h.dead&&h.hp>h.maxHp*.5);if(team.length==3&&H.filter(h=>h.team!==u.team&&!h.dead).length<=(g.boss.tgt?3:2)){attack(g,u,g.boss);return;}}
  // Minions / Struktur
  let t=null,m=1e9;for(const q of g.units){if(q.team===u.team||q.team==2||q.dead||q.type=='hero'||!g.canHit(q))continue;const d=dist(u,q);if(d>14)continue;let s;
    if(q.type=='minion')s=(q.hp<u.ad*1.15?0:q.hp<u.ad*2.4?14:10)+d*.6;else{if(q.type=='tower'&&cover(q)<2)continue;s=5+d*.3;}if(s<m){m=s;t=q;}}
  if(t){if(t.type=='minion'&&u.mp>u.maxMp*.55&&u.lvl>2){const a=u.def.ab[0];if(u.cds[0]<=0&&dist(u,t)<Math.max(a.range,a.rad||0)-1&&g.near(t,4,u.team).length>=3)g.cast(u,0,t);}attack(g,u,t);return;}
  // Dschungel für den Freigänger
  if(u.slot==2&&u.lvl>=3&&u.lvl<10){const c=g.camps.filter(c=>c.mob&&(u.team?c.x>0:c.x<0)).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(c&&dist(c,u)<45&&hp>.6){if(dist(c.mob,u)<8)for(let i=0;i<3;i++)if(['hit','melee'].includes(u.def.ab[i].ai))if(c.mob)g.cast(u,i,c.mob);if(c.mob)attack(g,u,c.mob);return;}}
  // Laufen: zur vordersten eigenen Welle, spät gemeinsam
  let lane=u.lane;if(g.t>420)lane=(Math.floor(g.t/90)+u.team)%2;const L=MAP.LANES[lane];let f=u.team?33:7;
  for(const q of g.units)if(q.type=='minion'&&q.team===u.team&&q.lane===lane&&!q.dead){const w=nearestWp(L,q);f=u.team?Math.min(f,w):Math.max(f,w);}
  f=Math.max(0,Math.min(40,f+(u.team?1:-1)));
  if(!g.units.some(q=>q.type=='tower'&&q.team!==u.team&&q.lane===lane&&!q.dead)&&(u.team?f<5:f>35)&&g.canHit(g.core[1-u.team])){attack(g,u,g.core[1-u.team]);return;}
  mv(g,u,L[f].x,L[f].z+Math.sin(g.t*.7+u.id)*1.5);
}
const attack=(g,u,t)=>{if(!t||t.dead)return;if(u.order?.t=='attack'&&u.order.id===t.id)return;g.command(u,{t:'attack',id:t.id});};
const nearestWp=(L,p)=>{let b=0,m=1e9;L.forEach((q,i)=>{const d=dist(q,p);if(d<m){m=d;b=i;}});return b;};
function castAt(g,u,t,d,score){const lead=v=>{const k=Math.min(.6,d/v)*(t.moving>0?t.ms:0);return{x:t.x+Math.sin(t.face)*k,z:t.z+Math.cos(t.face)*k};};
  const low=t.hp<t.maxHp*.55,crowd=g.near(t,6,u.team,true).length;
  u.def.ab.forEach((a,i)=>{if(u.cds[i]>0||!u.rank[i]||u.mp<a.mp)return;const R=a.range;
    if(a.ai=='hit'&&d<R-.5)g.cast(u,i,lead(a.shape=='circle'?16:28));
    else if(a.ai=='melee'&&d<a.rad)g.cast(u,i,t);
    else if(a.ai=='shield'&&d<8)g.cast(u,i,u);
    else if(a.ai=='gap'&&d<R&&score>0)g.cast(u,i,lead(24));
    else if(a.ai=='engage'&&d<11&&score>.1)g.cast(u,i,u);
    else if(a.ai=='kite'&&d<5)g.cast(u,i,{x:u.x+(u.x-t.x),z:u.z+(u.z-t.z)});
    else if(a.ai=='ult'&&d<R&&(low||crowd>1)&&score>-.1)g.cast(u,i,lead(16));
    else if(a.ai=='ultself'&&d<a.rad-1&&(low||crowd>1))g.cast(u,i,u);});
}
