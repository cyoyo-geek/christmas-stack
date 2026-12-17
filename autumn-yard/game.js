import * as THREE from '../vendor/three.module.min.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#84917d');
scene.fog = new THREE.Fog('#84917d', 20, 46);
const camera = new THREE.OrthographicCamera();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
scene.add(new THREE.HemisphereLight('#fff3d6', '#455a50', 2.2));
const sun = new THREE.DirectionalLight('#ffe4ac', 3);
sun.position.set(-5, 12, 6);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.normalBias = .03;
scene.add(sun);
const mat = color => new THREE.MeshStandardMaterial({ color, roughness: .88 });
function mesh(geometry, material, x, y, z, parent = scene) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}
const box = (x,y,z,w,h,d,m) => mesh(new THREE.BoxGeometry(w,h,d), m, x,y,z);
const ink = mat('#434942'), lime = mat('#bcb49b'), stone = mat('#827d6a');
const paving = ['#9c9983','#aaa48d','#888775','#a3a38e'].map(mat);
box(0,-.3,0,13,.6,10.5,stone);
for (let x=-6; x<=6; x++) for (let z=-5; z<=5; z++){
  box(x,-.025,z,.985,.09,.985,paving[(Math.abs(x*13+z*3))%4]);
}
for (const [x,z,w,d] of [[0,-5.4,13,.32],[-6.55,0,.32,10.7],[6.55,0,.32,10.7]]) {
  box(x,.75,z,w,1.5,d,lime);
  box(x,.1,z,w+.06,.2,d+.06,stone);
  box(x,1.53,z,w+.24,.13,d+.24,ink);
}
const opening = new THREE.Shape();
opening.moveTo(-2.05,0); opening.lineTo(2.05,0); opening.lineTo(2.05,2.85);
opening.lineTo(-2.05,2.85); opening.closePath();
const hole = new THREE.Path();
hole.absarc(0,1.24,1.13,0,Math.PI*2,true);
opening.holes.push(hole);
mesh(new THREE.ExtrudeGeometry(opening,{depth:.28,bevelEnabled:false}),lime,1.8,0,-5.56);
mesh(new THREE.TorusGeometry(1.13,.09,10,52),ink,1.8,1.24,-5.25);
for (let i=0;i<16;i++){
  const tile=mesh(new THREE.CylinderGeometry(.115,.12,.82,8),ink,.51+i*.172,2.91,-5.3);
  tile.rotation.x=Math.PI/2;
}
box(1.8,2.88,-5.37,4.35,.16,.82,ink);
// Remove the low wall across the moon gate opening.
const back = scene.children.filter(o=>o.isMesh && o.position.z===-5.4);
back.forEach(o=>scene.remove(o));
for(const [x,w] of [[-3.375,6.25],[5.175,2.65]]){
  box(x,.75,-5.4,w,1.5,.32,lime);
  box(x,1.53,-5.4,w+.22,.13,.55,ink);
}
const wood = mat('#624833');
const gold = ['#f8d36a','#e9a52f','#c47a2c','#c85738','#f6b542'].map(mat);
let seed = 1571;
const rand = () => (seed = (1664525*seed+1013904223) >>> 0)/4294967296;
function branch(from,to,a,b){
  const direction=to.clone().sub(from);
  const center=from.clone().addScaledVector(direction,.5);
  const trunk=mesh(new THREE.CylinderGeometry(a,b,direction.length(),8),wood,center.x,center.y,center.z);
  trunk.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
}
for(const [x,z,which] of [[-5.55,-3.5,0],[5.45,-2.5,3]]){
  branch(new THREE.Vector3(x,0,z),new THREE.Vector3(x+.13,2.1,z),.125,.23);
  for(let i=0;i<7;i++){
    const angle=i*2.4, r=.65+rand()*.75, px=x+Math.cos(angle)*r, pz=z+Math.sin(angle)*r, py=2.45+rand()*1.12;
    branch(new THREE.Vector3(x+.08,1+i*.15,z),new THREE.Vector3(px,py,pz),.025,.095);
    for(let j=0;j<6;j++){
      const crown=mesh(new THREE.IcosahedronGeometry(.34+rand()*.34,1),gold[(which+j%3)%5],px+(rand()-.5)*.9,py+(rand()-.5)*.85,pz+(rand()-.5)*.9);
      crown.scale.set(1.1,.65,1);
    }
  }
}
const collector = {x:-3.7,z:3.05,r:.88};
const brass = mat('#d69a41');
mesh(new THREE.CylinderGeometry(1.04,1.04,.06,48),mat('#66533b'),collector.x,.045,collector.z);
const ring=mesh(new THREE.TorusGeometry(1,.035,8,52),brass,collector.x,.085,collector.z);
ring.rotation.x=-Math.PI/2;
for(let i=0;i<20;i++){
  const angle=i*Math.PI/10;
  mesh(new THREE.SphereGeometry(.045,6,6),brass,collector.x+Math.cos(angle)*.92,.09,collector.z+Math.sin(angle)*.92);
}
const moss=mat('#687354');
for(const [x,z] of [[-5.55,-3.5],[5.45,-2.5]]){
  mesh(new THREE.CylinderGeometry(1.06,1.1,.11,10),stone,x,.045,z);
  mesh(new THREE.CylinderGeometry(.96,.96,.06,10),moss,x,.12,z);
}
for(let i=0;i<13;i++){
  const z=-1.8+i*.49;
  const x=-5.95+Math.sin(i*2.4)*.2;
  const reed=mesh(new THREE.CylinderGeometry(.023,.034,.48+(i%4)*.09,6),moss,x,.25,z);
  reed.rotation.z=(i%3-1)*.34;
  mesh(new THREE.IcosahedronGeometry(.15,0),stone,x+.25,.105,z).scale.set(1.6,.5,1);
}
const broom = new THREE.Group();
scene.add(broom);
const shaft = mesh(new THREE.CylinderGeometry(.04,.05,2.05,9),mat('#b17c44'),0,.68,-.78,broom);
shaft.rotation.x=-.99;
for(let i=-8;i<=8;i++){
  const brush = mesh(new THREE.CylinderGeometry(.017,.024,.76,6),gold[(i+8)%3],i*.048,.1,.12,broom);
  brush.rotation.set(1.45,0,i*-.046);
}
mesh(new THREE.BoxGeometry(.42,.1,.14),ink,0,.14,-.17,broom);
broom.traverse(object => { if(object.isMesh)object.castShadow=false; });
const fan = new THREE.Shape();
fan.moveTo(0,-.15);
fan.quadraticCurveTo(.02,-.02,.21,.19);
fan.quadraticCurveTo(.08,.32,0,.245);
fan.quadraticCurveTo(-.08,.32,-.21,.19);
fan.quadraticCurveTo(-.03,-.02,0,-.15);
const leafGeometry = new THREE.ShapeGeometry(fan);
leafGeometry.rotateX(-Math.PI/2);
const levels = [
  { name:'银杏小径', count:7, seconds:60 },
  { name:'枫影回廊', count:10, seconds:75 },
  { name:'竹风小院', count:13, seconds:90 }
];
const bestKey='cyoyo.autumn-yard.best';
let leaves=[], level=0, score=0, remaining=60, state='ready', best=0;
try { best=Number(localStorage.getItem(bestKey))||0; } catch {}
let pointerId=null, previous=null, muted=false, audio;
$('best').textContent=best;
function chime(){
  if(muted||!audio)return;
  const tone=audio.createOscillator(), volume=audio.createGain(), now=audio.currentTime;
  tone.frequency.value=480+score*19;
  volume.gain.setValueAtTime(.055,now);
  volume.gain.exponentialRampToValueAtTime(.001,now+.18);
  tone.connect(volume).connect(audio.destination);tone.start();tone.stop(now+.18);
}
function begin(){
  if(state==='complete'){level=0;score=0;}
  const config=levels[level];
  for(const leaf of leaves)scene.remove(leaf);
  leaves=[];
  for(let i=0;i<config.count;i++){
    const x=-3.7+(i%4)*2.46+(rand()-.5)*.6;
    const z=-2.7+Math.floor(i/4)*1.55+(rand()-.5)*.48;
    const leaf=mesh(leafGeometry,gold[(i+level*2)%5],x,.08,z);
    leaf.castShadow=false;
    leaf.scale.setScalar(1.16+rand()*.3);
    leaf.rotation.y=rand()*Math.PI*2;
    leaves.push(leaf);
  }
  broom.position.set(.3,.05,2.5);
  remaining=config.seconds;
  state='playing';
  $('level').textContent=String(level+1).padStart(2,'0');
  $('levelname').textContent=config.name;
  $('time').textContent=remaining;
  $('score').textContent=score;
  $('overlay').classList.add('hidden');
  $('overlay').inert=true;
}
function finish(cleared){
  pointerId=null;
  const final=cleared && level===levels.length-1;
  state=final?'complete':'ready';
  if(cleared && !final)level++;
  $('overlay').inert=false;
  $('overlay').classList.remove('hidden');
  $('title').textContent=cleared?(final?'三处庭院都扫干净了':'落叶归仓'): '时间到了';
  $('message').textContent=cleared?(final?`本轮共收集 ${score} 片落叶。`:`已收集 ${score} 片。下一关是${levels[level].name}。`):`还有 ${leaves.length} 片落叶。重试本关，保留之前通关的分数。`;
  $('start').textContent=cleared?(final?'再扫一轮':'下一关'):'重试本关';
  if(!cleared)score=levels.slice(0,level).reduce((sum,item)=>sum+item.count,0);
}
const raycaster=new THREE.Raycaster(), plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function point(event){
  const bounds=canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2),camera);
  return raycaster.ray.intersectPlane(plane,new THREE.Vector3());
}
function place(p){
  broom.position.set(p.x,.05,p.z);
}
function sweep(from,to){
  const direction=to.clone().sub(from);
  const distance=direction.length();
  if(distance<.001)return;
  broom.rotation.y=Math.atan2(direction.x,direction.z);
  const steps=Math.ceil(distance/.18);
  for(let i=1;i<=steps;i++){
    const p=from.clone().lerp(to,i/steps);
    for(let j=leaves.length-1;j>=0;j--){
      const leaf=leaves[j];
      if(Math.hypot(leaf.position.x-p.x,leaf.position.z-p.z)>.76)continue;
      leaf.position.x=THREE.MathUtils.clamp(leaf.position.x+direction.x/steps*1.06,-4.7,4.7);
      leaf.position.z=THREE.MathUtils.clamp(leaf.position.z+direction.z/steps*1.06,-3.35,4);
      leaf.rotation.y+=distance/steps*.95;
      if(Math.hypot(leaf.position.x-collector.x,leaf.position.z-collector.z)>collector.r)continue;
      scene.remove(leaf);
      leaves.splice(j,1);
      $('score').textContent=++score;
      if(score>best){
        best=score;
        $('best').textContent=best;
        try { localStorage.setItem(bestKey,String(best)); } catch {}
      }
      chime();
    }
    if(!leaves.length){finish(true);break;}
  }
}
canvas.addEventListener('pointerdown',event=>{
  if(state!=='playing'||pointerId!==null||event.button!==0)return;
  pointerId=event.pointerId;
  previous=point(event);
  if(previous)place(previous);
  canvas.setPointerCapture(pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(state!=='playing'||event.pointerId!==pointerId)return;
  const p=point(event);
  if(!p)return;
  if(previous)sweep(previous,p);
  place(p);
  previous=p;
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(type,event=>{if(pointerId===event.pointerId)pointerId=null;});
}
$('start').onclick=()=>{
  try{audio??=new AudioContext();audio.resume();}catch{}
  begin();
};
$('pause').onclick=()=>{
  if(state!=='playing'&&state!=='paused')return;
  state=state==='playing'?'paused':'playing';
  pointerId=null;
  $('toast').classList.toggle('show',state==='paused');
  $('pause').textContent=state==='paused'?'▶':'Ⅱ';
  $('pause').setAttribute('aria-label',state==='paused'?'继续':'暂停');
};
$('sound').onclick=()=>{
  muted=!muted;
  $('sound').style.opacity=muted?.45:1;
  $('sound').setAttribute('aria-pressed',String(!muted));
};
const marker=$('collector');
function positionMarker(){
  const projected=new THREE.Vector3(collector.x,.08,collector.z).project(camera);
  marker.style.left=(projected.x+1)*50+'%';
  marker.style.top=(1-projected.y)*50+'%';
}
function resize(){
  const aspect=innerWidth/innerHeight, width=Math.max(aspect<.85?16.6:15.2,aspect*13.1);
  const height=width/aspect;
  camera.position.set(aspect<.85?3:7,15,18);
  camera.lookAt(0,0,0);
  camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  renderer.setSize(innerWidth,innerHeight,false);
  positionMarker();
}
addEventListener('resize',resize);
resize();
let last=performance.now();
function animate(now){
  requestAnimationFrame(animate);
  if(now-last<26)return;
  const dt=Math.min(.12,(now-last)/1000);
  last=now;
  if(state==='playing'){
    remaining=Math.max(0,remaining-dt);
    $('time').textContent=Math.ceil(remaining);
    if(remaining===0)finish(false);
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
