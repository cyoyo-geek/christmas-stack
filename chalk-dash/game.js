import {advance,clamp,evade,newRound,safeAtImpact} from './round.js';
import {draw,burst,reach} from './studio.js';

const get=id=>document.getElementById(id);
const keys=new Set(), sheet=get('sheet'), cue=get('cue'), duck=get('duck'), live=get('live');
const bestKey='cyoyo.chalk-dash.best';
let best=0;
try{best=Number(localStorage.getItem(bestKey))||0}catch{}
get('best').textContent=best;
let mode='intro',panel='',sound=true,audio,r=newRound(),message=0,delay=0,pointer;
function enableAudio(){
  if(!sound)return;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}
}
function note(first,last,duration=.1,type='sine',offset=0,gain=.065){
  if(!sound||!audio||audio.state!=='running')return;
  const from=audio.currentTime+offset,osc=audio.createOscillator(),vol=audio.createGain();
  osc.type=type;osc.frequency.setValueAtTime(first,from);
  osc.frequency.exponentialRampToValueAtTime(last,from+duration);
  vol.gain.setValueAtTime(.001,from);vol.gain.linearRampToValueAtTime(gain,from+.01);
  vol.gain.exponentialRampToValueAtTime(.0001,from+duration);
  osc.connect(vol);vol.connect(audio.destination);osc.start(from);osc.stop(from+duration+.01);
}
function banner(text,seconds=.6,hurt=false){
  live.textContent=text;live.classList.toggle('hurt',hurt);message=seconds;
}
function hud(){
  get('score').textContent=r.score;
  get('hearts').textContent='♥'.repeat(r.hearts)+'♡'.repeat(3-r.hearts);
  get('hearts').setAttribute('aria-label','剩余 '+r.hearts+' 颗心');
  get('charge').textContent=r.shield===3?'已生效':'◆'.repeat(r.shield)+'◇'.repeat(3-r.shield);
  get('chapter').textContent='第 '+(1+Math.floor(r.shots/8))+' 波';
}
function signal(kind){
  switch(kind){
    case 'aim': note(410,580,.105);live.textContent='';break;
    case 'launch':note(930,115,.32,'triangle',0,.12);break;
    case 'hit':burst(kind);note(176,41,.28,'sawtooth');banner('被砸中啦！',.51,true);if(r.ended)delay=.58;break;
    case 'block':burst(kind);note(1250,562,.3);banner('护盾挡住了！');break;
    case 'wave':banner('第 '+(1+r.shots/8)+' 波 · 加速！',.65);note(392,784,.25);break;
    case 'pass':note(550,780);banner((r.chain>1?r.chain+' 连闪  ':'闪开了  ')+'+10',.43);break;
    case 'graze':
      burst(kind);note(659,784,.13);note(988,1319,.17,'sine',.09);
      banner((r.shield===3?'护盾就绪':r.shot.atRisk?'极限闪避':'擦边闪避')+'  +30',.58);break;
  }
  hud();
}
function telegraph(){
  duck.disabled=r.dip>0;
  const s=r.shot;
  cue.hidden=!s||s.hit;
  const left=s?s.wind+s.flight-s.age:0;
  duck.classList.toggle('go',!!s?.sweep&&!s.hit&&left<.73);
  if(cue.hidden)return;
  const safe=safeAtImpact(r,s);
  const word=safe?'安全！':s.sweep?(left<.73?'↓ 快低头！':'板擦横扫…'):
    (s.pair?'双发！':s.rapid?'快！':'')+(s.dir>0?'向右闪 →':'← 向左闪');
  if(cue.dataset.command!==word){cue.dataset.command=word;cue.textContent=word;}
  const color=safe?'safe':s.sweep?'blue':'';
  if(cue.className!==color)cue.className=color;
}
function resetControls(){keys.clear();pointer=null}
function openPanel(id,name){
  panel=id;
  resetControls();
  for(const item of ['pausePanel','ending','rules'])get(item).hidden=id!==item;
  get('headline').textContent=name;
  sheet.showModal();
  get({pausePanel:'resume',ending:'again',rules:'ok'}[id]).focus();
}
function closePanel(){
  sheet.close();
  if(panel==='ending'){
    r=newRound();mode='intro';showGame(false);get('start').focus();
  }else if(mode==='playing')get('stage').focus();
  panel='';
}
function showGame(playing){
  document.body.classList.toggle('playing',playing);
  for(const id of ['hud','chapter','pause','duck'])get(id).hidden=!playing;
  get('intro').hidden=playing;cue.hidden=true;live.textContent='';
}
function start(){
  enableAudio();sheet.close();panel='';
  r=newRound();resetControls();mode='playing';
  showGame(true);hud();telegraph();get('stage').focus();
  banner('猫教头出招了！',.74);
  note(440,660,.12);note(660,880,.15,'sine',.11);
}
function pause(){
  if(mode!=='playing'||panel||r.ended)return;
  get('current').textContent=r.score;openPanel('pausePanel','课间休息');
}
function finish(){
  mode='finished';
  const isRecord=r.score>best;
  if(isRecord){
    best=r.score;
    try{localStorage.setItem(bestKey,String(best))}catch{}
  }
  get('result').textContent=r.score;get('grazes').textContent=r.grazes;
  get('record').textContent=get('best').textContent=best;
  get('rank').textContent=r.score>=400?'猫教头甘拜下风！':r.score>=140?'全班最快的身手！':r.score?'下次试试最后一刻闪开！':'等红圈锁定，再向旁边闪！';
  openPanel('ending',isRecord?'打破纪录！':'上课铃响了');
  note(392,294,.21);note(294,196,.31,'sine',.17);
}
for(const id of ['start','restart','again'])get(id).onclick=start;
for(const id of ['close','ok','resume'])get(id).onclick=closePanel;
get('pause').onclick=pause;
get('help').onclick=()=>{if(!r.ended)openPanel('rules','闪避小抄')};
sheet.oncancel=e=>{e.preventDefault();closePanel()};
get('sound').onclick=()=>{
  sound=!sound;
  get('sound').setAttribute('aria-pressed',String(sound));
  get('sound').setAttribute('aria-label',sound?'关闭声音':'开启声音');
  get('sound').querySelector('use').setAttribute('href',sound?'#vol':'#mute');
  if(sound){enableAudio();note(660,840)}
};
const active=()=>mode==='playing'&&!panel&&!r.ended;
function dip(){if(active()&&r.dip<=0){evade(r);note(350,128,.115)}}
duck.onpointerdown=e=>{e.preventDefault();dip()};
duck.onclick=dip;
const stage=get('stage');
stage.onpointerdown=e=>{
  if(!active())return;
  stage.setPointerCapture(e.pointerId);
  pointer={id:e.pointerId,x:e.clientX,origin:r.x};
  if(e.pointerType==='mouse'||Math.abs(e.clientX-innerWidth/2)>.65*reach()){
    r.target=clamp((e.clientX-innerWidth/2)/reach(),-1,1);pointer.origin=r.target;
  }
};
stage.onpointermove=e=>{
  if(!active())return;
  if(e.pointerType==='mouse')r.target=clamp((e.clientX-innerWidth/2)/reach(),-1,1);
  else if(e.pointerId===pointer?.id)r.target=clamp(pointer.origin+1.44*(e.clientX-pointer.x)/reach(),-1,1);
};
stage.onlostpointercapture=()=>{pointer=null};
window.addEventListener('keydown',e=>{
  if(e.code==='KeyP'&&panel==='pausePanel'){if(!e.repeat)closePanel();return}
  if(!active())return;
  if(['Escape','KeyP'].includes(e.code)){e.preventDefault();pause();return}
  if(['ArrowDown','Space','KeyS'].includes(e.code)){
    e.preventDefault();if(!e.repeat)dip();return;
  }
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code)}
});
window.addEventListener('keyup',e=>{
  if(keys.delete(e.code)&&keys.size===0)r.target=0;
});
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
let previous=performance.now(),t=0;
function frame(now){
  const dt=Math.min(.1,(now-previous)/1000);previous=now;
  if(!panel){
    t+=dt;
    if(mode==='playing'){
      if(keys.size)r.target=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
      if(message>0){message-=dt;if(message<=0)live.textContent=''}
      // Limit the movement per step so a dropped frame cannot skip a collision.
      for(let remaining=dt;remaining>0;remaining-=1/90)advance(r,Math.min(remaining,1/90),signal);
      telegraph();
      if(r.ended&&(delay-=dt)<=0)finish();
    }
    draw(r,dt,t,mode==='intro');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
