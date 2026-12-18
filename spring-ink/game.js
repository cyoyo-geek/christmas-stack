const get = id => document.getElementById(id);
const scene = get('scene');
const papers = [...document.querySelectorAll('.paper')];
const letters = get('letters');
const start = get('start');
const pause = get('pause');
const restart = get('restart');
const cat = get('cat');
const lane = get('cat-lane');
const brush = get('brush');
const notice = get('notice');
const bestKey = 'cyoyo.spring-ink.best';

const glyphs = papers.flatMap(paper => {
  const verse = paper.querySelector('.verse');
  return [...verse.textContent].map((character, index) => {
    const glyph = document.createElement('span');
    glyph.className = 'glyph';
    glyph.style.setProperty('--tilt', ((index * 3) % 7 - 3) + 'deg');
    for (const layer of ['ghost', 'ink']) {
      const span = document.createElement('span');
      span.className = layer;
      span.textContent = character;
      glyph.append(span);
    }
    return glyph;
  });
});
papers.forEach((paper, index) => paper.querySelector('.verse').replaceChildren(...glyphs.slice(index * 7, index * 7 + 7)));

const routes = [
  { side: 'right', text: '橘猫从右边探头', warning: 1050 },
  { side: 'left', text: '橘猫绕到左边了', warning: 880 },
  { side: 'top', text: '书案上方有动静', warning: 790 },
  { side: 'upLeft', text: '当心左上角', warning: 720 },
  { side: 'right', text: '橘猫又扑回来了', warning: 660 }
];

let best = 0;
try { best = Math.max(0, Number(localStorage.getItem(bestKey)) || 0); } catch {}
get('best').textContent = best;

let mode = 'ready';
let phase = 'idle';
let attack = 0;
let progress = 0;
let painted = 0;
let elapsed = 0;
let chain = 0;
let score = 0;
let marks = 0;
let deadline = 0;
let phaseLength = 1;
let cooldown = 0;
let scribble = 0;
let pointer = null;
let keyboard = false;
let sound = true;
let audio;
let lastFrame = 0;
let raf = 0;
const held = () => pointer !== null || keyboard;

function unlockAudio() {
  if (!sound || audio?.state === 'running') return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ??= new Audio();
    audio.resume().catch(() => {});
  } catch {}
}

function play(notes, timbre = 'triangle') {
  if (!sound || !audio || audio.state !== 'running') return;
  for (const [index, note] of notes.entries()) {
    const time = audio.currentTime + index * .068;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = timbre;
    tone.frequency.value = note;
    volume.gain.setValueAtTime(.0001, time);
    volume.gain.exponentialRampToValueAtTime(.072, time + .014);
    volume.gain.exponentialRampToValueAtTime(.0001, time + .16);
    tone.connect(volume).connect(audio.destination);
    tone.start(time);
    tone.stop(time + .17);
  }
}

function message(text, pop = '') {
  if (notice.textContent !== text) notice.textContent = text;
  if (pop) {
    const element = get('callout');
    const label = document.createElement('span');
    label.textContent = pop;
    element.classList.remove('pop');
    element.replaceChildren(label);
    void element.offsetWidth;
    element.classList.add('pop');
  }
}

function phaseTo(next, duration) {
  phase = next;
  phaseLength = duration;
  deadline = elapsed + duration;
  lane.dataset.phase = next;
  const active = mode === 'playing' && (next === 'peek' || next === 'pounce');
  cat.disabled = !active;
  cat.tabIndex = active ? 0 : -1;
}

