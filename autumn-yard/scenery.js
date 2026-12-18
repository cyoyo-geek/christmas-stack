import * as THREE from '../vendor/three.module.min.js';

const TAU = Math.PI * 2;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const up = v(0, 1, 0);
const box = new THREE.BoxGeometry();
const cylinder = new THREE.CylinderGeometry(.55, 1, 1, 9);
const tube = new THREE.CylinderGeometry(1, 1, 1, 9);
const rock = new THREE.IcosahedronGeometry(1, 1);
const standard = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: .87, ...options });
const leavesMaterial = standard('#ffffff', { side: THREE.DoubleSide });
const stamp = new THREE.Object3D();
const palette = {
  stone: '#625e51', mortar: '#4c4e41', wall: '#d2c2a4',
  roof: '#344c51', roofLight: '#53686a', ridge: '#263d41',
  beam: '#654237', bark: '#634131', soil: '#53533a',
  moss: '#6a754d', jade: '#597057', lantern: '#ad3928',
  brass: '#d5984e', twig: '#9b6c3e',
};

export function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function add(parent, geometry, material, x, y, z, cast = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function scaled(parent, geometry, material, position, scale, cast) {
  const mesh = add(parent, geometry, material, ...position, cast);
  mesh.scale.set(...scale);
  return mesh;
}

function beam(parent, geometry, material, from, to, sx, sz = sx) {
  const direction = to.clone().sub(from);
  const center = from.clone().lerp(to, .5);
  const object = scaled(parent, geometry, material, center.toArray(), [sx, direction.length(), sz]);
  object.quaternion.setFromUnitVectors(up, direction.normalize());
  return object;
}

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  result.anisotropy = 8;
  return result;
}

function slabs(half, depth) {
  const wide = 1024, high = 1024;
  const random = randomFrom(17581);
  const colors = ['#818682','#929892','#8a9289','#89938c','#798781','#9b9f91','#848c83'];
  const map = texture(wide, high, (ctx, w, h) => {
    ctx.fillStyle = '#565d50';
    ctx.fillRect(0, 0, w, h);
    const rows = Math.round(depth * 2 / .78), cols = Math.round(half * 2 / 1.13);
    const tw = w / cols, th = h / rows;
    for (let row = 0; row < rows; row++) {
      for (let column = -1; column <= cols; column++) {
        const x = column * tw + row % 2 * tw * .5 + random() * 3;
        const y = row * th + random() * 2;
        const width = tw - 2, height = th - 1.9;
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.beginPath();
        ctx.moveTo(x + 3, y); ctx.lineTo(x + width - 3, y + .5);
        ctx.lineTo(x + width, y + 3); ctx.lineTo(x + width - 1, y + height - 2);
        ctx.lineTo(x + width - 4, y + height); ctx.lineTo(x + 1, y + height - 1);
        ctx.lineTo(x, y + 4); ctx.closePath(); ctx.fill();
        const vein = ctx.createLinearGradient(x, y, x + width * .7, y + height);
        vein.addColorStop(0, '#eee3be50');
        vein.addColorStop(.45, '#d6cbb509');
        vein.addColorStop(.65, '#63574812');
        vein.addColorStop(1, '#514c3727');
        ctx.fillStyle = vein;
        ctx.fill();
        ctx.strokeStyle = '#eee3c660';
        ctx.beginPath(); ctx.moveTo(x + 3, y + 1.2); ctx.lineTo(x + width - 3, y + 1.4); ctx.stroke();
        if (random() < .2) {
          const stain = ctx.createRadialGradient(x + width*.55, y + 2, 0, x + width*.55, y + 2, width*.6);
          stain.addColorStop(0, '#46503150'); stain.addColorStop(1, '#46503100');
          ctx.fillStyle = stain; ctx.fillRect(x + 2, y + 1, width - 3, height - 2);
        }
        if (random() < .15) {
          ctx.strokeStyle = '#5a53443d';
          ctx.beginPath(); ctx.moveTo(x + width*.7, y); ctx.lineTo(x + width*.63, y + height*.19);
          ctx.lineTo(x + width*.71, y + height*.38); ctx.lineTo(x + width*.68, y + height*.61); ctx.stroke();
        }
      }
    }
    for (let i = 0; i < 67000; i++) {
      ctx.fillStyle = i % 2 ? '#302e1e30' : '#fff7d834';
      ctx.fillRect(random()*w, random()*h, .4+random()*2, .4+random()*1.3);
    }
  });
  const material = standard('#ffffff', { map });
  return material;
}

