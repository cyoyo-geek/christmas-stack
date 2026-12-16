(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const app = $('app'), game = $('game'), dialog = $('dialog');
  const tower = new Tower(game, onEvent);
  const read = key => { try { return localStorage.getItem('xmas.' + key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem('xmas.' + key, value); } catch {} };
  const validScore = n => /^\d{1,6}$/.test(n) ? Number(n) : 0;
  const target = validScore(new URLSearchParams(location.search).get('beat'));
  let best = validScore(read('best')), muted = read('muted') === '1';
  let mode, lastTime, frame, previousBest, popupTimer, starTimer;
  const sound = window.Bells;
  const starEls = Array.from($('stars').children);

  function updateSound() {
    $('audio').querySelector('use').setAttribute('href', muted ? '#muted' : '#volume');
    $('audio').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    $('audio').setAttribute('aria-pressed', String(!muted));
    sound.setEnabled(!muted);
  }

  function scene(next) {
    mode = next;
    app.dataset.screen = next;
    $('help').hidden = next !== 'home';
    $('pause').hidden = next === 'home';
    $('home').hidden = next !== 'home';
    $('hud').hidden = next === 'home';
    sound.scene(next);
    cancelAnimationFrame(frame);
    if (next === 'play') {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
      game.focus({preventScroll:true});
    }
  }
  function tick(now) {
    const elapsed = Math.max(0, Math.min(.05, (now - lastTime) / 1000));
    lastTime = now;
    tower.advance(elapsed);
    if (mode === 'play') frame = requestAnimationFrame(tick);
  }
  function show(which, heading) {
    for (const id of ['rules', 'break', 'result']) $(id).hidden = which !== id;
    $('heading').textContent = heading;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function marks(n) {
    starEls.forEach((star, i) => star.classList.toggle('lit', i < n));
    $('stars').setAttribute('aria-label', '连续完美 ' + n + ' 次');
  }
  function altitude(level) {
    window.setAltitude(level);
    const distance = Math.min(1, Math.max(0, level - 3) * .049);
    $('village').style.transform = 'translateY(' + (distance * 100) + '%)';
  }
  function home() {
    dialog.close();
    scene('home');
    altitude(0);
    $('high').textContent = best;
    $('invite').hidden = !target;
    $('hint').hidden = !!target;
    $('invite').textContent = '好友叠了 ' + target + ' 层，你能超过吗？';
    $('start').querySelector('span').textContent = target ? '接受挑战' : '开始游戏';
  }
  function start() {
    dialog.close();
    clearTimeout(popupTimer);
    clearTimeout(starTimer);
    $('guide').hidden = false;
    $('pop').hidden = true;
    $('score').textContent = '0';
    $('high').textContent = best;
    previousBest = best;
    marks(0);
    altitude(0);
    tower.start();
    scene('play');
    sound.fx('tap');
  }
  function pause() {
    if (mode !== 'play') return;
    scene('pause');
    show('break', '游戏暂停');
  }
  function resume() {
    dialog.close();
    scene('play');
  }
  function popup(text) {
    clearTimeout(popupTimer);
    $('pop').hidden = true;
    if (!text) return;
    $('pop').textContent = text;
    void $('pop').offsetWidth;
    $('pop').hidden = false;
    popupTimer = setTimeout(() => { $('pop').hidden = true; }, 780);
  }
  function onEvent(event) {
    if (event === 'end') { result(); return; }
    sound.fx(event, tower.streak);
    if (event === 'drop') { $('guide').hidden = true; return; }
    if (event === 'miss') { popup(''); return; }
    const level = tower.level;
    if (level > best) {
      best = level;
      save('best', best);
      $('high').textContent = best;
    }
    $('score').textContent = level;
    altitude(level);
    clearTimeout(starTimer);
    if (event === 'bonus') {
      marks(3);
      starTimer = setTimeout(() => marks(0), 630);
      popup(level % 25 === 0 ? '圣诞快乐！' :
        lastWidthAtLimit() ? '完美 × ' + tower.streak : '完美三连！礼盒变宽');
    } else {
      marks(tower.streak % 3);
      if (target && level === target + 1) popup('超过好友！');
      else if (level === 10) popup('极光出现了！');
      else if (level % 25 === 0) popup('圣诞快乐！');
      else if (event === 'perfect') popup(tower.streak > 1 ? '完美 × ' + tower.streak : '完美！');
      else if (level % 5 === 0) popup(level + ' 层！');
      else popup('+1');
    }
  }
  function lastWidthAtLimit() {
    const n = tower.boxes.length;
    return tower.boxes[n-1].w === tower.boxes[n-2].w;
  }
  function result() {
    scene('end');
    const n = tower.level;
    const record = n > previousBest;
    if (record) sound.fx('record');
    $('points').textContent = n;
    $('combo').textContent = tower.longest + ' 次';
    $('finalHigh').textContent = best + ' 层';
    $('rank').textContent = n >= 25 ? '圣诞造梦师' : n >= 20 ? '北极塔尖守护者' :
      n >= 10 ? '极光建筑师' : n >= 5 ? '雪村包工头' : '见习小精灵';
    $('challenge').hidden = !target;
    $('challenge').textContent = n > target ? '超过好友 ' + (n-target) + ' 层！' :
      n === target ? '打成平手，再叠一层就赢了！' : '再叠 ' + (target+1-n) + ' 层就能超过好友';
    $('feedback').textContent = '';
    $('shareLink').hidden = true;
    show('result', record ? '新纪录！' : '本局成绩');
  }

  async function share() {
    const n = tower.level;
    const url = new URL(/^https?:$/.test(location.protocol) && !['localhost','127.0.0.1'].includes(location.hostname)
      ? location.origin + location.pathname : 'https://cyoyo-geek.github.io/christmas-stack/');
    if (n) url.searchParams.set('beat', n);
    const message = n ? '我在《圣诞叠叠乐》叠了 ' + n + ' 层，你能超过我吗？' : '一起玩《圣诞叠叠乐》，比比谁叠得高！';
    const data = {title:'圣诞叠叠乐', text:message, url:url.href};
    $('feedback').textContent = '';
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share(data); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(message + ' ' + url.href);
      $('feedback').textContent = '已复制挑战链接，发给好友吧！';
    } catch {
      $('shareLink').value = url.href;
      $('shareLink').hidden = false;
      $('shareLink').select();
      $('feedback').textContent = '选中并复制上方链接';
    }
  }

  document.addEventListener('pointerdown', () => sound.unlock(), {capture:true});
  $('start').onclick = $('again').onclick = $('restart').onclick = start;
  $('pause').onclick = pause;
  $('resume').onclick = resume;
  $('help').onclick = () => { sound.fx('tap'); show('rules', '玩法说明'); };
  $('gotit').onclick = () => { sound.fx('tap'); dialog.close(); };
  $('share').onclick = share;
  document.querySelectorAll('.exit').forEach(button => button.onclick = home);
  $('audio').onclick = () => {
    muted = !muted;
    save('muted', muted ? '1' : '0');
    updateSound();
    if (!muted) sound.fx('tap');
    if (mode === 'play') game.focus({preventScroll:true});
    else $('audio').blur();
  };
  game.addEventListener('pointerdown', event => {
    if (mode === 'play' && event.isPrimary && event.button === 0) {
      event.preventDefault();
      game.focus({preventScroll:true});
      tower.drop();
    }
  });
  game.addEventListener('click', event => {
    if (mode === 'play' && event.detail === 0) tower.drop();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (mode === 'pause') resume();
    else if (mode === 'end') home();
    else dialog.close();
  });
  document.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    if (event.repeat) {
      if (['Space','Enter','Escape','KeyP'].includes(event.code)) event.preventDefault();
      return;
    }
    sound.unlock();
    if (dialog.open) {
      if (mode === 'pause' && event.code === 'KeyP') resume();
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      pause();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (event.target.closest('button')) return;
      event.preventDefault();
      if (mode === 'play') tower.drop();
      else if (mode === 'home') start();
    }
  });
  window.addEventListener('resize', () => tower.resize());
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  updateSound();
  home();
})();
