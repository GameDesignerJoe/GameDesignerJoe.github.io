// Doomsday: game state, camera and the bunker editor.

function sample(){
 const B=blank(),R=(L,c,t,o={})=>B.rooms[key(L,c)]={t,...DEF[t],...o};
 B.shaft={c:3,depth:3,door:'hatch'};R(3,4,'bunk');R(3,5,'pantry',{light:'candles'});R(3,6,'water',{src:'shallow'});R(3,7,'bath');
 B.vents[5]={...DEF.vent};B.vents[7]={...DEF.vent};return B;
}

/* ================= state ================= */
let TBAR=()=>{},EVP=false,FDT=1/60,B=blank(),tool=null,moveK=null,sel=null,mode='build',sim=null,dayF=0,speed=1,hist=[],msg=null,lastT=0,lastDay=-1;
const $=id=>document.getElementById(id),fmt=n=>UB?(n<0?'-':'')+Math.abs(Math.round(n/10)).toLocaleString()+' supplies':(n<0?'-$':'$')+Math.abs(Math.round(n)).toLocaleString();
function save(){if(UB)return;try{localStorage.setItem('doomsday6',JSON.stringify(B))}catch(e){}clearTimeout(save.t);save.t=setTimeout(()=>{try{slSync()}catch(e){}},400)}
function push(){hist.push(JSON.stringify(B));if(hist.length>80)hist.shift()}
function undo(){if(!hist.length)return;sfx('build.undo');const before=cost(B);B=JSON.parse(hist.pop());sel=null;save();floatCost(before-cost(B),'UNDO');render()}

/* ================= camera ================= */
const CW=210,LH=194,RT=44,SKY=460,WH=SKY+LV*LH;let WW=W*CW;
function updWW(){let mc=10;try{for(const k in B.rooms)mc=Math.max(mc,unkey(k)[1]);for(const c in B.vents)mc=Math.max(mc,+c)}catch(e){}let E=0;try{if(mode!=='intro'){const al=assetLayout(B),z=al[al.length-1];E=z?z.x+z.w+80:0}}catch(e){}W=Math.max(11,mc+1,Math.ceil(E/CW));WW=W*CW}
const cv=$('cv'),stage=$('stage');let ctx=cv.getContext('2d');
let vw=1,vh=1,dpr=1,cam={x:0,y:0,s:1};
function clampCam(){const mn=Math.max(vw/WW,vh/WH);cam.s=Math.min(3,Math.max(mn,cam.s));cam.x=Math.min(Math.max(0,cam.x),Math.max(0,WW-vw/cam.s));cam.y=Math.min(Math.max(0,cam.y),Math.max(0,WH-vh/cam.s))}
function fit(all){const ks=Object.keys(B.rooms).concat(B.shaft?[key(B.shaft.depth,B.shaft.c)]:[]);let c0=1,c1=5,l1=3;
 if(ks.length){c0=99;c1=-1;l1=1;for(const k of ks){const[L,c]=unkey(k);c0=Math.min(c0,c);c1=Math.max(c1,c);l1=Math.max(l1,L)}}
 const span=all?Math.min(4.3,Math.max(2.6,c1-c0+1.3)):Math.min(3.4,Math.max(2.6,c1-c0+1.4));cam.s=vw/(span*CW);const cx=(c0+c1+1)/2*CW;cam.x=cx-vw/2/cam.s;cam.y=SKY-Math.min(300,vh*.45)/cam.s;
 if(!ks.length){const al=assetLayout(B),aw=al.length?al[al.length-1].x+al[al.length-1].w+40:3.2*CW;cam.s=vw/Math.min(3.6*CW,Math.max(3.2*CW,aw));cam.x=0;cam.y=SKY-Math.min(300,vh*.45)/cam.s;clampCam();return}const need=SKY+l1*LH+40;if(cam.y+vh/cam.s<need)cam.y=need-vh/cam.s;clampCam()}
function size(){dpr=devicePixelRatio||1;vw=stage.clientWidth;vh=stage.clientHeight;cv.width=vw*dpr;cv.height=vh*dpr;clampCam()}
new ResizeObserver(()=>{const f=vw<=1;size();if(f)fit()}).observe(stage);
{const hd=()=>{const h=document.querySelector('header');if(h)document.documentElement.style.setProperty('--hdH',Math.round(h.getBoundingClientRect().bottom+scrollY)+'px')};hd();addEventListener('resize',hd);setTimeout(hd,300)}
const toWorld=(x,y)=>({x:cam.x+x/cam.s,y:cam.y+y/cam.s});
function zoomAt(f,x,y){camHome=null;camT=null;follow=null;const w=toWorld(x,y);cam.s*=f;clampCam();cam.x=w.x-x/cam.s;cam.y=w.y-y/cam.s;clampCam()}
addEventListener('keydown',e=>{if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;const k=e.key;
 if(k===' '&&mode==='run'){e.preventDefault();if(hold&&!hold.ask){setHold(null);return}const b=$(speed?'pause':'play');if(b)b.click();return}
 if(k==='Enter'&&hold&&!hold.ask){setHold(null);return}
 if(k==='+'||k==='='){$('zin').click();return}if(k==='-'||k==='_'){$('zout').click();return}if(k==='f'||k==='F'){$('zfit').click();return}
 if(k==='Escape'&&hold&&hold.ask&&cancelAsk())return;if(k==='Escape'&&mode==='build'&&(sel||tool)){sel=null;tool=null;infK=null;render()}});
