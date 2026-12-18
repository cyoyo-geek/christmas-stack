import * as T from '../vendor/three.module.min.js';

const palette=new Map(), sphere=new T.SphereGeometry(1,28,20);
export function paint(c) {
  if(typeof c!=='string')return c;
  if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial({color:c,roughness:.72}));
  return palette.get(c);
}
export function add(parent,geo,color,x=0,y=0,z=0){
  const m=new T.Mesh(geo,paint(color));
  m.position.set(x,y,z); parent.add(m);
  return m;
}
export function group(p,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;
}
export function ball(p,c,x,y,z,w,h=w,d=w){
  const m=add(p,sphere,c,x,y,z);m.scale.set(w,h,d);return m;
}
export function box(p,c,x,y,z,w,h,d){return add(p,new T.BoxGeometry(w,h,d),c,x,y,z)}
export function cord(p,c,r,coords){
  const line=new T.CatmullRomCurve3(coords.map(v=>new T.Vector3(...v)));
  return add(p,new T.TubeGeometry(line,12,r,7,false),c);
}
const ink='#251931', brow='#40202a', skin='#ffb389', peach='#eb7051', navy='#034191', blue='#1960d9', red='#ed2426', milk='#fff5db';
const glint=new T.MeshBasicMaterial({color:'#fffbea'});
// Curved tapered locks are swept from the crown, with a point that follows the fringe.
function lock(p,c,start,mid,tip,w,h){
  const curve=new T.QuadraticBezierCurve3(...[start,mid,tip].map(t=>new T.Vector3(...t)));
  const points=[],faces=[];
  for(let i=0;i<=12;i++){
    const f=i/12, center=curve.getPoint(f);
    const t=curve.getTangent(f), right=new T.Vector3().crossVectors(t,new T.Vector3(0,0,1)).normalize();
    const normal=new T.Vector3().crossVectors(t,right);
    const size=.018+Math.pow(Math.sin(Math.PI*Math.pow(f,1.35)),.75);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      points.push(...center.clone().addScaledVector(right,w*Math.cos(a)*size).addScaledVector(normal,h*Math.sin(a)*size).toArray());
      if(i>0){const k=(i-1)*12+j,l=(i-1)*12+(j+1)%12;faces.push(k,l,k+12,l,l+12,k+12)}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(faces);geo.computeVertexNormals();
  return add(p,geo,c);
}
function eye(p,s,x,y,z,cat=false){
  const g=group(p,x*s,y,z);g.rotation.y=s*.27;
  const lid=group(g);
  ball(lid,brow,0,.026,0,.137,.181,.062);
  ball(lid,milk,0,0,.009,.137,.176,.062);
  const pupil=group(lid);
  ball(pupil,ink,0,.004,.048,.111,.154,.057);
  ball(pupil,cat?'#397467':'#935034',0,-.029,.065,.097,.121,.049);
  ball(pupil,ink,0,.028,.081,.08,.108,.043);
  ball(pupil,glint,-.037,.075,.121,.035);
  ball(pupil,glint,.049,-.046,.115,.016);
  return {pupil,lid};
}
function ears(head,s){
  ball(head,skin,s*.715,-.094,-.022,.15,.174,.108);
  ball(head,'#d66950',s*.756,-.092,.057,.071,.094,.048);
  ball(head,skin,s*.733,-.138,.079,.058,.044,.027);
}
export function createPupil(parent) {
  const body=group(parent),torso=group(body),head=group(torso,0,1.26,.02);
  const arms=[],eyes=[],brows=[];
  for(const side of [-1,1]){
    const leg=group(body,side*.208,-.20,.06);
    ball(leg,navy,0,-.355,.016,.232,.58,.23);
    cord(leg,milk,.022,[[side*.198,.056,.04],[side*.226,-.36,.01],[side*.164,-.73,.05]]);
    ball(leg,milk,0,-.86,.108,.204,.151,.31);
  }
  ball(torso,blue,0,.24,0,.49,.68,.32);
  ball(torso,milk,0,.43,.098,.47,.408,.268);
  ball(torso,navy,0,-.06,-.06,.47,.49,.317);
  ball(torso,skin,0,.778,0,.21,.25,.207);
  // Ribbed school collar, folded neckerchief and a fabric hood.
  ball(torso,milk,0,.58,-.187,.522,.28,.276);
  ball(torso,blue,0,.642,-.25,.463,.177,.219);
  ball(torso,red,0,.664,-.225,.434,.16,.251);
  for (const s of [-1,1]){
    const arm=group(torso,s*.424,.51,.01);
    ball(arm,blue,0,-.16,0,.191,.344,.189);
    cord(arm,milk,.035,[[s*.121,.05,-.013],[s*.18,-.135,0],[s*.114,-.397,.006]]);
    const elbow=group(arm,0,-.397,.018);
    ball(elbow,navy,0,-.144,0,.158,.298,.15);
    ball(elbow,milk,0,-.31,0,.15,.067,.144);
    ball(elbow,skin,0,-.428,.04,.15,.159,.149);
    ball(elbow,skin,-s*.093,-.398,.136,.081,.104,.074);
    arms.push({arm,elbow,s});
    cord(torso,red,.074,[[s*.31,.741,.148],[s*.206,.616,.291],[0,.498,.359]]);
    cord(torso,milk,.02,[[0,.235,-.357],[s*.212,.221,-.319],[s*.365,.246,-.254]]);
    ears(head,s);
  }
  ball(torso,'#b51127',0,.51,.373,.106,.088,.076);
  lock(torso,red,[0,.6,.42],[-.035,.377,.437],[-.163,.091,.371],.077,.022);
  lock(torso,red,[0,.55,.435],[.11,.426,.434],[.19,.242,.403],.073,.028);
  const scarf=group(torso,0,.595,-.424);
  lock(scarf,red,[0,.066,0],[-.16,-.13,-.096],[-.36,-.47,-.072],.129,.044);
  lock(scarf,'#ff382c',[0,.071,0],[.067,-.157,-.148],[.155,-.40,-.106],.114,.041);
  ball(scarf,red,0,0,0,.113,.095,.087);
  const face=ball(head,skin,0,.035,0,.752,.686,.631);
  for(const s of [-1,1]){
    eyes.push(eye(head,s,.264,-.052,.578));
    brows.push(cord(head,brow,.03,[[s*.133,.165,.603],[s*.257,.231,.561],[s*.402,.226,.495]]));
    const blush=ball(head,'#ff856c',s*.418,-.201,.483,.124,.054,.027);
    blush.rotation.y=s*.56;blush.rotation.x=.26;
    for(let k=0;k<3;k++)ball(head,'#c85438',s*(.394+k*.042),-.18-(k%2)*.026,.526-k*.028,.012);
  }
  ball(head,'#ff9461',0,-.179,.61,.056,.046,.044);
  const mouth=group(head,0,-.329,.54);mouth.rotation.x=.52;
  ball(mouth,'#591c29',0,0,0,.116,.081,.022);
  ball(mouth,'#fb6b68',0,-.033,.015,.073,.036,.013);
  ball(mouth,milk,0,.046,.014,.088,.022,.011);
  const hair=group(head);
  ball(hair,ink,0,.225,-.196,.792,.717,.666);
  ball(hair,'#2b1f36',0,.45,-.015,.784,.519,.672);
  for(const s of [-1,1]){
    ball(hair,ink,s*.649,.21,.052,.158,.381,.396).rotation.z=s*.16;
    lock(hair,ink,[s*.53,.72,.27],[s*.735,.44,.32],[s*.665,-.099,.325],.135,.124);
    lock(hair,'#35233d',[s*.23,.78,-.212],[s*.74,.585,-.482],[s*.697,.027,-.495],.186,.135);
    lock(hair,'#25192f',[s*.61,.344,-.412],[s*.84,.182,-.46],[s*.86,.23,-.38],.081,.104);
  }
  for (const [i,x] of [-.54,-.33,-.106,.127,.373,.59].entries()){
    const z=.724-x*x*.59;
    lock(hair,i%2?'#33233c':'#2e2037',[x*.3+.14,.892,.25],[x,.65,z+.14],[x-.095,.263+(i%3)*.078,z-.06],.189,.126);
  }
  for(let i=-2;i<=2;i++){
    const x=i*.233;
    lock(hair,i%2?'#32213d':'#281b33',[x*.5+.12,.832,-.35],[x+.158,.56,-.93+x*x*.43],[x-.08,-.19+.48*x*x,-.802+x*x*.61],.243,.09);
  }
  lock(hair,'#37293a',[.18,.839,-.17],[.35,1.241,-.18],[.533,1.038,-.13],.078,.057);
  lock(hair,'#302139',[.29,.861,-.04],[.059,1.128,-.087],[-.07,1.054,-.036],.075,.063);
  const shine=ball(hair,'#62445a',-.345,.73,.478,.164,.029,.037);shine.rotation.z=.39;
  ball(hair,'#704d5d',-.52,.628,.431,.045,.028,.023);
  const shield=add(body,new T.SphereGeometry(1.2,28,22),new T.MeshBasicMaterial({color:0x57fbfb,transparent:true,opacity:.16,depthWrite:false}),0,1.02,0);
  shield.visible=false;
  const rim=add(body,new T.TorusGeometry(1.17,.022,6,52),new T.MeshBasicMaterial({color:0xa4fcff}),0,1.02,0);
  function pose(t,turn,lean,duck,hit,showShield,ready) {
    const blink=(Math.sin(t*2.8+2)>.977 || hit>.55);
    for(const e of eyes){e.lid.scale.y=blink?.08:1;e.pupil.position.x=.027*Math.sin(t*1.72)}
    mouth.scale.y=1+Math.sin(t*3)*.15;
    head.rotation.x=duck*.44-.092+Math.sin(t*2.4)*.028;
    head.rotation.y=ready ? -.14+.19*Math.sin(t*1.56) : -.40*lean;
    torso.rotation.y=turn;
    torso.rotation.z=ready?-.075+Math.sin(t*2.4)*.043:lean*.32;
    head.rotation.z=ready?-.066-.04*Math.sin(t*2.2):lean*.065;
    scarf.rotation.z=lean*.81+Math.sin(t*6)*.15;
    for(const {arm,elbow,s} of arms){
      arm.rotation.set(ready?-.35:-.89-duck*.35,0,s*(ready?.62+Math.sin(t*4+s)*.07:.28+Math.abs(lean)*.27));
      elbow.rotation.x=ready?-1.95:-.57-duck*.44;
    }
    shield.visible=rim.visible=showShield;
    head.position.y=1.26+Math.cos(4*t)*.026-hit*.2;
  }
  return {body,pose,head,face};
}

export function createMaster(parent){
  const root=group(parent), bust=group(root),head=group(bust,0,.65);
  const gold='#fe982a', pumpkin='#c6531c',jade='#004e58';
  ball(bust,jade,0,-.37,0,.601,.91,.372);
  ball(bust,'#0a3443',0,.094,.137,.481,.262,.334);
  ball(bust,milk,0,.028,.17,.411,.298,.322);
  cord(bust,red,.064,[[-.22,.199,.448],[0,.025,.528],[.228,.19,.444]]);
  ball(bust,'#ffad2f',0,-.112,.491,.106);
  ball(head,gold,0,.011,0,.84,.705,.653);
  ball(head,milk,0,-.146,.133,.798,.504,.573);
  const paws=[];
  for(const s of [-1,1]){
    const ear=add(head,new T.ConeGeometry(.344,.652,4),gold,s*.623,.583,0);
    ear.rotation.z=s*-.45;ear.rotation.y=.8;
    const inner=add(head,new T.ConeGeometry(.196,.41,4),'#ed775e',s*.628,.597,.171);
    inner.rotation.copy(ear.rotation);
    const e=eye(head,s,.317,.033,.651,true);e.lid.scale.setScalar(.9);
    const lens=add(head,new T.TorusGeometry(.242,.028,8,36),'#132839',s*.298,.031,.785);
    lens.rotation.y=s*.135;
    cord(head,brow,.034,[[s*.136,.278,.642],[s*.298,.332,.574],[s*.441,.42,.445]]);
    for(let k=0;k<2;k++)cord(head,'#6d3427',.014,[[s*.467,-.175-k*.072,.638],[s*.78,-.149-k*.131,.526],[s*1.003,-.125-k*.204,.403]]);
    ball(head,'#ff9881',s*.522,-.134,.55,.135,.064,.034).rotation.y=s*.52;
    ball(head,pumpkin,s*.142,.548,.36,.058,.135,.059).rotation.z=s*.33;
    const shoulder=group(bust,s*.427,-.074,.002);
    ball(shoulder,jade,0,.228,0,.172,.382,.184);
    ball(shoulder,gold,0,.6,0,.194,.203,.198);
    ball(shoulder,milk,0,.68,.112,.183,.149,.126);
    paws.push(shoulder);
  }
  ball(head,pumpkin,0,.54,.391,.06,.15,.064);
  cord(head,'#132839',.026,[[-.06,.039,.783],[0,.064,.804],[.06,.039,.783]]);
  ball(head,'#532639',0,-.11,.737,.077,.054,.041);
  cord(head,brow,.018,[[-.181,-.218,.679],[-.113,-.243,.708],[0,-.174,.736],[.105,-.243,.71],[.178,-.22,.685]]);
  const cap=group(head,0,.723,-.084);
  ball(cap,'#15364c',0,.016,0,.447,.147,.41);
  box(cap,'#0c3040',0,.128,0,1.102,.079,.91).rotation.y=.3;
  cord(cap,'#ffbd2f',.026,[[0,.185,0],[.59,.17,.24],[.649,-.136,.24]]);
  ball(cap,'#ffab1e',.649,-.134,.24,.069,.14,.069);
  const chalk=add(paws[1],new T.CylinderGeometry(.065,.079,.64,16),milk,.008,.831,.052);
  chalk.rotation.z=-.55;
  function pose(t,power,follow,x,visible) {
    bust.rotation.z=x*-.16+Math.sin(t*3)*.036-power*.26+follow*.35;
    bust.rotation.y=-x*.35;
    bust.position.y=Math.sin(t*4.5)*.063+power*.064-follow*.109;
    head.rotation.x=power*-.17+follow*.34;
    cap.rotation.z=.078+Math.sin(t*3)*.056;
    paws[0].rotation.set(1.53,.15,.93+power*.66);
    paws[1].rotation.set(.7-power*1.61+follow*1.3,0,-1.22+power*.81-follow*.35);
    chalk.visible=visible;
  }
  return {root,pose,chalk};
}
