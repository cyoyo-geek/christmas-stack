import * as T from '../vendor/three.module.min.js';

const $=id=>document.getElementById(id);
const canvas=$('scene');
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(42,1,.1,110);
camera.position.set(0,3.7,13);
camera.lookAt(0,3,-3);
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
scene.add(new T.HemisphereLight('#f0ffff','#a3b2a0',2.25));
const sun=new T.DirectionalLight('#fff5d2',2.6);
sun.position.set(-7,9,9);scene.add(sun);

const backdrop=document.createElement('canvas');
backdrop.width=1700;backdrop.height=950;
const sky=backdrop.getContext('2d');
const skyColor=sky.createLinearGradient(0,0,0,950);
skyColor.addColorStop(0,'#77aebd');skyColor.addColorStop(.61,'#cfebe0');skyColor.addColorStop(1,'#fdf5df');
sky.fillStyle=skyColor;sky.fillRect(0,0,1700,950);
sky.fillStyle='#fff6db';sky.beginPath();sky.arc(1280,220,62,0,Math.PI*2);sky.fill();
for(let i=0;i<27;i++){
  const x=(i*337)%1700,y=245+(i*59)%485,w=70+i%6*56;
  const glow=sky.createRadialGradient(x,y,0,x,y,w);
  glow.addColorStop(0,'#ffffefaa');glow.addColorStop(1,'#ffffef00');
  sky.save();sky.translate(0,y*.8);sky.scale(1,.2);
  sky.fillStyle=glow;sky.fillRect(x-w,y-w,2*w,2*w);sky.restore();
}
for(const [x,y] of [[360,336],[402,326],[450,346],[1180,382],[1218,362]]){
  sky.strokeStyle='#426d72';sky.lineWidth=2;sky.beginPath();
  sky.moveTo(x-9,y);sky.quadraticCurveTo(x-5,y-4,x,y+1);
  sky.quadraticCurveTo(x+6,y-4,x+11,y-2);sky.stroke();
}
const skyTexture=new T.CanvasTexture(backdrop);
skyTexture.colorSpace=T.SRGBColorSpace;
scene.background=skyTexture;
function surface(color){return new T.MeshStandardMaterial({color,roughness:.83});}
function mesh(geo,material,x,y,z,parent=scene){
  const m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m;
}
function box(w,h,d,material,x,y,z,parent){return mesh(new T.BoxGeometry(w,h,d),material,x,y,z,parent);}
const water=new T.MeshStandardMaterial({color:'#83b3ae',roughness:.9});
box(165,.1,120,water,0,-.47,-34);
const ripple=new T.MeshBasicMaterial({color:'#d3ebe3',transparent:true,opacity:.43});
for(let i=0;i<130;i++){
  box(.7+(i%5)*.5,.008,.03,ripple,(i*17.24)%74-37,-.412,-(i*3.71)%50+8);
}
function mountains(y,z,color,phase,height){
  const s=new T.Shape();s.moveTo(-75,-7);
  for(let x=-75;x<=75;x+=.65){
    const rolling=(Math.sin(x*.28+phase)+1)*.54+(Math.sin(x*.79+phase)+1)*.21;
    const peaks=(Math.max(0,Math.sin(x*.48+phase))**3)*.47;
    s.lineTo(x,(rolling+peaks)*height);
  }
  s.lineTo(75,-7);s.closePath();
  mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color}),0,y,z);
}
mountains(1,-55,'#93b9af',2,5.6);
mountains(.2,-38,'#75a7a0',6,4.1);
mountains(-.35,-26,'#538b84',.6,2.9);
const haze=new T.MeshBasicMaterial({color:'#e6f3e7',transparent:true,opacity:.24,depthWrite:false});
for(let i=0;i<19;i++){
  const fog=mesh(new T.SphereGeometry(1,14,7),haze,(i*15.83)%52-26,.29+(i%3)*.14,-19-(i%4)*6);
  fog.scale.set(4+(i%4)*1.1,.12+(i%2)*.13,1.3);
}
const slate=surface('#325d62'), crimson=surface('#965747'), dark=surface('#683d33');
const sand=surface('#d4baa0'), island=surface('#608c71');
function pavilion(x,z,scale){
  const g=new T.Group();g.position.set(x,-.4,z);g.scale.setScalar(scale);scene.add(g);
  const bank=mesh(new T.SphereGeometry(1,20,10),island,0,-.21,0,g);bank.scale.set(3.15,.57,2.25);
  box(3.15,.35,2.65,sand,0,.28,0,g);box(3.02,.13,2.63,dark,0,.47,0,g);
  for(const px of [-1.25,1.25])for(const pz of [-.96,.96]){
    box(.17,1.52,.17,crimson,px,1.24,pz,g);
    box(.24,.12,.24,dark,px,.55,pz,g);
  }
  for(const pz of [-.99,.99]){
    box(2.66,.17,.14,dark,0,1.91,pz,g);
    box(2.52,.095,.1,crimson,0,.92,pz,g);
    for(let i=-5;i<=5;i++)box(.044,.38,.065,crimson,i*.21,.71,pz,g);
  }
  function roof(x,z){
    const width=1.85*(1-.28*Math.abs(z));const outer=Math.abs(x)/width;
    return [x,2.06+.95*(1-Math.abs(z))**1.8+.19*outer**7,1.47*z];
  }
  const positions=[],tiles=18,rows=12;
  for(let i=0;i<tiles;i++)for(let j=0;j<rows;j++){
    const a=j/rows*2-1,b=(j+1)/rows*2-1;
    const c=i/tiles*2-1,d=(i+1)/tiles*2-1;
    const p=(u,z)=>roof(u*1.85*(1-.28*Math.abs(z)),z);
    positions.push(...p(c,a),...p(c,b),...p(d,a),...p(d,a),...p(c,b),...p(d,b));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
  slate.side=T.DoubleSide;mesh(geometry,slate,0,0,0,g);
  const glazed=surface('#517981');
  for(let i=0;i<=tiles;i++){
    const points=Array.from({length:19},(_,j)=>{
      const z=j/9-1;
      return new T.Vector3(...roof((i/tiles*2-1)*1.85*(1-.28*Math.abs(z)),z));
    });
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),18,.022,5,false),glazed,0,0,0,g);
  }
  const ridge=mesh(new T.CylinderGeometry(.077,.077,3.92,12),slate,0,3.03,0,g);ridge.rotation.z=Math.PI/2;
  return g;
}
const nearPavilion=pavilion(-3.9,-3.8,1.06);
pavilion(5.8,-12,.83);
for(let i=0;i<4;i++){
  const x=-6.85+i*.96,z=-4.8-(i%2)*.5;
  const stem=mesh(new T.CylinderGeometry(.07,.17,1.65,7),dark,x,.38,z);
  stem.rotation.z=(i%2?.2:-.23);
  for(let k=0;k<3;k++){
    const leaves=mesh(new T.SphereGeometry(1,12,8),surface(k%2?'#3b7768':'#54917b'),x+k*.35-.25,1.04+k*.34,z);
    leaves.scale.set(.75,.19+k*.06,.44);
  }
}

