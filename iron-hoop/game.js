import {draw} from './town.js';
import {createRace,move,jump,step,charge,scoreOf} from './race.js';
const $=id=>document.getElementById(id), sheet=$('sheet'), course=$('course');
let mode='intro',r=createRace(),best=0,sound=true,audio,time=0,last=performance.now();
let messageTime=0,gesture=null,notice='',savedScore=-1;
const key='cyoyo.iron-hoop.best';
try{best=Number(localStorage.getItem(key))||0}catch{}
$('best').textContent=best;
function unlock(){
  if(!sound)return;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}
}
function tone(a,b,len=.12,delay=0,type='sine',volume=.06){
  if(!sound||audio?.state!=='running')return;
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
  o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+len);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.009);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+len+.01);
}
function call(text,duration=.75){
  $('call').textContent=text;$('call').hidden=false;messageTime=duration;
}
function showHUD(){
  const score=scoreOf(r);
  if(score!==savedScore){
    $('score').textContent=savedScore=score;
    $('dist').textContent=Math.floor(r.distance)+' m';
    $('hp').textContent='♥'.repeat(r.health)+'♡'.repeat(3-r.health);
    $('coins').textContent=r.boost?'⚡ × 3':r.chain+' / '+charge;
  }
  $('power').style.transform='scaleX('+(r.boost?r.boost/3.2:r.chain/charge)+')';
  document.body.classList.toggle('fast',r.boost>0);
  document.body.classList.toggle('hurt',r.shake>.3);
}
function feedback(kind){
  if(kind==='coin'){
    const f=[523,587,659,784,880,1046][r.combo%6];
    tone(f,f*1.04,.15);tone(f*2,f*2.02,.12,.02,'sine',.02);
    if(r.combo>0&&r.combo%6===0&&!r.boost)call('连收 × '+r.combo,.48);
  }else if(kind==='boost'){
    call('风火冲刺！',1.3);tone(174,1175,.54,0,'triangle',.12);
    for(let i=0;i<4;i++)tone(392+i*196,440+i*196,.21,i*.07);
  }else if(kind==='crash'){tone(180,34,.31,0,'sawtooth');call('撞到了！')}
  else if(kind==='close'){tone(480,970,.18);call('漂亮！ +25',.5)}
  else if(kind==='smash'){tone(88,322,.18,0,'triangle');call('撞碎！ +50',.52)}
}
const active=()=>mode==='play'&&!sheet.open;
function start(){
  sheet.close();unlock();mode='play';r=createRace();notice='';gesture=null;savedScore=-1;
  for(const id of ['record','cover','intro'])$(id).hidden=true;
  $('pause').hidden=$('hud').hidden=false;course.focus();showHUD();
  tone(293,587,.13);tone(587,1174,.22,.12);
  call('跟着铜钱走！',.81);
}
function show(type){
  const rules=type==='help',over=type==='over';
  gesture=null;
  $('title').textContent=rules?'玩法说明':over?(scoreOf(r)>best?'打破纪录！':'本次成绩'):'暂停游戏';
  $('summary').hidden=!over;$('rules').hidden=!rules;
  $('again').hidden=!over;$('restart').hidden=rules||over;
  $('resume').hidden=over;$('resume').textContent=rules?'知道啦':'继续游戏';
  sheet.showModal();$(over?'again':'resume').focus();
}
function finish(){
  mode='end';tone(392,291,.29);tone(291,130,.4,.2);
  $('total').textContent=scoreOf(r);$('length').textContent=Math.floor(r.distance)+' m';
  $('loot').textContent=r.coins;$('peak').textContent=r.peak;
  show('over');
  if(scoreOf(r)>best){
    best=scoreOf(r);$('best').textContent=best;
    try{localStorage.setItem(key,best)}catch{}
  }
}
function resume(){sheet.close();unlock();if(mode==='play')course.focus()}
sheet.oncancel=e=>{
  e.preventDefault();
  if(mode==='end'){
    sheet.close();mode='intro';document.body.classList.remove('fast','hurt');
    for(const id of ['record','cover','intro'])$(id).hidden=false;
    $('pause').hidden=$('hud').hidden=true;
  }else resume();
};
function pause(){if(active())show('pause')}
$('sound').onclick=()=>{
  sound=!sound;
  $('sound').setAttribute('aria-pressed',String(sound));
  $('sound').setAttribute('aria-label',sound?'关闭声音':'开启声音');
  if(sound){unlock();tone(510,880)}
};
$('help').onclick=()=>show('help');$('pause').onclick=pause;$('resume').onclick=resume;
for(const id of ['start','again','restart'])$(id).onclick=start;
function act(dir){
  if(!active())return;
  if(dir){move(r,dir);tone(195,96,.08,0,'triangle',.034)}
  else if(jump(r))tone(233,600,.194,0,'triangle',.11);
}
for(const [id,dir] of [['left',-1],['right',1],['leap',0]]){
  $(id).onpointerdown=e=>{e.preventDefault();act(dir)};
  $(id).onclick=e=>{if(!e.detail)act(dir)};
}
course.onpointerdown=e=>{
  if(!active()||!e.isPrimary)return;
  course.setPointerCapture(e.pointerId);
  gesture={x:e.clientX,y:e.clientY,id:e.pointerId};
};
course.onpointermove=e=>{
  if(gesture?.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<19)return;
  if(-dy>Math.abs(dx))act(0);
  else if(Math.abs(dx)>Math.abs(dy))act(Math.sign(dx));
  gesture=null;
};
course.onpointerup=e=>{
  if(gesture?.id!==e.pointerId)return;
  const x=e.clientX/innerWidth;act(x<.37?-1:x>.63?1:0);gesture=null;
};
course.onpointercancel=()=>{gesture=null};
window.addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='KeyP'&&sheet.open&&mode==='play'){resume();return}
  if(!active())return;
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause();return}
  const dir={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,Space:0,KeyW:0,ArrowUp:0}[e.code];
  if(dir!=null){e.preventDefault();act(dir)}
});
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function frame(now){
  const delta=Math.min(.095,(now-last)/1000);last=now;
  if(active()){
    time+=delta;
    for(let left=delta;left>0;left-=1/120)step(r,Math.min(1/120,left),feedback);
    const o=r.objects.find(o=>!o.done&&o.type!=='coin');
    if(o&&notice!==o.z&&!r.boost&&(o.z-r.distance)<(o.type==='bar'?.62:1.16)*r.speed){
      notice=o.z;
      if(o.type==='bar'){call('跳！',.53);tone(610,893,.16)}
      else if(r.index<8)call('换道！',.53);
    }
    if((messageTime-=delta)<=0)$('call').hidden=true;
    showHUD();draw(r,time);
    if(r.ended)finish();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