$('nextB').onclick=()=>setHold(null);$('askB').onclick=e=>{if(e.target.closest('.askX')){cancelAsk();return}const v=e.target.closest('button');if(v&&performance.now()-($('askB')._t||0)>350)choose(v.dataset.v)};$('zin').onclick=()=>zoomAt(1.3,vw/2,vh/2);$('zout').onclick=()=>zoomAt(1/1.3,vw/2,vh/2);$('zfit').onclick=()=>{camHome=null;fitAll();if(mode==='run'||mode==='report'){follow=null;camT={...cam}}};

const ptr=new Map();let g=null;
const loc=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
cv.addEventListener('pointerdown',e=>{if(hold&&hold.ask&&cancelAsk()){e.preventDefault();return}camT=null;camHome=null;cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,loc(e));
 if(ptr.size===1){const p=loc(e);g={x:p.x,y:p.y,cx:cam.x,cy:cam.y,moved:false,pinch:false}}
 else if(ptr.size===2){const[a,b]=[...ptr.values()];g={pinch:true,moved:true,d:Math.hypot(a.x-b.x,a.y-b.y),s:cam.s,w:toWorld((a.x+b.x)/2,(a.y+b.y)/2)}}});
cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId)||!g)return;ptr.set(e.pointerId,loc(e));
 if(ptr.size>=2&&g.pinch){const[a,b]=[...ptr.values()],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};cam.s=g.s*Math.hypot(a.x-b.x,a.y-b.y)/g.d;clampCam();cam.x=g.w.x-m.x/cam.s;cam.y=g.w.y-m.y/cam.s;clampCam()}
 else if(ptr.size===1&&!g.pinch){const p=loc(e),dx=p.x-g.x,dy=p.y-g.y;if(Math.hypot(dx,dy)>8){g.moved=true;follow=null}if(g.moved){cam.x=g.cx-dx/cam.s;cam.y=g.cy-dy/cam.s;clampCam()}}});
const up=e=>{if(!ptr.has(e.pointerId))return;const p=ptr.get(e.pointerId);ptr.delete(e.pointerId);
 if(g&&!g.moved&&!g.pinch&&ptr.size===0)tap(toWorld(p.x,p.y));if(ptr.size===0)g=null};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);if(!ptr.size)g=null});
cv.addEventListener('wheel',e=>{e.preventDefault();const p=loc(e);zoomAt(e.deltaY<0?1.12:1/1.12,p.x,p.y)},{passive:false});

/* ================= editing ================= */
function floatCost(n,label){if(!n)return;const d=document.createElement('div');d.className='float'+(n>0?' plus':'');d.innerHTML=`<b>${n>0?'+':'-'}${UB?Math.round(Math.abs(n)/10).toLocaleString()+' supplies':'$'+Math.abs(n).toLocaleString()}</b><span>${label}</span>`;stage.appendChild(d);setTimeout(()=>d.remove(),1900)}
function fail(t){sfx('ui.error');msg={t,err:1};renderHint()}
let follow=null;
let rsel=null,rstatHTML='';
function runTap(w){let best=null,bd=60;sim&&OCC.forEach((o,i)=>{const p=pos[i];if(!p||(curDD&&curDD.P[i]&&curDD.P[i].away))return;const d=Math.hypot(w.x-p.x,(w.y-(p.y-40))*.7);if(d<bd){bd=d;best=i}});
 if(best!=null){follow=best;rsel=null;rstat();return}
 const pk=sim?pickRun(w):null;rsel=pk&&!(rsel&&JSON.stringify(rsel)===JSON.stringify(pk))?pk:null;follow=null;camT=null;rstat()}
