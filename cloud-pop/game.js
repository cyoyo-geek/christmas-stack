import * as THREE from '../vendor/three.module.min.js';

const stage = document.querySelector('#stage');
const world = document.querySelector('#world');
let renderer;

function makeArt() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: world, alpha: true, antialias: true });
  } catch {
    return null;
  }

  const studio = new THREE.Scene();
  studio.add(new THREE.HemisphereLight(0xfff1ff, 0x725183, 2.4));
  const light = new THREE.DirectionalLight(0xffffef, 2.75);
  light.position.set(-4, 5, 6);
  studio.add(light);
  const camera = new THREE.OrthographicCamera(-1.82, 1.82, 1.32, -1.32, .1, 20);
  camera.position.set(0, .15, 7);
  camera.lookAt(0, 0, 0);

  const flock = new THREE.Group();
  const base = new THREE.SphereGeometry(1, 28, 20);
  const fleece = new THREE.MeshStandardMaterial({ color: 0xaf66e3, roughness: .67 });
  const lobes = [
    [-.76, -.26, -.02, .69, .48, .55], [.78, -.25, -.13, .74, .54, .66],
    [0, -.34, .03, 1.11, .57, .65], [-.43, .19, .04, .69, .62, .62],
    [.31, .32, -.08, .69, .72, .64], [.7, .09, -.09, .57, .52, .68],
    [.03, -.07, .2, .79, .56, .57]
  ];
  for (const [x, y, z, w, h, d] of lobes) {
    const lobe = new THREE.Mesh(base, fleece);
    lobe.position.set(x, y, z);
    lobe.scale.set(w, h, d);
    flock.add(lobe);
  }
  studio.add(flock);
  renderer.setClearColor(0, 0);
  renderer.setSize(280, 204, false);

  for (const [name, color, angle, squash] of [
    ['worry', 0xa75ad5, -.08, 1],
    ['huffy', 0x805fcf, .14, .88],
    ['sleepy', 0xd47bc7, -.17, .84],
    ['gold', 0xf2a545, .08, 1.08]
  ]) {
    fleece.color.setHex(color);
    flock.rotation.y = angle;
    flock.scale.y = squash;
    renderer.render(studio, camera);
    stage.style.setProperty('--' + name + '-art', 'url(' + world.toDataURL() + ')');
  }
  flock.visible = false;
  stage.classList.add('three');

  const ornament = new THREE.Group();
  const points = Array.from({ length: 28 }, (_, i) => {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.004 + Math.random() * .012),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe6a4 : 0xf9cafe, transparent: true, opacity: .65 }));
    star.scale.y = i % 3 ? 1.4 : 2.2;
    ornament.add(star);
    return { star, x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, angle: Math.random() * 6.3 };
  });
  studio.add(ornament);
  const backdrop = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 12);
  backdrop.position.z = 6;
  const resize = () => {
    const aspect = stage.clientWidth / stage.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    backdrop.left = -aspect;
    backdrop.right = aspect;
    backdrop.updateProjectionMatrix();
    for (const point of points) point.star.position.x = point.x * aspect;
  };
  addEventListener('resize', resize);
  resize();
  return time => {
    for (const { star, y, angle } of points) {
      star.position.y = y + Math.sin(time * .001 + angle) * .054;
      star.rotation.y = Math.cos(time * .0015 + angle);
      star.material.opacity = .35 + .37 * (1 + Math.sin(time * .002 + angle)) * .5;
    }
    renderer.render(studio, backdrop);
  };
}

