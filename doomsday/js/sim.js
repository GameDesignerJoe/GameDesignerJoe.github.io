// Doomsday: the survival simulation. Pure: no drawing, no DOM. Shared with playtest/*.js.
// One place for 'is this person here': alive and not away (on a run, gone to the shelter, or left).
const HERE=q=>q.alive&&!q.away,HUM=q=>HERE(q)&&!q.dog;
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function analyze(B){
 const R=B.rooms,ks=Object.keys(R),sh=B.shaft,ent=sh?key(sh.depth,sh.c):null,reach=new Set();
 const SHS=[sh,...(B.hatches||[])].filter(Boolean);if(ent){const q=[];for(const s0 of SHS){const e0=key(s0.depth,s0.c);reach.add(e0);q.push(e0);for(let l=1;l<s0.depth;l++)q.push(key(l,s0.c))}while(q.length){const[L,c]=unkey(q.pop());for(const[a,b]of[[0,1],[0,-1],[1,0],[-1,0]]){const k=key(L+a,c+b);if(R[k]&&!reach.has(k)){reach.add(k);q.push(k)}}}}
 const [eL,eC]=sh?[sh.depth,sh.c]:[0,-1],door=sh?DOORRAD[sh.door]||.5:.5;
 const vents=Object.keys(B.vents).map(c=>{c=+c;const v=B.vents[c],e=topRoom(B,c),k=e?key(e,c):null;return{c,...v,end:k,ok:!!k&&reach.has(k),shred:v.filter!=='none'&&!v.valve&&!v.held,filt:v.filter!=='none'&&(!!v.valve||!!v.held)}});
 const fd={},base={},dust={};
 for(const k of ks){const[L,c]=unkey(k),r=R[k];
  let pf=ROOF[r.roof]||1;for(let l=1;l<L;l++){const up=R[key(l,c)],hollow=up||SHS.some(s0=>c===s0.c&&l<=s0.depth);if(!hollow)pf*=8;else if(up)pf*=(ROOF[up.roof]||1)*1.5}fd[k]=1/pf;for(const s0 of SHS)if(c===s0.c&&L>s0.depth&&![...Array(L-s0.depth-1)].some((_,i)=>!R[key(s0.depth+1+i,c)]))fd[k]=Math.max(fd[k],(DOORRAD[s0.door]||.5)/pf);
  base[k]=fd[k]}
 for(const s0 of SHS)for(let l=1;l<=s0.depth;l++){const kk=key(l,s0.c);fd[kk]=base[kk]=DOORRAD[s0.door]||.5}
 for(const v of vents)if(v.end){const a=v.filt?0:{straight:.05,goose:0}[v.cap];dust[v.end]=(dust[v.end]||0)+a;base[v.end]+=a}
 const stream=src=>{const f={...src};for(let i=0;i<10;i++)for(const k of ks){const[L,c]=unkey(k);let m=0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const kk=key(L+a,c+b);if(f[kk]>m)m=f[kk]}if(.12*m>f[k])f[k]=.12*m}return f};
 const fs=stream(base),fn=stream(fd);
 for(const k of ks)if(R[k].t==='tunnel'){fs[k]=Math.max(fs[k],.25);fn[k]=Math.max(fn[k],.25)}
 for(const k of ks)if(R[k].lead){fs[k]*=.5;fn[k]*=.5;fd[k]*=.5}
 const inR=t=>ks.filter(k=>reach.has(k)&&(R[k].t===t||(R[k].t==='one'&&['bunk','pantry','water','bath'].includes(t)))),one=t=>{const k=inR(t)[0];return k?R[k]:null};
 const bunk=inR('bunk').sort((a,b)=>fs[a]-fs[b])[0]??null;
 const living=[...reach].filter(k=>R[k]&&(k!==ent||R[k].t==='one')&&R[k].t!=='tunnel'&&R[k].t!=='hall'&&R[k].t!=='storage');
 const avg=living.length?living.reduce((s,k)=>s+fs[k],0)/living.length:(ent?fs[ent]:1);
 const pf=bunk?.6*fs[bunk]+.4*avg:avg;
 const beds=inR('bunk').flatMap(k=>Array(R[k].t==='one'?(+R[k].cots||1):R[k].bunks?6:3).fill(k)).sort((x,y)=>fs[x]-fs[y]);const pfBed=k=>k?.6*fs[k]+.4*avg:avg;const avgN=living.length?living.reduce((s,k)=>s+fn[k],0)/living.length:(ent?fn[ent]:1),pfBedN=k=>k?.6*fn[k]+.4*avgN:avgN;
 const waters=inR('water');
 const well=waters.find(k=>R[k].src==='deep')||waters.find(k=>R[k].src==='shallow')||null;
 const wellType=well?R[well].src:null,filtered=well?!!R[well].filter:false;
 const bathK=inR('bath')[0]||null,bath=bathK?R[bathK]:null,nBaths=inR('bath').length;
 let sepD=99;if(well&&bath&&['gravity','ejector'].includes(bath.flush)){const[wL,wC]=unkey(well),bC=unkey(bathK)[1],bL=sepL(R,bathK);sepD=Math.max(Math.abs(bL-wL),Math.abs(bC-wC))}
 const tanks=waters.filter(k=>R[k].src==='tanks').length*500+waters.filter(k=>R[k].backup).length*500+waters.filter(k=>R[k].t==='one').reduce((t,k)=>t+(R[k].jugs==='big'?400:200),0);
 const pan=inR('pantry').map(k=>R[k]),has=f=>pan.some(p=>p[f]);
 const panMeals=pan.reduce((s,p)=>s+(p.stock==='packed'?160:90),0),stoN=inR('storage').length,meals=panMeals+300*stoN;
 const tp=pan.some(p=>p.tp==='lots')?'lots':pan.some(p=>p.tp==='some')?'some':'none';
 const genK=inR('gen')[0]||null,g=genK?R[genK]:null;
 const fuelDays=g?(20+(g.fuel==='three'?40:g.fuel?20:0))*(g.battery?2:1)*(g.sched==='six'?3:1):0;
 const tunK=inR('tunnel')[0]||null,tun=tunK?1:0;
 const ok=vents.filter(v=>v.ok),intakes=ok.length+tun,crank=ok.filter(v=>v.fan==='crank').length,elec=ok.filter(v=>v.fan==='electric').length;
 const capAt=(power,cw=crank)=>intakes?Math.min(intakes,2)+4*Math.max(0,cw)+(power?4*elec:0):0;
 const bunkR=bunk?R[bunk]:null;
 return{reach,ent,vents,fd,fs,fn,dust,bunk,bunkR,pf,well,wellType,filtered,sepD,tanks,meals,intakes,crank,elec,capAt,cap:capAt(fuelDays>0),
  bathK,bath,bathL:bathK?unkey(bathK)[0]:0,genK,gen:g,fuelDays,exhaust:!!(g&&g.exhaust),shred:ok.filter(v=>v.shred).length,shredDust:ok.filter(v=>v.shred&&v.cap!=='goose').length,nOk:ok.length,pfBedN,living,
  kitchen:one('kitchen'),woodX:(inR('bunk').some(k=>R[k].heat==='stove'&&R[k].woodx)?14:0)+(inR('kitchen').some(k=>R[k].cook==='pellet'&&R[k].woodx)?10:0),woodStock:inR('storage').reduce((t,k)=>t+({some:30,lots:60}[R[k].wood]||0),0),grow:inR('grow').filter(k=>R[k].crop!=='oil').length,aqua:inR('grow').filter(k=>R[k].crop==='aqua').length,growOil:inR('grow').filter(k=>R[k].crop==='oil').length,sealed:has('sealed'),vitc:has('vitc'),medkit:has('medkit'),tools:has('tools'),tp,beds,pfBed,nBaths,pantry:pan.length,
  lanterns:inR('pantry').some(k=>R[k].lanterns||R[k].light==='lanterns'),candles:inR('pantry').some(k=>R[k].candles||R[k].light==='candles'),light:inR('pantry').some(k=>R[k].lanterns||R[k].light==='lanterns')?'lanterns':inR('pantry').some(k=>R[k].candles||R[k].light==='candles')?'candles':'none',pad:inR('bath').some(k=>R[k].pad)||inR('airlock').some(k=>R[k].pad),iodide:inR('pantry').some(k=>R[k].iodide),school:inR('rec').some(k=>R[k].school),part:(()=>{const gk=inR('gen')[0];return!!(gk&&R[gk].sched==='six')})(),antibio:inR('pantry').some(k=>R[k].antibio),seeds:inR('pantry').some(k=>R[k].seeds),batteries:inR('pantry').some(k=>R[k].batteries),books:inR('pantry').some(k=>R[k].books),spares:inR('pantry').reduce((t,k)=>t+({crate:3,two:6}[R[k].spares]||0),0),airR:one('airlock'),fun:(()=>{const rr=inR('rec').map(k=>R[k]),h=f=>rr.some(r=>r[f]);return{rec:rr.length>0,games:h('games'),radio:h('radio')||inR('pantry').some(k=>R[k].cradio),sunlamp:h('sunlamp'),tv:h('tv'),console:h('console')}})(),panMeals,stoN,wellSeal:!!(well&&R[well].seal),drain:waters.some(k=>R[k].drain==='gravel')?'gravel':waters.some(k=>R[k].drain==='sump')?'sump':'none',tunK,tunLock:!!(tunK&&R[tunK].lock),heat:inR('bunk').some(k=>R[k].heat==='electric')?'electric':inR('bunk').some(k=>R[k].heat==='stove')?'stove':'none',codet:inR('bunk').some(k=>R[k].codet),blankets:inR('bunk').some(k=>R[k].blankets)};
}

