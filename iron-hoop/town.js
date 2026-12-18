import * as T from '../vendor/three.module.min.js';
import {spacing,radius,limit} from './race.js';

const canvas=document.querySelector('#course');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.075,123);
const calm=matchMedia('(prefers-reduced-motion:reduce)');
scene.fog=new T.FogExp2('#ffe7bc',.031);
scene.add(new T.HemisphereLight(0xfff7e1,0xffc6a2,1.87));
function light(x,y,z,color,intensity){
  const l=new T.DirectionalLight(color,intensity);
  l.position.set(x,y,z);scene.add(l);
}
light(-5,9,-6,0xffebb9,2.3);light(5,3,2,0xb2e3ff,1.06);
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
const sky=texture(1536,768,(ctx,w,h)=>{
  const g=ctx.createLinearGradient(0,0,0,h);
  for(const [a,c] of [[0,'#258fc6'],[.32,'#74d9ed'],[.62,'#fff2bd'],[1,'#ffb47c']])g.addColorStop(a,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#fffce0';ctx.shadowColor='#fff8a8';ctx.shadowBlur=50;
  ctx.beginPath();ctx.arc(.467*w,h*.18,58,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  for(let i=0;i<44;i++){
    const x=(i*317)%w,y=44+(i%4)*34+Math.sin(i*3.5)*47;
    ctx.fillStyle='#fffdf292';ctx.beginPath();ctx.ellipse(x,y,i%3*38+48,4+i%5,0,0,Math.PI*2);ctx.fill();
  }
  for(let j=0;j<3;j++){
    ctx.fillStyle=['#92c5c4','#64a5ac','#287985'][j];
    ctx.beginPath();ctx.moveTo(0,h);
    for(let i=0;i<=w;i+=4){
      const y=142+44*j+45*Math.sin(i*.017+j)+21*Math.cos(i*.057)+3*Math.sin(i*.33)+45*Math.sin(i*.009);
      ctx.lineTo(i,y);
    }
    ctx.lineTo(w,h);ctx.closePath();ctx.fill();
  }
});
scene.background=sky;
// Pale distant ridges soften the vanishing point behind the roofs.
const ridgeMap=texture(512,192,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#64c8e000');g.addColorStop(.5,'#ffe7bc');g.addColorStop(1,'#ffdab5');
  c.fillStyle=g;c.fillRect(0,0,w,h);
});
const backdrop=new T.Mesh(new T.PlaneGeometry(92,31),new T.MeshBasicMaterial({map:ridgeMap,transparent:true,fog:false}));
backdrop.position.set(0,5,-68);scene.add(backdrop);
const cube=new T.BoxGeometry(),bulb=new T.SphereGeometry(1,12,9),pole=new T.CylinderGeometry(1,1,1,10);
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
const paint=new Map();
function mat(c){
  if(typeof c!=='string')return c;
  if(!paint.has(c))paint.set(c,new T.MeshLambertMaterial({color:c}));
  return paint.get(c);
}
function mesh(parent,geo,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){
  const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
}
const street=group(scene);
const road=texture(1024,1024,(c,w,h)=>{
  c.fillStyle='#847569';c.fillRect(0,0,w,h);
  for(let row=0;row<12;row++)for(let col=-1;col<6;col++){
    const x=(col+row%2/2)*w/6,y=row*h/12;
    c.fillStyle=['#d5ab87','#dbb694','#dbb08a','#c8997f','#e0b68e','#ceaa94'][(col*11+row*7+36)%6];
    c.fillRect(x+1.6,y+1.6,w/6-3,h/12-3);
    c.fillStyle='#ffe8be';c.fillRect(x+3,y+2,w/6-5,2);
    for(let k=0;k<16;k++){
      c.fillStyle=k%3?'#fff7d725':'#643b3617';
      c.fillRect(x+3+Math.random()*141,y+6+Math.random()*73,4+Math.random()*14,Math.random()*2+.8);
    }
  }
  const shade=c.createLinearGradient(0,0,w,0);
  for(const [t,v] of [[0,'#40204488'],[.19,'#48385621'],[.4,'#fff2ab33'],[.72,'#fff2ab1a'],[.99,'#49314d85']])shade.addColorStop(t,v);
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  for(let i=0;i<2;i++){
    const x=w/2+(i?1:-1)*spacing/2*w/8;
    for(let j=0;j<8;j++){c.fillStyle='#fff2c795';c.fillRect(x-3,j*128,6,61)}
  }
});
road.wrapT=T.RepeatWrapping;road.repeat.y=12;road.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
mesh(scene,new T.PlaneGeometry(8,96),new T.MeshBasicMaterial({map:road}),0,0,-39).rotation.x=-Math.PI/2;

// Each repeated detail is drawn as one instanced mesh across the entire street.
const batches=new Map(),dummy=new T.Object3D();
function place(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const parts=batches.get(geo)||[];batches.set(geo,parts);
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();
  parts.push([dummy.matrix.clone(),new T.Color(color)]);
}
const box=(...a)=>place(cube,...a);
function lantern(x,y,z,k=1){
  place(bulb,'#e32a12',x,y,z,.316*k,.41*k,.316*k);
  for(const s of [-1,1])place(pole,'#ffc147',x,y+.345*s*k,z,.193*k,.09*k,.193*k);
  place(pole,'#ffa317',x,y-.532*k,z,.041*k,.305*k,.041*k);
  place(pole,'#ffd33d',x,y-.006*k,z,.32*k,.044*k,.32*k);
}
const tile='#164459',ridge='#28677a',red='#9d2a19',wood='#622731',gold='#ffa42c';
for(let i=-2;i<20;i++){
  const z=-i*6;
  for(const side of [-1,1]){
    const x=side*5.38,H=4.7+((i+6+(side+1))%4)*.48;
    box('#796a67',side*4.72,.11,z,1.83,.23,6.02);
    box('#ddd0ae',side*3.94,.195,z,.24,.24,5.92);
    box(i%2?'#e0924f':'#ffe4aa',x+side*1.45,H*.5,z,3.24,H,5.99);
    box(wood,x,H*.46,z,.34,H*.92,5.99);
    for(let j=-1;j<=1;j++){
      const zz=z+j*1.77;
      box(i%3?'#fcad4a':'#ffdc83',x-.19*side,1.72,zz,.09,1.98,1.54);
      for(const s of [-1,0,1])box(wood,x-.27*side,1.73,zz+.47*s,.12,2.07,.069);
      for(const h of [1.22,2.15])box(red,x-.258*side,h,zz,.11,.09,1.54);
      box('#ffcf71',x-.218*side,H-1.2,zz,.078,1.05,1.48);
      box(red,x-.28*side,H-1.22,zz,.103,1.1,.083);
    }
    for(const s of [-1,1]){
      const zz=z+2.7*s;
      place(pole,red,x-.39*side,H/2,zz,.157,H,.157);
      place(pole,gold,x-.39*side,.44,zz,.201,.2,.201);
    }
    for(const h of [3.16,H-.25]){
      const under=x-.44*side;
      box(red,under,h-.19,z,1.52,.29,5.94);
      box(gold,under-.33*side,h-.21,z,1,.068,5.92);
      box(tile,under+.37*side,h+.317,z,2.49,.24,6.2,0,0,side*.306);
      for(let k=0;k<16;k++){
        box(ridge,under+.38*side,h+.47,z-2.96+k*.393,2.49,.095,.084,0,0,side*.306);
      }
      for(const s of [-1,1])box(tile,under-.45*side,h+.12,z+s*2.86,1.04,.15,.97,-s*.39);
    }
    lantern(side*4.05,2.34,z-.94);
    if((i+side)%4===0){
      box('#6d3c26',side*4.35,1.04,z+1.44,.87,.3,1.68);
      for(let j=0;j<7;j++)place(bulb,j%3?'#ff672c':'#ea2630',side*(4.15+(j%2)*.27),1.27,z+.88+.195*j,.145,.142,.143);
    }
    if(i%4===0){
      for(let j=0;j<5;j++)place(bulb,j%2?'#fa7985':'#ffa28d',side*(4.4+.47*Math.sin(j+1)),3.26+.28*j,z+Math.cos(j),.81,.57,.93);
      place(pole,'#66302b',4.53*side,1.97,z,.119,3.55,.12);
    }
  }
  if(i%4===0){
    for(let j=-4;j<=4;j++){
      const y=4.41+j*j*.051;
      box('#713a23',j,y,z,1.06,.032,.033,0,0,j*.102);
      if(j%2===0)lantern(j,y-.45,z,.9);
    }
  }
  if(i%8===3){
    for(const s of [-1,1]){
      place(pole,red,s*3.74,3,z,.28,6,.28);
      place(pole,gold,s*3.74,1.1,z,.30,.17,.30);
      for(const k of [0,1])box(tile,0,5.64+k*.55,z+s*(.74-k*.27),11.33-k*2,.237,1.88-k*.64,s*.38);
      box(tile,s*5.27,5.63,z,1.42,.23,3.16,0,0,s*.4);
      lantern(2.8*s,4.03,z,1.32);
    }
    box(red,0,5,z,9.1,.68,1.48);
    box(gold,0,4.73,z,9.43,.093,1.55);
    box('#0c4651',0,5,z+.808,2.93,.784,.17);
    for(const k of [-1,0,1])box(gold,k*.72,5,z+.91,.32,.32,.05,0,0,.785);
  }
}
for(const [geo,parts] of batches){
  const inst=new T.InstancedMesh(geo,mat('#ffffff'),parts.length);
  parts.forEach(([matrix,c],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,c)});
  street.add(inst);
}