let paintSky = makeArt();
world.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  paintSky = null;
  stage.classList.remove('three');
});
const get = id => document.getElementById(id);
const playfield = get('playfield');
const targets = get('targets');
const trail = get('trail');
const drawing = trail.getContext('2d');
const effects = get('effects');
const sunny = get('sunny');
const worries = ['会议连轴', '作业忘带', '已读未回', '报告重改', '早起闹钟', '外卖凉了', '消息轰炸', '末班车走了', '周一早八', '下雨没带伞', '电脑又卡了', '在排长队', '耳机没电', '掉进水坑', '方案返工', '出门堵车'];
const goodThings = ['福气', '好消息', '好天气', '小幸运'];
const modes = {
  30: { duration: 30, interval: 1.17, lifetime: 6.6, rush: .34, speed: 41 },
  45: { duration: 45, interval: .99, lifetime: 5.8, rush: .45, speed: 51 },
  60: { duration: 60, interval: .85, lifetime: 5.25, rush: .48, speed: 63 }
};
const active = new Set();
const flecks = ['#fff1a1', '#fff4f7', '#ecaeff', '#d5c0ff', '#ffb5cb'];
const maxCharge = 8;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const faceMarkup = '<span class="face" aria-hidden="true"><i class="eye l"></i><i class="eye r"></i><i class="brow l"></i><i class="brow r"></i><i class="blush l"></i><i class="blush r"></i><i class="mouth"></i></span>';
const bestKey = 'cyoyo.cloud-pop.best';
const pointerTrail = [];
let state = 'menu';
let difficulty = modes[45];
let width = 0;
let height = 0;
let elapsed = 0;
let nextWave = 0;
let score = 0;
let combo = 0;
let longest = 0;
let cleared = 0;
let best = 0;
let load = 0;
let charge = 0;
let lastHit = -Infinity;
let lastWave = 0;
let lastStage = 0;
let nextGold = 0;
let nextDraw = 0;
let pointer = null;
let muted = true;
let audio;

try { best = Math.max(0, Number(localStorage.getItem(bestKey)) || 0); } catch {}
get('best').textContent = best;
const range = (min, max) => min + Math.random() * (max - min);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function resize() {
  const oldWidth = width;
  const oldHeight = height;
  width = playfield.clientWidth;
  height = playfield.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  trail.width = width * ratio;
  trail.height = height * ratio;
  drawing?.setTransform(ratio, 0, 0, ratio, 0, 0);
  for (const cloud of active) {
    cloud.x *= width / Math.max(oldWidth, 1);
    cloud.y *= height / Math.max(oldHeight, 1);
    cloud.size = cloudSize(cloud.depth);
    cloud.button.style.setProperty('--size', cloud.size + 'px');
    position(cloud);
  }
}
addEventListener('resize', resize);
resize();

function unlockAudio() {
  if (muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    audio.resume().catch(() => {});
  } catch {}
}

function sound(notes) {
  if (muted || !audio || audio.state !== 'running') return;
  for (const [n, note] of notes.entries()) {
    const time = audio.currentTime + n * .064;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(note, time);
    tone.frequency.exponentialRampToValueAtTime(note * 1.24, time + .11);
    volume.gain.setValueAtTime(.075, time);
    volume.gain.exponentialRampToValueAtTime(.001, time + .14);
    tone.connect(volume).connect(audio.destination);
    tone.start(time);
    tone.stop(time + .15);
  }
}

function cloudSize(depth) {
  const landscape = matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
  const base = landscape ? clamp(height * .28, 61, 108) : clamp(width * .256, 72, 162);
  return base * depth;
}

function position(cloud) {
  cloud.button.style.setProperty('--x', cloud.x + 'px');
  cloud.button.style.setProperty('--y', cloud.y + 'px');
}

