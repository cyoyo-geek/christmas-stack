import {T,canvas,camera,ray,ndc,reserve,position,capture,burst,effects,clearEffects,resize,render} from './scene.js';

const $=id=>document.getElementById(id);
const key='cyoyo.sky-plates.best';
const modes=[
  {pace:1.16,flight:1.16,goals:[5,85,4],length:13},
  {pace:1,flight:1,goals:[7,115,5],length:12},
  {pace:.79,flight:.82,goals:[9,135,6],length:11}
];
const stages=['试瓷','追金','疾风穿云'];
const active=[], captions=[];
const showPieces=[reserve[0][0],reserve[1][0],reserve[2][0]];
const trailPoint=new T.Vector3();
let best=0, mode=modes[1], state='home', returnState='home', sound=true, audio;
let score=0, streak=0, topStreak=0, stageStreak=0, elapsed=0, stage=0, next=0;
let stagePoints=0, stageHits=0, cleared=0, bonusGiven=false, launchCount=0, noticeUntil=0;
try{best=Math.max(0,Number(localStorage.getItem(key))||0);}catch{}
$('best').textContent=best;

function unlock(){
  if(!sound)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  audio??=new Audio();
  audio.resume().catch(()=>{});
}
function chime(kind){
  if(!sound||audio?.state!=='running')return;
  const notes=kind===2?[174,133]:kind===1?[374,770,1140,1480]:kind===3?[480,640,960]:[310,800+streak*11,1050];
  notes.forEach((hz,i)=>{
    const t=audio.currentTime+i*.037;
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.type=i===0?'triangle':'sine';
    osc.frequency.setValueAtTime(hz,t);
    if(i===0)osc.frequency.exponentialRampToValueAtTime(hz*.65,t+.10);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.065,t+.007);
    gain.gain.exponentialRampToValueAtTime(.001,t+.17);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);osc.stop(t+.174);
  });
}
function localTime(){return elapsed-stage*mode.length;}
function update(){
  const done=[stageHits,stagePoints,stageStreak][stage], goal=mode.goals[stage];
  const displayed=Math.min(goal,done);
  $('stage-name').textContent='第 '+(stage+1)+' / '+stages.length+' 关 · '+stages[stage];
  $('objective').textContent=['命中 '+displayed+' / '+goal+' 盘','本关得分 '+displayed+' / '+goal,'本关最长连击 '+displayed+' / '+goal][stage]+(bonusGiven?' · 达标':'');
  $('progress').max=goal;
  $('progress').value=displayed;
  $('score').textContent=score;
  $('time').textContent=Math.max(0,mode.length-localTime()).toFixed(1);
  $('combo').textContent=streak;
}
function message(text,seconds=1.5){
  $('notice').textContent=text;
  noticeUntil=elapsed+seconds;
}

