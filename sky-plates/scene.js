import * as T from '../vendor/three.module.min.js';


const canvas=document.getElementById('scene');
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(42,1,.1,110);
camera.position.set(0,3.7,13);
camera.lookAt(0,3,-3);
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
scene.add(new T.HemisphereLight('#f0ffff','#a3b2a0',2.25));
const sun=new T.DirectionalLight('#fff5d2',2.6);
sun.position.set(-7,9,9);scene.add(sun);

const backdrop=document.createElement('canvas');
backdrop.width=1700;backdrop.height=950;
const sky=backdrop.getContext('2d');
const skyColor=sky.createLinearGradient(0,0,0,950);
skyColor.addColorStop(0,'#76aecb');skyColor.addColorStop(.61,'#c5e9e5');skyColor.addColorStop(1,'#f2e8c9');
sky.fillStyle=skyColor;sky.fillRect(0,0,1700,950);
const sunlit=sky.createRadialGradient(1250,239,39,1250,239,173);
sunlit.addColorStop(0,'#ffedc9dc');sunlit.addColorStop(1,'#fff1ce00');
sky.fillStyle=sunlit;sky.fillRect(1050,39,400,400);
sky.fillStyle='#fff7d4';sky.beginPath();sky.arc(1250,239,55,0,Math.PI*2);sky.fill();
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
const water=new T.ShaderMaterial({
  vertexShader:`varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader:`varying vec3 world;
    void main(){
      float z=world.z,x=world.x;
      float ripple=sin(z*12.+sin(x*.63+z*.36)*1.5+sin(x*2.1-z)*.4)
        +sin(z*7.+sin(x*.48-z*.87)*2.)*.48;
      float gleam=smoothstep(.96,1.5,ripple);
      float sun=exp(-abs(x-3.+sin(z*2.)*.4)*.23);
      float mist=smoothstep(8.,58.,-z);
      vec3 color=mix(vec3(.22,.46,.55),vec3(.65,.79,.79),mist);
      color=mix(color,vec3(.57,.78,.75),gleam*.29);
      color=mix(color,vec3(.96,.87,.65),gleam*sun*.46);
      gl_FragColor=vec4(color,1.);
    }`
});
box(165,.1,120,water,0,-.47,-34);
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
mountains(1,-55,'#a5c6c7',2,6.6);
mountains(.2,-38,'#83b3af',6,4.8);
mountains(-.35,-26,'#689d97',.6,3.2);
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



const reed=surface('#316b60');
const soil=surface('#486e66');
const frontIslets=[];
for(const side of [-1,1]){
  const front=new T.Group();
  scene.add(front);
  const bank=mesh(new T.SphereGeometry(1,18,10),soil,0,-.34,0,front);
  bank.scale.set(2.8,.38,1.1);
  for (let i=0;i<13;i++){
    const stem=mesh(new T.ConeGeometry(.05,.52+(i%5)*.17,5),reed,(i-6)*.16,.15+(i%5)*.063,(i%4)*.15,front);
    stem.rotation.z=((i%5)-2)*.12;
  }
  frontIslets.push({front,side});
}

function porcelain(kind){
  const gold=kind===1,bad=kind===2;
  const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=512;
  const c=texCanvas.getContext('2d'),ink=bad?'#ffebc1':gold?'#863d17':'#1e537d';
  const glaze=c.createRadialGradient(230,190,18,256,256,256);
  glaze.addColorStop(0,bad?'#b03232':gold?'#fff5b0':'#fffef4');
  glaze.addColorStop(.76,bad?'#a9292c':gold?'#f6bd55':'#f7fcfc');
  glaze.addColorStop(1,bad?'#70323c':gold?'#ae6226':'#91bdda');
  c.fillStyle=glaze;c.fillRect(0,0,512,512);c.translate(256,256);
  c.strokeStyle=ink;c.fillStyle=ink;
  function circle(r,w){c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
  circle(241,7);circle(227,3);circle(175,5);circle(160,2);
  for(let i=0;i<18;i++){
    c.save();c.rotate(i/18*2*Math.PI);c.lineWidth=4;
    c.beginPath();c.moveTo(-22,-187);c.bezierCurveTo(-43,-211,-17,-222,0,-200);
    c.bezierCurveTo(17,-222,43,-211,22,-187);
    c.moveTo(-8,-187);c.quadraticCurveTo(0,-202,8,-187);c.stroke();
    c.beginPath();c.arc(0,-219,3.8,0,2*Math.PI);c.fill();
    c.restore();
  }
  if(bad){
    c.lineWidth=28;
    c.lineCap='round';
    c.beginPath();
    c.moveTo(-62,-62);c.lineTo(62,62);
    c.moveTo(62,-62);c.lineTo(-62,62);
    c.stroke();
  }else if(gold){
    c.font='bold 168px KaiTi, STKaiti, serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText('赏',0,7);
  }else{
    for(let i=0;i<8;i++){
      c.save();c.rotate(i*Math.PI/4);c.lineWidth=5;
      c.beginPath();c.moveTo(0,-19);c.bezierCurveTo(-69,-56,-21,-103,0,-128);
      c.bezierCurveTo(21,-103,69,-56,0,-19);c.stroke();
      c.beginPath();c.ellipse(0,-79,10,32,0,0,Math.PI*2);c.fill();
      c.beginPath();c.arc(0,-141,4.5,0,Math.PI*2);c.fill();c.restore();
    }
    c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fill();
  }
  const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const faceMat=[0,1,2].map(kind=>new T.MeshStandardMaterial({map:porcelain(kind),roughness:.34,metalness:kind===1?.25:.04}));
const glazeMat=['#81abc2','#db9233','#84313c'].map(color=>new T.MeshStandardMaterial({color,roughness:.29,metalness:.18}));
const faceGeo=new T.CircleGeometry(.965,48),rimGeo=new T.CylinderGeometry(1,.84,.16,40),lip=new T.TorusGeometry(.964,.037,7,48);
rimGeo.rotateX(Math.PI/2);
function plate(kind){
  const g=new T.Group();scene.add(g);
  mesh(rimGeo,glazeMat[kind],0,0,0,g);
  mesh(faceGeo,faceMat[kind],0,0,.084,g);
  mesh(faceGeo,faceMat[kind],0,0,-.084,g).rotation.y=Math.PI;
  mesh(lip,glazeMat[kind],0,0,.086,g);
  g.visible=false;
  const trace=new T.BufferGeometry();
  trace.setAttribute('position',new T.BufferAttribute(new Float32Array(8*3),3));
  const stream=new T.Line(trace,new T.LineBasicMaterial({color:kind===1?0xffdc8d:0xf7ffff,transparent:true,depthWrite:false}));
  stream.frustumCulled=false;
  stream.visible=false;
  scene.add(stream);
  g.userData.stream=stream;
  return g;
}
const reserve=Array.from({length:3},(_,kind)=>Array.from({length:8},()=>plate(kind)));
const shard=new T.TetrahedronGeometry(.18);
shard.scale(1.32,1.1,.31);
const white=surface('#f8ffff');
const splinters=Array.from({length:125},()=>{
  const part=mesh(shard,white,0,0,0);
  part.visible=false;
  return {part,v:new T.Vector3(),age:1,size:1};
});
const flashGeo=new T.RingGeometry(.87,1,48), rings=Array.from({length:7},()=>{
  const effect=mesh(flashGeo,new T.MeshBasicMaterial({color:'#edfaff',transparent:true,depthWrite:false}),0,0,0);
  effect.visible=false;
  return {effect,age:1,size:1};
});
const ray=new T.Raycaster(), ndc=new T.Vector2(), scratch=new T.Vector3();
let chipIndex=0, ringIndex=0;
function position(x,y,z,target=new T.Vector3()){
  ndc.set(x*2-1,1-y*2);
  ray.setFromCamera(ndc,camera);
  return ray.ray.at((z-ray.ray.origin.z)/ray.ray.direction.z,target);
}
function capture(group){
  scratch.copy(group.position).project(camera);
  return {x:(scratch.x+1)/2*canvas.clientWidth,y:(1-scratch.y)/2*canvas.clientHeight};
}
function burst(p){
  const origin=p.group.position, count=p.kind===1?32:24;
  for(let i=0;i<count;i++){
    const s=splinters[chipIndex++%splinters.length],angle=i*Math.PI*2/count;
    const radius=Math.random()*p.size*.64, force=(.9+Math.random()*2.5)*p.size;
    s.part.position.set(origin.x+Math.cos(angle)*radius,origin.y+Math.sin(angle)*radius,origin.z+.10);
    s.part.rotation.set(angle,angle*.9,angle*1.33);
    s.part.material=i%3===0&&p.kind!==1?white:glazeMat[p.kind];
    s.size=(.6+Math.random()*.9)*p.size;
    s.age=0;s.part.visible=true;
    s.v.set(Math.cos(angle)*force,Math.sin(angle)*force+1.1,1+Math.random()*3.5);
  }
  const entry=rings[ringIndex++%rings.length], {effect}=entry;
  effect.position.copy(origin).z+=.12;
  effect.material.color.set(p.kind===2?'#fa7144':p.kind===1?'#ffe3a2':'#edfcff');
  entry.age=0;entry.size=p.size;
}
function effects(dt){
  for(const s of splinters){
    if(!s.part.visible)continue;
    s.age+=dt;
    s.part.visible=s.age<.68;
    s.part.position.addScaledVector(s.v,dt);
    s.v.y-=dt*5.7;
    s.part.rotation.x+=dt*7;
    s.part.rotation.z+=dt*6;
    s.part.scale.setScalar(s.size*Math.min(1,Math.max(.01,(.68-s.age)*4)));
  }
  for(const e of rings){
    e.age+=dt;
    e.effect.visible=e.age<.32;
    if(!e.effect.visible)continue;
    e.effect.scale.setScalar(e.size*(.59+4.8*e.age));
    e.effect.material.opacity=(1-e.age/.32)*.81;
  }
}
function clearEffects(){
  for(const s of splinters)s.part.visible=false;
  for(const e of rings){e.age=1;e.effect.visible=false;}
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  camera.aspect=w/Math.max(1,h);
  const narrow=camera.aspect<.76;
  camera.fov=narrow?50:43;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const crop=Math.min(1,camera.aspect/(backdrop.width/backdrop.height));
  skyTexture.repeat.x=crop;
  skyTexture.offset.x=(1-crop)*.77;
  nearPavilion.position.x=narrow?-2.37:-5.35;
  nearPavilion.scale.setScalar(narrow?.79:1.16);
  for(const {front,side} of frontIslets) {
    front.position.set(side*(narrow?2.94:8.2),-.22,4.7);
  }
  renderer.setSize(w,h,false);
}
function render(){renderer.render(scene,camera);}

export {T,canvas,camera,ray,ndc,reserve,position,capture,burst,effects,clearEffects,resize,render};