function pickRun(w){const pk=pick(w);if(pk)return pk;const c=Math.floor(w.x/CW),L=Math.floor((w.y-SKY)/LH)+1,k=key(L,c);return B.rooms[k]?{k}:null}
const lvl=(v,a,b,t)=>v<a?`<b class="ok">${t[0]}</b>`:v<b?`<b class="meh">${t[1]}</b>`:`<b class="bad">${t[2]}</b>`;
const SR=(l,v)=>`<div class="sr"><span>${l}</span>${v.startsWith('<b')?v:`<b>${v}</b>`}</div>`,WHY=t=>`<div class="why">${t}</div>`,BAR=(f)=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,f*100))}%"></i></div>`;
const GIFTN={parts:'a spare part',food:'20 meals of canned food',meds:'a first aid kit',candles:'a box of candles'},MNAME={gen:'generator',well:'well pump',fan:'fan',crank:'crank blower',ejector:'toilet pump',codet:'CO detector',filter:'air filter',wfilter:'water filter'};
function mCond(w,d){const B0=sim.brks||[],L=sim.log||[];if(sim.days[d]&&(sim.days[d].brokenAll||[]).includes(w))return 0;let st=0;for(const e of L)if((e.k==='fixed'||e.k==='svc')&&e.w===w&&e.d<=d)st=Math.max(st,e.d);const nb=B0.find(b=>b.what===w&&b.d>d),end=nb?nb.d:st+95;return Math.max(.04,Math.min(1,(end-d)/Math.max(1,end-st)))}
function mRows(ws,d,dd){let h='';for(const w of ws){if(!(sim.mech||[]).includes(w))continue;const br=(dd.brokenAll||[]).includes(w),c=mCond(w,d),pc=Math.round(c*100);h+=SR(MNAME[w][0].toUpperCase()+MNAME[w].slice(1),br?'<b class="bad">broken</b>':`<b class="${c<.3?'bad':c<.6?'meh':'ok'}">${pc}%</b>`)+BAR(br?0:c);if(!br&&mode==='run'){const done=runDec[d+'svc'];h+=done?WHY(done===w?'Being serviced today.':'Someone is already servicing something today.'):(dd.spares>0?`<button class="svcB" data-w="${w}">Service it \u00b7 1 spare part (${dd.spares} left)</button>`:WHY('No spare parts to service it. A supply run can find some.'))}else if(br){const fx=(dd.fixing||[]).find(z=>z[0]===w);if(fx)h+=WHY(fx[1]==='parts'?'Being fixed now with a spare part.':'Being patched up without parts. It takes a few days.');else if(mode==='run'){const D=Math.floor(dayF),gone=runDec[D+'go']!=null;h+=gone?WHY('Someone is out looking for spare parts.'):`<button class="svcB" data-fix="${w}">Send someone for spare parts</button>`}else h+=WHY('Waiting on spare parts, tools or a handy person.')}}return h}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.svcB[data-fix]');if(!b||!sim||mode!=='run')return;const di=Math.min(Math.floor(dayF),sim.days.length-1),dd=sim.days[di],fr=dayF%1,D=fr<.83?Math.max(1,Math.floor(dayF)):Math.floor(dayF)+1,ad=OCC.map((q,j)=>j).filter(j=>OCC[j].role==='adult'&&dd.P[j]&&dd.P[j].alive&&!dd.P[j].away&&!(dd.P[j].ill>55)).sort((x,y)=>(OCC[y].scav?2:0)-(OCC[x].scav?2:0)||dd.P[x].dose-dd.P[y].dose);if(!ad.length)return;runDec[D+'go']=ad[0]+':parts'+(D===Math.floor(dayF)?'@'+Math.min(.85,fr+.01).toFixed(3):'');sim=simulate(B,runSeed,runDec);sim.mom=moments(sim);for(const x of sim.mom.holds)if(x.t<=dayF+1e-6)x.done=1;runSave();renderRun(di)});
document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('#candT')||!sim||mode!=='run')return;const di=Math.min(Math.floor(dayF),sim.days.length-1),cur=sim.days[di].cpol||'all',D=di;runDec[D+'cand']=cur==='ration'?'all':'ration';sim=simulate(B,runSeed,runDec);sim.mom=moments(sim);for(const x of sim.mom.holds)if(x.t<=dayF+1e-6)x.done=1;runSave();renderRun(di)});
/* tap a Water / Food / Fuel / Bad air bar: where it comes from, what goes out each day, how long it lasts */
function resInfo(res,a,dd,day){const R=sim.B.rooms,D=sim.days,N=n=>Math.round(n*10)/10,wk=(f,n=7)=>{let s=0,c=0;for(let j=Math.max(1,day-n+1);j<=day;j++)if(D[j]){s+=f(D[j])||0;c++}return c?s/c:0},ok=v=>`<b class="ok">${v}</b>`,bad=v=>`<b class="bad">${v}</b>`,meh=v=>`<b class="meh">${v}</b>`,cnt=t=>Object.values(R).filter(r=>r.t===t).length,WHY=t=>`<div class="why">${t}</div>`;let h='';
 if(res==='food'){const eat=wk(x=>x.eatD),grow=wk(x=>x.growD),net=grow-eat,left=dd.food||0;
  h+=SR('On hand',`${Math.round(left)} meals`)+(a.meals?`<div class="bar"><i style="width:${Math.min(100,left/a.meals*100)}%"></i></div>`:'')+SR('Pantry space',`${cnt('pantry')} pantr${cnt('pantry')===1?'y':'ies'} \u00b7 ${a.meals||0} meals`);
  h+=SR('Eaten per day',`${N(eat)} meals`)+SR('Grown per day',grow>0?ok(N(grow)+' meals'):meh('nothing yet'))+SR('Each day',net>=0?ok('+'+N(net)+' meals'):bad(N(net)+' meals'))+SR('Lasts',net>=0?ok('as long as the crops grow'):left<=0?bad('empty'):(left/-net<10?bad:left/-net<30?meh:ok)(Math.floor(left/-net)+' more days'));
  h+=WHY(`${a.grow?`${a.grow} grow room${a.grow>1?'s':''}${a.aqua?' and the fish tank':''} ${a.grow>1||a.aqua?'add':'adds'} food once the first crop is in${a.seeds?' (seed stock speeds it up)':''}. `:'No grow room: nothing new comes in except supply runs and gifts. '}${a.kitchen?'The kitchen stretches every meal about 12%.':'A kitchen would stretch every meal about 12%.'}${net<0&&a.grow?` To break even you need about ${Math.ceil(-net/2/(a.seeds?1.6:1))} more grow room${Math.ceil(-net/2/(a.seeds?1.6:1))>1?'s':''}.`:''}`);return['Food',h]}
 if(res==='water'){const drink=wk(x=>x.drinkD);if(a.well){h+=SR('Source',`${a.wellType==='deep'?'deep':'shallow'} well`)+SR('Per day',ok('as much as you pump'))+SR('Used per day',`${N(drink)} L`)+SR('Filter',a.filtered?ok('yes'):meh('no \u00b7 can get contaminated'))+WHY('A well never runs dry while its pump works. If the pump breaks, you drink from the backup tanks until it\u2019s fixed.')}
  else{const left=dd.water||0;h+=SR('Source','stored tanks')+SR('On hand',`${Math.round(left)} L`)+(a.tanks?`<div class="bar"><i style="width:${Math.min(100,left/a.tanks*100)}%"></i></div>`:'')+SR('Tank space',`${a.tanks||0} L`)+SR('Drunk per day',`${N(drink)} L`)+SR('Lasts',drink?((left/drink<10?bad:meh)(Math.floor(left/drink)+' more days')):'')+WHY('Tanks only go down. A well in the water room would keep it coming.')}return['Water',h]}
 if(res==='fuel'){const g=a.gen;if(!g)return['Fuel',WHY('No generator.')];h+=SR('Generator',g.solar?'solar':'diesel')+(dd.fuelLeft!=null?SR('Diesel left',(dd.fuelLeft<6?bad:dd.fuelLeft<12?meh:ok)(dd.fuelLeft+' days')):'')+SR('Started with',`${a.fuelDays} days`)+SR('Battery bank',g.battery?'yes \u00b7 doubles it':'no')+SR('Schedule',g.sched==='six'?'6 hours a day \u00b7 triples it':'always on')+(a.growOil?SR('Oilseed rooms',String(a.growOil))+(g.bio?SR('Biodiesel per day',ok('+'+a.growOil*(g.battery?2:1)*(g.sched==='six'?3:1)+' days of fuel'))+SR('Burned per day','1 day of fuel'):SR('Biodiesel',bad('no biodiesel kit \u00b7 the oil goes nowhere'))):'')+WHY(g.solar?'Solar doesn\u2019t need diesel.':'The generator burns the same amount whatever it powers, so more rooms don\u2019t burn more fuel. When the diesel is gone, lights, electric fans, pumps and grow lights all stop.'+(a.growOil&&g.bio?` Oilseed needs grow lights until the first harvest on day ${a.seeds?14:21}; it then pays back everything it grew, and keeps adding more each day.`:'')+(a.growOil&&!g.bio?' Add the Biodiesel kit to the generator to turn the oilseed into fuel.':''));return['Fuel',h]}
 if(res==='air'){h+=SR('CO\u2082',`${Math.round((450+(dd.co2||0)*55)/10)*10} ppm`)+SR('Air intakes',String(a.intakes))+SR('Crank fans',String(a.crank))+SR('Electric fans',a.elec?`${a.elec}${dd.power?'':' \u00b7 '+bad('no power')}`:'0')+WHY('Every person breathes out CO\u2082. Vents let fresh air in; fans push more through. More people need more vents.');return['Fresh air',h]}
 return['',h]}
