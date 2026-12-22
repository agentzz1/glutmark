// Alle Balancing-Werte an einem Ort.
export const TEAM=[{name:'Glut',hex:0xff6a24,css:'#ff8a3d'},{name:'Tide',hex:0x20b8ff,css:'#4cc9ff'}];
const M=(r,...v)=>v[r-1];
const dir=(u,a)=>{let x=a.x-u.x,z=a.z-u.z,l=Math.hypot(x,z);if(l<.01){x=Math.sin(u.face);z=Math.cos(u.face);l=1;}return{x:x/l,z:z/l,l};};
export const HEROES={
 korrgan:{name:'Korrgan',title:'Der Bergwächter',role:'Tank',diff:1,color:'#ffb066',lore:'Er trägt den Berg, den er nicht retten konnte.',
  hp:680,hpL:98,mp:300,mpL:35,ad:62,adL:3.6,ap:0,armor:38,arL:4,mr:32,mrL:2,as:.66,asL:.018,ms:7.1,range:3,r:1.05,melee:1,
  ab:[
   {n:'Felsfaust',icon:'spikes',d:'Steinzacken brechen in einer Linie hervor: Schaden und Verlangsamung.',cd:[7,6,5],mp:45,range:10,shape:'line',w:1.5,ai:'hit',
    cast(g,u,a,r){const d=dir(u,a);g.zone({kind:'spikes',src:u,x:u.x,z:u.z,dx:d.x,dz:d.z,len:10,w:1.5,delay:.3,hit:t=>{g.damage(u,t,M(r,75,125,175)+u.ad*.5+u.ap*.6,'mag');g.buff(t,{k:'slow',v:.4,dur:1.5});}});}},
   {n:'Steinhaut',icon:'shield',d:'Ein Schild aus Fels, der Schaden absorbiert.',cd:[13,12,11],mp:55,range:0,shape:'self',ai:'shield',
    cast(g,u,a,r){g.buff(u,{k:'shield',v:M(r,90,150,210)+u.maxHp*.09,dur:4});g.fx('shield',{u});}},
   {n:'Bergsturz',icon:'dash',d:'Stürmt vor und betäubt den ersten getroffenen Helden.',cd:[13,12,11],mp:55,range:9,shape:'line',w:1.2,ai:'gap',
    cast(g,u,a,r){const d=dir(u,a);g.dash(u,d,9,24,{kind:'charge',hitR:2,once:true,hit:t=>{g.damage(u,t,M(r,60,100,140)+u.ad*.4+u.ap*.5,'phys');g.buff(t,{k:'stun',v:1,dur:t.type=='hero'?.9:1.2});return t.type=='hero';}});}},
   {n:'Weltenriss',icon:'quake',d:'Lässt nach kurzer Zeit die Erde bersten und schleudert Gegner hoch.',cd:[80,68,56],mp:100,range:9,shape:'circle',rad:6.5,ai:'ult',
    cast(g,u,a,r){g.zone({kind:'quake',src:u,x:a.x,z:a.z,r:6.5,delay:.65,hit:t=>{g.damage(u,t,M(r,190,300,410)+u.maxHp*.06+u.ap*.8,'mag');g.buff(t,{k:'air',v:1,dur:1.1});}});}}]},
 veyla:{name:'Veyla',title:'Die Splitterjägerin',role:'Schützin',diff:2,color:'#8fe9ff',lore:'Jeder Pfeil ist ein Stück des Sterns, der ihre Stadt begrub.',
  hp:540,hpL:78,mp:290,mpL:35,ad:60,adL:4.2,ap:0,armor:24,arL:3.2,mr:28,mrL:1,as:.74,asL:.034,ms:7.2,range:11.5,r:.7,
  ab:[
   {n:'Splitterpfeil',icon:'arrow',d:'Durchschlagender Pfeil über große Distanz.',cd:[7,6,5],mp:45,range:18,shape:'line',w:.9,ai:'hit',
    cast(g,u,a,r){const d=dir(u,a);g.shoot({kind:'shard',src:u,dx:d.x,dz:d.z,speed:34,range:18,r:.9,pierce:1,hit:t=>g.damage(u,t,M(r,70,120,170)+u.ad*.9+u.ap*.4,'phys')});}},
   {n:'Kristallfächer',icon:'fan',d:'Sieben Splitter im Kegel, die verlangsamen.',cd:[11,10,9],mp:55,range:12,shape:'cone',ai:'hit',
    cast(g,u,a,r){const d=dir(u,a),b=Math.atan2(d.x,d.z),S=new Set();for(let i=-3;i<=3;i++){const q=b+i*.13;g.shoot({kind:'shardS',src:u,dx:Math.sin(q),dz:Math.cos(q),speed:28,range:12,r:.6,hit:t=>{if(S.has(t.id))return;S.add(t.id);g.damage(u,t,M(r,50,85,120)+u.ad*.55,'phys');g.buff(t,{k:'slow',v:.35,dur:2});}});}}},
   {n:'Windschritt',icon:'dash',d:'Kurzer Sprung, danach erhöhtes Angriffstempo.',cd:[14,12,10],mp:40,range:6.5,shape:'line',w:.7,ai:'kite',
    cast(g,u,a,r){const d=dir(u,a);g.dash(u,d,Math.min(6.5,Math.max(3,d.l)),26,{kind:'wind'});g.buff(u,{k:'as',v:M(r,.35,.5,.65),dur:4});}},
   {n:'Sternenregen',icon:'stars',d:'Ein Meteorschauer aus Kristall über einem großen Gebiet.',cd:[85,72,60],mp:100,range:22,shape:'circle',rad:6,ai:'ult',
    cast(g,u,a,r){g.zone({kind:'stars',src:u,x:a.x,z:a.z,r:6,delay:.5,dur:3,tick:.3,hit:t=>{g.damage(u,t,M(r,28,45,62)+u.ad*.13+u.ap*.1,'mag');g.buff(t,{k:'slow',v:.4,dur:.6});}});}}]},
 ilmaru:{name:'Ilmaru',title:'Der leere Sturm',role:'Magier',diff:3,color:'#b48cff',lore:'Wo er hinsieht, zieht Wetter auf.',
  hp:520,hpL:76,mp:420,mpL:48,ad:50,adL:2.6,ap:0,armor:22,arL:3,mr:30,mrL:1,as:.62,asL:.014,ms:7,range:10.5,r:.75,mage:1,
  ab:[
   {n:'Sturmkugel',icon:'orb',d:'Explodiert beim ersten Treffer in Blitzen.',cd:[5.5,5,4.5],mp:45,range:15,shape:'line',w:1,ai:'hit',
    cast(g,u,a,r){const d=dir(u,a);g.shoot({kind:'orb',src:u,dx:d.x,dz:d.z,speed:23,range:15,r:1,blast:3.2,hit:t=>g.damage(u,t,M(r,85,140,195)+u.ap*.75,'mag')});}},
   {n:'Bannkreis',icon:'ring',d:'Ein Runenkreis, der Gegner nach kurzer Zeit festhält.',cd:[14,13,12],mp:70,range:13,shape:'circle',rad:3.4,ai:'hit',
    cast(g,u,a,r){g.zone({kind:'ban',src:u,x:a.x,z:a.z,r:3.4,delay:.7,hit:t=>{g.damage(u,t,M(r,60,105,150)+u.ap*.5,'mag');g.buff(t,{k:'root',v:1,dur:M(r,1.2,1.4,1.6)});}});}},
   {n:'Phasensprung',icon:'blink',d:'Teleportiert dich ein kurzes Stück.',cd:[18,16,14],mp:60,range:7.5,shape:'line',w:.5,ai:'escape',
    cast(g,u,a){g.blink(u,a,7.5);}},
   {n:'Gewitterherz',icon:'bolt',d:'Ein Gewitter folgt dir und schlägt ständig in Gegner ein.',cd:[90,76,62],mp:100,range:0,rad:8.5,shape:'self',ai:'ultself',
    cast(g,u,a,r){g.zone({kind:'storm',src:u,follow:u,x:u.x,z:u.z,r:8.5,delay:.25,dur:4.5,tick:.4,max:3,hit:t=>{g.damage(u,t,M(r,55,85,115)+u.ap*.32,'mag');g.fx('strike',{x:t.x,z:t.z});}});}}]},
 rhaska:{name:'Rhaska',title:'Das Sichelgeflüster',role:'Assassine',diff:3,color:'#ff6f8d',lore:'Man hört nur die zweite Klinge.',
  hp:580,hpL:86,mp:280,mpL:32,ad:64,adL:4.2,ap:0,armor:29,arL:3.5,mr:29,mrL:1.4,as:.72,asL:.028,ms:7.6,range:2.7,r:.7,melee:1,
  ab:[
   {n:'Klingenwirbel',icon:'spin',d:'Rundumschlag, der dich pro Treffer heilt.',cd:[6.5,5.75,5],mp:35,range:0,rad:4,shape:'self',ai:'melee',
    cast(g,u,a,r){g.fx('spin',{u,r:4});u.spin=.45;let n=0;for(const t of g.near(u,4,u.team)){g.damage(u,t,M(r,60,100,140)+u.ad*.75,'phys');n++;}if(n)g.heal(u,Math.min(n,4)*M(r,10,16,22));}},
   {n:'Rauchgang',icon:'smoke',d:'Kurz unsichtbar und schneller; der nächste Treffer schmerzt mehr.',cd:[17,15.5,14],mp:50,range:0,shape:'self',ai:'engage',
    cast(g,u,a,r){g.buff(u,{k:'stealth',v:1,dur:2.4});g.buff(u,{k:'haste',v:.4,dur:2.4});g.buff(u,{k:'empower',v:M(r,50,85,120)+u.ad*.4,dur:5});g.fx('smoke',{x:u.x,z:u.z});}},
   {n:'Sichelwurf',icon:'glaive',d:'Eine Klinge, die hin- und zurückfliegt.',cd:[9,8,7],mp:45,range:11,shape:'line',w:1.2,ai:'hit',
    cast(g,u,a,r){const d=dir(u,a);g.shoot({kind:'glaive',src:u,dx:d.x,dz:d.z,speed:24,range:11,r:1.2,pierce:1,ret:1,hit:t=>g.damage(u,t,M(r,45,75,105)+u.ad*.55,'phys')});}},
   {n:'Schattentanz',icon:'dance',d:'Springt unantastbar zwischen Gegnern hin und her.',cd:[85,72,60],mp:90,range:9,shape:'circle',rad:4,ai:'ult',
    cast(g,u,a,r){const l=g.near(a,5,u.team,true).filter(t=>Math.hypot(t.x-u.x,t.z-u.z)<13);if(!l.length)return false;u.dance={n:5,t:0,dmg:M(r,75,115,155)+u.ad*.45,c:{x:a.x,z:a.z}};}}]}
};
export const HERO_IDS=Object.keys(HEROES);
export const ITEMS=[
 {id:'klinge',n:'Aschenklinge',c:450,s:{ad:18},g:'⚔'},{id:'stiefel',n:'Laufwurzeln',c:350,s:{ms:.9},g:'👢'},
 {id:'splitter',n:'Seelensplitter',c:450,s:{ap:28,mp:120},g:'🔮'},{id:'platte',n:'Granitplatte',c:500,s:{armor:25,hp:140},g:'🛡'},
 {id:'mantel',n:'Nebelmantel',c:500,s:{mr:28,hp:140},g:'🧥'},{id:'schwinge',n:'Falkenschwinge',c:900,s:{as:.3,ad:12,ms:.3},g:'🪶'},
 {id:'durst',n:'Dornenkelch',c:1300,s:{ad:38,ls:.14},g:'🍷'},{id:'zorn',n:'Vulkanzahn',c:1700,s:{ad:62},g:'🌋'},
 {id:'auge',n:'Auge der Leere',c:1700,s:{ap:85,mp:200},g:'👁'},{id:'zeit',n:'Sanduhrkern',c:1100,s:{ap:35,cdr:.2,mp:250},g:'⏳'},
 {id:'herz',n:'Kolossherz',c:1500,s:{hp:550,hpr:9},g:'❤'},{id:'krone',n:'Sturmkrone',c:2100,s:{ad:35,ap:55,as:.2,ms:.4},g:'👑'}];
export const BUILD={korrgan:['platte','stiefel','herz','mantel','zeit','krone'],veyla:['klinge','stiefel','schwinge','durst','zorn','krone'],ilmaru:['splitter','stiefel','zeit','auge','krone','herz'],rhaska:['klinge','stiefel','durst','zorn','schwinge','krone']};
export const MINION={melee:{hp:420,ad:15,armor:0,mr:0,as:.9,ms:5.4,range:2,r:.55,gold:22,xp:34},caster:{hp:270,ad:23,armor:0,mr:0,as:.7,ms:5.4,range:8,r:.5,gold:17,xp:24},siege:{hp:820,ad:42,armor:15,mr:0,as:.55,ms:5.2,range:9.5,r:.95,gold:55,xp:70}};
export const xpNeed=l=>90+l*62;
export const MAXLVL=12;
