/* ================= aid: helping people who pass the bunker =================
   The street scenes in draw.js (sick family, man with suitcase, campers, a woman chased
   by bandits, a runner chased by dogs) show Help / Don't help buttons (ui.js updScn).
   Pressing Help runs this flow:
     1. ask HOW to help (aidAsk), with what it costs
     2. the choice goes into runDec (D+'amb', D+'ambHow') and the sim pays the cost,
        picks who goes up (log 'ahelp' .hp) and whether they give something back (log 'gift' .auto)
     3. the visitors stop and wait; the helper walks to the hatch, climbs up, walks over (aidPlan)
     4. they talk (aidDraw): helper's line, visitor's thanks, a gift or a goodbye
     5. a NEXT card sums it up, the helper climbs back down, the visitors move on
   Sim side lives in sim.js (search 'ambHow'); scene art in draw.js drawAmb. */

const AIDO={water:'Give them water',food:'Share food \u00b7 6 meals',meds:'Patch them up \u00b7 1 medical use',talk:'Point them to the shelter \u00b7 free',scare:'Go up and run the men off',dogs:'Go up and drive the dogs off'};
const AID={
 sickfam:{q:'The sick family is begging for water. How do you help?',who:'the sick family',opts:['water','meds','food','talk'],sp:()=>SICK[0],sn:'Father',
  call:'hey! over here! wait!',
  give:{water:'here. water. boil it first if you can.',meds:'let me see her. this will sting, sweetheart.',food:'it\u2019s not much, but it\u2019s food.',talk:'lincoln high is taking people. five blocks that way.'},
  thanks:'thank you. god bless you. thank you.',bye:'come on, baby. we can make it now.'},
 suitcase:{q:'The man with the suitcase is lost and sick. How do you help?',who:'the man with the suitcase',opts:['talk','food','meds','water'],sp:()=>AO('#8a7a6a','#4a3a2a',{rig:'suitcase_man'}),sn:'Man',
  call:'hey, mister! hold up!',
  give:{talk:'the school shelter is that way. follow the fence.',food:'eat something first. you look done in.',meds:'sit. let me wrap that for you.',water:'drink. slowly.'},
  thanks:'you\u2019re the first person who stopped.',bye:'i\u2019ll find her. thank you.'},
 tent:{q:'The campers are asking for food. How do you help?',who:'the campers',opts:['food','water','talk'],sp:()=>AO('#6a5a4a','#555',{rig:'camper_a'}),sn:'Camper',
  call:'morning! you two doing okay?',
  give:{food:'here. a few cans. make them last.',water:'fill your bottles. go on.',talk:'don\u2019t stay out here. the high school has beds.'},
  thanks:'we were ready to eat the tent. thank you.',bye:'we\u2019ll pack up and head out.'},
 chase:{q:'Two men are chasing a woman and her daughter. What do you do?',who:'the woman and her daughter',opts:['scare','talk'],sp:()=>AO('#5a7fb0','#2b2018',{rig:'chase_mom'}),sn:'Mother',
  call:'HEY! leave them alone!',
  give:{scare:'back off! they\u2019re with us!',talk:'this way! the school! run!'},
  bandit:'forget it. not worth it.',
  thanks:'thank you. i thought that was it.',bye:'we\u2019ll be okay now. thank you.'},
 dogchase:{q:'A pack of dogs is chasing a runner. What do you do?',who:'the runner',opts:['dogs'],sp:()=>AO('#d04a3a','#2b2018',{rig:'runner'}),sn:'Runner',
  call:'HYAH! GET! GO ON!',
  give:{dogs:'go on! GET OUT OF HERE!'},
  thanks:'they were gonna eat me. they were actually gonna eat me.',bye:'thank you. i owe you one.'}};
const AIDACT={water:'gave water to',food:'shared food with',meds:'patched up',talk:'pointed the way to the Lincoln High shelter for',scare:'ran off the men chasing',dogs:'drove off the dogs chasing'};
const AIDGIVE={parts:'here. i don\u2019t know what it\u2019s for, but take it.',food:'take these cans. we\u2019ll manage.',meds:'we found these at the pharmacy. you need them more.',candles:'we have candles. take some.'};

