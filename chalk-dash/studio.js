import * as T from '../vendor/three.module.min.js';

const get = id => document.getElementById(id);
const canvas = get('stage');
const scene = new T.Scene();
scene.background = new T.Color('#e8ceaa');
scene.fog = new T.Fog('#e8ceaa', 31, 56);
const renderer = new T.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(42, 1, .1, 60);
const hemi = new T.HemisphereLight('#fff0ce','#8b6753', 2.1);
scene.add(hemi);
const sun = new T.DirectionalLight('#ffdc99', 2.4);
sun.position.set(-4,9,6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8});
sun.shadow.normalBias = .03;
scene.add(sun);

const mat = color => new T.MeshStandardMaterial({color,roughness:.8});
const wood = mat('#995733'), trim = mat('#5c3424'), cream = mat('#f0d9ad');
const clay = mat('#bd493a'), blue = mat('#2c659c'), white = mat('#fff8e5');
const navy = mat('#243e5d'), hair = mat('#222c30'), skin = mat('#e6a57e');
const flooring = ['#b7764f','#c08556','#b07147','#bc8257','#c48b5d'].map(mat);
function mesh(geometry, material, x,y,z,parent=scene) {
  const m = new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function box(w,h,d,material,x,y,z,parent) {return mesh(new T.BoxGeometry(w,h,d),material,x,y,z,parent);}
function ball(w,h,d,material,x,y,z,parent) {
  const m = mesh(new T.SphereGeometry(1,20,12),material,x,y,z,parent);
  m.scale.set(w,h,d);
  return m;
}
for(let row=0;row<27;row++){
  for(let col=0;col<14;col++) box(.89,.13,.79,flooring[(row*11+col*13)%5],(col-6.5)*.9,-.08,row*.8-6);
}
box(13,12,.25,cream,0,6,-5.5);
box(13,1,.09,wood,0,.5,-5.32);
box(13,.17,.3,trim,0,1,-5.29);
box(12.7,.22,.32,trim,0,5.7,-5.26);
for(const x of [-5.65,5.65]){
  box(.23,12,.35,trim,x,6,-5.28);
  for(const dx of [-.46,0,.46]) for(let y=2;y<5.5;y+=.55) {
    box(.41,.49,.06,new T.MeshBasicMaterial({color:y>3.2?'#fdf0c8':'#e8b883'}),x+dx*.8,y,-5.31);
  }
}
box(8.7,3.95,.2,trim,0,3.36,-5.23);
box(8.5,3.73,.16,wood,0,3.36,-5.09);
box(8.27,.12,.48,wood,0,1.49,-4.98);
for(const [x,color] of [[.4,white],[.12,clay],[.66,cream]]) box(.18,.072,.07,color,x,1.59,-4.82);

const art = document.createElement('canvas');
art.width=1500; art.height=660;
const ctx=art.getContext('2d');
const green=ctx.createLinearGradient(0,0,0,660);
green.addColorStop(0,'#214f48'); green.addColorStop(1,'#153731');
ctx.fillStyle=green;ctx.fillRect(0,0,1500,660);
let seed=92;
function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;}
for(let i=0;i<16000;i++) {
  ctx.fillStyle=i%2?'#b8c6a909':'#00000009';
  ctx.fillRect(noise()*1500,noise()*660,2+noise()*21,1+noise()*5);
}
function peaks(points,color,bottom) {
  ctx.beginPath();ctx.moveTo(0,bottom);
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.lineTo(1500,bottom);ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
ctx.fillStyle='#df936b';ctx.beginPath();ctx.arc(1205,178,52,0,Math.PI*2);ctx.fill();
peaks([[0,490],[95,388],[190,422],[360,220],[398,243],[467,292],[521,281],[635,409],[786,430],[1003,276],[1080,341],[1120,325],[1230,438],[1360,385],[1500,478]],'#557c70',580);
peaks([[0,512],[122,462],[224,500],[416,316],[475,356],[520,341],[641,459],[802,510],[968,395],[1045,446],[1195,480],[1345,459],[1500,529]],'#3b685b',610);
peaks([[0,545],[110,514],[221,525],[400,454],[477,485],[568,465],[694,539],[857,551],[1033,495],[1209,519],[1500,549]],'#2b574e',660);
ctx.strokeStyle='#d5dacf68';ctx.lineCap='round';ctx.lineWidth=3;
for(let i=0;i<95;i++){
  const x=noise()*1400,y=525+noise()*100;
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+21,y-3,x+35+noise()*65,y);ctx.stroke();
}
for (const [x,y] of [[408,286],[448,294],[485,267],[1150,228],[1176,214]]) {
  ctx.beginPath();ctx.moveTo(x-12,y);ctx.quadraticCurveTo(x-6,y-4,x,y+2);
  ctx.quadraticCurveTo(x+6,y-5,x+12,y-3);ctx.stroke();
}
ctx.fillStyle='#f0dfac';ctx.font='52px KaiTi, serif';
for(const [i,char] of Array.from('山水入画').entries())ctx.fillText(char,1308,157+i*59);
ctx.fillStyle='#b85b46';ctx.fillRect(1315,355,34,34);
ctx.fillStyle='#f5d8a3';ctx.font='24px KaiTi, serif';ctx.fillText('课',1320,381);
const texture=new T.CanvasTexture(art);
texture.colorSpace=T.SRGBColorSpace;
mesh(new T.PlaneGeometry(8.25,3.55),new T.MeshBasicMaterial({map:texture}),0,3.36,-4.992);

