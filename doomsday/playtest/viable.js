// Doomsday viability explorer.
// For every household and combination of households, search many builds and find which ones
// get the whole family out alive once it's safe. Optional underground-builder bot.
// Usage: node viable.js [index.html] [--builds 120] [--seeds 12] [--combos all|solo,couple+family] [--json out.json] [--ub]
const fs=require('fs'),path=require('path'),os=require('os');
const args=process.argv.slice(2),flag=(k,d)=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:d},has=k=>args.includes('--'+k);
const file=args.find((a,i)=>!a.startsWith('--')&&!(i>0&&args[i-1].startsWith('--')))||path.join(__dirname,'..','index.html');
const NB=+flag('builds',120),NS=+flag('seeds',12),NV=+flag('verify',40);

// The rules and simulation live in js/data.js and js/sim.js next to index.html (older builds had them inline).
function gameCode(file,html){const dir=path.dirname(file),d=path.join(dir,'js','data.js'),m=path.join(dir,'js','sim.js');if(fs.existsSync(d)&&fs.existsSync(m)&&!/<script>\n\(function/.test(html))return '(function(){\n'+fs.readFileSync(d,'utf8')+fs.readFileSync(m,'utf8')+'\n})();';return html.match(/<script>\n(\(function[\s\S]*?)<\/script>/)[1]}
function load(file){
 let s=fs.readFileSync(file,'utf8');const ver=(s.match(/VERSION='([\d.]+)'/)||[])[1]||'?';s=gameCode(file,s);
 s=s.replace('const CH=v=>dec&&dec[v.d+v.t];','const CH=v=>dec&&(dec.__v?dec.__v(v):dec[v.d+v.t]);');
 s=s.replace(/const runs=\[\],runAsks=\[\]/,'const runs=[],runAsks=(dec&&dec.__asks)||[]');
 s=s.replace("{const ops=dec[d+'bld'];","{const ops=dec.__bld?dec.__bld(d,B,pts,proj):dec[d+'bld'];");
 s=s.replace('module.exports={','module.exports={TUNE,budget,opts,ROOMS,HH,assetsOf,crew,radAt,falloutSev,safeDay,SAFE,DAYS,unkey,roomCost,');
 const tmp=path.join(os.tmpdir(),'ddv_'+ver+'_'+Math.random().toString(36).slice(2)+'.js');fs.writeFileSync(tmp,s);
 const G=require(tmp);G.ver=ver;return G}
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const J=x=>JSON.parse(JSON.stringify(x));

// ---------- layout + menu, parameterised by depth ----------
// L0 = the level of the main row (1 = just under the surface). Main row: airlock, bunk, pantry, bunk2, kitchen.
// Row below: generator, water, bathroom, storage, grow room. Row below that: rec room, storage2.
function layout(G,L0){const D=G.DEF,K=G.key,R=(B,L,c,t,o={})=>{B.rooms[K(L,c)]={t,...J(D[t]),...o}};
 const base=hh=>{const B=G.blank(hh);B.shaft={...D.shaft,c:0,depth:L0};R(B,L0,1,'airlock');R(B,L0,2,'bunk');R(B,L0,3,'pantry');R(B,L0+1,2,'water');R(B,L0+1,3,'bath');B.vents[2]={...D.vent};return B};
 const at={airlock:[L0,1],bunk:[L0,2],pantry:[L0,3],bunk2:[L0,4],kitchen:[L0,5],gen:[L0+1,1],water:[L0+1,2],bath:[L0+1,3],storage:[L0+1,4],grow:[L0+1,5],rec:[L0+2,2],storage2:[L0+2,3]};
 const room=t=>B=>{const[L,c]=at[t];if(B.rooms[K(L,c)])return false;R(B,L,c,t==='bunk2'?'bunk':t==='storage2'?'storage':t)};
 const set=(t,o)=>B=>{const[L,c]=at[t],r=B.rooms[K(L,c)];if(!r)return false;Object.assign(r,o)};
 const allRooms=f=>B=>{for(const k in B.rooms)f(B.rooms[k],k)};
 const tops=B=>Object.keys(B.rooms).filter(k=>{const[L,c]=G.unkey(k);return !B.rooms[K(L-1,c)]});
 const vent=(c,o)=>B=>{if(!B.vents[c])return false;Object.assign(B.vents[c],o)};
 const I={
  // shielding
  roofTop:{f:B=>{for(const k of tops(B))if(B.rooms[k].roof==='none')B.rooms[k].roof='concrete'}},
  roofBeams:{need:'roofTop',f:B=>{for(const k of tops(B))B.rooms[k].roof='beams'}},
  roofAll:{need:'roofTop',f:allRooms(r=>{if(r.roof==='none')r.roof='concrete'})},
  leadBunk:{f:B=>{for(const k in B.rooms)if(B.rooms[k].t==='bunk')B.rooms[k].lead=1}},
  leadAll:{need:'leadBunk',f:allRooms(r=>{r.lead=1})},
  plate:{f:B=>{B.shaft.door='plate'}},blast:{f:B=>{B.shaft.door='blast'}},
  // airlock
  geiger:{f:set('airlock',{geiger:1})},suits1:{f:set('airlock',{suits:1})},suits2:{need:'suits1',f:set('airlock',{suits:2})},poncho:{f:set('airlock',{poncho:1})},
  crowbar:{f:set('airlock',{crowbar:1})},decon:{f:set('airlock',{decon:1})},bat:{f:set('airlock',{defense:'bat'})},gun:{f:set('airlock',{defense:'gun'})},
  // air
  goose:{f:B=>{for(const c in B.vents)B.vents[c].cap='goose'}},hepa:{f:B=>{for(const c in B.vents)B.vents[c].filter='hepa'}},valve:{f:B=>{for(const c in B.vents)B.vents[c].valve=1}},
  vent2:{f:B=>{if(B.vents[3])return false;B.vents[3]={...G.DEF.vent}}},crank:{f:vent(2,{fan:'crank'})},fan:{need:'gen',f:vent(2,{fan:'electric'})},fan2:{need:'gen vent2',f:vent(3,{fan:'electric'})},
  // power
  gen:{f:room('gen')},exhaust:{need:'gen',f:set('gen',{exhaust:1})},fuel2:{need:'gen',f:set('gen',{fuel:'two'})},fuel3:{need:'fuel2',f:set('gen',{fuel:'three'})},biocide:{need:'gen',f:set('gen',{biocide:1})},
  solar:{need:'gen',f:set('gen',{solar:1})},battery:{need:'gen',f:set('gen',{battery:1})},
  // food & water
  packed:{f:set('pantry',{stock:'packed'})},sealed:{f:set('pantry',{sealed:1})},vitc:{f:set('pantry',{vitc:1})},tpSome:{f:set('pantry',{tp:'some'})},tpLots:{f:set('pantry',{tp:'lots'})},
  iodide:{f:set('pantry',{iodide:1})},antibio:{f:set('pantry',{antibio:1})},medkit:{f:set('pantry',{medkit:1})},tools:{f:set('pantry',{tools:1})},spares:{f:set('pantry',{spares:'crate'})},
  candles:{f:set('pantry',{candles:1})},lanterns:{f:set('pantry',{lanterns:1})},batteries:{f:set('pantry',{batteries:1})},books:{f:set('pantry',{books:1})},seeds:{need:'grow',f:set('pantry',{seeds:1})},
  backup:{f:set('water',{backup:1})},well:{f:set('water',{src:'deep'})},wfilter:{need:'well',f:set('water',{filter:1})},
  storage:{f:room('storage')},storage2:{need:'storage',f:room('storage2')},grow:{need:'gen',f:room('grow')},kitchen:{f:room('kitchen')},hotplate:{need:'kitchen gen',f:set('kitchen',{cook:'hotplate'})},
  // living
  bunks:{f:set('bunk',{bunks:1})},bunk2:{f:room('bunk2')},stove:{f:set('bunk',{heat:'stove',woodx:1})},heater:{need:'gen',f:set('bunk',{heat:'electric'})},codet:{f:set('bunk',{codet:1})},
  wood:{need:'storage stove',f:set('storage',{wood:'lots'})},rec:{f:room('rec')},games:{need:'rec',f:set('rec',{games:1})},radio:{need:'rec',f:set('rec',{radio:1})},
  compost:{f:set('bath',{flush:'compost'})},shower:{f:set('bath',{shower:1})},pad:{f:set('bath',{pad:1})},
  lock:{f:B=>{B.shaft.lock=1}},decoy:{f:B=>{B.shaft.decoy=1}},pitcam:{need:'gen',f:B=>{B.shaft.pitcam=1}},
 };
 return{base,I}}
// a sensible priority order; random builds perturb it
const PRI=['geiger','crank','suits1','gen','exhaust','fan','packed','backup','roofTop','codet','heater','fuel2','medkit','antibio','iodide','vitc','tpLots','lanterns','candles','goose','plate','crowbar','compost','pad','spares','tools','bunks','vent2','fan2','biocide','storage','well','wfilter','grow','seeds','kitchen','hotplate','rec','games','radio','shower','poncho','suits2','leadBunk','roofAll','blast','hepa','valve','fuel3','bunk2','lock','decon','gun','bat','books','batteries','sealed','stove','wood','solar','battery','roofBeams','leadAll','storage2','decoy','pitcam','tpSome'];

function sellAll(G,B){B.assets={};for(const a of G.assetsOf(B))B.assets[a.id]=a.sell?'sell':a.loan?'loan':'keep'}
function buy(G,B,order,I,cap){const got=new Set();let more=true;cap=cap==null?G.budget(B):cap;
 while(more){more=false;for(const id of order){const it=I[id];if(!it||got.has(id))continue;if(it.need&&!it.need.split(' ').every(n=>got.has(n)))continue;
  const nb=J(B);if(it.f(nb)===false){got.add(id);continue}const a=G.analyze(nb);if(Object.keys(nb.rooms).some(k=>!a.reach.has(k)))continue;
  if(G.cost(nb)<=cap){Object.assign(B,nb);got.add(id);more=true;break}}}
 return[...got]}

// ---------- expert player ----------
function decFor(G,B,seed,r,opt={}){const asks=[],sev=G.falloutSev(seed);const geiger=Object.values(B.rooms).some(x=>x.t==='airlock'&&x.geiger),cache=false,sh=B.shaft;
 const visit=v=>v.t==='kid'?'yes':v.t==='owners'?'yes':v.t==='knock'?'no':v.t==='gang'?(sh.door==='blast'?'no':'yes'):v.t==='crew'?'no':v.t==='hostage'?'pay':v.t==='crowd'?'share':'no';
 const blind=40+Math.floor(r()*30),memo={};const ub=opt.ub;
 return new Proxy({__asks:asks,__v:v=>{const k=v.d+v.t;if(!(k in memo))memo[k]=visit(v);return memo[k]},__bld:ub?ub.bld:undefined},{get(t,k){if(k in t)return t[k];if(typeof k!=='string')return undefined;
  const m=k.match(/^(\d+)(\w+)$/);if(!m)return undefined;const d=+m[1],ty=m[2];if(k in memo)return memo[k];
  const last=asks.filter(a=>a.d===d&&a.t===ty).pop();
  if(ty==='up'){if(opt.stay)return memo[k]=undefined;const I=G.radAt(sev,d);if(geiger)return memo[k]=(I<=G.SAFE||(last&&last.emg))?'yes':undefined;return memo[k]=(d>=blind||(last&&last.emg))?'yes':undefined}
  if(ty==='go'&&ub)return memo[k]=ub.go(d);
  if(!last)return undefined;
  if(['run','fix','plug','mat'].includes(ty))return memo[k]=(!last.rad&&last.who&&last.who.length)?String(last.who[0]):'no';
  if(ty==='med')return memo[k]=last.kit||last.nurse?'treat':'go';
  if(ty==='ambush')return memo[k]=last.fight?'fight':'open';
  if(ty==='trap')return memo[k]=last.tun&&last.who.length>=2?'tunnel':'pay';
  if(ty==='psy')return memo[k]=last.helper!=null?'talk':'restrain';
  if(ty==='shred')return memo[k]=last.opts.includes('parts')?'parts':'towels';
  if(ty==='flood')return memo[k]=last.opts[0];
  if(['preg','radio','dog'].includes(ty))return memo[k]=last.t==='radio'?'talk':'wait';
  return undefined}})}
function play(G,B,seed,opt){const r=rng(seed*31+7),dec=decFor(G,B,seed,r,opt),x=G.simulate(B,seed,dec);
 const fam=x.P.filter(p=>!p.guest&&!p.dog),lost=fam.filter(p=>!p.alive||p.doomed);
 return{good:x.surf<G.DAYS&&!lost.length,surf:x.surf,safe:G.safeDay(G.falloutSev(seed)),lost:lost.map(p=>p.alive?'rad(doomed)':p.cause),x}}
function score(G,B,seeds,opt){let g=0;const causes={};for(const s of seeds){const p=play(G,B,s,opt);if(p.good)g++;for(const c of p.lost)causes[c]=(causes[c]||0)+1}return{good:g/seeds.length,causes}}

// ---------- the search ----------
function makeBuild(G,hh,L0,order){const{base,I}=layout(G,L0);const B=base(hh);sellAll(G,B);const got=buy(G,B,order,I);return{B,got,L0}}
function randomOrder(r){const pri=PRI.map((id,i)=>[id,i+(r()-.5)*2*(6+r()*30)]);const boost=['crank','roofTop','roofAll','roofBeams','leadBunk','leadAll','blast','plate','well','grow','storage','bunk2','gen','geiger','suits1','crowbar'];
 for(const p of pri)if(boost.includes(p[0])&&r()<.25)p[1]-=40;for(const p of pri)if(r()<.12)p[1]+=200; // sometimes skip things entirely
 return pri.sort((a,b)=>a[1]-b[1]).map(x=>x[0])}
function explore(G,hh,ix){const r=rng(9000+ix*131),seeds=[...Array(NS)].map((_,i)=>11+i*104729+ix),out=[];
 const deps=[1,2,3];
 for(let b=0;b<NB;b++){const L0=deps[b%deps.length],order=randomOrder(r),bd=makeBuild(G,hh,L0,order);const sc=score(G,bd.B,seeds);out.push({...bd,order,cost:G.cost(bd.B),budget:G.budget(bd.B),...sc})}
 // improve the best few: move an item up or drop it
 out.sort((a,b)=>b.good-a.good||a.cost-b.cost);
 for(const top of out.slice(0,5)){let cur=top;for(let k=0;k<24;k++){const o=cur.order.slice(),i=Math.floor(r()*o.length),j=Math.floor(r()*o.length);if(r()<.5){const[x]=o.splice(i,1);o.splice(Math.min(j,i),0,x)}else{const[x]=o.splice(i,1);o.push(x)}
   const L0=r()<.2?deps[Math.floor(r()*3)]:cur.L0,bd=makeBuild(G,hh,L0,o),sc=score(G,bd.B,seeds);const c={...bd,order:o,cost:G.cost(bd.B),budget:G.budget(bd.B),...sc};out.push(c);if(c.good>cur.good||(c.good===cur.good&&c.cost<cur.cost))cur=c}}
 // verify the 12 best on fresh seeds
 out.sort((a,b)=>b.good-a.good||a.cost-b.cost);const vs=[...Array(NV)].map((_,i)=>777+i*7919+ix*3);
 for(const c of out.slice(0,12)){const sc=score(G,c.B,vs);c.vgood=sc.good;c.vcauses=sc.causes}
 return out}

function summary(G,hh,all){const v=all.filter(c=>c.good>=.6),n=all.length,freq=(set,id)=>set.filter(c=>c.got.includes(id)).length/Math.max(1,set.length);
 const ids=Object.keys(layout(G,2).I),lift=ids.map(id=>({id,inV:freq(v,id),inAll:freq(all,id)})).filter(x=>v.length);
 const best=all.filter(c=>c.vgood!=null).sort((a,b)=>b.vgood-a.vgood||a.cost-b.cost)[0];
 const byDepth=[1,2,3].map(L=>{const s=all.filter(c=>c.L0===L);return{L,builds:s.length,best:Math.max(0,...s.map(c=>c.good)),viable:s.filter(c=>c.good>=.6).length}});
 const cheap=v.slice().sort((a,b)=>a.cost-b.cost)[0];
 const causes={};for(const c of all)for(const[k,x]of Object.entries(c.causes))causes[k]=(causes[k]||0)+x;
 return{hh:hh.join('+'),budget:all[0].budget,tried:n,viable:v.length,viableShare:v.length/n,bestSearch:Math.max(...all.map(c=>c.good)),best:best&&{good:best.vgood,cost:best.cost,L0:best.L0,got:best.got,causes:best.vcauses},
  cheapestViable:cheap&&{cost:cheap.cost,good:cheap.good,L0:cheap.L0},byDepth,mustHave:lift.filter(x=>x.inV>=.9).map(x=>x.id),helps:lift.filter(x=>x.inV-x.inAll>=.15).sort((a,b)=>(b.inV-b.inAll)-(a.inV-a.inAll)).map(x=>`${x.id} ${Math.round(100*x.inV)}% vs ${Math.round(100*x.inAll)}%`),causes}}

// ---------- underground builder ----------
// Goes on building-supply runs when the Geiger says it's survivable, then builds what's missing, in order.
function ubPlan(G,B,L0){const K=G.key,want=[{t:'bunk',k:K(L0,4)},{t:'storage',k:K(L0+1,4)},{t:'grow',k:K(L0+1,5)},{t:'rec',k:K(L0+2,2)}].filter(o=>!B.rooms[o.k]);
 const geiger=Object.values(B.rooms).some(x=>x.t==='airlock'&&x.geiger);const stats={runs:0,asked:0,built:[],ptsSeen:0};let last=-9,sev=null;
 return{stats,setSeed(s){sev=G.falloutSev(s)},go(d){if(d<8||d-last<5||d>G.DAYS-10)return undefined;const I=G.radAt(sev,d);if(geiger&&I>40)return undefined;last=d;stats.runs++;
   const hum=G.crew(B).map((o,i)=>({o,i})).filter(x=>x.o.role==='adult'&&!x.o.guest&&!x.o.thorne).sort((a,b)=>(b.o.scav?2:0)+(b.o.handy?1:0)-((a.o.scav?2:0)+(a.o.handy?1:0)));return hum.length?`${hum[0].i}:mat@0.080`:undefined},
  bld(d,Bc,pts,proj){stats.ptsSeen=Math.max(stats.ptsSeen,pts);if(proj)return null;const nx=want.find(o=>!Bc.rooms[o.k]);if(!nx)return null;return[{t:nx.t,k:nx.k,o:{}}]}}}
function ubTest(G,hh,best,ix){if(!best)return null;const seeds=[...Array(30)].map((_,i)=>5+i*7919+ix);let g0=0,g1=0,runs=0,ok=0,pts=0,built=0,firstBuilt=[];
 for(const s of seeds){if(play(G,best.B,s).good)g0++;const ub=ubPlan(G,best.B,best.L0);ub.setSeed(s);const p=play(G,best.B,s,{ub});if(p.good)g1++;
  const rs=p.x.runs.filter(r=>r.fix==='mat');runs+=rs.length;ok+=rs.filter(r=>r.ok).length;pts+=rs.reduce((t,r)=>t+(r.pts||0),0);const b=p.x.log.filter(l=>l.t==='built');built+=b.length;if(b.length)firstBuilt.push(b[0].d)}
 const n=seeds.length;return{noBuild:g0/n,withBuild:g1/n,matRunsPerGame:runs/n,matRunSuccess:runs?ok/runs:0,suppliesPerRun:runs?pts/runs:0,roomsBuiltPerGame:built/n,firstRoomDay:firstBuilt.length?Math.round(firstBuilt.reduce((a,b)=>a+b,0)/firstBuilt.length):null,gamesWithAnyRoom:firstBuilt.length/n}}

function sustain(G,best,ix){if(!best)return null;const seeds=[...Array(20)].map((_,i)=>3+i*7919+ix);let alive=0,all=0,days=[];
 for(const s of seeds){const p=play(G,best.B,s,{stay:true});const fam=p.x.P.filter(q=>!q.guest&&!q.dog);if(fam.every(q=>q.alive))all++;const last=Math.max(...fam.map(q=>q.alive?G.DAYS:q.day||0));days.push(last)}
 days.sort((a,b)=>a-b);return{allAliveDay150:all/seeds.length,medianLastDeath:days[days.length>>1]}}
// How many times would a family have to go up to last 150 days without leaving for good?
function sealedTest(G,all,ix){const seen=new Set(),builds=all.slice().sort((a,b)=>b.good-a.good).filter(c=>{const k=c.got.slice().sort().join();if(seen.has(k))return false;seen.add(k);return true}).slice(0,30);
 const ups=[],res={builds:builds.length,games:0,made150:0,ups:[],runs:[],why:{}};
 builds.forEach((c,bi)=>{for(let s=0;s<8;s++){const seed=91+s*104729+ix*7+bi*13,p=play(G,c.B,seed,{stay:true}),x=p.x,fam=x.P.filter(q=>!q.guest&&!q.dog);res.games++;
  const n=x.runs.length+(x.trips||[]).length;if(fam.every(q=>q.alive)){res.made150++;res.ups.push(n);res.runs.push(x.runs.length);for(const r of x.runs){const k=r.fix||'supplies';res.why[k]=(res.why[k]||0)+1}}}});res.runs.sort((a,b)=>a-b);
 res.ups.sort((a,b)=>a-b);return res}
// ---------- main ----------
const G=load(file),H=['solo','couple','neighbors','family'];
const combos=flag('combos','all')==='all'?(()=>{const o=[];for(let m=1;m<16;m++)o.push(H.filter((_,i)=>m>>i&1));return o})():flag('combos').split(',').map(c=>c.split('+'));
const res=[];const t0=Date.now();
combos.forEach((hh,ix)=>{const all=explore(G,hh,ix),s=summary(G,hh,all);if(has('sealed'))s.sealed=sealedTest(G,all,ix);{const bb=all.filter(c=>c.vgood!=null).sort((a,b)=>b.vgood-a.vgood||a.cost-b.cost)[0];s.sustain=sustain(G,bb,ix)}if(has('ub'))s.ub=ubTest(G,hh,all.filter(c=>c.vgood!=null).sort((a,b)=>b.vgood-a.vgood||a.cost-b.cost)[0],ix);res.push(s);
 const p=x=>Math.round(100*x)+'%',k=x=>'$'+Math.round(x/1000)+'k';
 console.log(`\n${s.hh.padEnd(30)} budget ${k(s.budget)} · ${p(s.viableShare)} of ${s.tried} builds viable (≥60%) · best ${s.best?p(s.best.good):'-'} at ${s.best?k(s.best.cost):'-'} on level ${s.best?s.best.L0:'-'}${s.cheapestViable?` · cheapest viable ${k(s.cheapestViable.cost)} (level ${s.cheapestViable.L0})`:''}`);
 console.log('  by depth: '+s.byDepth.map(x=>`level ${x.L}: best ${p(x.best)}, ${x.viable}/${x.builds} viable`).join(' · '));
 if(s.mustHave.length)console.log('  in every viable build: '+s.mustHave.join(', '));
 if(s.helps.length)console.log('  over-represented in viable builds: '+s.helps.slice(0,8).join(' · '));
 console.log('  deaths across all tries: '+JSON.stringify(s.causes));
 if(s.best)console.log('  best build: '+s.best.got.join(' '));
 if(s.sealed){const u=s.sealed.ups,q=f=>u.length?u[Math.min(u.length-1,Math.floor(f*u.length))]:'-',b=[[0,0],[1,1],[2,3],[4,6],[7,10],[11,99]].map(([lo,hi])=>`${lo===hi?lo:hi>50?lo+'+':lo+'-'+hi}: ${u.filter(v=>v>=lo&&v<=hi).length}`);{const r=s.sealed.runs;console.log(`  of those trips, supply runs: median ${r.length?r[r.length>>1]:'-'} · what for: ${JSON.stringify(s.sealed.why)}`)}console.log(`  sealed for good, top ${s.sealed.builds} builds × 8 runs: ${p(s.sealed.made150/s.sealed.games)} made it to day 150 · trips up among those: median ${q(.5)}, middle half ${q(.25)}–${q(.75)} · ${b.join(', ')}`)}
 if(s.sustain)console.log(`  never going up with the best build: everyone alive on day 150 in ${p(s.sustain.allAliveDay150)} of games (median: family lasts to day ${s.sustain.medianLastDeath})`);
 if(s.ub)console.log(`  underground builder: ${s.ub.matRunsPerGame.toFixed(1)} supply runs/game, ${p(s.ub.matRunSuccess)} come back with supplies, ${Math.round(s.ub.suppliesPerRun)} supplies per run, ${s.ub.roomsBuiltPerGame.toFixed(2)} rooms built/game (first on day ${s.ub.firstRoomDay}), survival ${p(s.ub.noBuild)} → ${p(s.ub.withBuild)}`);
});
console.log(`\n${((Date.now()-t0)/1000).toFixed(0)}s`);
if(flag('json'))fs.writeFileSync(flag('json'),JSON.stringify({ver:G.ver,res},null,1));
