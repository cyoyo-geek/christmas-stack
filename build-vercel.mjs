import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The existing Pages URL stays on Christmas. Vercel serves the lobby at the apex.
const source = new URL('./', import.meta.url);
const game = join('dist', 'christmas-stack');
mkdirSync(game, {recursive: true});
for (const file of ['art', 'style.css', 'tower.js', 'sound.js', 'weather.js', 'leaderboard.js', 'feedback.js', 'balance.js']) {
  cpSync(new URL(file, source), join(game, file), {recursive: true});
}
for (const file of ['index.html', 'game.js']) {
  const text = readFileSync(new URL(file, source), 'utf8');
  writeFileSync(join(game, file), text.replace('href="./lobby/"','href="../"')
    .replace('src="./vendor/matter.min.js"','src="../vendor/matter.min.js"')
    .replace('src="./i18n/core.js"','src="../i18n/core.js"').replaceAll(
    'https://cyoyo-geek.github.io/christmas-stack/', 'https://cyoyo.cc/christmas-stack/'
  ));
}
cpSync(new URL('i18n', source), join('dist', 'i18n'), {recursive: true});
for (const dir of ['iron-hoop', 'spring-ink', 'chalk-dash', 'autumn-yard', 'lucky-jars', 'sky-plates', 'cloud-pop','vendor']) {
  cpSync(new URL(dir,source),join('dist',dir),{recursive:true});
}
mkdirSync('dist/lobby', {recursive:true});
for (const file of ['covers.webp','mark.svg','site.css','site.js','games.css','compat.js']) {
  cpSync(new URL('lobby/' + file, source), join('dist','lobby',file));
}
// Apex serves the lobby. Copy it fresh each build so SEO injection is clean.
const lobbyHtml = readFileSync(new URL('lobby/index.html', source), 'utf8')
  .replace('<base href="../">', '');
writeFileSync(join('dist', 'index.html'), lobbyHtml);

/* ------------------------------------------------------------------ *
 * SEO / GEO layer
 * Crawler entry files, canonical + hreflang, JSON-LD structured data,
 * and indexable static copy. All generated at build time so the source
 * game HTML stays clean and the UI is untouched.
 * ------------------------------------------------------------------ */
const SITE = 'https://cyoyo.cc';
const LANGS = ['zh-CN','en','ja','ko','zh-TW','es'];

