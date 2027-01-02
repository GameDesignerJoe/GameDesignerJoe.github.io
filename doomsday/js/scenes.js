// Doomsday: street scenes that pass by overhead.
/* ================= scenes ================= */
let camT=null,seal=null,focus=null,focusQ=[],introStep=0,introT=0,fallT=[];
function fitAll(){const ks=Object.keys(B.rooms).concat(B.shaft?[key(B.shaft.depth,B.shaft.c)]:[]);if(!ks.length){fit();return}let c0=99,c1=-1,l1=1;for(const k of ks){const[L,c]=unkey(k);c0=Math.min(c0,c);c1=Math.max(c1,c);l1=Math.max(l1,L)}
 const pad=24,x0=c0*CW-pad,x1=(c1+1)*CW+pad,y0=SKY-150,y1=ly(l1)+LH+30;cam.s=Math.min(vw/(x1-x0),vh/(y1-y0));const mn=Math.max(vw/WW,vh/WH);if(cam.s<mn)cam.s=mn;cam.x=(x0+x1)/2-vw/2/cam.s;cam.y=(y0+y1)/2-vh/2/cam.s;clampCam()}
let camHome=null;const camSave=()=>{if(camHome==null)camHome=camT&&mode==='run'?{...camT}:{...cam}},camBack=()=>{camT=camHome?{...camHome}:null;camHome=null};
function camFor(all){const o={...cam};fit(all);const t={...cam};Object.assign(cam,o);return t}
const INTROS={
 couple:[[1,'Did you see the news tonight?'],[0,'Everyone keeps saying it could really happen.'],[1,'Then let\u2019s be ready. Let\u2019s build a bunker.'],[0,'We\u2019ve only got $30,000 saved.'],[1,'We\u2019ve got a house. A car. Credit cards.'],[0,'If the world ends, who\u2019s collecting?'],[2,'Woof!']],
 solo:[[0,'Radio says it could be any day now.'],[0,'No wife. No kids. Nobody to argue with.'],[0,'Just me, $15,000 and a shovel.'],[0,'And a house I won\u2019t be needing.'],[0,'Better start digging.']],
 neighbors:[[1,'Frank. The neighbors are digging something in their yard.'],[0,'Thirty years pouring concrete. I know a bunker when I see one.'],[2,'Are we getting one too?'],[0,'We are. And ours gets built right.'],[1,'With what? We\u2019ve got $20,000.'],[0,'And a house. And two trucks.'],[1,'You love that RV.'],[0,'I love you two more.'],[2,'Can my room have a window?'],[0,'\u2026No.']],
 family:[[0,'Your mom and dad can\u2019t get home. It\u2019s just us now.'],[1,'Grandma, are we gonna be okay?'],[0,'I\u2019ve got $15,000, this old house and a whole lot of stubborn.'],[2,'I can help dig!'],[3,'Me too!'],[0,'Bless you. Now, does anybody know how to build a bunker?'],[1,'\u2026Not me.']]};
let introHH='couple';const INTRO_=()=>INTROS[introHH],IPPL=()=>HH[introHH].ppl;
const IXof=n=>Array.from({length:n},(_,i)=>(i-(n-1)/2)*(n>3?58:72));
function startIntro(hh){introHH=hh||'couple';mode='intro';introStep=0;introT=performance.now();cam.s=vw/(3.3*CW);clampCam();updWW();cam.x=11*CW/2+110-vw/2/cam.s;cam.y=SKY-vh/cam.s*.74;clampCam();renderHud();renderIntro()}
function renderIntro(){const INTRO=INTRO_(),[sp,line]=INTRO[introStep];$('panel').innerHTML=`<div class="insp"><h3>${IPPL()[sp].name}</h3><p style="font-size:18px;color:var(--ink)">\u201c${line}\u201d</p></div><button class="go" id="nx">${introStep<INTRO.length-1?'NEXT':'START BUILDING'}</button><div class="row"><button id="skp">Skip</button></div>`;
 $('nx').onclick=nextIntro;$('skp').onclick=endIntro}
