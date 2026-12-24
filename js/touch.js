// Touch-Steuerung: Laufstick links, Angriff und Fähigkeiten rechts. Greift nur über
// app/game ein – die Simulation weiß nichts davon, ob Maus oder Finger steuern.
import {BUILD,ITEMS} from './data.js';
import {clamp,dist} from './util.js';
const $=i=>document.getElementById(i);
const S=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON={
 atk:S('<path d="M14 4h6v6L9 21l-3-3zM4 14l6 6M7 17l-4 4"/>'),
 home:S('<path d="M4 12l8-8 8 8M6 10v9h12v-9M12 19v-6"/>'),
 pause:S('<path d="M8 5v14M16 5v14"/>'),
 list:S('<path d="M4 6h16M4 12h16M4 18h10"/>'),
 x:S('<path d="M6 6l12 12M18 6L6 18"/>')};
const STICK=52,DEAD=9,DRAG=14,AIM=78;            // Pixel: Stickradius, Totzone, ab wann gezielt wird, voller Zielweg
export class Touch{
 constructor(app){this.a=app;this.st={id:null,x:0,z:0,on:false};this.ab=null;this.hold=false;this.tap=0;this.tgt=null;
  const r=document.createElement('div');r.id='touch';r.className='hide';
  r.innerHTML=`<div id="stick"><div id="sb"><i id="sk"></i></div></div><button id="tatk" aria-label="Angreifen">${ICON.atk}</button><button id="thome" aria-label="Rückruf zur Basis">${ICON.home}</button>
   <div id="tcancel" class="hide">${ICON.x}</div><button id="tbuy" class="hide"></button><div id="tbar"><button id="tlist" aria-label="Übersicht">${ICON.list}</button><button id="tpause" aria-label="Pause">${ICON.pause}</button></div>`;
  $('hud').append(r);this.r=r;this.stick();this.attack();
  $('thome').onclick=()=>{if(!app.paused())app.game.recall(app.game.player);};$('tpause').onclick=()=>app.pause();
  $('tlist').onclick=()=>app.ui.score(true);$('score').addEventListener('click',()=>app.ui.score(false));
  $('tbuy').onclick=()=>{const g=app.game,it=this.next();if(it&&g.buy(g.player,it.id))app.audio.sfx('gold');this.buyT=0;};
  // iOS: kein Zoomen, kein Lupen-Menü und keine Zurück-Geste, während gespielt wird
  for(const e of['gesturestart','dblclick'])document.addEventListener(e,q=>q.preventDefault(),{passive:false});
  for(const e of[$('stick'),$('gl')])e.addEventListener('touchstart',q=>q.preventDefault(),{passive:false});}
 // ---- Laufstick: entsteht dort, wo der Daumen aufsetzt
 stick(){const z=$('stick'),b=$('sb'),k=$('sk'),s=this.st;
  const move=e=>{let x=e.clientX-s.x0,y=e.clientY-s.y0;const l=Math.hypot(x,y);if(l>STICK){s.x0+=x*(1-STICK/l);s.y0+=y*(1-STICK/l);x*=STICK/l;y*=STICK/l;b.style.transform=`translate(${s.x0}px,${s.y0}px)`;}
   k.style.transform=`translate(${x}px,${y}px)`;s.on=l>DEAD;if(s.on){s.x=x/Math.hypot(x,y);s.z=y/Math.hypot(x,y);}};
  z.addEventListener('pointerdown',e=>{if(s.id!=null)return;s.id=e.pointerId;s.x0=e.clientX;s.y0=e.clientY;z.setPointerCapture(e.pointerId);b.classList.add('on');b.style.transform=`translate(${s.x0}px,${s.y0}px)`;move(e);});
  z.addEventListener('pointermove',e=>{if(e.pointerId===s.id)move(e);});
  const up=e=>{if(e.pointerId!==s.id)return;s.id=null;s.on=false;b.classList.remove('on');b.style.transform='';k.style.transform='';};
  z.addEventListener('pointerup',up);z.addEventListener('pointercancel',up);}
 attack(){const b=$('tatk');b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);this.hold=true;this.tap=.5;this.tgt=null;b.classList.add('on');});
  const up=()=>{this.hold=false;b.classList.remove('on');};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);}
 // ---- Fähigkeiten: antippen zielt selbst, ziehen zielt von Hand, auf dem Kreuz loslassen bricht ab
 begin(){this.r.classList.remove('hide');const A=this.a;A.ui.ab.forEach((e,i)=>{e.onclick=e.onmouseenter=e.onmouseleave=null;
   e.addEventListener('pointerdown',q=>{if(q.target.closest('.up')||this.ab||A.paused())return;e.setPointerCapture(q.pointerId);const b=e.getBoundingClientRect();this.ab={i,e,id:q.pointerId,x:b.left+b.width/2,y:b.top+b.height/2,x0:q.clientX,y0:q.clientY,drag:false,off:false};e.classList.add('on');});
   e.addEventListener('pointermove',q=>{const s=this.ab;if(!s||q.pointerId!==s.id)return;if(!s.drag){if(Math.hypot(q.clientX-s.x0,q.clientY-s.y0)<DRAG||!this.aimable(i))return;s.drag=true;$('tcancel').classList.remove('hide');}
    const c=$('tcancel').getBoundingClientRect();s.off=Math.hypot(q.clientX-c.left-c.width/2,q.clientY-c.top-c.height/2)<c.width*.75;$('tcancel').classList.toggle('on',s.off);s.dx=q.clientX-s.x;s.dy=q.clientY-s.y;});
   const end=(q,ok)=>{const s=this.ab;if(!s||q.pointerId!==s.id)return;this.ab=null;e.classList.remove('on');$('tcancel').classList.add('hide');const pt=s.drag&&this.point(s);A.setAim(-1);if(!ok||s.off||A.paused())return;if(s.drag)A.castAt(i,pt);else A.tapCast(i);};
   e.addEventListener('pointerup',q=>end(q,true));e.addEventListener('pointercancel',q=>end(q,false));});}
 aimable(i){const p=this.a.game.player;return i==5?p.sum[1]<=0:i<4&&p.rank[i]>0&&p.cds[i]<=0&&p.def.ab[i].shape!='self';}
 point(s){const p=this.a.game.player,l=Math.hypot(s.dx,s.dy)||1,r=(s.i==5?8:p.def.ab[s.i].range)*clamp(l/AIM,.12,1);return{x:p.x+s.dx/l*r,z:p.z+s.dy/l*r};}
 // ---- Zielwahl: Helden zuerst, dann der schwächste Gegner in Reichweite, dann der nächste
 target(){const g=this.a.game,p=g.player,see=q=>g.seen.has(q.id),reach=q=>dist(p,q)-q.r-p.r*.4;
  if(this.tgt){const t=g.byId.get(this.tgt);if(t&&g.canHit(t)&&see(t)&&!g.has(t,'stealth')&&reach(t)<p.range+3)return t;this.tgt=null;}
  let t=g.closest(p,p.range+2.5,q=>q.type=='hero'&&see(q));
  if(!t){let m=1e9;for(const q of g.units)if(q.team==1&&!q.dead&&q.type=='minion'&&see(q)&&reach(q)<=p.range&&q.hp<m){m=q.hp;t=q;}}
  t=t||g.closest(p,p.range+6,q=>q.team==1&&see(q))||g.closest(p,p.range+5,see);this.tgt=t?t.id:null;return t;}
 next(){const p=this.a.game.player;const id=BUILD[p.hero].find(k=>!p.items.some(i=>i.id==k));return ITEMS.find(i=>i.id==id);}
 // Vor jedem Simulationsschritt: Finger in Befehle übersetzen
 tick(dt){const A=this.a,g=A.game,p=g.player,s=this.st;this.tap-=dt;
  if((this.buyT=(this.buyT||0)-dt)<=0){this.buyT=.25;const it=this.next(),b=$('tbuy'),ok=it&&g.atShop(p)&&p.gold>=it.c&&p.items.length<6;b.classList.toggle('hide',!ok);if(ok)b.textContent=`${it.g} ${it.n} kaufen · ${it.c}`;$('thome').classList.toggle('off',g.atShop(p));}
  if(p.dead){this.tgt=null;return;}
  if(this.ab?.drag)A.setAim(this.ab.off?-1:this.ab.i,this.point(this.ab));
  const t=this.hold||this.tap>0?this.target():null,near=t&&dist(p,t)-t.r-p.r*.4<=p.range;
  // Mit gedrücktem Angriff und Stick schlägt der Held zu, sobald er kann, und läuft dazwischen weiter
  if(t&&(!s.on||near&&(p.wind>0||p.atkCd<=.05))){if(p.order?.t!='attack'||p.order.id!==t.id)g.command(p,{t:'attack',id:t.id});}
  else if(s.on){if(p.order?.t!='dir')g.command(p,{t:'dir',x:s.x,z:s.z});else{p.order.x=s.x;p.order.z=s.z;}}
  else if(p.order?.t=='dir')p.order=null;}
 release(){this.st.id=null;this.st.on=false;this.hold=false;this.ab=null;this.tap=0;$('sb').classList.remove('on');$('tatk').classList.remove('on');$('tcancel').classList.add('hide');this.a.setAim(-1);}
}
