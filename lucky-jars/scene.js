import * as T from '../vendor/three.module.min.js';

export function buildScene(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setClearColor(0x32101b);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-6, 6, 5, -5, .1, 80);
  camera.position.set(0, 11, 13);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xffdcad, 0x975075, 2.8));
  const sun = new T.DirectionalLight(0xffcd83, 3);
  sun.position.set(-5, 10, 6);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xff7b47, 2);
  rim.position.set(5, 3, -6);
  scene.add(rim);

  const mat = (color, metalness = 0, roughness = .53) => new T.MeshStandardMaterial({color, metalness, roughness});
  const gold = mat(0xf4a427, .54, .28);
  const lacquer = mat(0x902020, .24);
  const red = mat(0xa83221, .25);
  const deep = mat(0x4d1719);
  const ink = mat(0x301310);
  const ivory = mat(0xffda89);
  const jade = mat(0x086355, .18, .27);
  const ochre = mat(0xc4602a, .12);
  const rings = mat(0xca7331, .36);
  const box = (w,h,d) => new T.BoxGeometry(w,h,d);
  const cylinder = (r1,r2,h) => new T.CylinderGeometry(r1,r2,h,32);
  const sphere = new T.SphereGeometry(1,24,14);
  const torus = (r,w) => new T.TorusGeometry(r,w,8,36);
  function mesh(parent, geometry, material, x, y, z) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function horizontal(parent, geometry, material, x,y,z) {
    const ring = mesh(parent,geometry,material,x,y,z);
    ring.rotation.x = -Math.PI / 2;
    return ring;
  }

  mesh(scene, box(24,.23,22), deep, 0,-.93,0);
  const floor = mat(0x632325);
  for (let z=0;z<5;z++) {
    for (let x=-5;x<=5;x++) {
      mesh(scene,box(1.54,.04,.64),floor,x*1.59+(z%2)*.795,-.795,3.85+z*.69);
    }
  }
  mesh(scene, box(9.5,.65,7.3), lacquer,0,-.54,0);
  mesh(scene, box(9.55,.085,7.35), rings,0,-.29,0);
  mesh(scene, box(9.24,.15,7.13), red,0,-.2,0);
  mesh(scene,box(9.2,.04,6.9), deep,0,-.095,0);
  for (let i=0;i<13;i++) {
    mesh(scene, box(9.15,.024,.48), i%2 ? lacquer : red, 0,-.073,(i-6)*.52);
  }
  for (const side of [-1,1]) {
    mesh(scene,box(.08,.025,6.9),gold,side*4.53,-.052,0);
    mesh(scene,box(9.08,.025,.06),gold,0,-.052,side*3.42);
    mesh(scene,cylinder(.15,.23,5.8),lacquer,side*4.35,2.05,-3.18);
    mesh(scene,cylinder(.29,.35,.17),gold,side*4.35,.02,-3.18);
    const lantern = mesh(scene,sphere,red,side*3.87,2.66,-3.05);
    lantern.scale.set(.45,.56,.43);
    for (const y of [2.16,3.16]) mesh(scene,cylinder(.28,.28,.12),gold,side*3.87,y,-3.05);
    mesh(scene,cylinder(.035,.11,.39),gold,side*3.87,1.95,-3.05);
    for (let i=0;i<5;i++){
      const wire = mesh(scene,torus(.49,.009),gold,side*3.87,2.66,-3.05);
      wire.scale.set(.86,1.1,.81);
      wire.rotation.y = i*Math.PI/5;
    }
  }
  mesh(scene,box(9.3,.44,.52),lacquer,0,3.7,-3.2);
  mesh(scene,box(9.25,.06,.55),gold,0,3.93,-3.2);
  mesh(scene,box(9.25,.06,.55),gold,0,3.48,-3.2);
  for(const x of [-3,-2,-1,0,1,2,3]) {
    mesh(scene,box(.18,.18,.05),gold,x,3.7,-2.91).rotation.z = Math.PI/4;
  }
  for(let i=-7;i<=7;i++) {
    mesh(scene,box(.04,2.9,.10),lacquer,i*.51,1.5,-3.52);
  }

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = labelCanvas.height = 128;
  const ctx = labelCanvas.getContext('2d');
  ctx.fillStyle = '#38110e';
  ctx.font = 'bold 106px KaiTi, STKaiti, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福',64,69);
  const labelTexture = new T.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = T.SRGBColorSpace;
  const label = new T.MeshBasicMaterial({map:labelTexture,transparent:true,depthWrite:false});
  const jarBody = new T.LatheGeometry([
    [.08,0],[.42,0],[.59,.12],[.70,.30],[.78,.52],[.79,.73],[.73,.94],
    [.63,1.10],[.53,1.20],[.52,1.30],[.60,1.33],[.60,1.43],[.51,1.45],
    [.46,1.38],[.45,1.26],[.42,1.22]
  ].map(([r,y])=>new T.Vector2(r,y)),48);

  function makeJar(cold) {
    const group = new T.Group();
    const glaze = cold ? jade : ochre;
    mesh(group,jarBody,glaze,0,0,0);
    horizontal(group,torus(.555,.043),gold,0,1.39,0);
    horizontal(group,torus(.44,.032),gold,0,.07,0);
    mesh(group,cylinder(.44,.46,.025),ink,0,1.36,0);
    for(const side of [-1,1]) {
      const eye = mesh(group,sphere,ink,side*.27,.91,.679);
      eye.scale.set(.068,.095,.036);
      const shine = mesh(group,sphere,ivory,side*.27-.016,.942,.706);
      shine.scale.setScalar(.021);
      const blush = mesh(group,sphere,cold ? ivory : lacquer,side*.44,.77,.668);
      blush.scale.set(.092,.044,.024);
      const coin = mesh(group,torus(.095,.024),gold,side*.58,.52,.51);
      coin.rotation.y = side*.50;
      mesh(group,box(.06,.06,.024),gold,side*.58,.52,.527).rotation.z = .785;
    }
    mesh(group,new T.TorusGeometry(.13,.022,8,18,Math.PI),ink,0,.84,.786).rotation.z = cold ? 0 : Math.PI;
    const seal = mesh(group,box(.4,.4,.04),cold ? jade : gold,0,.40,.705);
    seal.rotation.z = Math.PI/4;
    if(!cold) mesh(group,new T.PlaneGeometry(.39,.39),label,0,.40,.729);
    else mesh(group,box(.18,.05,.04),ivory,0,.40,.738);
    return group;
  }

  const slots = Array.from({length:9},(_,i)=>{
    const x = (i%3-1)*2.66;
    const z = (Math.floor(i/3)-1)*2.20;
    const plinth = mesh(scene,cylinder(.94,1.0,.29),lacquer,x,.09,z);
    mesh(scene,cylinder(.91,.94,.055),rings,x,.246,z);
    horizontal(scene,torus(.83,.026),gold,x,.285,z);
    horizontal(scene,new T.CircleGeometry(.78,32),deep,x,.28,z);
    const jars = [makeJar(false),makeJar(true)];
    jars.forEach(jar=>{
      jar.position.set(x,.29,z);
      jar.visible = false;
      scene.add(jar);
    });
    return {x,z,jars,plinth};
  });
  const hammer = new T.Group();
  const handle = mesh(hammer,cylinder(.079,.087,1.42),ochre,0,-.55,0);
  const head = mesh(hammer,cylinder(.24,.24,.72),deep,0,.16,0);
  head.rotation.z = Math.PI/2;
  for (const side of [-1,1]) mesh(hammer,cylinder(.27,.27,.10),gold,side*.31,.16,0).rotation.z = Math.PI/2;
  hammer.visible = false;
  scene.add(hammer);

  const particles = [];
  for(let i=0;i<45;i++){
    const coin = i%3===0;
    const chip = mesh(scene,coin ? cylinder(.11,.11,.044) : new T.TetrahedronGeometry(.15),coin ? gold : ochre,0,0,0);
    chip.visible = false;
    particles.push({chip,v:new T.Vector3(),born:-2000});
  }
  let hitAt = -2000;
  let center = slots[4];

  function burst(slot,cold,time) {
    center = slot;
    hitAt = time;
    const free = particles.filter(({chip})=>!chip.visible).slice(0,cold ? 9 : 14);
    for(const particle of free) {
      particle.chip.material = cold ? jade : particle.chip.geometry.type==='CylinderGeometry' ? gold : ochre;
      particle.chip.position.set(slot.x,.95,slot.z);
      particle.v.set((Math.random()-.5)*5,2+Math.random()*3,(Math.random()-.5)*4);
      particle.born = time;
      particle.chip.visible = true;
    }
  }

  function frame(time,delta) {
    const strike = (time-hitAt)/300;
    hammer.visible = strike >= 0 && strike < 1;
    if(hammer.visible) {
      hammer.position.set(center.x+.33,1.58+Math.abs(strike-.45)*1.6,center.z+.28);
      hammer.rotation.set(-.6+strike,0,-1.5+strike*1.8);
    }
    const dt = delta/1000;
    for(const {chip,v,born} of particles) {
      if(!chip.visible) continue;
      const age = (time-born)/800;
      chip.visible = age<1;
      chip.position.addScaledVector(v,dt);
      v.y -= dt*8;
      chip.rotation.x += dt*4;
      chip.rotation.z += dt*3;
      chip.scale.setScalar(Math.max(.01,1-age*.9));
    }
    renderer.render(scene,camera);
  }

  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    const halfW = Math.max(4.35, Math.min(7.7,w/h*5));
    const halfH = halfW*h/w;
    Object.assign(camera,{left:-halfW,right:halfW,top:halfH,bottom:-halfH});
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  }

  function project(x,y,z) {
    const p = new T.Vector3(x,y,z).project(camera);
    return {x:(p.x+1)/2*host.clientWidth,y:(1-p.y)/2*host.clientHeight};
  }

  function resetEffects() {
    hitAt = -2000;
    hammer.visible = false;
    particles.forEach(({chip})=>{ chip.visible = false; });
  }

  return {slots,frame,burst,layout,project,resetEffects};
}