function nextIntro(){sfx('ui.page');if(introStep<INTRO_().length-1){introStep++;introT=performance.now();renderIntro()}else endIntro()}
function endIntro(){mode='build';try{localStorage.setItem('doomsday-intro','1')}catch(e){}fit();render()}
function drawIntro(){const st={alive:true,sick:false,ill:0},IP=IPPL(),IX=IXof(IP.length);IP.forEach((o,i)=>person(o,11*CW/2+IX[i],SKY-12,st));const[sp,line]=INTRO_()[introStep],sd=IP[sp],h=sd.dog?62:sd.role==='kid'?76:104;bubble(11*CW/2+IX[sp]+(sd.dog?10:0),SKY-12-h,line)}
function caption(t){if(!t)return;ctx.font="400 26px 'Lilita One',Impact,sans-serif";ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=6;ctx.strokeStyle='#000';ctx.strokeText(t,vw/2,vh-40);ctx.fillStyle='#fff';ctx.fillText(t,vw/2,vh-40)}
function sealCap(){const e=(performance.now()-seal)/1000;return e<1.4?'THE SIRENS START.':e<3.9?'EVERYONE INSIDE.':'THE HATCH SEALS.'}
function sealPos(i){const[eL,eC]=unkey(sim.a.ent),hx=eC*CW+CW/2,gy=SKY-12,fy=ly(eL)+LH-21,e=(performance.now()-seal)/1000,t0=.3+i*Math.min(.55,2.2/OCC.length);
 if(e<t0)return{x:hx+170+i*55,y:gy};if(e<t0+1.1){const k=(e-t0)/1.1;return{x:hx+(170+i*55)*(1-k),y:gy}}
 if(e<t0+2){const k=(e-t0-1.1)/.9;return{x:hx,y:gy+(fy-gy)*k}}return{x:hx+30+(i-1)*34,y:fy}}
function sealPos2(i){const[eL,eC]=unkey(sim.a.ent);return{x:eC*CW+CW/2+40+(i-(OCC.length-1)/2)*22,y:ly(eL)+LH-21}}
function drawSeal(){const e=(performance.now()-seal)/1000;ctx.fillStyle=`rgba(240,82,45,${.18+.14*Math.sin(e*8)})`;ctx.fillRect(0,0,WW,SKY-12);
 OCC.forEach((o,i)=>{if(o.guest)return;const p=sealPos(i);person(o,p.x,p.y,{alive:true,sick:false,ill:0})})}
