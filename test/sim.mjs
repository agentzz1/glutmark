// Spielt komplette Bot-Matches ohne Grafik durch und prüft Invarianten.
import {Game} from '../js/game.js';import {HERO_IDS} from '../js/data.js';import * as MAP from '../js/map.js';
MAP.buildMap();let bad=0;
for(const[a,b]of[[MAP.SPAWN[0],MAP.SPAWN[1]],[MAP.CAMPS[0],MAP.CAMPS[3]],[MAP.SPAWN[0],{x:0,z:0}]]){const p=MAP.findPath(a.x,a.z,b.x,b.z);let q=a,l=0;for(const s of p){l+=Math.hypot(s.x-q.x,s.z-q.z);if(!MAP.los(q.x,q.z,s.x,s.z)){bad++;console.log('Pfad schneidet Wand');}q=s;}console.log('Pfad',p.length,'Punkte, Länge',l.toFixed(0));}
// Laufstick: aus vielen Startpunkten in alle Richtungen laufen. Der Held darf nie in einer Wand stehen und auf freiem Feld nicht hängen bleiben.
{const g=new Game({hero:HERO_IDS[0],seed:3,autoplay:false,fx:()=>{}}),p=g.player;let runs=0,wall=0,still=0;
 for(const c of [MAP.SPAWN[0],{x:0,z:0},...MAP.CAMPS])for(let i=0;i<16;i++){if(MAP.blocked(c.x,c.z))continue;const w=i/16*Math.PI*2,dx=Math.cos(w),dz=Math.sin(w);p.x=c.x;p.z=c.z;p.order={t:'dir',x:dx,z:dz};const free=!MAP.blocked(c.x+dx*2,c.z+dz*2)&&MAP.los(c.x,c.z,c.x+dx*2,c.z+dz*2);
  for(let n=0;n<90;n++){g.heroOrder(p,1/30);if(!isFinite(p.x+p.z)||MAP.blocked(p.x,p.z)){wall++;break;}}
  runs++;if(free&&Math.hypot(p.x-c.x,p.z-c.z)<1.5)still++;}
 console.log('Laufstick',runs,'Läufe, in Wand',wall,', hängen geblieben',still);if(!runs||wall||still)bad++;}
const wins=[0,0];
// Aufruf: node test/sim.mjs [bis] [ab] – so lassen sich die Matches auf mehrere Prozesse verteilen
for(let s=+(process.argv[3]||0);s<+(process.argv[2]||8);s++){const cast={};let stuck=0;const g=new Game({hero:HERO_IDS[s%4],seed:s*77+5,autoplay:true,fx:(n,d)=>{if(n=='cast'){const k=d.u.hero+d.i;cast[k]=(cast[k]||0)+1;}}});
 const t0=performance.now();let n=0;while(!g.over&&g.t<2400){g.update(1/30);n++;for(const u of g.units)if(!isFinite(u.x+u.z+u.hp)){console.log('NaN',u);process.exit(1);}
  if(n%300==0)for(const h of g.heroes)if(!h.dead&&MAP.blocked(h.x,h.z))stuck++;}
 if(!g.over)bad++;else wins[g.over.win]++;
 console.log('Match',s,g.over?'Sieg '+g.over.win:'KEIN ENDE',(g.t/60).toFixed(1)+'min','Kills',g.score.join(':'),'ms/tick',((performance.now()-t0)/n).toFixed(2),'inWand',stuck,g.heroes.map(h=>h.hero.slice(0,3)+h.lvl+' '+h.k+'/'+h.d+'/'+h.a+' cs'+h.cs).join(' | '),Object.keys(cast).length+' Fähigkeiten genutzt');}
console.log('Siege',wins);process.exit(bad?1:0);