function porcelain(gold){
  const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=512;
  const c=texCanvas.getContext('2d'),ink=gold?'#99632b':'#235785';
  const glaze=c.createRadialGradient(256,228,20,256,256,256);
  glaze.addColorStop(0,gold?'#ffe6a0':'#ffffff');
  glaze.addColorStop(.76,gold?'#f6cc73':'#f2f8f5');
  glaze.addColorStop(1,gold?'#b37a32':'#94b9cd');
  c.fillStyle=glaze;c.fillRect(0,0,512,512);c.translate(256,256);
  c.strokeStyle=ink;c.fillStyle=ink;
  function circle(r,w){c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
  circle(242,7);circle(228,2);circle(180,5);circle(171,2);circle(149,2);circle(136,3);
  for(let i=0;i<20;i++){
    c.save();c.rotate(i/20*2*Math.PI);c.lineWidth=3;
    c.beginPath();c.moveTo(-20,-185);c.quadraticCurveTo(-36,-213,-12,-210);
    c.bezierCurveTo(5,-210,10,-225,0,-225);c.quadraticCurveTo(-9,-224,-7,-216);
    c.moveTo(0,-189);c.quadraticCurveTo(7,-218,22,-220);c.stroke();
    c.beginPath();c.ellipse(14,-199,12,4,-.64,0,Math.PI*2);c.fill();c.restore();
  }
  for(let i=0;i<8;i++){
    c.save();c.rotate(i*Math.PI/4);c.lineWidth=4;
    c.beginPath();c.moveTo(0,-17);c.bezierCurveTo(-70,-48,-23,-104,0,-119);
    c.bezierCurveTo(23,-104,70,-48,0,-17);c.stroke();
    c.beginPath();c.ellipse(0,-62,10,29,0,0,Math.PI*2);c.fill();
    c.beginPath();c.arc(0,-126,4,0,Math.PI*2);c.fill();c.restore();
  }
  c.beginPath();c.arc(0,0,14,0,Math.PI*2);c.fill();
  const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const faces=[porcelain(false),porcelain(true)].map(map=>new T.MeshStandardMaterial({map,roughness:.43}));
const rims=[surface('#517c97'),surface('#c68f40')];
const faceGeo=new T.CircleGeometry(1,56),rimGeo=new T.CylinderGeometry(1,.91,.14,48);
rimGeo.rotateX(Math.PI/2);
function plate(kind){
  const g=new T.Group();scene.add(g);
  mesh(rimGeo,rims[kind],0,0,0,g);
  mesh(faceGeo,faces[kind],0,0,.072,g);
  mesh(faceGeo,faces[kind],0,0,-.072,g).rotation.y=Math.PI;
  return g;
}
const showpiece=plate(0),showGold=plate(1);
const bestKey='cyoyo.sky-plates.best';
let best=0;
try{best=Number(localStorage.getItem(bestKey))||0;}catch{}
$('best').textContent=best;
const modes=[{seconds:35,interval:1.25,flight:2.45,size:.75},{seconds:30,interval:.93,flight:1.98,size:.65},{seconds:25,interval:.67,flight:1.54,size:.57}];
const flying=[], fragments=[], captions=[];
const fragmentShape=new T.TetrahedronGeometry(.14);
const pointer=new T.Vector2(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),-1.1);
let mode=modes[0], state='home', returnState='home', score=0, streak=0,maxStreak=0,count=0,elapsed=0,next=0;
let audio, sound=true;
function unlock(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||!sound)return;
  audio??=new Audio();audio.resume().catch(()=>{});
}
function chime(gold){
  if(!sound||audio?.state!=='running')return;
  (gold?[523,698,988]:[660,880]).forEach((hz,i)=>{
    const time=audio.currentTime+i*.043, osc=audio.createOscillator(), gain=audio.createGain();
    osc.type='triangle';osc.frequency.value=hz;
    gain.gain.setValueAtTime(.063,time);gain.gain.exponentialRampToValueAtTime(.001,time+.22);
    osc.connect(gain);gain.connect(audio.destination);osc.start(time);osc.stop(time+.22);
  });
}
function resize(){
  camera.aspect=canvas.clientWidth/canvas.clientHeight;
  const narrow=camera.aspect<.7;
  camera.fov=narrow?51:42;camera.updateProjectionMatrix();
  const crop=Math.min(1,camera.aspect/(backdrop.width/backdrop.height));
  skyTexture.repeat.x=crop;
  skyTexture.offset.x=(1-crop)*.76;
  nearPavilion.position.x=narrow?-2.48:-3.9;
  nearPavilion.scale.setScalar(narrow?.83:1.06);
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
}
addEventListener('resize',resize);resize();
function extent(){
  return (camera.position.z-1.1)*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect;
}
function launch(){
  const kind=++count%5===0?1:0;
  const group=plate(kind);
  const size=mode.size*(kind?1.09:1);
  group.scale.setScalar(size);
  flying.push({group,age:0,kind,size,dir:count%2?1:-1,lateral:.55+Math.random()*.25,height:3.3+Math.random()*.95});
}
function movePlate(p){
  const progress=p.age/mode.flight, reach=extent()*p.lateral;
  const arc=4*progress*(1-progress);
  p.group.position.set(p.dir*(progress*2-1)*reach,.25+arc*p.height,1.1+arc*.65);
  p.group.rotation.set(.65-Math.sin(progress*Math.PI*2)*.35,Math.cos(progress*8)*.57,p.dir*(progress-.5)*2.7);
}
function burst(p,value){
  const origin=p.group.position;
  for(let i=0;i<19;i++){
    const angle=i*Math.PI*2/19, speed=.5+Math.random()*2.6;
    const part=mesh(fragmentShape,i%3===0?rims[p.kind]:faces[p.kind],origin.x,origin.y,origin.z);
    part.rotation.set(angle,angle*2,angle*3);
    part.scale.setScalar(.55+Math.random()*1.25);
    fragments.push({part,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed+1.25,dz:Math.random()*1.7,life:.63});
  }
  const label=document.createElement('div');label.className='points';
  label.textContent='+'+value;
  if(p.kind)label.classList.add('gold');
  canvas.after(label);
  const v=origin.clone().project(camera);
  label.style.left=(v.x*.5+.5)*100+'%';label.style.top=(.5-v.y*.5)*100+'%';
  captions.push({label,life:.7});
}
function hit(p){
  const index=flying.indexOf(p);
  if(index<0)return;
  const value=(p.kind?20:10)+Math.min(25,Math.floor(streak/3)*5);
  score+=value;streak++;maxStreak=Math.max(maxStreak,streak);
  flying.splice(index,1);p.group.removeFromParent();
  burst(p,value);chime(p.kind);hud();
}
function hud(){
  $('time').textContent=Math.ceil(Math.max(0,mode.seconds-elapsed));
  $('score').textContent=score;$('streak').textContent='连击 '+streak;
}
function clear(){
  for(const p of flying)p.group.removeFromParent();
  for(const f of fragments)f.part.removeFromParent();
  for(const c of captions)c.label.remove();
  flying.length=fragments.length=captions.length=0;
}
function start(){
  unlock();clear();
  mode=modes[Number(document.querySelector('input[name=level]:checked').value)];
  state='playing';elapsed=score=streak=maxStreak=count=0;next=.24;
  $('dialog').close();$('home').hidden=true;
  $('pause').hidden=$('hud').hidden=false;
  showpiece.visible=showGold.visible=false;
  hud();canvas.focus();
}
function modal(title,button,info=false,end=false){
  $('heading').textContent=title;$('confirm').textContent=button;
  $('guide').hidden=!info;$('result').hidden=$('menu').hidden=$('back').hidden=!end;
  if(!$('dialog').open)$('dialog').showModal();
}
function pause(){
  if(state!=='playing')return;
  state='paused';modal('挑战暂停','继续挑战');
}
function finish(){
  state='ended';
  if(score>best){
    best=score;$('best').textContent=best;
    try{localStorage.setItem(bestKey,String(best));}catch{}
  }
  $('pause').hidden=true;$('result').textContent='得分 '+score+' · 最长连击 '+maxStreak+' · 最高分 '+best;
  modal('挑战结束','再来一次',false,true);
}
$('start').onclick=start;$('pause').onclick=pause;
$('help').onclick=()=>{
  returnState=state;state='help';modal('怎样点飞盘','知道了',true);
};
$('confirm').onclick=()=>{
  if(state==='ended'){start();return;}
  state=state==='paused'?'playing':returnState;
  $('dialog').close();
  if(state==='playing')canvas.focus();
};
$('menu').onclick=()=>{
  clear();$('dialog').close();
  state='home';$('home').hidden=false;$('pause').hidden=$('hud').hidden=true;
  showpiece.visible=showGold.visible=true;
};
$('dialog').addEventListener('cancel',event=>{
  event.preventDefault();
  if(state!=='ended')$('confirm').click();
});
$('mute').onclick=()=>{
  sound=!sound;
  $('mute').textContent=sound?'♪':'×';
  $('mute').setAttribute('aria-label',sound?'关闭声音':'开启声音');
  if(sound) unlock();
  if(state==='playing')canvas.focus();
};
canvas.addEventListener('pointerdown',event=>{
  if(state!=='playing')return;
  const bounds=canvas.getBoundingClientRect();
  pointer.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
  ray.setFromCamera(pointer,camera);
  const hits=ray.intersectObjects(flying.map(p=>p.group),true);
  const direct=hits.length&&flying.find(p=>p.group===hits[0].object.parent);
  if(direct){hit(direct);return;}
  if(event.pointerType==='touch'){
    const point=ray.ray.intersectPlane(plane,new T.Vector3());
    if(!point)return;
    const near=flying.find(p=>Math.hypot(p.group.position.x-point.x,p.group.position.y-point.y)<p.size+.14);
    if(near)hit(near);
  }
});
addEventListener('keydown',event=>{
  if(state!=='playing')return;
  if(event.key==='Escape'){event.preventDefault();pause();}
  if(event.key==='Enter'&&document.activeElement===canvas&&flying.length){
    event.preventDefault();hit(flying[0]);
  }
});
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