function trajectory(p,u,target){
  const peak=Math.sin(Math.PI*u)**.83;
  const x=.5+p.side*((u-.54)*p.spread+p.bend*peak);
  const y=p.level-.36*peak+.076*u;
  return position(x,y,-17+25.7*u**1.39,target);
}
function move(p){
  const u=p.age/p.duration;
  trajectory(p,u,p.group.position);
  p.group.rotation.set(.46-.42*Math.sin(Math.PI*u),Math.sin((u-.41)*5)*.65,p.side*u*2.6);
  p.group.updateMatrixWorld(true);
  const stream=p.group.userData.stream;
  const points=stream.geometry.getAttribute('position');
  stream.visible=u>.08;
  stream.material.opacity=.42*Math.min(1,u*4);
  for(let i=0;i<points.count;i++){
    const v=trajectory(p,Math.max(0,u-.06-i*.027),trailPoint);
    points.setXYZ(i,v.x,v.y,v.z-.15);
  }
  points.needsUpdate=true;
}
function launch(kind,offset=0){
  const group=reserve[kind].find(g=>!g.visible);
  if(!group)return;
  const fast=(launchCount+offset)%3===0||kind===2;
  const duration=(kind===1?2.1:fast?1.49:2.26)*mode.flight*(1-stage*.055);
  const size=(kind===1?.72:kind===2?.67:.69)*(camera.aspect<.76?.80:1);
  const side=(launchCount+offset)%2===0?1:-1;
  const p={group,kind,age:0,duration,size,side,spread:.62+Math.random()*.11,bend:(Math.random()-.5)*.25,level:.69+Math.random()*.078-(offset?.11:0)};
  group.scale.setScalar(size);
  group.visible=true;
  active.push(p);
  move(p);
}
function flightBeat(){
  launchCount++;
  const index=launchCount;
  const gold=stage===0?index%7===3:stage===1?index%4===2:index%6===2;
  const kind=gold?1:stage>0&&index%5===0?2:0;
  launch(kind);
  if(stage===2&&index%3===1)launch(kind===2?0:2,1);
  next=elapsed+(stage===0?.97:stage===1?.78:.63)*mode.pace;
}
function drop(p){
  const index=active.indexOf(p);
  if(index>=0)active.splice(index,1);
  p.group.visible=false;
  p.group.userData.stream.visible=false;
}
function hit(p,device){
  if(state!=='playing'||!active.includes(p))return;
  const bad=p.kind===2;
  const points=bad?-15:(p.kind===1?25:10)+Math.min(streak,8)*2;
  score=Math.max(0,score+points);
  stagePoints=Math.max(0,stagePoints+points);
  if(bad){
    streak=0;
    message('赤盘 −15 · 连击中断');
  }else{
    streak++;
    stageHits++;
    topStreak=Math.max(topStreak,streak);
    stageStreak=Math.max(stageStreak,streak);
    if(!bonusGiven&&[stageHits,stagePoints,stageStreak][stage]>=mode.goals[stage]){
      bonusGiven=true;
      cleared++;
      score+=40;
      message('本关达标 · 奖励 +40');
    }
  }
  const point=capture(p.group);
  const label=document.createElement('span');
  label.className='points'+(bad?' bad':p.kind===1?' gold':'');
  label.textContent=(points>=0?'+':'−')+Math.abs(points);
  label.style.left=point.x+'px';label.style.top=point.y+'px';
  $('fx').append(label);
  captions.push({label,age:0});
  drop(p);
  burst(p);
  chime(p.kind);
  if(device==='touch'&&p.kind===1)navigator.vibrate?.(18);
  update();
}

function clear(){
  while(active.length)drop(active.at(-1));
  for(const {label} of captions)label.remove();
  captions.length=0;
  clearEffects();
}
function modal(title,button,help=false,end=false){
  $('heading').textContent=title;
  $('confirm').textContent=button;
  $('guide').hidden=!help;
  $('result').hidden=$('menu').hidden=$('back').hidden=!end;
  if(!$('dialog').open)$('dialog').showModal();
}
function start(){
  unlock();
  clear();
  mode=modes[Number(document.querySelector('input[name=level]:checked').value)];
  state='playing';
  elapsed=score=streak=topStreak=stage=stageHits=stagePoints=stageStreak=cleared=launchCount=0;
  bonusGiven=false;
  next=.58;
  $('dialog').close();
  $('home').hidden=true;
  $('pause').disabled=false;
  for(const g of showPieces)g.visible=false;
  launch(0);
  update();
  message('试瓷 · 点碎迎面飞来的青花');
  canvas.focus();
}
function pause(){
  if(state!=='playing')return;
  state='paused';
  modal('挑战暂停','继续挑战');
}
function finish(){
  state='ended';
  $('pause').disabled=true;
  $('notice').textContent='';
  for(const p of [...active])drop(p);
  if(score>best){
    best=score;
    $('best').textContent=best;
    try{localStorage.setItem(key,String(best));}catch{}
  }
  $('result').textContent='得分 '+score+' · 达标 '+cleared+' / 3 关 · 最长 '+topStreak+' 连击';
  chime(3);
  modal(cleared===3?'三关全破！':'挑战结束','再来一次',false,true);
}
$('start').onclick=start;
$('pause').onclick=pause;
$('help').onclick=()=>{
  returnState=state;
  state='help';
  modal('怎样点飞盘','知道了',true);
};
$('confirm').onclick=()=>{
  if(state==='ended'){start();return;}
  state=state==='paused'?'playing':returnState;
  $('dialog').close();
  if(state==='playing')canvas.focus();
};
$('menu').onclick=()=>{
  clear();$('dialog').close();
  state='home';$('home').hidden=false;$('pause').disabled=true;
  $('stage-name').textContent='三关试飞';$('objective').textContent='击碎青花和金盘，避开赤盘';
  $('score').textContent=$('combo').textContent='0';
  $('time').textContent='12.0';
  $('progress').value=0;
};
$('dialog').addEventListener('cancel',event=>{
  event.preventDefault();
  if(state!=='ended')$('confirm').click();
});
$('mute').onclick=()=>{
  sound=!sound;
  $('mute').textContent=sound?'音效 开':'音效 关';
  $('mute').setAttribute('aria-pressed',String(sound));
  if(sound)unlock();
  if(state==='playing')canvas.focus();
};
canvas.addEventListener('pointerdown',event=>{
  if(state!=='playing'||event.button!==0||!active.length)return;
  const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
  ndc.set(x/rect.width*2-1,1-y/rect.height*2);
  ray.setFromCamera(ndc,camera);
  const intersection=ray.intersectObjects(active.map(p=>p.group),true)[0];
  if(intersection){
    const direct=active.find(p=>p.group===intersection.object.parent);
    if(direct){hit(direct,event.pointerType);return;}
  }
  if(event.pointerType==='touch'){
    let nearest, bestDistance=Infinity;
    for(const p of active){
      const center=capture(p.group);
      const distance=Math.hypot(x-center.x,y-center.y);
      const radius=p.size*rect.height/(2*(camera.position.z-p.group.position.z)*Math.tan(camera.fov*Math.PI/360));
      if(distance<Math.max(23,radius+5)&&distance<bestDistance){
        nearest=p;bestDistance=distance;
      }
    }
    if(nearest)hit(nearest,event.pointerType);
  }
});
addEventListener('keydown',event=>{
  if(state!=='playing'||event.repeat)return;
  if(event.key==='Escape'){event.preventDefault();pause();}
  if(event.key==='Enter'&&document.activeElement===canvas){
    event.preventDefault();
    const target=active.filter(p=>p.kind!==2).sort((a,b)=>b.group.position.z-a.group.position.z)[0];
    if(target)hit(target);
  }
});
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
addEventListener('resize',resize);
resize();

