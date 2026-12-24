// Reine Simulation – kein Rendering, läuft auch in Node (siehe test/sim.mjs).
import * as MAP from './map.js';
import {HEROES,HERO_IDS,ITEMS,MINION,xpNeed,MAXLVL,BUILD} from './data.js';
import {clamp,dist,rng,angDiff} from './util.js';
import {botThink} from './ai.js';
export class Game{
 constructor({hero='veyla',fx=()=>{},seed=1,difficulty=1,autoplay=false}={}){
  MAP.buildMap();this.fx=fx;this.R=rng(seed);this.t=0;this.id=1;this.units=[];this.byId=new Map();this.projs=[];this.zones=[];this.difficulty=difficulty;
  this.score=[0,0];this.over=null;this.waveT=6;this.wave=0;this.camps=[];this.bossT=100;this.vis=new Uint8Array(MAP.VW*MAP.VH);this.visT=0;this.seen=new Set();
  for(const team of[0,1]){const m=t=>team?1-t:t;
   this.core=this.core||[];this.core[team]=this.add({type:'core',team,...MAP.CORE[team],hp:3200,armor:40,mr:40,r:3.4,ad:0,range:0});
   for(const lane of[0,1])for(const[i,t]of[[0,.35],[1,.17]]){const a=MAP.lanePoint(lane,m(t)),b=MAP.lanePoint(lane,m(t)+.01),l=Math.hypot(b.x-a.x,b.z-a.z),s=lane?1:-1;
    const nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l;this.add({type:'tower',team,lane,tier:i,x:a.x+nx*s*3.4,z:a.z+nz*s*3.4,hp:i?2500:2100,armor:45,mr:45,ad:i?165:140,as:.8,range:13,r:1.6});}}
  for(const s of this.units)MAP.stamp(s.x,s.z,s.r+.3,true);
  const rest=HERO_IDS.filter(h=>h!==hero);const pick=()=>rest.splice(this.R()*rest.length|0,1)[0];
  const mine=[hero,pick(),pick()];const pool=[...HERO_IDS];const foe=[0,1,2].map(()=>pool.splice(this.R()*pool.length|0,1)[0]);
  this.heroes=[];[mine,foe].forEach((l,team)=>l.forEach((h,i)=>this.heroes.push(this.addHero(h,team,i,!(team===0&&i===0)||autoplay))));
  this.player=this.heroes[0];
  MAP.CAMPS.forEach((c,i)=>this.camps.push({...c,i,t:25,mob:null}));this.boss=null;}
 add(u){Object.assign(u,{id:this.id++,maxHp:u.hp,buffs:[],atkCd:0,wind:0,face:u.team?-Math.PI/2:Math.PI/2,vx:0,vz:0,born:this.t,as:u.as||1,ms:u.ms||0,ls:0,ap:u.ap||0,swing:9,castA:9});this.units.push(u);this.byId.set(u.id,u);return u;}
 addHero(h,team,i,bot){const d=HEROES[h],s=MAP.SPAWN[team];
  const u=this.add({type:'hero',hero:h,def:d,team,x:s.x,z:s.z+(i-1)*3,hp:d.hp,r:d.r,range:d.range,bot,slot:i,lane:i==0?1:i==1?0:1,lvl:1,xp:0,gold:500,items:[],rank:[0,0,0,0],pts:1,cds:[0,0,0,0],sum:[0,0],k:0,d:0,a:0,cs:0,dmgBy:{},order:null,path:null,mp:d.mp,think:this.R()*.3});
  this.stats(u);u.hp=u.maxHp;u.mp=u.maxMp;return u;}
 stats(u){const d=u.def,L=u.lvl-1,b={hp:0,mp:0,ad:0,ap:0,armor:0,mr:0,as:0,ms:0,ls:0,cdr:0,hpr:0};for(const it of u.items)for(const k in it.s)b[k]+=it.s[k];
  let as=0,haste=0;for(const f of u.buffs){if(f.k=='as')as+=f.v;if(f.k=='haste')haste+=f.v;}
  const bl=u.bless>this.t?1.15:1,o=u.maxHp;u.maxHp=d.hp+d.hpL*L+b.hp;if(o&&u.maxHp>o&&!u.dead)u.hp+=u.maxHp-o;u.maxMp=d.mp+d.mpL*L+b.mp;
  u.ad=(d.ad+d.adL*L+b.ad)*bl;u.ap=(b.ap+(d.mage?L*5:0))*bl;u.armor=d.armor+d.arL*L+b.armor;u.mr=d.mr+d.mrL*L+b.mr;u.as=Math.min(2.4,d.as*(1+d.asL*L+b.as+as));u.ms=(d.ms+b.ms)*(1+haste);u.ls=b.ls;u.cdr=b.cdr;
  u.hpr=(1.6+L*.22+b.hpr);u.mpr=(d.mage?3.2:2.2)+L*.25+(b.mp?1.5:0);}
 has(u,k){for(const b of u.buffs)if(b.k===k)return b;return null;}
 buff(u,b){if(u.dead||u.type=='tower'||u.type=='core')return;if(u.type=='boss'&&b.k!='slow')return;if(['stun','root','air'].includes(b.k)){if(u.dashing&&!u.dashing.own)u.dashing=null;u.wind=0;u.recall=0;}
  const o=u.buffs.find(x=>x.k===b.k);b.t=b.dur;if(o&&b.k!='shield'){o.t=Math.max(o.t,b.t);o.v=Math.max(o.v,b.v);}else u.buffs.push(b);this.fx('buff',{u,k:b.k,dur:b.dur});}
 heal(u,v){const o=u.hp;u.hp=Math.min(u.maxHp,u.hp+v);if(u.hp-o>4)this.fx('heal',{u,v:u.hp-o});}
 foe(a,b){return a.team!==b.team;}
 canHit(t){if(!t||t.dead||t.gone||t.dance||t.inv)return false;
  if(t.type=='tower')return t.tier==0||!this.units.some(o=>o.type=='tower'&&o.team==t.team&&o.lane==t.lane&&o.tier==0&&!o.dead);
  if(t.type=='core')return[0,1].some(l=>!this.units.some(o=>o.type=='tower'&&o.team==t.team&&o.lane==l&&!o.dead));return true;}
 near(p,r,notTeam,heroes){const o=[];for(const t of this.units)if(t.team!==notTeam&&!t.dead&&t.type!='tower'&&t.type!='core'&&(!heroes||t.type=='hero')&&this.canHit(t)&&dist(p,t)<r+t.r)o.push(t);return o;}
 damage(s,t,v,type,basic){if(!this.canHit(t)||this.over)return;const res=type=='phys'?t.armor:type=='mag'?t.mr:0;v*=100/(100+res);
  if(s.type=='hero'&&s.bot&&s.team==1&&t.type=='hero')v*=[.72,.92,1.1][this.difficulty];
  for(const b of t.buffs)if(b.k=='shield'&&b.v>0){const q=Math.min(b.v,v);b.v-=q;v-=q;if(b.v<=0)b.t=0;}
  t.hp-=v;t.lastHurt=this.t;t.recall=0;if(s.type=='hero'){s.lastFight=this.t;if(t.type=='hero')t.dmgBy[s.id]=this.t;if(basic&&s.ls)this.heal(s,v*s.ls);}
  if(s.type=='hero'&&t.type=='hero')s.aggro=this.t;if(t.type=='monster'||t.type=='boss')t.tgt=t.tgt||s.id;
  this.fx('dmg',{s,t,v,type,basic});if(t.hp<=0)this.kill(s,t);}
 give(u,g,x){if(g){u.gold+=g;}if(x&&u.lvl<MAXLVL){u.xp+=x;while(u.lvl<MAXLVL&&u.xp>=xpNeed(u.lvl)){u.xp-=xpNeed(u.lvl);u.lvl++;u.pts++;this.stats(u);this.fx('level',{u});}}}
 kill(s,t){t.dead=true;t.hp=0;t.deadT=0;t.buffs=[];t.wind=0;t.dashing=null;t.recall=0;const foes=this.heroes.filter(h=>h.team!==t.team&&!h.dead);
  if(t.type=='minion'){const d=MINION[t.sub];if(s.type=='hero'){this.give(s,d.gold);s.cs++;this.fx('gold',{u:s,t,v:d.gold});}const n=foes.filter(h=>dist(h,t)<19);for(const h of n)this.give(h,0,d.xp/Math.pow(n.length,.7));}
  else if(t.type=='monster'){if(s.type=='hero'){this.give(s,85,95);s.cs+=4;this.heal(s,45);this.fx('gold',{u:s,t,v:85});}const c=this.camps[t.camp];c.mob=null;c.t=60;}
  else if(t.type=='boss'){this.boss=null;this.bossT=170;for(const h of this.heroes)if(h.team==s.team){this.give(h,250,200);h.bless=this.t+100;}this.fx('boss',{team:s.team});}
  else if(t.type=='hero'){t.d++;t.respawn=5+t.lvl*2.1;t.order=null;t.path=null;let k=s.type=='hero'?s:null;if(!k){let b=-1;for(const h of foes)if((t.dmgBy[h.id]??-99)>this.t-10&&t.dmgBy[h.id]>b){b=t.dmgBy[h.id];k=h;}}
   this.score[1-t.team]++;const as=foes.filter(h=>h!==k&&((t.dmgBy[h.id]??-99)>this.t-10));if(k){k.k++;k.streak=(k.streak||0)+1;this.give(k,280+Math.min(300,(t.streak||0)*60),90+t.lvl*30);this.fx('gold',{u:k,t,v:280});}for(const h of as){h.a++;this.give(h,130,50+t.lvl*18);}t.streak=0;t.dmgBy={};this.fx('kill',{k,t,as,s});}
  else if(t.type=='tower'){MAP.stamp(t.x,t.z,t.r+.3,false);for(const h of this.heroes)if(h.team!==t.team)this.give(h,160,60);this.fx('tower',{t});}
  else if(t.type=='core'){this.over={win:1-t.team,t:this.t};this.fx('over',this.over);}
  this.fx('death',{t,s});}
 // ---- Fähigkeiten-Bausteine
 zone(z){z.t=0;z.next=z.delay;z.team=z.src.team;z.id=this.id++;this.zones.push(z);this.fx('zone',z);return z;}
 shoot(p){p.x=p.src.x+p.dx*.8;p.z=p.src.z+p.dz*.8;p.team=p.src.team;p.trav=0;p.seen=new Set();p.id=this.id++;this.projs.push(p);this.fx('proj',p);return p;}
 dash(u,d,len,speed,o={}){u.dashing={dx:d.x,dz:d.z,left:len,speed,seen:new Set(),own:1,...o};u.face=Math.atan2(d.x,d.z);u.wind=0;this.fx('dash',{u,kind:o.kind});}
 blink(u,a,max){const l=dist(u,a),k=Math.min(1,max/(l||1)),p=MAP.nearestFree(u.x+(a.x-u.x)*k,u.z+(a.z-u.z)*k);this.fx('blink',{x:u.x,z:u.z,u});u.x=p.x;u.z=p.z;u.path=null;u.wind=0;this.fx('blink',{x:u.x,z:u.z,u});}
 disabled(u){return u.dead||u.dashing||u.dance||this.has(u,'stun')||this.has(u,'air');}
 cast(u,i,a){const ab=u.def.ab[i],r=u.rank[i];if(!r||u.cds[i]>0||u.mp<ab.mp||this.disabled(u)||this.over)return false;if(i==2&&ab.shape=='line'&&this.has(u,'root'))return false;
  a={x:a.x,z:a.z};const l=dist(u,a);if(ab.shape=='circle'&&l>ab.range){a.x=u.x+(a.x-u.x)*ab.range/l;a.z=u.z+(a.z-u.z)*ab.range/l;}
  if(l>.2&&ab.shape!='self')u.face=Math.atan2(a.x-u.x,a.z-u.z);if(ab.cast(this,u,a,r)===false)return false;
  u.mp-=ab.mp;u.cds[i]=ab.cd[r-1]*(1-(u.cdr||0));u.castA=0;u.castI=i;u.lock=.22;u.recall=0;u.wind=0;if(i!=1||u.hero!='rhaska')u.buffs=u.buffs.filter(b=>b.k!='stealth');this.fx('cast',{u,i,a});return true;}
 summoner(u,i,a){if(u.sum[i]>0||u.dead||this.over||this.has(u,'stun')||this.has(u,'air'))return false;if(i==0){this.heal(u,90+u.lvl*22);this.buff(u,{k:'haste',v:.25,dur:1.5});u.sum[0]=100;this.fx('healbig',{u});}else{this.blink(u,a,8);u.sum[1]=140;}return true;}
 rankUp(u,i){const m=i==3?(u.lvl>=11?3:u.lvl>=8?2:u.lvl>=5?1:0):Math.min(3,Math.ceil(u.lvl/2));if(u.pts<1||u.rank[i]>=m)return false;u.rank[i]++;u.pts--;return true;}
 canRank(u,i){const m=i==3?(u.lvl>=11?3:u.lvl>=8?2:u.lvl>=5?1:0):Math.min(3,Math.ceil(u.lvl/2));return u.pts>0&&u.rank[i]<m;}
 atShop(u){return u.dead||dist(u,MAP.SPAWN[u.team])<13;}
 buy(u,id){const it=ITEMS.find(x=>x.id==id);if(!it||u.gold<it.c||u.items.length>=6||!this.atShop(u))return false;if(id=='stiefel'&&u.items.includes(it))return false;u.gold-=it.c;u.items.push(it);this.stats(u);this.fx('buy',{u});return true;}
 sell(u,i){const it=u.items[i];if(!it||!this.atShop(u))return false;u.items.splice(i,1);u.gold+=Math.round(it.c*.7);this.stats(u);return true;}
 command(u,o){if(u.dead)return;u.order=o;u.path=null;u.repath=0;u.recall=0;if(o.t!='attack'||o.id!==u.windT)u.wind=0;}
 recall(u){if(u.dead||this.disabled(u))return;u.order=null;u.path=null;u.recall=.001;u.wind=0;this.fx('recall',{u});}
 // ---- Bewegung
 step(u,x,z,dt){const dx=x-u.x,dz=z-u.z,l=Math.hypot(dx,dz);if(l<.05)return true;const sl=this.has(u,'slow'),sp=u.ms*(sl?1-sl.v:1),s=Math.min(l,sp*dt),nx=u.x+dx/l*s,nz=u.z+dz/l*s;
  u.want=Math.atan2(dx,dz);const free=blockedNow=>!MAP.blocked(nx,nz)||blockedNow;const b=MAP.blocked(u.x,u.z);
  if(free(b)){u.x=nx;u.z=nz;}else if(!MAP.blocked(nx,u.z))u.x=nx;else if(!MAP.blocked(u.x,nz))u.z=nz;else{u.repath=0;return false;}
  u.moving=.12;return l-s<.08;}
 follow(u,x,z,dt){u.repath=(u.repath||0)-dt;if(!u.path||(u.repath<=0&&u.goal&&Math.hypot(u.goal.x-x,u.goal.z-z)>.7)){u.path=MAP.findPath(u.x,u.z,x,z);u.goal={x,z};u.repath=.3;}
  const p=u.path[0];if(!p)return true;if(this.step(u,p.x,p.z,dt)){u.path.shift();if(!u.path.length){u.path=null;return true;}}return false;}
 engage(u,t,dt){const d=dist(u,t)-t.r-u.r*.4;if(d>u.range){if(!this.has(u,'root')){if(u.type=='hero'||u.type=='monster')this.follow(u,t.x,t.z,dt);else this.step(u,t.x,t.z,dt);}return;}
  u.path=null;u.want=Math.atan2(t.x-u.x,t.z-u.z);if(u.atkCd<=0){const p=1/u.as;u.atkCd=p;u.wind=p*.28;u.windT=t.id;u.swing=0;u.swingD=p;u.combo=!u.combo;this.fx('swing',{u,t});}}
 fire(u){const t=this.byId.get(u.windT);if(!this.canHit(t))return;const e=this.has(u,'empower');let v=u.ad*(u.type=='tower'?1+(u.heat||0)*.25:1);if(u.type=='minion'){if(t.type=='tower'||t.type=='core')v*=.8;else if(t.type=='hero')v*=.75;}if(e){v+=e.v;e.t=0;}
  if(u.def?.mage)v+=u.ap*.25;const type=u.def?.mage?'mag':'phys';if(u.type=='tower')u.heat=t.type=='hero'?Math.min(5,(u.heat||0)+1):0;u.buffs=u.buffs.filter(b=>b.k!='stealth');
  if(u.range>4){const p={kind:'basic',src:u,homing:t.id,x:u.x,z:u.z,dx:0,dz:0,speed:u.type=='tower'?20:26,r:.4,range:99,hit:q=>this.damage(u,q,v,type,true)};this.shoot(p);}else{this.damage(u,t,v,type,true);this.fx('melee',{u,t});}}
 // ---- Hauptschritt
 update(dt){if(this.over){for(const u of this.units)u.moving=0;return;}this.t+=dt;
  this.waveT-=dt;if(this.waveT<=0){this.waveT=25;this.wave++;this.spawn=[];const list=['melee','melee','melee','caster','caster'];if(this.wave%3==0)list.push('siege');list.forEach((s,i)=>this.spawn.push({s,t:i*.65}));}
  if(this.spawn)for(const q of this.spawn)if(!q.done&&(q.t-=dt)<=0){q.done=1;for(const team of[0,1])for(const lane of[0,1]){const m=MINION[q.s],k=1+this.t/60*.055,c=MAP.CORE[team];
    this.add({type:'minion',sub:q.s,team,lane,x:c.x+(team?-5:5),z:c.z+(lane?2:-2),...m,hp:m.hp*k,ad:m.ad*k,wp:team?39:1,scan:this.R()*.4});}}
  for(const c of this.camps)if(!c.mob&&(c.t-=dt)<=0){const k=1+this.t/60*.07;c.mob=this.add({type:'monster',team:2,camp:c.i,x:c.x,z:c.z,hp:640*k,ad:26*k,armor:10,mr:10,as:.65,ms:6,range:2.6,r:1.3});}
  if(!this.boss&&(this.bossT-=dt)<=0){const k=1+this.t/60*.09;this.boss=this.add({type:'boss',team:2,x:0,z:0,hp:3400*k,ad:95*k,armor:35,mr:35,as:.5,ms:0,range:10,r:2.6});this.fx('bossSpawn',{});}
  for(const u of this.units)this.unit(u,dt);this.separate();this.projectiles(dt);this.zoneTick(dt);
  for(let i=this.units.length-1;i>=0;i--){const u=this.units[i];if(u.dead&&u.type!='hero'&&(u.deadT+=dt)>(u.type=='tower'||u.type=='core'?1e9:2.6)){u.gone=true;this.byId.delete(u.id);this.units.splice(i,1);}}
  if((this.visT-=dt)<=0){this.visT=.15;this.vision();}}
 unit(u,dt){if(u.dead){if(u.type=='hero'&&(u.respawn-=dt)<=0){const s=MAP.SPAWN[u.team];Object.assign(u,{dead:false,x:s.x,z:s.z+(u.slot-1)*3,order:null,path:null});this.stats(u);u.hp=u.maxHp;u.mp=u.maxMp;this.fx('spawn',{u});}else return;}
  u.moving=Math.max(0,(u.moving||0)-dt);u.atkCd-=dt;u.swing+=dt;u.castA+=dt;u.spin=Math.max(0,(u.spin||0)-dt);
  for(const b of u.buffs)b.t-=dt;if(u.buffs.some(b=>b.t<=0))u.buffs=u.buffs.filter(b=>b.t>0);
  if(u.type=='hero'){this.stats(u);for(let i=0;i<4;i++)u.cds[i]=Math.max(0,u.cds[i]-dt);u.sum[0]-=dt;u.sum[1]-=dt;u.gold+=2.1*dt;const s=MAP.SPAWN[u.team],home=dist(u,s)<11;
   u.hp=Math.min(u.maxHp,u.hp+(u.hpr+(home?u.maxHp*.14:0))*dt);u.mp=Math.min(u.maxMp,u.mp+(u.mpr+(home?u.maxMp*.16:0))*dt);
   const f=MAP.SPAWN[1-u.team];if(dist(u,f)<8)this.damage(this.core[1-u.team],u,600*dt,'true');if(u.dead)return;
   if(u.dance){const D=u.dance;if((D.t-=dt)<=0){const l=this.near(D.c,8,u.team);l.sort((a,b)=>(b.type=='hero')-(a.type=='hero')||a.hp-b.hp);if(D.n--<=0||!l.length){u.dance=null;const p=MAP.nearestFree(u.x,u.z);u.x=p.x;u.z=p.z;}else{const h=l.filter(q=>q.type=='hero'),t=(h.length?h:l)[D.n%(h.length||l.length)],a=D.n*2.4;this.fx('dance',{x0:u.x,z0:u.z,x:t.x,z:t.z});u.x=t.x+Math.sin(a)*1.6;u.z=t.z+Math.cos(a)*1.6;u.face=u.want=Math.atan2(t.x-u.x,t.z-u.z);u.swing=0;u.swingD=.4;this.damage(u,t,D.dmg,'phys');D.c={x:t.x,z:t.z};D.t=.24;}}return;}}
  const D=u.dashing;if(D){const s=Math.min(D.left,D.speed*dt),nx=u.x+D.dx*s,nz=u.z+D.dz*s;if(MAP.blocked(nx,nz)&&!MAP.blocked(u.x,u.z))D.left=0;else{u.x=nx;u.z=nz;D.left-=s;}u.path=null;
   if(D.hit)for(const t of this.near(u,D.hitR,u.team))if(!D.seen.has(t.id)){D.seen.add(t.id);if(D.hit(t))D.left=0;}if(D.left<=0)u.dashing=null;return;}
  if(this.has(u,'stun')||this.has(u,'air'))return;
  if(u.want!=null)u.face+=angDiff(u.face,u.want)*(1-Math.exp(-16*dt));
  if(u.lock>0){u.lock-=dt;return;}
  if(u.wind>0){u.wind-=dt;const t=this.byId.get(u.windT);if(t)u.want=Math.atan2(t.x-u.x,t.z-u.z);if(u.wind<=0)this.fire(u);return;}
  if(u.recall){u.recall+=dt;if(u.recall>6){const s=MAP.SPAWN[u.team];u.x=s.x;u.z=s.z;u.recall=0;this.fx('spawn',{u});}if(!u.bot||u.recall)return;}
  if(u.type=='hero'){if(u.bot){if((u.think-=dt)<=0){u.think=[.42,.24,.13][u.team?this.difficulty:1]+this.R()*.1;botThink(this,u);}}this.heroOrder(u,dt);}
  else if(u.type=='minion')this.minion(u,dt);else if(u.type=='tower')this.tower(u,dt);else if(u.type=='monster'||u.type=='boss')this.monster(u,dt);}
 heroOrder(u,dt){const o=u.order;if(!o){if(!u.bot&&!u.recall&&u.moving<=0){const t=this.closest(u,u.range+1,q=>q.type!='monster'&&q.type!='boss');if(t&&u.lastHurt>this.t-3)this.engage(u,t,dt);}return;}const root=this.has(u,'root');
  // Laufstick: Richtung statt Ziel, an Hindernissen wird seitlich vorbeigeglitten
  if(o.t=='dir'){if(!root)for(const a of[0,.6,-.6,1.15,-1.15]){const c=Math.cos(a),s=Math.sin(a),x=o.x*c-o.z*s,z=o.x*s+o.z*c;if(MAP.blocked(u.x+x*.45,u.z+z*.45)&&a!=-1.15)continue;this.step(u,u.x+x*3,u.z+z*3,dt);break;}}
  else if(o.t=='move'){if(!root&&this.follow(u,o.x,o.z,dt))u.order=null;}
  else if(o.t=='attack'){const t=this.byId.get(o.id);if(!this.canHit(t)||this.has(t,'stealth')){u.order=null;return;}this.engage(u,t,dt);}
  else if(o.t=='amove'){const t=this.closest(u,Math.max(u.range+1.5,8),q=>q.type!='monster'&&q.type!='boss');if(t)this.engage(u,t,dt);else if(!root&&this.follow(u,o.x,o.z,dt))u.order=null;}}
 closest(u,r,f){let b=null,m=r;for(const t of this.units){if(t.team===u.team||t.dead||!this.canHit(t)||(f&&!f(t))||this.has(t,'stealth'))continue;const d=dist(u,t)-t.r;if(d<m){m=d;b=t;}}return b;}
 minion(u,dt){if((u.scan-=dt)<=0){u.scan=.4;const c=this.byId.get(u.tgt);let t=null,m=1e9;for(const q of this.units){if(q.team===u.team||q.team==2||q.dead||!this.canHit(q)||this.has(q,'stealth'))continue;const d=dist(u,q)-q.r;if(d>9.5)continue;const w=d+(q.type=='hero'?5:q.type=='minion'?0:3)-(q===c?1.5:0);if(w<m){m=w;t=q;}}u.tgt=t?.id;}
  const t=this.byId.get(u.tgt);if(t&&this.canHit(t)&&dist(u,t)<13){this.engage(u,t,dt);return;}
  const L=MAP.LANES[u.lane],s=u.team?-1:1;let p=L[u.wp];if(!p){const c=this.core[1-u.team];this.follow(u,c.x,c.z,dt);return;}
  if(this.has(u,'root'))return;if(!MAP.los(u.x,u.z,p.x,p.z)){if(this.follow(u,p.x,p.z,dt))u.wp+=s;return;}u.path=null;this.step(u,p.x,p.z,dt);if(dist(u,p)<2.6)u.wp+=s;}
 tower(u,dt){let t=this.byId.get(u.tgt);const ok=q=>q&&this.canHit(q)&&dist(u,q)<u.range+q.r&&!this.has(q,'stealth');
  const call=this.heroes.find(h=>h.team!==u.team&&ok(h)&&h.aggro>this.t-1.2);if(call)t=call;if(!ok(t)){t=null;let m=1e9;for(const q of this.units){if(q.team===u.team||q.team==2||q.dead||!ok(q))continue;const w=dist(u,q)+(q.type=='hero'?50:0);if(w<m){m=w;t=q;}}}
  u.tgt=t?.id;if(t)this.engage(u,t,dt);}
 monster(u,dt){const h=u.type=='boss'?MAP.BASE&&{x:0,z:0}:this.camps[u.camp];let t=this.byId.get(u.tgt);if(t&&(!this.canHit(t)||dist(t,h)>(u.type=='boss'?15:11)))t=null;if(u.tgt&&!t){t=this.heroes.find(q=>this.canHit(q)&&dist(q,h)<9);}u.tgt=t?.id;
  if(t){if(u.type=='boss'){u.slam=(u.slam??5)-dt;if(u.slam<=0){u.slam=6;this.zone({kind:'tide',src:u,x:t.x,z:t.z,r:4,delay:.9,hit:q=>{this.damage(u,q,u.ad*1.5,'mag');this.buff(q,{k:'air',v:1,dur:.7});}});return;}}this.engage(u,t,dt);}
  else{if(dist(u,h)>1)this.step(u,h.x,h.z,dt);u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.12*dt);}}
 separate(){const l=this.units.filter(u=>!u.dead&&u.ms>0&&!u.dashing&&!u.dance);for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i],b=l[j],r=(a.r+b.r)*.82,dx=b.x-a.x,dz=b.z-a.z;if(Math.abs(dx)>r||Math.abs(dz)>r)continue;let d=Math.hypot(dx,dz);if(d>=r)continue;const nx=d>.01?dx/d:.7,nz=d>.01?dz/d:.7,p=(r-d)*.25,wa=a.type=='minion'&&b.type=='hero'?1.7:1,wb=b.type=='minion'&&a.type=='hero'?1.7:1;
   if(!MAP.blocked(a.x-nx*p*wa,a.z-nz*p*wa)){a.x-=nx*p*wa;a.z-=nz*p*wa;}if(!MAP.blocked(b.x+nx*p*wb,b.z+nz*p*wb)){b.x+=nx*p*wb;b.z+=nz*p*wb;}}}
 projectiles(dt){for(const p of this.projs){if(p.homing){const t=this.byId.get(p.homing);if(!t||t.dead||!this.canHit(t)){p.dead=1;continue;}const dx=t.x-p.x,dz=t.z-p.z,l=Math.hypot(dx,dz),s=p.speed*dt;if(l<=s+t.r*.6){p.dead=1;p.x=t.x;p.z=t.z;p.hit(t);this.fx('impact',{p,t});}else{p.dx=dx/l;p.dz=dz/l;p.x+=p.dx*s;p.z+=p.dz*s;}p.total=p.total||l;p.f=clamp(1-l/p.total);continue;}
   if(p.back){const dx=p.src.x-p.x,dz=p.src.z-p.z,l=Math.hypot(dx,dz)||1;p.dx=dx/l;p.dz=dz/l;if(l<1.2||p.src.dead){p.dead=1;continue;}}
   const s=p.speed*dt;p.x+=p.dx*s;p.z+=p.dz*s;p.trav+=s;
   for(const t of this.near(p,p.r,p.team)){if(p.seen.has(t.id))continue;p.seen.add(t.id);if(p.blast){for(const q of this.near(p,p.blast,p.team))p.hit(q);p.dead=1;}else{p.hit(t);if(!p.pierce)p.dead=1;}this.fx('impact',{p,t});if(p.dead)break;}
   if(!p.dead&&!p.back&&p.trav>=p.range){if(p.ret){p.back=1;p.seen.clear();}else{p.dead=1;this.fx('impact',{p});}}}
  this.projs=this.projs.filter(p=>!p.dead);}
 zoneTick(dt){for(const z of this.zones){z.t+=dt;if(z.follow){z.x=z.follow.x;z.z=z.follow.z;if(z.follow.dead)z.dead=1;}if(z.t<z.next||z.dead)continue;
   let l;if(z.len){l=this.near({x:z.x+z.dx*z.len/2,z:z.z+z.dz*z.len/2},z.len/2+1,z.team).filter(t=>{const rx=t.x-z.x,rz=t.z-z.z,f=rx*z.dx+rz*z.dz,s=Math.abs(rx*z.dz-rz*z.dx);return f>-1&&f<z.len+t.r&&s<z.w+t.r;});}else l=this.near(z,z.r,z.team);
   if(z.max&&l.length>z.max){l.sort((a,b)=>(b.type=='hero')-(a.type=='hero')||this.R()-.5);l.length=z.max;}for(const t of l)z.hit(t);if(!z.ticked||z.tick)this.fx('zoneHit',z);z.ticked=1;
   if(z.dur&&z.t<z.delay+z.dur)z.next+=z.tick;else z.dead=1;}
  this.zones=this.zones.filter(z=>!z.dead);}
 vision(){const v=this.vis;v.fill(0);const me=this.player.team;for(const u of this.units)if(u.team===me&&!u.dead)MAP.castVision(v,u.x,u.z,u.type=='hero'?19:u.type=='minion'?12:17);
  this.seen.clear();for(const u of this.units){if(u.team===me||u.type=='tower'||u.type=='core'){this.seen.add(u.id);continue;}const i=clamp((u.x+100)>>1,0,MAP.VW-1),j=clamp((u.z+65)>>1,0,MAP.VH-1);let s=false;for(let a=-1;a<=1&&!s;a++)for(let b=-1;b<=1;b++)if(v[(j+a)*MAP.VW+i+b])s=true;if(s&&!this.has(u,'stealth'))this.seen.add(u.id);}}
}
