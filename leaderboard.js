// Keep the private browser identifier out of the public standings.
window.createBoard = function createBoard(read, save, tap) {
  'use strict';
  const $ = id => document.getElementById(id);
  const board = $('board');
  const base = (location.hostname === 'cyoyo-geek.github.io' ? 'https://cyoyo.cc' : '') + '/api/leaderboard/';
  const LABEL = {
    classic: { rank: '全站', headLevel: '层数', headScore: '得分', info: '经典堆叠 · 按最高得分排名 · 前 100 名' },
    night: { rank: '平衡榜', headLevel: '盒数', headScore: '厘米', info: '惊魂平衡 · 按落稳高度排名 · 前 100 名' }
  };
  function readSaved(key, fallback = null) {
    const raw = read(key);
    try { return raw == null ? fallback : JSON.parse(raw); } catch { return null; }
  }
  function loadMode(m) {
    const load = key => readSaved(key + '.' + m, m === 'classic' ? readSaved(key) : null);
    return { me: load('me'), pending: load('pending'), entries: null, updated: 0, busy: false, failed: false };
  }
  const store = { classic: loadMode('classic'), night: loadMode('night') };
  const known = store.classic.me || store.night.me;
  if (known) store.classic.me = store.night.me = known;
  let mode = 'classic';
  const S = () => store[mode];
  let player = read('player');
  if (!/^[a-f0-9]{32}$/.test(player)) {
    player = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    save('player', player);
  }

  function better(a, b) {
    return !b || (a.score - b.score || a.level - b.level || a.combo - b.combo || a.accuracy - b.accuracy) > 0;
  }

  function standingOf(m) {
    const st = store[m], label = LABEL[m];
    const index = st.entries?.findIndex(row => row.id === st.me?.id) ?? -1;
    return st.pending && st.failed ? '重试上榜' : st.pending ? '正在上榜…' :
      index >= 0 ? label.rank + '第 ' + (index + 1) + ' 名' : label.rank;
  }

  function render() {
    const st = S(), label = LABEL[mode];
    $('standing').textContent = standingOf('classic');
    if ($('nightStanding')) $('nightStanding').textContent = standingOf('night');
    $('boardTitleText').textContent = label.rank;
    $('boardInfo').textContent = label.info;
    $('headLevel').textContent = label.headLevel;
    $('headScore').textContent = label.headScore;
    for (const tab of ['Classic', 'Night']) {
      const button = $('tab' + tab);
      const active = tab.toLowerCase() === mode;
      button.setAttribute('aria-selected', String(active));
      button.classList.toggle('active', active);
    }
    if (!board.open) return;

    const index = st.entries?.findIndex(row => row.id === st.me?.id) ?? -1;
    $('retryBoard').hidden = !st.failed;
    $('retryBoard').textContent = st.pending ? '重新上榜' : '重新连接';
    $('boardList').setAttribute('aria-busy', String(st.busy));
    const message = $('boardMessage');
    message.hidden = !!st.entries?.length;
    message.textContent = st.failed ? '暂时连不上排行榜' : st.busy && !st.entries ? '正在取回榜单…' :
      '榜首还空着，来叠第一座塔吧！';

    let info = '结算后用随机昵称上榜，每人只留最高分';
    if (st.failed) info = st.pending ? '成绩已暂存，联网后可重试' : st.entries ? '当前显示上次的榜单' : '游戏仍可正常进行';
    else if (st.pending) info = '正在提交最高分…';
    else if (st.me && st.entries) info = st.me.name + ' · ' + (index >= 0 ? '第 ' + (index + 1) + ' 名' : '暂未进入前 100');
    $('myStanding').textContent = info;

    const rows = document.createDocumentFragment();
    st.entries?.forEach((row, i) => {
      const li = document.createElement('li');
      li.className = 'columns';
      if (index === i) li.setAttribute('aria-current', 'true');
      for (const value of [i + 1, row.name, row.level, row.score]) {
        const cell = document.createElement('span');
        if (value === row.name && value.includes('·')) {
          const [name, number] = value.split('·');
          const suffix = document.createElement('small');
          suffix.textContent = '·' + number;
          cell.append(name, suffix);
        } else cell.textContent = value;
        li.append(cell);
      }
      rows.append(li);
    });
    $('boardRows').replaceChildren(rows);
  }

  // Serialize retries and rapid replays so an older result never overwrites a new best.
  async function sync(m = mode) {
    const st = store[m];
    if (st.busy) return;
    const run = st.pending;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    st.busy = true;
    st.failed = false;
    render();
    try {
      const options = {signal:controller.signal, cache:'no-store', credentials:'omit'};
      if (run) {
        options.method = 'POST';
        options.headers = {'Content-Type':'application/json'};
        options.body = JSON.stringify({...run, mode:m, player});
      }
      const response = await fetch(base + '?mode=' + m, options);
      if (!response.ok) {
        if (response.status === 400 && run === st.pending) {
          st.pending = null;
          save('pending.' + m, 'null');
        }
        throw new Error('Leaderboard unavailable');
      }
      const data = await response.json();
      if (!Array.isArray(data.entries) || (run && !data.me?.id)) throw new Error('Invalid standings');
      st.entries = data.entries;
      st.updated = Date.now();
      if (run) {
        store.classic.me = store.night.me = {id:data.me.id, name:data.me.name};
        save('me.' + m, JSON.stringify(st.me));
        if (st.pending === run) {
          st.pending = null;
          save('pending.' + m, 'null');
        }
      }
    } catch {
      st.failed = true;
    } finally {
      clearTimeout(timeout);
      st.busy = false;
      if (st.pending && st.pending !== run) sync(m);
      else render();
    }
  }

  function setMode(next) {
    if (!LABEL[next] || next === mode) return;
    mode = next;
    render();
    const st = S();
    if (st.pending || st.failed || !st.entries || Date.now() - st.updated > 15000) sync();
  }

  function open(event) {
    tap();
    const source = event.currentTarget;
    setMode(source === $('nightBoard') ? 'night' : 'classic');
    const home = source === $('openBoard');
    $('closeBoard').textContent = home ? '返回首页' : '返回成绩';
    board.showModal();
    board.scrollTop = $('boardList').scrollTop = 0;
    render();
    const st = S();
    if (st.pending || st.failed || !st.entries || Date.now() - st.updated > 15000) sync();
  }
  $('openBoard').onclick = $('resultBoard').onclick = $('nightBoard').onclick = open;
  $('tabClassic').onclick = () => { tap(); setMode('classic'); };
  $('tabNight').onclick = () => { tap(); setMode('night'); };
  $('retryBoard').onclick = () => sync();
  $('closeBoard').onclick = () => { tap(); board.close(); };
  window.addEventListener('online', () => {
    for (const m of Object.keys(store)) {
      const st = store[m];
      if (st.pending || (st.failed && board.open)) {
        sync(m);
      }
    }
  });

  for (const m of Object.keys(store)) if (store[m].pending) sync(m);
  return {
    setMode,
    standingOf,
    finish(run) {
      const m = run.mode === 'night' ? 'night' : 'classic';
      const st = store[m];
      mode = m;
      if (run.level && better(run, st.pending) && better(run, st.entries?.find(row => row.id === st.me?.id))) {
        st.pending = run;
        save('pending.' + m, JSON.stringify(run));
      }
      render();
      if (st.pending || !st.entries || Date.now() - st.updated > 15000) sync();
    }
  };
};