function spawn({ gold = false, decor = false, x, y, variant } = {}) {
  const type = gold ? 'gold' : variant || pick(['worry', 'worry', 'huffy', 'sleepy']);
  const depth = decor ? range(.97, 1.11) : range(.89, 1.1);
  const size = cloudSize(depth);
  if (x === undefined) {
    let separation = -Infinity;
    for (let attempt = 0; attempt < 14; attempt++) {
      const nx = range(size * .52, width - size * .52);
      const ny = range(size * .42, height - size * .42);
      let gap = 1000;
      for (const neighbor of active) gap = Math.min(gap, Math.hypot(nx - neighbor.x, (ny - neighbor.y) * 1.22) - neighbor.size * .21);
      if (gap > separation) {
        x = nx;
        y = ny;
        separation = gap;
      }
    }
  }
  const caption = pick(gold ? goodThings : worries);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'target ' + type;
  button.setAttribute('aria-label', gold ? caption + '，留住金云' : '消去' + caption);
  button.tabIndex = decor ? -1 : 0;
  button.style.setProperty('--size', size + 'px');
  button.style.setProperty('--art', 'var(--' + type + '-art)');
  button.style.setProperty('--blink', range(-3, 0) + 's');
  button.innerHTML = '<span class="cloud-body"></span>' + faceMarkup + '<span class="sticker"></span>';
  button.querySelector('.sticker').textContent = caption;

  const speed = decor ? 5 : difficulty.speed * (1 + Math.min(1, elapsed / difficulty.duration) * .8) * range(.8, 1.2);
  const heading = range(0, Math.PI * 2);
  const cloud = {
    button, gold, decor, caption, size, depth, x, y,
    dx: Math.cos(heading) * speed, dy: Math.sin(heading) * speed * .67,
    phase: range(0, 6), rotation: range(-5, 5),
    expires: elapsed + Math.max(2.25, difficulty.lifetime - elapsed * .049 + range(-.4, .55)) + (gold ? .45 : 0)
  };
  button.onclick = event => {
    if (event.detail === 0 && state === 'playing' && active.has(cloud)) hit(cloud);
  };
  position(cloud);
  active.add(cloud);
  targets.append(button);
  return cloud;
}

function openingFlock(decor) {
  const positions = [[.22, .24], [.54, .31], [.29, .57], [.76, .59], [.2, .84], [.56, .82], [.79, .12]];
  positions.forEach(([x, y], i) => {
    spawn({ gold: i === 3, decor, x: width * x, y: height * y, variant: ['worry', 'huffy', 'sleepy'][i % 3] });
  });
}

function destroy(cloud) {
  active.delete(cloud);
  cloud.button.remove();
}

function feedback(cloud, label, penalty = false, count = 9) {
  const create = className => {
    const element = document.createElement('span');
    element.className = className;
    element.style.setProperty('--bx', cloud.x + 'px');
    element.style.setProperty('--by', cloud.y + 'px');
    element.addEventListener('animationend', () => element.remove(), { once: true });
    effects.append(element);
    return element;
  };
  if (label) create('burst' + (penalty ? ' miss' : '')).textContent = label;
  if (!reduceMotion.matches) {
    for (let n = 0; n < count; n++) {
      const particle = create('particle');
      const theta = n / count * Math.PI * 2 + range(-.2, .2);
      const radius = range(18, 64);
      particle.style.setProperty('--dx', Math.cos(theta) * radius + 'px');
      particle.style.setProperty('--dy', Math.sin(theta) * radius + 'px');
      particle.style.setProperty('--dot', range(3, 9) + 'px');
      particle.style.setProperty('--color', penalty ? '#ff9eb8' : pick(flecks));
    }
  }
}

function hit(cloud) {
  destroy(cloud);
  if (cloud.gold) {
    score = Math.max(0, score - 20);
    combo = 0;
    load = Math.min(100, load + 9);
    feedback(cloud, '福气溜走 −20', true);
    status('金云要留住，紫云才划掉！');
    sound([240, 180]);
    if (load === 100) finish(true);
  } else {
    combo = elapsed - lastHit <= 1.85 ? combo + 1 : 1;
    lastHit = elapsed;
    longest = Math.max(longest, combo);
    cleared++;
    const bonus = 10 + Math.min(combo - 1, 12) * 2;
    score += bonus;
    charge = Math.min(maxCharge, charge + 1);
    load = Math.max(0, load - 2.1 - Math.min(combo, 8) * .23);
    feedback(cloud, combo && combo % 5 === 0 ? combo + ' 连击 +' + bonus : '+' + bonus);
    if (charge === maxCharge) status('晴天已就绪，点亮后吹散所有紫云');
    else if (combo >= 4) status('连续消云，晴天正在蓄力');
    else status('点紫云或拖着手指连划');
    sound([430 + Math.min(combo, 12) * 38]);
  }
  update();
}

