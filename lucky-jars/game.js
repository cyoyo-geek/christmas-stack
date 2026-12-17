import { buildScene } from './scene.js';

const get = id => document.getElementById(id);
const start = get('start');
const pause = get('pause');
const overlay = get('overlay');
const restart = get('restart');
const levels = get('levels');
const notice = get('notice');
const key = 'cyoyo.lucky-jars.best';
const duration = 30000;
const options = {
  easy: {interval:1050, stay:2600, risk:.20, limit:3},
  normal: {interval:770, stay:2020, risk:.28, limit:4},
  hard: {interval:500, stay:1500, risk:.34, limit:5}
};
let difficulty = options.normal;
let audio;
let sound = true;
let best = 0;
let mode = 'ready';
let time = 0;
let next = 0;
let feedbackUntil = 0;
let score = 0;
let chain = 0;
let topChain = 0;
let hits = 0;
let lastFrame = 0;
try { best = Math.max(0, Number(localStorage.getItem(key)) || 0); } catch {}
get('best').textContent = best;

function audioReady() {
  if(!sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if(!Audio) return;
  audio ??= new Audio();
  audio.resume().catch(()=>{});
}

function play(notes) {
  if(!sound || audio?.state!=='running') return;
  notes.forEach((frequency,index)=>{
    const when = audio.currentTime+index*.065;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = index ? 'sine' : 'triangle';
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(.001,when);
    gain.gain.exponentialRampToValueAtTime(.075,when+.011);
    gain.gain.exponentialRampToValueAtTime(.0001,when+.19);
    tone.connect(gain).connect(audio.destination);
    tone.start(when);
    tone.stop(when+.2);
  });
}

function boot() {
  const board = buildScene(get('world'));
  const cells = board.slots.map((slot,index)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.onclick = ()=>hit(cell);
    const cell = {...slot,button,index,kind:-1,born:0};
    get('targets').append(button);
    return cell;
  });

  function layout() {
    board.layout();
    cells.forEach(({x,z,button})=>{
      const position = board.project(x,.85,z);
      const edge = board.project(x+.93,.85,z);
      Object.assign(button.style, {
        left:position.x+'px', top:position.y+'px',
        width:2*(edge.x-position.x)+'px', height:Math.max(44,1.75*(edge.x-position.x))+'px'
      });
    });
    board.frame(time,0);
  }
  new ResizeObserver(layout).observe(get('world'));
  layout();

  function setCell(cell,kind) {
    cell.kind = kind;
    cell.born = time;
    cell.jars.forEach((jar,index)=>{ jar.visible = index===kind; });
    cell.button.hidden = kind<0;
    if(kind>=0) {
      cell.button.setAttribute('aria-label', (kind ? '青罐' : '福罐')+'，第 '+(cell.index+1)+' 格');
      cell.jars[kind].scale.setScalar(.18);
    }
  }

  function stats() {
    get('score').textContent = score;
    get('combo').textContent = '连击 '+chain;
    get('time').textContent = (Math.max(0,duration-time)/1000).toFixed(1);
  }

  function message(text,bad) {
    notice.textContent = text;
    notice.classList.toggle('bad',bad);
    feedbackUntil = time+850;
  }

  function hit(cell) {
    if(mode!=='playing' || cell.kind<0) return;
    const cold = cell.kind===1;
    board.burst(cell,cold,time);
    setCell(cell,-1);
    if(cold) {
      chain = 0;
      score = Math.max(0,score-10);
      message('青罐 −10',true);
      play([200,137]);
    } else {
      hits++;
      chain++;
      topChain = Math.max(topChain,chain);
      const points = 10+Math.min(5,chain-1)*3;
      score += points;
      message('+'+points+(chain>1 ? '　'+chain+' 连击' : ''),false);
      play([340,530+Math.min(chain,8)*45,790]);
    }
    stats();
  }

  function spawn(forceLucky = false) {
    const free = cells.filter(cell=>cell.kind<0);
    if(free.length>cells.length-difficulty.limit) {
      const cell = free[Math.floor(Math.random()*free.length)];
      const lucky = forceLucky || !cells.some(item=>item.kind===0) || Math.random()>=difficulty.risk;
      setCell(cell,lucky ? 0 : 1);
    }
    next = time+difficulty.interval;
  }

  function panel(title,description,action,paused) {
    get('title').textContent = title;
    get('desc').textContent = description;
    start.textContent = action;
    levels.hidden = paused;
    restart.hidden = !paused;
    overlay.hidden = false;
    start.focus({preventScroll:true});
  }

  function finish() {
    mode = 'finished';
    pause.disabled = true;
    cells.forEach(cell=>setCell(cell,-1));
    notice.textContent = '';
    if(score>best) {
      best = score;
      try { localStorage.setItem(key,String(score)); } catch {}
      get('best').textContent = best;
    }
    stats();
    play([440,587,740,880]);
    panel('收槌纳福','得分 '+score+' · 敲碎 '+hits+' 个福罐 · 最高 '+topChain+' 连击','再来一局',false);
  }

  function resume() {
    mode = 'playing';
    overlay.hidden = true;
    pause.disabled = false;
    pause.textContent = '暂停';
    pause.focus({preventScroll:true});
    audioReady();
  }
  function newRound() {
    difficulty = options[document.querySelector('input[name=level]:checked').value];
    time = score = chain = topChain = hits = feedbackUntil = 0;
    notice.textContent = '';
    cells.forEach(cell=>setCell(cell,-1));
    board.resetEffects();
    stats();
    spawn(true);
    resume();
  }
  function togglePause() {
    if(mode==='paused') resume();
    else if(mode==='playing') {
      mode = 'paused';
      pause.textContent = '继续';
      panel('歇一歇','剩余时间与得分已保留。','继续敲',true);
    }
  }
  start.onclick = ()=>mode==='paused' ? resume() : newRound();
  restart.onclick = newRound;
  pause.onclick = togglePause;
  get('sound').onclick = event=>{
    sound = !sound;
    event.currentTarget.textContent = sound ? '音效 开' : '音效 关';
    event.currentTarget.setAttribute('aria-pressed',String(sound));
    if(sound) audioReady();
  };
  window.addEventListener('blur',()=>{
    if(mode==='playing') togglePause();
  });
  window.addEventListener('keydown',event=>{
    if(event.code==='Escape' && !event.repeat) togglePause();
    if(mode==='playing' && !event.repeat && /^Digit[1-9]$/.test(event.code)) {
      hit(cells[Number(event.code.slice(-1))-1]);
    }
  });

  cells.forEach(cell=>setCell(cell,0));
  cells.forEach(cell=>{cell.button.hidden = true;});
  function frame(now) {
    const delta = lastFrame ? Math.min(now-lastFrame,80) : 0;
    lastFrame = now;
    if(mode==='playing') {
      time = Math.min(duration,time+delta);
      if(time>=duration) finish();
      else {
        for(const cell of cells) {
          if(cell.kind<0) continue;
          const age = time-cell.born;
          if(age>=difficulty.stay) {
            if(cell.kind===0) chain = 0;
            setCell(cell,-1);
          } else {
            const jar = cell.jars[cell.kind];
            const pop = Math.min(1,age/155);
            jar.scale.setScalar(.18+.82*(1-(1-pop)**3));
            jar.rotation.y = Math.sin(age*.005)*.13;
          }
        }
        if(time>=next) spawn();
        if(time>=feedbackUntil && notice.textContent) notice.textContent = '';
        stats();
      }
    } else if(mode==='ready') {
      cells.forEach((cell,i)=>{
        cell.jars[0].scale.setScalar(.86+Math.sin(now*.003+i)*.035);
      });
    }
    board.frame(time,mode==='playing' ? delta : 0);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

try {
  boot();
} catch (error) {
  get('title').textContent = '展台暂不可用';
  get('desc').textContent = '这场庙会需要支持 WebGL 的浏览器。';
  levels.hidden = true;
  start.hidden = true;
  console.error(error);
}
