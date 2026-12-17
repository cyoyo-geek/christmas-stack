import * as T from '../vendor/three.module.min.js';
import {renderer,scene,camera,student,arms,legs,head,shield,mesh,ringGeometry,diskGeometry,chalkGeometry,dustGeo,white,get,canvas} from './studio.js';

const keys = new Set();
const chalk=[];
const sparks=[];
const bestKey='cyoyo.chalk-dash.best';
const lane=3.31;
const markerZ=student.position.z;
let best=0;
try {best=Number(localStorage.getItem(bestKey))||0;} catch {}
get('best').textContent=best;
let state='intro', score=0, hp=3, grazes=0, charge=0, elapsed=0, next=.7;
let flash=0, invulnerable=0, message=0, target=0, sound=true;
let audio;
function tone(notes, type='sine') {
  if(!sound||!audio||audio.state!=='running')return;
  notes.forEach(([frequency,delay,length])=>{
    const now=audio.currentTime+delay;
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type=type;osc.frequency.value=frequency;
    gain.gain.setValueAtTime(.075,now);gain.gain.exponentialRampToValueAtTime(.001,now+length);
    osc.connect(gain);gain.connect(audio.destination);
    osc.start(now);osc.stop(now+length);
  });
}
function unlock() {
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!sound||!Audio)return;
  audio??=new Audio();
  audio.resume().catch(()=>{});
}
function viewport(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const narrow=w/h<.8;
  camera.aspect=w/h;
  camera.fov=narrow?50:42;
  camera.position.set(0,narrow?6.05:4.45,narrow?Math.max(10.6, 8/(camera.aspect*.9)):9.35);
  camera.lookAt(0,2,-1.3);
  camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
}
addEventListener('resize',viewport);viewport();

function hud(){
  get('score').textContent=score;
  get('hearts').textContent='♥'.repeat(hp)+'♡'.repeat(3-hp);
  get('hearts').setAttribute('aria-label','生命 '+hp+' / 3');
  get('charge').textContent=charge===3?'◆ 已就绪':'◆ '.repeat(charge)+'◇ '.repeat(3-charge);
}
function banner(text){get('live').textContent=text;message=.9;}
function clearObjects(){
  for(const item of chalk) {
    for(const m of [item.ring,item.fill,item.body]) m.removeFromParent();
    item.ring.material.dispose();item.fill.material.dispose();
  }
  for(const item of sparks)item.object.removeFromParent();
  chalk.length=0;sparks.length=0;
}
function start(){
  unlock();
  clearObjects();
  get('sheet').close();state='playing';
  score=0;hp=3;grazes=0;charge=0;elapsed=0;next=.67;invulnerable=0;flash=0;
  student.position.x=target=0;shield.visible=false;
  keys.clear();get('live').textContent='';get('intro').hidden=true;
  get('pause').hidden=false;get('hud').hidden=false;hud();canvas.focus();
  tone([[440,0,.15],[660,.1,.2]]);
}
function modal(panel,title){
  const dialog=get('sheet');
  for(const name of ['rules','pausePanel','ending']) get(name).hidden=name!==panel;
  get('close').hidden=panel==='ending';
  get('quit').hidden=panel==='rules';
  get('headline').textContent=title;
  if(!dialog.open)dialog.showModal();
}
function pause(){
  if(state!=='playing')return;
  state='paused';keys.clear();
  get('current').textContent=score;
  modal('pausePanel','课间歇一歇');
}
function resume(){
  state='playing';get('sheet').close();canvas.focus();
}
function finish(){
  state='ended';
  if(score>best){
    best=score;
    try {localStorage.setItem(bestKey,String(best));} catch {}
  }
  get('best').textContent=best;get('record').textContent=best;
  get('result').textContent=score;get('grazes').textContent=grazes;
  get('rank').textContent=score>=400?'粉笔都追不上你了！':'下个课间再试一次吧！';
  get('pause').hidden=true;
  modal('ending','上课铃响啦！');
  tone([[392,0,.18],[330,.15,.18],[262,.3,.3]]);
}
function spawn(x, wait){
  const radius=.48+Math.min(.22,elapsed*.002);
  const fill=mesh(diskGeometry,new T.MeshBasicMaterial({color:'#e94d36',transparent:true,opacity:.22,depthWrite:false}),x,.022,markerZ);
  const ring=mesh(ringGeometry,new T.MeshBasicMaterial({color:'#f24c37',transparent:true,opacity:.9,depthWrite:false}),x,.034,markerZ);
  const body=mesh(chalkGeometry,white,x,4,-3.8);
  for(const m of [ring,fill]){
    m.rotation.x=-Math.PI/2;m.scale.setScalar(radius);
    m.castShadow=false;
  }
  chalk.push({x,wait,radius,ring,fill,body,age:0});
}
const sparkMat=new T.MeshBasicMaterial({color:'#ffe8bc'});
function impact(item){
  for(let k=0;k<8;k++){
    const angle=k/8*Math.PI*2;
    const object=mesh(dustGeo,sparkMat,item.x,.14,markerZ);
    object.castShadow=false;
    sparks.push({object,dx:Math.cos(angle)*1.7,dz:Math.sin(angle)*1.7,life:.41});
  }
  const delta=Math.abs(item.x-student.position.x);
  if(delta<=item.radius){
    if(invulnerable>0)return;
    invulnerable=.65;flash=.25;
    if(charge===3){
      charge=0;shield.visible=false;banner('护盾挡住了！');
      tone([[480,0,.19],[240,.06,.21]],'triangle');
    }else{
      hp--;banner('被粉笔砸到了！');tone([[131,0,.26]],'triangle');
    }
  }else if(delta<=item.radius+.47){
    score+=30;grazes++;
    charge=Math.min(3,charge+1);
    shield.visible=charge===3;
    banner(charge===3?'擦边 +30　护盾就绪':'擦边 +30');
    tone([[520,0,.13],[790,.07,.17]],'triangle');
  }else{
    score+=10;tone([[310,0,.065]]);
  }
  hud();
  if(hp===0)finish();
}
function steer(event){
  if(state!=='playing')return;
  const box=canvas.getBoundingClientRect();
  const point=new T.Vector3((event.clientX-box.left)/box.width*2-1,0,.5).unproject(camera);
  const direction=point.sub(camera.position);
  const x=camera.position.x+direction.x*(markerZ-camera.position.z)/direction.z;
  target=T.MathUtils.clamp(x,-lane,lane);
}
canvas.addEventListener('pointerdown',event=>{
  if(state!=='playing')return;
  canvas.setPointerCapture(event.pointerId);steer(event);
});
canvas.addEventListener('pointermove',event=>{if(event.pointerType==='mouse'||canvas.hasPointerCapture(event.pointerId))steer(event);});
addEventListener('keydown',event=>{
  if((event.code==='Escape'||event.code==='Space')&&state==='playing'&&event.target===canvas){
    event.preventDefault();pause();return;
  }
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(event.code)&&state==='playing'){
    event.preventDefault();keys.add(event.code);
  }
});
addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
get('start').onclick=get('again').onclick=get('restart').onclick=start;
get('resume').onclick=resume;
get('pause').onclick=pause;
get('sound').onclick=()=>{
  sound=!sound;
  get('sound').setAttribute('aria-label',sound?'关闭声音':'开启声音');
  get('sound').setAttribute('aria-pressed',String(sound));
  get('sound').querySelector('use').setAttribute('href',sound?'#vol':'#mute');
  if(sound)unlock();
  if(state==='playing')canvas.focus();
};
let helpBack='intro';
get('help').onclick=()=>{
  helpBack=state;state='help';keys.clear();modal('rules','闪避守则');
};
function closeModal(){
  if(state==='paused')resume();
  if(state==='help'){
    state=helpBack;get('sheet').close();
    if(state==='playing')canvas.focus();
  }
}
get('ok').onclick=get('close').onclick=closeModal;
get('sheet').addEventListener('cancel',event=>{event.preventDefault();closeModal();});