function plasterMap() {
  return texture(256, 256, (ctx, w, h) => {
    const random = randomFrom(625);
    const tone = ctx.createLinearGradient(0, 0, 0, h);
    tone.addColorStop(0, '#f6ead3');
    tone.addColorStop(.48, '#e7dfc8');
    tone.addColorStop(.9, '#b9ad94');
    tone.addColorStop(1, '#858a70');
    ctx.fillStyle = tone; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10500; i++) {
      ctx.fillStyle = i % 2 ? '#3c392c25' : '#fff9ec55';
      ctx.fillRect(random()*w, random()*h, random()*3, random()*2);
    }
  });
}

function makeLeaf(maple) {
  const s = new THREE.Shape();
  s.moveTo(0, -.25);
  s.lineTo(.021, -.087);
  if (maple) {
    const points = [[.11,-.11],[.14,-.042],[.245,.03],[.15,.063],[.181,.176],[.065,.14],[0,.285],[-.07,.14],[-.184,.177],[-.153,.065],[-.244,.028],[-.132,-.044],[-.104,-.105],[-.02,-.082]];
    for (const [x,y] of points) s.lineTo(x,y);
  } else {
    s.quadraticCurveTo(.055,.015,.223,.111);
    s.quadraticCurveTo(.23,.266,.036,.226);
    s.lineTo(0,.195);
    s.quadraticCurveTo(-.11,.274,-.219,.163);
    s.quadraticCurveTo(-.233,.122,-.187,.093);
    s.quadraticCurveTo(-.043,.013,-.02,-.082);
  }
  const geometry = new THREE.ShapeGeometry(s, 9);
  const position = geometry.getAttribute('position');
  const colors = [];
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    position.setZ(i, Math.abs(x)*.39 + y*y*.5);
    const shade = .68 + .30 * (y+.25)/.535;
    colors.push(shade, shade*.96+.04, shade*.92+.08);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.rotateX(-Math.PI/2);
  return geometry;
}

export const leafGeometry = [makeLeaf(false), makeLeaf(true)];
export const leafMaterial = standard('#ffffff', { side: THREE.DoubleSide, vertexColors: true, roughness: .72 });
export const leafColors = [
  ['#f8d253','#e6a032','#ffd969','#dd8f2a','#eaba46','#ffc750'],
  ['#a52821','#c43f21','#dc562f','#ea7039','#ae392d','#c46a2d'],
].map(list => list.map(color => new THREE.Color(color)));

function paintInstances(batch, items) {
  items.forEach(({ p, angles, s, color }, i) => {
    stamp.position.set(...p);
    stamp.rotation.set(...angles);
    stamp.scale.set(...s);
    stamp.updateMatrix();
    batch.setMatrixAt(i, stamp.matrix);
    if (color) batch.setColorAt(i, color);
  });
  batch.instanceMatrix.needsUpdate = true;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
}

