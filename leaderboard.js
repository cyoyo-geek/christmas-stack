// Keep the private browser identifier out of the public standings.
window.createBoard = function createBoard(read, save, tap) {
  'use strict';
  const $ = id => document.getElementById(id);
  const board = $('board');
  const endpoint = (location.hostname === 'cyoyo-geek.github.io' ? 'https://cyoyo.cc' : '') + '/api/leaderboard/';
  let player = read('player'), me, pending;
  if (!/^[a-f0-9]{32}$/.test(player)) {
    player = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    save('player', player);
  } else {
    try {
      me = JSON.parse(read('me'));
      pending = JSON.parse(read('pending'));
    } catch {}
  }

  let entries = null, updated = 0, busy = false, failed = false;

  function better(a, b) {
    return !b || (a.score - b.score || a.level - b.level || a.combo - b.combo || a.accuracy - b.accuracy) > 0;
  }

  function render() {
    const index = entries?.findIndex(row => row.id === me?.id) ?? -1;
    const status = pending && failed ? '重试上榜' : pending ? '正在上榜…' :
      index >= 0 ? '全站第 ' + (index + 1) + ' 名' : '全站排行榜';
    $('standing').textContent = status;
    if (!board.open) return;

    $('retryBoard').hidden = !failed;
    $('retryBoard').textContent = pending ? '重新上榜' : '重新连接';
    $('boardList').setAttribute('aria-busy', String(busy));
    const message = $('boardMessage');
    message.hidden = !!entries?.length;
    message.textContent = failed ? '暂时连不上排行榜' : busy && !entries ? '正在取回榜单…' :
      '榜首还空着，来叠第一座塔吧！';

    let info = '结算后用随机昵称上榜，每人只留最高分';
    if (failed) info = pending ? '成绩已暂存，联网后可重试' : entries ? '当前显示上次的榜单' : '游戏仍可正常进行';
    else if (pending) info = '正在提交最高分…';
    else if (me && entries) info = me.name + ' · ' + (index >= 0 ? '第 ' + (index + 1) + ' 名' : '暂未进入前 100');
    $('myStanding').textContent = info;

    const rows = document.createDocumentFragment();
    entries?.forEach((row, i) => {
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
  async function sync() {
    if (busy) return;
    const run = pending;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    busy = true;
    failed = false;
    render();
    try {
      const options = {signal:controller.signal, cache:'no-store', credentials:'omit'};
      if (run) {
        options.method = 'POST';
        options.headers = {'Content-Type':'application/json'};
        options.body = JSON.stringify({...run, player});
      }
      const response = await fetch(endpoint, options);
      if (!response.ok) {
        if (response.status === 400 && run === pending) {
          pending = null;
          save('pending', 'null');
        }
        throw new Error('Leaderboard unavailable');
      }
      const data = await response.json();
      if (!Array.isArray(data.entries) || (run && !data.me?.id)) throw new Error('Invalid standings');
      entries = data.entries;
      updated = Date.now();
      if (run) {
        me = {id:data.me.id, name:data.me.name};
        save('me', JSON.stringify(me));
        if (pending === run) {
          pending = null;
          save('pending', 'null');
        }
      }
    } catch {
      failed = true;
    } finally {
      clearTimeout(timeout);
      busy = false;
      if (pending && pending !== run) sync();
      else render();
    }
  }

  function open(event) {
    tap();
    const home = event.currentTarget === $('openBoard');
    $('closeBoard').textContent = home ? '返回首页' : '返回成绩';
    board.showModal();
    board.scrollTop = $('boardList').scrollTop = 0;
    render();
    if (pending || failed || !entries || Date.now() - updated > 15000) sync();
  }
  $('openBoard').onclick = $('resultBoard').onclick = open;
  $('retryBoard').onclick = sync;
  $('closeBoard').onclick = () => { tap(); board.close(); };
  window.addEventListener('online', () => { if (pending || (failed && board.open)) sync(); });

  return {
    finish(run) {
      if (run.level && better(run, pending) && better(run, entries?.find(row => row.id === me?.id))) {
        pending = run;
        save('pending', JSON.stringify(run));
      }
      render();
      if (pending || !entries || Date.now() - updated > 15000) sync();
    }
  };
};