function wrap(t,w){ctx.font='800 15px Nunito,sans-serif';const out=[];let line='';for(const wd of t.split(' ')){const tt=line?line+' '+wd:wd;if(ctx.measureText(tt).width>w&&line){out.push(line);line=wd}else line=tt}if(line)out.push(line);return out}
function drawFocus(){const t=(performance.now()-focus.t0)/1000,inn=Math.min(1,t/.8),out=t>6.2?Math.max(0,1-(t-6.2)/.8):1,a=inn*out;
 
 const g=ctx.createRadialGradient(vw/2,vh/2,vh*.15,vw/2,vh/2,vh*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${.75*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh);
 const bh=56*a;ctx.fillStyle='#000';ctx.fillRect(0,0,vw,bh);ctx.fillRect(0,vh-bh,vw,bh);
 const dog=OCC[focus.i].dog,words=dog?['Good boy.','The best boy.','He waited by the door.']:['Gone too soon.','Forever in our hearts.','It wasn\u2019t supposed to end like this.'],w=words[focus.d%3];
 ctx.globalAlpha=Math.min(1,Math.max(0,(t-.6)/.8))*out;ctx.textAlign='center';ctx.textBaseline='middle';
 const nm=focus.is.map(i=>OCC[i].name.toUpperCase()).join(', ').replace(/, ([^,]*)$/,' & $1');ctx.font="400 46px 'Lilita One',Impact,sans-serif";const fz=Math.min(46,46*(vw-30)/ctx.measureText(nm).width);ctx.font=`400 ${fz}px 'Lilita One',Impact,sans-serif`;ctx.lineWidth=7;ctx.strokeStyle='#000';ctx.strokeText(nm,vw/2,vh*.3);ctx.fillStyle='#f0522d';ctx.fillText(nm,vw/2,vh*.3);
 ctx.font="400 22px 'Lilita One',Impact,sans-serif";ctx.strokeText(`DAY ${focus.d}`,vw/2,vh*.3+40);ctx.fillStyle='#fff';ctx.fillText(`DAY ${focus.d}`,vw/2,vh*.3+40);
 ctx.globalAlpha=Math.min(1,Math.max(0,(t-2)/1))*out;ctx.font="italic 600 20px Georgia,serif";ctx.fillStyle='#e8e4dc';ctx.fillText(w,vw/2,vh-bh-26);
 ctx.globalAlpha=a;ctx.strokeStyle=t<1.3?'#6fcf5a':'#f0522d';ctx.lineWidth=2.5;ctx.beginPath();const by=bh/2+2;for(let x=0;x<=vw;x+=4){const ph=(x/vw*3+t*1.5)%1,beat=t<1.3&&ph>.45&&ph<.55?Math.sin((ph-.45)*62.8)*14:0;x?ctx.lineTo(x,vh-by-beat):ctx.moveTo(x,vh-by)}ctx.stroke();ctx.globalAlpha=1;ctx.textAlign='left'}
function stateAt(d){const st=sim&&sim.states;if(!st)return null;let r=st[0];for(const x of st)if(x.d<=d)r=x;return r}
let OUTP=[],OUTL=[],AMBF=null;function frame(t){TTf=null;BRECTS.length=0;OUTL=OUTP;OUTP=[];try{frame1(t)}finally{tripShow()}}
let TTf=null,TTk='';function tripShow(){const el=$('tripT');if(!el)return;if(!TTf||mode!=='run'){if(el.style.display!=='none')el.style.display='none';TTk='';return}const t=TTf,k=t.ts+t.col+t.lab;el.style.display='flex';if(k===TTk)return;TTk=k;el.style.borderColor=t.col;el.querySelector('b').style.color=t.col;el.querySelector('b').textContent=t.ts;el.querySelector('small').textContent=t.lab;el.style.opacity=t.neg&&Math.floor(performance.now()/300)%2?'.55':'1'}
function frame1(t){if(!UB&&(mode==='run'||mode==='report')&&sim&&sim.states&&sim.states.length>1){const st=stateAt(Math.floor(dayF)),sv=B;B=st.B;sim.a=st.a;try{frame0(t)}finally{B=sv}return}frame0(t)}
function upBtn(){const b=$('upB');if(!b)return;const n=sim&&sim.days?Math.max(0,Math.min(sim.days.length-1,Math.floor(dayF))):0,dd=sim&&sim.days&&sim.days[n],on=mode==='run'&&!UB&&!seal&&dd&&dd.P.some(HERE)&&n<sim.days.length-1;b.style.display=on?'flex':'none';if(!on)return;const g=Object.values(sim.B.rooms).some(r=>r.t==='airlock'&&r.geiger),k=g?geigerTxt(dd.I):'?';if(b._k===k)return;b._k=k;b.style.borderColor=g?geigerCol(dd.I):'#8a8f9c';$('upS').textContent=g?'outside: '+k:'no Geiger counter'}
function frame0(t){updWW();upBtn();updScn();
 const now=performance.now();
 if(mode==='build')camT=null;if(camT){cam.x+=(camT.x-cam.x)*.07;cam.y+=(camT.y-cam.y)*.07;cam.s+=(camT.s-cam.s)*.07;clampCam()}
 if(mode==='intro'&&now-introT>3400)nextIntro();
 if(mode==='run'&&seal){if((now-seal)/1000>5){seal=null;OCC.forEach((o,i)=>{pos[i]=sealPos2(i)});camT=camFor(true)}lastT=t;draw();requestAnimationFrame(frame);return}
 if(mode==='run'){if(!focus&&focusQ.length){focus={...focusQ.shift(),t0:now};sfx('sting.death');focus.is.forEach(i=>fallT[i]=now);const p=pos[focus.i]||{x:WW/2,y:SKY+300},s=vw/(1.25*CW);camSave();camT={s,x:p.x-vw/2/s,y:p.y-60-vh/2/s}}
  if(focus&&now-focus.t0>7000){focus=null;if(!focusQ.length&&follow==null)camBack()}
  if(!focus&&follow!=null&&pos[follow]){const p=pos[follow],s=Math.max(cam.s,vw/(1.7*CW));camT={s,x:p.x-vw/2/s,y:p.y-60-vh/2/s}}
  if(rsel&&(T()*10|0)%2===0)rstat();const bn=$('banner');if(follow!=null){bn.innerHTML=`Following <em>${OCC[follow].name}</em> · drag to stop`;bn.style.opacity=1}else if(mode==='run')bn.style.opacity=0}
 if(mode==='run'){const dt=Math.min(.1,(t-lastT)/1000),slow=performance.now()<slowUntil?.25:curInc&&curInc.v.out?.18:1;const nkF=dayF<1&&(!nukeT0||performance.now()-nukeT0<4800)?0:1;ambStep(dt*(focus||hold?0:1),sim.days[Math.max(0,Math.min(sim.days.length-1,Math.floor(dayF)))]);FDT=dt;{const ev=!!(curInc&&curInc.v.out)||momSlow()<1||performance.now()<slowUntil;if(ev&&!EVP&&speed>1){speed=1;TBAR();const b=$('play');if(b){b.classList.remove('spf');void b.offsetWidth;b.classList.add('spf')}}EVP=ev}let nd=dayF+dt*speed*.035*slow*momSlow()*(focus||hold?0:1)*nkF;if(!hold&&!focus&&speed>0){const h=sim.mom.holds.find(x=>!x.done&&x.t>dayF&&x.t<=nd&&(x.ask||speed<=2));if(h){h.done=1;nd=h.t;setHold(h)}}dayF=nd;if(dayF>=sim.days.length+.5&&!focus&&!focusQ.length){finish()}else{const di=Math.min(Math.floor(dayF),sim.days.length-1),dd=sim.days[di];fxStep(dt*Math.min(speed,3),sim.a,dd);events(sim.a,dd.d);visCam(dd);if(di!==lastDay){if(lastDay>=0)sfx('ui.day');lastDay=di;renderRun(di);runSave()}}}
 if(mode==='build'&&showRad)rayStep(Math.min(.05,(t-lastT)/1000),1000);else if(mode==='build')rays=[];
 lastT=t;draw();requestAnimationFrame(frame)}