let last=performance.now(), motion=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);
  last=now;
  if(state==='playing'){
    elapsed+=dt;
    const nav=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if(nav)target=T.MathUtils.clamp(student.position.x+nav*6.8*dt,-lane,lane);
    const old=student.position.x;
    const move=target-old;
    student.position.x+=Math.sign(move)*Math.min(Math.abs(move),8.8*dt);
    motion+=(T.MathUtils.clamp((student.position.x-old)/Math.max(.001,dt)/8,-1,1)-motion)*Math.min(1,dt*12);
    invulnerable=Math.max(0,invulnerable-dt);
    flash=Math.max(0,flash-dt);
    if((message-=dt)<0)get('live').textContent='';
    if(elapsed>=next){
      const warning=Math.max(.48,1.02-elapsed*.006);
      const spread=(Math.random()-.5)*Math.min(1.16,.73+elapsed*.01);
      const x=T.MathUtils.clamp(student.position.x+spread,-lane,lane);
      spawn(x,warning);
      if(elapsed>18&&Math.random()<Math.min(.7,.18+(elapsed-18)*.015)){
        const direction=x>0?-1:1;
        spawn(T.MathUtils.clamp(x+direction*(1.35+Math.random()*.95),-lane,lane),warning+.11);
      }
      next=elapsed+Math.max(.41,1.23-elapsed*.012);
    }
    for(let i=chalk.length-1;i>=0;i--){
      const item=chalk[i];
      const p=Math.min(1,(item.age+=dt)/item.wait);
      item.body.position.set(item.x+Math.sin(p*Math.PI)*.28,4.4-4.26*p**1.68,-4+5.53*p);
      item.body.rotation.set(2.6*p,8*p,13*p);
      item.fill.material.opacity=.12+p*.35;
      item.ring.scale.setScalar(item.radius*(1+.09*Math.sin(p*15)*(1-p)));
      if(p===1){
        item.ring.removeFromParent();item.fill.removeFromParent();item.body.removeFromParent();
        item.ring.material.dispose();item.fill.material.dispose();chalk.splice(i,1);
        impact(item);
        if(state==='ended')break;
      }
    }
    for(let i=sparks.length-1;i>=0;i--){
      const item=sparks[i];
      item.life-=dt;
      item.object.position.x+=item.dx*dt;
      item.object.position.z+=item.dz*dt;
      item.object.position.y=.1+Math.sin(Math.max(0,item.life)/.41*Math.PI)*.35;
      item.object.scale.setScalar(Math.max(0,item.life/.41));
      if(item.life<=0){item.object.removeFromParent();sparks.splice(i,1);}
    }
  }
  if(state==='intro'||state==='playing'){
    student.rotation.z=-motion*.2+Math.sin(now/420)*.02;
    student.rotation.y=motion*.31;
    student.position.y=Math.abs(motion)*Math.abs(Math.sin(now/75))*.1;
    head.rotation.y=Math.sin(now/850)*.13;
    for(let side=0;side<2;side++){
      legs[side].rotation.x=Math.sin(now/75+side*Math.PI)*Math.abs(motion)*.55;
      arms[side].rotation.x=-legs[side].rotation.x*.72;
    }
  }
  if(shield.visible)shield.rotation.y=now/1700;
  canvas.classList.toggle('hit',flash>0);
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
