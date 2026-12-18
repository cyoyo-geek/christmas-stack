/* CYoyo i18n runtime - Chinese source text is the lookup key.
   Add <script src="/i18n/core.js" defer></script> to every page. */
(function () {
  'use strict';
  var LANGS = [
    { code:'zh-CN', label:'简体中文', short:'中',  html:'zh-CN' },
    { code:'zh-TW', label:'繁體中文', short:'繁',  html:'zh-Hant' },
    { code:'en',    label:'English',  short:'EN', html:'en' },
    { code:'ja',    label:'日本語',   short:'日', html:'ja' },
    { code:'ko',    label:'한국어',   short:'한', html:'ko' },
    { code:'es',    label:'Español',  short:'ES', html:'es' }
  ];
  var CODES = LANGS.map(function (l) { return l.code; });
  var STORE = 'cyoyo.lang';
  var LOCALE_API = (location.hostname === 'cyoyo-geek.github.io' ? 'https://cyoyo.cc' : '') + '/api/locale/';
  var DICTS = Object.create(null);
  var loading = Object.create(null);
  var state = { lang: 'zh-CN', templates: [], request: 0, manual: false };

  function ls(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function norm(code) {
    if (!code) return '';
    code = String(code).replace('_', '-').toLowerCase();
    for (var i = 0; i < CODES.length; i++) if (CODES[i].toLowerCase() === code) return CODES[i];
    if (/^zh-(hant|tw|hk|mo)(?:-|$)/.test(code)) return 'zh-TW';
    if (/^zh(?:-|$)/.test(code)) return 'zh-CN';
    var base = code.split('-')[0];
    for (var j = 0; j < CODES.length; j++) if (CODES[j].split('-')[0] === base) return CODES[j];
    return '';
  }
  function browserLang() {
    var list = navigator.languages || [navigator.language || ''];
    for (var i = 0; i < list.length; i++) { var c = norm(list[i]); if (c) return c; }
    return 'zh-CN';
  }
  function meta(code) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i]; return LANGS[0]; }

  // Resolve our own URL so dictionaries work on any deploy path (Vercel + Pages).
  var script = document.currentScript;
  if (!script) {
    var all = document.getElementsByTagName('script');
    for (var s = 0; s < all.length; s++) if (/i18n\/core\.js/.test(all[s].src)) script = all[s];
  }
  var BASE = script ? new URL('.', script.src).href : '/i18n/';

  function register(code, dict) {
    DICTS[code] = Object.assign(Object.create(null), dict);
    if (code === state.lang) compile();
  }

  function escapePattern(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function compile() {
    var d = DICTS[state.lang] || {};
    var out = [];
    Object.keys(d).forEach(function (key) {
      if (key.indexOf('{n}') < 0) return;
      var parts = key.trim().split('{n}');
      var literals = parts.join('');
      var re = new RegExp('^' + parts.map(escapePattern).join('(.{1,96}?)') + '$');
      out.push({ re: re, val: d[key].trim(), specificity: literals.length });
    });
    state.templates = out.sort(function (a, b) { return b.specificity - a.specificity; });
  }

  function lookup(core, d) {
    var exact = d[core];
    if (exact != null) return exact;
    if (!/[\u3400-\u9fff]/.test(core)) return core;
    var marked = core.match(/^([✓○▰] )(.+)$/);
    if (marked) return marked[1] + lookup(marked[2], d);
    if (core.endsWith(' ✓')) return lookup(core.slice(0, -2), d) + ' ✓';
    // The games join independently translated messages with these separators.
    for (var i = 0; i < state.templates.length; i++) {
      var m = core.match(state.templates[i].re);
      if (!m) continue;
      var j = 0;
      return state.templates[i].val.replace(/\{n\}/g, function () {
        var part = m[++j];
        return lookup(part, d).trim();
      });
    }
    var parts = core.split(/( [·｜] )/);
    if (parts.length > 1) {
      return parts.map(function (part, index) { return index % 2 ? part : lookup(part, d); }).join('');
    }
    return core;
  }
  function translate(text) {
    if (typeof text !== 'string' || !text) return text;
    var d = DICTS[state.lang];
    if (!d || state.lang === 'zh-CN') return text;
    if (d[text] != null) return d[text];
    // HTML text nodes often carry surrounding whitespace; keep it, translate the core.
    var lead = (text.match(/^\s*/) || [''])[0], trail = (text.match(/\s*$/) || [''])[0];
    var core = text.slice(lead.length, text.length - trail.length);
    if (!core) return text;
    var normalized = core.replace(/\s+/g, ' ');
    var out = lookup(normalized, d);
    return out === normalized ? text : lead + out + trail;
  }

  var ATTRS = ['placeholder', 'aria-label', 'title', 'content', 'alt', 'data-i18n-title'];
  var SKIP = 'script, style, noscript, [data-i18n-skip]';
  var sources = new WeakMap();
  var htmlSources = new WeakMap();

  function translateValue(node, key, current) {
    var values = sources.get(node);
    if (!values) { values = Object.create(null); sources.set(node, values); }
    var value = values[key];
    if (!value || current !== value.rendered) value = values[key] = { source: current };
    value.rendered = translate(value.source);
    return value.rendered;
  }

  function translateElement(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a);
      var want = translateValue(el, a, cur);
      if (want !== cur) el.setAttribute(a, want);
    }
  }
  function translateNode(node) {
    if (!node.parentElement || node.parentElement.closest(SKIP + ', textarea, [data-i18n-html]')) return;
    var cur = node.nodeValue;
    var want = translateValue(node, 'text', cur);
    if (want !== cur) node.nodeValue = want;
  }

  function translateBlock(el) {
    if (el.closest(SKIP) || el.parentElement?.closest('[data-i18n-html]')) return;
    translateElement(el);
    var whole = el.getAttribute('data-i18n-html');
    if (!whole) return;
    if (!htmlSources.has(el)) htmlSources.set(el, el.innerHTML);
    var d = DICTS[state.lang];
    var value = d && d[whole] != null ? d[whole] : htmlSources.get(el);
    if (el.innerHTML !== value) el.innerHTML = value;
  }

  function apply(root) {
    root = root || document;
    if (root.nodeType === 3) return translateNode(root);
    if (root.nodeType === 1) translateBlock(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) translateNode(node);
      else translateBlock(node);
    }
  }
  function observe() {
    if (!window.MutationObserver) return;
    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (!r.target.isConnected) continue;
        if (r.type === 'characterData') translateNode(r.target);
        else if (r.type === 'attributes') translateBlock(r.target);
        else for (var j = 0; j < r.addedNodes.length; j++) {
          var node = r.addedNodes[j];
          if (node.isConnected) apply(node);
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function loadDict(code, cb) {
    if (DICTS[code]) { cb(true); return; }
    if (loading[code]) { loading[code].push(cb); return; }
    loading[code] = [cb];
    var el = document.createElement('script');
    el.src = BASE + code + '.js';
    function finish() {
      var callbacks = loading[code];
      delete loading[code];
      el.remove();
      callbacks.forEach(function (callback) { callback(Boolean(DICTS[code])); });
    }
    el.onload = el.onerror = finish;
    document.head.appendChild(el);
  }

  function setLang(code, manual) {
    code = norm(code) || 'zh-CN';
    if (manual) state.manual = true;
    var request = ++state.request;
    loadDict(code, function (loaded) {
      if (!loaded || request !== state.request) return;
      if (manual) save(STORE, code);
      state.lang = code;
      compile();
      var m = meta(code);
      document.documentElement.lang = m.html;
      var btn = document.getElementById('cyoyoLangBtn');
      if (btn) { btn.textContent = m.short; btn.setAttribute('aria-label', 'Language / 语言：' + m.label); }
      document.querySelectorAll('#cyoyoLangMenu button').forEach(function (option) {
        option.setAttribute('aria-selected', String(option.dataset.code === code));
      });
      apply(document);
      window.dispatchEvent(new CustomEvent('cyoyo:langchange', { detail: { lang: code } }));
    });
  }

  // Country (ISO 3166-1 alpha-2) -> language. Served by the Vercel Edge function.
  function geoDetect() {
    if (ls(STORE) || new URLSearchParams(location.search).get('lang')) return;
    if (!window.fetch) return;
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; } }, 1600);
    fetch(LOCALE_API, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (data) {
      if (done) return; done = true; clearTimeout(timer);
      var code = norm(data && data.lang);
      if (!state.manual && !ls(STORE) && code) setLang(code);
    }).catch(function () { done = true; clearTimeout(timer); });
  }

  function mountSwitcher() {
    var toolbar = document.querySelector('header .top, #app > header > nav');
    if (!toolbar) return;
    var css = '#cyoyoLangWrap{position:relative;z-index:5;align-self:center;flex-shrink:0;font:600 13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#eaf3ff}' +
      '#app:not([data-screen=home]) #cyoyoLangWrap{display:none}' +
      '#cyoyoLangBtn{width:38px;height:38px;border-radius:12px;border:1px solid #ffffff40;background:#141a33e8;color:#ffe9a8;cursor:pointer;font:700 12px/1 system-ui,sans-serif;box-shadow:0 3px 12px #0006}' +
      '#cyoyoLangBtn:hover,#cyoyoLangBtn[aria-expanded=true]{background:#24305c;color:#fff}' +
      '#cyoyoLangMenu{position:absolute;top:44px;right:0;min-width:150px;padding:6px;border-radius:12px;border:1px solid #ffffff30;background:#111830f5;box-shadow:0 10px 30px #0009;display:none}' +
      '#cyoyoLangMenu[data-open=true]{display:block}' +
      '#cyoyoLangMenu button{display:block;width:100%;text-align:left;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:#eaf3ff;cursor:pointer;font:500 13px/1.3 system-ui,sans-serif}' +
      '#cyoyoLangMenu button:hover{background:#ffffff1c}' +
      '#cyoyoLangMenu button[aria-selected=true]{background:#3b5da8;color:#fff}' +
      '@media (max-width:540px){#app[data-screen=home] header{align-items:flex-start}' +
      '#app[data-screen=home] #best{display:grid;grid-template-columns:max-content max-content;align-items:center}' +
      '#app[data-screen=home] #openBoard{grid-column:1/-1;font-size:clamp(12px,3.6vw,16px);padding-inline:.55em}' +
      '#app[data-screen=home] header nav{gap:5px}#app[data-screen=home] header .square{width:38px}}' +
      '@media (max-width:420px){#cyoyoLangBtn{width:34px;height:34px}}';
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    var wrap = document.createElement('div');
    wrap.id = 'cyoyoLangWrap';
    wrap.setAttribute('data-i18n-skip', '');
    var btn = document.createElement('button');
    btn.id = 'cyoyoLangBtn'; btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'cyoyoLangMenu');
    btn.setAttribute('aria-label', 'Language / 语言');
    btn.textContent = meta(state.lang).short;
    var menu = document.createElement('div');
    menu.id = 'cyoyoLangMenu'; menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Language / 语言');
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'option'); b.dataset.code = l.code;
      b.setAttribute('aria-selected', String(l.code === state.lang));
      b.textContent = l.label;
      b.lang = l.html;
      b.onclick = function () {
        menu.dataset.open = 'false'; btn.setAttribute('aria-expanded', 'false');
        setLang(l.code, true);
        btn.focus();
      };
      menu.appendChild(b);
    });
    function positionMenu() {
      var button = btn.getBoundingClientRect();
      var left = Math.max(8, Math.min(button.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8));
      menu.style.left = (left - button.left) + 'px';
      menu.style.right = 'auto';
    }
    btn.onclick = function () {
      var open = menu.dataset.open !== 'true';
      menu.dataset.open = String(open); btn.setAttribute('aria-expanded', String(open));
      if (open) positionMenu();
    };
    window.addEventListener('resize', function () {
      if (menu.dataset.open === 'true') positionMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.dataset.open === 'true') {
        menu.dataset.open = 'false'; btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (!wrap.contains(e.target) && menu.dataset.open === 'true') {
        menu.dataset.open = 'false'; btn.setAttribute('aria-expanded', 'false');
      }
    });
    wrap.appendChild(btn); wrap.appendChild(menu);
    toolbar.appendChild(wrap);
  }

  var urlLang = norm(new URLSearchParams(location.search).get('lang'));
  var saved = norm(ls(STORE));
  var initial = urlLang || saved || browserLang();
  window.CYI18N = {
    langs: LANGS, register: register, translate: translate, t: translate,
    setLang: setLang, get lang() { return state.lang; }, apply: apply
  };
  window.t = translate;

  function boot() {
    mountSwitcher();
    observe();
    setLang(initial, Boolean(urlLang));
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      var code = norm(ls(STORE));
      if (code && code !== state.lang) setLang(code);
    });
    if (!urlLang && !saved) geoDetect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