const PAGES = [
  {
    path: '/', file: 'index.html', title: 'CYoyo 游乐场 · 打开就能玩的中文小游戏',
    desc: 'CYoyo 游乐场收录 9 款原创网页小游戏：圣诞叠叠乐、飞驰滚铁环、春联别沾墨、课间大闪避、扫秋叶、敲福罐、点飞盘、消烦恼。手机电脑即开即玩，无需下载。',
    kind: 'CollectionPage', name: 'CYoyo 游乐场',
    copy: 'CYoyo 游乐场是一个免费的原创网页小游戏合集，收录圣诞叠叠乐、飞驰滚铁环、春联别沾墨、课间大闪避、扫秋叶·江南小院、敲福罐、点飞盘和消烦恼共 9 款游戏。全部支持手机触屏与电脑键盘操作，无需下载安装，打开网页即可开始。页面提供简体中文、繁体中文、英文、日文、韩文和西班牙文六种语言，并根据访问地区自动切换。'
  },
  {
    path: '/christmas-stack/', file: 'christmas-stack/index.html',
    title: '圣诞叠叠乐 · Christmas Stack｜免费在线堆叠游戏',
    desc: '圣诞叠叠乐是一款免费的圣诞主题堆叠小游戏。点击放下礼盒，连续三次完美对齐礼盒就会变宽。经典堆叠与惊魂平衡双模式，支持每日挑战和全球排行榜。手机电脑即开即玩。',
    kind: 'VideoGame', name: '圣诞叠叠乐',
    copy: '圣诞叠叠乐（Christmas Stack）是一款原创的圣诞主题网页堆叠游戏。玩家点击屏幕放下礼物盒，盒子摆动时把握时机，对齐下方盒子即可稳稳落稳；连续三次完美对齐，礼盒会变宽并额外奖励分数。游戏包含经典堆叠和惊魂平衡两种模式：经典模式讲究精准对齐与连击，惊魂平衡加入物理摆动、风力、积雪、消融和异形礼盒。此外还有每日挑战、连续登录奖励、驯鹿护航、叮当节拍技能和全球排行榜。全部内容免费，手机和电脑浏览器均可直接游玩，无需下载。'
  },
  { path: '/iron-hoop/', file: 'iron-hoop/index.html', title: '飞驰滚铁环 · 怀旧滚铁环小游戏',
    desc: '飞驰滚铁环是一款怀旧风格的网页小游戏。控制铁环穿过障碍、保持平衡一路向前，手机电脑即开即玩，免费无需下载。',
    kind: 'VideoGame', name: '飞驰滚铁环',
    copy: '飞驰滚铁环是一款以童年滚铁环为灵感的原创网页小游戏。玩家控制铁环在赛道上滚动，躲避障碍、保持平衡并尽可能跑得更远。支持手机触屏和电脑键盘操作，免费即开即玩。' },
  { path: '/spring-ink/', file: 'spring-ink/index.html', title: '春联别沾墨 · 春节写春联小游戏',
    desc: '春联别沾墨是一款春节主题的原创小游戏。挥毫写春联时避开飞溅的墨水，考验手速与反应，手机电脑免费即开即玩。',
    kind: 'VideoGame', name: '春联别沾墨',
    copy: '春联别沾墨是一款中国春节主题的原创网页小游戏。玩家在书写春联的过程中需要避开飞溅的墨点，考验手速和反应能力。支持手机与电脑，免费即开即玩，无需下载。' },
  { path: '/chalk-dash/', file: 'chalk-dash/index.html', title: '课间大闪避 · 课堂躲板擦小游戏',
    desc: '课间大闪避是一款搞笑课堂主题的闪避小游戏。猫教头查课，左右侧闪、低头躲板擦，极限闪避三次获得护盾。免费即开即玩。',
    kind: 'VideoGame', name: '课间大闪避',
    copy: '课间大闪避是一款轻松搞笑的课堂主题闪避网页游戏。猫教头来查课，玩家需要左右侧闪、低头躲避飞来的板擦，完成极限闪避三次即可获得护盾。支持手机触屏和电脑键盘，免费即开即玩。' },
  { path: '/autumn-yard/', file: 'autumn-yard/index.html', title: '扫秋叶 · 江南小院｜治愈系扫叶小游戏',
    desc: '扫秋叶·江南小院是一款治愈系网页小游戏。在江南小院里清扫落叶，享受宁静的秋日氛围，手机电脑免费即开即玩。',
    kind: 'VideoGame', name: '扫秋叶 · 江南小院',
    copy: '扫秋叶·江南小院是一款治愈风格的原创网页小游戏。玩家在江南小院的场景中清扫满地秋叶，享受宁静的秋日氛围。支持手机和电脑浏览器，免费即开即玩，无需下载安装。' },
  { path: '/lucky-jars/', file: 'lucky-jars/index.html', title: '敲福罐 · 新年敲罐子小游戏',
    desc: '敲福罐是一款新年主题的解压小游戏。敲开福罐收集好运，考验节奏与眼力，手机电脑免费即开即玩，无需下载。',
    kind: 'VideoGame', name: '敲福罐',
    copy: '敲福罐是一款新年主题的解压网页小游戏。玩家敲开一个个福罐收集好运，考验节奏感和眼力。支持手机触屏与电脑操作，免费即开即玩。' },
  { path: '/sky-plates/', file: 'sky-plates/index.html', title: '点飞盘 · 天空打飞盘小游戏',
    desc: '点飞盘是一款天空主题的反应力小游戏。击中飞过的飞盘挑战高分，考验手速与精准度，手机电脑免费即开即玩。',
    kind: 'VideoGame', name: '点飞盘',
    copy: '点飞盘是一款考验反应力的原创网页小游戏。玩家在天空场景中点击飞过的飞盘来累积得分，考验手速和精准度。支持手机和电脑浏览器，免费即开即玩。' },
  { path: '/cloud-pop/', file: 'cloud-pop/index.html', title: '消烦恼 · 云朵消除解压小游戏',
    desc: '消烦恼是一款云朵主题的解压消除小游戏。戳破云朵释放烦恼，放松心情，手机电脑免费即开即玩，无需下载。',
    kind: 'VideoGame', name: '消烦恼',
    copy: '消烦恼是一款云朵主题的解压消除网页小游戏。玩家戳破飘过的云朵来释放烦恼、放松心情。支持手机触屏和电脑操作，免费即开即玩，无需下载安装。' }
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hreflang = path => LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${path}?lang=${l}">`).join('\n') +
  `\n<link rel="alternate" hreflang="x-default" href="${SITE}${path}">`;

function jsonLd(page) {
  const url = SITE + page.path;
  const common = {
    '@context': 'https://schema.org',
    '@type': page.kind,
    name: page.name,
    description: page.desc,
    url,
    inLanguage: LANGS,
    isAccessibleForFree: true,
    publisher: { '@type': 'Organization', name: 'CYoyo', url: SITE }
  };
  if (page.kind === 'VideoGame') {
    Object.assign(common, {
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript. Works on modern mobile and desktop browsers.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' }
    });
  }
  const webSite = {
    '@type': 'WebSite', '@id': SITE + '/#website', url: SITE,
    name: 'CYoyo 游乐场', publisher: { '@id': SITE + '/#org' }
  };
  const org = { '@type': 'Organization', '@id': SITE + '/#org', name: 'CYoyo', url: SITE };
  return '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, webSite, common] }) +
    '</script>';
}

const SEO_BEGIN = '<!-- CYSEO:BEGIN -->', SEO_END = '<!-- CYSEO:END -->';
function injectSEO(html, page) {
  // Make repeated builds idempotent by stripping marked blocks first.
  const strip = (text, start, end) => {
    let i;
    while ((i = text.indexOf(start)) >= 0) {
      const j = text.indexOf(end, i);
      if (j < 0) break;
      text = text.slice(0, i) + text.slice(j + end.length);
    }
    return text;
  };
  html = strip(html, SEO_BEGIN, SEO_END);
  const url = SITE + page.path;
  const headBlock = [
    `<link rel="canonical" href="${url}">`,
    hreflang(page.path),
    `<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:site_name" content="CYoyo 游乐场">`,
    `<meta property="og:locale" content="zh_CN">`,
    `<meta name="keywords" content="${esc(page.name)},${esc(page.name)}小游戏,免费小游戏,网页游戏,CYoyo">`,
    jsonLd(page)
  ].join('\n  ');
  // Replace a thin/empty description with our richer one; keep the original
  // for pages that already carry a good one (christmas-stack).
  const descMatch = html.match(/<meta name="description" content="([^"]*)">/);
  if (!descMatch) {
    html = html.replace('</head>', `  <meta name="description" content="${esc(page.desc)}">\n</head>`);
  } else if (descMatch[1].length < 30) {
    html = html.replace(descMatch[0], `<meta name="description" content="${esc(page.desc)}">`);
  } else {
    page.desc = descMatch[1]; // keep original for structured data consistency
  }
  // Static, indexable copy: visible to crawlers and AI that never run JS.
  // Visually hidden with an accessible technique (not display:none), so it
  // doesn't cover the canvas and is still legitimate indexable content.
  const css = '<style>.cy-seo{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style>';
  const body = `<div class="cy-seo" itemscope itemtype="https://schema.org/${page.kind}">` +
    `<h1 itemprop="name">${esc(page.name)}</h1>` +
    `<p itemprop="description">${esc(page.copy)}</p>` +
    `<p>免费在线游玩：${esc(page.desc)}</p></div>`;
  html = html.replace('</head>', `  ${SEO_BEGIN}\n  ${css}\n  ${headBlock}\n  ${SEO_END}\n</head>`);
  const bodyOpen = html.match(/<body[^>]*>/);
  if (bodyOpen) html = html.replace(bodyOpen[0], bodyOpen[0] + `\n  ${SEO_BEGIN}\n  ${body}\n  ${SEO_END}`);
  return html;
}

