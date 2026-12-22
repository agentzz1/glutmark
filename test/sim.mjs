// Spielt komplette Bot-Matches ohne Grafik durch und prüft Invarianten.
import {Game} from '../js/game.js';import {HERO_IDS} from '../js/data.js';import * as MAP from '../js/map.js';
MAP.buildMap();let bad=0;
for(const[a,b]of[[MAP.SPAWN[0],MAP.SPAWN[1]],[MAP.CAMPS[0],MAP.CAMPS[3]],[MAP.SPAWN[0],{x:0,z:0}]]){const p=MAP.findPath(a.x,a.z,b.x,b.z);let q=a,l=0;for(const s of p){l+=Math.hypot(s.x-q.x,s.z-q.z);if(!MAP.los(q.x,q.z,s.x,s.z)){bad++;console.log('Pfad schneidet Wand');}q=s;}console.log('Pfad',p.length,'Punkte, Länge',l.toFixed(0));}
const wins=[0,0];
for(let s=0;s<+(process.argv[2]||8);s++){const cast={};let stuck=0;const g=new Game({hero:HERO_IDS[s%4],seed:s*77+5,autoplay:true,fx:(n,d)=>{if(n=='cast'){const k=d.u.hero+d.i;cast[k]=(cast[k]||0)+1;}}});
 const t0=performance.now();let n=0;while(!g.over&&g.t<2400){g.update(1/30);n++;for(const u of g.units)if(!isFinite(u.x+u.z+u.hp)){console.log('NaN',u);process.exit(1);}
  if(n%300==0)for(const h of g.heroes)if(!h.dead&&MAP.blocked(h.x,h.z))stuck++;}
 if(!g.over)bad++;else wins[g.over.win]++;
 console.log('Match',s,g.over?'Sieg '+g.over.win:'KEIN ENDE',(g.t/60).toFixed(1)+'min','Kills',g.score.join(':'),'ms/tick',((performance.now()-t0)/n).toFixed(2),'inWand',stuck,g.heroes.map(h=>h.hero.slice(0,3)+h.lvl+' '+h.k+'/'+h.d+'/'+h.a+' cs'+h.cs).join(' | '),Object.keys(cast).length+' Fähigkeiten genutzt');}
console.log('Siege',wins);process.exit(bad?1:0);