let previous=performance.now();
function tick(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  if(state==='home'){
    const width=extent();
    showpiece.scale.setScalar(Math.min(1.83,width*.42));
    showpiece.position.set(width*.14,1.5+Math.sin(now/770)*.15,2.4);
    showpiece.rotation.set(-.36,Math.sin(now/1100)*.32+.23,now*.00022);
    showGold.scale.setScalar(Math.min(.65,width*.15));
    showGold.position.set(width*.65,2.48+Math.sin(now/680)*.1,.1);
    showGold.rotation.set(-.2,-.42,-now*.0003);
  }else if(state==='playing'){
    elapsed+=dt;
    if(elapsed>=mode.seconds)finish();
    else{
      if(elapsed>=next){launch();next+=mode.interval;}
      for(let i=flying.length-1;i>=0;i--){
        const p=flying[i];p.age+=dt;
        if(p.age>=mode.flight){p.group.removeFromParent();flying.splice(i,1);streak=0;}
        else movePlate(p);
      }
      hud();
    }
  }
  if(state==='playing'||state==='ended'){
    for(let i=fragments.length-1;i>=0;i--){
      const f=fragments[i];f.life-=dt;f.dy-=dt*5.5;
      f.part.position.x+=f.dx*dt;f.part.position.y+=f.dy*dt;f.part.position.z+=f.dz*dt;
      f.part.rotation.x+=6*dt;f.part.rotation.z+=5*dt;
      if(f.life<.23)f.part.scale.setScalar(Math.max(0,f.life/.23));
      if(f.life<=0){f.part.removeFromParent();fragments.splice(i,1);}
    }
    for(let i=captions.length-1;i>=0;i--){
      const entry=captions[i];entry.life-=dt;
      entry.label.style.transform='translate(-50%,'+(entry.life*65-60)+'px)';
      entry.label.style.opacity=Math.min(1,entry.life*4);
      if(entry.life<=0){entry.label.remove();captions.splice(i,1);}
    }
  }
  renderer.render(scene,camera);requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