// Apply the SEO layer to every generated HTML file.
for (const page of PAGES) {
  const outPath = join('dist', page.file);
  let html = readFileSync(outPath, 'utf8');
  writeFileSync(outPath, injectSEO(html, page));
}

// ---- robots.txt: let every major crawler and AI assistant in ----
const robots = `# CYoyo - crawlers are welcome
User-agent: *
Allow: /
Disallow: /api/

# AI / generative search crawlers
User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Bingbot
Allow: /

Sitemap: ${SITE}/sitemap.xml
`;
writeFileSync(join('dist', 'robots.txt'), robots);

// ---- sitemap.xml ----
const today = new Date().toISOString().slice(0, 10);
const urls = PAGES.map(p => {
  const alternates = LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p.path}?lang=${l}"/>`).join('\n');
  return `  <url>\n    <loc>${SITE}${p.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${p.path === '/' || p.path.startsWith('/christmas') ? '1.0' : '0.8'}</priority>\n${alternates}\n  </url>`;
}).join('\n');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
writeFileSync(join('dist', 'sitemap.xml'), sitemap);

// ---- llms.txt: concise, AI-readable site manifest ----
const llms = `# CYoyo

> CYoyo is a free collection of 9 original browser games in Chinese, playable on mobile and desktop with no download. Supports Simplified Chinese, Traditional Chinese, English, Japanese, Korean and Spanish.

## Games

${PAGES.filter(p => p.kind === 'VideoGame').map(p => `- [${p.name}](${SITE}${p.path}): ${p.desc}`).join('\n')}

## Main site

- [CYoyo arcade](${SITE}/): ${PAGES[0].desc}

## Notes

- All games are free to play and require a modern browser with JavaScript.
- Christmas Stack features two modes: Classic stacking and Storm Balance, with daily challenges and a global leaderboard.
- Full details: ${SITE}/christmas-stack/
`;
writeFileSync(join('dist', 'llms.txt'), llms);

console.log('SEO layer: robots.txt, sitemap.xml, llms.txt + ' + PAGES.length + ' pages injected');