function render() {
  const writing = mode === 'playing' && held() && elapsed >= cooldown;
  const index = Math.floor(progress);
  brush.classList.toggle('writing', writing);
  if (painted !== progress) {
    for (let n = Math.min(index, Math.floor(painted)); n <= Math.max(index, Math.ceil(painted)) && n < glyphs.length; n++) {
      const reveal = Math.min(1, Math.max(0, progress - n));
      glyphs[n].style.setProperty('--reveal', (1 - reveal) * 100 + '%');
    }
    painted = progress;
  }
  if (writing && glyphs[index]) {
    const line = glyphs[index];
    const fraction = progress % 1;
    const root = letters.getBoundingClientRect();
    const bounds = line.getBoundingClientRect();
    const drift = Math.sin(fraction * Math.PI * (index % 3 + 2));
    brush.style.setProperty('--x', bounds.left - root.left + bounds.width * (.57 + drift * .16) + 'px');
    brush.style.setProperty('--y', bounds.top - root.top + bounds.height * (.12 + fraction * .83) + 'px');
    brush.style.setProperty('--angle', -40 + drift * 9 + 'deg');
  }
  papers.forEach((paper, n) => paper.classList.toggle('current', mode === 'playing' && n === Math.floor(index / 7)));
  const flow = get('flow');
  flow.style.setProperty('--flow', Math.min(100, chain / 18) + '%');
  get('flow-label').textContent = chain >= 1800 ? '疾笔' : '蓄势';
  get('score').textContent = score;
  get('marks').textContent = marks + ' / 3';
  lane.style.setProperty('--timer', Math.max(0, (deadline - elapsed) / phaseLength * 100) + '%');
}

function halt() {
  pointer = null;
  keyboard = false;
  cancelAnimationFrame(raf);
  lastFrame = 0;
}

function end(won) {
  mode = 'finished';
  scene.dataset.mode = mode;
  halt();
  phaseTo('idle', 1);
  pause.disabled = true;
  if (score > best) {
    best = score;
    try { localStorage.setItem(bestKey, String(best)); } catch {}
    get('best').textContent = best;
  }
  const lettersDone = Math.floor(progress);
  get('title').textContent = won ? (marks ? '春联写成啦' : '毫无爪印') : '猫爪盖章啦';
  get('desc').textContent = won ? (marks ? '带着几枚猫爪印，也算新春限定。' : '两幅春联落款，字字干净。') : '第三枚墨爪印落在了纸上。';
  get('result-seal').textContent = won ? '福' : '喵';
  get('result-stats').hidden = false;
  get('written').textContent = lettersDone + '/14';
  get('result-score').textContent = score;
  get('result-marks').textContent = marks;
  get('overlay').hidden = false;
  get('flow').hidden = true;
  start.textContent = '再写一局';
  start.hidden = false;
  restart.hidden = true;
  start.focus({ preventScroll: true });
  message(won ? '春风送暖千门喜 · 瑞雪迎祥万户欢' : '写字时留意扑来的方向');
  render();
  play(won ? [523, 659, 784, 1047] : [294, 220, 165]);
}

function scatterPaw() {
  marks++;
  score = Math.max(0, score - 12);
  chain = 0;
  cooldown = elapsed + 480;
  const affected = glyphs[Math.min(glyphs.length - 1, Math.floor(progress))];
  const paw = document.createElement('span');
  paw.className = 'paw';
  paw.style.setProperty('--paw-x', ['54%', '-10%', '26%'][marks - 1]);
  paw.style.setProperty('--paw-tilt', ['-24deg', '26deg', '-8deg'][marks - 1]);
  affected.append(paw);
  message(marks >= 3 ? '第三枚墨爪印！' : '落下一枚墨爪印，停笔片刻', '墨爪印 −12');
  play([166, 104]);
  if (marks >= 3) end(false);
}

function advance(time) {
  if (mode !== 'playing') return;
  const delta = lastFrame ? Math.min(65, time - lastFrame) : 0;
  lastFrame = time;
  elapsed += delta;

  if (elapsed >= deadline) {
    if (phase === 'idle') {
      const route = routes[attack % routes.length];
      lane.dataset.side = route.side;
      phaseTo('peek', Math.max(580, route.warning - Math.floor(attack / routes.length) * 65));
      message(route.text + '！', '快松手，或点猫！');
      play([698, 622]);
    } else if (phase === 'peek') {
      phaseTo('pounce', 230);
    } else if (phase === 'pounce') {
      phaseTo('leave', 410);
      if (held()) scatterPaw();
      else {
        score += 3;
        message('猫扑空了，可以接着写', '闪开 +3');
        play([420, 588]);
      }
      if (mode !== 'playing') return;
    } else {
      attack++;
      phaseTo('idle', Math.max(1080, 2650 - attack * 245));
    }
  }

  if (held() && elapsed >= cooldown) {
    const index = Math.floor(progress);
    scribble += delta;
    chain = Math.min(1950, chain + delta);
    progress = Math.min(glyphs.length, progress + delta / (chain >= 1800 ? 635 : 1040));
    if (Math.floor(progress) > index) {
      const fast = chain >= 1800;
      score += fast ? 14 : 10;
      glyphs[index].classList.add('just-done');
      play([340 + index * 22, ...(fast ? [630 + index * 14] : [])]);
      if (index === 6 && phase === 'idle') message('上联写成，继续写下联', '上联完成');
      else if ((phase === 'idle' || phase === 'leave') && (fast || scribble > 380)) message(fast ? '疾笔！写得更快，每字多得 4 分' : '稳住笔势，连续写字可加速');
      if (progress === glyphs.length) return end(true);
    }
  } else {
    chain = Math.max(0, chain - delta * 3.1);
    scribble = 0;
  }
  render();
  raf = requestAnimationFrame(advance);
}