function crown(parent, x, z, type, height, random, m) {
  const foot = v(x, .14, z);
  const fork = v(x+(type ? -.28 : .24), height*.55, z-.16);
  const apex = v(x+(type ? -.48 : .34), height*.91, z+.06);
  beam(parent, cylinder, m.bark, foot, fork, height*.057);
  beam(parent, cylinder, m.bark, fork, apex, height*.034);
  for (let i=0; i<5; i++) {
    const angle=i*TAU/5;
    beam(parent, cylinder, m.bark, v(x+Math.sin(angle)*.42,.13,z+Math.cos(angle)*.42), foot.clone().lerp(fork,.17), .075);
  }
  const items = [];
  for (let k=0; k<11; k++) {
    const angle = k*2.39996;
    const r = (.45 + random()*.7) * height*.45;
    const from = fork.clone().lerp(apex, k/16);
    const end = v(apex.x+Math.cos(angle)*r, height*(.68+.24*random()), z+Math.sin(angle)*r);
    beam(parent, cylinder, m.bark, from, end, height*(.013+random()*.006));
    for (let j=0; j<3; j++) {
      const twig = end.clone().add(v((random()-.5)*.9, .15+random()*.34, (random()-.5)*.95));
      beam(parent, cylinder, m.bark, from.clone().lerp(end, .74+j*.07), twig, .024);
    }
    for (let i=0; i<153; i++) {
      const t=random()*TAU, y=random()*2-1, radial=Math.cbrt(random())*Math.sqrt(1-y*y);
      const s=.49+random()*.56, radius=height*.25;
      items.push({
        p:[end.x+Math.cos(t)*radial*radius*1.32, end.y+y*radius*.61, end.z+Math.sin(t)*radial*radius],
        angles:[(random()-.5)*1.75,random()*TAU,(random()-.5)*1.22],
        s:[s,s,s], color:leafColors[type][Math.floor(random()*6)],
      });
    }
  }
  const batch = new THREE.InstancedMesh(leafGeometry[type], leafMaterial, items.length);
  paintInstances(batch, items);
  batch.castShadow = batch.receiveShadow = true;
  parent.add(batch);
}

function terrain(parent, half, depth, m, random) {
  scaled(parent, box, m.moss, [0,-.43,0], [90,.58,90], false);
  scaled(parent, box, m.stone, [0,-.153,.1], [half*2+.29,.31,depth*2+.35], false);
  const ground = add(parent, new THREE.PlaneGeometry(half*2,depth*2), slabs(half,depth), 0,.006,0,false);
  ground.rotation.x = -Math.PI/2;
  for (const side of [-1,1]) {
    for (let z=-depth; z<depth; z+=.53) {
      const border = scaled(parent, box, m.stone, [side*(half-.07),.046,z+.15], [.22,.12,.49], false);
      border.rotation.y=(random()-.5)*.09;
    }
    const bank = scaled(parent, rock, m.soil, [side*(half+.37),-.03,-.8], [1.04,.35,depth*.85], false);
    bank.rotation.y=.09*side;
    for (let i=0;i<15;i++) {
      const z = -depth + random()*depth*2;
      const x = side*(half+.13+random()*.44);
      const boulder=scaled(parent,rock,i%2?m.stone:m.mortar,[x,.05+random()*.1,z],[.21+random()*.39,.15+random()*.22,.15+random()*.45]);
      boulder.rotation.set(random(),random(),random()*.7);
    }
  }
  for (let i=0; i<Math.ceil(half*4); i++) {
    const x=(i/(Math.ceil(half*4)-1)*2-1)*half;
    scaled(parent, box, i%3 ? m.stone : m.mortar, [x,.018,depth], [.49,.13,.32], false);
  }
  for (let j=0;j<4;j++) {
    const step=scaled(parent,box,j%2?m.stone:m.mortar,[.16*j,-.13,depth+.57+j*.62],[2.18-j*.10,.19,.52]);
    step.rotation.y=.018*j;
  }
}