const shadows=texture(64,64,c=>{
  const g=c.createRadialGradient(32,32,1,32,32,31);
  g.addColorStop(0,'#301520dc');g.addColorStop(1,'#30152000');
  c.fillStyle=g;c.fillRect(0,0,64,64);
});
const shadow=mesh(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadows,transparent:true,depthWrite:false}),0,.018,0,1.7,2.4,1);
shadow.rotation.x=-Math.PI/2;
const guide=group(scene),ring=group(guide),turn=group(ring);
const silver=new T.MeshPhongMaterial({color:0x7195b4,specular:0xffffff,shininess:24});
const goldMetal=new T.MeshPhongMaterial({color:0xffa617,specular:0xffec90,shininess:9});
const fire=new T.MeshBasicMaterial({color:0xffec61});
const mainHoop=mesh(turn,new T.TorusGeometry(radius,.055,14,80),silver);
mesh(turn,new T.TorusGeometry(radius-.044,.012,6,80),'#243f5a');
for(let j=0;j<4;j++){
  const band=group(turn);band.rotation.z=j*Math.PI/2;
  mesh(band,new T.TorusGeometry(radius,.068,10,7,.26),goldMetal);
  mesh(band,new T.TorusGeometry(radius,.071,10,3,.1),'#cb311a').rotation.z=.08;
}
function rod(parent,pts,width,c){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),24,width,8,false),c);
}
rod(guide,[[-.13,-.16,.61],[-.15,-.14,.777],[0,-.088,.862],[.156,-.05,.75],[.174,.02,.574]],.031,silver);
rod(guide,[[.151,-.056,.772],[.373,-.017,1.21],[1.12,.21,2.52],[1.65,.35,3.5]],.043,silver);
rod(guide,[[.791,.103,1.94],[1.65,.35,3.5],[2.05,.38,4.34]],.068,'#86271a');
const knot=group(guide,.44,.01,1.3);
for(const s of [-1,1])mesh(knot,bulb,'#ee261a',.05*s,0,0,.079,.078,.076);
mesh(knot,bulb,goldMetal,0,-.096,0,.059,.054,.057);
for(let j=-3;j<=3;j++)rod(knot,[[0,-.12,0],[j*.022,-.18,.15],[j*.03,-.29,.41+j*.015]],.016,'#e92b0c');
const trail=[];
for(let i=0;i<20;i++)trail.push(mesh(scene,cube,i%2?fire:new T.MeshBasicMaterial({color:0xff7226})));
function make(type){
  const root=group(scene);
  if(type==='coin'){
    const body=new T.Shape();
    body.absarc(0,0,.304,0,Math.PI*2,false);
    const hole=new T.Path();hole.moveTo(-.102,-.102);hole.lineTo(-.102,.102);hole.lineTo(.102,.102);hole.lineTo(.102,-.102);hole.closePath();body.holes.push(hole);
    mesh(root,new T.ExtrudeGeometry(body,{depth:.056,bevelThickness:.012,bevelSize:.012,bevelSegments:1}),goldMetal);
    mesh(root,new T.TorusGeometry(.28,.024,6,24),fire,0,0,.06);
  }else if(type==='crate'){
    mesh(root,new T.PlaneGeometry(2.5,2.32),shadow.material.clone(),0,.02,0).rotation.x=-Math.PI/2;
    mesh(root,cube,'#a44125',0,.82,0,1.53,1.64,1.31);
    for(const s of [-1,1]){
      mesh(root,cube,'#ffbb54',0,.82+s*.7,0,1.62,.133,1.4);
      mesh(root,cube,'#ffdc7b',s*.659,.83,.67,.117,1.44,.112);
      mesh(root,cube,'#ffde8d',0,.826,.721,.151,1.32,.063).rotation.z=s*.79;
    }
  }else{
    mesh(root,cube,'#dc351b',0,.33,0,7.36,.43,.34);
    for(let j=-7;j<=7;j++)mesh(root,cube,'#ffdc77',j*.476,.334,.19,.199,.458,.064).rotation.z=-.42;
    for(const s of [-1,1])mesh(root,cube,'#46323b',s*3.51,.342,0,.143,.678,.545);
  }
  return root;
}
const pool={coin:[],crate:[],bar:[]};
function items(r,t){
  const counts={coin:0,crate:0,bar:0};
  for(const o of r.objects){
    if(o.done||o.z-r.distance>57)continue;
    const n=counts[o.type]++,list=pool[o.type];
    const item=list[n]??(list[n]=make(o.type));
    item.visible=true;item.position.set(o.lane*spacing,0,r.distance-o.z);
    if(o.type==='coin'){
      item.rotation.y=.59*Math.sin(t*3+o.z*.18);
      item.position.y=.845+Math.sin(t*5+o.z)*.098;
    }
  }
  for(const type in pool)for(let n=counts[type];n<pool[type].length;n++)pool[type][n].visible=false;
}
let aspect;
function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;aspect=w/h;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2200000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=aspect;camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
export function draw(r,t){
  const fast=r.boost>0,shake=calm.matches?0:r.shake;
  // The 48 m cycle contains the gate, awnings, tiled eaves and strings of lanterns.
  street.position.z=r.distance%48;
  road.offset.y=r.distance/8;
  items(r,t);
  guide.position.set(r.x,r.y+radius+.056,0);
  guide.rotation.z=r.tilt+shake*.22*Math.sin(t*42);
  ring.rotation.y=Math.PI/2-.19;
  turn.rotation.z=r.spin;
  mainHoop.material=fast?fire:silver;
  knot.rotation.x=Math.sin(t*19)*.25;knot.rotation.y=r.tilt*1.9+Math.cos(t*16)*.21;
  shadow.position.x=r.x;shadow.material.opacity=1-r.y*.39;
  for(const [i,s] of trail.entries()){
    const p=(t*(fast?2.5:3.9)+i*.173)%1;
    s.visible=!calm.matches&&!r.y&&(fast||i<6||r.shake>.1);
    s.position.set(r.x+p*(Math.sin(i*2.79)*(fast?.72:.38)-r.tilt*1.7),.07+Math.sin(Math.PI*p)*(fast?.81:.24),p*(fast?2.41:1.18));
    s.scale.set(.032*(1-p),.03*(1-p),.13*(1-p));s.rotation.y=Math.sin(i)*.65;
  }
  const vertical=limit(1-aspect,0,.64);
  camera.fov=53+vertical*19+(fast&&!calm.matches?6:0);
  camera.updateProjectionMatrix();
  camera.position.set(r.x*(.62+vertical*.39)+.56-vertical*.63,2.7+vertical*1.36+r.y*.21,4.02+vertical*2.98);
  camera.lookAt(r.x*.67,.78,-4.27-vertical*1.42);
  camera.rotation.z=calm.matches?0:r.tilt*.108+shake*.032*Math.sin(t*82);
  renderer.render(scene,camera);
}