function summon() {
  if (state !== 'playing' || charge < maxCharge) return;
  const purple = [...active].filter(cloud => !cloud.gold);
  if (!purple.length && !load) return;
  charge = 0;
  score += purple.length * 15 + 25;
  cleared += purple.length;
  load = Math.max(0, load - 38);
  nextWave = Math.min(nextWave, elapsed + .48);
  for (const cloud of purple) {
    feedback(cloud, '', false, 8);
    destroy(cloud);
  }
  feedback({ x: width * .5, y: height * .46 }, '晴天全开 +' + (purple.length * 15 + 25), false, 22);
  const flash = document.querySelector('.sunflash');
  flash.classList.remove('live');
  void flash.offsetWidth;
  flash.classList.add('live');
  status('紫云散了，福气留下来了！');
  sound([523, 659, 784, 1047]);
  update();
}

function status(message) {
  if (get('status').textContent !== message) get('status').textContent = message;
}

function update() {
  get('score').textContent = score;
  get('time').textContent = Math.max(0, Math.ceil(difficulty.duration - elapsed));
  get('combo').textContent = combo;
  get('pressure-value').textContent = Math.floor(load) + '%';
  get('pressure').style.setProperty('--load', load + '%');
  stage.classList.toggle('danger', load >= 67);
  get('sunny-label').textContent = charge >= maxCharge ? '召唤晴天' : '晴天 ' + charge + '/' + maxCharge;
  sunny.style.setProperty('--charge', charge / maxCharge * 100 + '%');
  sunny.classList.toggle('ready', charge === maxCharge);
  sunny.disabled = state !== 'playing' || charge < maxCharge;
  const pile = get('backlog');
  const count = Math.min(6, Math.floor(load / 14));
  while (pile.children.length > count) pile.lastElementChild.remove();
  while (pile.children.length < count) {
    const notification = document.createElement('span');
    notification.textContent = '▰ ' + pick(worries);
    pile.append(notification);
  }
}

function reset() {
  active.clear();
  targets.replaceChildren();
  effects.replaceChildren();
  pointer = null;
  load = charge = score = combo = longest = cleared = elapsed = lastWave = lastStage = 0;
  lastHit = -Infinity;
  nextWave = difficulty.interval * .8;
  nextGold = 2.4;
  pointerTrail.length = 0;
  drawing?.clearRect(0, 0, width, height);
}

function setState(next) {
  state = next;
  stage.dataset.state = state;
  get('modal').hidden = next !== 'paused' && next !== 'finished';
  targets.inert = next !== 'playing';
  get('pause').disabled = next === 'menu' || next === 'finished';
  get('pause').textContent = next === 'paused' ? '继续' : '暂停';
  get('levels').hidden = next === 'playing' || next === 'paused';
  get('start').hidden = next === 'playing';
  get('restart').hidden = next !== 'playing' && next !== 'paused';
  sunny.hidden = next === 'menu' || next === 'finished';
  pointer = null;
  update();
}

function begin() {
  reset();
  unlockAudio();
  setState('playing');
  openingFlock(false);
  status('按住划过多朵紫云，避开金色福气');
}

