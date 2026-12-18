import * as T from '../vendor/three.module.min.js';
import {createPupil,createMaster,group,add,box} from './cast.js';
import {clamp,radius,safeAtImpact} from './round.js';

const stage=document.getElementById('stage'), overlay=document.getElementById('fx');
const ctx=overlay.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const renderer=new T.WebGLRenderer({canvas:stage,alpha:true,antialias:true});
const scene=new T.Scene(), camera=new T.PerspectiveCamera(46,1,.05,90);
scene.add(new T.HemisphereLight(0xfff4e9,0xf5ccbe,1.77));
function sun(x,y,z,color,intensity){
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
}
sun(-4,6,5,0xfff4e1,1.97);
sun(5,2,4,0xc0e4ff,.69);
sun(-3,4,-4,0xffcc76,3.35);
const kid=createPupil(scene), teacher=createMaster(scene);
const desk=group(scene), stand=group(scene);
box(stand,'#87401e',0,-.58,0,3.1,1.18,.32);
box(stand,'#d9752f',0,-.58,.17,2.94,.94,.1);
box(stand,'#ffc46b',0,0,0,3.44,.17,1.03);
box(stand,'#f39138',0,-.13,.32,3.34,.095,.19);
box(stand,'#fff2bc',-.9,.11,.08,.548,.06,.31);
box(stand,'#16787d',-.9,.15,.08,.58,.032,.337);
box(desk,'#b65c29',0,-.19,0,6,.26,2.42);
box(desk,'#ffba69',0,0,0,6,.16,2.52);
for(const s of [-1,1]){
  const book=group(desk,s*1.19,.102,-.1);
  book.rotation.y=s*.18;
  box(book,s<0?'#ea5332':'#239396',0,0,0,1.03,.032,1.27);
  box(book,'#fff9d7',0,.06,0,.98,.101,1.25);
  for(let i=0;i<7;i++)box(book,'#85a5b1',0,.114,.49-i*.146,.813,.006,.01);
  if(s>0){
    const pencil=group(book,.14,.146,-.04);
    pencil.rotation.y=-.38;
    box(pencil,'#ff7c00',0,0,0,.061,.061,.81);
    box(pencil,'#282034',0,0,-.431,.044,.042,.061);
  }
}
const missiles=[];
for(let i=0;i<2;i++){
  const root=group(scene);
  const stick=add(root,new T.CylinderGeometry(.115,.126,.96,20),'#fff8ee');
  const strip=new T.MeshBasicMaterial({color:0xff392b});
  for(const y of [-.34,.34])add(stick,new T.CylinderGeometry(.128,.128,.073,20),strip,0,y,0);
  const eraser=group(root);
  box(eraser,'#03539f',0,0,0,2.19,.42,.63);
  box(eraser,'#50eee8',0,.07,0,2.23,.064,.65);
  box(eraser,'#201b39',0,-.31,0,2.14,.21,.58);
  missiles.push({root,stick,eraser});
}
let w,h,W,H,d,lane,size,far,depth,ratio;
const muzzle=new T.Vector3(),head=new T.Vector3(),point=new T.Vector3();
function resize(){
  w=stage.clientWidth;h=stage.clientHeight;
  ratio=Math.min(window.devicePixelRatio||1,1.7,Math.sqrt(2450000/(w*h)));
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  overlay.width=Math.round(w*ratio);overlay.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  H=6;W=H*w/h;d=H/(2*Math.tan(23*Math.PI/180));
  lane=Math.min(W*.279,H*.228);
  size=lane*.738;
  far=2.25;depth=d*(1-far);
  const scale=far*Math.min(.127*H,W*.214);
  teacher.root.scale.setScalar(scale);
  stand.scale.setScalar(scale*.91);stand.position.set(0,.052*H*far,depth+scale*.57);
  desk.scale.setScalar(Math.min(.32*H,Math.max(.21*H,W*.199)));
  desk.position.set(0,-.435*H,-.39*d);
}
resize();
window.addEventListener('resize',resize);
export const reach=()=>lane/W*w;
const project=v=>{
  point.copy(v).project(camera);
  return {x:(point.x+1)*w/2,y:(1-point.y)*h/2};
};
const sparks=[];
export function burst(kind){
  const p=project(kid.head.getWorldPosition(head));
  const colors=kind==='hit'?['#ffecec','#ff4b31','#fff85d']:['#fffdd5','#5bf6ff','#ffdd2b'];
  for(let i=0;i<(calm.matches?5:31);i++){
    const a=i*2.4, v=(.2+Math.random()*.37)*h;
    sparks.push({x:p.x,y:p.y,dx:v*Math.cos(a),dy:v*Math.sin(a)-h*.13,life:.4+Math.random()*.32,c:colors[i%3]});
  }
}
function effects(r,dt,progress){
  ctx.save();
  for(let i=sparks.length-1;i>=0;i--){
    const a=sparks[i];a.life-=dt;
    if(a.life<=0){sparks.splice(i,1);continue}
    a.x+=a.dx*dt;a.y+=a.dy*dt;a.dy+=h*dt;
    ctx.globalAlpha=clamp(a.life*4);ctx.fillStyle=a.c;
    ctx.fillRect(a.x,a.y,4,7);
  }
  ctx.restore();
  if(progress>.35&&progress<1.15&&!calm.matches){
    ctx.save();
    ctx.translate(.5*w,.405*h);
    ctx.globalAlpha=clamp((progress-.33)*.46);
    ctx.fillStyle='#ffffed';
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18, edge=1/Math.max(Math.abs(Math.cos(a))/(w*.5),Math.abs(Math.sin(a))/(h*.575));
      const inner=edge*(.42+.49*((i*.743+r.time*3)%1));
      ctx.rotate(Math.PI/18);
      ctx.beginPath();ctx.moveTo(inner,0);ctx.lineTo(edge*1.4,7+i%4);ctx.lineTo(edge*1.4,-4);ctx.fill();
    }
    ctx.restore();
  }
  if(r.flash){
    const g=ctx.createRadialGradient(w/2,h/2,.14*w,w/2,h/2,Math.hypot(w,h)/2);
    g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(255,38,21,'+r.flash*.9+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }
}
function lockOn(r,s,progress){
  if(s.hit)return;
  const px=reach(), y=.705*h;
  const warning=s.sweep?'#24dfff':'#ff3b2b';
  const safe=safeAtImpact(r,s);
  const c=safe?'#44fac4':warning;
  ctx.save();ctx.strokeStyle=c;
  if(s.sweep){
    const g=ctx.createLinearGradient(0,y-px*.39,0,y+px*.39);
    g.addColorStop(0,c+'25');g.addColorStop(.5,c+'b3');g.addColorStop(1,c+'25');
    ctx.fillStyle=g;ctx.fillRect(0,y-px*.39,w,px*.78);
    ctx.lineWidth=3;
    for(let i=-1;i<2;i+=2){
      ctx.beginPath();ctx.moveTo(0,y+px*.39*i);ctx.lineTo(w,y+px*.39*i);ctx.stroke();
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=4;
    for(let i=.1;i<1;i+=.2){
      ctx.beginPath();ctx.moveTo(w*i-11,y-5);ctx.lineTo(w*i,y+5);ctx.lineTo(w*i+11,y-5);ctx.stroke();
    }
  }else for(const x of s.targets){
    const cx=w/2+x*px, R=px*radius;
    ctx.fillStyle=c+'2c';
    ctx.beginPath();ctx.arc(cx,y,R,0,Math.PI*2);ctx.fill();
    ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();ctx.arc(cx,y,R+4,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp(s.age/(s.wind+s.flight)));
    ctx.lineWidth=5;ctx.strokeStyle='#fffad3';ctx.stroke();
    ctx.strokeStyle=c;ctx.lineWidth=4;
    for(let k=0;k<4;k++){
      ctx.save();ctx.translate(cx,y);ctx.rotate(k*Math.PI/2);
      ctx.beginPath();ctx.moveTo(R*.74,0);ctx.lineTo(R+10,0);ctx.stroke();ctx.restore();
    }
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx,y,Math.max(3,R*.052),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function throwChalk(m,s,target,p){
  const {root,stick,eraser}=m;
  const y=-.205*H, x=s.sweep?0:target*lane;
  // The chalk traverses the same world space as the student's head, then flies past the camera.
  const at=f=>point.set(muzzle.x+(x-muzzle.x)*f,
    muzzle.y+(y-muzzle.y)*f+H*.66*f*(1-f),muzzle.z*(1-f));
  root.position.copy(at(p));
  const k=size*(s.sweep?1.54:.88);
  root.scale.setScalar(k);
  root.rotation.set(p*4,s.sweep?0:p*5,s.sweep?.2*Math.sin(p*6):p*9);
  stick.visible=!s.sweep;eraser.visible=s.sweep;
  const a=project(at(Math.max(0,p-.29))), b=project(root.position);
  const color=s.sweep?'#19cfff':'#ff4b22';
  const g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
  g.addColorStop(0,color+'00');g.addColorStop(.76,color+'dd');g.addColorStop(1,'#fff9b2');
  const width=reach()*(.05+.15*p);
  ctx.save();ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x+width,b.y);ctx.lineTo(b.x-width,b.y);ctx.fill();
  ctx.restore();
}

export function draw(r,dt,t,intro){
  ctx.clearRect(0,0,w,h);
  const u=r.turn*r.turn*(3-2*r.turn);
  const lean=r.x*u;
  const scale=Math.min(H*.201,W*.325)*(1-u)+size*u;
  const shake=calm.matches?0:r.shake;
  camera.position.set(.014*lean*H+shake*.016*H*Math.sin(t*98),shake*.012*H*Math.cos(t*86),d);
  camera.rotation.z=calm.matches?0:-lean*.018+shake*.029*Math.cos(t*81);
  camera.updateMatrixWorld();
  const s=r.shot, p=s?(s.age-s.wind)/s.flight:-1;
  kid.body.scale.setScalar(scale);
  kid.body.position.set((lane-.36*size)*lean,
    -H*(.034+.171*u)-1.26*scale-r.duck*(.18*H+.14*size),0);
  kid.pose(t,Math.PI*u,lean,r.duck,r.shake,r.shield===3,intro);
  teacher.root.visible=stand.visible=desk.visible=!intro;
  const boss=.63*Math.sin(1.94*r.time)*Math.min(1,r.shots*.32);
  teacher.root.position.set(boss*.61*lane*far,(.5-.316)*H*far-.65*teacher.root.scale.x,depth);
  teacher.pose(t,s&&p<0?clamp(s.age/s.wind):0,p>=0?clamp(1-3*p):0,boss,p<0);
  if(s&&(!s.thrown||p<.04))teacher.chalk.getWorldPosition(muzzle);
  for(const [i,m] of missiles.entries()){
    m.root.visible=!!s&&p>=0&&p<1.39&&i<s.targets.length;
    if(m.root.visible)throwChalk(m,s,s.targets[i],p);
  }
  renderer.render(scene,camera);
  if(s)lockOn(r,s,p);
  effects(r,dt,p);
}