function aidOn(){const A=amb&&amb.aid;return!!A&&(dayF-A.T)*2<.52}
function aidHave(o,dd){if(!dd)return true;if(o==='meds')return(dd.meds||0)>0;if(o==='food')return(dd.food||0)>=12;if(o==='water')return!!(sim.a.well||(dd.water||0)>=20);if(o==='scare'||o==='dogs')return OCC.some((q,j)=>q.role==='adult'&&dd.P[j]&&dd.P[j].alive&&!dd.P[j].away);return true}
const AIDMULTI={water:1,food:1,meds:1};
function aidAsk(v){const A=AID[v.k];if(!A)return['How do you help?',[['Never mind','no']]];const dd=sim.days[Math.min(sim.days.length-1,v.d)],I=dd&&dd.I||0,risk=I>80?' It\u2019s deadly up there, so whoever goes takes a dose.':I>15?' Whoever goes up takes a small dose.':'',pk=v.pick||[],AN={water:'water',food:'food',meds:'medicine'};
 const opts=A.opts.filter(o=>aidHave(o,dd)&&!pk.includes(o)&&(!pk.length||AIDMULTI[o]));
 return[A.q+risk+(pk.length?` <b>Taking up: ${pk.map(o=>AN[o]).join(' and ')}.</b> Anything else?`:''),[...opts.map(o=>[(pk.length?'Also '+AIDO[o][0].toLowerCase()+AIDO[o].slice(1):AIDO[o]),o]),...(pk.length?[['Go up',"go"]]:[]),['Never mind','no']]]}
function aidChoose(ask,val){if(AIDMULTI[val]){const A=AID[ask.k],pk=[...(ask.pick||[]),val],dd=sim.days[Math.min(sim.days.length-1,ask.d)],more=A.opts.some(o=>AIDMULTI[o]&&!pk.includes(o)&&aidHave(o,dd));if(more){setHold({ask:{...ask,pick:pk},l:''});return}val=pk.join(',')}else if(val==='go')val=(ask.pick||[]).join(',');
 $('askB').classList.remove('on');setHold(null);if(!amb||amb.k!==ask.k){return}
 if(val==='no'||!val){amb.ans=null;return}
 const D=ask.d;runDec[D+'amb']=ask.k;runDec[D+'ambHow']=val;sim=simulate(B,runSeed,runDec);sim.mom=moments(sim);for(const x of sim.mom.holds)if(x.t<=dayF+1e-6)x.done=1;runSave();lastDay=-1;
 const L=(sim.log||[]).find(e=>e.d===D&&e.k==='ahelp'),G=(sim.log||[]).find(e=>e.d===D&&e.k==='gift'&&e.auto),x=ambX(amb.t,0),e=entryPt();
 amb.aid={how:val,T:dayF,hp:L&&L.hp!=null?L.hp:null,gift:G?G.g:null,hurt:L&&L.hurt!=null,x,side:e.top>=x?1:-1,said:0}}
/* where the helper is while the aid plays out; plan() in draw.js asks this first */
function aidPlan(i){const A=amb&&amb.aid;if(!A||A.hp!==i||mode!=='run')return null;const u=(dayF-A.T)*2;if(u<0||u>=.62)return null;const e=entryPt(),gy=SKY-12,tx=A.x+A.side*72;
 if(u<.08)return{x:e.x,y:e.y,pose:'walk',dir:-1,fast:1};
 if(u<.13)return{x:e.top,y:lerp(e.y,gy,(u-.08)/.05),pose:'walk',dir:1,fast:1,snap:1};
 if(u<.2)return{x:lerp(e.top,tx,(u-.13)/.07),y:gy,pose:'walk',dir:tx>e.top?1:-1,fast:1,snap:1};
 if(u<.48)return{x:tx,y:gy,pose:u>.22&&u<.3&&(A.how==='scare'||A.how==='dogs')?'work':'stand',dir:-A.side,snap:1};
 if(u<.55)return{x:lerp(tx,e.top,(u-.48)/.07),y:gy,pose:'walk',dir:e.top>tx?1:-1,fast:1,snap:1};
 return{x:e.top,y:lerp(gy,e.y,(u-.55)/.07),pose:'walk',dir:1,fast:1,snap:1}}