function moonGate(parent, half, m) {
  const back = -6.55, center = half*.12, top = 2.58;
  const width = half*2+1.28, radius = 1.27, cy = 1.34;
  const wall = new THREE.Shape();
  wall.moveTo(-width/2, 0);
  wall.lineTo(width/2, 0);
  wall.lineTo(width/2, top);
  wall.lineTo(-width/2, top);
  wall.closePath();
  const opening = new THREE.Path();
  opening.absarc(center, cy, radius, 0, TAU, true);
  wall.holes.push(opening);
  add(parent,new THREE.ExtrudeGeometry(wall,{depth:.35,bevelEnabled:false,curveSegments:52}),m.wall,0,0,back);
  const front = add(parent,new THREE.ShapeGeometry(wall,52),m.plaster,0,0,back+.356,false);
  const uv = front.geometry.getAttribute('uv');
  for (let i=0; i<uv.count; i++) uv.setXY(i,(uv.getX(i)+width*.5)/width,uv.getY(i)/top);
  for (const side of [-1,1]) {
    const edge = side*width/2;
    const inner = center+side*.82;
    scaled(parent,box,m.stone,[(edge+inner)/2,.105,back+.29],[Math.abs(edge-inner),.21,.26]);
    scaled(parent,box,m.beam,[center+side*2.02,1.25,back+.44],[.13,2.5,.13]);
    scaled(parent,box,m.ridge,[center+side*2.02,.12,back+.46],[.25,.24,.22]);
  }
  add(parent,new THREE.TorusGeometry(radius,.09,9,64),m.ridge,center,cy,back+.41);
  add(parent,new THREE.TorusGeometry(radius+.115,.025,6,64),m.stone,center,cy,back+.41);
  scaled(parent,box,m.stone,[center,.065,back-.05],[1.58,.13,1.42]);
  scaled(parent,box,m.beam,[0,top+.025,back+.175],[width+.15,.22,.67]);
  for (const side of [-1,1]) {
    for (let section=0; section<3; section++) {
      const edge=(section+.5)*.235*side;
      const y=top+.61-.115*section;
      const roof=scaled(parent,box,m.roof,[0,y,back+.175+edge],[width+.55,.11,.29]);
      roof.rotation.x=.41*side;
    }
  }
  const tiles=[];
  const sampleCount=Math.ceil((width+.5)/.152), tileGeometry = new THREE.CylinderGeometry(.055,.068,.74,8);
  for(let i=0;i<sampleCount;i++) {
    const x=(i/(sampleCount-1)-.5)*(width+.45);
    for(const side of [-1,1]) tiles.push({
      p:[x,top+.47,back+.175+.369*side],angles:[side*(Math.PI/2+.39),0,0],s:[1,1,1],
      color:new THREE.Color(i%4===0?'#899d97':'#627a7c'),
    });
  }
  const batch=new THREE.InstancedMesh(tileGeometry,standard('#ffffff'),tiles.length);
  paintInstances(batch,tiles);
  batch.castShadow=batch.receiveShadow=true;
  parent.add(batch);
  beam(parent,tube,m.ridge,v(-width*.5,top+.66,back+.175),v(width*.5,top+.66,back+.175),.09);
  for(const side of [-1,1]) {
    const x=side*width*.5;
    beam(parent,cylinder,m.ridge,v(x-side*.18,top+.60,back+.17),v(x+side*.35,top+.93,back+.17),.12);
    beam(parent,cylinder,m.ridge,v(x-side*.21,top+.25,back+.93),v(x+side*.29,top+.43,back+.93),.087);
    lantern(parent,center+side*1.69,top-.50,back+.70,m);
  }

  const distantPath = scaled(parent,box,m.stone,[center-.35,-.105,back-4],[1.66,.2,8.3],false);
  distantPath.rotation.y=-.04;
  for(let j=0;j<7;j++) {
    scaled(parent,box,j%2?m.stone:m.wall,[center-.05*j,-.006,back-.74-j*.81],[1.54,.13,.76],false);
  }
}

function lantern(parent,x,y,z,m) {
  beam(parent,tube,m.beam,v(x,y+.24,z),v(x,y+.63,z),.022);
  const glow=standard('#d75a37',{emissive:'#9c2e13',emissiveIntensity:.23});
  scaled(parent,new THREE.SphereGeometry(1,16,12),glow,[x,y,z],[.235,.28,.22]);
  for(let i=0;i<8;i++) {
    const hoop=add(parent,new THREE.TorusGeometry(.229,.0085,5,19),m.lantern,x,y,z);
    hoop.scale.y=1.22; hoop.rotation.y=i*Math.PI/8;
  }
  for(const dy of [-.267,.267]) scaled(parent,tube,m.brass,[x,y+dy,z],[.095,.06,.095]);
  beam(parent,tube,m.lantern,v(x,y-.27,z),v(x,y-.56,z),.024);
  scaled(parent,cylinder,m.lantern,[x,y-.48,z],[.041,.18,.041]);
}