let previous;
function tick(now){
  const dt=Math.max(0,Math.min(.09,(now-(previous??now))/1000));
  previous=now;
  if(state==='home'){
      const layout=camera.aspect<.76?[[.45,.58,6.5,.94],[.79,.41,1,.69],[.21,.40,-1,.62]]
      :[[.54,.55,5.6,1.5],[.77,.37,1,.77],[.30,.53,-2,.72]];
    showPieces.forEach((group,i)=>{
      const [x,y,z,size]=layout[i];
      group.visible=true;
      group.scale.setScalar(size);
      group.position.copy(position(x+Math.sin(now*.0012+i)*.022,y+Math.sin(now*.0018+i*1.2)*.026,z+Math.sin(now*.0013+i)*.45));
      group.rotation.set(.28+Math.sin(now*.001+i)*.16,Math.sin(now*.0017+i*2)*.44,i*.4+now*.00026);
    });
  }else if(state==='playing'){
    elapsed=Math.min(mode.length*3,elapsed+dt);
    if(elapsed>=mode.length*3){
      update();finish();
    }else{
      const current=Math.floor(elapsed/mode.length);
      if(current!==stage){
        stage=current;
        stageHits=stagePoints=stageStreak=streak=0;
        bonusGiven=false;
        launchCount=0;
        for(const p of [...active])drop(p);
        launch(0);
        next=elapsed+.53;
        message(stage===1?'追金 · 金盘连出':'疾风穿云 · 盯紧叉纹赤盘');
        chime(3);
      }
      if(elapsed>=next)flightBeat();
      for(let i=active.length-1;i>=0;i--){
        const p=active[i];
        p.age+=dt;
        if(p.age>=p.duration){
          if(p.kind===0)streak=0;
          drop(p);
        }else move(p);
      }
      if(elapsed>=noticeUntil)$('notice').textContent='';
      update();
    }
  }
  if(state==='playing'||state==='ended'){
    effects(dt);
    for(let i=captions.length-1;i>=0;i--){
      const c=captions[i];c.age+=dt;
      if(c.age>=.68){c.label.remove();captions.splice(i,1);}
    }
  }
  render();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