function finish(overloaded) {
  setState('finished');
  for (const cloud of [...active]) destroy(cloud);
  if (score > best) {
    best = score;
    try { localStorage.setItem(bestKey, String(best)); } catch {}
    get('best').textContent = best;
  }
  get('title').textContent = overloaded ? '通知堆满了' : '这一场云散了';
  get('result-icon').textContent = overloaded ? '☁' : '☼';
  get('desc').textContent = overloaded ? '紫云积压过多，晴天没赶上。' : '这一次，收下云散后的好心情。';
  get('total').textContent = score;
  get('popped').textContent = cleared;
  get('longest').textContent = longest;
  get('result').hidden = false;
  get('start').textContent = '再来一局';
  get('start').focus({ preventScroll: true });
  if (!overloaded) sound([440, 659, 784, 880]);
}

function togglePause() {
  if (state === 'paused') {
    setState('playing');
  } else if (state === 'playing') {
    setState('paused');
    get('result').hidden = true;
    get('title').textContent = '歇一歇';
    get('result-icon').textContent = '☁';
    get('desc').textContent = '时间和云群都停住了。';
    get('start').textContent = '继续';
    get('start').focus({ preventScroll: true });
  }
}

for (const button of document.querySelectorAll('[data-sec]')) {
  button.onclick = () => {
    for (const option of document.querySelectorAll('[data-sec]')) option.setAttribute('aria-pressed', String(option === button));
    difficulty = modes[button.dataset.sec];
    if (state === 'menu') update();
  };
}

get('start').onclick = () => {
  if (state === 'paused') togglePause();
  else begin();
};
get('restart').onclick = begin;
get('pause').onclick = togglePause;
sunny.onclick = summon;
get('sound').onclick = event => {
  muted = !muted;
  event.currentTarget.textContent = muted ? '静音' : '有声';
  event.currentTarget.setAttribute('aria-pressed', String(!muted));
  unlockAudio();
};
window.addEventListener('blur', () => {
  if (state === 'playing') togglePause();
});
window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && !event.repeat) togglePause();
  if (event.code === 'Space' && state === 'playing' && !event.target.closest?.('button')) {
    event.preventDefault();
    summon();
  }
});

function local(event) {
  const bounds = playfield.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top, time: performance.now() };
}

function sweep(from, to) {
  if (state !== 'playing') return;
  const sx = to.x - from.x;
  const sy = to.y - from.y;
  const hits = [];
  for (const cloud of active) {
    const dy = sy * 1.31;
    const span = sx * sx + dy * dy;
    const at = span ? clamp(((cloud.x - from.x) * sx + (cloud.y - from.y) * 1.31 * dy) / span, 0, 1) : 0;
    const distance = Math.hypot(from.x + sx * at - cloud.x, (from.y + sy * at - cloud.y) * 1.31);
    if (distance <= cloud.size * .42) hits.push({ cloud, at, distance });
  }
  hits.sort((a, b) => a.at - b.at || a.distance - b.distance);
  if (!sx && !sy) {
    if (hits.length) hit(hits[0].cloud);
  } else {
    for (const { cloud } of hits) {
      if (state !== 'playing') break;
      hit(cloud);
    }
  }
}

playfield.addEventListener('pointerdown', event => {
  if (state !== 'playing' || event.button !== 0 || pointer) return;
  event.preventDefault();
  const point = local(event);
  pointer = { id: event.pointerId, point };
  playfield.setPointerCapture(event.pointerId);
  pointerTrail.length = 0;
  pointerTrail.push(point);
  sweep(point, point);
});
playfield.addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return;
  const point = local(event);
  sweep(pointer.point, point);
  if (!pointer) return;
  pointer.point = point;
  pointerTrail.push(point);
});
for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  playfield.addEventListener(kind, event => {
    if (pointer?.id !== event.pointerId) return;
    if (kind === 'pointerup') {
      const end = local(event);
      if (end.x !== pointer.point.x || end.y !== pointer.point.y) sweep(pointer.point, end);
    }
    pointer = null;
  });
}