function bamboo(parent,x,z,m,random,count=6) {
  const items=[];
  for(let i=0;i<count;i++) {
    const base=v(x+(random()-.5)*.48,.02,z+(random()-.5)*.64);
    const top=base.clone().add(v((random()-.5)*.77,1.22+random()*.95,(random()-.5)*.33));
    beam(parent,tube,m.jade,base,top,.025+random()*.019);
    for(let j=1;j<=4;j++) {
      const p=base.clone().lerp(top,.23+j*.142);
      scaled(parent,tube,m.moss,p.toArray(),[.041,.028,.041]);
      const sign=(i+j)%2?1:-1;
      const twig=p.clone().add(v(sign*(.14+random()*.29),.17+random()*.29,(random()-.5)*.34));
      beam(parent,tube,m.jade,p,twig,.01);
      for(let k=0;k<3;k++) items.push({
        p:[twig.x+(k-1)*.16,twig.y-k*.065,twig.z+random()*.18],
        angles:[.41+random()*.73,random()*TAU,random()*.7],s:[.45,.7,1.25],
        color:new THREE.Color(k===0?'#788759':'#79866a')
      });
    }
  }
  const foliage=new THREE.InstancedMesh(new THREE.CircleGeometry(1,4),leavesMaterial,items.length);
  for(const item of items) item.s=[.035,.17,1];
  paintInstances(foliage,items);
  foliage.castShadow=true;
  parent.add(foliage);
}

function landscape(parent,half,m,random) {
  for(let i=0;i<22;i++) {
    const near=i<10, z=near?-12-random()*6:-21-random()*11;
    scaled(parent,rock,standard(near?'#70816b':'#86958b'),[(random()-.5)*53,0,z],[2+random()*8,1.5+random()*(near?4:7),2+random()*5],false);
  }
  for(const side of [-1,1]) {
    bamboo(parent,side*(half+.24),-1.85,m,random);
    bamboo(parent,side*(half+.34),1.48+side*.43,m,random,4);
    bamboo(parent,side*(half+.78),4.4+side*.4,m,random,4);
    bamboo(parent,side*(half*.61+.65),-8.34,m,random,8);
    const x=side*(half+.37),z=side<0?-4.25:-3.40;
    scaled(parent,rock,m.stone,[x,.075,z],[.74,.3,.93]);
    scaled(parent,rock,m.moss,[x,.134,z],[.69,.28,.88]);
    crown(parent,x,z,side===1?1:0,side===1?3.34:3.88,random,m);
    const potX=side*(half+.28),potZ=side<0?5.64:5.08;
    const pot=standard(side===1?'#365857':'#6e4630',{ roughness:.47 });
    scaled(parent,new THREE.CylinderGeometry(.39,.24,.41,18),pot,[potX,.14,potZ],[1,1,1]);
    const rim=add(parent,new THREE.TorusGeometry(.367,.044,7,22),pot,potX,.354,potZ);
    rim.rotation.x=Math.PI/2;
    scaled(parent,tube,m.soil,[potX,.345,potZ],[.34,.043,.34]);
    const blades = new THREE.InstancedMesh(leafGeometry[0],leafMaterial,55);
    const items=Array.from({length:55},(_,i)=>{
      const angle=i*2.40,r=.12+random()*.32;
      return {p:[potX+Math.cos(angle)*r,.39+random()*.42,potZ+Math.sin(angle)*r],
        angles:[random()*.8,angle,random()*.8],s:[.49,.54,.49],
        color:leafColors[side>0?1:0][i%6]};
    });
    paintInstances(blades,items);
    blades.castShadow=blades.receiveShadow=true;
    parent.add(blades);
  }
  // Dry leaves lie off the playable paving as part of the planting beds.
  for (const type of [0,1]) {
    const batch=new THREE.InstancedMesh(leafGeometry[type],leafMaterial,132);
    const side=type?1:-1;
    const items=Array.from({length:132},() => ({
      p:[side*(half+.03+random()*1.04),.015+random()*.035,-6.25+random()*13],
      angles:[(random()-.5)*.21,random()*TAU,random()*.24],
      s:[.5,.5,.5], color:leafColors[type][Math.floor(random()*6)]
    }));
    paintInstances(batch,items);
    batch.receiveShadow=true;
    parent.add(batch);
  }
}

export function buildCourtyard(half,depth) {
  const root=new THREE.Group(), random=randomFrom(271846);
  const m=Object.fromEntries(Object.entries(palette).map(([key,color])=>[key,standard(color)]));
  m.plaster=standard('#ffffff',{map:plasterMap()});
  terrain(root,half,depth,m,random);
  moonGate(root,half,m);
  landscape(root,half,m,random);
  batchStaticMeshes(root);
  return root;
}

