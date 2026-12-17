import * as THREE from '../vendor/three.module.min.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38,1,.1,100);
camera.position.set(0,1.7,10);
camera.lookAt(0,0,0);
let renderer;
try{
  renderer=new THREE.WebGLRenderer({canvas:document.querySelector('#world'),alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setClearColor(0,0);
}catch{
  document.querySelector('#fallback').style.display='block';
}
scene.add(new THREE.HemisphereLight(0xffefff,0x6650af,1.7));
const key=new THREE.DirectionalLight(0xffe1f1,2.25);
key.position.set(-3,6,7);
scene.add(key);
const cloud=new THREE.Group();
scene.add(cloud);
const mat=new THREE.MeshStandardMaterial({color:0xc18bdf,roughness:.62});
for(const [x,y,z,radius] of [[-.73,-.1,0,.72],[0,.05,.08,.91],[.72,-.11,0,.68],[-.37,.47,0,.61],[.44,.43,-.04,.61],[0,-.35,.12,.61]]){
  const lobe=new THREE.Mesh(new THREE.SphereGeometry(radius,24,18),mat);
  lobe.position.set(x,y,z);
  lobe.scale.y=.76;
  cloud.add(lobe);
}
const eyeMat=new THREE.MeshStandardMaterial({color:0x3c204a});
const blushMat=new THREE.MeshStandardMaterial({color:0xe58ab5});
for(const side of [-1,1]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.055,12,12),eyeMat);
  eye.position.set(side*.22,.095,.974);
  eye.scale.y=1.35;
  cloud.add(eye);
  const blush=new THREE.Mesh(new THREE.SphereGeometry(.088,12,8),blushMat);
  blush.position.set(side*.35,-.055,.925);
  blush.scale.set(1,.39,.25);
  cloud.add(blush);
}
const smile=new THREE.Mesh(new THREE.TorusGeometry(.078,.012,8,18,Math.PI),eyeMat);
smile.position.set(0,-.045,.989);
smile.rotation.z=Math.PI;
cloud.add(smile);
const sparkles=[];
for(let i=0;i<28;i++){
  const particle=new THREE.Mesh(new THREE.SphereGeometry(.016+Math.random()*.025,7,6),new THREE.MeshBasicMaterial({color:i%2?0xffddac:0xffc7ec}));
  const altitude=(Math.random()-.5)*4.7;
  particle.position.set((Math.random()-.5)*8.5,altitude,(Math.random()-.5)*2);
  scene.add(particle);
  sparkles.push({particle,altitude});
}
function resize(){
  if(!renderer)return;
  const sky=document.querySelector('.sky');
  renderer.setSize(sky.clientWidth,sky.clientHeight,false);
  camera.aspect=sky.clientWidth/sky.clientHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize',resize);
resize();
function animate(t){
  requestAnimationFrame(animate);
  if(!renderer||state==='paused')return;
  cloud.visible=state==='menu'||state==='finished';
  cloud.position.y=Math.sin(t*.0014)*.12;
  cloud.rotation.y=Math.sin(t*.0007)*.13;
  for(const [i,{particle,altitude}] of sparkles.entries()){
    particle.position.y=altitude+Math.sin(t*.001+i)*.09;
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
const $ = id => document.getElementById(id);
const targets = $('targets');
const sky = document.querySelector('.sky');
const bestKey = 'cyoyo.cloud-pop.best';
const difficulties = {
  30:{ duration:30, interval:1.05, lifetime:3.8 },
  45:{ duration:45, interval:.79, lifetime:2.85 },
  60:{ duration:60, interval:.57, lifetime:2.05 }
};
const worries = ['又要加班','99+ 未读','周一早八','报告重改','会议连轴','外卖凉了','消息轰炸','末班车开了','闹钟响了','下雨没带伞','电脑又卡了','排队好久'];
let state='menu', difficulty=difficulties[45], elapsed=0, nextSpawn=0;
let score=0, combo=0, cleared=0, best=0;
try { best=Number(localStorage.getItem(bestKey))||0; } catch {}
let muted=true, audio;
const active=new Map();
$('best').textContent=best;

function makeCloudArt(){
  if(!renderer)return;
  const renderSize=renderer.getSize(new THREE.Vector2());
  const savedCamera=camera;
  const thumbnail=new THREE.OrthographicCamera(-1.7,1.7,1.12,-1.12,.1,20);
  thumbnail.position.set(0,.17,6);
  thumbnail.lookAt(0,.12,0);
  renderer.setSize(280,184,false);
  for(const {particle} of sparkles)particle.visible=false;
  for(const [name,color] of [['worry',0xbc84ea],['good',0xffb355]]){
    mat.color.setHex(color);
    renderer.render(scene,thumbnail);
    sky.style.setProperty('--'+name+'-cloud','url('+renderer.domElement.toDataURL()+')');
  }
  mat.color.setHex(0xc18bdf);
  for(const {particle} of sparkles)particle.visible=true;
  renderer.setSize(renderSize.x,renderSize.y,false);
  renderer.render(scene,savedCamera);
  sky.classList.add('has-cloud-art');
}
makeCloudArt();
function update(){
  $('score').textContent=score;
  $('combo').textContent=combo;
  $('time').textContent=Math.max(0,Math.ceil(difficulty.duration-elapsed));
}
function sound(correct){
  if(muted)return;
  try{
    audio??=new AudioContext();
    audio.resume();
    const tone=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime;
    tone.frequency.setValueAtTime(correct?520:230,now);
    tone.frequency.exponentialRampToValueAtTime(correct?890:145,now+.13);
    gain.gain.setValueAtTime(.07,now);
    gain.gain.exponentialRampToValueAtTime(.001,now+.16);
    tone.connect(gain).connect(audio.destination);tone.start();tone.stop(now+.17);
  }catch{}
}
function burst(button,label){
  const origin=sky.getBoundingClientRect(), box=button.getBoundingClientRect();
  const element=document.createElement('span');
  element.className='burst';
  element.textContent=label;
  element.style.left=(box.left+box.width/2-origin.left)+'px';
  element.style.top=(box.top+box.height*.65-origin.top)+'px';
  $('effects').append(element);
  element.addEventListener('animationend',()=>element.remove(),{once:true});
}
function spawn(){
  const visibleSlots=Array.from(targets.children).filter(slot=>slot.clientWidth&&!slot.firstChild);
  if(!visibleSlots.length)return;
  const slot=visibleSlots[Math.floor(Math.random()*visibleSlots.length)];
  const good=cleared>0 && Math.random()<.20;
  const label=good?'福气':worries[Math.floor(Math.random()*worries.length)];
  const button=document.createElement('button');
  button.type='button';
  button.className=good?'target good':'target';
  button.innerHTML='<span class="cloudshape"><span class="face" aria-hidden="true">•ᴗ•</span><span class="notice"></span></span>';
  button.querySelector('.notice').textContent=label;
  button.addEventListener('click',()=>{
    if(state!=='playing')return;
    if(good){
      score=Math.max(0,score-12);
      combo=0;
      burst(button,'−12');
    }else{
      cleared++;
      const bonus=10+Math.min(combo,10)*2;
      combo++;
      const sunny=combo%5===0;
      score+=bonus+(sunny?30:0);
      burst(button,sunny?'晴天爆发 +'+(bonus+30):'+'+bonus);
    }
    sound(!good);
    active.delete(button);
    button.remove();
    update();
  });
  slot.append(button);
  active.set(button,{expires:elapsed+difficulty.lifetime,good});
}
function resetTargets(){
  active.clear();
  for(const slot of targets.children)slot.replaceChildren();
  $('effects').replaceChildren();
}
function setState(next){
  state=next;
  sky.classList.toggle('paused',next==='paused');
  sky.classList.toggle('in-play',next==='playing'||next==='paused');
  $('pauseveil').classList.toggle('hidden',next!=='paused');
  $('modal').classList.toggle('hidden',next==='playing'||next==='paused');
  targets.inert=next!=='playing';
  $('pause').disabled=next!=='playing';
  $('restart').disabled=next==='menu';
}
function start(){
  resetTargets();
  elapsed=score=combo=cleared=0;
  nextSpawn=difficulty.interval;
  setState('playing');
  spawn();
  update();
}
function finish(){
  setState('finished');
  resetTargets();
  if(score>best){
    best=score;
    try { localStorage.setItem(bestKey,String(best)); } catch {}
  }
  $('best').textContent=best;
  $('title').textContent='云开啦！';
  $('desc').textContent=`本局得分 ${score}，共消散 ${cleared} 朵烦恼。`;
  $('start').textContent='再来一局';
}
function menu(){
  resetTargets();
  elapsed=score=combo=cleared=0;
  $('title').textContent='消烦恼';
  $('desc').textContent='点掉紫色云朵背着的烦恼通知，留下金色福气。';
  $('start').textContent='开始清云霞';
  setState('menu');
  update();
}
for(let i=0;i<12;i++){
  const slot=document.createElement('div');
  slot.className='slot';
  targets.append(slot);
}
document.querySelectorAll('[data-sec]').forEach(button=>{
  button.setAttribute('aria-pressed',String(button.classList.contains('picked')));
  button.onclick=()=>{
    for(const option of document.querySelectorAll('[data-sec]')){
      option.classList.toggle('picked',option===button);
      option.setAttribute('aria-pressed',String(option===button));
    }
    difficulty=difficulties[button.dataset.sec];
    if(state==='menu')update();
  };
});
$('start').onclick=start;
$('pause').onclick=()=>{if(state==='playing')setState('paused');};
$('resume').onclick=()=>{if(state==='paused')setState('playing');};
$('restart').onclick=menu;
$('sound').onclick=()=>{
  muted=!muted;
  $('sound').textContent=muted?'♫ 静音':'♫ 有声';
  $('sound').setAttribute('aria-pressed',String(!muted));
};
menu();
let previous=performance.now();
function tick(now){
  requestAnimationFrame(tick);
  const dt=(now-previous)/1000;
  previous=now;
  if(state!=='playing')return;
  elapsed+=dt;
  for(const [button,info] of active){
    if(elapsed<info.expires)continue;
    if(!info.good)combo=0;
    active.delete(button);
    button.remove();
  }
  if(elapsed>=difficulty.duration){
    update();finish();return;
  }
  if(elapsed>=nextSpawn){
    spawn();
    nextSpawn=elapsed+difficulty.interval;
  }
  update();
}
requestAnimationFrame(tick);