function resume() {
  mode = 'playing';
  scene.dataset.mode = mode;
  get('overlay').hidden = true;
  start.hidden = true;
  restart.hidden = false;
  get('flow').hidden = false;
  pause.disabled = false;
  pause.textContent = '暂停';
  if (phase === 'peek' || phase === 'pounce') {
    cat.disabled = false;
    cat.tabIndex = 0;
  }
  render();
  raf = requestAnimationFrame(advance);
}

function newRound() {
  halt();
  progress = elapsed = attack = score = marks = chain = cooldown = scribble = 0;
  lane.dataset.side = 'right';
  phaseTo('idle', 2420);
  letters.querySelectorAll('.paw').forEach(paw => paw.remove());
  glyphs.forEach(glyph => glyph.classList.remove('just-done'));
  get('callout').replaceChildren();
  message('按住纸面落笔，松手收笔');
  resume();
}

function shoo() {
  if (mode !== 'playing' || (phase !== 'peek' && phase !== 'pounce')) return;
  const close = phase === 'pounce' || deadline - elapsed < 300;
  const reward = close ? 14 : 8;
  phaseTo('leave', 360);
  score += reward;
  message('橘猫缩回去了', (close ? '险险赶走 +' : '赶走 +') + reward);
  play([440, 659, 880]);
  render();
}

function togglePause() {
  if (mode === 'paused') {
    resume();
  } else if (mode === 'playing') {
    mode = 'paused';
    scene.dataset.mode = mode;
    halt();
    cat.disabled = true;
    cat.tabIndex = -1;
    get('overlay').hidden = false;
    get('result-stats').hidden = true;
    get('result-seal').textContent = '歇';
    get('title').textContent = '歇一歇';
    get('desc').textContent = '继续后，接着写这一笔。';
    start.hidden = false;
    start.textContent = '继续写';
    pause.textContent = '继续';
    start.focus({ preventScroll: true });
    render();
  }
}

start.onclick = () => {
  unlockAudio();
  if (mode === 'paused') resume();
  else newRound();
};
restart.onclick = newRound;
pause.onclick = togglePause;
cat.onclick = shoo;
get('sound').onclick = event => {
  sound = !sound;
  event.currentTarget.textContent = sound ? '有声' : '静音';
  event.currentTarget.setAttribute('aria-pressed', String(sound));
  if (sound) unlockAudio();
};
papers.forEach(paper => {
  paper.addEventListener('pointerdown', event => {
    if (mode !== 'playing' || pointer !== null || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    paper.setPointerCapture(pointer);
  });
  for (const endEvent of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    paper.addEventListener(endEvent, event => {
      if (pointer === event.pointerId) pointer = null;
    });
  }
  paper.addEventListener('keydown', event => {
    if (event.code === 'Enter' && mode === 'playing') keyboard = true;
  });
});
window.addEventListener('keydown', event => {
  if (event.code === 'Escape') {
    if (!event.repeat) togglePause();
    return;
  }
  if (mode !== 'playing') return;
  if (event.code === 'Space' && !event.target.closest?.('#sound, #pause, #restart')) {
    event.preventDefault();
    if (!event.repeat) shoo();
  } else if (event.code === 'KeyW') {
    event.preventDefault();
    keyboard = true;
  }
});
window.addEventListener('keyup', event => {
  if (event.code === 'KeyW' || event.code === 'Enter') keyboard = false;
});
window.addEventListener('blur', () => {
  if (mode === 'playing') togglePause();
});