function simulate(B,seed=1,dec=null){const CH=v=>dec&&dec[v.d+v.t];
 const HELD=new Set();{const hr=rng((seed*7919+13)>>>0);for(const c of Object.keys(B.vents||{}).sort((x,y)=>x-y)){const v=B.vents[c];if(v.filter&&v.filter!=='none'&&!v.valve&&hr()>=TUNE.shredP)HELD.add(c)}}
 const AN=b=>HELD.size?analyze({...b,vents:Object.fromEntries(Object.entries(b.vents||{}).map(([c,v])=>[c,HELD.has(c)&&v.filter!=='none'&&!v.valve?{...v,held:1}:v]))}):analyze(b);
 let a=AN(B);const rnd=rng(seed),PP=crew(B),P=PP.map((o,i)=>({...o,i,grit:(o.res?1.5-.2*o.res:1)*(.9+((Math.sin((seed+1)*(i+3)*12.9898)*43758.5453)%1+1)%1*.2),mo:o.dog?100:o.role==='kid'?85:o.role==='elder'?75:80,alive:!o.guest,away:!!o.guest,dose:0,wdose:0,ill:0,src:{},rs:{},cause:null,day:null,sick:false}));
 {const gp=gPick(seed);for(const p of P)if(p.guest&&p.role==='adult'&&!p.thorne){for(const k of GKEYS)delete p[k];Object.assign(p,gp)}}
 let bi=0;for(const p of P){if(p.guest)continue;if(p.dog){p.bed=a.bunk;continue}p.bed=a.beds[bi++]||null;p.floor=!p.bed}
 const humans=P.filter(p=>!p.dog&&!p.guest);let wood=(a.heat==='stove'?14:0)+(a.kitchen&&a.kitchen.cook==='pellet'?10:0)+(a.woodStock||0)+(a.woodX||0),tpD=a.tp==='lots'?400:a.tp==='some'?30:0,kFood=1,kMood=0;let medkit=a.medkit,tools=a.tools,medUses=a.medkit?3:0;const kitUse=()=>{if(medUses>0){medUses--;medkit=medUses>0}};
 const days=[],log=[],flags={};let co2=0,water=a.tanks,food=a.meals,thirst=0,hunger=0,bad=0,mess=0;
 const say=(d,t,k,at)=>log.push({d,t,k,at}),RD=(p,v,k)=>{p.dose+=v;p.rs[k]=(p.rs[k]||0)+v;if(k==='outside'&&!p.dog&&p.alive&&v>=TUNE.vom&&!(p.vom>=dNow-3)){p.vom=dNow;breaks.push({d:dNow,kind:'vom',i:p.i,bad:v>=TUNE.vom*2.5})}};let dNow=0;
 let lastDeath=-99,flies=null;const breaks=[];const kill=(p,d,c)=>{if(!p.alive)return;lastDeath=d;p.alive=false;p.day=d;p.cause=c;say(d,`${p.name} died.`,'die',p.i)};
 // random events
 const R=Math.floor,ev={injury:{d:6+R(rnd()*30),p:humans[R(rnd()*humans.length)].i},tooth:rnd()<.6?{d:3+R(rnd()*18),p:humans[R(rnd()*humans.length)].i}:null,mice:8+R(rnd()*15),storm:rnd()<.6?12+R(rnd()*30):null};
  {const fm=rng((seed*40503+11)>>>0),hm=humans.filter(p=>!p.dog);if(fm()<TUNE.med&&hm.length){const p=hm[R(fm()*hm.length)];ev.med={d:10+R(fm()*55),p:p.i,kind:p.role==='elder'||fm()<.3?'heart':'appendix',roll:fm(),roll2:fm()}}else{fm();fm();fm();fm()}if(fm()<TUNE.strike)ev.strike={d:18+R(fm()*25),sev:TUNE.strikeSev*(.7+fm()*.6)};else{fm();fm()}ev.fx=[fm(),fm(),fm(),fm(),fm()]}
  {const mr=rng((seed*7177+29)>>>0),hm0=humans.filter(p=>!p.dog),women=hm0.filter(p=>p.bow&&p.role==='adult'&&!p.teen),eld=hm0.find(p=>p.role==='elder'),pool=[...(women.length?['preg']:[]),'radio','cans',...(P.some(p=>p.dog&&!p.guest)?['dog']:[]),...(hm0.length>=3?['theft']:[]),'party',...(eld?['pills']:[])];for(let i=pool.length-1;i>0;i--){const j=Math.floor(mr()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
   const n=Math.min(pool.length,mr()<.35?4:3),used=[];ev.mini=[];for(const t of pool.slice(0,n)){let dd=0;for(let k=0;k<20;k++){dd=8+Math.floor(mr()*48);if(used.every(u=>Math.abs(u-dd)>=6)&&dd!==ev.flood&&dd!==ev.psy)break}used.push(dd);const DEF={preg:'wait',radio:'talk',cans:'toss',dog:'wait',theft:'lock',party:'yes',pills:'ration'};ev.mini.push({t,d:dd,def:DEF[t],p:t==='preg'?women[Math.floor(mr()*women.length)].i:t==='pills'?eld.i:null})}}
 const mech=[];if(a.crank)mech.push('crank');if(a.elec)mech.push('fan');if(a.bath&&a.bath.flush==='ejector')mech.push('ejector');if(a.gen)mech.push('gen');if(a.well)mech.push('well');
 if(a.codet&&a.heat==='stove')mech.push('codet');if(a.vents.some(v=>v.filt))mech.push('filter');if(a.well&&a.filtered)mech.push('wfilter');
 const MECH=new Set(['crank','fan','ejector','gen','well']),brks=[];{const pool=mech.slice(),n=Math.min(pool.length,1+(rnd()<.6?1:0)+(rnd()<.3?1:0));for(let j=0;j<n;j++){const w=pool.splice(R(rnd()*pool.length),1)[0];brks.push({what:w,d:8+R(rnd()*42)})}brks.sort((x,y)=>x.d-y.d)}
 const brk=brks[0]||null,broken={};let spares=a.spares||0;
 const HR=(d,k)=>{const x=Math.sin(seed*.618+d*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)},GIFTS=['parts','food','meds','candles'];let RET=[],warnD=0,warnUsed=false;
 const hasW=!!(a.well||a.tanks),wpDay=hasW&&!a.filtered&&HR(1,11)<(a.vents.some(v=>!v.filt)?.45:.12)?15+Math.floor(HR(1,12)*25):0;let noPow=0,fishDead=false,wpD=0,wpSrc=null,wpFix=0,wpAsk=0,wpN=0;const radOn=!!(a.fun&&a.fun.radio),rnbD=radOn?5+Math.floor(HR(1,21)*6):0,rnbEnd=rnbD+30+Math.floor(HR(1,22)*15);let rnbOn=false;
 const giveG=g=>{if(g==='parts')spares++;else if(g==='food')food+=20;else if(g==='meds'){medkit=true;medUses+=2}else candD+=10};
 let sh={...DEF.shaft,...(B.shaft||{})};const hhN=(B.hh||["couple"]).length,nV=Math.min(3,1+(hhN>=2?1:0)+(hhN>=3?1:0)+(a.tunK?1:0)),TY=['kid','knock','raid'];for(let j=2;j>0;j--){const q=Math.floor(rnd()*(j+1));[TY[j],TY[q]]=[TY[q],TY[j]]}const types=TY.slice(0,nV);
 if(rnd()<(hhN>=2?.75:.35))types.push('crew');if(rnd()<(hhN>=2?.5:.25))types.push('dozer');while(types.length>4)types.splice(R(rnd()*3),1);
 for(let j=types.length-1;j>0;j--){const q=Math.floor(rnd()*(j+1));[types[j],types[q]]=[types[q],types[j]]}
 const wpn=a.airR&&a.airR.defense&&a.airR.defense!=='none'?a.airR.defense:(sh.defense||'none'),suits=!!(a.airR&&a.airR.suits),nSuits=a.airR?+a.airR.suits||0:0,suitReady=Array(nSuits).fill(0),poncho=!!(a.airR&&a.airR.poncho),takeSuit=d=>{const k=suitReady.findIndex(x=>x<=d);if(k<0)return poncho?2:false;suitReady[k]=d+3;return 1},SF=v=>v===1?.15:v===2?.55:1,crowbar=!!(a.airR&&a.airR.crowbar),cache=!!(a.tunK&&B.rooms[a.tunK].cache),geiger=!!(a.airR&&a.airR.geiger);
 const AS=assetsOf(B),ach=x=>aChoice(B,x),houseKept=AS.some(x=>x.k==='house'&&ach(x)!=='sell'),houseSold=AS.some(x=>x.k==='house'&&ach(x)==='sell'),soldN=AS.filter(x=>ach(x)!=='keep').length,vv=AS.find(x=>['truck','rv','car'].includes(x.k)&&ach(x)!=='sell'),vehicle=vv?vv.k:null;let homeRun=0;
 if(soldN>=3&&types.length<5)types.push(rnd()<.5?'raid':'kid');if(houseSold)types.unshift('owners');
 const visits=types.map((t,j)=>({t,d:Math.min(57,5+j*Math.max(9,Math.floor(48/types.length))+R(rnd()*8)),found:rnd()<(soldN>=3?.5:.25),genuine:rnd()<.6,knows:rnd()<.6,shut:rnd()<.6})).sort((x,y)=>x.d-y.d);
 {const fr=rng((seed*2654435761)>>>0),pool=['flood','crowd','hostage','psy'];for(let i=3;i>0;i--){const j=Math.floor(fr()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
   for(const f of pool.slice(0,fr()<.3?3:2)){if(f==='flood')ev.flood=15+Math.floor(fr()*30);else if(f==='psy'){ev.psy=22+Math.floor(fr()*36);if(ev.psy===ev.flood)ev.psy++}else{let fd=f==='crowd'?18+Math.floor(fr()*25):25+Math.floor(fr()*30);while(visits.some(x=>x.d===fd))fd++;visits.push({t:f,d:fd,found:true,genuine:0,knows:0,shut:0})}}visits.sort((x,y)=>x.d-y.d)}
  if(rnd()<.55){let gd=40+R(rnd()*14);while(visits.some(x=>x.d===gd))gd++;visits.push({t:'gang',d:gd,found:true,genuine:0,knows:0,shut:0});visits.sort((x,y)=>x.d-y.d)}
 let decoyUp=!!sh.decoy,fakeUp=!!sh.fake,torn=false;let HX=B.hatches||[];const hStr=h=>h.door==='blast'?3:h.door==='plate'?2:h.lock?1:0;let WKH=HX.reduce((m,h)=>hStr(h)<hStr(m)?h:m,sh),RK=TUNE.raidKill*(HX.length?.5:1);const strength=()=>Math.min(torn?0:hStr(sh),...HX.map(hStr));let tunOpen=!!a.tunK&&!a.tunLock;
 let locked=!!sh.lock&&(!a.tunK||a.tunLock);
 let wsK=Object.keys(B.rooms).find(k=>B.rooms[k].t==='workshop'&&a.reach.has(k)),wsR=wsK?B.rooms[wsK]:null,wr=rng((seed*7919+3)>>>0);let pts=wsR?({some:3000,lots:6000,one:3000,three:6000}[wsR.sup||wsR.mats]||0):0,proj=null,lastMatAsk=-99,matPick=null,wsNo=0;const states=[{d:0,B,a}];
 const runs=[],runAsks=[],trips=[];let femaAll=false;const femaR=rng((seed*31+7)>>>0)();let trapUntil=0,trapAsk=0,trapNo=0;let plug=null,lastRun=-9,lastAsk=-9,lastFix=-9,darkDays=0,coldDays=0,light=a.light,lantD=a.lanterns?21:0,candD=a.candles?30:0,cpol='all',crate=1,warmFix=!!a.blankets,fixRun=null,known=false;
 const isBroken=w=>!!broken[w];
 flags.vehicle=vehicle;let fuelEnd=a.gen?(a.gen.biocide?a.fuelDays:Math.min(a.fuelDays,60)):0;
 const RS=(dec&&dec.rest)||{},rst=(q,d)=>{const r=RS[q.i];if(!r||d<r[0]||(r[1]!=null&&d>=r[1]))return false;if(q.sick||q.ill>=15||q.hurt){q.rsk=r[0];return true}return q.rsk!==r[0]};let dEat=0,dGrow=0,dDrink=0,oilAcc=0;const snap=(d,I,x)=>days.push({d,I,co2,water,food,mess,eatD:dEat,growD:dGrow,drinkD:dDrink,...x,P:P.map(p=>({away:p.away,alive:p.alive,dose:p.dose,rs:{...p.rs},ill:p.ill,sick:p.sick,doomed:p.doomed,hurt:p.hurt,tooth:p.tooth,scurvy:p.scurvy,mo:p.mo,quirk:p.quirk,blue:p.blue,rest:rst(p,d)}))});
 if(!a.ent){P.forEach(p=>{if(p.guest)return;p.alive=false;p.day=0;p.cause='nohatch'});snap(0,0,{});return{a,P,days,log,flags,end:0,B,ev,brk,visits:[],locked,runs:[],breaks:[]}}
 say(1,'The hatch seals.');snap(0,1000,{power:!!a.gen});
 let ventM=1,airM=1;if(HELD.size)say(1,'held','held');if(a.shred){flags.shred=1;say(1,'shock',a.shredDust?'shred':'shredok');if(a.shredDust&&dec){const ad=P.filter(p=>p.alive&&p.role==='adult'&&!p.away);runAsks.push({d:1,t:'shred',spares:spares>0,opts:spares>0?['towels','parts','no']:['towels','no']});const ch=dec['1shred'];if(ch==='towels'){ventM=.35;airM=1-.4*a.shredDust/Math.max(1,a.nOk);say(2,'towels','towels')}else if(ch==='parts'&&spares>0){spares--;ventM=0;say(2,'patched','patched')}}}
 const sev=falloutSev(seed),sDay=safeDay(sev);let surf=0;const upAsks=[];let lastUp=-9;
 for(let d=1;d<=DAYS;d++){dNow=d;dGrow=0;
  const I=radAt(sev,d)+(ev.strike&&d>=ev.strike.d?radAt(ev.strike.sev,d-ev.strike.d+1):0),alive=P.filter(p=>p.alive);if(ev.strike&&d===ev.strike.d)say(d,'strike','strike');if(!alive.length)break;
  {const ak=dec&&dec[d+'amb'];if(ak){const how=dec[d+'ambHow']||({sickfam:'water',tent:'food',chase:'scare',dogchase:'scare'}[ak]||'talk'),hum=P.filter(HUM),ad=hum.filter(q=>q.role==='adult'&&!(q.ill>55)&&!(q.tied&&d<q.tied)&&!rst(q,d)),hp=ad[Math.floor(HR(d,61)*ad.length)]||hum[0];if(hp&&I>15)RD(hp,I*.08,'hatch');const hs=String(how).split(',');if(hs.includes('water'))water=Math.max(0,water-10);if(hs.includes('food'))food=Math.max(0,food-6);if(hs.includes('meds')){if(medUses>0)medUses--}if(how==='scare'&&hp&&HR(d,63)<.15)hp.raidHurt=d;for(const q of hum)q.mo=Math.min(100,(q.mo||0)+(how==='talk'?1:3));log.push({d,t:'ahelp',k:'ahelp',w:ak,how,hp:hp?hp.i:null,hurt:how==='scare'&&hp&&hp.raidHurt===d?hp.i:undefined});const r=HR(d,64);const GX=GIFTS.filter(g=>!String(how).split(',').includes(g)&&!({tent:['food'],sickfam:['meds'],suitcase:['meds','food']}[ak]||[]).includes(g));if(r<(how==='talk'?.1:String(how).includes(',')?.6:.45)){const g=GX[Math.floor(HR(d,65)*GX.length)];giveG(g);log.push({d,t:'gift',k:'gift',g,w:ak,auto:1})}else if(r<(how==='talk'?.4:.75)){const bad=visits.some(x=>x.d>d+6&&(x.t==='raid'||(x.t==='knock'&&!x.genuine)));RET.push({d:d+5+Math.floor(HR(d,66)*8),k:bad&&HR(d,67)<.6?'warn':'gift',g:GX[Math.floor(HR(d,68)*GX.length)],who:ak})}}}
  for(const rt of RET)if(rt.d===d){if(rt.k==='warn'){warnD=d;log.push({d,t:'warn',k:'warn',w:rt.who})}else{giveG(rt.g);log.push({d,t:'thanks',k:'thanks',g:rt.g,w:rt.who})}}
  for(const p of P)if(p.joinAt===d){p.alive=true;p.away=false;p.joined=d;const used=P.filter(q=>q.bed&&!q.dog).length;p.bed=a.beds[used]||null;p.floor=!p.bed;if(!p.dog&&!p.thorne&&I>SAFE&&HR(d,31+p.i)<.5&&d<DAYS-12){p.dose+=130;p.rs.outside=(p.rs.outside||0)+130;p.rsick={fever:d+6+Math.floor(HR(d,32)*4)};log.push({d,t:'rsin',k:'rsin',at:p.i})}}
  if(radOn&&d===rnbD){rnbOn=true;log.push({d,t:'rnb1',k:'rnb1'});for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+6)}
  if(radOn&&rnbOn&&d===rnbD+9){runAsks.push({d,t:'rtrade',ok:food>=25,anti:!a.antibio});const c=dec?dec[d+'rtrade']:'no';if(food>=25&&(c==='parts'||c==='meds')){food-=20;if(c==='parts')spares+=2;else{medkit=true;medUses+=2}log.push({d,t:'rtr',k:'rtr',g:c})}}
  if(radOn&&rnbOn&&d===rnbD+18&&!warnD&&visits.some(x=>x.d>d&&(x.t==='raid'||(x.t==='knock'&&!x.genuine)))){warnD=d;log.push({d,t:'rwarn',k:'rwarn'})}
  if(radOn&&rnbOn&&d===rnbEnd){rnbOn=false;log.push({d,t:'rsilent',k:'rsilent'});for(const q of P)if(q.alive&&!q.dog)q.mo=Math.max(0,(q.mo||0)-4)}
  for(const v of visits)if(v.d===d){
   if((v.t==='raid'||v.t==='crew')&&!v.kit){const banged=visits.some(x=>x.d<d&&(x.out==='bang'||x.out==='held'));if((d>=18||banged)&&rnd()<(banged?.7:.35))v.kit=rnd()<(d>=30||banged?.5:.25)?'boom':'tools'}
   const pw0=(!!a.gen&&(d<=fuelEnd||!!a.gen.solar)&&!isBroken('gen',d)),secOn=pw0||!!sh.secbat;v.sec=secOn;
   const wOn=!!(warnD&&warnD<d&&!warnUsed)&&(v.t==='raid'||(v.t==='knock'&&!v.genuine));if(wOn){v.warned=1;warnUsed=true}const det=!!(((WKH.alarm||sh.cams||sh.motion)&&secOn)||sh.watch||wOn||P.some(p=>(p.dog||p.sleeper)&&p.alive));v.det=det;v.wpn=wpn;v.watch=!!sh.watch;
   const hs=strength(),via=hs>=1&&tunOpen?'tunnel':'hatch',shut=via==='tunnel'?false:hs>=1;v.via=via;if(via==='hatch'&&HX.length&&hStr(WKH)<hStr(sh))v.weak=1;
   const steal=()=>{food*=cache?.85:.6;if(!cache){medkit=false;medUses=0}tools=false;fuelEnd=Math.max(d,fuelEnd-10)};
   const raid=inside=>{if(!inside&&shut){if(v.kit==='tools'&&hs<=1){v.out0='pried';return raid(true)}if(v.kit==='boom'){if(hs<=2){torn=true;v.out0='blown';return raid(true)}return'held'}return'bang'}if(det||inside){if(wpn==='none'&&!P.some(q=>q.army&&q.alive&&!(q.ill>55))){const ad=P.filter(p=>p.alive&&p.role==='adult');if(ad.length){const h=ad[R(rnd()*ad.length)];h.raidHurt=d;v.hurt=h.i}food*=cache?.9:.75;return'fight'}return'flee'}steal();return'robbed'};
   const found=decoyUp?!!v.follow:true;
   if(!found)v.out='miss';
   else if(flags.trapped&&d>flags.trapped&&d<trapUntil&&via==='hatch'&&v.t!=='owners')v.out='miss';
   else if((v.t==='kid'||v.t==='raid')&&sh.flood&&secOn&&rnd()<.6)v.out='lit';
   else if((v.t==='kid'||v.t==='raid')&&fakeUp&&via==='hatch'&&!v.follow)v.out='pit';
   else if(v.t==='owners'){if(runs.some(r=>r.sold&&!r.pal&&r.d<v.d)){v.out='refused';v.angry=1;known=true}else if(v.ask=d<DAYS,CH(v)==='drop'){v.out='dropped'}else if(CH(v)?CH(v)==='yes':sh.policy!=='never'){v.out='gave';water=Math.max(0,water-40);for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+3)}else{v.out='refused';known=true}}
   else if(v.t==='hostage'){v.ask=d<DAYS;v.who=visits.some(x=>x.t==='owners'&&x.d<d&&x.out&&x.out!=='miss')?'owners':'stranger';const ch=CH(v)||(sh.policy==='anyone'?'yes':'no');
     if(ch==='pay'){v.out='ransom';food*=.7;water*=.75}else if(ch==='yes'){v.inv=1;v.out=raid(true);if(ev.fx[0]<(wpn==='none'?RK:RK/2.5)){const ad=P.filter(p=>p.alive&&p.role==='adult'&&!p.guest);if(ad.length){kill(ad[R(ev.fx[4]*ad.length)],d,'raid');v.killed=1}}}else{v.out='shot';for(const q of P)if(q.alive&&!q.dog)q.mo=Math.max(0,(q.mo||0)-22)}}
    else if(v.t==='crowd'){v.ask=d<DAYS;v.canJoin=!P.some(p=>p.guest&&!p.thorne&&!p.stray&&p.joinAt);const ch=CH(v)||'no';
     if(ch==='yes'&&v.canJoin){v.out='join';P.filter(p=>p.guest&&!p.thorne&&!p.stray).forEach(p=>p.joinAt=d+1);if(ev.fx[3]<TUNE.flu){v.flu=1;for(const q of P)if(q.alive&&!q.dog){q.ill+=24;q.src.flu=(q.src.flu||0)+24}}}else if(ch==='share'){v.out='shared';food*=.85;water*=.85;for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+3)}
     else{for(const q of P)if(q.alive&&!q.dog)q.mo=Math.max(0,(q.mo||0)-8);if(!plug)plug={d:d+1,until:d+4,src:'mob'};if(strength()<2||(strength()<3&&ev.fx[1]<TUNE.mob)){v.out='mobbed';steal();if(ev.fx[2]<RK/1.5){const ad=P.filter(p=>p.alive&&p.role==='adult'&&!p.guest);if(ad.length){kill(ad[R(ev.fx[4]*ad.length)],d,'raid');v.killed=1}}}else v.out='camped'}}
    else if(v.t==='kid'){v.ask=1;if(CH(v)==='invite'){const kids=P.some(q=>q.alive&&q.role==='kid'&&!q.guest),jj=P.find(q=>q.stray);if(jj&&!jj.joinAt&&rnd()<.5+(kids?.2:0)){v.out='kidjoin';jj.joinAt=d+1;if(I>15)for(const q of P)if(q.alive&&!q.away&&!q.dog)RD(q,I*.15,'hatch')}else{v.out='weirdos';food=Math.max(0,food-6)}}else if(CH(v)==='drop')v.out='dropped';else if(CH(v)==='yes'){v.out='fed';food=Math.max(0,food-6);for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+4)}else v.out=shut?'bang':det?'caught':'steal'}
   else if(v.t==='raid'&&shut&&!HX.length&&!flags.trapped&&d<DAYS-6&&visits.some(x=>x.t==='raid'&&x.d<d&&['bang','held','refused','lit','pit','scrape'].includes(x.out))){v.out='trap';flags.trapped=d;trapUntil=99;trapAsk=d+3}
    else if(v.t==='raid')v.out=raid(false);
   else if(v.t==='gang'){v.ask=d<DAYS;if(CH(v)==='yes'){v.out='tribute';food*=.62;water*=.7;fuelEnd=Math.max(d,fuelEnd-5);for(const q of P)if(q.alive&&!q.dog)q.mo=Math.max(0,(q.mo||0)-4)}
    else if(hs>=3)v.out='held';
    else{torn=true;v.out0='blown';const ad=P.filter(p=>p.alive&&p.role==='adult'),strong=wpn==='gun'&&P.some(q=>q.army&&q.alive&&!(q.ill>55));
     if(strong||(wpn==='gun'&&rnd()<.45)){v.out='repelled';if(ad.length&&rnd()<.5){const h=ad[R(rnd()*ad.length)];h.raidHurt=d;v.hurt=h.i}}
     else{v.out='sacked';food*=.3;water*=.6;medkit=false;medUses=0;tools=false;fuelEnd=Math.max(d,fuelEnd-15);const hh=ad.slice().sort(()=>0);for(let k=0;k<Math.min(2,hh.length);k++){const h=hh[R(rnd()*hh.length)];h.raidHurt=d;if(k===0)v.hurt=h.i}}}}
   else if(v.t==='crew'){v.ask=1;const inv=CH(v)?CH(v)==='yes':sh.policy==='anyone'||(sh.policy==='code'&&!sh.rotate);if(inv){v.out='deal';flags.thorne=d;const th=P.find(p=>p.thorne);if(th)th.joinAt=d+1;pts+=7000;spares+=2;if(a.gen&&!a.gen.solar){fuelEnd=Math.max(fuelEnd,d)+30;v.fuel=1}for(const q of P)if(q.alive&&!q.dog)q.mo=Math.round((q.mo||0)*.5);if(I>15)for(const q of P)if(q.alive&&!q.away&&!q.dog)RD(q,I*.2,'hatch')}else if(via==='hatch'&&hs>=2&&!(v.kit==='boom'&&hs===2))v.out=v.kit==='boom'?'held':'bang';else{v.forced=1;if(via==='hatch'&&hs===2){torn=true;v.out0='blown'}v.out=via==='tunnel'?raid(false):raid(true)}}
   else if(v.t==='dozer'){if(sh.blocks)v.out='blocked';else if(P.some(p=>p.handy&&p.alive&&!(p.ill>55))&&v.shut)v.out='shutoff';
    else{v.flat=decoyUp||fakeUp;decoyUp=false;fakeUp=false;const cave=Object.keys(B.rooms).find(k=>a.reach.has(k)&&unkey(k)[0]===1&&(!B.rooms[k].roof||B.rooms[k].roof==='none'));
     if(cave){v.cave=cave;const vic=P.filter(p=>p.alive&&!p.dog);if(vic.length){const h=vic[R(rnd()*vic.length)];h.raidHurt=d;v.caveHurt=h.i}}
     if(hs>=2)v.out='scrape';else{torn=true;v.out='torn';v.after=raid(true)}}}
   else{v.ask=1;v.sickLook=(d%3)!==0;if(CH(v)==='drop'){v.out='dropped'}else{const ok=CH(v)?CH(v)==='yes':sh.policy==='anyone'||(sh.policy==='code'&&v.genuine&&v.knows);if(!ok)v.out='refused';else if(v.genuine){v.out='join';P.filter(p=>p.guest&&!p.thorne&&!p.stray).forEach(p=>p.joinAt=d+1)}else{v.inv=1;v.out=raid(true)}}}
   if(v.out0&&v.out!=='torn'){v.after=v.out;v.out=v.out0}
   if(v.out==='dropped'){food=Math.max(0,food-6);water=Math.max(0,water-20)}
   {const helped=['gave','fed','shared','dropped','ransom','join','kidjoin'].includes(v.out)||(v.t==='hostage'&&CH(v)==='yes'&&['flee','repelled'].includes(v.out));if(helped&&d<DAYS-2){const r=HR(d,1),g=GIFTS[Math.floor(HR(d,2)*4)];let kept=false;
    if(r<.15){giveG(g);v.gift=g;log.push({d,t:'gift',k:'gift',g,w:v.t,auto:1})}
    else if(r<.5&&!['join','kidjoin'].includes(v.out)){runAsks.push({d,t:'gift',g,w:v.t});const c=dec?dec[d+'gift']:'take';if(c==='take'){giveG(g);v.gift=g;log.push({d,t:'gift',k:'gift',g,w:v.t})}else if(c==='keep'){kept=true;for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+4);log.push({d,t:'keep',k:'keep',g,w:v.t})}}
    if(HR(d,3)<(kept?.55:.28)){const bad=visits.some(x=>x.d>d+6&&(x.t==='raid'||(x.t==='knock'&&!x.genuine)));RET.push({d:d+6+Math.floor(HR(d,4)*8),k:bad&&HR(d,5)<.6?'warn':'gift',g:GIFTS[Math.floor(HR(d,6)*4)],who:v.t})}}}
   {const inn=v.out==='join'||v.inv,opened=inn;if(opened&&I>SAFE){const dz=I*.5*(a.airR&&a.airR.decon?.15:1);for(const p of P)if(p.alive&&!p.away&&!p.dog)RD(p,dz,'hatch');v.dust=Math.round(dz)}}
   if(v.ask&&CH(v)){const ad=P.filter(p=>p.alive&&!p.dog&&p.role!=='kid'&&!p.away);if(ad.length>=2){const ch=CH(v),kids=P.some(p=>p.alive&&p.role==='kid');let q,line;
     if(ch==='yes'){q=ad.slice().sort((x,y)=>(x.res||3)-(y.res||3))[0];line=v.out==='join'||v.inv?(kids?'our kids breathe that dust!':'you just let the fallout in.'):v.t==='crew'||v.t==='gang'?'we just paid them to come back.':'that was ours. what if we run short?';q.mo=Math.max(0,q.mo-5)}
     else if(ch==='no'){q=ad.find(p=>p.nurse||p.cheer)||ad.slice().sort((x,y)=>(y.res||3)-(x.res||3))[0];line=v.t==='hostage'?'she died because of us.':v.t==='crew'||v.t==='gang'?'what if they come back angrier?':'we could have helped them.';q.mo=Math.max(0,q.mo-6)}
     else{q=ad[0];line='it\u2019s all we can spare.'}
     v.arg={i:q.i,line}}}
   if(['refused','bang','held'].includes(v.out)&&['knock','crew','raid','gang'].includes(v.t)&&!plug&&rnd()<.35)plug={d:d+1,until:d+3,src:v.t};
   if(v.out==='caught')food-=4;if(v.out==='steal')food-=15;food=Math.max(0,food);
   say(d,v.t+':'+v.out+(v.after?'/'+v.after:''),'visit')}
  {const w=dec&&dec[d+'svc'];if(w&&spares>0&&!broken[w]){spares--;for(const b of brks)if(b.what===w&&b.d>=d)b.d=d+24+R(rnd()*12);brks.sort((x,y)=>x.d-y.d);log.push({d,t:'svc',k:'svc',w,left:spares})}}
  for(const b of brks)if(b.d===d&&!broken[b.what]){broken[b.what]={d,fixAt:null};flags.brk=flags.brk||b.what;log.push({d,t:'break',k:'break',w:b.what});if(spares>0){runAsks.push({d,t:'brk',w:b.what,left:spares});if(dec&&dec[d+'brk']==='leave')broken[b.what].hold=true}}
  {const hOK=P.some(p=>p.handy&&p.alive);for(const w in broken){const b=broken[w];if(b.hold&&dec&&dec[d+'fix:'+w]&&spares>0)b.hold=false;if(b.hold&&b.fixAt==null)continue;if(b.fixAt!=null&&d>=b.fixAt){const fx=P.find(p=>p.handy&&p.alive&&!p.away);log.push({d,t:'fixed',k:'fixed',w,how:b.how,left:b.left,at:b.how==='rig'&&fx?fx.i:undefined});delete broken[w];continue}if(b.fixAt==null){if(spares>0){spares--;b.left=spares;b.fixAt=d+1;b.how='parts'}else if(MECH.has(w)&&(tools||hOK)){b.fixAt=d+4;b.how='rig'}}}}
  const power=!!a.gen&&(d<=fuelEnd||!!a.gen.solar)&&!isBroken('gen',d)&&!flags.coSave;
  if(a.gen&&!a.gen.solar&&!flags.fuelLow&&d===fuelEnd-4&&fuelEnd<DAYS){flags.fuelLow=d;say(d,'fuellow','fuellow')}
   if(a.gen&&!a.gen.solar&&d===fuelEnd+1){flags.fuelOut=d;flags.bug=!a.gen.biocide&&a.fuelDays>15;say(d,'power','fuel')}
  if(power&&!a.exhaust){if(a.codet&&!flags.coSave){flags.coSave=d;say(d,'cosave','cosave')}else if(!a.codet){flags.co=d;say(d,'co','co');alive.forEach(p=>kill(p,d,'co'));snap(d,I,{power});break}}
  if(plug&&d===plug.d&&dec){const ad0=P.filter(p=>p.alive&&p.role==='adult'&&!p.away),okA=ad0.filter(p=>!p.sick),ad=okA.length?okA:ad0;if(ad.length){runAsks.push({d,t:'plug',who:ad.slice(0,3).map(p=>p.i),rad:geiger?geigerTxt(I):null,sick:!okA.length});const ch=dec[d+'plug'];if(ch!=null&&ch!=='no'&&P[+ch]){plug.until=d;plug.who=+ch;plug.now=1}else if(ch==='no')plug.until=d+4}}
  const plugged=plug&&d>=plug.d&&d<plug.until;if(plug&&d===plug.d)log.push({d,t:'plug',k:'plug'});
  if(plug&&d===plug.until){const ad=P.filter(p=>p.alive&&p.role==='adult'&&!p.away);if(ad.length){const q=plug.who!=null&&P[plug.who].alive?P[plug.who]:ad[R(rnd()*ad.length)];const sv=takeSuit(d);RD(q,I*.6*SF(sv),'outside');trips.push({d,i:q.i,t0:plug.now?.17:.1,suit:sv});
   if(dec&&!plug.amb&&d<DAYS-3&&rnd()<.4){const army=P.some(z=>z.army&&z.alive&&!z.away&&z!==q),fg=wpn==='gun'||army;runAsks.push({d,t:'ambush',p:q.i,fight:fg});const ch=dec[d+'ambush']||'open',MS=txt=>breaks.push({d,kind:'msg',txt});
    if(ch==='open'){food*=cache?.85:.6;if(!cache){medkit=false;medUses=0}spares=Math.floor(spares/2);if(a.gen&&!a.gen.solar)fuelEnd=Math.max(d,fuelEnd-10);for(const z of P)if(z.alive&&!z.dog)z.mo=Math.max(0,z.mo-8);MS(`You open the hatch. They strip the pantry and the storage room while ${q.name} sits tied up by the ladder. Then they\u2019re gone`)}
    else if(ch==='fight'&&fg){if(rnd()<.55)MS(`A shot from the hatch sends them running. ${q.name} scrambles back down the ladder, shaking`);else{q.raidHurt=d;MS(`It turns into a brawl at the top of the ladder. They run, but ${q.name} is cut badly`)}}
    else{if(rnd()<.55){kill(q,d,'raid');MS(`You keep the hatch shut. After a long minute, there\u2019s a scream, and then nothing`)}else{q.raidHurt=d;MS(`You keep the hatch shut. They beat ${q.name} and throw them down the shaft. They\u2019re alive`)}for(const z of P)if(z.alive&&!z.dog)z.mo=Math.max(0,z.mo-10)}}
   else{log.push({d,t:'unplug',k:'unplug',at:q.i});if(['raid','gang','mob'].includes(plug.src)&&!flags.trapped){flags.note=d;if(d<DAYS-10&&!visits.some(x=>x.t==='raid'&&x.d>d))visits.push({t:'raid',d:d+5+R(rnd()*4),found:true,follow:1,genuine:0,knows:0,shut:0})}}}plug=null}
  const crk=Math.min(a.crank-(isBroken('crank',d)?1:0),alive.filter(p=>(p.role==='adult'||(p.role==='kid'&&!p.baby))&&!p.blue&&!p.away).reduce((t,p)=>t+(p.role==='kid'?.4:p.teen?.6:1),0));const need=alive.reduce((s,p)=>s+p.w,0),capOn=a.capAt(power&&!isBroken('fan',d),crk);let cap=a.part&&power?(capOn+a.capAt(false,crk))/2:capOn;if(plugged)cap*=a.vents.filter(v=>v.ok).length>1?.5:.1;cap*=airM;
  const nurseOK=P.some(q=>q.nurse&&q.alive),cookOK=P.some(q=>q.cook&&q.alive);
  if(need>cap){co2+=36*(need-cap)/need;if(co2>=50&&!flags.head){flags.head=d;say(d,'air','co2')}}else co2=Math.max(0,co2-50);
  if(co2>=100){alive.forEach(p=>kill(p,d,'co2'));snap(d,I,{power});break}
  const wellOk=a.well&&!isBroken('well',d);
  dDrink=4*need;if(!wellOk){water-=4*need;if(water<0){water=0;thirst++;if(!flags.dry){flags.dry=d;say(d,'dry','water')}}else thirst=0}else thirst=0;
  const dirty0=wellOk&&(!a.filtered||isBroken('wfilter'))&&((a.wellType==='shallow'&&!a.wellSeal&&d>=5)||(!!flags.stormWell&&d>flags.stormWell));if(!wpD&&(dirty0||(wpDay&&d===wpDay&&(water>0||wellOk)))){wpD=d;wpSrc=dirty0?'well':'vent';wpAsk=d+(geiger?0:6)}if(wpFix&&d===wpFix)log.push({d,t:'wpfix',k:'wpfix'});const dirty=!!wpD&&d>=wpD&&!(wpFix&&d>=wpFix)&&(dirty0||wpSrc==='vent');
  if(dirty&&!flags.dirty){flags.dirty=d;say(d,'dirty',wpSrc==='vent'?'dirtyv':'dirty')}
  if(wpAsk&&d===wpAsk&&!wpFix&&dirty){runAsks.push({d,t:'wpois',src:wpSrc,geiger,n:wpN});const c=dec?dec[d+'wpois']:'dirt';if(c==='dirt'){wpFix=d+2;flags.dirtF=d}else if(c==='boil'){log.push({d,t:'boil',k:'boil'});if(wpN<1){wpN++;wpAsk=d+4}}}
  const septic=wellOk&&!a.filtered&&a.sepD<=1&&d>=10;
  if(septic&&!flags.sep){flags.sep=d;say(d,'sep','sep')}
  // sanitation
  const fl=a.bath&&a.bath.flush;let san=0;
  const over=Math.max(0,alive.filter(p=>!p.dog).length-4*a.nBaths);if(a.bath&&over&&d>=3)san+=.6*over;
  if(!a.bath){if(d>=4)san+=4}
  else if(fl==='bucket'){if(d>=8)san+=1}
  else if(fl==='gravity'&&a.bathL!==1){if(d>=3)san+=4}
  else if(fl==='ejector'&&!(power&&!isBroken('ejector',d))){bad++;if(bad>=3)san+=4}
  if(a.bath&&a.bath.shower)san*=.5;
  tpD=Math.max(0,tpD-1);const tpOut=tpD<=0;if(tpOut&&d>=3)san+=.7;
  if(!a.pad&&d>=2&&P.some(p=>p.dog&&p.alive)){san+=.7;mess=Math.min(40,mess+1)}
  // cold, scurvy, food
  const kc=a.kitchen,pellet=kc&&kc.cook==='pellet',burn=(a.heat==='stove'?1:0)+(pellet?.5:0);if(burn){wood=Math.max(0,wood-burn);if(wood<=0&&!flags.noWood){flags.noWood=d;say(d,'nowood','nowood')}}
   const hotMeal=kc&&((kc.cook==='electric'||kc.cook==='hotplate')&&power||(pellet&&wood>0));kFood=(kc?.95:1)*(hotMeal?(kc.cook==='hotplate'?.96:.93):1)*(kc&&kc.fridge&&power?.96:1);kMood=(kc?.25:0)+(hotMeal?.3:0)+(kc&&kc.micro&&power?.1:0);
   const heated=(a.heat==='stove'&&wood>0)||(a.heat==='electric'&&power&&!a.part);const cold=!heated&&!warmFix&&d>=7;if(dec&&dec[d+'cand'])cpol=dec[d+'cand'];crate=cpol==='ration'?.35:.6+.15*P.filter(HUM).length;if(!power){if(lantD>0){light='lanterns';lantD--}else if(candD>0){light='candles';candD=Math.max(0,candD-crate)}else light='none'}else light=lantD>0?'lanterns':candD>0?'candles':'none';if(!power&&light==='none'&&!(a.batteries&&d<=42))darkDays++;else darkDays=0;if(cold)coldDays++;else coldDays=0;
  if(cold&&!flags.cold){flags.cold=d;say(d,'cold','cold')}
  const stoveCO=a.heat==='stove'&&((!a.codet&&d===12)||(broken.codet&&d===broken.codet.d+1));if(broken.filter)for(const p of P)if(p.alive&&!p.away)RD(p,I*.12,'filter');
  if(a.aqua&&!fishDead){if(!power)noPow++;else noPow=0;if(noPow>=3){fishDead=true;flags.fishdie=d;log.push({d,t:'fishdie',k:'fishdie'})}}const growing=a.grow&&power&&d>=(a.seeds?14:21);if(a.growOil&&a.gen&&a.gen.bio&&!a.gen.solar){const g=a.gen,m=(g.battery?2:1)*(g.sched==='six'?3:1);if(power)oilAcc+=a.growOil*m;if(d>=(a.seeds?14:21)&&oilAcc>0){fuelEnd=Math.max(fuelEnd,d-1)+oilAcc;oilAcc=0;if(!flags.bio){flags.bio=d;say(d,'bio','bio')}}}if(growing){dGrow=2*(a.grow+(fishDead?0:.6*a.aqua))*(a.seeds?1.6:1)*(a.part?.5:1)*(P.some(q=>q.green&&q.alive&&!q.away)?1.4:1);food+=dGrow;if(!flags.crop){flags.crop=d;say(d,'crop','crop');for(const q of P)if(q.alive&&!q.dog)q.mo=Math.min(100,(q.mo||0)+6)}}
  const scurvy=!a.vitc&&!(a.grow&&power&&d>=21)&&d>=30;
  if(scurvy&&!flags.scurvy){flags.scurvy=d;say(d,'scurvy','scurvy')}
  if(d===ev.storm){flags.storm=d;say(d,'storm','storm');const dry=a.drain==='gravel'||(a.drain==='sump'&&power);flags.flooded=dry?[]:Object.keys(B.rooms).filter(k=>a.reach.has(k)&&unkey(k)[0]>=4);
   for(const k of flags.flooded){const t=B.rooms[k].t;if(t==='pantry')food*=.7;if(t==='storage')food*=.85;if(t==='water')water*=.5;if(t==='gen')fuelEnd=Math.min(fuelEnd,d);if(t==='bunk')flags.wetBeds=d}
   if(a.well&&!a.wellSeal&&!a.filtered)flags.stormWell=d}
  if(ev.med&&d===ev.med.d){const p=P[ev.med.p];if(p.alive&&!p.away){const nurse=P.some(q=>q.nurse&&q.alive&&q!==p),esc=alive.find(q=>q.role==='adult'&&q!==p&&!q.away);let ch='treat';if(dec){const rdy=suitReady.filter(x=>x<=d).length;runAsks.push({d,t:'med',p:p.i,kind:ev.med.kind,kit:!!medkit,abx:!!a.antibio,nurse,esc:esc?esc.i:null,rad:geiger?geigerTxt(I):null,ready:rdy,nS:nSuits,next:nSuits?Math.min(...suitReady):null});ch=dec[d+'med']||'treat'}
    let ok;if(['go','goP','goE','wait'].includes(ch)&&esc){const wt=ch==='wait'?Math.max(0,Math.min(...suitReady)-d):0,dz=Math.max(0,I/SAFE-1)*30;let sp,se;if(ch==='wait'){suitReady.sort((x,y)=>x-y);sp=se=true;suitReady[0]=d+wt+3;if(suitReady.length>1)suitReady[1]=Math.max(suitReady[1],d+wt)+3}else if(ch==='goP'){sp=takeSuit(d);se=false}else if(ch==='goE'){se=takeSuit(d);sp=false}else{sp=takeSuit(d);se=takeSuit(d)}ok=ev.med.roll<TUNE.doctor-.2*wt;RD(p,dz*(sp===2?.7:sp?.3:1),'outside');RD(esc,dz*(se===2?.7:se?.3:1),'outside');trips.push({d:d+wt,i:p.i,t0:wt?.1:.06,med:1},{d:d+wt,i:esc.i,t0:wt?.1:.06,med:1});ev.med.wait=wt;if(ev.med.roll2<(I>80?.3:I>25?.15:.05))ev.med.escDie=d+1}
    else{ok=ev.med.roll<Math.min(.9,TUNE.treat+(medkit?.25:0)+(a.antibio?.15:0)+(nurse?.3:0));if(medkit)kitUse()}
    ev.med.ok=ok;ev.med.ch=ch;p.ill+=30;p.src[ev.med.kind]=(p.src[ev.med.kind]||0)+30;if(!ok)ev.med.dieAt=d+2+(ev.med.wait||0)}}
   if(ev.med&&ev.med.dieAt===d&&P[ev.med.p].alive)kill(P[ev.med.p],d,ev.med.kind);
   if(ev.med&&ev.med.escDie===d){const q=alive.find(q=>q.role==='adult'&&q.i!==ev.med.p&&!q.away);if(q)kill(q,d,'raid')}
   if(ev.med&&ev.med.ok&&d===ev.med.d+3&&P[ev.med.p].alive)say(d,'medok','medok',ev.med.p);
   {const fsd=dec&&dec[d+'femaSend'];if(fsd&&!femaAll){const ids=String(fsd).split(',').map(Number),hum=P.filter(q=>q.alive&&!q.away&&!q.dog&&!q.leaveAt),go=hum.filter(q=>ids.includes(q.i)),adl=hum.filter(q=>!q.baby);if(go.length){if(adl.every(q=>go.includes(q)))for(const q of hum)if(q.baby&&!go.includes(q))go.push(q);const NM=a=>a.map(q=>q.name).join(a.length>2?', ':' and ').replace(/, ([^,]*)$/,' and $1'),gn=go.filter(q=>!q.baby),st=hum.filter(q=>!go.includes(q));if(!st.length){femaAll=true;flags.femaAll=d;breaks.push({d,kind:'msg',fema:1,txt:`${NM(gn)} climb up into the truck. The hatch clangs shut behind you`})}else{for(const q of go){q.fema=d;q.away=true}breaks.push({d,kind:'msg',fema:1,txt:`${NM(gn)} climb${gn.length>1?'':'s'} up the ladder and into the truck. ${NM(st)} stay${st.length>1?'':'s'} below`});for(const q of st)q.mo=Math.max(0,q.mo-4)}log.push({d,t:'femago',k:'femago'})}}}
   if(d===Math.max(35,Math.floor(sDay*(.6+.2*femaR)))&&d<DAYS){const hum=P.filter(q=>q.alive&&!q.away&&!q.dog&&!q.leaveAt),why=q=>q.mo<25?'done':coldDays>=3?'cold':hunger>0?'hungry':(q.sick||q.ill>40)?'sick':null;
    if(hum.length){const go=hum.filter(q=>!q.baby&&why(q)),goI=new Set(go.map(q=>q.i));for(const q of hum)if(q.baby&&hum.filter(z=>!z.baby).every(z=>goI.has(z.i)))go.push(q);const stay=hum.filter(q=>!go.includes(q));
     const ask={d,t:'fema',go:go.map(q=>[q.i,q.baby?'baby':why(q)]),stay:stay.map(q=>q.i)};runAsks.push(ask);log.push({d,t:'fema',k:'fema'});
     const ch=stay.length?(dec?(dec[d+'fema']||'stay'):'stay'):'all';
     ask.ch=ch;if(!stay.length)ask.quiet=1;const NM=a=>a.map(q=>q.name).join(a.length>2?', ':' and ').replace(/, ([^,]*)$/,' and $1');if(ch==='all'){femaAll=true;flags.femaAll=d;if(!stay.length||(dec&&dec[d+'fema']))breaks.push({d,kind:'msg',fema:1,txt:stay.length?'Everyone climbs up into the FEMA truck. The hatch clangs shut behind you':`Nobody wants to stay. ${NM(hum)} climb up into the FEMA truck`})}else{for(const q of go){q.fema=d;q.away=true}if(go.length&&dec&&dec[d+'fema'])breaks.push({d,kind:'msg',fema:1,txt:`${NM(go.filter(q=>!q.baby))} climb${go.filter(q=>!q.baby).length>1?'':'s'} up the ladder and into the FEMA truck. ${NM(stay)} stay${stay.length>1?'':'s'} below`})}
     if(ch!=='all')for(const q of stay)q.mo=Math.max(0,q.mo-(go.length?6:0))}}
   if(d===ev.psy){const hm=P.filter(q=>q.alive&&!q.away&&!q.dog&&!q.baby&&!q.leaveAt&&(q.role!=='kid'||q.teen));if(hm.length&&alive.length>1){const p=hm[R(rnd()*hm.length)],helper=P.find(q=>q.alive&&!q.away&&q!==p&&(q.nurse||q.cheer));
    runAsks.push({d,t:'psy',p:p.i,helper:helper?helper.i:null});const ch=dec?(dec[d+'psy']||'restrain'):'restrain';const hum=P.filter(q=>q.alive&&!q.dog&&!q.away&&q!==p);
    if(ch==='talk'){const by=helper||hum.find(q=>q.role!=='kid')||hum[0];if(by&&rnd()<.42+(helper?.3:0)+(p.mo||50)/300){p.mo=Math.max(p.mo,50);breaks.push({d,i:p.i,kind:'psyok',by:by.i})}else{breaks.push({d,i:p.i,kind:'psybolt',by:by?by.i:null});p.leaveAt=d+2;p.snapD=d;p.bolt=1;if(I>15)for(const q of hum)RD(q,I*.25,'hatch')}}
    else if(ch==='leave'){breaks.push({d,i:p.i,kind:'psygo'});p.leaveAt=d+1;p.snapD=d;for(const q of hum)q.mo=Math.max(0,q.mo-10);if(I>15)for(const q of hum)RD(q,I*.1,'hatch')}
    else{breaks.push({d,i:p.i,kind:'psytie'});p.tied=d+6;p.mo=Math.min(p.mo,30);for(const q of hum)q.mo=Math.max(0,q.mo-(q.role==='kid'?12:7))}}}
   {const mv=ev.mini.find(x=>x.d===d);if(mv&&dec!==undefined){const hm=P.filter(HUM),able=hm.filter(q=>q.role==='adult'&&!q.thorne&&!(q.ill>55)&&!(q.tied&&d<q.tied)).sort((x,y)=>(y.scav?2:0)+(y.handy?1:0)-((x.scav?2:0)+(x.handy?1:0))),MSG=(dd,txt)=>breaks.push({d:dd,kind:'msg',txt}),mood=(qs,v)=>{for(const q of qs)q.mo=Math.max(0,Math.min(100,(q.mo||0)+v))},outD=q=>{const sv=takeSuit(d);trips.push({d,i:q.i,t0:.06,suit:sv});RD(q,I*1.8*SF(sv)*(geiger?.6:1),'outside')},rdy=suitReady.filter(x=>x<=d).length,nxt=nSuits?Math.min(...suitReady):null;
    const t=mv.t,ch=dec?(dec[d+t]||mv.def):mv.def;if(ch==='later'&&nxt!=null&&nxt>d){let nd=nxt;while(ev.mini.some(x=>x.d===nd))nd++;ev.mini.push({...mv,d:nd});MSG(d,'You wait for a clean suit')}else if(hm.length>=2&&alive.length>=2){
    if(t==='preg'){const w=P.find(q=>q.i===mv.p);if(w&&w.alive&&!w.away){runAsks.push({d,t,p:w.i,who:able.filter(q=>q!==w).slice(0,2).map(q=>q.i),ready:rdy,nS:nSuits,next:nxt});const preg=rnd()<.45;if(preg)flags.preg=w.i+1;
     if(ch!=='wait'&&P[+ch]&&P[+ch].alive){const r=P[+ch];outD(r);MSG(d,`${r.name} goes out for a test and vitamins`);MSG(d+2,preg?`It\u2019s positive. ${w.name} is pregnant. Nobody knows whether to cry or cheer, so they do both`:`It\u2019s negative. ${w.name} laughs for the first time in weeks`);mood([w],preg?5:15);mood(hm,4)}
     else{mood([w],-12);MSG(d,`${w.name} decides to wait. She barely sleeps`);MSG(d+9,preg?`${w.name} is sure now. She\u2019s pregnant. Everyone is very gentle with her`:`False alarm. Stress, ${w.name} says. Just stress`);if(!preg)mood([w],10)}}}
    else if(t==='radio'){runAsks.push({d,t,who:able.slice(0,2).map(q=>q.i),spares:spares>0,ready:rdy,nS:nSuits,next:nxt});
     if(ch!=='talk'&&ch!=='off'&&P[+ch]&&P[+ch].alive&&spares>0){const r=P[+ch];spares--;outD(r);MSG(d,`${r.name} hikes two miles with a spare filter`);MSG(d+7,'The radio family left a crate at your hatch: canned peaches, rice, and a note that just says THANK YOU');food+=need*6;mood(hm,8)}
     else if(ch==='talk'){if(rnd()<.55){MSG(d+1,'Late that night the radio crackles: they got the filter working. Everyone cheers');mood(hm,6)}else{MSG(d+1,'You talk them through it for hours. Then the radio goes quiet, and stays quiet');mood(hm,-6)}}
     else{MSG(d,'You switch the radio off. Nobody says anything for a long time');mood(hm,-5)}}
    else if(t==='cans'){const cook=hm.find(q=>q.cook);runAsks.push({d,t,cook:cook?cook.i:null});
     if(ch==='toss'){food*=.85;MSG(d,'You throw out every bulging can. The pantry looks a lot emptier')}
     else if(ch==='cook'&&cook){food*=.94;MSG(d,`${cook.name} sniffs every can and tosses the bad ones. Nobody gets sick`)}
     else{if(rnd()<.55){for(const q of hm){q.ill=(q.ill||0)+20;q.src.dys=(q.src.dys||0)+20}MSG(d+1,'Everyone who ate the bad cans is sick for days. The bathroom line never ends')}else MSG(d+1,'Everyone eats the bulging cans. Nobody gets sick. Lucky')}}
    else if(t==='dog'){const dg=P.find(q=>q.dog&&q.alive&&!q.away);if(dg){runAsks.push({d,t,who:able.slice(0,2).map(q=>q.i),dog:dg.i,ready:rdy,nS:nSuits,next:nxt});const kids=hm.filter(q=>q.role==='kid');
     if(ch!=='wait'&&ch!=='let'&&P[+ch]&&P[+ch].alive){const r=P[+ch];outD(r);dg.away=true;RD(dg,I*1.5,'outside');if(rnd()<.8){dg.backAt=d+1;MSG(d,`${r.name} finds ${dg.name} two streets over and carries him home`)}else{MSG(d,`${r.name} searches until dark. No sign of ${dg.name}`);mood(hm,-10)}}
     else if(ch==='wait'){dg.away=true;RD(dg,I*3,'outside');if(rnd()<.7){dg.backAt=d+2;MSG(d+2,`Two days later, scratching at the hatch. ${dg.name} came home!`);if(I>15&&rnd()<Math.min(.8,.25+I/200)){dg.sick=true;dg.ill=(dg.ill||0)+35;if(dg.src)dg.src.rad=(dg.src.rad||0)+35;MSG(d+4,`${dg.name} won\u2019t eat and keeps throwing up. Radiation sickness from his days outside`)}}else{MSG(d+3,`${dg.name} never comes back`);mood(hm,-10);mood(kids,-10)}}
     else{dg.away=true;MSG(d,`You let ${dg.name} go. The kids cry themselves to sleep`);mood(hm,-12);mood(kids,-12)}}}
    else if(t==='theft'){const sus=hm.filter(q=>q.role!=='kid'||q.teen).slice(0,6);const hoard=hm.find(q=>q.quirk==='hoard'),cul=hoard||hm[R(rnd()*hm.length)],pick=[cul,...sus.filter(q=>q!==cul)].sort((x,y)=>((x.i*7+d)%5)-((y.i*7+d)%5)).slice(0,3);food=Math.max(0,food-4);runAsks.push({d,t,sus:pick.map(q=>q.i)});
     if(String(ch).startsWith('acc')){const ac=P[+String(ch).slice(3)];if(ac===cul){MSG(d,`${ac.name} breaks down and admits it. The food stops disappearing`);mood([ac],-10);mood(hm.filter(q=>q!==ac),3)}else{MSG(d,`${ac.name} didn\u2019t do it, and says so loudly. The food keeps disappearing`);mood([ac],-15);mood(hm,-5);food=Math.max(0,food-8)}}
     else if(ch==='watch'){MSG(d+2,`The night watch catches ${cul.name} with a can of peaches at 3am`);mood(hm,-3);mood([cul],-8)}
     else{MSG(d,'You padlock the pantry. Nobody likes asking for the key');mood(hm,-4)}}
    else if(t==='party'){const k=hm.filter(q=>q.role==='kid'&&!q.baby),bd=k.length?k[R(rnd()*k.length)]:null;runAsks.push({d,t,kid:bd?bd.i:null});
     if(ch==='yes'){food=Math.max(0,food-need*1.5);mood(hm,15);MSG(d,bd?`Canned frosting, a candle, and everyone singing. ${bd.name} will remember this one forever`:'Extra rations, the radio on, someone dancing badly. For one night it feels normal')}
     else{mood(hm,-5);MSG(d,bd?`You skip ${bd.name}\u2019s birthday. ${bd.name} says it\u2019s fine. It isn\u2019t`:'Nobody mentions the holiday. Everybody thinks about it')}}
    else if(t==='pills'){const e=P.find(q=>q.i===mv.p);if(e&&e.alive&&!e.away&&medkit){runAsks.push({d,t,p:e.i,who:able.slice(0,2).map(q=>q.i),ready:rdy,nS:nSuits,next:nxt});
     if(ch!=='ration'&&P[+ch]&&P[+ch].alive){const r=P[+ch];outD(r);if(rnd()<.7)MSG(d,`${r.name} gets into the pharmacy through a broken window. ${e.name} has pills for months`);else{flags.pillsOut=d+1;MSG(d,`${r.name} finds the pharmacy already stripped bare`)}}
     else{flags.pillsOut=d+4;flags.ration=1;MSG(d,`${e.name} starts taking half doses. She says she feels fine`)}}}}}}
   if(flags.thorne&&!flags.thorneGone&&d>flags.thorne+1&&I<=SAFE){const th=P.find(q=>q.thorne&&q.alive&&!q.away);if(th){th.away=true;th.gone=d;flags.thorneGone=d;breaks.push({d,kind:'msg',txt:'A helicopter lands in the street. Mr. Thorne climbs up the ladder and leaves without a word'});for(const q of P)if(q.alive&&!q.dog&&!q.away)q.mo=Math.min(100,(q.mo||0)+10)}}
   if(flags.thorne&&d===flags.thorne+5){const th=P.find(q=>q.thorne&&q.alive&&!q.away);if(th){runAsks.push({d,t:'bribe'});const ch=dec?(dec[d+'bribe']||'no'):'no';if(ch==='yes'){pts+=1500;for(const q of P)if(q.alive&&!q.dog&&!q.away&&q!==th)q.mo=Math.max(0,q.mo-6);breaks.push({d,kind:'msg',txt:'Thorne gets the best bunk to himself. Everyone else squeezes in'})}else{th.mo=Math.max(0,th.mo-20);breaks.push({d,kind:'msg',txt:'Thorne sulks for days. Nobody minds'})}}}
   if(trapAsk===d&&trapUntil>d){const ab=P.filter(q=>q.alive&&!q.away&&q.role==='adult'&&!q.thorne&&!(q.ill>55)),tun=!!a.tunK&&ab.length>=2;runAsks.push({d,t:'trap',tun,who:ab.slice(0,2).map(q=>q.i),jack:trapNo>=1&&ab.length>=2,n:trapNo});const ch=dec?(dec[d+'trap']||'no'):'pay',MS=(dd,txt)=>breaks.push({d:dd,kind:'msg',txt});
    if(ch==='pay'){flags.trapHow='pay';food*=.5;if(a.gen&&!a.gen.solar)fuelEnd=d+Math.max(0,(fuelEnd-d)/2);spares=Math.floor(spares/2);medUses=Math.floor(medUses/2);medkit=medUses>0;pts=Math.floor(pts/2);trapUntil=d+1;MS(d,'You pass up half of everything. They chain the wreck to their truck and drag it off the hatch')}
    else if(ch==='tunnel'&&tun){flags.trapHow='tunnel';const two=ab.slice(0,2);for(const q of two){const sv=takeSuit(d);trips.push({d,i:q.i,t0:.06,suit:sv});RD(q,I*1.8*SF(sv),'outside')}if(rnd()<.35){two[0].raidHurt=d;MS(d,`${two[0].name} and ${two[1].name} crawl out the escape tunnel and shove the wreck off. One of the looters was watching. ${two[0].name} got hurt in the scuffle`)}else MS(d,`${two[0].name} and ${two[1].name} crawl out the escape tunnel and lever the wreck off the hatch. Nobody saw them`);trapUntil=d+1}
    else if(ch==='jack'&&ab.length>=2){flags.trapHow='jack';trapUntil=d+4;for(const q of ab.slice(0,2))q.ill=(q.ill||0)+8;MS(d,'With a car jack and the ladder for leverage, it takes four days of shoving to tip the wreck off the hatch');}
    else{trapNo++;trapAsk=d+5;for(const q of P)if(q.alive&&!q.dog&&!q.away)q.mo=Math.max(0,q.mo-6);MS(d,'You refuse. They laugh and say they\u2019ll be back in a few days')}}
   if(trapUntil&&d>=trapUntil&&flags.trapped&&!flags.untrapped){flags.untrapped=d}
   const trapped=flags.trapped&&d>=flags.trapped&&d<trapUntil;if(trapped)for(const q of P)if(q.alive&&!q.dog&&!q.away)q.mo=Math.max(0,q.mo-.4);
   for(const p of P)if(p.backAt===d&&p.alive){p.away=false;p.backAt=null}
   for(const p of P)if(p.snapD!=null&&d>p.snapD&&p.alive)p.away=true;
   {const PRESENT=q=>q&&HUM(q)&&q.snapD==null;for(const e of[ev.injury,ev.tooth,ev.med])if(e&&e.d===d&&!PRESENT(P[e.p])){const h=P.filter(PRESENT);if(h.length)e.p=h[Math.floor(HR(d,77)*h.length)].i;else e.d=-1}}
   for(const p of P)if(p.tied===d&&p.alive){p.mo=Math.max(p.mo,45);p.tied=null;breaks.push({d,i:p.i,kind:'psyfree'})}
   if(d===ev.flood){const rs=Object.keys(B.rooms).filter(k=>a.reach.has(k)&&B.rooms[k].t!=='shaft'),bot=Math.max(...rs.map(k=>unkey(k)[0])),fl=rs.filter(k=>unkey(k)[0]===bot),ts=[...new Set(fl.map(k=>B.rooms[k].t))];
    if(fl.length){const opts=['pantry','water','gen'].filter(t=>ts.includes(t)||(t==='pantry'&&ts.includes('storage')));let save=null;if(dec&&opts.length>1){runAsks.push({d,t:'flood',opts});save=dec[d+'flood']||null}else save=opts[0]||null;
     const dr=a.drain==='gravel'||(a.drain==='sump'&&power)?.5:1;flags.storm=d;flags.flood=d;flags.saved=save;flags.flooded=fl.filter(k=>!(save==='pantry'?['pantry','storage']:[save]).includes(B.rooms[k].t));say(d,'flood','flood');
     for(const k of flags.flooded){const t=B.rooms[k].t;if(t==='pantry')food*=1-.5*dr;if(t==='storage')food*=1-.3*dr;if(t==='water'){water*=1-.6*dr;if(a.well&&!broken.well)broken.well={d,fixAt:null}}if(t==='gen'&&!broken.gen)broken.gen={d,fixAt:null};if(t==='bunk')flags.wetBeds=d}
     const wader=alive.filter(q=>q.role==='adult'&&!q.away)[0];if(wader&&save){wader.ill+=18;wader.src.cold=(wader.src.cold||0)+18}}}
  if(dec&&a.ent){const ad=P.filter(p=>p.alive&&p.role==='adult'&&!p.away&&!(p.ill>55));
   if(wsR&&d===3&&!flags.wsTold){flags.wsTold=1;say(d,'wsready','wsready')}
   if(proj&&proj.done>=proj.work){B=proj.Bn;a=AN(B);{const s0=sh;sh={...DEF.shaft,...(B.shaft||{})};HX=B.hatches||[];WKH=HX.reduce((m,h)=>hStr(h)<hStr(m)?h:m,sh);RK=TUNE.raidKill*(HX.length?.5:1);tunOpen=!!a.tunK&&!a.tunLock;locked=!!sh.lock&&(!a.tunK||a.tunLock);if(sh.decoy&&!s0.decoy)decoyUp=true;if(sh.fake&&!s0.fake)fakeUp=true;if((proj.sites||[]).some(z=>z.t==='hatch')||hStr(sh)>hStr(s0))torn=false}wsK=Object.keys(B.rooms).find(k=>B.rooms[k].t==='workshop'&&a.reach.has(k));wsR=wsK?B.rooms[wsK]:null;states.push({d,B,a});const capL={};for(const k of a.beds)capL[k]=(capL[k]||0)+1;for(const p of P)if(p.bed&&!p.dog&&(p.alive||p.away)&&capL[p.bed])capL[p.bed]--;for(const p of P)if(p.alive&&!p.dog&&p.floor){const k=Object.keys(capL).find(x=>capL[x]>0);if(k){capL[k]--;p.bed=k;p.floor=false}}log.push({d,t:'built',k:'built',w:proj.what});proj=null}
   {const ops=dec[d+'bld'];if(ops&&ops.length&&!proj){const Bn=JSON.parse(JSON.stringify(B)),r=applyOps(Bn,ops),sp=Math.ceil((cost(Bn)-cost(B))/10);if(r.n&&(INF||sp<=pts)){if(!INF)pts-=sp;proj={Bn,start:d,work:Math.max(2,r.work),done:0,what:r.what.join(' and '),newRooms:r.newRooms,upRooms:r.upRooms,sites:r.sites}}}}
   if(proj){const cr=P.reduce((t,p)=>t+(p.alive&&!p.away&&!(p.tied&&d<p.tied)&&!rst(p,d)&&(!p.guest||(p.joinAt&&d>=p.joinAt))?bldOf(p)*(p.ill>55?0:p.sick?.5:1):0),0);proj.done+=8*cr*(wsR?(wsR.gear==='power'&&power?2:1):.5);proj.crew=cr}
   if(wsR&&pts<1500&&!proj&&d>=6&&d<DAYS-5&&d>=lastMatAsk+12+8*wsNo&&wsNo<3&&d>=lastRun+4&&ad.length){lastMatAsk=d;runAsks.push({d,t:'mat',pts,who:ad.slice(0,3).map(p=>p.i)});const ch=dec[d+'mat'];if(ch==='no')wsNo++;if(ch!=null&&ch!=='no'&&P[+ch])matPick=+ch}}
  if(d===ev.mice&&a.pantry&&!a.sealed){food-=Math.min(food,a.panMeals*.4);flags.mice=d;say(d,'mice','mice')}
  if(!(flags.trapped&&d>=flags.trapped&&d<trapUntil)&&(dec||sh.runs!=='never')&&d>=2&&d<=DAYS-3&&(d>=lastRun+4||(dec&&dec[d+'go']!=null&&d>lastRun))&&!(!dec&&d>=sDay-1)){const pw=wellOk?99:water/(4*need),pf=food/need,hurtNo=!medkit&&P.some(p=>p.alive&&(p.hurt||(p.role==='elder'&&d>=8)));
   let go=sh.runs==='low'?(pf<8||pw<8||hurtNo):(pf<2||pw<2||(hurtNo&&P.some(p=>p.alive&&p.ill>40)));
   const cands=P.filter(p=>p.alive&&p.role==='adult'&&!p.away&&!(p.ill>55)&&!(p.mo<30)).sort((x,y)=>(x.ill-(x.handy?10:0)-(x.scav?25:0))-(y.ill-(y.handy?10:0)-(y.scav?25:0)));
   let pick=cands[0];
   fixRun=null;if(dec){go=false;const low=pf<8||pw<8||hurtNo;if(!low&&cands.length&&d>=lastFix+5){const fx=darkDays>=5?'light':coldDays>=5?'cold':Object.values(broken).some(b=>b.fixAt==null&&d-b.d>=2)?'parts':null;if(fx){lastFix=d;runAsks.push({d,t:'fix',fix:fx,who:cands.slice(0,3).map(p=>p.i),rad:geiger&&I>50});const ch=dec[d+'fix'];if(ch!=null&&ch!=='no'&&P[+ch]){go=true;pick=P[+ch];fixRun=fx}}}
    if(low&&cands.length&&d>=lastAsk+3){lastAsk=d;runAsks.push({d,t:'run',who:cands.slice(0,3).map(p=>p.i),food:pf<8,water:pw<8,hurt:hurtNo,rad:geiger&&I>50});const ch=dec[d+'run'];if(ch!=null&&ch!=='no'&&P[+ch]){go=true;pick=P[+ch]}}}
   else if(go&&geiger&&I>50&&!(pf<1||pw<1))go=false;
   let runT0=.08;if(dec&&dec[d+'go']!=null&&d>=lastRun+1){const at=String(dec[d+'go']).split('@'),gv=at[0].split(':'),q=P[+gv[0]];if(q&&q.alive&&!q.away){go=true;pick=q;fixRun=gv[1]||null;if(at[1])runT0=Math.max(.02,Math.min(.85,+at[1]))}}
   if(dec&&matPick!=null){if(P[matPick].alive&&!P[matPick].away){go=true;pick=P[matPick];fixRun='mat'}matPick=null}
   if(go&&pick){const p=pick,r={d,i:p.i,t0:runT0,suit:takeSuit(d),crow:crowbar,wpn,fix:fixRun};lastRun=d;runs.push(r);p.runDay=d;
    if(houseKept&&!homeRun){r.home=1;homeRun=1}else if(houseSold&&!homeRun){r.home=1;r.sold=1;homeRun=1;
     if(visits.some(v=>v.t==='owners'&&v.out==='gave'&&v.d<d))r.pal=1;else{r.att=1;known=true;if(wpn==='gun'){r.scared=1;r.guilt=1}else if((wpn==='bat'||p.army)&&rnd()<.6)r.scared=1;else{r.hurt=1}}}
    if(vehicle)r.car=vehicle;
    const ok=r.sold?(r.pal||r.scared):r.home||rnd()<Math.max(.1,Math.min(.92,.35+(crowbar?.25:0)+(p.handy?.1:0)+(p.scav?.25:0)+(vehicle?.15:0)-d*.003+(I<=SAFE?.25:0)));
    if(r.guilt)for(const q of P)if(q.alive&&!q.dog&&q!==p)q.mo=Math.max(0,(q.mo||0)-10);
    if(rnd()<Math.max(.03,.7*Math.exp(-d/12))*(geiger?.5:1)){r.hot=1;RD(p,(r.suit===2?120:r.suit?70:200)*Math.min(1,I/60),'outside')}
    if((!r.sold||r.pal)&&rnd()<.08+.37*Math.exp(-Math.pow((d-30)/11,2))){r.att=1;if(wpn==='gun')r.scared=1;else if(wpn==='bat'&&rnd()<.5)r.scared=1;else{r.hurt=1;if(wpn==='none'&&rnd()<.25)r.died=1}}
    if(r.died){r.ok=0;p.runDie=d}else if(ok){r.ok=1;if(r.fix==='light'){candD+=21;r.found='candles'}if(r.fix==='cold'){warmFix=true;r.found='blankets'}if(r.fix==='parts'){spares+=2+(rnd()<.4?1:0);r.found='parts'}if(r.fix==='fuel'){if(a.gen&&!a.gen.solar){r.fuel=Math.round((5+rnd()*6)*(vehicle?1.5:1)*(r.hurt?.5:1));fuelEnd=Math.max(fuelEnd,d)+r.fuel}r.found='fuel'}if(r.fix==='tp'){r.tp=Math.round((14+rnd()*16)*(vehicle?1.5:1)*(r.hurt?.5:1));tpD+=r.tp;r.found='tp'}if(r.fix==='wood'){r.wood=Math.round((10+rnd()*12)*(vehicle?1.5:1)*(r.hurt?.5:1));wood+=r.wood;r.found='wood'}if(r.fix==='med'){r.med=1;medUses+=3;medkit=true;r.found='med'}if(r.fix==='food'||r.fix==='water'){const kk=(r.hurt?.5:1)*(vehicle?1.5:1)*(p.scav?1.3:1);if(r.fix==='food'){r.food=Math.round(need*(10+rnd()*10)*kk);food+=r.food}else{r.water=Math.round(4*need*(9+rnd()*8)*kk);water+=r.water}r.found=r.fix}if(r.fix==='mat'){r.pts=Math.round(2400*(vehicle?1.5:1)*(p.scav?1.3:1));pts+=r.pts;r.found='mat'}else if(wsR){r.pts=Math.round((300+wr()*500)*(vehicle?1.5:1)*(p.scav?1.3:1)+(r.home&&!r.sold?400:0));pts+=r.pts}const k=(r.hurt?.5:1)*(vehicle?1.5:1)*(p.scav?1.3:1)*(r.pal?.35:r.home?1.3:1);if(r.home){r.med=1;medUses+=2;medkit=true;if(!r.pal)tools=true}if(['food','water','med','fuel','parts','wood','tp'].includes(r.fix)){}else{if(tpD<10&&rnd()<.35){r.tp=Math.round(8+rnd()*10);tpD+=r.tp}if(pf<12){r.food=Math.round(need*(6+rnd()*8)*k);food+=r.food}if(pw<12){r.water=Math.round(4*need*(5+rnd()*6)*k);water+=r.water}if(hurtNo&&rnd()<.6*k){r.med=1;medUses+=2;medkit=true}if(!r.food&&!r.water&&!r.med){r.food=Math.round(need*4*k);food+=r.food}}}else r.ok=0;
    if(r.hurt&&!r.died)p.raidHurt=d;
    if(!r.died&&rnd()<(r.att?.45:.25)){r.followed=1;known=true;visits.push({t:'raid',d:d+1+R(rnd()*3),found:true,follow:1,genuine:0,knows:0,shut:0})}
    say(d,`run:${p.name}:${r.ok?'found':'empty'}${r.att?(r.scared?':scared':r.died?':killed':':hurt'):''}`,'run',p.i)}}
  dEat=need*(cookOK?.88:1)*kFood;food-=dEat;if(food<0){food=0;hunger++;if(!flags.hungry){flags.hungry=d;say(d,'hungry','hungry')}}else hunger=0;
  for(const p of alive){
   if(p.rsick&&!p.rsick.done){const r=p.rsick;if(d===r.fever){p.sick=true;runAsks.push({d,t:'radsick',p:p.i,abx:!!(a.antibio||medUses>0),kids:P.some(q=>q.alive&&q.role==='kid'&&q!==p)});r.c=dec?dec[d+'radsick']:(a.antibio||medUses>0?'abx':'quar');if(r.c==='abx'){if(!a.antibio&&medUses>0)kitUse();else if(!a.antibio)r.c='quar'}log.push({d,t:'fever',k:'fever',at:p.i})}
    if(d>r.fever&&d<r.fever+10){p.ill=Math.max(p.ill,55);if(!r.c||r.c==='none')for(const q of alive)if(q!==p&&!q.dog&&HR(d,40+q.i)<.08)q.ill+=10}
    if(d===r.fever+10){r.done=1;if(HR(d,41+p.i)<(r.c==='abx'?.9:r.c==='quar'?.6:.35)){p.sick=false;p.ill=10;log.push({d,t:'rsok',k:'rsok',at:p.i})}else{kill(p,d,'rad');continue}}}
   RD(p,I*(a.pfBedN(p.bed)+ventM*(a.pfBed(p.bed)-a.pfBedN(p.bed)))*(a.iodide&&d<=14?.75:1),'inside');if(p.runDay===d){const rr0=runs.find(x=>x.d===d&&x.i===p.i),od=I*2.5*(rr0&&rr0.suit?(rr0.suit===2?.5:.12):1)*(geiger?.5:1)*(rr0&&(rr0.car||rr0.home)?.55:1);RD(p,od,'outside');p.src.rad=(p.src.rad||0)}if(p.runDie===d){kill(p,d,'jumped');continue}if(p.leaveAt===d){kill(p,d,'wandered');continue}if(dirty){p.dose+=6;p.wdose+=6}
   if(p.dose>=150&&!p.sick){p.sick=true;const top=Object.entries(p.rs).sort((x,y)=>y[1]-x[1])[0];log.push({d,t:'sick',k:'sick',at:p.i,why:top?top[0]:'inside'})}
   const m=p.sick?1.5:1,add=(k,v)=>{p.ill+=v*m;p.src[k]=(p.src[k]||0)+v};
   if(flags.wetBeds&&d>=flags.wetBeds&&d<flags.wetBeds+10&&!p.dog)add('damp',1.2);if(sh.watch&&p.role==='adult')add('tired',alive.filter(q=>q.role==='adult').length<2?1:.4);
   if(septic)add('dys',9);if(san)add('san',san*(p.dog?.5:1));
   const fr=p.role==='elder'?1.4:1;if(cold)add('cold',(p.dog?.6:1.6)*(p.role==='kid'?1.4:1)*(p.floor?1.3:1)*fr);if(p.floor&&d>=3)add('floor',.4*fr);if(p.role==='elder'&&(!medkit||(flags.pillsOut&&d>=flags.pillsOut))&&d>=10)add('meds',flags.pillsOut&&medkit&&flags.ration?.5:1);
   if(p.raidHurt&&d>=p.raidHurt){if(d===p.raidHurt){p.trR=medkit||nurseOK;if(medkit)kitUse()}if(p.trR){if(d===p.raidHurt)add('injury',8);p.hurt=d<p.raidHurt+3}else if(d<p.raidHurt+12){add('injury',4);p.hurt=true}else p.hurt=false}if(stoveCO)add('co',55);
   if(scurvy&&!p.dog){add('scurvy',2.5);p.scurvy=true}
   if(ev.injury.p===p.i&&d>=ev.injury.d){if(d===ev.injury.d){say(d,'hurt','hurt',p.i);log[log.length-1].med=medkit?'kit':nurseOK?'nurse':null;p.trI=medkit||nurseOK;if(medkit)kitUse()}if(p.trI){if(d===ev.injury.d)add('injury',8);p.hurt=d<ev.injury.d+3}else if(d<ev.injury.d+14){add('injury',4);p.hurt=true}else p.hurt=false}
   if(ev.tooth&&ev.tooth.p===p.i&&d>=ev.tooth.d){if(d===ev.tooth.d){p.trT=medkit||nurseOK;if(medkit)kitUse()}if(p.trT){p.tooth=d<ev.tooth.d+1}else if(d<ev.tooth.d+10){add('tooth',2);p.tooth=true}else p.tooth=false}
   if(p.dose>=400&&!p.doomAt){p.doomAt=d+Math.max(5,Math.min(40,Math.round(40*400/p.dose)));p.doomed=d}
   if(!p.dog&&p.ill>0&&!septic&&!scurvy)p.ill=Math.max(0,p.ill-(a.antibio?1.2:.4)*(rst(p,d)?2:1));
   if(p.doomAt&&d>=p.doomAt)kill(p,d,'rad');else if(thirst>=3)kill(p,d,'thirst');else if(hunger>=14)kill(p,d,'starve');
   else if(p.ill>=100)kill(p,d,Object.entries(p.src).sort((x,y)=>y[1]-x[1])[0][0]);
  }
  {const hum=P.filter(HUM),dog=P.some(q=>q.dog&&q.alive),vd=visits.filter(v=>v.d===d&&v.out),bad=vd.some(v=>['robbed','steal','fight','torn','pried','blown','tribute'].includes(v.out)||['robbed','fight'].includes(v.after)),scare=vd.length>0;
   for(const p of hum){let dm=p.book?0:-.7*(p.role==='kid'?.75:1);if(P.some(q=>q.cheer&&q.alive&&q!==p&&q.mo>=30))dm+=.6;if(P.some(q=>q.baby&&q.alive&&q!==p))dm+=.3;if(!power)dm-=light==='lanterns'?.2:light==='candles'&&cpol==='ration'?.8:light==='candles'||(a.batteries&&d<=42)?.5:1.4;if(a.books)dm+=.5;dm+=hum.length<2?(p.loner?0:-.5):Math.min(.7,.3*(hum.length-1));{const lr=Math.max(1,a.living.length);if(hum.length/lr>1.5)dm-=.25*(hum.length/lr-1.5)}if(dog)dm+=.6;
    if(a.fun.rec)dm+=.2;if(a.fun.games)dm+=.8;if(a.fun.radio)dm+=.5;if(hum.length<2){if(a.fun.radio)dm+=.6;if(a.books)dm+=.4;if(rnbOn)dm+=.4}const pk=a.part?.4:1;if(a.fun.sunlamp&&power)dm+=1*pk;if(a.fun.tv&&power)dm+=1*pk;if(a.fun.console&&power)dm+=(p.role==='kid'?1:.7)*pk;if(a.part&&power)dm-=light==='none'?.6:.2;if(a.school)dm+=p.role==='kid'?.6:.2;if(a.grow&&power)dm+=.3;if(a.aqua&&!fishDead)dm+=.2;dm+=kMood;if(flags.recNook)dm+=.4;if(a.bath&&a.bath.shower)dm+=.3;
    if(cold)dm-=1;if(hunger)dm-=1.5;if(thirst)dm-=1.5;if(p.ill>40)dm-=.6;if(p.sick)dm-=.4;if(p.floor)dm-=.4;if(sh.watch&&p.role==='adult')dm-=.3;if(flags.thorne&&d>flags.thorne&&!p.thorne)dm-=.25;
    if(lastDeath===d)dm-=18;else if(d-lastDeath<8)dm-=.6;if(bad)dm-=6;else if(scare)dm-=2;
    if(dm<0)dm*=p.grit||1;p.mo=Math.max(0,Math.min(100,p.mo+dm));p.blue=p.mo<35;
    if(p.mo<25&&!p.quirk){p.quirk=['naked','gibberish','argue','persona','hoard'][R(rnd()*5)];p.quirkDay=d;say(d,'quirk:'+p.name+':'+p.quirk,'quirk',p.i);breaks.push({d,i:p.i,kind:'quirk',q:p.quirk})}else if(p.quirk&&p.mo>45)p.quirk=null;
    if(p.quirk==='hoard')food=Math.max(0,food-.5);
    if(p.mo<12&&p.role!=='kid'&&!p.tried&&rnd()<.25){p.tried=d;const by=hum.find(q=>q!==p&&q.role!=='kid'&&q.mo>=30);
     if(by){p.mo+=20;by.mo-=5;breaks.push({d,i:p.i,kind:'talk',by:by.i});say(d,'talkdown:'+p.name,'talk',p.i)}else{breaks.push({d,i:p.i,kind:'left'});p.leaveAt=d+1;p.snapD=d;if(I>15)for(const q of hum)if(q.alive)RD(q,I*.3,'hatch')}}}}
  {const hum=P.filter(q=>HUM(q)&&!q.leaveAt);if(hum.length>=2){const low=hum.filter(q=>q.mo<30),avg=hum.reduce((t,q)=>t+q.mo,0)/hum.length;
   if(!flies&&hum.length>=3&&avg<25){const kids=hum.filter(q=>q.role==='kid'),grown=hum.filter(q=>q.role!=='kid'),ld=(kids.length&&grown.every(q=>q.mo<25)?kids.sort((x,y)=>(y.res||3)-(x.res||3)):(grown.length?grown:hum).sort((x,y)=>x.mo-y.mo))[0];flies={d,i:ld.i};breaks.push({d,i:ld.i,kind:'crown'});say(d,'crown:'+ld.name,'crown',ld.i)}
   if(flies&&P[flies.i].alive)food=Math.max(0,food-.8);
   const fc=low.length?Math.min(.6,.15*low.length+(flies?.25:0)):0;
   if(rnd()<fc){const a1=low.length?low[R(rnd()*low.length)]:hum[0],ot=hum.filter(q=>q!==a1),b1=ot[R(rnd()*ot.length)];a1.mo=Math.max(0,a1.mo-3);b1.mo=Math.max(0,b1.mo-5);let hu=null;if(rnd()<.35){hu=rnd()<.6?b1:a1;hu.raidHurt=d}
    breaks.push({d,i:a1.i,kind:'fight',with:b1.i,hurt:hu?hu.i:null});say(d,`fight:${a1.name}:${b1.name}`,'fight',a1.i)}}}
  {const gC=geiger,ok=gC?d>=12&&d>=lastUp+8&&I<=25:d>=21&&d>=lastUp+14;let up=false;
   if(dec){const emg=d<DAYS&&alive.length?(d===flags.fuelOut?'fuel':d===flags.head?'air':d===flags.dry||thirst===2?'water':d===flags.hungry?'food':0):0;if((ok||emg)&&d<DAYS&&!dec[d+'up']){lastUp=d;runAsks.push({d,t:'up',geiger:gC,r:reading(I),I,days:d,emg,quiet:!emg,plg:!!plugged})}else if(ok)lastUp=d;if(dec[d+'up']==='yes'&&!flags.upWhy)flags.upWhy=emg||'chose';up=dec[d+'up']==='yes'&&!(flags.trapped&&d>=flags.trapped&&d<trapUntil)}
   else if(!dec&&d>=sDay)up=true;
   if(dec&&!up&&d>=DAYS)up=true;
   if(femaAll&&!up){up=true;flags.upWhy='fema'}
   if(up){surf=d}}
  snap(d,I,{part:a.part,plug:!!plugged,light:light==='none'&&a.batteries&&d<=42?'flash':light,thirst:thirst>0,hunger:hunger>0,power,cold,heated,dirty,septic,san,growing,broken:Object.keys(broken)[0]||null,brokenAll:Object.keys(broken),spares,pts,meds:medUses,lantD,candD,cpol,crate,trapped:!!(flags.trapped&&d>=flags.trapped&&d<trapUntil),suits:nSuits,suitsReady:suitReady.filter(x=>x<=d+1).length,suitsDirty:suitReady.filter(x=>x>d).length,chill:!heated&&d>=7,fixing:Object.keys(broken).filter(w=>broken[w].fixAt!=null&&d<broken[w].fixAt).map(w=>[w,broken[w].how]),foodD:need>0?Math.floor(food/need):null,waterD:need>0?Math.floor(water/(4*need)):null,warm:warmFix,tpD:Math.round(tpD),wood:(a.heat==='stove'||(a.kitchen&&a.kitchen.cook==='pellet'))?Math.round(wood):null,woodBurn:(a.heat==='stove'?1:0)+(a.kitchen&&a.kitchen.cook==='pellet'?.5:0),fuelLeft:a.gen&&!a.gen.solar?Math.max(0,Math.round(fuelEnd-d)):null,proj:proj?{start:proj.start,frac:Math.min(1,proj.done/proj.work),crew:proj.crew,newRooms:proj.newRooms,upRooms:proj.upRooms,sites:proj.sites||[]}:null});
  if(surf)break;
 }
 const any=P.some(p=>p.alive);if(any&&!surf)surf=days[days.length-1].d;
 let surfDose=0;if(any){const Iu=radAt(sev,surf)+(ev.strike&&surf>=ev.strike.d?radAt(ev.strike.sev,surf-ev.strike.d+1):0),k=Math.max(0,Iu/SAFE-1)*45*TUNE.surf*(a.airR&&a.airR.suits?.5:1);surfDose=k;for(const p of P)if(p.alive&&!p.away){RD(p,k,'surface');p.surfDose=k;if(p.dose>=150)p.sick=true;if(p.dose>=400)p.doomed=surf}
  const L=days[days.length-1];L.P=P.map((p,i)=>({...L.P[i],dose:p.dose,sick:p.sick,doomed:p.doomed}));say(surf,'out','end')}
 {const GN=P.map(p=>{let g=1e9,st=false;if(p.snapD!=null){g=p.snapD;st=true}if(p.fema!=null&&p.fema<g){g=p.fema;st=true}if(!p.alive&&p.day!=null&&p.day<g){g=p.day;st=false}return{g,st}}),SELF=new Set(['left','psygo','psybolt','psytie','fema','die','wander','wandered']),late=(i,d)=>i!=null&&GN[i]&&(GN[i].st?d>=GN[i].g:d>GN[i].g);
  for(let k=breaks.length-1;k>=0;k--){const b=breaks[k];if(b.i!=null&&SELF.has(b.kind)&&b.d<=GN[b.i].g)continue;if([b.i,b.with,b.by,b.hurt].some(x=>late(x,b.d)))breaks.splice(k,1)}
  for(let k=runAsks.length-1;k>=0;k--){const q=runAsks[k];if(q.t!=='fema'&&[q.p,q.i].some(x=>typeof x==='number'&&late(x,q.d)))runAsks.splice(k,1)}
  for(let k=log.length-1;k>=0;k--){const e=log[k];if(typeof e.at==='number'&&!SELF.has(e.k)&&late(e.at,e.d))log.splice(k,1)}}
 return{states,pts,a,P,days,log,flags,end:any?surf:Math.max(...P.map(p=>p.day||0)),surf,sev,sDay,surfDose,B,ev,brk,brks,mech,visits,locked,runs,breaks,runAsks,trips};
}
function score(s){return s.P.map(p=>p.alive?'A'+(p.sick?'s':''):'D'+p.day).join()}
function overkill(B,s0,seed){
 const base=score(s0),out=[],R0=JSON.stringify(B);
 const same=s1=>s0.P.every((p,i)=>{const q=s1.P[i];return p.alive===q.alive&&p.day===q.day&&Math.abs(p.ill-q.ill)<12&&Math.abs(p.dose-q.dose)<30});
 const test=(mut,label)=>{const nb=JSON.parse(R0);mut(nb);const save=cost(B)-cost(nb);if(save>0&&same(simulate(nb,seed,typeof runDec!=='undefined'?runDec:null)))out.push({label,save})};
 for(const k in B.rooms){const r=B.rooms[k],L=unkey(k)[0];for(const g of opts(r.t,L)){const dv=DEF[r.t][g.k];if(g.k==='src'||r[g.k]===dv||r[g.k]==null)continue;
  const cz=g.ch?g.ch.find(z=>z[0]===r[g.k]):null;if(g.ch&&!cz)continue;const nm=cz?cz[1]:g.t;test(nb=>nb.rooms[k][g.k]=dv,`${nm} (${ROOMS[r.t].n.toLowerCase()})`)}}
 if(B.shaft)for(const g of opts('shaft',0)){const dv=DEF.shaft[g.k];if(B.shaft[g.k]===dv||B.shaft[g.k]==null)continue;const x=g.ch?g.ch.find(z=>z[0]===B.shaft[g.k]):null;if(g.ch&&(!x||!x[2]))continue;test(nb=>nb.shaft[g.k]=dv,`${x?x[1]:g.t} (hatch)`)}
 for(const c in B.vents){const v=B.vents[c];for(const g of opts('vent',0)){const dv=DEF.vent[g.k];if(v[g.k]===dv||v[g.k]==null)continue;const cz=g.ch?g.ch.find(z=>z[0]===v[g.k]):null;if(g.ch&&!cz)continue;const nm=cz?cz[1]:g.t;test(nb=>nb.vents[c][g.k]=dv,`${nm} (air vent)`)}}
 return out;
}
if(typeof module!=='undefined')module.exports={simulate,analyze,cost,blank,DEF,key,overkill};