function drawTrail(now) {
  if (!drawing || (!pointerTrail.length && !nextDraw)) return;
  drawing.clearRect(0, 0, width, height);
  while (pointerTrail.length && pointerTrail[0].time < now - 170) pointerTrail.shift();
  drawing.lineCap = 'round';
  for (let i = 1; i < pointerTrail.length; i++) {
    const a = pointerTrail[i - 1];
    const b = pointerTrail[i];
    const opacity = clamp(1 - (now - b.time) / 170, 0, 1);
    drawing.beginPath();
    drawing.moveTo(a.x, a.y);
    drawing.lineTo(b.x, b.y);
    drawing.lineWidth = 2 + opacity * 7;
    drawing.strokeStyle = 'rgba(255,240,191,' + opacity * .82 + ')';
    drawing.stroke();
  }
  nextDraw = pointerTrail.length;
}

function move(cloud, dt, now) {
  const drift = reduceMotion.matches ? .46 : 1;
  cloud.x += cloud.dx * dt * drift;
  cloud.y += (cloud.dy + Math.sin(now * .003 + cloud.phase) * (cloud.decor ? 2 : 13)) * dt * drift;
  const edgeX = cloud.size * .46;
  const edgeY = cloud.size * .4;
  if (cloud.x > width - edgeX || cloud.x < edgeX) {
    cloud.dx = cloud.x < edgeX ? Math.abs(cloud.dx) : -Math.abs(cloud.dx);
    cloud.x = clamp(cloud.x, edgeX, width - edgeX);
  }
  if (cloud.y > height - edgeY || cloud.y < edgeY) {
    cloud.dy = cloud.y < edgeY ? Math.abs(cloud.dy) : -Math.abs(cloud.dy);
    cloud.y = clamp(cloud.y, edgeY, height - edgeY);
  }
  if (!reduceMotion.matches) cloud.button.style.setProperty('--tilt', (cloud.rotation + Math.sin(now * .0022 + cloud.phase) * 4) + 'deg');
  position(cloud);
}

setState('menu');
openingFlock(true);
let previous = performance.now();
let nextPaint = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.07, (now - previous) / 1000);
  previous = now;
  if (state === 'paused') return;
  if (paintSky && now > nextPaint) {
    paintSky(now);
    nextPaint = now + 32;
  }
  drawTrail(now);
  for (const cloud of active) move(cloud, dt, now);
  if (state !== 'playing') return;
  elapsed += dt;

  if (combo && elapsed - lastHit > 1.85) combo = 0;
  for (const cloud of [...active]) {
    if (elapsed >= cloud.expires) {
      destroy(cloud);
      if (!cloud.gold) {
        load = Math.min(100, load + 8 + Math.floor(elapsed / 14));
        feedback(cloud, '积压 ↑', true, 4);
      }
    } else if (!cloud.gold) {
      cloud.button.classList.toggle('fading', cloud.expires - elapsed < .8);
    }
  }
  const thick = [...active].filter(cloud => !cloud.gold).length;
  if (thick >= 6) load = Math.min(100, load + (thick - 5) * dt * 1.8);
  if (load >= 100 || elapsed >= difficulty.duration) return finish(load >= 100);

  if (elapsed >= nextWave) {
    const phase = elapsed / difficulty.duration;
    const maximum = width < 495 ? 10 : 13;
    if (active.size < maximum) spawn();
    if (active.size < maximum && (thick < 3 || (++lastWave % (phase > .66 ? 2 : 3) === 0))) spawn();
    nextWave = elapsed + difficulty.interval * (1 - phase * difficulty.rush);
    if (elapsed >= nextGold && active.size < maximum + 1) {
      spawn({ gold: true });
      nextGold = elapsed + range(3.45, 5.9) - phase * .8;
    }
    const currentStage = phase >= .71 ? 2 : phase >= .36 ? 1 : 0;
    if (currentStage > lastStage) {
      lastStage = currentStage;
      status(currentStage === 2 ? '云群加速，留一手晴天应急！' : '新一波通知涌来了');
    }
  }
  update();
}
requestAnimationFrame(tick);
