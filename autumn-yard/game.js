import * as THREE from '../vendor/three.module.min.js';
import { buildCourtyard, disposeCourtyard, leafGeometry, leafMaterial, leafColors, makeBasket, makeBroom, randomFrom } from './scenery.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#84948b');
scene.fog = new THREE.Fog('#a7aa94', 18, 45);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
scene.add(new THREE.HemisphereLight('#fff4e6', '#657876', 1.58));
const sun = new THREE.DirectionalLight('#ffe1af', 2.22);
sun.position.set(-7, 10, -4);
sun.target.position.set(1, 0, 1);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 15, bottom: -15, near: 1, far: 30 });
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = .027;
sun.shadow.bias = -.00012;
sun.castShadow = true;
scene.add(sun, sun.target);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 95);
const depth = 6.55, playZ = 5.61;
let half = 0;
let yard;
const clamp = THREE.MathUtils.clamp;
const basket = makeBasket();
const broom = makeBroom();
scene.add(basket.group, broom);
const collector = new THREE.Vector3();
const dummy = new THREE.Object3D();
const projection = new THREE.Vector3();
const leafCapacity = 160;
const batches = leafGeometry.map(geometry => {
  const mesh = new THREE.InstancedMesh(geometry, leafMaterial, leafCapacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for(let i=0; i<leafCapacity; i++) mesh.setColorAt(i,leafColors[0][0]);
  scene.add(mesh);
  return mesh;
});
const flecks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.57, .023), new THREE.MeshBasicMaterial({
  color: '#fff2c9', side: THREE.DoubleSide, transparent: true, opacity: .59, depthWrite: false,
}), 78);
flecks.frustumCulled = false;
flecks.count = 0;
scene.add(flecks);
let sparks = [];

const levels = [
  {
    name:'银杏小径', seconds:65, count:84, hint:'从叶堆后向竹篓拖动，长挥可以带起整堆落叶。',
    beds:[[-.49,-3.8],[.36,-3.0],[-.24,-1.15],[.53,.25],[-.53,.72],[.19,2.28]],
  },
  {
    name:'枫影回廊', seconds:75, count:102, hint:'深红枫叶贴地，快挥一下把它们卷起来。',
    beds:[[.62,-4.12],[-.52,-3],[-.62,-.48],[.24,-1.3],[.63,.95],[-.23,2.7],[.58,3.5]],
  },
  {
    name:'穿堂风', seconds:85, count:126, hint:'穿堂风会横扫小院，顺着风势把落叶送进竹篓。',
    beds:[[-.66,-4],[.34,-4.27],[-.45,-2.25],[.1,-1.28],[.61,-.48],[-.58,1.54],[.2,2.3],[.67,3.05]],
  },
];
const bestKey = 'cyoyo.autumn-yard.best';
let best = 0;
try { best = Number(localStorage.getItem(bestKey)) || 0; } catch {}
let stage = 0, remaining = levels[0].seconds, score = 0, collected = 0;
let state = 'ready', leaves = [], gathered = [], activeTime = 0, lastGust = -1;
let pointerId = null, previous = null, pointerTime = 0, lastSweep = 0;
let muted = false, audio, noiseBuffer, lastSound = 0;
let chain = 0, chainUntil = 0;
$('best').textContent = best;

function playNote(batch, complete = false) {
  if (muted || !audio || audio.state!=='running') return;
  const now=audio.currentTime;
  if (!complete && now-lastSound<.067) return;
  lastSound=now;
  const notes=complete?[392,523.25,659.25]:[392+Math.min(chain,15)*19+batch*8];
  notes.forEach((frequency,i)=>{
    const tone=audio.createOscillator(), gain=audio.createGain(), when=now+i*.075;
    tone.type='sine';
    tone.frequency.value=frequency;
    gain.gain.setValueAtTime(.001,when);
    gain.gain.exponentialRampToValueAtTime(complete?.085:.072,when+.012);
    gain.gain.exponentialRampToValueAtTime(.001,when+.24);
    tone.connect(gain).connect(audio.destination);
    tone.start(when); tone.stop(when+.27);
  });
}
function rustle(power) {
  if (muted || !audio || audio.state!=='running' || audio.currentTime-lastSound<.09) return;
  const now=audio.currentTime;
  lastSound=now;
  if (!noiseBuffer) {
    noiseBuffer=audio.createBuffer(1,Math.round(audio.sampleRate*.18),audio.sampleRate);
    const samples=noiseBuffer.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);
  }
  const noise=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
  noise.buffer=noiseBuffer;
  filter.type='bandpass'; filter.frequency.value=1060+power*110; filter.Q.value=.52;
  gain.gain.value=.075;
  noise.connect(filter).connect(gain).connect(audio.destination); noise.start(now);
}
function wakeAudio() {
  if (muted) return;
  try { audio ??= new AudioContext(); audio.resume().catch(()=>{}); } catch {}
}

