import * as T from '../vendor/three.module.min.js';

const tau = Math.PI * 2;
export function buildScene(host) {
  const renderer = new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(39,1,.1,60);
  camera.position.z = 20;
  scene.add(new T.HemisphereLight(0xffead2,0x76234b,2.2));
  const light = new T.DirectionalLight(0xffda98,3.6);
  light.position.set(-6,8,12);
  scene.add(light);
  const edgeLight = new T.DirectionalLight(0xff6f48,3.4);
  edgeLight.position.set(8,2,-5);
  scene.add(edgeLight);

  const mat = (color,metalness=0,roughness=.48) => new T.MeshStandardMaterial({color,metalness,roughness});
  const gold = mat(0xffbb44,.65,.27);
  const pale = mat(0xffe18f,.42,.24);
  const dark = mat(0x491222,.14);
  const lacquer = mat(0x9a2629,.24);
  const ink = mat(0x33151b);
  const glazes = [mat(0xf94431,.2,.26),mat(0xf8a226,.55,.22),mat(0x168976,.16,.31)];
  const chips = glazes.map(glaze => new T.MeshStandardMaterial({color:glaze.color,flatShading:true,metalness:.18,roughness:.55}));
  const cube = new T.BoxGeometry(1,1,1);
  const sphere = new T.SphereGeometry(1,20,12);
  const ring = (r,w) => new T.TorusGeometry(r,w,7,30);
  const cyl = (r1,r2,h) => new T.CylinderGeometry(r1,r2,h,24);
  function mesh(parent,shape,material,x=0,y=0,z=0) {
    const obj = new T.Mesh(shape,material);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function box(g,material,x,y,z,w,h,d) {
    const obj = mesh(g,cube,material,x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function group(parent=scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function horizontal(g,geometry,material,x,y,z) {
    const m = mesh(g,geometry,material,x,y,z);
    m.rotation.x = -Math.PI/2;
    return m;
  }

  function lantern(size) {
    const g = group();
    const orb = mesh(g,sphere,new T.MeshStandardMaterial({color:0xff381d,emissive:0x9a1f03,emissiveIntensity:.85,roughness:.44}));
    orb.scale.set(.69,.8,.63);
    const band = ring(.73,.019);
    for(let i=0;i<6;i++) {
      const m=mesh(g,band,pale);
      m.scale.set(.92,1.08,1);
      m.rotation.y=i*Math.PI/6;
    }
    for(const y of [-.74,.74]) mesh(g,cyl(.30,.30,.14),gold,0,y);
    mesh(g,cyl(.04,.12,.48),gold,0,-1.03);
    g.scale.setScalar(size);
    return g;
  }
  const lanterns = Array.from({length:8},(_,i)=>lantern(i<2?1:.58));
  const pillars = Array.from({length:2},()=> {
    const g = group();
    box(g,lacquer,0,0,0,.22,1,.25);
    box(g,gold,-.075,0,.137,.035,1,.025);
    box(g,dark,0,0,-.12,.35,1,.1);
    return g;
  });
  const eaves = group();
  box(eaves,dark,0,0,0,1,.44,.35);
  box(eaves,lacquer,0,-.22,.09,1,.19,.28);
  box(eaves,gold,0,-.31,.23,1,.035,.02);
  for(let i=0;i<34;i++){
    const m = box(eaves,i%2?lacquer:dark,(i-16.5)/34,.18,.19,.021,.33,.45);
    m.rotation.x = .40;
  }
  const shelves = Array.from({length:3},()=>{
    const g=group();
    const top=box(g,lacquer,0,0,0,1,.14,2.26);
    const fascia=box(g,dark,0,-.22,1.02,1,.35,.27);
    const inlay=box(g,gold,0,-.08,1.168,1,.035,.025);
    const lower=box(g,gold,0,-.39,1.168,1,.035,.025);
    const diamonds=Array.from({length:15},()=>{
      const m=box(g,gold,0,-.23,1.17,.10,.10,.023);
      m.rotation.z=Math.PI/4;
      return m;
    });
    return {g,top,fascia,inlay,lower,diamonds};
  });

  function seal(char,color,inkColor) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const c=canvas.getContext('2d');
    c.translate(64,64);
    c.rotate(Math.PI/4);
    c.fillStyle=color;
    c.fillRect(-39,-39,78,78);
    c.strokeStyle=inkColor;
    c.lineWidth=2;
    c.strokeRect(-34,-34,68,68);
    c.rotate(-Math.PI/4);
    c.fillStyle=inkColor;
    c.font='bold 67px KaiTi, STKaiti, serif';
    c.textAlign='center';
    c.textBaseline='middle';
    c.fillText(char,0,3);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  }
  const seals=[seal('福','#ffc56c','#7a251c'),seal('财','#8b3019','#ffedaa'),seal('止','#b8ebce','#215245')];
  const profile=[[.05,0],[.47,0],[.61,.13],[.75,.38],[.81,.71],[.79,.91],[.69,1.12],[.51,1.28],[.51,1.39],[.61,1.41],[.62,1.50],[.56,1.54],[.48,1.5],[.44,1.36],[.41,1.25]];
  const body=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),34);
  const lip=ring(.58,.036), foot=ring(.49,.029), belly=ring(.786,.018);
  const eyeShape=new T.SphereGeometry(1,10,7);
  const sealShape=new T.PlaneGeometry(.86,.86);
  function jar(parent,kind) {
    const g=group(parent);
    mesh(g,body,glazes[kind]);
    horizontal(g,lip,kind===2?pale:gold,0,1.49,0);
    horizontal(g,foot,gold,0,.075,0);
    horizontal(g,belly,kind===2?glazes[2]:gold,0,.88,0);
    mesh(g,cyl(.46,.46,.027),ink,0,1.39);
    mesh(g,sealShape,seals[kind],0,.69,.82);
    for(const side of [-1,1]){
      const curl=mesh(g,ring(.12,.025),kind===2?pale:gold,side*.67,.74,.47);
      curl.rotation.y=side*.66;
      const bud=mesh(g,eyeShape,pale,side*.40,1.09,.59);
      bud.scale.set(.065,.11,.026);
    }
    g.visible=false;
    return g;
  }
  const plinthShape=cyl(.86,.96,.15), plinthRim=ring(.77,.025);
  const slots = Array.from({length:9},(_,i)=>{
    const stand=group();
    stand.rotation.x=.18;
    mesh(stand,plinthShape,dark);
    horizontal(stand,plinthRim,gold,0,.077,0);
    horizontal(stand,new T.CircleGeometry(.76,28),lacquer,0,.079,0);
    const contents=group();
    return {i,stand,contents,jars:[jar(contents,0),jar(contents,1),jar(contents,2)]};
  });

  function mallet(){
    const g=group();
    mesh(g,cyl(.085,.11,1.3),lacquer,0,-.62).rotation.z=-.14;
    mesh(g,cyl(.11,.085,.28),dark,-.08,-1.18).rotation.z=-.14;
    mesh(g,cyl(.31,.31,.75),lacquer,0,.17).rotation.z=Math.PI/2;
    for(const side of [-1,1]){
      mesh(g,cyl(.36,.36,.15),gold,side*.35,.17).rotation.z=Math.PI/2;
      mesh(g,cyl(.28,.34,.039),pale,side*.442,.17).rotation.z=Math.PI/2;
    }
    g.visible=false;
    return {g,born:-1000,at:new T.Vector3(),size:1,side:1};
  }
  const mallets = Array.from({length:5},mallet);
  let nextMallet=0, nextParticle=0, nextFlash=0;
  const shard = new T.TetrahedronGeometry(.18);
  shard.scale(1.2,.40,.88);
  const coin = cyl(.12,.12,.041);
  const particles=Array.from({length:150},(_,i)=>{
    const m=mesh(scene,i%2?coin:shard,gold);
    m.visible=false;
    return {m,v:new T.Vector3(),born:-1000,size:1};
  });
  const flareShape=new T.RingGeometry(.44,.51,40);
  const flashes=Array.from({length:8},()=>{
    const m=mesh(scene,flareShape,new T.MeshBasicMaterial({color:0xffd98b,transparent:true,depthWrite:false}));
    m.visible=false;
    return {m,born:-1000,size:1};
  });

  function position(x,y,z){
    const h=(camera.position.z-z)*Math.tan(T.MathUtils.degToRad(camera.fov)/2);
    return new T.Vector3((x*2-1)*h*camera.aspect,(1-y*2)*h,z);
  }
  const projected=new T.Vector3();
  function project(vector){
    projected.copy(vector).project(camera);
    return {x:(projected.x+1)*host.clientWidth/2,y:(1-projected.y)*host.clientHeight/2};
  }
  function layout(){
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(w,h,false);
    const narrow=w/h<.84;
    const short=h<530 && w>h;
    const spread=narrow?.282:.25;
    const first=short?.35:narrow?.343:.30;
    const gap=short?.183:narrow?.197:.225;
    for (let row=0;row<3;row++){
      const z=(row-1)*3.15;
      const middle=first+row*gap;
      const unit=position(1,.5,z).x;
      const size=Math.min(Math.abs(unit)*.245,(camera.position.z-z)*Math.tan(camera.fov*Math.PI/360)*gap*1.08)*(1+row*.085);
      const shelf=shelves[row];
      const shelfY=position(.5,middle,z).y-.835*size;
      shelf.g.position.set(0,shelfY,z);
      shelf.g.scale.y=Math.max(.62,size);
      for(const item of [shelf.top,shelf.fascia,shelf.inlay,shelf.lower]) item.scale.x=unit*(narrow?1.90:1.76);
      for(let i=0;i<shelf.diamonds.length;i++) shelf.diamonds[i].position.x=(i-7)*unit*.104;
      for(let col=0;col<3;col++){
        const slot=slots[row*3+col];
        const origin=position(.5+(col-1)*spread,middle,z);
        origin.y=shelfY+.12;
        slot.contents.position.copy(origin);
        slot.contents.scale.setScalar(size);
        slot.stand.position.set(origin.x,shelfY+.028,z+.03);
        slot.stand.scale.setScalar(size*1.04);
        slot.size=size;
        slot.center=origin.clone().add(new T.Vector3(0,size*.76,size*.36));
      }
    }
    eaves.position.copy(position(.5,narrow?.203:.174,-5.3));
    eaves.scale.x=position(1,.5,-5.3).x*2.04;
    for(let i=0;i<2;i++){
      const pillar=pillars[i];
      pillar.position.copy(position(i?.988:.012,.49,-5.4));
      pillar.scale.y=position(.5,0,-5.4).y*.67*2;
    }
    for(let i=0;i<lanterns.length;i++){
      const side=i%2?1:-1;
      const order=Math.floor(i/2);
      const x=.5+side*(narrow?[.449,.349,.45,.426][order]:[.434,.357,.469,.414][order]);
      lanterns[i].position.copy(position(x,(narrow?[.253,.226,.475,.67]:[.242,.205,.405,.62])[order],-5.5+order*.76));
      lanterns[i].scale.setScalar((narrow?.78:1)*(order===0?1:.60));
    }
    return slots.map(slot=>{
      const center=project(slot.center);
      const reach=slot.size*.82;
      const edge=project(slot.center.clone().add(new T.Vector3(reach,reach,0)));
      return {x:center.x,y:center.y,width:2*(edge.x-center.x),height:2*(center.y-edge.y)};
    });
  }

  function burst(slot,kind,now,fever){
    const hammer=mallets[nextMallet++%mallets.length];
    hammer.at.copy(slot.center);
    hammer.born=now;
    hammer.size=slot.size;
    hammer.side=slot.i%3===2?-1:1;
    const flash=flashes[nextFlash++%flashes.length];
    flash.born=now;
    flash.size=slot.size;
    flash.m.material.color.set(kind===2?0x95ffe2:0xffdf7a);
    flash.m.position.copy(slot.center).z+=.8;
    const count=kind===2?20:kind===1||fever?48:32;
    for(let i=0;i<count;i++){
      const p=particles[nextParticle++%particles.length], angle=Math.random()*tau, power=.48+Math.random()*1.6;
      p.born=now;
      p.size=slot.size*(.68+Math.random()*.72);
      p.m.material=p.m.geometry===coin && kind!==2?gold:chips[kind];
      p.m.position.copy(slot.center).add(new T.Vector3(Math.cos(angle)*.18,Math.sin(angle)*.18,.17));
      p.v.set(Math.cos(angle)*power*slot.size*3.3,(Math.sin(angle)*power*3.2+2.7)*slot.size,Math.random()*3+.4);
      p.m.rotation.set(angle,angle*.67,angle*1.34);
      p.m.visible=true;
    }
  }
  function frame(clock,dt,wall){
    for(let i=0;i<lanterns.length;i++) lanterns[i].rotation.z=Math.sin(wall*.002+i*1.7)*.09;
    for(const a of mallets){
      const t=(clock-a.born)/275;
      a.g.visible=t>=0 && t<1;
      if(!a.g.visible)continue;
      const strike=t<.22?t/.22:1, recoil=Math.max(0,(t-.22)/.78);
      a.g.position.copy(a.at);
      a.g.position.x+=(.42+recoil*.25)*a.size*a.side;
      a.g.position.y+=(1.0-.95*strike+recoil*.72)*a.size;
      a.g.position.z+=.76;
      a.g.rotation.set(-.22,-.29,(-1.2+1.65*strike-.45*recoil)*a.side);
      a.g.scale.setScalar(a.size*(1-recoil*.31));
    }
    for(const p of particles){
      if(!p.m.visible)continue;
      const age=(clock-p.born)/715;
      p.m.visible=age<1;
      p.v.y-=dt*7.5;
      p.m.position.addScaledVector(p.v,dt);
      p.m.rotation.x+=dt*8;
      p.m.rotation.z+=dt*5;
      p.m.scale.setScalar(p.size*Math.min(1,Math.max(.02,(1-age)*2.8)));
    }
    for(const f of flashes){
      const age=(clock-f.born)/330;
      f.m.visible=age>=0 && age<1;
      if(!f.m.visible)continue;
      f.m.scale.setScalar(f.size*(.7+age*3.6));
      f.m.material.opacity=(1-age)*.85;
    }
    renderer.render(scene,camera);
  }
  function reset(){
    for(const m of [...mallets,...flashes,...particles]){
      m.born=-1000;
      (m.m||m.g).visible=false;
    }
  }

  return {slots,layout,project,burst,frame,reset};
}