function batchStaticMeshes(group) {
  const sets=new Map();
  for(const mesh of group.children) {
    if(!mesh.isMesh || mesh.isInstancedMesh) continue;
    const key=`${mesh.geometry.id}:${mesh.material.id}:${mesh.castShadow}:${mesh.receiveShadow}`;
    if(!sets.has(key)) sets.set(key,[]);
    sets.get(key).push(mesh);
  }
  for(const meshes of sets.values()) {
    if(meshes.length<2) continue;
    const {geometry,material,castShadow,receiveShadow}=meshes[0];
    const batch=new THREE.InstancedMesh(geometry,material,meshes.length);
    batch.castShadow=castShadow;
    batch.receiveShadow=receiveShadow;
    meshes.forEach((mesh,index)=>{
      mesh.updateMatrix();
      batch.setMatrixAt(index,mesh.matrix);
    });
    group.remove(...meshes);
    group.add(batch);
  }
}

export function makeBasket() {
  const group=new THREE.Group();
  const dark=standard('#513322'), light=standard('#b77f47'), flax=standard('#dea767');
  scaled(group,tube,dark,[0,.055,0],[.71,.09,.71],false);
  const wall = new THREE.CylinderGeometry(.80,.66,.24,48,1,true);
  add(group,wall,standard('#7b4f2f',{side:THREE.DoubleSide}),0,.17,0);
  for(let i=0;i<9;i++) {
    const rim = add(group,new THREE.TorusGeometry(.67+i*.017,.014+(i%3)*.001,6,48),i%3?light:dark,0,.061+i*.025,0);
    rim.rotation.x=Math.PI/2;
  }
  for(let i=0;i<32;i++) {
    const a=i*TAU/32;
    beam(group,tube,i%2?flax:light,v(Math.cos(a)*.685,.065,Math.sin(a)*.685),v(Math.cos(a+.04)*.797,.30,Math.sin(a+.04)*.797),.011);
  }
  const lip=add(group,new THREE.TorusGeometry(.801,.034,8,56),flax,0,.29,0);
  lip.rotation.x=Math.PI/2;
  const halo=add(group,new THREE.RingGeometry(1.01,1.028,64),new THREE.MeshBasicMaterial({color:'#ffd17c',opacity:.7,transparent:true,side:THREE.DoubleSide,depthWrite:false}),0,.025,0,false);
  halo.rotation.x=-Math.PI/2;
  batchStaticMeshes(group);
  return { group, halo };
}

export function makeBroom() {
  const group=new THREE.Group();
  const wood=standard('#92643d'), binder=standard('#7c3224');
  const straw=['#be8247','#d9a760','#e9bf78','#f1c788','#bb8a4b'].map(color=>standard(color));
  beam(group,tube,wood,v(0,.17,-.12),v(-.28,1.41,-1.01),.035);
  beam(group,tube,binder,v(-.25,1.24,-.90),v(-.28,1.41,-1.01),.043);
  for(let i=0;i<31;i++) {
    const t=i/30-.5;
    beam(group,tube,straw[i%5],v(t*.39,.15,-.16+(i%3)*.031),v(t*.91,.044+.025*Math.sin(i*1.55),.34+.06*Math.cos(i*2.39)),.016);
  }
  scaled(group,box,binder,[0,.147,-.098],[.45,.065,.075]);
  scaled(group,box,straw[2],[0,.15,-.13],[.465,.067,.021]);
  group.traverse(object=>{object.castShadow=false;});
  batchStaticMeshes(group);
  return group;
}

export function disposeCourtyard(root) {
  const shared = new Set([box, cylinder, tube, rock, ...leafGeometry]);
  const materials = new Set();
  root.traverse(object => {
    if (object.geometry && !shared.has(object.geometry)) object.geometry.dispose();
    if (object.material && object.material!==leafMaterial && object.material!==leavesMaterial) materials.add(object.material);
    if (object.isInstancedMesh) object.dispose();
  });
  for (const material of materials) {
    material.map?.dispose();
    material.dispose();
  }
}
