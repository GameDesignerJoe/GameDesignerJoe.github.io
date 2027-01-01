// Doomsday playtest bots. Usage: node playtest.js [path/to/index.html ...] [--n players] [--seeds k] [--hh solo,couple] [--json out.json]
const fs=require('fs'),path=require('path'),os=require('os');
const args=process.argv.slice(2),flag=(k,d)=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:d};
const files=args.filter((a,i)=>!a.startsWith('--')&&!(i>0&&args[i-1].startsWith('--')));
const NP=+flag('n',30),NS=+flag('seeds',20),HHS=flag('hh','solo,couple').split(',');
if(!files.length)files.push(path.join(__dirname,'..','index.html'));

// The rules and simulation live in js/data.js and js/sim.js next to index.html (older builds had them inline).
function gameCode(file,html){const dir=path.dirname(file),d=path.join(dir,'js','data.js'),m=path.join(dir,'js','sim.js');if(fs.existsSync(d)&&fs.existsSync(m)&&!/<script>\n\(function/.test(html))return '(function(){\n'+fs.readFileSync(d,'utf8')+fs.readFileSync(m,'utf8')+'\n})();';return html.match(/<script>\n(\(function[\s\S]*?)<\/script>/)[1]}
function load(file){
 let s=fs.readFileSync(file,'utf8');s=gameCode(file,s);
 const ver=(fs.readFileSync(file,'utf8').match(/VERSION='([\d.]+)'/)||[])[1]||'?';
 s=s.replace('const CH=v=>dec&&dec[v.d+v.t];','const CH=v=>dec&&(dec.__v?dec.__v(v):dec[v.d+v.t]);');
 s=s.replace(/const runs=\[\],runAsks=\[\]/,'const runs=[],runAsks=(dec&&dec.__asks)||[]');
 s=s.replace('module.exports={','module.exports={TUNE:typeof TUNE!=="undefined"?TUNE:null,budget,opts,ROOMS,HH,ASSETS,assetsOf,peopleOf,crew,radAt,falloutSev,safeDay,SAFE,DAYS,unkey,');
 const tmp=path.join(os.tmpdir(),'dd_'+ver+'_'+Math.random().toString(36).slice(2)+'.js');fs.writeFileSync(tmp,s);
 const G=require(tmp);G.ver=ver;return G;
}
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// ---------- the build menu ----------
function menu(G){
 const D=G.DEF,K=G.key,room=(B,L,c,t,o={})=>{B.rooms[K(L,c)]={t,...JSON.parse(JSON.stringify(D[t])),...o}},has=(B,L,c)=>!!B.rooms[K(L,c)],
  set=(L,c,o)=>B=>{if(!B.rooms[K(L,c)])return false;Object.assign(B.rooms[K(L,c)],o)},
  vent=(c,o)=>B=>{if(!B.vents[c])return false;Object.assign(B.vents[c],o)},sh=o=>B=>{Object.assign(B.shaft,o)};
 const tops=B=>Object.keys(B.rooms).filter(k=>{const[L,c]=G.unkey(k);return !B.rooms[K(L-1,c)]});
 const I={
  gen:{s:.9,f:B=>room(B,2,2,'gen')},exhaust:{s:.45,need:'gen',f:set(2,2,{exhaust:1})},fuel2:{s:.7,need:'gen',f:set(2,2,{fuel:'two'})},fuel3:{s:.5,need:'fuel2',f:set(2,2,{fuel:'three'})},
  biocide:{s:.25,need:'gen',f:set(2,2,{biocide:1})},battery:{s:.4,need:'gen',f:set(2,2,{battery:1})},solar:{s:.6,need:'gen',f:set(2,2,{solar:1})},
  fan:{s:.6,need:'gen',f:vent(1,{fan:'electric'})},crank:{s:.3,f:vent(3,{fan:'crank'}),need:'vent2'},vent2:{s:.5,f:B=>{B.vents[3]={...D.vent}}},fan2:{s:.4,need:'vent2 gen',f:vent(3,{fan:'electric'})},
  goose:{s:.3,f:B=>{for(const c in B.vents)B.vents[c].cap='goose'}},hepa:{s:.5,f:B=>{for(const c in B.vents)B.vents[c].filter='hepa'}},filter3:{s:.35,f:B=>{for(const c in B.vents)B.vents[c].filter='three'}},valve:{s:.2,f:B=>{for(const c in B.vents)B.vents[c].valve=1}},
  food2:{s:.85,f:set(3,3,{stock:'packed'})},sealed:{s:.4,f:set(3,3,{sealed:1})},vitc:{s:.3,f:set(3,3,{vitc:1})},tp:{s:.6,f:set(3,3,{tp:'lots'})},iodide:{s:.3,f:set(3,3,{iodide:1})},antibio:{s:.45,f:set(3,3,{antibio:1})},
  seeds:{s:.35,need:'grow',f:set(3,3,{seeds:1})},batteries:{s:.5,f:set(3,3,{batteries:1})},books:{s:.5,f:set(3,3,{books:1})},spares:{s:.35,f:set(3,3,{spares:'crate'})},spares2:{s:.2,need:'spares',f:set(3,3,{spares:'two'})},
  candles:{s:.6,f:set(3,3,{light:'candles'})},lanterns:{s:.4,f:set(3,3,{light:'lanterns'})},medkit:{s:.75,f:set(3,3,{medkit:1})},tools:{s:.5,f:set(3,3,{tools:1})},
  backup:{s:.7,f:set(4,2,{backup:1})},wfilter:{s:.45,f:set(4,2,{filter:1})},well:{s:.4,f:set(4,2,{src:'deep'})},wseal:{s:.15,need:'well',f:set(4,2,{seal:1})},gravel:{s:.2,f:set(4,2,{drain:'gravel'})},
  ejector:{s:.5,need:'gen',f:set(4,3,{flush:'ejector'})},compost:{s:.35,f:set(4,3,{flush:'compost'})},shower:{s:.6,f:set(4,3,{shower:1})},pad:{s:.5,f:set(4,3,{pad:1})},
  rec:{s:.8,f:B=>room(B,2,1,'rec')},tv:{s:.8,need:'rec gen',f:set(2,1,{tv:1})},console:{s:.6,need:'rec gen',f:set(2,1,{console:1})},games:{s:.6,need:'rec',f:set(2,1,{games:1})},radio:{s:.5,need:'rec',f:set(2,1,{radio:1})},sunlamp:{s:.3,need:'rec gen',f:set(2,1,{sunlamp:1})},school:{s:.2,need:'rec',f:set(2,1,{school:1})},
  storage:{s:.6,f:B=>room(B,4,1,'storage')},storage2:{s:.35,f:B=>room(B,4,4,'storage')},grow:{s:.6,need:'gen',f:B=>room(B,2,3,'grow')},
  bunk2:{s:.4,f:B=>room(B,3,4,'bunk')},bunks:{s:.55,f:set(3,2,{bunks:1})},heat:{s:.5,need:'gen',f:set(3,2,{heat:'electric'})},stove:{s:.3,f:set(3,2,{heat:'stove'})},wood:{s:.4,need:'storage',f:set(4,1,{wood:'lots'})},codet:{s:.2,f:B=>{for(const k in B.rooms)if(B.rooms[k].t==='bunk')B.rooms[k].codet=1}},
  roof:{s:.45,f:B=>{for(const k of tops(B))if(B.rooms[k].roof==='none')B.rooms[k].roof='concrete'}},roof2:{s:.3,f:B=>{for(const k of tops(B))B.rooms[k].roof='beams'}},
  plate:{s:.5,f:sh({door:'plate'})},blast:{s:.55,f:sh({door:'blast'})},lock:{s:.5,f:sh({lock:1})},alarm:{s:.4,f:sh({alarm:1})},motion:{s:.3,f:sh({motion:1})},cams:{s:.45,f:sh({cams:1})},pitcam:{s:.3,f:sh({pitcam:1})},
  code:{s:.2,f:sh({code:1})},blocks:{s:.2,f:sh({blocks:1})},flood:{s:.3,f:sh({flood:1})},secbat:{s:.15,f:sh({secbat:1})},decoy:{s:.3,f:sh({decoy:1})},
  suits:{s:.5,f:set(3,1,{suits:1})},geiger:{s:.55,f:set(3,1,{geiger:1})},decon:{s:.25,f:set(3,1,{decon:1})},crowbar:{s:.3,f:set(3,1,{crowbar:1})},gun:{s:.6,f:set(3,1,{defense:'gun'})},
  tunnel:{s:.35,need:'grow',f:B=>room(B,2,4,'tunnel')},tcache:{s:.3,need:'tunnel',f:set(2,4,{cache:1})},tlock:{s:.3,need:'tunnel',f:set(2,4,{lock:1})},
 };
 return I;
}
function baseBuild(G,hh){const D=G.DEF,K=G.key,B=G.blank(hh),R=(L,c,t,o={})=>B.rooms[K(L,c)]={t,...JSON.parse(JSON.stringify(D[t])),...o};
 B.shaft={...D.shaft,c:0,depth:3};R(3,1,'airlock');R(3,2,'bunk');R(3,3,'pantry');R(4,2,'water');R(4,3,'bath');B.vents[1]={...D.vent};return B}
// expert's reading-everything priority list
const EXPERT=['geiger','suits','gen','exhaust','fan','vent2','fan2','food2','backup','codet','heat','fuel2','biocide','spares','tools','medkit','antibio','iodide','vitc','tp','lanterns','batteries','ejector','shower','pad','goose','hepa','roof','blast','lock','pitcam','gun','rec','games','radio','tv','books','storage','sealed','wfilter','fuel3','battery','spares2','grow','seeds','filter3','well','wseal','gravel','roof2','alarm','secbat','code','tunnel','tcache','tlock','crank','storage2','decon','console','sunlamp','school','solar','cams','motion','flood','crowbar','valve','blocks'];
const FIX={wandered:['lanterns','batteries','candles'],jumped:['suits','geiger'],floor:['bunks','bunk2'],meds:['medkit','antibio'],rad:['roof','roof2','geiger','suits','decon'],co2:['fan','vent2','fan2','crank','fuel2','fuel3','battery','solar'],co:['exhaust','codet'],thirst:['backup','well'],starve:['food2','storage','sealed','grow','seeds'],dys:['wfilter','wseal'],san:['ejector','shower','tp','compost'],cold:['heat','stove','wood'],scurvy:['vitc'],injury:['medkit','antibio'],tooth:['medkit'],nohatch:[]};

function assets(G,B,mode,r){B.assets={};for(const a of G.assetsOf(B)){const best=a.sell?'sell':a.loan?'loan':'keep';
 if(mode==='max')B.assets[a.id]=best;else B.assets[a.id]=(a.k==='house'?r()<.85:r()<.5)?best:'keep'}}
function buy(G,B,order,I,limit){const bought=new Set(['base']),cap=limit==null?G.budget(B):limit;
 let more=true;while(more){more=false;for(const id of order){const it=I[id];if(!it||bought.has(id))continue;if(it.need&&!it.need.split(' ').every(n=>bought.has(n)))continue;
  const nb=JSON.parse(JSON.stringify(B));if(it.f(nb)===false)continue;const a=G.analyze(nb);if(Object.keys(nb.rooms).some(k=>!a.reach.has(k)))continue;
  if(G.cost(nb)<=cap){Object.assign(B,nb);bought.add(id);more=true;break}}}
 return bought}
function shuffleNoise(list,r,k){return list.map((id,i)=>[id,i+(r()-.5)*2*k]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])}

// ---------- players ----------
const PROFILES={
 casual:{desc:'Buys what looks good, skims the tips',build(G,hh,r,I){const B=baseBuild(G,hh);assets(G,B,'some',r);const order=Object.keys(I).filter(id=>r()<I[id].s).sort(()=>r()-.5);buy(G,B,order,I);return B},
  choose:{visit:v=>({gang:'yes',crew:'no',hostage:'pay',crowd:'share'})[v.t]||(Math.random()<.5?'yes':'no'),up:(c)=>c.emg?'yes':c.asked&&c.d>=18&&c.rnd<.35?'yes':undefined,send:()=>.5,med:(a,r)=>r()<.5?'go':'treat'}},
 expert:{desc:'Reads every tip, buys in a smart order, plays it safe',build(G,hh,r,I){const B=baseBuild(G,hh);assets(G,B,'max',r);buy(G,B,shuffleNoise(EXPERT,r,3),I);return B},
  choose:{visit:(v,ctx)=>v.t==='kid'?'yes':v.t==='owners'?(ctx.cache?'drop':'yes'):v.t==='knock'?(ctx.cam&&v.genuine?'yes':'no'):v.t==='gang'?(ctx.blast?'no':'yes'):v.t==='crew'?'no':v.t==='hostage'?'pay':v.t==='crowd'?'share':'no',
   up:c=>c.emg||c.I<=c.SAFE?'yes':undefined,send:c=>c.rad?0:1,med:a=>a.kit||a.nurse?'treat':'go'}},
 helper:{desc:'Strong build, says yes to everyone who asks for help',build(G,hh,r,I){const B=baseBuild(G,hh);assets(G,B,'max',r);buy(G,B,shuffleNoise(['bunk2','storage',...EXPERT],r,3),I);return B},
  choose:{visit:v=>v.t==='gang'?'yes':v.t==='hostage'?'pay':'yes',up:c=>c.emg||c.I<=c.SAFE?'yes':undefined,send:c=>c.rad?0:1,med:a=>a.kit||a.nurse?'treat':'go'}},
 hardcore:{desc:'Takes everyone in, opens for every threat',build(G,hh,r,I){const B=baseBuild(G,hh);assets(G,B,'max',r);buy(G,B,shuffleNoise(['bunk2','bunks','storage','storage2',...EXPERT],r,3),I);return B},
  choose:{visit:v=>v.t==='gang'?'no':'yes',up:c=>c.emg||c.I<=c.SAFE?'yes':undefined,send:c=>c.rad?.3:1,med:a=>a.kit||a.nurse?'treat':'go'}},
};
function decFor(G,B,seed,ch,r){const asks=[],sev=G.falloutSev(seed),sh=B.shaft,cache=Object.values(B.rooms).some(x=>x.t==='tunnel'&&x.cache);
 const geiger=Object.values(B.rooms).some(x=>x.t==='airlock'&&x.geiger),ctx={cache,cam:!!sh.pitcam,blast:sh.door==='blast'};
 const blind=18+Math.floor(r()*40); // no Geiger: guesses a day to try going up
 const memo={};
 return new Proxy({__asks:asks,__v:v=>{const k=v.d+v.t;if(!(k in memo))memo[k]=ch.visit(v,ctx);return memo[k]}},{get(t,k){if(k in t)return t[k];if(typeof k!=='string')return undefined;
  const m=k.match(/^(\d+)(\w+)$/);if(!m)return undefined;const d=+m[1],ty=m[2];if(k in memo)return memo[k];
  const last=asks.filter(a=>a.d===d&&a.t===ty).pop();
  if(ty==='up'){if(!last&&!geiger&&d<blind)return undefined;const I=G.radAt(sev,d);const c={d,I:geiger?I:(d>=blind?0:99),SAFE:G.SAFE,emg:last&&last.emg,asked:!!last,rnd:r()};const ans=ch.up(c);if(last||ans)memo[k]=ans;return ans}
  if(!last)return undefined;
  if(ty==='run'||ty==='fix'||ty==='plug'){const p=typeof ch.send==='function'?ch.send({rad:last.rad}):.5;return memo[k]=(r()<p&&last.who&&last.who.length)?String(last.who[0]):'no'}
  if(ty==='med')return memo[k]=ch.med?ch.med(last,r):'treat';
  if(ty==='ambush')return memo[k]=last.fight?'fight':'open';
  if(ty==='trap')return memo[k]=last.tun&&last.who.length>=2?'tunnel':'pay';
  if(ty==='psy')return memo[k]=last.helper!=null?'talk':'restrain';
  if(ty==='shred')return memo[k]=last.opts.includes('parts')?'parts':'towels';
  if(ty==='flood')return memo[k]=last.opts.includes('water')&&!Object.values(B.rooms).some(x=>x.t==='water'&&x.src!=='tanks')?'water':last.opts[0];
  return undefined}})}
function play(G,B,seed,ch,r){const dec=decFor(G,B,seed,ch,r);const x=G.simulate(B,seed,dec);
 const fam=x.P.filter(p=>!p.guest&&!p.dog),good=x.surf<G.DAYS&&fam.every(p=>p.alive&&!p.doomed);
 return{good,surf:x.surf,dead:fam.filter(p=>!p.alive||p.doomed).map(p=>p.alive?'rad(doomed)':p.cause),lost:fam.filter(p=>!p.alive||p.doomed).length,guests:x.P.filter(p=>p.guest&&p.joinAt).length,freak:[x.ev.flood?'flood':null,...x.visits.filter(v=>['hostage','crowd'].includes(v.t)).map(v=>v.t)].filter(Boolean)}}

function runVersion(file){const G=load(file),I=menu(G),out={ver:G.ver,hh:HHS,profiles:{}};
 for(const [name,P] of Object.entries(PROFILES)){const rs=[],spent=[],budg=[],causes={};
  for(let pl=0;pl<NP;pl++){const r=rng(1000*pl+7+name.length*97);const B=P.build(G,HHS,r,I);spent.push(G.cost(B));budg.push(G.budget(B));
   for(let s=0;s<NS;s++){const seed=1+pl*7919+s*104729;const res=play(G,B,seed,P.choose,rng(seed^pl));rs.push(res);for(const c of res.dead)causes[c]=(causes[c]||0)+1}}
  const ok=rs.filter(x=>x.good).length/rs.length;
  out.profiles[name]={desc:P.desc,good:ok,anyDead:rs.filter(x=>x.lost).length/rs.length,spent:avg(spent),budget:avg(budg),causes,avgSurf:avg(rs.filter(x=>x.surf<G.DAYS).map(x=>x.surf)),guests:avg(rs.map(x=>x.guests))}}
 // learner: starts casual, fixes what killed them, plays like an expert after the first death
 {const tries=[];const causes={};for(let pl=0;pl<NP;pl++){const r=rng(5000+pl);let B=PROFILES.casual.build(G,HHS,r,I),ch=PROFILES.casual.choose,must=[],n=0,won=false;
   while(n<20&&!won){n++;const seed=900000+pl*131+n*7;const res=play(G,B,seed,ch,rng(seed));if(res.good){won=true;break}
    for(const c of res.dead){causes[c]=(causes[c]||0)+1;for(const f of FIX[c]||[])if(!must.includes(f))must.push(f)}
    if(!res.dead.length&&res.surf>=G.DAYS)must.push('geiger');
    ch=PROFILES.expert.choose;B=baseBuild(G,HHS);assets(G,B,'max',r);const base=Object.keys(I).filter(id=>r()<I[id].s);buy(G,B,[...must,...shuffleNoise(base,r,6)],I)}
   tries.push(won?n:21)}
  out.learner={desc:'Starts casual, fixes whatever killed them, plays safer after dying',triesToFirstGood:avg(tries),median:tries.slice().sort((a,b)=>a-b)[tries.length>>1],neverIn20:tries.filter(t=>t>20).length/tries.length,causes}}
 // money sweep for the expert: what does survival look like on a smaller budget?
 out.sweep=[];for(const f of [.4,.55,.7,.85,1]){let g=0,n=0,sp=0;for(let pl=0;pl<Math.min(NP,15);pl++){const r=rng(777+pl),B=baseBuild(G,HHS);assets(G,B,'max',r);buy(G,B,shuffleNoise(EXPERT,r,3),I,G.budget(B)*f);sp+=G.cost(B);
   for(let s=0;s<NS;s++){const seed=3+pl*7919+s*104729;if(play(G,B,seed,PROFILES.expert.choose,rng(seed)).good)g++;n++}}out.sweep.push({frac:f,spent:Math.round(sp/Math.min(NP,15)),good:g/n})}
 return out}
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,pct=x=>Math.round(100*x)+'%',$=x=>'$'+Math.round(x/1000)+'k';
const all=files.map(runVersion);
for(const o of all){console.log(`\n=== v${o.ver} · ${o.hh.join('+')} · ${NP} players x ${NS} runs each ===`);
 for(const[n,p]of Object.entries(o.profiles))console.log(`${n.padEnd(9)} good ${pct(p.good).padStart(4)} · someone died ${pct(p.anyDead).padStart(4)} · spent ${$(p.spent)} of ${$(p.budget)} · up on day ${Math.round(p.avgSurf)} · guests ${p.guests.toFixed(1)} · deaths ${JSON.stringify(p.causes)}`);
 console.log(`learner   first good run after ${o.learner.triesToFirstGood.toFixed(1)} tries (median ${o.learner.median}), ${pct(o.learner.neverIn20)} never in 20 · deaths ${JSON.stringify(o.learner.causes)}`);
 console.log('expert on less money: '+o.sweep.map(x=>`${$(x.spent)} → ${pct(x.good)}`).join(' · '))}
if(flag('json'))fs.writeFileSync(flag('json'),JSON.stringify(all,null,1));
if(flag('debug')){const G=load(files[0]),I=menu(G),P=PROFILES[flag('debug')];for(let pl=0;pl<30;pl++){const r=rng(1000*pl+7+flag('debug').length*97);const B=P.build(G,HHS,r,I);for(let s=0;s<30;s++){const seed=1+pl*7919+s*104729;const dec=decFor(G,B,seed,P.choose,rng(seed^pl)),x=G.simulate(B,seed,dec);const d=x.P.find(p=>!p.alive&&!p.guest&&(!flag('cause')||p.cause===flag('cause')));if(d){console.log('pl',pl,'seed',seed,d.name,d.cause,'day',d.day,'surf',x.surf,'\nlog',x.log.slice(0,25).map(e=>e.d+':'+e.k).join(' '),'\ngen',JSON.stringify(B.rooms['2,2']),'\nvents',JSON.stringify(B.vents),'\nbunk',JSON.stringify(B.rooms['3,2']));process.exit()}}}}