function setup() {
  const config = levels[stage], random = randomFrom(5159 + stage*713);
  leaves = Array.from({length:config.count},(_,i)=>{
    const bed=config.beds[i%config.beds.length];
    const theta=random()*Math.PI*2, r=Math.sqrt(random());
    const solitary=i>config.count*.905;
    const type=random() < [.19,.79,.46][stage] ? 1 : 0;
    const x=solitary ? (random()-.5)*1.74*half : bed[0]*half+Math.cos(theta)*r*(.62+half*.076);
    const z=solitary ? -4.5+random()*8.8 : bed[1]+Math.sin(theta)*r*.77;
    return {
      x:clamp(x,-half+.29,half-.29), z:clamp(z,-playZ,playZ-.7), y:0, vx:0, vz:0, vy:0,
      angle:random()*Math.PI*2, spin:0, tilt:0, scale:.56+random()*.51, phase:random(),
      type, tint:Math.floor(random()*6), heavy:stage===1 && type===1 && i%3!==0, caught:false,
    };
  });
  gathered=[];
  sparks=[];
  remaining=config.seconds;
  activeTime=0;
  lastGust=-1;
  collected=0;
  chain=0;
  chainUntil=0;
  $('combo').classList.remove('pop');
  broom.position.set(half*.34,.022,4.01);
  broom.rotation.y=.44;
  updateHud();
}

function updateHud() {
  $('level').textContent=String(stage+1).padStart(2,'0');
  $('levelname').textContent=levels[stage].name;
  $('progress').textContent=`${collected} / ${levels[stage].count}`;
  $('score').textContent=score;
  $('time').textContent=Math.ceil(remaining);
  $('time').classList.toggle('urgent', remaining<13);
}

function setState(next, title, message, button) {
  state=next;
  document.body.dataset.state=state;
  $('title').textContent=title;
  $('hint').textContent=message;
  $('start').hidden=state==='playing';
  if (button) $('start').innerHTML=`${button} <span aria-hidden="true">↗</span>`;
  $('retry').hidden=!['playing','paused'].includes(state);
  $('pause').textContent=state==='paused'?'▶':'Ⅱ';
  $('pause').setAttribute('aria-label',state==='paused'?'继续':'暂停');
  $('pause').disabled=!['playing','paused'].includes(state);
  if (state!=='playing') $('status').textContent=title;
}
function begin() {
  wakeAudio();
  setup();
  placeCollector();
  const config=levels[stage];
  setState('playing',config.name,config.hint);
}
function retry() {
  release();
  score-=collected;
  begin();
}
function finish(cleared) {
  release();
  if (!cleared) {
    setState('failed','时间到了',`还剩 ${leaves.length} 片落叶。重试本关可保留前几关的成绩。`,'重试本关');
    return;
  }
  playNote(collected,true);
  if (stage===levels.length-1) {
    setState('complete','三处庭院清扫完毕',`这一轮共收了 ${score} 片落叶。`,'再扫一轮');
  } else {
    setState('cleared',`${levels[stage].name}清扫完毕`,`本关收叶 ${collected} 片。下一关是「${levels[stage+1].name}」。`,'下一关');
  }
}
function pause() {
  if(state==='playing') {
    release();
    setState('paused','清扫暂停','继续后恢复计时和风势。','继续扫叶');
  } else if(state==='paused') {
    wakeAudio();
    setState('playing',levels[stage].name,levels[stage].hint);
  }
}
$('start').addEventListener('click',()=>{
  if(state==='paused') return pause();
  if(state==='failed') return retry();
  if(state==='cleared') stage++;
  if(state==='complete') { stage=0; score=0; }
  begin();
});
$('retry').addEventListener('click',retry);
$('pause').addEventListener('click',pause);
$('sound').addEventListener('click',()=>{
  muted=!muted;
  $('sound').setAttribute('aria-pressed',String(!muted));
  if(!muted) wakeAudio();
});
addEventListener('keydown',event=>{
  if(event.key==='Escape' && !event.repeat) pause();
});
function applyHash() {
  if(location.hash==='#start' && state==='ready') begin();
  if(location.hash==='#pause'){
    if(state==='ready') begin();
    if(state==='playing') pause();
  }
}
addEventListener('hashchange',applyHash);