/* the conversation and the summary card; drawAmb calls this every frame while a.aid is set */
function aidDraw(a,gy){const A=a.aid,D=AID[a.k];if(!A||!D||mode!=='run')return;const u=(dayF-A.T)*2,hp=A.hp!=null?OCC[A.hp]:null,tx=A.x+A.side*72,sp=D.sp(),say=(x,t,o,n)=>bubble(x,gy-116,t,{o,name:n},2);
 if(u>=.13&&u<.2&&hp)say(tx,D.call,hp,hp.name);
 else if(u>=.2&&u<.28&&hp)say(tx,D.give[A.how]||D.give[A.how.split(',')[0]]||D.call,hp,hp.name);
 else if(u>=.28&&u<.34&&D.bandit&&A.how==='scare')say(A.x+A.side*-220,D.bandit,BANDIT[0],'Bandit');
 else if(u>=.28&&u<.38)say(A.x,D.thanks,sp,D.sn);
 else if(u>=.38&&u<.47)say(A.x,A.gift?AIDGIVE[A.gift]:D.bye,sp,D.sn);
 if(u>=.47&&!A.said&&!hold){A.said=1;const nm=hp?hp.name:'Someone',hurt=A.hurt&&hp?` One of the men got a swing in at ${nm} before they ran`:'',gv=A.gift?` Before they left, they pressed ${GIFTN[A.gift]} into ${nm}\u2019s hands`:' They thanked you and moved on';setHold({l:`${nm} went up and ${AIDACT[A.how]||(A.how.includes(',')?'gave '+A.how.split(',').map(o=>({water:'water',food:'food',meds:'medicine'})[o]).join(' and ')+' to':'helped')} ${D.who}.${hurt}${hurt?'.':''}${gv}`})}}
/* the chasers leave once someone stands up to them */
function aidGone(a){const A=a&&a.aid;return!!A&&(A.how==='scare'||A.how==='dogs'||A.how==='talk'&&a.k==='chase')&&(dayF-A.T)*2>.32}

/* ---- FEMA / Red Cross trucks passing by: choose who leaves for the shelter ---- */
function whyGo(i,s){if(!s)return'';if(s.doomed)return'dying of radiation';if(s.sick||s.ill>40)return'sick';if(s.hurt)return'hurt';if(s.dose>=150)return'high radiation';if(s.blue)return'depressed';if(s.mo<25)return'mood very low';if(s.mo<45)return'mood low';return''}
function femaHere(d){const dd=sim.days[Math.min(sim.days.length-1,d)];return OCC.map((o,i)=>i).filter(i=>!OCC[i].dog&&!OCC[i].baby&&dd.P[i]&&dd.P[i].alive&&!dd.P[i].away)}
function femaAsk(v){const dd=sim.days[Math.min(sim.days.length-1,v.d)],here=femaHere(v.d).filter(i=>!v.sent.includes(i)),nm=i=>OCC[i].name,lst=a=>a.map(nm).join(a.length>2?', ':' and ').replace(/, ([^,]*)$/,' and $1');
 const q=`${v.rc?'The Red Cross truck':'The FEMA truck'} has room at the Lincoln High shelter: heat, hot meals, doctors. Anyone who goes is out of the bunker for good.`+(v.sent.length?` <b>Going: ${lst(v.sent)}.</b>`:' Who goes?');
 const bs=here.map(i=>{const w=whyGo(i,dd.P[i]);return[`${faceImg(OCC[i])}Send ${nm(i)}${w?` \u00b7 <span class="why2">${w}</span>`:''}`,String(i)]});
 if(here.length>1)bs.push(['Send everyone','all']);bs.push(v.sent.length?['That\u2019s everyone \u00b7 go','go']:['Nobody goes','no']);return[q,bs]}