function desk(x,z) {
  box(1.31,.16,.68,wood,x,.94,z);
  box(1.16,.24,.53,trim,x,.74,z);
  for(const dx of [-.48,.48])for(const dz of [-.23,.23])box(.12,.75,.12,wood,x+dx,.38,z+dz);
  box(.4,.052,.28,cream,x-.18,1.05,z-.04).rotation.y=.14;
  box(.25,.055,.2,clay,x+.36,1.05,z+.1).rotation.y=-.17;
}
for(const x of [-4.55,4.55]) for(const z of [-2.65,-.87,1.1]) desk(x,z);
const mark = new T.MeshBasicMaterial({color:'#ead29b',transparent:true,opacity:.65});
for(let i=-6;i<=6;i++)box(.23,.013,.035,mark,i*.6,.004,2.05);

const student=new T.Group();
scene.add(student);
student.position.z=1.53;
const torso=ball(.32,.38,.215,blue,0,.73,0,student);
box(.43,.19,.34,white,0,.9,.015,student);
box(.041,.47,.02,white,0,.68,.212,student);
for(const side of [-1,1]){
  const collar=box(.19,.09,.038,white,side*.09,.924,.225,student);
  collar.rotation.z=side*.35;
}
ball(.069,.065,.042,clay,0,.858,.231,student);
const tail=box(.094,.256,.028,clay,.06,.747,.229,student);
tail.rotation.z=.45;
const arms=[], legs=[];
for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.3,.87,0);student.add(arm);
  ball(.108,.255,.102,blue,side*.047,-.15,.013,arm);
  ball(.074,.082,.077,skin,side*.088,-.35,.021,arm);
  arm.rotation.z=side*.16;arms.push(arm);
  const leg=new T.Group(); leg.position.set(side*.147,.49,0);student.add(leg);
  ball(.118,.24,.113,navy,0,-.167,0,leg);
  ball(.119,.075,.18,white,0,-.407,.066,leg);
  legs.push(leg);
}
const head=new T.Group();head.position.y=1.197;student.add(head);
ball(.254,.263,.228,skin,0,0,0,head);
ball(.268,.159,.232,hair,0,.17,-.028,head);
ball(.262,.203,.164,hair,0,.071,-.099,head);
for(const side of [-1,1]){
  ball(.067,.082,.051,skin,side*.246,-.015,0,head);
  ball(.03,.045,.018,hair,side*.092,.012,.214,head);
  ball(.036,.019,.012,mat('#cb765d'),side*.142,-.069,.199,head);
}
ball(.041,.015,.018,trim,0,-.084,.216,head);
ball(.107,.07,.052,hair,-.125,.167,.193,head).rotation.z=.48;
const shield = mesh(new T.SphereGeometry(.87,24,16),new T.MeshBasicMaterial({color:'#88ddfe',wireframe:true,transparent:true,opacity:.19}),0,.84,0,student);
shield.visible=false;

const ringGeometry=new T.RingGeometry(.78,1,42);
const diskGeometry=new T.CircleGeometry(1,42);
const chalkGeometry=new T.CylinderGeometry(.065,.065,.54,12);
const dustGeo=new T.SphereGeometry(.04,6,5);
export {renderer,scene,camera,student,arms,legs,head,shield,mesh,ringGeometry,diskGeometry,chalkGeometry,dustGeo,white,get,canvas};
