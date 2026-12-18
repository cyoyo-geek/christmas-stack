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
  // Playful sound moods: 0 off, 1 light (default), 2 full comic.
  const tauntRaw = read('taunt');
  let taunt = tauntRaw === null ? 1 : Math.max(0, Math.min(2, Number(tauntRaw) || 0));
  const TAUNT_NAMES = ['关闭', '轻度', '滑稽'];
  let lastTaunt = 0, firstTauntTip = true;
  let bestScore = validScore(read('bestScore'));
  let mode, lastTime, frame, previousBest, previousBestScore, popupTimer, starTimer, lastFall;
  let review, reviewTime;
  const REVIEW_SWEEP = 1.7, REVIEW_HOLD = .85;
  const sound = window.Bells;
  const board = window.createBoard(read, save, () => sound.fx('tap'));
  const feedback = window.createFeedback(read, save, () => sound.fx('tap'));
  let reliefPending = false;
  let season = read('season') === 'cold' ? 'cold' : 'warm';
  let lightsShown = false;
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
  // Milestone titles grant an extra score multiplier on top of the clear bonus.
  const dailyTitles = [
    { days: 30, name: '圣诞传奇', bonus: .2 },
    { days: 7, name: '雪夜守望者', bonus: .1 },
    { days: 3, name: '自律精灵', bonus: .05 }
  ];
  const dailyTitle = streak => dailyTitles.find(t => streak >= t.days) || null;

  function updateSound() {
    $('audio').querySelector('use').setAttribute('href', muted ? '#muted' : '#volume');
    $('audio').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    $('audio').setAttribute('aria-pressed', String(!muted));
    sound.setEnabled(!muted);
  }

  function syncTaunt() {
    $('tauntToggle').textContent = '趣味音效 · ' + TAUNT_NAMES[taunt];
    sound.setTaunt(taunt);
  }

  // Mood layer on top of the base placement cue. Classic only; the storm
  // keeps its own physical/weather sounds untouched. Light = quieter,
  // rate-limited taunts; full = louder with a second raspberry + giggle.
  function emote(event, quality) {
    if (night || !taunt) return;
    const now = performance.now();
    if (event === 'perfect' || event === 'bonus' || event === 'streak') {
      sound.fx('cheer', tower.streak);
      return;
    }
    if (event === 'near' || (event === 'land' && quality < .72)) {
      if (now - lastTaunt < (taunt >= 2 ? 1400 : 2600)) return;
      lastTaunt = now;
      sound.fx('taunt');
      // Defer past the main "+1 / 完美" popup (780ms) so it isn't overwritten.
      if (firstTauntTip) {
        firstTauntTip = false;
        save('tauntTip', '1');
        setTimeout(() => popup('差一点？驯鹿在偷笑 · 暂停菜单可调趣味音效'), 900);
      }
      return;
    }
    if (event === 'miss') sound.fx('boing');
  }

  // Flying-gift HUD: a read-only preview of the gift auto-armed for the next
  // box. The little mark names it; red tint flags a curse. Idempotent.
  const giftLabel = {
    turbo: ['涡轮糖', '慢'], mirror: ['糖霜镜', '宽'], double: ['双倍铃', '×2'],
    banana: ['香蕉皮', '快'], ink: ['墨水弹', '窄']
  };
  // One plain-language line per gift. Shared by the catch popup and the
  // persistent effect plate so the two never tell different stories.
  const giftEffectText = {
    turbo: '涡轮糖 · 摆动变慢', mirror: '糖霜镜 · 完美区放宽', double: '双倍铃 · 得分翻倍',
    banana: '香蕉皮 · 摆动加速', ink: '墨水弹 · 完美区收窄'
  };
  const BAD_GIFTS = ['banana', 'ink'];
  function syncGift() {
    const slot = $('giftSlot'), kind = tower.slot;
    if (slot.dataset.kind === (kind || '')) return;
    slot.dataset.kind = kind || '';
    const tr = window.t || (s => s);
    if (!kind) {
      slot.hidden = false;
      slot.removeAttribute('data-tier');
      slot.dataset.empty = '1';
      $('giftMark').textContent = '·';
      slot.setAttribute('aria-label', tr('飞掠礼物：接住后自动生效'));
      return;
    }
    slot.removeAttribute('data-empty');
    slot.hidden = false;
    slot.dataset.tier = BAD_GIFTS.includes(kind) ? 'bad' : 'good';
    const label = giftLabel[kind] || [kind, '?'];
    $('giftMark').textContent = label[1];
    slot.setAttribute('aria-label', `${label[0]} · ${tr('下一盒生效')}`);
    slot.classList.remove('armed');
    void slot.offsetWidth;
    slot.classList.add('armed');
  }

  // The effect plate sits in the player's gaze for the whole cycle: armed
  // (◈, next box) → active (▶, this box) → gone. It also carries the older
  // pulse speed-up warning, so the two never fight over the same element.
  // i18n's MutationObserver translates textContent when we write a key.
  let forecastState = '', forecastKey = '';
  function syncForecast() {
    const el = $('forecast');
    let state = '', tone = '', text = '';
    const active = !night && tower.boxEffect && tower.phase === 'swing';
    const kind = active ? tower.boxEffect : tower.slot;
    if (kind && !night) {
      state = active ? 'active' : 'arm';
      tone = BAD_GIFTS.includes(kind) ? 'bad' : 'good';
      text = giftEffectText[kind] || kind;
    } else if (!night && tower.phase === 'swing' && tower.nextPulse > 0) {
      state = 'warn'; tone = 'warn'; text = '下一盒加速！';
    }
    if (!state) {
      if (!el.hidden) el.hidden = true;
      forecastState = forecastKey = '';
      return;
    }
    // Compare against our own key, never textContent: i18n rewrites it.
    if (state !== forecastState || text !== forecastKey) {
      forecastState = state;
      forecastKey = text;
      el.dataset.state = state;
      el.dataset.tone = tone;
      el.textContent = text;
    }
    if (el.hidden) el.hidden = false;
  }

  function scene(next, fresh = false) {
    mode = next;
    app.dataset.screen = next;
    app.dataset.night = String(night);
    $('balanceHUD').hidden = !night;
    $('chime').hidden = night || next === 'home' || next === 'review';
    $('giftSlot').hidden = night || next !== 'play';
    $('stars').hidden = night;
    $('best').hidden = night;
    $('unit').textContent = night ? '盒' : '层';
    game.setAttribute('aria-label',night ? '拖动定位，松手投放，方向键移动，上键旋转，空格放下' : '放下礼物，点一下或按空格键');
    $('help').hidden = next !== 'home';
    $('openBoard').hidden = next !== 'home';
    $('pause').hidden = next === 'home' || next === 'review';
    $('home').hidden = next !== 'home';
    $('hud').hidden = next === 'home' || next === 'review';
    sound.scene(next, fresh);
    cancelAnimationFrame(frame);
    if (next === 'play' || next === 'review') {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
      game.focus({preventScroll:true});
    }
  }
  function tick(now) {
    const elapsed = Math.max(0, Math.min(.05, (now - lastTime) / 1000));
    lastTime = now;
    if (mode === 'review') {
      reviewTime += elapsed;
      if (reviewTime >= REVIEW_SWEEP + REVIEW_HOLD) finishReview();
      else {
        repaint();
        frame = requestAnimationFrame(tick);
      }
      return;
    }
    if (night) {
      balance.advance(elapsed);
      const wob=balance.wobble(), meter=$('wobbleMeter');
      if (meter.dataset.value !== String(wob)) {
        meter.dataset.value=wob;
        meter.dataset.level=wob>=70?'high':wob>=40?'mid':'low';
        meter.firstElementChild.style.width=wob+'%';
        $('wobbleText').textContent=wob;
      }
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
      // Wind strip mirrors windAt(): lit/red only during the pushing beat.
      const blow = !!balance.weather.gust && balance.windAt() > 0 && balance.steady <= 0;
      const windMeter = $('windMeter');
      const phase = blow ? 'blow' : 'calm';
      if (windMeter.dataset.phase !== phase) {
        windMeter.dataset.phase = phase;
        $('windLabel').textContent = blow ? '风力 · 吹！稳住' : '风力 · 间歇 · 可落盒';
      }
    } else {
      tower.advance(elapsed);
      const usable = tower.phase === 'swing' && tower.chimes > 0 && tower.chime <= 0;
      if ($('chime').disabled === usable) $('chime').disabled = !usable;
      syncGift();
    }
    syncForecast();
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
    review = null;
    night = false;
    window.setStorm(null);
    window.setNightLights?.(false);
    scene('home');
    altitude(0);
    $('high').textContent = best;
    $('invite').hidden = !target;
    $('hint').hidden = !!target;
    $('invite').textContent = '好友叠了 ' + target + ' 层，你能超过吗？';
    const streak = dailyStreak();
    const title = dailyTitle(streak);
    const next = dailyTitles.slice().reverse().find(t => streak < t.days);
    $('dailyChallenge').textContent = `今日挑战 · ${daily.label} ${daily.target}${daily.unit}` +
      (dailyRec.day === today ? ' ✓' : '') + (streak ? ` ｜ 连续 ${streak} 天` : '') +
      (title ? ` · ${title.name}` : next ? ` · 再 ${next.days - streak} 天解锁${next.name}` : '');
    $('start').querySelector('span').textContent = target ? '接受挑战' : '经典冲榜';
    board.setMode('classic');
  }
  function start(isNight = false) {
    dialog.close();
    review = null;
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
    board.setMode(night ? 'night' : 'classic');
    if (night) {
      $('pts').textContent='0 厘米';
      balance.setSeason(season);
      // Yesterday's verdict pays out once, then the token is cleared.
      balance.setBoon(read('niceBoon'));
      if (read('niceBoon')) save('niceBoon','');
      lightsShown=false;
      window.setNightLights?.(false);
      balance.start();
      updateNight();
    } else tower.start();
    $('chimes').textContent = tower.chimes;
    $('giftSlot').dataset.kind = 'reset';
    syncGift();
    scene('play', true);
    sound.fx('tap');
  }
  function repaint() {
    if (review) tower.paintReview(review, reviewTime / REVIEW_SWEEP);
    else if (night) balance.paint();
    else if (tower.boxes) tower.paint();
  }
  function beginReview(complete) {
    const stack = night ? balance : tower;
    review = stack.reviewScene();
    review.complete = complete;
    reviewTime = stack.quiet.matches ? REVIEW_SWEEP : 0;
    scene('review');
    repaint();
  }
  function finishReview() {
    if (mode !== 'review') return;
    reviewTime = REVIEW_SWEEP;
    repaint();
    scene('end');
    review.complete();
  }
  function renderList() {
    $('giftList').replaceChildren(...(balance.list || []).map(t => {
      const li=document.createElement('li');
      li.textContent=(t.done?'✓ ':'○ ')+t.label;
      if (t.done) li.className='done';
      return li;
    }));
  }
  function updateNight() {
    $('score').textContent = balance.level;
    $('pts').textContent = balance.record + ' 厘米';
    $('material').textContent = balance.aim.material.label;
    $('snowLine').hidden = balance.snow < 1;
    if (balance.snow >= 1) $('snowLine').textContent = '❄ 积雪 ×' + balance.snow + ' · 礼盒更易滑';
    $('drift').hidden = balance.level<2;
    $('conditions').textContent = balance.weather.label;
    $('conditions').dataset.danger = String(balance.weather.scary);
    $('rotate').disabled = false;
    $('melts').textContent = balance.melts;
    $('melt').disabled = balance.melts <= 0 || balance.level < 2;
    $('shapeTip').hidden = !balance.aim.form || balance.aim.form === 'rect';
    if (balance.aim.form === 'T') $('shapeTip').textContent = 'T 形礼盒 · 重心偏高';
    else if (balance.aim.form === 'L') $('shapeTip').textContent = 'L 形礼盒 · 偏重一侧';
    window.setStorm(balance.weather);
    renderList();
    // Fairy lights switch on at a real danger node, not at random.
    const lightsOn=balance.level>=15||balance.weather.scary;
    window.setNightLights?.(lightsOn,balance.level);
    if (lightsOn&&!lightsShown) { lightsShown=true; popup('彩灯亮起！夜色更深了'); }
    altitude(Math.round(balance.record / 18));
  }
  function onNight(event, quality) {
    if (event === 'stack') {
      const cue = quality >= .9 ? 'perfect' : quality >= .72 ? 'near' : quality >= .5 ? 'land' : 'rough';
      sound.fx(cue, balance.level%5);
      updateNight();
      if (balance.weather.scary) sound.fx('heartbeat');
    } else if (event === 'melt') {
      sound.fx('melt');
      popup('卸掉一盒！稳住 2 秒');
      updateNight();
    } else if (event === 'list') {
      renderList();
    } else if (event === 'listDone') {
      sound.fx('listDone');
      popup('礼物清单完成！多一次消融');
      updateNight();
    } else if (event === 'coldWind') {
      sound.fx('coldWind');
      popup(quality < 0 ? '冷风 ← 向左，等风停' : '冷风 → 向右，等风停');
    } else if (event === 'bell') {
      sound.fx('bell');
    } else if (event === 'bellCrash') {
      sound.fx('bellCrash');
    } else if (event === 'drop') {
      drag = null;
      $('guide').hidden = true;
      $('rotate').disabled = true;
      $('melt').disabled = true;
      sound.fx('drop');
    } else if (event === 'end') {
      nightResult();
    } else sound.fx(event==='turn'?'tap':event);
  }
  function nightResult() {
    const old = Number(read('nightBest')) || 0;
    const high = Math.max(balance.record,old);
    if (high > old) save('nightBest',high);
    $('nightCause').textContent = balance.reason;
    $('heightResult').textContent = balance.record + ' 厘米';
    $('nightRecord').textContent = '落稳 ' + balance.level + ' 盒 · 本机最高 ' + high + ' 厘米' +
      (season==='cold'?' · 寒冬':'');
    const verdict=balance.verdict;
    $('nightVerdict').hidden = !verdict;
    if (verdict) {
      $('nightVerdict').dataset.tone = verdict.tone;
      $('nightVerdict').textContent = verdict.label + ' · ' + verdict.gift;
      save('niceBoon',verdict.tone);
    }
    beginReview(() => show('nightResult', high>old?'平衡新纪录！':'惊魂平衡'));
    // Storm-balance has its own board; classic never receives these scores.
    board.finish({mode:'night', level:balance.level, score:balance.record, combo:0, accuracy:0});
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
  function onEvent(event, kind = 'normal', quality = 1) {
    if (event === 'end') { result(); return; }
    if (event === 'fly') {
      sound.fx('fly');
      syncGift();
      return;
    }
    if (event === 'catch') {
      sound.fx('catch');
      // armGift() fires 'usegift' immediately after; that branch owns the popup.
      return;
    }
    if (event === 'usegift') {
      sound.fx('usegift', 1, kind);
      syncGift();
      popup(giftEffectText[kind] || '礼物生效！');
      return;
    }
    if (event === 'blocked') {
      sound.fx('blocked');
      popup('保护中，坏礼被挡下');
      return;
    }
    sound.fx(quality < .5 ? 'rough' : event, tower.streak, kind);
    if (['perfect', 'bonus', 'streak', 'near', 'land', 'miss'].includes(event)) emote(event, quality);
    if (event === 'rescue') { reliefPending = true; return; }
    if (event === 'chime') {
      sound.fx('chime');
      $('chimes').textContent = tower.chimes;
      popup('叮当节拍！放慢 3 秒');
      return;
    }
    if (event === 'recharge') {
      sound.fx('recharge');
      $('chimes').textContent = tower.chimes;
      popup('五连击！节拍 +1');
      return;
    }
    if (event === 'rebuild') {
      const shed = typeof kind === 'number' ? kind : 0;
      sound.fx('rebuild');
      $('score').textContent = tower.level;
      $('pts').textContent = tower.score + ' 分';
      popup(shed ? `驯鹿拆掉 ${shed} 层，重新来！` : '稳住了，重新来！');
      return;
    }
    if (event === 'save') {
      clearTimeout(starTimer);
      marks(0);
      $('shield').hidden = true;
      popup('驯鹿接住啦！削掉窄块重建');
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
    const n = tower.level;
    const record = n > previousBest;
    const acc = tower.accuracy();
    const grade = acc >= .95 ? 'S' : acc >= .85 ? 'A' : acc >= .7 ? 'B' : acc >= .55 ? 'C' : 'D';
    // Daily challenge: measure this run, then update the streak at most once per day.
    const metric = { level: n, combo: tower.longest, acc: Math.round(acc * 100) }[daily.metric];
    const cleared = metric >= daily.target;
    let streak = dailyRec.streak || 0;
    if (cleared && dailyRec.day !== today) {
      streak = dailyRec.day === dayKey(-1) ? streak + 1 : 1;
      dailyRec = { day: today, streak };
      save('daily', JSON.stringify(dailyRec));
    }
    // A cleared daily run pays +20%; a milestone title stacks on top of it.
    // The bonus is a property of this run, so replaying a clear still earns it.
    const title = cleared ? dailyTitle(streak) : null;
    const bonusRate = cleared ? .2 + (title ? title.bonus : 0) : 0;
    const finalScore = Math.round(tower.score * (1 + bonusRate));
    const newHighScore = finalScore > bestScore;
    if (record || newHighScore) sound.fx('record');
    if (newHighScore) {
      bestScore = finalScore;
      save('bestScore', bestScore);
    }
    $('points').textContent = n;
    $('finalScore').textContent = finalScore;
    $('bestScore').textContent = bestScore;
    $('combo').textContent = tower.longest + ' 次';
    $('finalHigh').textContent = best + ' 层';
    $('grade').textContent = grade;
    $('accuracy').textContent = Math.round(acc * 100) + '%';
    $('dailyResult').textContent = cleared
      ? `今日挑战达成 · 得分 +${Math.round(bonusRate * 100)}%` +
        (title ? ` · ${title.name}` : '') + ` · 连续 ${streak} 天`
      : `今日挑战 · ${daily.label} ${metric} / ${daily.target}${daily.unit}`;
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
      (gapText ? ' ｜ ' : '') + '得分破纪录 +' + (finalScore - previousBestScore) : '');
    $('challenge').hidden = !target;
    $('challenge').textContent = n > target ? '超过好友 ' + (n-target) + ' 层！' :
      n === target ? '打成平手，再叠一层就赢了！' : '再叠 ' + (target+1-n) + ' 层就能超过好友';
    $('feedback').textContent = '';
    $('shareLink').hidden = true;
    beginReview(() => show('result', record ? '新纪录！' : '本局成绩'));
    board.finish({mode:'classic', level:n, score:finalScore, combo:tower.longest, accuracy:Math.round(acc * 100)});
  }

  async function share() {
    const n = tower.level;
    const url = new URL(/^https?:$/.test(location.protocol) && !['localhost','127.0.0.1'].includes(location.hostname)
      ? location.origin + location.pathname : 'https://cyoyo-geek.github.io/christmas-stack/');
    if (n) url.searchParams.set('beat', n);
    const tr = window.t || (s => s);
    const message = tr(n ? '我在《圣诞叠叠乐》叠了 ' + n + ' 层，你能超过我吗？' : '一起玩《圣诞叠叠乐》，比比谁叠得高！');
    const data = {title:tr('圣诞叠叠乐'), text:message, url:url.href};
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

  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') sound.unlock();
  }, {capture:true});
  document.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') sound.unlock();
  }, {capture:true});
  document.addEventListener('click', () => sound.unlock(), {capture:true});
  $('start').onclick = $('again').onclick = $('toClassic').onclick = () => start(false);
  $('nightStart').onclick = $('tryNight').onclick = () => start(true);
  $('restart').onclick = () => start(night);
  $('rotate').onclick = () => { if (night && mode==='play') balance.rotate(); game.focus({preventScroll:true}); };
  $('melt').onclick = () => { if (night && mode==='play') balance.melt(); game.focus({preventScroll:true}); };
  $('chime').onclick = () => { if (!night && mode==='play') tower.chimeNow(); game.focus({preventScroll:true}); };
  $('pause').onclick = pause;
  $('resume').onclick = resume;
  $('tauntToggle').onclick = () => {
    taunt = (taunt + 1) % 3;
    save('taunt', String(taunt));
    syncTaunt();
    sound.fx('tap');
    $('tauntToggle').blur();
  };
  $('help').onclick = () => { sound.fx('tap'); show('rules', '玩法说明'); };
  $('gotit').onclick = () => { sound.fx('tap'); dialog.close(); };
  $('share').onclick = share;
  function syncSeason() {
    $('seasonToggle').textContent = season==='cold' ? '❄ 惊魂难度 · 寒冬' : '☀ 惊魂难度 · 暖冬';
    $('seasonToggle').setAttribute('aria-pressed', String(season==='cold'));
  }
  $('seasonToggle').onclick = () => {
    season = season==='cold' ? 'warm' : 'cold';
    save('season',season);
    syncSeason();
    sound.fx('tap');
  };
  $('feedbackBtn').onclick = () => feedback.open(night ? 'night' : mode === 'home' ? 'home' : 'classic');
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
    if (mode === 'review') finishReview();
    else if (mode === 'play' && event.detail === 0) (night ? balance : tower).drop();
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
    if ($('board').open || $('reportDialog').open) return;
    if (mode === 'review' && ['Space','Enter','Escape'].includes(event.code)) {
      event.preventDefault();
      finishReview();
      return;
    }
    if (dialog.open) {
      if (mode === 'pause' && event.code === 'KeyP') resume();
      else if (mode === 'end' && (event.code === 'Space' || event.code === 'Enter') &&
        !event.target.closest('button')) {
        event.preventDefault();
        start(night);
      }
      return;
    }
    if (mode==='play' && night && ['ArrowLeft','ArrowRight','ArrowUp','KeyR','KeyE'].includes(event.code)) {
      event.preventDefault();
      if(event.code==='ArrowUp'||event.code==='KeyR') balance.rotate();
      else if(event.code==='KeyE') balance.melt();
      else balance.axis=event.code==='ArrowLeft'?-1:1;
    } else if (mode === 'play' && !night && event.code === 'KeyB') {
      event.preventDefault();
      tower.chimeNow();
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
  const resize = () => { if (tower.resize()) repaint(); };
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(game);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  updateSound();
  syncSeason();
  syncTaunt();
  firstTauntTip = read('tauntTip') !== '1';
  home();
})();