const raycaster=new THREE.Raycaster(), plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
const pointer=new THREE.Vector2(), hit=new THREE.Vector3();
function point(event) {
  const bounds=canvas.getBoundingClientRect();
  pointer.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
  raycaster.setFromCamera(pointer,camera);
  if(!raycaster.ray.intersectPlane(plane,hit)) return null;
  hit.x=clamp(hit.x,-half-.12,half+.12);
  hit.z=clamp(hit.z,-playZ-.35,playZ+.44);
  return hit.clone();
}
function release() {
  if(pointerId===null) return;
  const id=pointerId;
  pointerId=null;
  previous=null;
  if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function streak(x,z,dx,dz,y=.12,size=1) {
  if(sparks.length===78) sparks.shift();
  sparks.push({x,z,dx,dz,y,size,life:.20+Math.random()*.18});
}
function sweep(from,to,speed) {
  const vx=to.x-from.x,vz=to.z-from.z,distance=Math.hypot(vx,vz);
  if(distance<.018) return;
  const dx=vx/distance,dz=vz/distance;
  broom.rotation.y=Math.atan2(dx,dz);
  const steps=Math.ceil(distance/.22), step=distance/steps;
  const strength=clamp(speed,1.7,21);
  let touched=false;
  for(let i=1;i<=steps;i++) {
    const px=from.x+vx*i/steps,pz=from.z+vz*i/steps;
    for(const leaf of leaves) {
      if(leaf.caught) continue;
      const rx=leaf.x-px,rz=leaf.z-pz;
      const ahead=dx*rx+dz*rz, cross=dz*rx-dx*rz;
      const reach=.72+Math.max(ahead,0)*.44+Math.min(strength*.028,.39);
      if(ahead<-.49||ahead>1.23||Math.abs(cross)>reach) continue;
      const leverage=(1-Math.abs(cross)/reach)*(.65+.35*(1-Math.abs(ahead-.26)/1.6));
      const heaviness=leaf.heavy && strength<4.6 ? .57 : 1;
      const push=step*(.62+.32*leverage)*heaviness;
      leaf.x+=dx*push;
      leaf.z+=dz*push;
      const fan=cross*.30;
      const impulse=(.67+strength*.085)*leverage*heaviness;
      const nx=collector.x-leaf.x,nz=collector.z-leaf.z;
      const length=Math.max(.07,Math.hypot(nx,nz));
      const guided=Math.max(0,(dx*nx+dz*nz)/length-.9)*2.3;
      leaf.vx=clamp(leaf.vx+dx*impulse+dz*fan+nx/length*guided,-7,7);
      leaf.vz=clamp(leaf.vz+dz*impulse-dx*fan+nz/length*guided,-7,7);
      leaf.vy=Math.max(leaf.vy, .26+(strength*.075+leverage*.63)*heaviness);
      leaf.spin=2.7+leaf.phase*5+strength*.17;
      touched=true;
    }
    if(i%2===0 || i===steps) {
      for(let j=0;j<3;j++) {
        const f=(j-1)*(.38+Math.random()*.27);
        streak(px+dx*.23+dz*f,pz+dz*.23-dx*f,dx,dz,.09+j*.019,.72+strength*.052);
      }
    }
  }
  if(touched) rustle(strength);
  lastSweep=activeTime;
}

canvas.addEventListener('pointerdown',event=>{
  if(state!=='playing'||pointerId!==null||event.button!==0) return;
  const p=point(event);
  if(!p) return;
  wakeAudio();
  pointerId=event.pointerId;
  previous=p;
  pointerTime=event.timeStamp;
  broom.position.set(p.x,.025,p.z);
  canvas.setPointerCapture(pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(state!=='playing'||event.pointerId!==pointerId) return;
  const events=event.getCoalescedEvents?.();
  for(const sample of events?.length ? events : [event]) {
    const p=point(sample);
    if(!p) continue;
    const seconds=Math.max(.009,(sample.timeStamp-pointerTime)/1000);
    const speed=p.distanceTo(previous)/seconds;
    sweep(previous,p,speed);
    broom.position.set(p.x,.025,p.z);
    previous=p;
    pointerTime=sample.timeStamp;
  }
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(type,event=>{if(event.pointerId===pointerId) release();});
}

function computeGust(dt) {
  if(stage!==2) return;
  const cycle=Math.floor(activeTime/6);
  const phase=activeTime%6;
  if(phase<3.5 || phase>4.58) return;
  const side=cycle%2?1:-1;
  if(lastGust!==cycle) {
    lastGust=cycle;
    $('hint').textContent=side===1?'风从左边来，落叶向右卷动。':'风从右边来，落叶向左卷动。';
    for(let j=0;j<27;j++){
      streak((Math.random()-.5)*half*2,(Math.random()-.5)*10,side,0,.21+Math.random()*.5,1.8);
    }
  }
  for(const leaf of leaves) if(!leaf.caught) {
    leaf.vx+=side*dt*3.1;
    leaf.spin=Math.max(leaf.spin,.85);
    if(leaf.y<.025 && Math.abs(leaf.vx)>.26) leaf.vy=Math.max(leaf.vy,.17);
  }
}

function simulate(dt) {
  activeTime+=dt;
  computeGust(dt);
  const was=leaves.length;
  const cleanup=was<=7 && collected>0;
  const friction=Math.exp(-5.8*dt);
  let gained=0;
  for(let i=leaves.length-1;i>=0;i--) {
    const leaf=leaves[i], dx=collector.x-leaf.x, dz=collector.z-leaf.z;
    const distance=Math.hypot(dx,dz);
    if(distance<1.43||cleanup) leaf.caught=true;
    if(leaf.caught) {
      const speed=cleanup ? 3.4+leaf.phase*.75 : 5.4;
      const ratio=Math.min(1,speed*dt/Math.max(distance,.001));
      leaf.x+=dx*ratio;
      leaf.z+=dz*ratio;
      leaf.y=THREE.MathUtils.lerp(leaf.y,.17+Math.min(distance,.8)*.35,Math.min(dt*7,1));
      leaf.spin=6.8;
      if(distance<.54) {
        const n=collected+gained;
        gathered.push({
          ...leaf,x:collector.x+Math.cos(n*2.39996)*(.12+leaf.phase*.39),
          z:collector.z+Math.sin(n*2.39996)*(.12+leaf.phase*.39),y:.126+Math.min(.24,n*.0026),tilt:.16,
        });
        leaves.splice(i,1);
        gained++;
        continue;
      }
    } else {
      leaf.x=clamp(leaf.x+leaf.vx*dt,-half+.22,half-.22);
      leaf.z=clamp(leaf.z+leaf.vz*dt,-playZ+.13,playZ);
      leaf.vx*=friction;
      leaf.vz*=friction;
      leaf.y+=leaf.vy*dt;
      if(leaf.y>0 || leaf.vy>0) leaf.vy-=dt*5.2;
      if(leaf.y<=0) {
        leaf.y=0;
        leaf.vy=leaf.vy<-.75?-leaf.vy*.25:0;
        leaf.spin*=Math.exp(-7*dt);
      } else leaf.spin*=Math.exp(-1.4*dt);
    }
    leaf.angle+=leaf.spin*dt;
    leaf.tilt=THREE.MathUtils.lerp(leaf.tilt,Math.min(.9,leaf.spin*.12),Math.min(1,dt*11));
  }
  for(const particle of sparks) {
    particle.x+=particle.dx*dt*3.3;
    particle.z+=particle.dz*dt*3.3;
    particle.y+=dt*.105;
    particle.life-=dt;
  }
  sparks=sparks.filter(p=>p.life>0);
  if(gained) {
    collected+=gained;
    score+=gained;
    updateHud();
    if(score>best) {
      best=score;
      $('best').textContent=best;
      try { localStorage.setItem(bestKey,String(best)); } catch {}
    }
    chain=activeTime<chainUntil?chain+gained:gained;
    chainUntil=activeTime+.63;
    if(chain>=3) {
      $('combo').textContent=cleanup?`自动归拢 +${chain}`:`${chain} 片连收`;
      $('combo').classList.remove('pop');
      void $('combo').offsetWidth;
      $('combo').classList.add('pop');
    }
    playNote(gained);
    if(!leaves.length) finish(true);
  }
}

function renderLeaves() {
  const count=[0,0];
  for(const list of [gathered,leaves]) for(const leaf of list) {
    const mesh=batches[leaf.type], index=count[leaf.type]++;
    dummy.position.set(leaf.x,.021+leaf.y,leaf.z);
    dummy.rotation.set(Math.cos(leaf.angle*1.4)*leaf.tilt,leaf.angle,Math.sin(leaf.angle)*leaf.tilt);
    dummy.scale.setScalar(leaf.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
    mesh.setColorAt(index,leafColors[leaf.type][leaf.tint]);
  }
  batches.forEach((mesh,type)=>{
    mesh.count=count[type];
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
  });
  sparks.forEach((p,i)=>{
    dummy.position.set(p.x,p.y,p.z);
    dummy.rotation.set(-Math.PI/2,0,Math.atan2(-p.dz,p.dx));
    dummy.scale.set(p.size*Math.min(1,p.life*9),1,1);
    dummy.updateMatrix();
    flecks.setMatrixAt(i,dummy.matrix);
  });
  flecks.count=sparks.length;
  flecks.instanceMatrix.needsUpdate=true;
}

function pin(element, x,y,z) {
  projection.set(x,y,z).project(camera);
  element.style.left=`${(projection.x+1)*50}%`;
  element.style.top=`${(1-projection.y)*50}%`;
}
function resize() {
  const width=innerWidth,height=innerHeight,aspect=width/height;
  const tall=aspect<.75;
  const viewHeight=aspect<.39?17.8:15.8;
  const viewWidth=viewHeight*aspect;
  const newHalf=Math.min(10.9,Math.max(1.95,viewWidth*(tall?.451:.435)));
  if(!yard || Math.abs(newHalf-half)>.07) {
    if(yard) {
      scene.remove(yard);
      disposeCourtyard(yard);
      for(const leaf of leaves) leaf.x*=newHalf/half;
      broom.position.x*=newHalf/half;
    }
    const oldX=collector.x;
    half=newHalf;
    yard=buildCourtyard(half,depth);
    scene.add(yard);
    collector.set(-half*(stage===1?-.47:.45),.04,4.37);
    for(const leaf of gathered) leaf.x+=collector.x-oldX;
    basket.group.position.copy(collector);
    renderer.shadowMap.needsUpdate=true;
  }
  camera.position.set(tall?.19:1.82,14.7,14.7);
  camera.lookAt(0,0,-1.15);
  camera.left=-viewWidth/2;
  camera.right=viewWidth/2;
  camera.top=viewHeight/2;
  camera.bottom=-viewHeight/2;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  renderer.setPixelRatio(Math.min(devicePixelRatio,tall?1.55:1.75));
  renderer.setSize(width,height,false);
  placeCollector();
}
function placeCollector() {
  collector.x=half*(stage===1?.47:-.45);
  collector.z=stage===1?4.33:4.45;
  basket.group.position.copy(collector);
  renderer.shadowMap.needsUpdate=true;
  pin($('collector'),collector.x,.34,collector.z+.58);
  pin($('combo'),collector.x,.99,collector.z);
}
let resizeFrame;
addEventListener('resize',()=>{
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(resize);
});
resize();
setup();
setState('ready',levels[0].name,levels[0].hint,'开始扫叶');
applyHash();
let last=performance.now(), lastDisplayed=-1;
function animate(now) {
  requestAnimationFrame(animate);
  if(now-last<14) return;
  const clock=(now-last)/1000;
  const dt=Math.min(.045,clock);
  last=now;
  if(state==='playing') {
    remaining=Math.max(0,remaining-clock);
    simulate(dt);
    const shown=Math.ceil(remaining);
    if(shown!==lastDisplayed) {
      lastDisplayed=shown;
      $('time').textContent=shown;
      $('time').classList.toggle('urgent',shown<13);
    }
    if(remaining===0 && state==='playing') finish(false);
  }
  const wave=.5+.5*Math.sin(now*.0034);
  basket.halo.scale.setScalar(1+.035*wave);
  basket.halo.material.opacity=.6+.28*wave;
  broom.rotation.z=state==='playing' && pointerId!==null ? .06*Math.cos(now*.019)*Math.exp(-(activeTime-lastSweep)*12) : 0;
  renderLeaves();
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