function rstat(){const el=$('rstat');if(!rsel||!sim||(mode!=='run'&&mode!=='report')){el.classList.remove('on');rstatHTML='';return}
 const a=sim.a,day=Math.min(Math.floor(dayF),sim.days.length-1),dd=sim.days[day],f=sim.flags||{},R=sim.B.rooms,d=dd.d;
 const here=dd.P.map((q,i)=>({...q,o:OCC[i]})).filter(q=>!q.away&&q.alive),need=here.reduce((t,q)=>t+(WT[q.o.role]||1),0);
 const vis=(sim.visits||[]).filter(v=>v.out&&v.d<=d),rad=k=>{const x=a.fs&&a.fs[k];if(x==null)return'';const g=Object.values(R).some(r=>r.t==='airlock'&&r.geiger),v=dd.I*x;return g?SR('Radiation here',`${reading(v)} mR/hr \u00b7 <b class="${v>25?'bad':v>SAFE?'meh':'ok'}">${geigerTxt(v)}</b>`):SR('Radiation getting in',lvl(x,.05,.15,['very little','some','a lot']))+SR('How bad now','<b class="meh">no Geiger counter</b>')};
 const air=()=>SR('Air',lvl(dd.co2||0,5,50,['fresh','stuffy','bad']));let h='',t='';
 if(rsel.res){const r0=resInfo(rsel.res,a,dd,day);t=r0[0];h=r0[1]}else if(rsel.sh){t='Hatch';const sh=sim.B.shaft;h+=SR('Door',sh.door==='blast'?'blast door':'steel hatch')+SR('Lock bar',sh.lock?'yes':'<b class="meh">no</b>')+SR('Alarm or cameras',sh.alarm||sh.cams||sh.motion?'yes':'no')+SR('Supply runs',String(sim.runs.filter(r=>r.d<=Math.floor(dayF)).length))+((sh.alarm||sh.cams||sh.motion||sh.flood)?SR('Security power',dd.power||sh.secbat?'on':'<b class="bad">off</b>'):'')+(sh.watch?SR('Night watch','yes'):'');
  const VT={miss:'walked past without finding you',bang:'banged on the hatch and left',trap:'looters dragged a wrecked car over the hatch',refused:'knocked, you didn\u2019t open',steal:'a hungry kid snuck in and ate',caught:'a kid snuck in and got caught',robbed:'looters got in and took supplies',fight:'looters got in; there was a fight',flee:'looters got in and were chased off',join:'a family came in to stay',kidjoin:'Jojo, the hungry kid, came down to stay',weirdos:'the kid called you weirdos, took the food and ran',deal:'Mr. Thorne moved in with diesel, lumber and steel. Nobody can stand him',gave:'gave water to the couple who bought your house',pit:'fell into the fake hatch',blocked:'a bulldozer hit the concrete blocks',lit:'floodlights came on and they ran',shutoff:'a bulldozer got shut off remotely',scrape:'a bulldozer couldn\u2019t rip the door off',torn:'a bulldozer tore the hatch off',dropped:'left supplies at the escape hatch',tribute:'paid the Colonel\u2019s gang a third of the food and water',repelled:'fought off the Colonel\u2019s gang',sacked:'the Colonel\u2019s gang took nearly everything',fed:'gave a hungry kid some food',pried:'looters pried the hatch open with tools',blown:'looters blew the hatch open with explosives',held:'looters set off a bomb on the blast door. It held',ransom:'paid raiders to let their hostage go',shot:'raiders killed their hostage when you wouldn\u2019t open',shared:'left food and water in the shaft for the crowd',camped:'a crowd camped on the hatch for days',mobbed:'a crowd broke in and grabbed supplies'};
  const WHO={hostage:'raiders with a hostage',crowd:'a crowd',owners:'the buyers',crew:'the billionaire\u2019s men',kid:'a kid',raid:'looters',knock:'a family',dozer:''};h+=vis.length?vis.map(v=>WHY(`Day ${v.d}: ${v.t==='crew'?'The billionaire\u2019s men: ':''}${VT[v.out]||v.out}${v.after?' ('+(VT[v.after]||v.after)+')':''}`)).join(''):WHY('No visitors yet.');
  const rs=(sim.runs||[]).filter(r=>r.d<=d);if(rs.length)h+=rs.map(r=>WHY(`Day ${r.d}: ${OCC[r.i].name} went out${r.suit===2?' in a homemade suit':r.suit?' in a suit':''}${r.sold?(r.pal?' to the old house. The buyers let them grab a few things,':r.guilt?' to the old house and ran the buyers off at gunpoint,':r.scared?' to the old house and chased the buyers off,':' to the old house. The buyers fought them off,'):''} and ${r.died?'never came back':r.ok?'came back with '+([r.food?'food':'',r.water?'water':'',r.med?'medicine':'',r.fuel?r.fuel+' days of diesel':r.fix==='fuel'?'diesel':'',r.fix==='parts'?'spare parts':'',r.wood?r.wood+' days of firewood':'',r.pts?'building supplies':''].filter(Boolean).join(' and ')||'a few things'):'came back empty-handed'}${r.hot&&!r.died?' (walked through a hot spot of fallout)':''}${r.hurt&&!r.died?', hurt':''}${r.followed?'. Someone followed them home.':''}`)).join('')}
 else if(rsel.v!=null){t='Air vent';const v=a.vents.find(z=>z.c===rsel.v);h+=air()+SR('Working',v&&v.ok?'yes':'<b class="bad">no, it doesn\u2019t reach a room</b>');if(v&&v.fan&&v.fan!=='none')h+=SR('Blower',dd.broken&&(dd.broken==='crank'||dd.broken==='fan')?'<b class="bad">broken</b>':v.fan==='electric'&&!dd.power?'<b class="bad">no power</b>':'running');
  h+=mRows([v&&v.fan==='crank'?'crank':null,v&&v.fan==='electric'?'fan':null,v&&v.filt?'filter':null].filter(Boolean),d,dd);h+=WHY(`Air in the bunker is enough for about ${(Math.round(a.cap*10)/10)} people. You have ${Math.round(need*10)/10}.`)}
 else{const k=rsel.k,r=R[k];if(!r){rsel=null;return rstat()}t=ROOMS[r.t].n;
  if(r.t==='pantry'){const f0=sim.days[0].food,food=dd.food;t='Pantry';h+=SR('Food',`${Math.round(food)} meals`)+BAR(food/f0)+(a.spares||dd.spares?SR('Spare parts',`${dd.spares||0} repairs left`):'')+(dd.brokenAll&&dd.brokenAll.length?SR('Broken',`<b class="bad">${dd.brokenAll.length}</b>`):'')+SR('Eaten per day',`about ${Math.round(need*10)/10} meals`)+SR('Lasts',need?`${Math.floor(food/need)} more days`:'\u2014');
   const ev=[];if(f.mice&&f.mice<=d&&!a.sealed)ev.push(`Day ${f.mice}: mice got in and ruined about 40%`);
   for(const v of vis){if(v.out==='steal')ev.push(`Day ${v.d}: a hungry kid ate some`);if(v.out==='caught')ev.push(`Day ${v.d}: a kid grabbed a few cans`);if(v.out==='robbed')ev.push(`Day ${v.d}: looters took about 40%`);if(v.out==='fight')ev.push(`Day ${v.d}: looters took about 25%`)}
   if(dd.growing)ev.push('The grow room is adding food every day');if(!ev.length)ev.push('Only eating so far.');h+=ev.map(WHY).join('');
   const robbed=vis.find(v=>v.out==='robbed');h+=SR('Medical supplies',robbed&&!dd.meds?`<b class="bad">stolen day ${robbed.d}</b>`:dd.meds?dd.meds+' use'+(dd.meds===1?'':'s')+' left':'<b class="meh">none</b>')+SR('Vitamin C',a.vitc?'yes':'<b class="meh">none</b>');
   h+=SR('Toilet paper',dd.tpD==null?(a.tp==='lots'?'plenty':a.tp==='some'?'30 days':'<b class="bad">none</b>'):dd.tpD<=0?'<b class="bad">out \u00b7 send someone for more</b>':dd.tpD>=300?'plenty':`${dd.tpD} days left`)+SR('Tools',a.tools?(robbed?`<b class="bad">stolen</b>`:'yes'):'none')}
  else if(r.t==='bath'){const fl=r.flush,ppl=here.filter(q=>!q.o.dog).length,san=dd.san||0;
   h+=SR('Toilet',{bucket:'bucket',compost:'composting toilet',gravity:'gravity toilet',ejector:'pump toilet'}[fl]||fl)+SR('Smell',lvl(san,.05,1.5,['clean','smelly','filthy']));
   h+=WHY('The fumes are germs. The worse the smell, the faster everyone gets sick.');
   const why=[];if(ppl>4*a.nBaths&&d>=3)why.push(`${ppl} people sharing ${a.nBaths===1?'one bathroom':a.nBaths+' bathrooms'} (4 each is the limit)`);
   if(fl==='bucket'&&d>=8)why.push('The bucket is full after a week');if(fl==='gravity'&&a.bathL!==1&&d>=3)why.push('This bathroom is too deep for a gravity toilet. It only drains from the top floor, 8 ft down. Move the bathroom up, or switch to a pump or composting toilet');if(fl==='ejector'&&!dd.power)why.push('The pump toilet has no power');
   if((dd.tpD!=null?dd.tpD<=0:(a.tp==='none'||!a.tp))&&d>=3)why.push('No toilet paper. Send someone out for more');if(!a.pad&&dd.mess)why.push('Biscuit has nowhere to go');
   if(r.shower)why.push('The shower is cutting the smell in half');h+=(why.length?why:['Nothing wrong right now']).map(WHY).join('')}
  else if(r.t==='water'){const w0=sim.days[0].water;h+=a.well?SR('Source',(dd.broken==='well'?'<b class="bad">well pump broken</b>':'well'))+(a.tanks?SR('Tank water',`${Math.round(dd.water)} L`):''):SR('Water',`${Math.round(dd.water)} L`)+BAR(dd.water/w0)+SR('Used per day',`about ${Math.round(4*need)} L`)+SR('Lasts',need?`${Math.floor(dd.water/(4*need))} more days`:'\u2014');
   h+=SR('Drainage',{none:'none',sump:dd.power?'sump pump running':'<b class="bad">sump pump, no power</b>',gravel:'gravel drain'}[r.drain||'none']);if(a.well)h+=SR('Well seal',r.seal?'yes':'<b class="meh">no</b>');
   if(f.dirty&&f.dirty<=d)h+=WHY(`Day ${f.dirty}: fallout got into the well water`);if(f.sep&&f.sep<=d)h+=WHY(`Day ${f.sep}: sewage is seeping into the well`)}
  else if(r.t==='gen'){h+=SR('Power',dd.power?'<b class="ok">on</b>':'<b class="bad">off</b>');if(f.fuelOut&&f.fuelOut<=d)h+=WHY(`Day ${f.fuelOut}: out of diesel`);else h+=SR('Diesel',`about ${Math.max(0,Math.round(a.fuelDays-d))} days left`);if(dd.broken==='gen')h+=WHY('Broken down. Spare parts fix it fast; tools or a handy person can patch it in a few days.');h+=SR('Exhaust pipe',r.exhaust?'yes':'<b class="bad">no</b>')}
  else if(r.t==='rec'){const on=dd.power;h+=SR('Things to do',[r.games?'board games':'',r.radio?'radio':'',r.tv?(on?'TV':'TV (no power)'):'',r.console?(on?'game console':'console (no power)'):'',r.sunlamp?(on?'daylight lamp':'lamp (no power)'):''].filter(Boolean).join(', ')||'just a couch');const fs=(sim.breaks||[]).filter(b=>b.kind==='fight'&&b.d<=d);if(fs.length)h+=fs.slice(-3).map(b=>WHY(`Day ${b.d}: ${OCC[b.i].name} and ${OCC[b.with].name} got into a fight${b.hurt!=null?' and '+OCC[b.hurt].name+' got hurt':''}`)).join('')}
  else if(r.t==='airlock'){if(r.geiger)h+=SR('Geiger counter',`${reading(dd.I)} mR/hr \u00b7 <b class="${dd.I>SAFE?'bad':'ok'}">${geigerTxt(dd.I)}</b>`);else h+=SR('Outside','no Geiger counter, no way to tell')}else if(r.t==='storage'){h+=SR('Holds','about 300 meals of rice and beans')+SR('Mice','can\u2019t get in')}
  else if(r.t==='bunk'){const bedsN=a.beds.length,ppl=here.filter(q=>!q.o.dog).length;h+=SR('Beds',`${bedsN} for ${ppl} people`+(ppl>bedsN?' (the rest sleep on the floor)':''))+SR('Heat',dd.cold?'<b class="bad">cold</b>':r.heat==='none'?'none yet':'warm')+air()}
  else if(r.t==='grow'){h+=SR('Lights',dd.power?'<b class="ok">on</b>':'<b class="bad">off, needs power</b>')+SR('Growing',dd.growing?'adding food daily':d<21?'not ready yet (day 21)':'<b class="bad">stopped</b>')}
  else h+=air();
  h+=mRows(r.t==='gen'?['gen']:r.t==='water'?['well','wfilter']:r.t==='bath'?['ejector']:r.t==='bunk'?['codet']:[],d,dd);
  if((f.flooded||[]).includes(k)&&f.storm<=d)h+=WHY(`Day ${f.storm}: a storm flooded this room`);
  if(needsPower(r)&&r.t!=='grow')h+=SR('Power',dd.power?'<b class="ok">on</b>':'<b class="bad">off</b>');
  if(r.t==='tunnel')h+=WHY('The far end of the tunnel opens to the surface, so this is always the most radioactive room. Nobody lives here, so it only matters while someone walks through. Lead lining halves it')
  h+=rad(k)}
 let cw='';if(rsel.k){try{const ci=capIssues(a,dd)[rsel.k];if(ci)cw=`<p class="rwarn">\u2715 ${ci[0].toUpperCase()+ci.slice(1)}</p>`}catch(e){}}const html=`<button class="x" id="rsx">\u00d7</button><h4>${t} \u00b7 day ${d}</h4>${cw}${h}`;if(html!==rstatHTML){el.innerHTML=html;rstatHTML=html;$('rsx').onclick=()=>{rsel=null;rstat()};el.querySelectorAll('.svcB[data-w]').forEach(b=>b.onclick=()=>{const D=Math.max(1,Math.floor(dayF));runDec[D+'svc']=b.dataset.w;runDec[D+'svcT']=+(dayF%1).toFixed(3);sim=simulate(B,runSeed,runDec);sim.mom=moments(sim);for(const x of sim.mom.holds)if(x.t<=dayF+1e-6)x.done=1;runSave();rstatHTML='';rstat()})}el.classList.add('on')}
