const get = id => document.getElementById(id);
const papers = [...document.querySelectorAll('.paper')];
const letterBox = get('letters');
const overlay = get('overlay');
const start = get('start');
const restart = get('restart');
const pause = get('pause');
const cat = get('cat');
const brush = get('brush');
const bestKey = 'cyoyo.spring-ink.best';
const glyphs = papers.flatMap(paper => {
  const verse = paper.querySelector('.verse');
  const characters = [...verse.textContent];
  verse.textContent = '';
  return characters.map(character => {
    const glyph = document.createElement('span');
    glyph.className = 'glyph';
    for (const layer of ['ghost', 'ink']) {
      const span = document.createElement('span');
      span.className = layer;
      span.textContent = character;
      glyph.append(span);
    }
    verse.append(glyph);
    return glyph;
  });
});
const letterTime = 1050;
let best = 0;
try { best = Math.max(0, Number(localStorage.getItem(bestKey)) || 0); } catch {}
get('best').textContent = best;

let mode = 'ready';
let progress = 0;
let elapsed = 0;
let nextCat = 2600;
let deadline = 0;
let marks = 0;
let shooed = 0;
let pointer = null;
let keyboard = false;
let sound = true;
let audio;
let lastFrame = 0;
let raf = 0;
const score = () => Math.floor(progress / letterTime) * 10 + shooed * 5;
const notice = message => { get('notice').textContent = message; };

function play(notes) {
  if (!sound || !audio || audio.state !== 'running') return;
  for (const [index, note] of notes.entries()) {
    const time = audio.currentTime + index * .085;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.value = note;
    volume.gain.setValueAtTime(.0001, time);
    volume.gain.exponentialRampToValueAtTime(.075, time + .018);
    volume.gain.exponentialRampToValueAtTime(.0001, time + .17);
    tone.connect(volume);
    volume.connect(audio.destination);
    tone.start(time);
    tone.stop(time + .18);
  }
}

function render() {
  const position = progress / letterTime;
  glyphs.forEach((glyph, index) => {
    const reveal = Math.min(1, Math.max(0, position - index));
    glyph.style.setProperty('--reveal', (1 - reveal) * 100 + '%');
  });
  papers.forEach((paper, index) => {
    paper.classList.toggle('current', mode === 'playing' && index === Math.floor(position / 7));
  });
  const writing = mode === 'playing' && (pointer !== null || keyboard);
  brush.classList.toggle('writing', writing);
  const glyph = glyphs[Math.floor(position)];
  if (writing && glyph) {
    const box = letterBox.getBoundingClientRect();
    const line = glyph.getBoundingClientRect();
    brush.style.setProperty('--x', (line.left - box.left + line.width * .74) + 'px');
    brush.style.setProperty('--y', (line.top - box.top + line.height * (position % 1)) + 'px');
  }
  get('score').textContent = score();
  get('marks').textContent = marks + ' / 3';
}

function halt() {
  pointer = null;
  keyboard = false;
  cancelAnimationFrame(raf);
  lastFrame = 0;
}

function setCat(visible) {
  cat.classList.toggle('alert', visible);
  cat.tabIndex = visible ? 0 : -1;
}

function panel(title, description, button, showRestart = false) {
  get('title').textContent = title;
  get('desc').textContent = description;
  start.textContent = button;
  restart.hidden = !showRestart;
  overlay.hidden = false;
  start.focus({ preventScroll: true });
}

function turnEnd(won) {
  mode = 'finished';
  halt();
  deadline = 0;
  setCat(false);
  pause.disabled = true;
  if (won && score() > best) {
    best = score();
    try { localStorage.setItem(bestKey, String(best)); } catch {}
    get('best').textContent = best;
  }
  render();
  play(won ? [523, 659, 784, 1047] : [294, 220, 165]);
  panel(won ? '春联写成啦' : '猫爪先到啦',
    (won ? '两幅春联都已写好。' : '橘猫留下了三枚爪印。') + ' 本局 ' + score() + ' 分。',
    '再写一局');
}

function advance(time) {
  if (mode !== 'playing') return;
  const delta = lastFrame ? Math.min(80, time - lastFrame) : 0;
  lastFrame = time;
  elapsed += delta;

  if (deadline && elapsed >= deadline) {
    deadline = 0;
    nextCat = elapsed + 2850;
    setCat(false);
    marks++;
    const paw = document.createElement('span');
    paw.className = 'paw';
    glyphs[Math.min(glyphs.length - 1, Math.floor(progress / letterTime) + marks - 1)].append(paw);
    get('marks').textContent = marks + ' / 3';
    notice('哎呀，留下了一枚爪印！');
    if (marks >= 3) return turnEnd(false);
    play([165, 125]);
  } else if (!deadline && elapsed >= nextCat) {
    deadline = elapsed + 1550;
    setCat(true);
    notice('橘猫扑来啦！点它或按空格');
    play([780, 620]);
  }

  if (pointer !== null || keyboard) {
    const previous = Math.floor(progress / letterTime);
    progress = Math.min(letterTime * glyphs.length, progress + delta);
    const written = Math.floor(progress / letterTime);
    if (written === glyphs.length) return turnEnd(true);
    if (written > previous) {
      play([written === 7 ? 659 : 392 + written * 12]);
      if (!deadline) notice(written === 7 ? '上联写成，继续写下联' : (written < 7 ? '正在写上联' : '正在写下联'));
    }
    render();
  } else {
    brush.classList.remove('writing');
  }
  raf = requestAnimationFrame(advance);
}

function resume() {
  mode = 'playing';
  overlay.hidden = true;
  pause.disabled = false;
  pause.textContent = '暂停';
  pause.focus({ preventScroll: true });
  setCat(Boolean(deadline));
  notice(deadline ? '橘猫扑来啦！点它或按空格' : '按住纸面写字');
  render();
  raf = requestAnimationFrame(advance);
}

function newRound() {
  halt();
  progress = elapsed = marks = shooed = deadline = 0;
  nextCat = 2600;
  letterBox.querySelectorAll('.paw').forEach(paw => paw.remove());
  resume();
}

function unlockAudio() {
  if (!sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio ??= new Audio();
  audio.resume().catch(() => {});
}

function shoo() {
  if (mode !== 'playing' || !deadline) return;
  deadline = 0;
  nextCat = elapsed + 2850;
  shooed++;
  setCat(false);
  notice('橘猫跑开啦！');
  play([440, 659, 880]);
  render();
}

function togglePause() {
  if (mode === 'paused') {
    resume();
  } else if (mode === 'playing') {
    mode = 'paused';
    halt();
    pause.textContent = '继续';
    render();
    panel('歇一歇', '继续后，从停笔的地方接着写。', '继续写', true);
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
  event.currentTarget.textContent = sound ? '音效 开' : '音效 关';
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
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    paper.addEventListener(end, event => {
      if (pointer === event.pointerId) pointer = null;
    });
  }
});
window.addEventListener('keydown', event => {
  if (event.code === 'Escape') {
    if (!event.repeat) togglePause();
    return;
  }
  if (mode !== 'playing') return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) shoo();
  } else if (event.code === 'KeyW') {
    event.preventDefault();
    keyboard = true;
  }
});
window.addEventListener('keyup', event => {
  if (event.code === 'KeyW') keyboard = false;
});
window.addEventListener('blur', () => {
  if (mode === 'playing') togglePause();
});