function femaChoose(ask,val){if(val==='no'){$('askB').classList.remove('on');setHold(null);if(amb)amb.ans='no';if(TSTOP)TSTOP.ans=1;return}
 if(val!=='go'&&val!=='all'){setHold({ask:{...ask,sent:[...ask.sent,+val]},l:''});return}
 const ids=val==='all'?femaHere(ask.d):ask.sent,D=ask.d;$('askB').classList.remove('on');setHold(null);runDec[D+'femaSend']=ids.join(',');runDec[D+'femaT']=+Math.min(.85,dayF%1+.02).toFixed(3);if(ask.rc)runDec[D+'femaRC']=1;
 femaCommit();amb=null;ambGap=14}
function femaCommit(){sim=simulate(B,runSeed,runDec);sim.mom=moments(sim);for(const x of sim.mom.holds)if(x.t<=dayF+1e-6)x.done=1;runSave();lastDay=-1;if(TSTOP){TSTOP.ans=1;TSTOP.leave=Math.max(TSTOP.leave,dayF+.3)}}

/* when a parked truck arrives, people who are struggling may decide on their own to go */
function femaWantCheck(z){const D=Math.floor(dayF),dd=sim.days[Math.min(sim.days.length-1,D)];if(!dd||runDec[D+'femaSend'])return;const here=femaHere(D);if(here.length<2)return;
 const want=here.filter(i=>{const w=whyGo(i,dd.P[i]);if(!w||w==='mood low'||w==='high radiation')return false;return Math.random()<(w==='dying of radiation'||w==='mood very low'?.7:.5)});
 if(!want.length||want.length===here.length&&Math.random()<.5)return;setHold({ask:{t:'femaWant',d:D,rc:z.rc,ids:want},l:''})}
function femaWantAsk(v){const dd=sim.days[Math.min(sim.days.length-1,v.d)],nm=i=>OCC[i].name,lst=a=>a.map(nm).join(a.length>2?', ':' and ').replace(/, ([^,]*)$/,' and $1');
 return[`${v.rc?'The Red Cross truck':'The FEMA truck'} is parked outside. <b>${lst(v.ids)} ${v.ids.length>1?'have decided they\u2019re ready to leave the bunker':'has decided it\u2019s time to leave the bunker'}.</b> `+v.ids.map(i=>[nm(i),whyGo(i,dd.P[i])]).filter(x=>x[1]).map(x=>`${x[0]}: ${x[1]}.`).join(' '),[...(v.ids.length===1?[[`${faceImg(OCC[v.ids[0]])}Let ${nm(v.ids[0])} go`,'go']]:[['Let them go','go']]),['Try to talk them out of it','talk']]]}
function femaWantChoose(ask,val){$('askB').classList.remove('on');setHold(null);const D=ask.d,nm=i=>OCC[i].name,lst=a=>a.map(nm).join(a.length>2?', ':' and ').replace(/, ([^,]*)$/,' and $1');let go=ask.ids,msg='';
 if(val==='talk'){const dd=sim.days[Math.min(sim.days.length-1,D)],stay=ask.ids.filter(i=>Math.random()<(dd.P[i].mo<20?.35:.6));go=ask.ids.filter(i=>!stay.includes(i));msg=(stay.length?`${lst(stay)} agree${stay.length>1?'':'s'} to stay. `:'')+(go.length?`${lst(go)} won\u2019t be talked out of it.`:'')}
 if(go.length){runDec[D+'femaSend']=go.join(',');runDec[D+'femaT']=+Math.min(.85,dayF%1+.02).toFixed(3);if(ask.rc)runDec[D+'femaRC']=1;femaCommit()}
 if(msg)setTimeout(()=>{if(!hold)setHold({l:msg})},50)}