function runTap0(w){let best=null,bd=60;sim&&OCC.forEach((o,i)=>{const p=pos[i];if(!p)return;const d=Math.hypot(w.x-p.x,(w.y-(p.y-40))*.7);if(d<bd){bd=d;best=i}});follow=best;if(best==null)camT=null}
function pick(w){
 if(B.shaft){const sc=B.shaft.c;if(w.x>sc*CW&&w.x<sc*CW+CW&&w.y>SKY-40&&w.y<ly(B.shaft.depth)+LH)return{sh:1}}for(let i=0;i<(B.hatches||[]).length;i++){const h=B.hatches[i],sc=h.c;if(w.x>sc*CW&&w.x<sc*CW+CW&&w.y>SKY-40&&w.y<ly(h.depth)+LH)return{sh:1,hx:i}}
 for(const c in B.vents){const vx=ventX(+c),e=topRoom(B,+c);const top=e?ly(e):SKY;
  if(w.y>=SKY-110&&w.y<top&&w.x>vx-24&&w.x<vx+56)return{v:+c};
  if(e&&w.y>=top&&w.y<top+115&&((Math.abs(w.x-vx)<24)||(w.y<top+50&&w.x>vx-80&&w.x<vx)))return{v:+c}}
 for(const k in B.rooms){const r=B.rooms[k],[L,c]=unkey(k);
  if(r.t==='gen'&&r.exhaust&&Math.abs(w.x-(c*CW+30))<16&&w.y>SKY-70&&w.y<ly(L))return{k};
  if(r.t==='gen'&&r.solar&&w.x>c*CW+60&&w.x<c*CW+200&&w.y>SKY-70&&w.y<SKY)return{k};
  if(r.t==='water'&&r.src!=='tanks'&&Math.abs(w.x-(c*CW+53))<18&&w.y>ly(L)+LH-10&&w.y<ly(r.src==='deep'?AQ:GW)+LH/2+20)return{k};
  if(r.t==='bath'&&(r.flush==='gravity'||r.flush==='ejector')&&w.x>c*CW&&w.x<c*CW+CW&&w.y>ly(sepL(B.rooms,k))+LH-10&&w.y<ly(sepL(B.rooms,k))+LH+55)return{k}}
 return null}
