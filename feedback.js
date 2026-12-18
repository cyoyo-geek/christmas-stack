// Anonymous problem reports with offline queueing. No third-party dependencies.
window.createFeedback = function createFeedback(read, save, tap) {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('reportDialog'), form = $('reportForm');
  const endpoint = (location.hostname === 'cyoyo-geek.github.io' ? 'https://cyoyo.cc' : '') + '/api/feedback/';
  const tags = Array.from($('reportTags').children);
  let player = read('player');
  if (!/^[a-f0-9]{32}$/.test(player)) {
    player = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    save('player', player);
  }
  let pending = null, tag = 'bug', busy = false, timer;
  try { pending = JSON.parse(read('report.pending')); } catch {}

  function status(text, good) {
    const el = $('reportStatus');
    el.textContent = text;
    el.hidden = !text;
    el.dataset.good = String(!!good);
  }
  function choose(next) {
    tag = next;
    tags.forEach(button => {
      const on = button.dataset.tag === tag;
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }
  function payload() {
    return {
      player, mode: window.currentMode ? window.currentMode() : 'home', tag,
      text: $('reportText').value.trim(), contact: $('reportContact').value.trim()
    };
  }
  async function send() {
    if (busy) return;
    const data = pending || payload();
    if (!data.text) { status('写点内容再发吧。', false); $('reportText').focus(); return; }
    pending = data;
    save('report.pending', JSON.stringify(data));
    busy = true;
    $('reportSend').disabled = true;
    status('正在发送…', false);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data), signal: controller.signal, cache:'no-store', credentials:'omit'
      });
      if (!response.ok) throw new Error('Feedback unavailable');
      await response.json();
      pending = null;
      save('report.pending', 'null');
      clearTimeout(timer);
      $('reportText').value = '';
      $('reportContact').value = '';
      $('reportRetry').hidden = true;
      status('收到啦，谢谢反馈！', true);
      timer = setTimeout(() => { if (dialog.open) dialog.close(); }, 900);
    } catch {
      status('发送失败，内容已保存在本机，联网后可重试。', false);
      $('reportRetry').hidden = false;
    } finally {
      clearTimeout(timeout);
      busy = false;
      $('reportSend').disabled = false;
    }
  }
  tags.forEach(button => button.onclick = () => { tap(); choose(button.dataset.tag); });
  form.onsubmit = event => { event.preventDefault(); pending = null; send(); };
  $('reportRetry').onclick = send;
  $('reportClose').onclick = () => { tap(); dialog.close(); };
  dialog.addEventListener('cancel', event => event.preventDefault());
  window.addEventListener('online', () => { if (pending) send(); });

  return {
    open(mode) {
      tap();
      choose('bug');
      status('', true);
      if (!pending) {
        $('reportText').value = '';
        $('reportContact').value = '';
        $('reportRetry').hidden = true;
      } else {
        $('reportText').value = pending.text || '';
        $('reportContact').value = pending.contact || '';
        $('reportRetry').hidden = false;
        status('上次的反馈还没发出去，联网后会自动重试。', false);
      }
      window.currentMode = () => mode;
      dialog.showModal();
      dialog.scrollTop = 0;
      $('reportText').focus({preventScroll:true});
    }
  };
};
