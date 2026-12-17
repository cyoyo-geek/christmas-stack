(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const app = $('app'), game = $('game'), dialog = $('dialog');
  const tower = new Tower(game, onEvent);
  const balance = new BalanceStack(game, tower, onNight);
  let night = false, drag = null;
  const read = key => { try { return localStorage.getItem('xmas.' + key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem('xmas.' + key, value); } catch {} };
  const validScore = n => /^\d{1,6}$/.test(n) ? Number(n) : 0;
  const target = validScore(new URLSearchParams(location.search).get('beat'));
  let best = validScore(read('best')), muted = read('muted') === '1';
  let bestScore = validScore(read('bestScore'));
  let mode, lastTime, frame, previousBest, previousBestScore, popupTimer, starTimer, lastFall;
  const sound = window.Bells;
  const board = window.createBoard(read, save, () => sound.fx('tap'));
  let reliefPending = false;
  const starEls = Array.from($('stars').children);
  // Daily challenge: a deterministic goal per calendar day, plus a login streak.
  const dayKey = (offset = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const today = dayKey();
  const seed = Number(today.replaceAll('-', ''));
  const dailyPool = [
    { metric: 'level', unit: ' 层', label: '叠高楼', target: 8 + seed % 7 },
    { metric: 'combo', unit: ' 连', label: '稳如钟', target: 3 + seed % 4 },
    { metric: 'acc', unit: '%', label: '神准手', target: 70 + seed % 4 * 5 }
  ];
  const daily = dailyPool[seed % dailyPool.length];
  let dailyRec = {};
  try { dailyRec = JSON.parse(read('daily')) || {}; } catch {}
  function dailyStreak() {
    return dailyRec.day === today || dailyRec.day === dayKey(-1) ? (dailyRec.streak || 0) : 0;
  }

  function updateSound() {
    $('audio').querySelector('use').setAttribute('href', muted ? '#muted' : '#volume');
    $('audio').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    $('audio').setAttribute('aria-pressed', String(!muted));
    sound.setEnabled(!muted);
  }

  function scene(next) {
    mode = next;
    app.dataset.screen = next;
    app.dataset.night = String(night);
    $('balanceHUD').hidden = !night;
    $('stars').hidden = night;
    $('best').hidden = night;
    $('unit').textContent = night ? '盒' : '层';
    game.setAttribute('aria-label',night ? '拖动定位，松手投放，方向键移动，上键旋转，空格放下' : '放下礼物，点一下或按空格键');
    $('help').hidden = next !== 'home';
    $('openBoard').hidden = next !== 'home';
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
    if (night) {
      balance.advance(elapsed);
      const alarm = $('countdown');
      const showTime = balance.deadline && balance.phase === 'aim';
      alarm.hidden = !showTime;
      if (showTime) {
        const seconds = Math.ceil(balance.remaining);
        if (alarm.dataset.seconds !== String(seconds)) {
          alarm.dataset.seconds = seconds;
          alarm.textContent = '影鹿松手倒计时 ' + seconds + ' 秒';
        }
      }
      if (balance.level >= 2) $('drift').firstElementChild.style.left = (50 + balance.drift*2.25)+'%';
    } else tower.advance(elapsed);
    // Pulse forecast: warns one block ahead, part of the readable tension wave.
    const warn = !night && tower.phase === 'swing' && tower.nextPulse > 0;
    if ($('forecast').hidden === warn) $('forecast').hidden = !warn;
    if (mode === 'play') frame = requestAnimationFrame(tick);
  }
  function show(which, heading) {
    for (const id of ['rules', 'break', 'result','nightResult']) $(id).hidden = which !== id;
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
  // Danger badge mirrors tower width tier. Pure HUD readout, never feeds back.
  function syncDanger() {
    const tier = tower.dangerLevel(), el = $('danger');
    el.hidden = tier === 0;
    if (tier) {
      el.dataset.level = tier;
      el.textContent = tier === 2 ? '危险' : '摇晃';
    }
  }
  function home() {
    dialog.close();
    night = false;
    window.setStorm(null);
    scene('home');
    altitude(0);
    $('high').textContent = best;
    $('invite').hidden = !target;
    $('hint').hidden = !!target;
    $('invite').textContent = '好友叠了 ' + target + ' 层，你能超过吗？';
    $('dailyChallenge').textContent = '今日挑战 · ' + daily.label + ' ' + daily.target + daily.unit +
      (dailyRec.day === today ? ' ✓' : '') + (dailyStreak() > 1 ? ' ｜ 连续 ' + dailyStreak() + ' 天' : '');
    $('start').querySelector('span').textContent = target ? '接受挑战' : '经典冲榜';
  }
  function start(isNight = false) {
    dialog.close();
    night = isNight === true;
    drag = null;
    window.setStorm(null);
    clearTimeout(popupTimer);
    clearTimeout(starTimer);
    $('guide').hidden = false;
    $('shield').hidden = true;
    reliefPending = false;
    $('pop').hidden = true;
    $('score').textContent = '0';
    $('pts').textContent = '0 分';
    $('high').textContent = best;
    previousBest = best;
    previousBestScore = bestScore;
    lastFall = 0;
    marks(0);
    altitude(0);
    $('danger').hidden = true;
    $('forecast').hidden = true;
    $('guide').textContent = night ? '左右拖动，松手放下' : '对准烟囱，点击放下礼物';
    if (night) {
      $('pts').textContent='0 厘米';
      balance.start();
      updateNight();
    } else tower.start();
    scene('play');
    sound.fx('tap');
  }
  function updateNight() {
    $('score').textContent = balance.level;
    $('pts').textContent = balance.record + ' 厘米';
    $('material').textContent = balance.aim.material.label;
    $('drift').hidden = balance.level<2;
    $('conditions').textContent = balance.weather.label;
    $('conditions').dataset.danger = String(balance.weather.scary);
    $('rotate').disabled = false;
    window.setStorm(balance.weather);
    altitude(Math.round(balance.record / 18));
  }
  function onNight(event) {
    if (event === 'stack') {
      sound.fx('perfect',balance.level%5);
      updateNight();
      if (balance.weather.scary) sound.fx('heartbeat');
    } else if (event === 'drop') {
      drag = null;
      $('guide').hidden = true;
      $('rotate').disabled = true;
      sound.fx('drop');
    } else if(event === 'end') {
      scene('end');
      const old = Number(read('nightBest')) || 0;
      const high = Math.max(balance.record,old);
      if (high > old) save('nightBest',high);
      $('nightCause').textContent = balance.reason;
      $('heightResult').textContent = balance.record + ' 厘米';
      $('nightRecord').textContent = '落稳 ' + balance.level + ' 盒 · 本机最高 ' + high + ' 厘米';
      show('nightResult',high>old?'平衡新纪录！':'惊魂平衡');
    } else sound.fx(event==='turn'?'tap':event);
  }
  function pause() {
    if (mode !== 'play') return;
    drag = null;
    balance.axis = 0;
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
  const stages = {5:'雪村奠基！', 10:'极光出现了！', 15:'穿过云层啦！', 20:'北极近在眼前！', 25:'圣诞快乐！'};
  const giftCall = {gold:'金铃赐福！', candy:'糖果减速！', ginger:'姜饼稳如山！'};
  function onEvent(event, kind = 'normal') {
    if (event === 'end') { result(); return; }
    sound.fx(event, tower.streak, kind);
    if (event === 'rescue') { reliefPending = true; return; }
    if (event === 'save') {
      clearTimeout(starTimer);
      marks(0);
      $('shield').hidden = true;
      popup('驯鹿接住啦！再试一次');
      return;
    }
    if (event === 'drop') { $('guide').hidden = true; return; }
    if (event === 'miss') {
      // Cosmetic topple: grade the fall, play its tiered crash, then let
      // the existing miss timer carry on to 'over' -> end. No state change.
      lastFall = tower.collapse();
      sound.fx('collapse', lastFall);
      popup('');
      return;
    }
    const level = tower.level;
    if (level > best) {
      best = level;
      save('best', best);
      $('high').textContent = best;
    }
    $('score').textContent = level;
    $('pts').textContent = tower.score + ' 分';
    altitude(level);
    syncDanger();
    const earned = tower.shield && $('shield').hidden;
    $('shield').hidden = !tower.shield;
    const relief = reliefPending;
    reliefPending = false;
    clearTimeout(starTimer);
    const bonus = event === 'bonus';
    const streakMark = event === 'streak';
    marks(streakMark ? 3 : bonus ? 3 : tower.streak % 3);
    if (bonus || streakMark) starTimer = setTimeout(() => marks(tower.streak % 3), 630);
    if (streakMark) popup(tower.streak + ' 连击！稳如圣诞老人');
    else if (level % 25 === 0) popup('圣诞快乐！');
    else if (target && level === target + 1) popup('超过好友！');
    else if (earned) popup('解锁驯鹿护航！');
    else if (relief) popup('圣诞救援！放慢一点');
    else if (bonus && !lastWidthAtLimit()) popup(kind === 'gold' ? '金铃连击！礼盒变宽' : '完美三连！礼盒变宽');
    else if (giftCall[kind]) popup(giftCall[kind]);
    else if (stages[level]) popup(stages[level]);
    else if (event === 'near') popup('差一点！');
    else if (event === 'perfect' || bonus) popup(tower.streak > 1 ? '完美 × ' + tower.streak : '完美！');
    else if (level % 5 === 0) popup(level + ' 层！');
    else popup('+1');
  }
  function lastWidthAtLimit() {
    const n = tower.boxes.length;
    return tower.boxes[n-1].w === tower.boxes[n-2].w;
  }
  function result() {
    scene('end');
    const n = tower.level;
    const record = n > previousBest;
    const newHighScore = tower.score > bestScore;
    if (record || newHighScore) sound.fx('record');
    if (newHighScore) {
      bestScore = tower.score;
      save('bestScore', bestScore);
    }
    $('points').textContent = n;
    $('finalScore').textContent = tower.score;
    $('bestScore').textContent = bestScore;
    $('combo').textContent = tower.longest + ' 次';
    $('finalHigh').textContent = best + ' 层';
    const acc = tower.accuracy();
    const grade = acc >= .95 ? 'S' : acc >= .85 ? 'A' : acc >= .7 ? 'B' : acc >= .55 ? 'C' : 'D';
    $('grade').textContent = grade;
    $('accuracy').textContent = Math.round(acc * 100) + '%';
    // Daily challenge: measure this run, then update the streak at most once per day.
    const metric = { level: n, combo: tower.longest, acc: Math.round(acc * 100) }[daily.metric];
    const cleared = metric >= daily.target;
    let streak = dailyRec.streak || 0;
    if (cleared && dailyRec.day !== today) {
      streak = dailyRec.day === dayKey(-1) ? streak + 1 : 1;
      dailyRec = { day: today, streak };
      save('daily', JSON.stringify(dailyRec));
    }
    $('dailyResult').textContent = cleared
      ? '今日挑战达成！连续 ' + streak + ' 天' :
      '今日挑战 · ' + daily.label + ' ' + metric + ' / ' + daily.target + daily.unit;
    $('rank').textContent = n >= 25 ? '圣诞造梦师' : n >= 20 ? '北极塔尖守护者' :
      n >= 10 ? '极光建筑师' : n >= 5 ? '雪村包工头' : '见习小精灵';
    // Grade the wreck as a story worth retelling, never blame the weather.
    const fallout = ['', '礼盒轻轻滑落，塔还稳得住。',
      '哗啦——半座塔塌了！这一塌够精彩。',
      '轰然倒塌！这场雪崩值得吹一年。'][lastFall] || '';
    $('fallout').textContent = fallout;
    $('fallout').hidden = !fallout;
    $('fallout').dataset.tier = lastFall;
    const gapText = n === 0 && previousBest === 0 ? '' :
      record ? '领先旧纪录 ' + (n - previousBest) + ' 层！' :
      n === previousBest ? '追平最高纪录，再叠一层就超越了' :
      '距离最高纪录还差 ' + (previousBest - n) + ' 层';
    $('gap').textContent = gapText + (newHighScore ?
      (gapText ? ' ｜ ' : '') + '得分破纪录 +' + (tower.score - previousBestScore) : '');
    $('challenge').hidden = !target;
    $('challenge').textContent = n > target ? '超过好友 ' + (n-target) + ' 层！' :
      n === target ? '打成平手，再叠一层就赢了！' : '再叠 ' + (target+1-n) + ' 层就能超过好友';
    $('feedback').textContent = '';
    $('shareLink').hidden = true;
    show('result', record ? '新纪录！' : '本局成绩');
    board.finish({level:n, score:tower.score, combo:tower.longest, accuracy:Math.round(acc * 100)});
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
  $('start').onclick = $('again').onclick = $('toClassic').onclick = () => start(false);
  $('nightStart').onclick = $('tryNight').onclick = () => start(true);
  $('restart').onclick = () => start(night);
  $('rotate').onclick = () => { if (night && mode==='play') balance.rotate(); game.focus({preventScroll:true}); };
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
      if (!night) tower.drop();
      else if (balance.phase === 'aim') {
        drag = event.pointerId;
        game.setPointerCapture(drag);
        balance.aimAt(event.clientX);
      }
    }
  });
  game.addEventListener('pointermove',e=>{ if (e.pointerId===drag) balance.aimAt(e.clientX); });
  game.addEventListener('pointercancel',()=>{drag=null;});
  game.addEventListener('pointerup',e=>{
    if (mode==='play' && night && e.pointerId===drag) {
      drag=null;
      balance.aimAt(e.clientX);
      balance.drop();
    }
  });
  game.addEventListener('click', event => {
    if (mode === 'play' && event.detail === 0) (night ? balance : tower).drop();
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
    if ($('board').open) return;
    if (dialog.open) {
      if (mode === 'pause' && event.code === 'KeyP') resume();
      else if (mode === 'end' && (event.code === 'Space' || event.code === 'Enter') &&
        !event.target.closest('button')) {
        event.preventDefault();
        start(night);
      }
      return;
    }
    if (mode==='play' && night && ['ArrowLeft','ArrowRight','ArrowUp','KeyR'].includes(event.code)) {
      event.preventDefault();
      if(event.code==='ArrowUp'||event.code==='KeyR') balance.rotate();
      else balance.axis=event.code==='ArrowLeft'?-1:1;
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      pause();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (event.target.closest('button,a')) return;
      event.preventDefault();
      if (mode === 'play') (night ? balance : tower).drop();
      else if (mode === 'home') start();
    }
  });
  window.addEventListener('keyup',e=>{ if (e.code==='ArrowLeft'||e.code==='ArrowRight') balance.axis=0; });
  window.addEventListener('resize', () => { tower.resize(); if (night) balance.paint(); });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  updateSound();
  home();
})();