function tap(w){
 if(mode!=='build'){runTap(w);return}
 if(moveK){const c0=Math.floor(w.x/CW),L0=w.y<SKY?0:Math.floor((w.y-SKY)/LH)+1,k0=key(L0,c0);if(L0<1||c0<0||c0>=W||k0===moveK){moveK=null;msg=null;render();return}const v=moveCheck(k0);if(!v.ok)return fail(v.why);const before=cost(B);push();B=v.nb;const mv=moveK;moveK=null;sel={k:k0};sfx('build.dig');const n=before-cost(B);floatCost(n,v.swap?'SWAPPED':'MOVED');msg=null;save();render();return}
 const c=Math.floor(w.x/CW);if(c<0||(c>=W&&(tool||w.y>=SKY+20)))return;
 const surface=w.y<SKY,L=surface?0:Math.floor((w.y-SKY)/LH)+1;
 if(!tool){
  const pk=pick(w);if(pk){sel=pk;msg=null;render();return}
  if(w.y<SKY+20){const as=assetLayout(B).find(z=>w.x>z.x-10&&w.x<z.x+z.w+10&&w.y>SKY-230);if(as){sel={as:as.a.id};msg=null;render();return}}
  if(surface&&B.vents[c]){sel={v:c};msg=null;render();return}
  if(!surface&&B.rooms[key(L,c)]){const r0=B.rooms[key(L,c)];sel={k:r0.t==='workshop2'?r0.of:key(L,c)};msg=null;render();return}
  sel=null;msg=null;render();return}
 if(tool==='vent'){
  if(B.vents[c])return fail('There\u2019s already a vent in that spot.');
  if(!surface&&!B.rooms[key(L,c)])return fail('Vents go on the surface. Tap the sky above a room.');
  const before=cost(B);push();B.vents[c]={...DEF.vent};
  if(cost(B)>budget(B)){B=JSON.parse(hist.pop());return fail('Over budget.')}
  floatCost(before-cost(B),'AIR VENT');sfx('build.vent');sel={v:c};tool=null;msg=null;save();render();return}
 if(surface)return fail(`${ROOMS[tool].n} goes underground. Tap the dirt.`);
 if(L>BUILD)return fail(`Too deep. You can build down to ${BUILD*FT} ft; below that is groundwater and rock.`);
 const k=key(L,c);if(B.rooms[k])return fail('Something is already there. Tap it to change or remove it.');
 const sh=B.shaft;
 if(tool==='shaft'){for(let l=1;l<=L;l++)if(B.rooms[key(l,c)])return fail('The ladder needs clear ground all the way down.');
  const before=cost(B);push();let ns={sh:1};if(!sh||c===sh.c)B.shaft={c,depth:L,door:sh?sh.door:'hatch'};else{B.hatches=B.hatches||[];const hi=B.hatches.findIndex(h=>h.c===c);if(hi>=0){B.hatches[hi].depth=L;ns={sh:1,hx:hi}}else{B.hatches.push({c,depth:L,door:'hatch',lock:0,alarm:0,pitcam:0});ns={sh:1,hx:B.hatches.length-1}}}if(cost(B)>budget(B)){B=JSON.parse(hist.pop());return fail('Over budget.')}
  floatCost(before-cost(B),`HATCH + LADDER \u00b7 ${L*FT} FT`);sfx('build.ladder');sel=ns;tool=null;msg=null;save();render();return}
 if(onShaft(L,c))return fail('That\u2019s where the ladder runs.');
 if(UB&&![key(L,c-1),key(L,c+1),key(L-1,c),key(L+1,c)].some(n=>B.rooms[n]))return fail('Dig next to a room you already have.');
 const k2=key(L,c+1);if(tool==='workshop'&&(c+1>=W||B.rooms[k2]||(sh&&sh.c===c+1&&L<=sh.depth)))return fail('The workshop is two rooms wide. It needs an empty space to its right.');
 const before=cost(B);push();B.rooms[k]={t:tool,...DEF[tool]};if(tool==='workshop')B.rooms[k2]={t:'workshop2',of:k,...DEF.workshop2};
 if(cost(B)>budget(B)){const need=cost(B)-before,left=budget(B)-before;B=JSON.parse(hist.pop());return fail(`That costs ${fmt(need)} at ${(L-1)*FT} ft down. You have ${fmt(left)}.`)}
 floatCost(before-cost(B),`${ROOMS[tool].n.toUpperCase()} \u00b7 ${(L-1)*FT} FT DOWN`);sfx('build.dig');sel={k};tool=null;msg=null;save();render();
}
function setOpt(kk,v){if(typeof v==='string'&&/^\d+$/.test(v))v=+v;const o=sel.sh?selSh():sel.k?B.rooms[sel.k]:B.vents[sel.v];if(o[kk]===v)return;sfx('build.upgrade');const before=cost(B);push();o[kk]=v;if((kk==='heat'&&v!=='stove')||(kk==='cook'&&v!=='pellet'))o.woodx=0;if(sel.sh&&kk==='door'&&v!=='hatch'&&o.lock)o.lock=0;if(sel.k&&o.t==='workshop'&&(kk==='roof'||kk==='lead')){const[L0,c0]=unkey(sel.k),p2=B.rooms[key(L0,c0+1)];if(p2)p2[kk]=v}
 if(cost(B)>budget(B)){B=JSON.parse(hist.pop());fail('Over budget.');return}
 const n=before-cost(B);floatCost(n,n<0?'UPGRADE':'REFUND');save();render()}
function remove(){sfx('build.remove');if(UB&&(sel.sh||(sel.v!=null&&!sel.k&&(UB.baseB.vents||{})[sel.v])||(sel.k&&UB.baseRooms.has(sel.k))))return fail('That\u2019s already built. You can only take back what you added just now.');const before=cost(B);push();if(sel.sh&&sel.hx!=null)B.hatches.splice(sel.hx,1);else if(sel.sh){delete B.shaft;if(B.hatches&&B.hatches.length)B.shaft={...DEF.shaft,...B.hatches.shift()}}else if(sel.k){const r=B.rooms[sel.k],[L,c]=unkey(sel.k);if(r&&r.t==='workshop')delete B.rooms[key(L,c+1)];if(r&&r.t==='workshop2')delete B.rooms[r.of];delete B.rooms[sel.k]}else delete B.vents[sel.v];sel=null;floatCost(before-cost(B),'REMOVED');save();render()}

