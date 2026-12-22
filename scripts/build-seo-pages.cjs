'use strict';

/* Offline static SEO page & sitemap generator for Mahjong Steps (mahjongsteps.com).
   Zero external dependencies. Reads real trilingual course/pattern data and generates
   50 static HTML landing pages (/tw/, /en/, and 16 topic hubs x 3 languages) + sitemap.xml (51 total URLs). */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://mahjongsteps.com';
const LASTMOD = '2026-12-22';

// Load project data modules safely in a minimal sandbox
function loadDataModules() {
  const ctx = vm.createContext({ console, Math, Object, Array, Set, Map, JSON });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  for (const rel of [
    'tile-utils.js',
    'tile-art.js',
    'course/reference-data.js',
    'course/mcr-fans.js',
    'course/fan-examples-data.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  return {
    Utils: ctx.MahjongUtils,
    Art: ctx.MahjongTileArt,
    HKRef: ctx.MahjongHKReference || [],
    MCRFans: ctx.MahjongMCRFans,
    Examples: ctx.MahjongFanExamples
  };
}

const { Utils, Art, HKRef, MCRFans, Examples } = loadDataModules();

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const L = (zh, tw, en) => ({ zh, tw, en });
const pick = (obj, lang) => (obj ? (obj[lang] || obj.zh || obj.en || '') : '');

const HONORS = ['04-east-wind', '05-south-wind', '06-west-wind', '07-north-wind', '03-red-dragon', '02-green-dragon', '01-white-dragon'];
const FLOWERS = ['35-spring', '36-summer', '37-autumn', '38-winter', '39-plum', '40-orchid', '41-chrysanthemum', '42-bamboo'];

function tileAssetPath(id) {
  if (!id || id === 'j1') return null;
  const s = id[0];
  const n = Number(id[1]);
  if (s === 'z') return `assets/hongkong/${HONORS[n - 1]}.svg`;
  if (s === 'f') return `assets/hongkong/${FLOWERS[n - 1]}.svg`;
  const base = { m: 7, p: 16, s: 25 }[s];
  const suit = { m: 'characters', p: 'circles', s: 'bamboos' }[s];
  if (!base || !suit) return null;
  return `assets/hongkong/${String(base + n).padStart(2, '0')}-${suit}-${n}.svg`;
}

function tileHtml(id, lang, rootRel, isWin, size) {
  const name = Utils.tileName(id, lang, 'default');
  if (id === 'j1') {
    if (size === 'lg') {
      return `<span class="sp-tile is-joker" title="${esc(name)}" role="img" aria-label="${esc(name)}">${Art.svg(id)}</span>`;
    }
    return `<span class="sp-tile is-joker${isWin ? ' is-win' : ''}" title="${esc(name)}"><span class="sp-joker-txt">J</span></span>`;
  }
  const rel = tileAssetPath(id);
  const w = size === 'lg' ? 40 : 24;
  const h = size === 'lg' ? 56 : 34;
  return `<span class="sp-tile${isWin ? ' is-win' : ''}" title="${esc(name)}"><img src="${rootRel}${rel}" alt="${esc(name)}" loading="lazy" decoding="async" width="${w}" height="${h}"></span>`;
}

function renderHand(example, lang, rootRel) {
  if (!example || !Array.isArray(example.groups)) return '';
  let marked = false;
  const groups = example.groups.map(grp =>
    `<span class="sp-group">${grp.map(id => {
      const isWin = !marked && example.winTile && id === example.winTile;
      if (isWin) marked = true;
      return tileHtml(id, lang, rootRel, isWin, 'sm');
    }).join('')}</span>`
  ).join('');
  const note = example.tag ? pick(example.tag, lang) : '';
  return `<div class="sp-hand" aria-label="${esc(lang === 'en' ? 'Example hand tiles' : '示例牌型')}">${groups}</div>${note ? `<p class="sp-fan-note">${esc(note)}</p>` : ''}`;
}

const TOPICS = [
  {
    slug: 'guide',
    nav: L('5 分钟入门', '5 分鐘入門', '5-Min Guide'),
    dir: L('5 分钟学会麻将入门指南', '5 分鐘學會麻雀入門指南', 'Learn Mahjong in 5 Minutes'),
    priority: '0.9'
  },
  {
    slug: 'play',
    nav: L('在线牌桌', '線上牌桌', 'Play Online'),
    dir: L('免费在线麻将网页版牌桌', '免費線上麻雀網頁版牌桌', 'Free 4-Player Online Mahjong Table'),
    priority: '0.9'
  },
  {
    slug: 'daily-mahjong-puzzle',
    nav: L('每日 5 题', '每日 5 題', 'Daily 5'),
    dir: L('每日 5 题：何切牌效与算番快练', '每日 5 題：何切牌效與算番快練', 'Daily 5 WWYD & Scoring Puzzles'),
    priority: '0.9'
  },
  {
    slug: 'hong-kong-mahjong',
    nav: L('香港麻将', '香港麻雀', 'Hong Kong'),
    dir: L('香港麻将规则与 30 组番数表', '香港麻雀規則與 30 組番數表', 'Hong Kong Mahjong Scoring Chart'),
    priority: '0.9'
  },
  {
    slug: 'mcr-mahjong-81-fans',
    nav: L('国标 81 番', '國標 81 番', 'MCR 81 Fans'),
    dir: L('中国国标麻将 MCR 81 番图解', '中國國標麻將 MCR 81 番圖解', 'Chinese Official MCR 81 Patterns'),
    priority: '0.9'
  },
  {
    slug: 'sichuan-mahjong',
    nav: L('四川血战', '四川血戰', 'Sichuan'),
    dir: L('四川麻将血战到底规则与算番', '四川麻將血戰到底規則與算番', 'Sichuan Blood Battle Rules'),
    priority: '0.8'
  },
  {
    slug: 'american-mahjong',
    nav: L('美式麻将', '美式麻將', 'American'),
    dir: L('美式麻将 Charleston 与 Joker 指南', '美式麻將 Charleston 與 Joker 指南', 'American Mahjong Guide'),
    priority: '0.8'
  },
  {
    slug: 'mahjong-tiles',
    nav: L('麻将牌图鉴', '麻雀牌圖鑑', 'Tile Library'),
    dir: L('麻将牌图鉴大全（144张/43种名称）', '麻雀牌圖鑑大全（144張/43種名稱）', 'Full 144 Mahjong Tiles Chart (Names & Numbers)'),
    priority: '0.8'
  },
  {
    slug: 'tools/wait-calculator',
    nav: L('听牌何切计算器', '聽牌何切計算器', 'Wait Calculator'),
    dir: L('麻将听牌与何切牌效计算器', '麻雀聽牌與何切牌效計算器', 'Mahjong Wait & Discard Calculator'),
    priority: '0.9'
  },
  {
    slug: 'tools/hk-faan-calculator',
    nav: L('香港麻将算番器', '香港麻雀計番器', 'HK Faan Calculator'),
    dir: L('香港麻将算番器（自动拆牌计分）', '香港麻雀計番器（自動拆牌計分）', 'Hong Kong Mahjong Faan Calculator'),
    priority: '0.9'
  },
  {
    slug: 'tools/weekend-table',
    nav: L('Mahjong Night', 'Mahjong Night', 'Mahjong Night'),
    dir: L('Mahjong Night：4 人麻将组局邀请 & 60 秒同桌挑战', 'Mahjong Night：4 人麻雀組局邀請 & 60 秒同桌挑戰', 'Mahjong Night: Invite Friends & 60-Sec Table Challenge'),
    priority: '0.9'
  },
  {
    slug: 'tools/sichuan-fan-calculator',
    nav: L('四川麻将算番器', '四川麻將算番器', 'Sichuan Calculator'),
    dir: L('四川血战到底算番器（定缺校验/带根/封顶）', '四川血戰到底算番器（定缺校驗/帶根/封頂）', 'Sichuan Blood Battle Fan Calculator'),
    priority: '0.9'
  },
  {
    slug: 'tools/american-charleston-trainer',
    nav: L('美式换牌与 Joker', '美式換牌與 Joker', 'Charleston & Joker'),
    dir: L('美式麻将 Charleston 换牌 & Joker 规则训练器', '美式麻將 Charleston 換牌 & Joker 規則訓練器', 'American Charleston & Joker Trainer'),
    priority: '0.9'
  },
  {
    slug: 'tools/mcr-fan-calculator',
    nav: L('国标 81 番算番器', '國標 81 番算番器', 'MCR Fan Calculator'),
    dir: L('中国国标麻将 MCR 81 番自动算番器（五原则不重复校验）', '中國國標麻將 MCR 81 番自動算番器（五原則不重複校驗）', 'MCR Mahjong 81-Fan Calculator (Non-Repetition Check)'),
    priority: '0.9'
  },
  {
    slug: 'tools/mcr-fan-quiz',
    nav: L('国标算番挑战', '國標算番挑戰', 'MCR Scoring Quiz'),
    dir: L('国标麻将算番挑战 & 每日 5 题（诈和陷阱/错题本）', '國標麻將算番挑戰 & 每日 5 題（詐和陷阱/錯題本）', 'MCR Mahjong Scoring Quiz & Daily 5 Practice'),
    priority: '0.9'
  },
  {
    slug: 'tools/mcr-efficiency-trainer',
    nav: L('国标凑 8 番何切', '國標湊 8 番何切', 'MCR 8-Fan Trainer'),
    dir: L('国标麻将凑 8 番何切与做牌效率训练器（死手预警）', '國標麻將湊 8 番何切與做牌效率訓練器（死手預警）', 'MCR Mahjong WWYD & 8-Fan Efficiency Trainer'),
    priority: '0.9'
  }
];

function urlPath(slug, lang) {
  const prefix = lang === 'zh' ? '' : `${lang}/`;
  return slug ? `/${prefix}${slug}/` : `/${prefix}`;
}

function absUrl(slug, lang) {
  return `${ORIGIN}${urlPath(slug, lang)}`;
}

function relHref(targetSlug, targetLang, rootRel) {
  const p = urlPath(targetSlug, targetLang).replace(/^\//, '');
  return p ? `${rootRel}${p}` : rootRel;
}

function appHref(lang, hash, rootRel) {
  if (lang === 'en') return `${rootRel}en/#${hash}`;
  if (lang === 'tw') return `${rootRel}tw/#${hash}`;
  return `${rootRel}?lang=zh#${hash}`;
}

const SITE_UI = {
  zh: {
    htmlLang: 'zh-Hans',
    ogLocale: 'zh_CN',
    siteName: '雀步 · Mahjong Steps',
    brandMark: '雀',
    brandMain: '雀步',
    brandSub: 'MAHJONG STEPS',
    homeLabel: '首页',
    dirTitle: '麻将学习与实战专题导航',
    langLabel: '切换语言：',
    foot: '雀步 · MAHJONG STEPS — 免下载、免注册的免费在线麻将网页版与教学练习场',
    ctaPlay: '立即进入实战牌桌 →',
    ctaDaily: '挑战今日 5 题快练 →',
    ctaCoach: 'AI 教练陪打第一局 →',
    ctaVault: '免费盲盒与 SSR 闪卡 →'
  },
  tw: {
    htmlLang: 'zh-Hant',
    ogLocale: 'zh_TW',
    siteName: '雀步 · Mahjong Steps',
    brandMark: '雀',
    brandMain: '雀步',
    brandSub: 'MAHJONG STEPS',
    homeLabel: '首頁',
    dirTitle: '麻雀學習與實戰專題導覽',
    langLabel: '切換語言：',
    foot: '雀步 · MAHJONG STEPS — 免下載、免註冊的免費線上麻雀網頁版與教學練習場',
    ctaPlay: '立即進入實戰牌桌 →',
    ctaDaily: '挑戰今日 5 題快練 →',
    ctaCoach: 'AI 教練陪打第一局 →',
    ctaVault: '免費盲盒與 SSR 閃卡 →'
  },
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    siteName: 'Mahjong Steps',
    brandMark: 'M',
    brandMain: 'Mahjong Steps',
    brandSub: 'PLAY & LEARN',
    homeLabel: 'Home',
    dirTitle: 'Mahjong Guides, Scoring Charts & Free Tables',
    langLabel: 'Language:',
    foot: 'Mahjong Steps — Authentic 4-player browser Mahjong (Not Solitaire), Daily 5 WWYD puzzles & 125 visual scoring patterns',
    ctaPlay: 'Open Free 4-Player Table →',
    ctaDaily: 'Solve Today’s 5 Puzzles →',
    ctaCoach: 'Play First Hand with AI Coach →',
    ctaVault: 'Free Blind Box & SSR Cards →'
  }
};

function langSwitchHref(targetSlug, targetLang, rootRel) {
  if (!targetSlug && targetLang === 'zh') return `${rootRel}?lang=zh`;
  return relHref(targetSlug, targetLang, rootRel);
}

function renderDirectory(slug, lang, rootRel) {
  const ui = SITE_UI[lang];
  const links = TOPICS.map(tp =>
    `<a href="${relHref(tp.slug, lang, rootRel)}">${esc(pick(tp.dir, lang))}</a>`
  ).join('');
  const preserveClick = slug
    ? ` onclick="if(location.search||location.hash){this.href=this.getAttribute('href').split('?')[0]+(location.search||'')+(location.hash||'');}"`
    : '';
  return `<nav class="seo-links" aria-label="${esc(ui.dirTitle)}">
    <div class="seo-links-title">${esc(ui.dirTitle)}</div>
    <div class="seo-links-grid">${links}<a href="${appHref(lang, 'vault', rootRel)}">${esc(ui.ctaVault)}</a></div>
    <div class="seo-links-langs">
      <span>${esc(ui.langLabel)}</span>
      <a href="${langSwitchHref(slug, 'zh', rootRel)}" hreflang="zh-Hans"${lang === 'zh' ? ' aria-current="true"' : ''}${preserveClick}>简体中文</a>
      <a href="${langSwitchHref(slug, 'tw', rootRel)}" hreflang="zh-Hant"${lang === 'tw' ? ' aria-current="true"' : ''}${preserveClick}>繁體中文</a>
      <a href="${langSwitchHref(slug, 'en', rootRel)}" hreflang="en"${lang === 'en' ? ' aria-current="true"' : ''}${preserveClick}>English</a>
    </div>
  </nav>`;
}

function ogImageFor(lang) {
  return lang === 'en'
    ? { file: 'assets/og-cover-en.png', url: `${ORIGIN}/assets/og-cover-en.png`, width: 1200, height: 669 }
    : { file: 'assets/og-cover.png', url: `${ORIGIN}/assets/og-cover.png`, width: 1200, height: 630 };
}

function wrapPage({ slug, lang, title, desc, keywords, jsonLd, bodyHtml, extraStyles, extraScripts, extraHeadHtml }) {
  const ui = SITE_UI[lang];
  const og = ogImageFor(lang);
  const slugSegments = slug ? slug.split('/').filter(Boolean).length : 0;
  const depth = (lang === 'zh' ? 0 : 1) + slugSegments;
  const rootRel = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = absUrl(slug, lang);
  const styleTags = (extraStyles || []).map(s => `  <link rel="stylesheet" href="${rootRel}${s}">`).join('\n');
  const scriptBlock = (extraScripts && extraScripts.length)
    ? `\n  <script>window.MAHJONG_ASSET_BASE='${rootRel}';</script>\n` + extraScripts.map(s => `  <script src="${rootRel}${s}" defer></script>`).join('\n')
    : '';
  const headExtra = extraHeadHtml ? `\n  ${extraHeadHtml}` : '';

  const hreflangs = [
    `<link rel="alternate" hreflang="zh-Hans" href="${absUrl(slug, 'zh')}">`,
    `<link rel="alternate" hreflang="zh-Hant" href="${absUrl(slug, 'tw')}">`,
    `<link rel="alternate" hreflang="en" href="${absUrl(slug, 'en')}">`,
    `<link rel="alternate" hreflang="x-default" href="${absUrl(slug, 'en')}">`
  ].join('\n  ');

  const navSlugs = ['guide', 'play', 'daily-mahjong-puzzle', 'tools/weekend-table', 'hong-kong-mahjong', 'mcr-mahjong-81-fans'];
  const navLinks = [
    `<a href="${langSwitchHref('', lang, rootRel)}"${slug === '' ? ' aria-current="page"' : ''}>${esc(ui.homeLabel)}</a>`,
    ...navSlugs.map(ns => {
      const tp = TOPICS.find(t => t.slug === ns);
      if (!tp) return '';
      return `<a href="${relHref(tp.slug, lang, rootRel)}"${slug === tp.slug ? ' aria-current="page"' : ''}>${esc(pick(tp.nav, lang))}</a>`;
    })
  ].join('');

  const langOptions = [
    ['zh', '简体中文'],
    ['tw', '繁體中文'],
    ['en', 'English']
  ].map(([l, label]) =>
    `<option value="${langSwitchHref(slug, l, rootRel)}"${l === lang ? ' selected' : ''}>${label}</option>`
  ).join('');

  return `<!doctype html>
<html lang="${ui.htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  ${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ''}
  <meta name="robots" content="index, follow">
  <meta name="theme-color" content="#06493e">
  <link rel="canonical" href="${canonical}">
  ${hreflangs}
  <link rel="icon" type="image/svg+xml" href="${rootRel}assets/favicon.svg">
  <link rel="apple-touch-icon" href="${rootRel}${og.file}">
  <meta property="og:type" content="${slug ? 'article' : 'website'}">
  <meta property="og:site_name" content="${esc(ui.siteName)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${og.url}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="${og.width}">
  <meta property="og:image:height" content="${og.height}">
  <meta property="og:locale" content="${ui.ogLocale}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${og.url}">
  <link rel="stylesheet" href="${rootRel}style.css">
  <link rel="stylesheet" href="${rootRel}seo-pages.css">
${styleTags ? styleTags + '\n' : ''}  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>${headExtra}
</head>
<body>
  <div class="shell">
    <header>
      <a class="brand" href="${langSwitchHref('', lang, rootRel)}" aria-label="${esc(ui.siteName)}">
        <span class="brandmark">${esc(ui.brandMark)}</span>
        <span>${esc(ui.brandMain)} <small>${esc(ui.brandSub)}</small></span>
      </a>
      <nav class="sp-nav" aria-label="${esc(lang === 'en' ? 'Primary navigation' : (lang === 'tw' ? '主導覽' : '主导航'))}">
        ${navLinks}
      </nav>
      <label class="language">
        <span class="sr">Language</span>
        <select id="spLangSelect" name="lang" aria-label="Language" onchange="if(this.value){var u=this.value,s=location.search||'',h=location.hash||'';location.href=(u.indexOf('?')>=0&amp;&amp;s?u+'&amp;'+s.slice(1):u+s)+h}">
          ${langOptions}
        </select>
      </label>
    </header>
    <main>
      ${bodyHtml}
      ${renderDirectory(slug, lang, rootRel)}
    </main>
    <footer>
      <span>${esc(ui.foot)}</span>
    </footer>
  </div>${scriptBlock}
</body>
</html>
`;
}

function breadcrumbLd(slug, lang, pageName) {
  const ui = SITE_UI[lang];
  const items = [{
    '@type': 'ListItem',
    position: 1,
    name: ui.homeLabel,
    item: absUrl('', lang)
  }];
  if (slug) {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: pageName,
      item: absUrl(slug, lang)
    });
  }
  return { '@type': 'BreadcrumbList', itemListElement: items };
}

function weekendCtaLabel(lang) {
  return lang === 'en'
    ? 'Host a Mahjong Night (60-sec challenge) →'
    : lang === 'tw'
      ? 'Mahjong Night 發起麻雀局 →'
      : 'Mahjong Night 发起麻将局 →';
}

function tilesChartAnchor(lang) {
  return lang === 'en'
    ? 'Full 144 Mahjong Tiles Chart (Names & Numbers)'
    : lang === 'tw'
      ? '完整 144 張麻雀牌圖鑑速查表（含名稱與數字）'
      : '完整 144 张麻将牌图鉴速查表（含名称与数字）';
}

function breadcrumbHtml(lang, rootRel, pageName) {
  const ui = SITE_UI[lang];
  return `<nav class="sp-crumb" aria-label="Breadcrumb"><a href="${langSwitchHref('', lang, rootRel)}">${esc(ui.homeLabel)}</a><span>/</span><span>${esc(pageName)}</span></nav>`;
}

// === Page Builders ===

function getSpaScriptPaths() {
  const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [];
  const re = /<script\s+src="([^"]+)"\s+defer><\/script>/g;
  let m;
  while ((m = re.exec(rootHtml))) scripts.push(m[1]);
  return scripts;
}

function renderHeroBoardHtml(rootRel, boardFooter) {
  const mkTile = (file, idx) =>
    `<span class="tile"><img class="tile-art" src="${rootRel}assets/hongkong/${file}" decoding="async" loading="lazy" fetchpriority="low" alt="" draggable="false"><span class="tile-index">${idx}</span></span>`;
  const scatter = [
    ['27-bamboos-2.svg', '2'],
    ['20-circles-4.svg', '4'],
    ['13-characters-6.svg', '6'],
    ['07-north-wind.svg', 'N'],
    ['10-characters-3.svg', '3'],
    ['24-circles-8.svg', '8']
  ];
  const rack = [
    ['27-bamboos-2.svg', '2'],
    ['28-bamboos-3.svg', '3'],
    ['29-bamboos-4.svg', '4'],
    ['19-circles-3.svg', '3'],
    ['19-circles-3.svg', '3'],
    ['19-circles-3.svg', '3'],
    ['14-characters-7.svg', '7'],
    ['15-characters-8.svg', '8'],
    ['16-characters-9.svg', '9'],
    ['02-green-dragon.svg', 'G'],
    ['02-green-dragon.svg', 'G'],
    ['02-green-dragon.svg', 'G'],
    ['04-east-wind.svg', 'E']
  ];
  return `<div class="mahjong-board">
            <div class="wall wall-top">${'<i></i>'.repeat(13)}</div>
            <div class="wall wall-left">${'<i></i>'.repeat(11)}</div>
            <div class="wall wall-right">${'<i></i>'.repeat(11)}</div>
            <div class="board-center">
              <span class="board-label">MAHJONG STEPS</span>
              <div class="board-scatter">
                ${scatter.map(([f, idx], i) => `<span class="scatter scatter-${i}">${mkTile(f, idx)}</span>`).join('\n                ')}
              </div>
            </div>
            <div class="board-rack">
              ${rack.map(([f, idx]) => mkTile(f, idx)).join('\n              ')}
            </div>
            <span class="board-footer">${esc(boardFooter)}</span>
          </div>`;
}

function renderTrustBarHtml(lang) {
  const items = lang === 'en'
    ? ['✓ 3–5 min hands', '✓ Close & resume anytime', '✓ No sign-up or download', '✓ Unlimited free vs AI', '✓ Real 4-player (not Solitaire)']
    : lang === 'tw'
      ? ['✓ 3–5 分鐘一局', '✓ 隨時退出秒級恢復', '✓ 免下載免註冊', '✓ 無限免費無體力限制', '✓ 正宗 4 人非連連看']
      : ['✓ 3–5 分钟一局', '✓ 随时退出秒级恢复', '✓ 免下载免注册', '✓ 无限免费无体力限制', '✓ 正宗 4 人非连连看'];
  const aria = lang === 'en' ? 'Key highlights' : lang === 'tw' ? '核心優勢' : '核心优势';
  return `<ul class="ms-trust-bar" aria-label="${esc(aria)}">${items.map(item => `<li class="ms-trust-chip">${esc(item)}</li>`).join('')}</ul>`;
}

function buildLocalizedHome(lang) {
  const rootRel = '../';
  const ui = SITE_UI[lang];
  const copy = {
    tw: {
      title: '免費4人麻雀網頁版：3分鐘一局隨時退出恢復｜免下載免註冊｜雀步',
      desc: '3–5 分鐘一局的正宗 4 人麻雀網頁版（非連連看）！支援隨時關閉網頁、回來秒級續局，免下載、免註冊、無體力限制無限暢玩。涵蓋香港麻雀、國標 MCR、四川血戰到底與美式麻將，內建 AI 聽牌教練與算番器。',
      keywords: '免費線上麻雀,香港麻雀,香港麻雀計番,國標麻將,四川血戰到底,美式麻將,麻雀教學,雀步',
      navLabel: '主導覽',
      nav: { home: '首頁', guide: '5 分鐘入門', daily: '每日 5 題', vault: '盲盒與收藏', learn: '選擇玩法' },
      eyebrow: 'A LITTLE PRACTICE, A LOT OF JOY',
      h1Html: '從第一張牌開始，<br>慢慢學會麻雀。',
      lead: '不必一次記住所有規則。認識牌、動手練習、理解每一步，帶著自信走上真正的牌桌。',
      btnGuide: '5 分鐘快速入門 →',
      btnPlay: '牌桌操練場 →',
      btnDaily: '每日 5 題快練 →',
      btnCourse: '系統課程（40 課）',
      caption: '無需註冊 · 5 分鐘開始 · 三種語言',
      noscript: '目前瀏覽器未啟用 JavaScript。啟用後即可體驗完整互動牌桌、即時聽牌提示與四套麻雀教學課程。',
      boardFooter: '準備好，一起學麻雀',
      choose: '選擇你想學的玩法',
      chooseDesc: '每張牌桌都有自己的規則，從你感興趣的一種開始。',
      cards: [
        ['港', '香港麻雀', '認識牌、拼牌與出牌思路', '推薦學習路徑 →'],
        ['中', '中國國標麻將', '了解競賽麻將與番種', '完整課程 →'],
        ['川', '四川血戰到底', '定缺、血戰與桌規選擇', '首批課程 →'],
        ['美', '美式麻將', '認識 Joker 與換牌', '完整課程 →']
      ],
      galleryLabel: '查看完整麻雀圖鑑 →',
      overviewAria: '關於雀步線上麻雀網頁版',
      overviewEyebrow: 'FREE ONLINE MAHJONG · PLAY & LEARN',
      overviewTitle: '免費線上麻雀網頁版：免下載即開即玩，四套玩法一站練習',
      overviewBody: '雀步（Mahjong Steps）是專為學習與實戰打造的純網頁麻雀練習場，無需下載 App 或註冊帳號，手機與電腦打開瀏覽器即可開局。支援香港麻雀（三番起胡、十番封頂）、中國國標麻將 MCR（81 番種速查與 8 番起和）、四川血戰到底（定缺與血戰）及美式麻將（Charleston 換牌與 Joker），並配有 125 組真實牌面番種圖解與即時聽牌預覽。',
      faqs: [
        ['雀步是免費的嗎？需要下載或註冊嗎？', '完全免費，免下載、免註冊。直接打開網頁即可進入牌桌操練場或零基礎互動課程，支援簡體中文、繁體中文與 English。'],
        ['支援哪些麻雀規則與番種查詢？', '內置香港、中國國標（MCR）、四川血戰到底與美式麻將四套完整玩法，每套玩法均附帶靜態牌型示例與番種積分速查表。'],
        ['零基礎新手怎麼最快上手？', '推薦先花 5 分鐘看完一頁式圖文互動指南，點擊底部「AI 教練陪打第一局」即可邊打邊學目標番型與切牌思路，還能免費拆牌桌桌布盲盒並收集 SSR 番種閃卡。'],
        ['手機瀏覽器能看清全部手牌嗎？', '支援。手機端採用雙排完整手牌佈局與全覽牌河視圖，點選一張牌可即時預覽聽牌與場上餘張，再次點擊即可出牌。']
      ],
      footBrand: '雀步 · MAHJONG STEPS',
      footDesc: '一個為學習而生的麻雀練習場'
    },
    en: {
      title: '4-Player Mahjong Online (Not Solitaire) – Free, No Sign-Up',
      desc: 'Play real 4-player Mahjong in 3–5 minutes—close your tab anytime and resume instantly. Free, no sign-up or download. HK, Sichuan, MCR & American vs AI.',
      keywords: '4-player mahjong online, four player mahjong, 4 person mahjong, authentic mahjong not solitaire, free online mahjong, learn mahjong, daily mahjong puzzle, hong kong mahjong scoring, mcr mahjong 81 fans, sichuan mahjong rules, american mahjong guide',
      navLabel: 'Primary navigation',
      nav: { home: 'Home', guide: '5-Min Guide', daily: 'Daily 5', vault: 'Vault & Box', learn: 'Explore styles' },
      eyebrow: 'AUTHENTIC 4-PLAYER MAHJONG (NOT SOLITAIRE)',
      h1Html: 'Every great game<br>starts with one tile.',
      lead: 'Authentic 4-player Hong Kong, Chinese Official (MCR), Sichuan & American Mahjong — not tile-matching Solitaire. Learn in 5 minutes and practise free in your browser.',
      btnGuide: 'Learn in 5 minutes →',
      btnPlay: 'Table playground →',
      btnDaily: 'Daily 5 Puzzles →',
      btnCourse: 'Full course (40 lessons)',
      caption: 'Not Solitaire · 4-Player Table · Free & SFW · Local Fair Shuffle',
      noscript: 'JavaScript is disabled in your browser. Enable it to launch the live 4-player Mahjong tables, real-time wait previews, and interactive courses.',
      boardFooter: 'Your seat is waiting',
      choose: 'Find your way to play',
      chooseDesc: 'Every table has its own rules. Start with the style that interests you.',
      cards: [
        ['HK', 'Hong Kong Mahjong', 'Tiles, hand shapes and discards', 'Featured learning path →'],
        ['MCR', 'Chinese Official (MCR)', 'Competition play and scoring patterns', 'Complete course →'],
        ['SC', 'Sichuan Blood Battle', 'Missing suit, blood battle and table rules', 'Starter course →'],
        ['US', 'American Mahjong', 'Meet jokers and the Charleston', 'Complete course →']
      ],
      galleryLabel: 'Explore all tiles →',
      overviewAria: 'About Mahjong Steps',
      overviewEyebrow: 'AUTHENTIC 4-PLAYER MAHJONG (NOT SOLITAIRE) · SFW & FREE',
      overviewTitle: 'Authentic 4-player Mahjong in your browser — Not Solitaire, zero download',
      overviewBody: 'Mahjong Steps is a clean, SFW, zero-install 4-player Mahjong practice table and learning studio (not tile-matching Solitaire). Play Hong Kong Mahjong, Chinese Official (MCR, all 81 scoring patterns), Sichuan Blood Battle, and American Mah Jongg with a 100% local deterministic shuffle (reproducible Deal Seed links), Daily 5 WWYD & Scoring puzzles, 125 visual scoring-hand examples, and live AI Target-Route coaching.',
      faqs: [
        ['Is this Mahjong Solitaire (tile-matching)?', 'No — Mahjong Steps is authentic 4-player table Mahjong (Hong Kong, Chinese Official MCR, Sichuan Blood Battle, and American Mah Jongg), not tile-matching Solitaire.'],
        ['Is the tile shuffle fair and unrigged?', 'Yes. Every deal is shuffled 100% locally in your browser using deterministic xorshift32 + Fisher-Yates with a visible Deal Seed you can copy and share to challenge friends on the exact same wall.'],
        ['Is Mahjong Steps free to play with no download or sign-up?', 'Yes — 100% free, clean & SFW with zero app install, registration, or paywalls on desktop and mobile browsers.'],
        ['Can a complete beginner learn here?', 'Yes! Start with the 5-Minute Visual Guide, sharpen instincts with the Daily 5 WWYD & Scoring puzzles, or launch your first live hand with our AI Target-Route coach in slow pace.']
      ],
      footBrand: 'MAHJONG STEPS',
      footDesc: 'Authentic 4-player Mahjong practice (Not Solitaire)'
    }
  }[lang];

  const og = ogImageFor(lang);
  const canonical = absUrl('', lang);
  const hreflangs = [
    `<link rel="alternate" hreflang="zh-Hans" href="${absUrl('', 'zh')}">`,
    `<link rel="alternate" hreflang="zh-Hant" href="${absUrl('', 'tw')}">`,
    `<link rel="alternate" hreflang="en" href="${absUrl('', 'en')}">`,
    `<link rel="alternate" hreflang="x-default" href="${absUrl('', 'en')}">`
  ].join('\n  ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: ui.siteName,
        url: canonical,
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        browserRequirements: 'Requires JavaScript for interactive tables',
        inLanguage: ui.htmlLang,
        image: og.url,
        description: copy.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: copy.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  const scriptTags = getSpaScriptPaths()
    .map(p => `  <script src="${rootRel}${p}" defer></script>`)
    .join('\n');

  const dirLinks = TOPICS.map(tp =>
    `            <a href="${rootRel}${lang}/${tp.slug}/">${esc(pick(tp.dir, lang))}</a>`
  ).join('\n');

  return `<!doctype html>
<html lang="${ui.htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(copy.title)}</title>
  <meta name="description" content="${esc(copy.desc)}">
  <meta name="keywords" content="${esc(copy.keywords)}">
  <meta name="robots" content="index, follow">
  <meta name="theme-color" content="#06493e">
  <link rel="canonical" href="${canonical}">
  ${hreflangs}
  <link rel="icon" type="image/svg+xml" href="${rootRel}assets/favicon.svg">
  <link rel="apple-touch-icon" href="${rootRel}${og.file}">

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(ui.siteName)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${esc(copy.title)}">
  <meta property="og:description" content="${esc(copy.desc)}">
  <meta property="og:image" content="${og.url}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="${og.width}">
  <meta property="og:image:height" content="${og.height}">
  <meta property="og:locale" content="${ui.ogLocale}">
  <meta property="og:locale:alternate" content="zh_CN">
  <meta property="og:locale:alternate" content="zh_TW">
  <meta property="og:locale:alternate" content="en_US">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(copy.title)}">
  <meta name="twitter:description" content="${esc(copy.desc)}">
  <meta name="twitter:image" content="${og.url}">

  <link rel="stylesheet" href="${rootRel}style.css">
  <link rel="stylesheet" href="${rootRel}course/course.css" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="${rootRel}course/mcr.css" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="${rootRel}playground/style.css" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="${rootRel}playground/full-style.css" media="print" onload="this.media='all'">
  <noscript>
    <link rel="stylesheet" href="${rootRel}course/course.css">
    <link rel="stylesheet" href="${rootRel}course/mcr.css">
    <link rel="stylesheet" href="${rootRel}playground/style.css">
    <link rel="stylesheet" href="${rootRel}playground/full-style.css">
  </noscript>

  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <div class="shell">
    <header>
      <a class="brand" href="#home" aria-label="${esc(ui.siteName)}">
        <span class="brandmark">${esc(ui.brandMark)}</span>
        <span>${esc(ui.brandMain)} <small>${esc(ui.brandSub)}</small></span>
      </a>
      <nav aria-label="${esc(copy.navLabel)}">
        <button id="homeBtn" class="navbtn" aria-current="page">${esc(copy.nav.home)}</button>
        <button id="guideBtn" class="navbtn">${esc(copy.nav.guide)}</button>
        <button id="dailyBtn" class="navbtn">${esc(copy.nav.daily)}</button>
        <a id="nightNavLink" class="navbtn" href="${relHref('tools/weekend-table', lang, rootRel)}?from=nav">Mahjong Night</a>
        <button id="vaultBtn" class="navbtn">${esc(copy.nav.vault)}</button>
        <button id="learnBtn" class="navbtn">${esc(copy.nav.learn)}</button>
      </nav>
      <label class="language">
        <span class="sr">Language</span>
        <select id="lang">
          <option value="zh"${lang === 'zh' ? ' selected' : ''}>简体中文</option>
          <option value="tw"${lang === 'tw' ? ' selected' : ''}>繁體中文</option>
          <option value="en"${lang === 'en' ? ' selected' : ''}>English</option>
        </select>
      </label>
    </header>
    <main id="app" data-prerendered="${lang}">
      <section class="hero">
        <div>
          <div class="eyebrow">${esc(copy.eyebrow)}</div>
          <h1>${copy.h1Html}</h1>
          <p>${esc(copy.lead)}</p>
          <div class="actions">
            <button class="btn" data-guide-enter>${esc(copy.btnGuide)}</button>
            <button class="btn alt" data-play-enter>${esc(copy.btnPlay)}</button>
            <button class="btn alt" data-daily-enter>${esc(copy.btnDaily)}</button>
            <a class="btn alt" href="${rootRel}${lang}/tools/weekend-table/?from=home" style="text-decoration:none">${esc(lang === 'en' ? 'Host a Mahjong Night →' : '發起麻雀局 →')}</a>
            <button class="btn alt" data-mode="begin">${esc(copy.btnCourse)}</button>
          </div>
          ${renderTrustBarHtml(lang)}
          <div class="caption">${esc(copy.caption)}</div>
          <noscript>
            <p class="noscript-banner">${esc(copy.noscript)}</p>
          </noscript>
        </div>
        <div class="illustration" aria-hidden="true">
          ${renderHeroBoardHtml(rootRel, copy.boardFooter)}
        </div>
      </section>
      <section id="styles">
        <div class="sectionhead">
          <div>
            <div class="eyebrow">EXPLORE THE STYLES</div>
            <h2>${esc(copy.choose)}</h2>
          </div>
          <p>${esc(copy.chooseDesc)}</p>
        </div>
        <div class="cards">
          ${copy.cards.map(([icon, name, summary, tag], i) =>
            `<button class="card" data-rule="${i}"><span class="icon">${esc(icon)}</span><h3>${esc(name)}</h3><p>${esc(summary)}</p><span class="tag">${esc(tag)}</span></button>`
          ).join('\n          ')}
        </div>
        <div class="gallery-link">
          <button class="btn alt" data-gallery>${esc(copy.galleryLabel)}</button>
          <a class="btn alt" href="${rootRel}${lang}/tools/weekend-table/?from=home" style="text-decoration:none">${esc(weekendCtaLabel(lang))}</a>
          <a class="btn alt" href="${rootRel}${lang}/mahjong-tiles/" style="text-decoration:none">${esc(tilesChartAnchor(lang))}</a>
        </div>
      </section>
      <section class="seo-overview" aria-label="${esc(copy.overviewAria)}">
        <div class="eyebrow">${esc(copy.overviewEyebrow)}</div>
        <h2>${esc(copy.overviewTitle)}</h2>
        <p>${esc(copy.overviewBody)}</p>
        <div class="seo-faq">
          ${copy.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n          ')}
        </div>
        <nav class="seo-links" aria-label="${esc(ui.dirTitle)}">
          <div class="seo-links-title">${esc(ui.dirTitle)}</div>
          <div class="seo-links-grid">
${dirLinks}
          </div>
          <div class="seo-links-langs">
            <span>${esc(ui.langLabel)}</span>
            <a href="${rootRel}?lang=zh" hreflang="zh-Hans" data-switch-lang="zh"${lang === 'zh' ? ' aria-current="true"' : ''}>简体中文</a>
            <a href="${rootRel}tw/" hreflang="zh-Hant" data-switch-lang="tw"${lang === 'tw' ? ' aria-current="true"' : ''}>繁體中文</a>
            <a href="${rootRel}en/" hreflang="en" data-switch-lang="en"${lang === 'en' ? ' aria-current="true"' : ''}>English</a>
          </div>
        </nav>
      </section>
    </main>
    <footer>
      <span>${esc(copy.footBrand)}</span>
      <span id="foot">${esc(copy.footDesc)}</span>
    </footer>
  </div>

  <script>window.MAHJONG_ASSET_BASE='${rootRel}';window.MAHJONG_SITE_ROOT='${rootRel}';window.MAHJONG_PAGE_LANG='${lang}';</script>
${scriptTags}
</body>
</html>
`;
}

function buildGuidePage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '5 分钟学会麻将',
      title: '5 分钟学会麻将：零基础图文入门指南（认牌、开局摆牌、胡牌公式、吃碰杠） | 雀步',
      desc: '零基础怎么快速学会打麻将？一页看懂麻将牌分类、4 人开局抓 13 张流程、4 组 1 对万能胡牌公式、吃碰杠胡区别与四大主流规则，看完立刻用 AI 教练免费陪打第一局。',
      keywords: '怎么打麻将,麻将怎么玩,麻将新手教学,5分钟学会麻将,4人麻将怎么摆牌,麻将胡牌公式,吃碰杠规则',
      h1: '5 分钟学会打麻将：零基础一页图文入门与开局流程',
      lead: '把复杂的规则先放一边。像朋友面对面教你一样，记住 4 人开局抓牌与胡牌公式这几个核心概念就能上桌开打，剩下的在 AI 教练陪打中边玩边懂。',
      openInteractive: '打开互动练习版指南 →',
      steps: [
        ['01 · 认识麻将牌（3 门数字牌 + 字牌）', '标准麻将的核心只有 34 种基础牌（每种 4 张，共 136 张）：万子（一万到九万）、筒子（一筒到九筒）、条子（一条到九条），外加风牌（东、南、西、北）与三元牌（红中、发财、白板）。', [['m1', 'm5', 'm9'], ['p2', 'p5', 'p8'], ['s1', 's5', 's9'], ['z1', 'z2', 'z5', 'z6', 'z7']]],
        ['02 · 四人开局摆牌与发牌（庄家 14 张、闲家 13 张）', '4 位玩家按东、南、西、北逆时针入座，将牌洗匀码成四面牌墙。掷骰确定庄家（东风）与开门位置后，每人依次抓满 13 张起手牌，庄家多抓第 14 张并率先打出第一张牌，牌局正式开始。', null],
        ['03 · 万能胡牌公式：4 组牌 + 1 对将（共 14 张）', '手里平时有 13 张牌，摸进或胡到第 14 张时，只要能正好拆成「4 组面子（每组 3 张）+ 1 对将牌（2 张相同）」就成胡！面子只有两种：顺子（同花色 3 张连号，如四五六筒）或刻子（3 张完全相同，如三张红中）。', [['m1', 'm2', 'm3'], ['p4', 'p5', 'p6'], ['s7', 's8', 's9'], ['z5', 'z5', 'z5'], ['p8', 'p8']]],
        ['04 · 每回合只做一件事：摸 1 张，打 1 张', '轮到你时，先从牌墙摸 1 张（手牌变 14 张），再打出 1 张最没用的孤张（变回 13 张）。新手口诀：优先留顺子、刻子和相邻搭子，先打单张字牌和孤立边张。', [['m2', 'm3', 'm4'], ['p3', 'p4', 'p5'], ['s6', 's7', 's8'], ['p8', 'p8'], ['s3', 's4'], ['z4']]],
        ['05 · 吃、碰、杠、胡的区别', '吃（只能吃上家的牌凑顺子，四川麻将不能吃）；碰（任意三家打出的牌，手里有 2 张相同就能碰成刻子）；杠（4 张相同，开杠后补摸 1 张）；胡（差最后 1 张就能凑齐 4 组 1 对并满足起胡番数）。', [['m3', 'm4', 'm5'], ['z5', 'z5', 'z5'], ['p6', 'p6', 'p6', 'p6']]],
        ['06 · 选一套你想先玩的规则', '香港麻将（3 番起胡，最经典）、四川血战到底（去掉字牌、定缺一门、节奏超快）、中国国标 MCR（8 分起和、81 番竞技）、美式麻将（含 Joker 与开局换牌）。新手强烈建议先从香港麻将或四川血战开始！', null]
      ],
      faqTitle: '新手常见入门问题',
      faqs: [
        ['四人麻将开局每人拿几张牌？', '常规 4 人麻将（香港、国标 MCR、四川）每位闲家起手拿 13 张牌，庄家多摸 1 张拿 14 张并先出牌；之后每回合维持 13 张，摸进或胡到第 14 张即可胡牌。'],
        ['吃、碰、杠的优先级怎么算？', '同一张弃牌如果有多人想要：胡牌优先于碰/杠，碰/杠优先于吃牌；而且「吃」只能吃上家（左手边）打出的牌，碰和胡则可以接任意三家打出的牌。'],
        ['零基础学麻将应该先练哪一种规则？', '最推荐从香港麻将（3 番起胡，节奏温和、番种经典）或四川血战到底（去掉字牌、规则极简、胡牌率高）入手。']
      ],
      bannerTitle: '看懂公式了？现在让 AI 教练陪你打第一局！',
      bannerDesc: '自动开启慢速节奏与常驻「目标路线 AI 建议」，每步告诉你该打哪张、为什么打，开局还送 +1 张免费盲盒券！'
    },
    tw: {
      crumb: '5 分鐘學會麻雀',
      title: '5 分鐘學會打麻雀：零基礎圖文入門指南（認牌、開局擺牌、胡牌公式、上碰槓） | 雀步',
      desc: '零基礎怎麼快速學會打麻雀？一頁看懂麻雀牌分類、4 人開局抓 13 張流程、4 組 1 對萬能胡牌公式、上碰槓胡區別與四大主流規則，看完立刻開啟 AI 教練免費陪打第一局。',
      keywords: '怎麼打麻雀,麻雀新手教學,香港麻雀入門,5分鐘學會麻雀,4人麻雀擺牌,麻雀胡牌公式',
      h1: '5 分鐘學會打麻雀：零基礎一頁圖文入門與開局流程',
      lead: '把複雜的番數表先放一邊。像朋友面對面教你一樣，記住 4 人開局抓牌與胡牌公式這幾個核心概念就能直接上桌，剩下的在 AI 教練陪打中邊玩邊懂。',
      openInteractive: '打開互動練習版指南 →',
      steps: [
        ['01 · 認識麻雀牌（3 門數字牌 + 字牌）', '標準麻雀核心只有 34 種基礎牌（每種 4 張，共 136 張）：萬子（一萬到九萬）、筒子（一筒到九筒）、索子（一索到九索），外加風牌（東、南、西、北）與三元牌（紅中、發財、白板）。', [['m1', 'm5', 'm9'], ['p2', 'p5', 'p8'], ['s1', 's5', 's9'], ['z1', 'z2', 'z5', 'z6', 'z7']]],
        ['02 · 四人開局擺牌與發牌（莊家 14 張、閒家 13 張）', '4 位玩家按東、南、西、北逆時針入座並將牌碼成四面牌牆。擲骰決定莊家與開門位置後，每人依序抓滿 13 張起手牌，莊家多抓第 14 張並率先打出第一張牌，牌局正式開始。', null],
        ['03 · 萬能胡牌公式：4 組牌 + 1 對眼（共 14 張）', '手裡平時有 13 張牌，摸進或食出第 14 張時，只要能正好拆成「4 組面子（每組 3 張）+ 1 對眼（2 張相同）」就成胡！面子只有兩種：順子（同花色 3 張連號）或刻子（3 張完全相同）。', [['m1', 'm2', 'm3'], ['p4', 'p5', 'p6'], ['s7', 's8', 's9'], ['z5', 'z5', 'z5'], ['p8', 'p8']]],
        ['04 · 每回合只做一件事：摸 1 張，打 1 張', '輪到你時，先從牌牆摸 1 張（變 14 張），再打出 1 張最孤立的牌（變回 13 張）。新手口訣：優先留順子、刻子與相鄰搭子，先打單張字牌與孤立邊張。', [['m2', 'm3', 'm4'], ['p3', 'p4', 'p5'], ['s6', 's7', 's8'], ['p8', 'p8'], ['s3', 's4'], ['z4']]],
        ['05 · 吃（上）、碰、槓、胡的區別', '吃／上（只能吃上家的牌湊順子，四川麻將不能吃）；碰（任意三家打出的牌，手裡有 2 張相同即可碰）；槓（4 張相同，開槓後補摸 1 張）；胡（湊齊 4 組 1 對並達起胡番數）。', [['m3', 'm4', 'm5'], ['z5', 'z5', 'z5'], ['p6', 'p6', 'p6', 'p6']]],
        ['06 · 選一套你想先玩的規則', '香港麻雀（3 番起胡，最經典）、四川血戰到底（定缺一門、節奏最快）、中國國標 MCR（8 分起和、81 番競技）、美式麻將（含 Joker 與 Charleston 換牌）。', null]
      ],
      faqTitle: '新手常見入門問題',
      faqs: [
        ['四人麻雀開局每人拿幾張牌？', '標準香港麻雀、國標與四川麻將中，每位閒家起手拿 13 張牌，莊家拿 14 張並先出牌；對局中維持 13 張，湊齊第 14 張即成胡。'],
        ['上（吃）、碰、槓的優先權怎麼算？', '胡牌優先於碰／槓，碰／槓優先於上（吃）；「上」只能取上家（左手邊）打出的牌，碰與胡則可接任意三家棄牌。'],
        ['零基礎建議從哪一套規則開始？', '推薦先從香港麻雀（3 番起胡、番種經典易懂）或四川血戰到底（無字牌、節奏快）上手。']
      ],
      bannerTitle: '看懂公式了？現在讓 AI 教練陪你打第一局！',
      bannerDesc: '自動開啟慢節奏與常駐「目標路線 AI 建議」，每步解釋該打哪張、為什麼打，開局還送 +1 張免費盲盒券！'
    },
    en: {
      crumb: '5-Minute Guide',
      title: 'How to Play 4-Player Mahjong in 5 Minutes (Not Solitaire)',
      desc: 'Learn real 4-player Mahjong fast: 13-tile deal, 4 sets + 1 pair, Chow/Pung/Kong & winning hands, then practice free in your browser with no sign-up.',
      keywords: 'how to play 4 player mahjong, how to play mahjong 4 players, how to set up mahjong for 4 players, 4 player mahjong, four player mahjong, 4 person mahjong, mahjong rules not solitaire',
      h1: 'How to Play 4-Player Mahjong in 5 Minutes: Rules & Setup (Not Solitaire)',
      lead: 'Real 4-player (four-person) table Mahjong — never tile-matching Solitaire. Learn how to set up the table, deal 13 tiles, and win with 4 sets + 1 pair, then play your first hand with a live AI coach.',
      openInteractive: 'Open Interactive Guide with Mini-Puzzles →',
      steps: [
        ['01 · Meet the Tiles (3 Numbered Suits + Honours)', 'Standard 4-player Mahjong uses 34 unique tile types (4 copies each = 136 tiles, or 144 with 8 bonus Flowers): Characters (1–9), Dots (1–9), Bamboo (1–9), plus 4 Winds (East, South, West, North) and 3 Dragons (Red, Green, White).', [['m1', 'm5', 'm9'], ['p2', 'p5', 'p8'], ['s1', 's5', 's9'], ['z1', 'z2', 'z5', 'z6', 'z7']]],
        ['02 · How to Set Up Mahjong for 4 Players (Walls, Dealer & 13-Tile Deal)', 'Seat 4 players counter-clockwise as East, South, West, and North. Shuffle face-down and stack 4 straight walls (17 or 18 stacks of 2 tiles per player). Roll dice to pick the East dealer and break the wall. Starting with East, deal 13 tiles to each player (4 tiles at a time for 3 rounds, then 1 each); East draws a 14th tile and makes the first discard.', null],
        ['03 · The Universal Winning Formula: 4 Sets + 1 Pair (14 Tiles)', 'During play you hold 13 tiles and draw or claim a 14th to win. Your 14 tiles must split cleanly into 4 sets of 3 tiles (either a Sequence like 4-5-6 Dots or a Triplet of 3 identical tiles) plus 1 Pair of 2 identical tiles.', [['m1', 'm2', 'm3'], ['p4', 'p5', 'p6'], ['s7', 's8', 's9'], ['z5', 'z5', 'z5'], ['p8', 'p8']]],
        ['04 · Turn Flow: Draw 1, Discard 1', 'Play moves counter-clockwise. On your turn, draw 1 tile from the wall (14 tiles), then discard 1 unwanted tile face-up into the center (back to 13). Beginner rule of thumb: keep completed sets and adjacent connectors; discard lone honours first.', [['m2', 'm3', 'm4'], ['p3', 'p4', 'p5'], ['s6', 's7', 's8'], ['p8', 'p8'], ['s3', 's4'], ['z4']]],
        ['05 · Calling Tiles: Chow, Pung, Kong & Win', 'Chow completes a 3-tile sequence using only the player to your left’s discard (disabled in Sichuan). Pung completes a triplet from any opponent’s discard. Kong declares 4 identical tiles and draws a replacement tile. Priority order: Win beats Pung/Kong, which beats Chow.', [['m3', 'm4', 'm5'], ['z5', 'z5', 'z5'], ['p6', 'p6', 'p6', 'p6']]],
        ['06 · Pick Your 4-Player Ruleset', 'Hong Kong (3-faan minimum, classic & friendly), Sichuan Blood Battle (108 tiles, no honours, missing suit, blazing fast), Chinese Official MCR (8-point minimum, 81 tournament patterns), or American Mah Jongg (Charleston pass & Jokers).', null]
      ],
      faqTitle: '4-Player Mahjong Quick FAQ',
      faqs: [
        ['How do you set up Mahjong for 4 players?', 'Shuffle all tiles face-down, build 4 two-tier walls (17 stacks per side for 136 tiles, 18 for 144), assign East/South/West/North counter-clockwise, break the wall with dice, and deal 13 tiles each (14 to East to start).'],
        ['How many tiles does each player hold in 4-player Mahjong?', 'Every player starts and plays with 13 tiles in hand (East draws the 14th tile on turn 1). You win when your 14th drawn or claimed tile completes 4 sets + 1 pair (or a special hand like Seven Pairs).'],
        ['Is 4-player Mahjong the same as Mahjong Solitaire?', 'No. Mahjong Solitaire is a single-player tile-matching puzzle. Authentic 4-player (four-person) Mahjong is a strategic draw-and-discard table game closer to Rummy or Poker, played against 3 opponents.']
      ],
      bannerTitle: 'Got the Basics? Play Your First Hand with an AI Coach!',
      bannerDesc: 'Starts in beginner slow pace with live AI Target-Route advice explaining every discard and claim — plus a bonus free blind-box ticket!'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">5-MINUTE VISUAL GUIDE</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'guide', rootRel)}">${esc(c.openInteractive)}</a>
        <a class="btn alt" href="${appHref(lang, 'coach/hk', rootRel)}">${esc(ui.ctaCoach)}</a>
      </div>
      <div class="sp-inline-links">
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
        <span>·</span>
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
      </div>
    </section>
    ${c.steps.map(([h2, p, groups], i) => `<section class="sp-sec" id="step-${i + 1}">
      <h2>${esc(h2)}</h2>
      <p>${esc(p)}</p>
      ${groups ? renderHand({ groups }, lang, rootRel) : ''}
    </section>`).join('')}
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <a class="btn" href="${appHref(lang, 'coach/hk', rootRel)}">${esc(ui.ctaCoach)}</a>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('guide', lang, c.crumb),
      {
        '@type': 'HowTo',
        name: c.h1,
        description: c.desc,
        totalTime: 'PT5M',
        inLanguage: ui.htmlLang,
        step: c.steps.map(([name, text], idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name,
          text
        }))
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({ slug: 'guide', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildHKPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const c = {
    zh: {
      crumb: '香港麻将规则与番数表',
      title: '香港麻将规则与 30 组番数表（三番起胡、十番封顶图解） | 雀步',
      desc: '最清晰的香港麻将计番速查表：完整收录平胡、对对胡、混一色、清一色、大小三元、大小四喜、十三幺等 30 组番种真实牌面图解与三番起胡规则，支持免费在线 AI 实战练习。',
      keywords: '香港麻将,香港麻将规则,香港麻将番数表,香港麻将算番,三番起胡,混一色几番,清一色几番',
      h1: '香港麻将规则与 30 组番数表完整图解',
      lead: '本页采用香港麻雀总会（HKMA）经典无花路线：3 番起胡、10 番封顶满贯。下方完整列出全部 30 组番种名称、番数与真实牌面示例；在雀步实战牌桌中还可选开启「七对子（4 番）」桌规。',
      cta1: '立即开打香港麻将（AI 陪打） →',
      cta2: '进入 40 课香港麻将课程 →',
      secRules: '核心规则速览',
      rules: [
        ['3 番起胡，10 番封顶', '单局胡牌番数合计至少 3 番才可宣告胡牌；超过 10 番按 10 番满贯封顶结算。'],
        ['常见达标路线', '新手最常用三条 3 番快车道：① 混一色（3 番）；② 对对胡（3 番）；③ 番牌（三元/门风/圈风）+ 平胡/门清/自摸凑足 3 番。'],
        ['可选七对子桌规', '传统清章香港麻将不含七对，雀步牌桌提供「开启七对子（4 番桌规）」开关，满足不同朋友圈习惯。']
      ],
      secChart: '香港麻将 30 组番种图解速查表',
      fanSuffix: ' 番',
      bannerTitle: '边查番数表，边在免费牌桌实战演练！',
      bannerDesc: '雀步 AI 教练会实时帮你规划「3 番达标目标路线」，自动避开不够番死听陷阱。'
    },
    tw: {
      crumb: '香港麻雀計番表與規則',
      title: '香港麻雀計番表（30 組港麻番數圖解・三番起胡規則） | 雀步',
      desc: '最清晰的香港麻雀計番表與港麻番數速查：完整收錄平胡、對對胡、混一色、清一色、大小三元、大小四喜、十三么等 30 組番種真實牌面圖解與三番起胡規則，附免費線上牌桌。',
      keywords: '香港麻雀計番表,港麻番數,麻雀計番表,香港麻雀,香港麻雀番數表,三番起胡,混一色幾番,清一色幾番',
      h1: '香港麻雀計番表與規則：30 組港麻番數完整圖解',
      lead: '採用香港麻雀總會（HKMA）經典無花基準：3 番起胡、10 番封頂滿貫。以下收錄全部 30 組番種與真實牌面示例，牌桌另支援可選「七對子（4 番）」桌規。',
      cta1: '立即開打香港麻雀（AI 陪打） →',
      cta2: '進入 40 課香港麻雀課程 →',
      secRules: '核心規則速覽',
      rules: [
        ['3 番起胡，10 番封頂', '單局胡牌番數合計至少 3 番方可宣告胡牌；超過 10 番按 10 番封頂結算。'],
        ['新手最常用 3 番路線', '① 混一色（3 番）；② 對對胡（3 番）；③ 番牌（中發白 / 門風 / 圈風）搭配平胡、門清或自摸湊足 3 番。'],
        ['可選七對子（4 番）開關', '牌桌支援自由切換經典清章與七對子桌規，貼合不同牌友習慣。']
      ],
      secChart: '香港麻雀 30 組番種圖解速查表',
      fanSuffix: ' 番',
      bannerTitle: '邊查番數表，邊上牌桌免費實戰！',
      bannerDesc: '雀步 AI 教練即時幫你規劃「3 番達標目標路線」，主動避開不夠番死聽陷阱。'
    },
    en: {
      crumb: 'Hong Kong Mahjong',
      title: 'Hong Kong Mahjong Scoring Chart & 30 Faan Table | Mahjong Steps',
      desc: 'Visual Hong Kong Mahjong faan chart (30 patterns, 3-faan min, 10-faan cap) with tile examples + unlimited free browser table vs AI—no sign-up needed.',
      keywords: 'hong kong mahjong scoring table, hk mahjong faan, hong kong mahjong scoring chart, hong kong mahjong faan table, hong kong mahjong rules, 3 faan minimum mahjong',
      h1: 'Hong Kong Mahjong Scoring Chart & Faan Table (All 30 Patterns)',
      lead: 'Built on the classic no-flower HKMA baseline: 3-faan minimum to win, 10-faan limit cap. Browse all 30 scoring patterns with visual example hands below, then practise free online (with an optional 4-faan Seven Pairs house-rule toggle).',
      cta1: 'Play Hong Kong Mahjong Free →',
      cta2: 'Open 40-Lesson HK Course →',
      secRules: 'Core Rules at a Glance',
      rules: [
        ['3-Faan Minimum, 10-Faan Limit', 'Your winning hand must combine to at least 3 faan to declare Mahjong; totals above 10 faan are capped at the 10-faan Limit Hand.'],
        ['Three Fastest Routes to 3 Faan', '1) Half Flush (3 faan); 2) All Triplets (3 faan); or 3) Dragon / Seat Wind / Round Wind triplets combined with All Sequences, Concealed Hand, or Self-Draw.'],
        ['Optional 4-Faan Seven Pairs Toggle', 'Classic HK Mahjong excludes Seven Pairs, but you can enable 4-faan Seven Pairs directly in the Mahjong Steps table setup.']
      ],
      secChart: 'All 30 Hong Kong Mahjong Faan Patterns (Visual Chart)',
      fanSuffix: ' faan',
      bannerTitle: 'Put This Scoring Chart into Action at a Free Table',
      bannerDesc: 'Our AI Target-Route coach plans legal 3-faan paths live on every discard, Chow, Pung, and Kong.'
    }
  }[lang];

  const cards = HKRef.map(item => {
    const ex = Examples.hk[String(item.id)];
    const fanText = String(item.fan || '').match(/^\d+$/) ? `${item.fan}${c.fanSuffix}` : String(item.fan || '');
    return `<article class="sp-fan-card">
      <div class="sp-fan-head"><strong>${esc(pick(item.title, lang))}</strong><span class="sp-fan-badge">${esc(fanText)}</span></div>
      <p class="sp-fan-desc">${esc(pick(item.description, lang))}</p>
      ${renderHand(ex, lang, rootRel)}
    </article>`;
  }).join('');

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">HONG KONG MAHJONG · 30 FAAN PATTERNS</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/hk', rootRel)}">${esc(c.cta1)}</a>
        <a class="btn alt" href="${relHref('tools/hk-faan-calculator', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/hk-faan-calculator').nav, lang))} →</a>
        <a class="btn alt" href="${appHref(lang, 'course', rootRel)}">${esc(c.cta2)}</a>
      </div>
      <div class="sp-inline-links">
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
        <span>·</span>
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secRules)}</h2>
      <div class="sp-grid">${c.rules.map(([h3, p]) => `<article class="sp-card"><h3>${esc(h3)}</h3><p>${esc(p)}</p></article>`).join('')}</div>
      <div class="sp-cta-row" style="margin-top:16px">
        <a class="btn" href="${relHref('tools/weekend-table', lang, rootRel)}?style=american&amp;from=am_guide">🀄 ${esc(lang === 'en' ? 'Teach your friends with a 60-sec challenge →' : (lang === 'tw' ? '用 60 秒小挑戰帶新手牌友熱身 →' : '用 60 秒小挑战带新手牌友热身 →'))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secChart)}</h2>
      <div class="sp-fan-list">${cards}</div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <a class="btn" href="${appHref(lang, 'play/hk', rootRel)}">${esc(c.cta1)}</a>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('hong-kong-mahjong', lang, c.crumb),
      { '@type': 'Article', headline: c.h1, description: c.desc, inLanguage: SITE_UI[lang].htmlLang, image: ogImageFor(lang).url }
    ]
  };

  return wrapPage({ slug: 'hong-kong-mahjong', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildMCRPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const c = {
    zh: {
      crumb: '国标麻将 81 番图解',
      title: '中国国标麻将 MCR 81 番种完整图解速查表（8 分起和） | 雀步',
      desc: '完整收录世界麻将组织《麻将竞赛规则》全部 81 番种（88 分到 1 分共 12 档），每项均配真实 14 张牌面图解与规则说明，支持免费在线国标麻将 8 分起和牌桌练习。',
      keywords: '国标麻将,国标麻将81番,中国国标麻将规则,MCR麻将,国标8分起和,大四喜,九莲宝灯,十三幺',
      h1: '中国国标麻将（MCR）全部 81 番种图解速查表',
      lead: '遵循世界麻将组织《麻将竞赛规则》：和牌须满足至少 8 分起和（花牌每张 +1 分但不计入 8 分起和门槛）。下方按 88 分至 1 分共 12 档完整展示全部 81 番真实牌例。',
      cta1: '立即开打国标 MCR 牌桌 →',
      cta2: '进入国标 MCR 系统课程 →',
      ptsUnit: ' 分',
      exLbl: '不计：',
      drillLink: '练包含此番的算番题 →',
      toolsSecTitle: '国标麻将（MCR）三大免费专项训练工具',
      toolCards: [
        ['tools/mcr-fan-calculator', '🧮 国标 81 番全量算番器', '内置世界麻将组织五原则与套算一次校验，自动红绿拆分有效番与被排除项，花牌不计入 8 番起和门槛。', '打开 81 番算番器 →'],
        ['tools/mcr-fan-quiz', '🎯 国标算番挑战 & 每日 5 题', '全球同步 UTC 每日 5 题 + 无限刷题（入门/不重复/地狱诈和），支持速算与精确点选番种双模式 + 错题本。', '开始国标算番挑战 →'],
        ['tools/mcr-efficiency-trainer', '🧭 凑 8 番何切与做牌训练器', '对比「纯速度 vs 8 番主线」，覆盖花龙/组合龙/五门齐/清龙/七对，内置低番死手预警与 5 巡续摸模拟。', '开始凑 8 番何切训练 →']
      ],
      trapsId: 'non-rep-traps',
      trapsToc: '不重复原则 10 大经典陷阱',
      trapsTitle: '国标麻将「不重复原则」10 大经典算番陷阱（点开一键验牌）',
      trapsLead: '刚学国标最容易「多算了已被包含的小番，误以为够 8 番而诈和」。下面 10 个高频陷阱均配有算番器一键验牌链接：',
      traps: [
        ['1. 清一色（24）不计无字（1）', '清一色全由同一花色数牌组成，必然不含字牌，因此不再另计 1 分无字（也不可重复计缺一门）。', 'hand=m2,m3,m4,m4,m5,m6,m6,m7,m8,m5,m5&melds=pung:m2&win=m8&fl=1'],
        ['2. 断幺（2）不计无字（1）', '断幺只含 2–8 序数牌，天然不含任何字牌，算番时绝不可把「断幺 2 + 无字 1」当成 3 分。', 'hand=m2,m3,m4,p3,p4,p5,s5,s6,s7,m6,m6&melds=pung:p7&win=s7'],
        ['3. 七对（24）不计门前清 / 不求人 / 单调将', '七对本身必为门清且必为单调听牌，因此门前清（2）、不求人（4）、单调将（1）全部不重复计分；但若自摸可另加自摸（1）。', 'hand=m2,m2,m5,m5,p3,p3,p8,p8,s4,s4,s7,s7,z1,z1&win=z1'],
        ['4. 碰碰和（6）不计四归一？不！四归一可计，但箭刻/圈风可叠加', '碰碰和本身只有 6 番，单靠碰碰和不能起和！必须靠箭刻（2）、双暗刻（2）或混一色（6）凑足 8 番。', 'hand=m3,m3,m3,p7,p7,p7,z1,z1&melds=pung:s2,pung:z6&win=z1&sw=z2'],
        ['5. 花牌绝对不计入 8 番起和门槛', '手牌 7 番 + 3 张花牌 = 仍旧不足 8 番，推倒即判诈和！花牌只能在基础有效番 ≥ 8 后作为附加分计入。', 'hand=m2,m3,m4,m4,m5,m6,z2,z2&melds=pung:m7,pung:m8&win=m6&src=selfDraw&fl=2'],
        ['6. 绿一色（88）不计混一色，但纯无发财的绿一色可另计清一色（24）', '绿一色含发财时不计混一色；若全由 23468 条组成不含发财，按规则清一色（24）可叠加。', 'hand=s2,s3,s4,s2,s3,s4,s6,s6,s6,s8,s8&melds=pung:z6&win=s8'],
        ['7. 一色三同顺（24）与一色三节高（24）只能二选一', '三副完全相同的顺子按「就高不就低」计 24 番一色三同顺，不可同时拆成三个刻子再重复计一色三节高，且不计一般高与一色三步高。', 'hand=m2,m2,m2,m3,m3,m3,m4,m4,m4,p6,p7,p8,s5,s5&win=p8'],
        ['8. 妙手回春（8）不计自摸，海底捞月（8）不计和绝张？不，绝张可叠加，但抢杠和（8）不计和绝张', '妙手回春/杠上开花本身必为自摸，故不另计 1 番自摸；抢杠和本身抢的是第 4 张牌，故明确不计 4 番和绝张！', 'hand=m2,m3,m4,p5,p6,p7,s7,s8,s9,z2,z2&melds=pung:m5&win=m4&m=rob-kong&lt=1'],
        ['9. 套算一次原则：清龙 123m+456m+789m + 123p', '123 万与 123 筒可计喜相逢（+1），但 123 万、456 万、789 万内部已经组成清龙，不能再把 456/789 重复拆出连六或老少副。', 'hand=m1,m2,m3,m4,m5,m6,m7,m8,m9,z1,z1&melds=chow:p1&win=m6'],
        ['10. 组合龙（12）与全不靠（12）的区别', '组合龙是 147a+258b+369c 外加「1 副常规面子 + 1 对将」，允许叠加平和/门前清；全不靠则是 14 张全单张不靠，不计门前清。', 'hand=m1,m4,m7,p2,p5,p8,s3,s6,s9,m2,m3,m4,p5,p5&win=m2&src=selfDraw']
      ],
      verifyBtn: '在 81 番算番器中验牌 →',
      tplId: 'fast-8pt-templates',
      tplToc: '6 套快速凑 8 番模板',
      tplTitle: '新手实战最常用的 6 套「快速凑 8 番」起和模板',
      tplLead: '不用死背全部 81 番也能打赢国标牌桌！掌握这 6 套高频组合即可覆盖 80% 以上的实战和牌：',
      tpls: [
        ['1. 花龙直达（8 番）', '三种花色凑齐 123 + 456 + 789 直接满 8 番，吃碰自由，速度极快。'],
        ['2. 混一色（6）+ 箭刻 / 圈门风 / 门清（≥2）', '只要手牌一色较多且带字牌对子，碰出红中/发财/白板或保持门清即达标 8 番。'],
        ['3. 五门齐（6）+ 箭刻 / 门清 / 断幺等（≥2）', '万、筒、条、风、箭五门各占一组，极其灵活，常在散牌起手中逆袭起和。'],
        ['4. 碰碰和（6）+ 双暗刻 / 箭刻 / 圈门风（≥2）', '对子多时直接碰出碰碰和，只需搭任意 2 番（如箭刻或双暗刻）即可起和。'],
        ['5. 三色三步高（6）+ 平和（2）或断幺（2）', '如 234 万 + 345 筒 + 456 条，天然极易附带平和或断幺直接突破 8 番。'],
        ['6. 组合龙（12）或 七对（24）', '起手 147/258/369 散牌多立刻转 12 番组合龙；对子 ≥ 4 组立刻盯紧 24 番七对。']
      ],
      tplBtn: '去凑 8 番何切训练器实战演练 →',
      bannerTitle: '8 分起和总算不明白？上免费牌桌让 AI 实时帮你凑番！',
      bannerDesc: '雀步国标牌桌支持 144 张含花牌完整牌墙、8 分起和自动核算与目标番型路线建议。'
    },
    tw: {
      crumb: '國標麻將 81 番圖解',
      title: '中國國標麻將 MCR 81 番種完整圖解速查表（8 分起和） | 雀步',
      desc: '完整收錄世界麻將組織《麻將競賽規則》全部 81 番種（88 分到 1 分共 12 檔），每項均附真實 14 張牌面圖解、不重複排除關係與免費算番器／算番挑戰入口。',
      keywords: '國標麻將,國標麻將81番,MCR麻將,中國國標麻將規則,8分起和',
      h1: '中國國標麻將（MCR）全部 81 番種圖解速查表',
      lead: '遵循世界麻將組織《麻將競賽規則》：和牌須滿足至少 8 分起和（花牌每張 +1 分但不計入 8 分起和門檻）。下方按 88 分至 1 分共 12 檔完整展示全部 81 番真實牌例、不重複排除關係與對應練習入口。',
      cta1: '立即開打國標 MCR 牌桌 →',
      cta2: '進入國標 MCR 系統課程 →',
      ptsUnit: ' 分',
      exLbl: '不計：',
      drillLink: '練包含此番的算番題 →',
      toolsSecTitle: '國標麻將（MCR）三大免費專項訓練工具',
      toolCards: [
        ['tools/mcr-fan-calculator', '🧮 國標 81 番全量算番器', '內建世界麻將組織五原則與套算一次校驗，自動紅綠區分有效番與被排除項，花牌不計入 8 番起和門檻。', '開啟 81 番算番器 →'],
        ['tools/mcr-fan-quiz', '🎯 國標算番挑戰 & 每日 5 題', '全球同步 UTC 每日 5 題 + 無限刷題（入門/不重複/地獄詐和），支援速算與精確點選番種雙模式 + 錯題本。', '開始國標算番挑戰 →'],
        ['tools/mcr-efficiency-trainer', '🧭 湊 8 番何切與做牌訓練器', '對比「純速度 vs 8 番主線」，涵蓋花龍/組合龍/五門齊/清龍/七對，內建低番死手預警與 5 巡續摸模擬。', '開始湊 8 番何切訓練 →']
      ],
      trapsId: 'non-rep-traps',
      trapsToc: '不重複原則 10 大經典陷阱',
      trapsTitle: '國標麻將「不重複原則」10 大經典算番陷阱（一鍵驗牌）',
      trapsLead: '初學國標最容易「誤算已被包含的小番而錯判夠 8 番詐和」。以下 10 個高頻陷阱皆可一鍵點開算番器驗證：',
      traps: [
        ['1. 清一色（24）不計無字（1）', '清一色全為單一花色序數牌，必然不含字牌，不再另計無字或缺一門。', 'hand=m2,m3,m4,m4,m5,m6,m6,m7,m8,m5,m5&melds=pung:m2&win=m8&fl=1'],
        ['2. 斷么（2）不計無字（1）', '斷么只含 2–8 數牌，天然無字，不可把斷么 + 無字算成 3 分。', 'hand=m2,m3,m4,p3,p4,p5,s5,s6,s7,m6,m6&melds=pung:p7&win=s7'],
        ['3. 七對（24）不計門前清 / 不求人 / 單調將', '七對必門清且單釣，門前清、不求人與單調將均不重複計分；自摸則可另計 1 分。', 'hand=m2,m2,m5,m5,p3,p3,p8,p8,s4,s4,s7,s7,z1,z1&win=z1'],
        ['4. 碰碰和（6）單獨不足 8 番', '碰碰和本身僅 6 番，必須搭配箭刻（2）、雙暗刻（2）或混一色（6）才能起和。', 'hand=m3,m3,m3,p7,p7,p7,z1,z1&melds=pung:s2,pung:z6&win=z1&sw=z2'],
        ['5. 花牌絕不計入 8 番起和門檻', '手牌 7 番 + 2 張花牌仍不足 8 番，推倒即判詐和！花牌僅於達標後加分。', 'hand=m2,m3,m4,m4,m5,m6,z2,z2&melds=pung:m7,pung:m8&win=m6&src=selfDraw&fl=2'],
        ['6. 綠一色（88）與清一色之關係', '綠一色含發財時不計混一色；若全由 23468 條組成不含發財，可另計清一色（24）。', 'hand=s2,s3,s4,s2,s3,s4,s6,s6,s6,s8,s8&melds=pung:z6&win=s8'],
        ['7. 一色三同順（24）與一色三節高不可重複', '依就高不就低原則擇一計 24 番，不再另計一般高與一色三步高。', 'hand=m2,m2,m2,m3,m3,m3,m4,m4,m4,p6,p7,p8,s5,s5&win=p8'],
        ['8. 搶槓和（8）不計和絕張（4）', '搶槓和搶的是第 4 張牌，官方規則明確排除和絕張；妙手回春／槓上開花則不計自摸。', 'hand=m2,m3,m4,p5,p6,p7,s7,s8,s9,z2,z2&melds=pung:m5&win=m4&m=rob-kong&lt=1'],
        ['9. 套算一次原則：清龍 + 123 筒', '123 萬與 123 筒可另計喜相逢（+1），但清龍內部不可再拆連六或老少副。', 'hand=m1,m2,m3,m4,m5,m6,m7,m8,m9,z1,z1&melds=chow:p1&win=m6'],
        ['10. 組合龍（12）與全不靠（12）差異', '組合龍含 1 副常規面子 + 1 對將，可疊加平和／門前清；全不靠全為單張，不計門前清。', 'hand=m1,m4,m7,p2,p5,p8,s3,s6,s9,m2,m3,m4,p5,p5&win=m2&src=selfDraw']
      ],
      verifyBtn: '在 81 番算番器中驗牌 →',
      tplId: 'fast-8pt-templates',
      tplToc: '6 套快速湊 8 番模板',
      tplTitle: '新手實戰最常用的 6 套「快速湊 8 番」起和模板',
      tplLead: '不用死背全部 81 番就能上場！掌握這 6 套高頻組合即可覆蓋 80% 以上的國標和牌：',
      tpls: [
        ['1. 花龍直達（8 番）', '三種花色湊齊 123 + 456 + 789 直接滿 8 番，吃碰自由、成牌極快。'],
        ['2. 混一色（6）+ 箭刻 / 圈門風 / 門清（≥2）', '單一花色較多搭配字牌對子，碰出三元牌或守門清即達標 8 番。'],
        ['3. 五門齊（6）+ 箭刻 / 門清（≥2）', '萬、筒、條、風、箭五門各占一組，散牌起手時最實用的轉型路線。'],
        ['4. 碰碰和（6）+ 雙暗刻 / 箭刻（≥2）', '對子多時直走碰碰和，搭任意 2 番即可輕鬆起和。'],
        ['5. 三色三步高（6）+ 平和（2）或斷么（2）', '如 234 萬 + 345 筒 + 456 條，極易天然附帶平和或斷么破 8 番。'],
        ['6. 組合龍（12）或 七對（24）', '起手 147/258/369 多時直轉 12 番組合龍；對子多則直攻 24 番七對。']
      ],
      tplBtn: '去湊 8 番何切訓練器實戰演練 →',
      bannerTitle: '8 分起和總算不明白？上免費牌桌讓 AI 即時幫你湊番！',
      bannerDesc: '雀步國標牌桌支援 144 張含花牌完整牌牆、8 分起和自動核算與目標番型路線建議。'
    },
    en: {
      crumb: 'MCR 81 Patterns',
      title: 'Chinese Official Mahjong (MCR) All 81 Fans Chart | Mahjong Steps',
      desc: 'Complete visual guide to all 81 Chinese Official (MCR) Mahjong scoring patterns (88 pts to 1 pt, 8-pt min) plus a free, no-login browser practice table.',
      keywords: 'chinese official mahjong, mcr mahjong 81 fans, mcr scoring chart, 8 point minimum mahjong, mahjong competition rules',
      h1: 'Chinese Official Mahjong (MCR): All 81 Scoring Patterns',
      lead: 'Under Mahjong Competition Rules (MCR / EMA), a winning hand must score at least 8 points before bonus flower tiles (+1 pt each). Browse all 81 official patterns with visual 14-tile examples, non-repetition exclusions, and direct drill links below.',
      cta1: 'Play MCR Mahjong Online Free →',
      cta2: 'Open Interactive MCR Course →',
      ptsUnit: ' pts',
      exLbl: 'Excludes:',
      drillLink: 'Practice this fan →',
      toolsSecTitle: 'Free MCR 81-Fan Training Toolkit (No Login)',
      toolCards: [
        ['tools/mcr-fan-calculator', '🧮 MCR 81-Fan Calculator', 'Full WMO/EMA 5-Principle engine with green valid breakdown, red non-repetition exclusion alerts, and 8-pt minimum check.', 'Open Fan Calculator →'],
        ['tools/mcr-fan-quiz', '🎯 MCR Scoring Quiz & Daily 5', 'UTC Daily 5 + Unlimited Practice across Starter, Non-Repetition & 6–7 pt Fraud Traps. Dual answer modes + Mistake Book.', 'Start Scoring Quiz →'],
        ['tools/mcr-efficiency-trainer', '🧭 MCR 8-Fan Efficiency Trainer', 'Compare Raw Speed vs 8-Point Route Efficiency (Mixed Straight, All Types, Knitted, Seven Pairs) with dead-hand trap warnings.', 'Open Efficiency Trainer →']
      ],
      trapsId: 'non-rep-traps',
      trapsToc: 'Top 10 Non-Repetition Traps',
      trapsTitle: 'Top 10 MCR Non-Repetition Traps (Click to Verify Live)',
      trapsLead: 'The #1 cause of false wins in MCR is counting implied low fans that are already excluded by a higher pattern. Verify all 10 classic traps live in our calculator:',
      traps: [
        ['1. Full Flush (24) excludes No Honors (1)', 'A single-suit hand inherently contains zero honors, so No Honors (+1) and One Voided Suit (+1) are excluded.', 'hand=m2,m3,m4,m4,m5,m6,m6,m7,m8,m5,m5&melds=pung:m2&win=m8&fl=1'],
        ['2. All Simples (2) excludes No Honors (1)', 'Tiles 2–8 contain no honors by definition, so All Simples never stacks with No Honors for 3 points.', 'hand=m2,m3,m4,p3,p4,p5,s5,s6,s7,m6,m6&melds=pung:p7&win=s7'],
        ['3. Seven Pairs (24) excludes Concealed Hand & Single Wait', 'Seven Pairs is always concealed and always a single wait—Concealed Hand (2), Fully Concealed (4), and Single Wait (1) are excluded (Self-Drawn +1 still counts).', 'hand=m2,m2,m5,m5,p3,p3,p8,p8,s4,s4,s7,s7,z1,z1&win=z1'],
        ['4. All Pungs (6) alone is NOT legal', 'All Pungs scores only 6 points! You must pair it with a Dragon Pung (2), Two Concealed Pungs (2), or Half Flush (6) to cross 8 points.', 'hand=m3,m3,m3,p7,p7,p7,z1,z1&melds=pung:s2,pung:z6&win=z1&sw=z2'],
        ['5. Flower Tiles NEVER count toward the 8-pt minimum', 'A 7-point hand plus 2 Flowers is still a false win! Flowers add +1 each only after your base patterns hit 8+ points.', 'hand=m2,m3,m4,m4,m5,m6,z2,z2&melds=pung:m7,pung:m8&win=m6&src=selfDraw&fl=2'],
        ['6. All Green (88) vs Full Flush (24)', 'All Green with Green Dragons excludes Half Flush; a pure 2-3-4-6-8 Bamboo All Green without Dragons legally stacks Full Flush (+24).', 'hand=s2,s3,s4,s2,s3,s4,s6,s6,s6,s8,s8&melds=pung:z6&win=s8'],
        ['7. Pure Triple Chow (24) vs Pure Shifted Pungs (24)', 'Under the Highest Score & No Rearrangement principles, three identical chows score 24 once—never both—and exclude Pure Double Chow.', 'hand=m2,m2,m2,m3,m3,m3,m4,m4,m4,p6,p7,p8,s5,s5&win=p8'],
        ['8. Robbing the Kong (8) excludes Last Tile (4)', 'Robbing a 4th tile inherently wins on the last copy, so WMO rules explicitly exclude Last Tile (+4). Last Tile Draw & Out with Replacement Tile exclude Self-Drawn (+1).', 'hand=m2,m3,m4,p5,p6,p7,s7,s8,s9,z2,z2&melds=pung:m5&win=m4&m=rob-kong&lt=1'],
        ['9. Once-Only Principle: Pure Straight + 123 Dots', '123m pairs with 123p for Mixed Double Chow (+1), but 123m/456m/789m cannot also spawn Short Straight or Two Terminal Chows.', 'hand=m1,m2,m3,m4,m5,m6,m7,m8,m9,z1,z1&melds=chow:p1&win=m6'],
        ['10. Knitted Straight (12) vs Lesser Honors & Knitted (12)', 'Knitted Straight pairs 147a+258b+369c with 1 regular meld + 1 pair (can stack All Chows/Concealed); Lesser Honors & Knitted is 14 singletons and excludes Concealed Hand.', 'hand=m1,m4,m7,p2,p5,p8,s3,s6,s9,m2,m3,m4,p5,p5&win=m2&src=selfDraw']
      ],
      verifyBtn: 'Verify in Fan Calculator →',
      tplId: 'fast-8pt-templates',
      tplToc: '6 Fast 8-Point Templates',
      tplTitle: '6 Fast 8-Point Hand Templates for Beginners',
      tplLead: 'You do not need to memorize all 81 fans before playing MCR! Master these 6 high-frequency builders to cover 80%+ of real table wins:',
      tpls: [
        ['1. Mixed Straight (8 pts flat)', '123 in one suit + 456 in a second + 789 in the third hits 8 points outright—call Chows freely for maximum speed.'],
        ['2. Half Flush (6) + Dragon/Wind Pung or Concealed (2+)', 'Lean into your heaviest suit plus honors; one value honor pung or a concealed finish cleanly clears 8 points.'],
        ['3. All Types (6) + Dragon Pung / Concealed (2+)', 'Include one group from every category (Characters, Dots, Bamboo, Wind, Dragon) to turn scattered opening hands into wins.'],
        ['4. All Pungs (6) + Two Concealed Pungs or Dragon (2+)', 'When dealt 4+ pairs, call Pungs toward All Pungs and pair it with any 2-point bonus.'],
        ['5. Mixed Shifted Chows (6) + All Chows (2) or All Simples (2)', 'Shifted sequences like 234m + 345p + 456s naturally combine with All Chows or All Simples to cross 8 points.'],
        ['6. Knitted Straight (12) or Seven Pairs (24)', 'Spotting 147/258/369 early unlocks a fast 12-point Knitted Straight; 4+ pairs opens a direct 24-point Seven Pairs line.']
      ],
      tplBtn: 'Drill These 6 Templates in Efficiency Trainer →',
      bannerTitle: 'Practise Reaching the 8-Point Minimum at a Live MCR Table',
      bannerDesc: 'Full 144-tile deck with flowers, automated 8-point checks, and live AI Target-Route planning.'
    }
  }[lang];

  const groups = MCRFans.groupByPoints();
  const quizBase = relHref('tools/mcr-fan-quiz', lang, rootRel);
  const calcBase = relHref('tools/mcr-fan-calculator', lang, rootRel);
  const effBase = relHref('tools/mcr-efficiency-trainer', lang, rootRel);
  const toc = groups.map(g => `<a href="#pts-${g.points}">${g.points}${c.ptsUnit} (${g.fans.length})</a>`).join('')
    + `<a href="#${c.trapsId}">${esc(c.trapsToc)}</a><a href="#${c.tplId}">${esc(c.tplToc)}</a>`;

  const sections = groups.map(g => {
    const cards = g.fans.map(f => {
      const ex = Examples.mcr[f.no];
      const exList = Array.isArray(f.excludes) && f.excludes.length
        ? `<div class="sp-ex-chips"><span class="sp-ex-lbl">${esc(c.exLbl)}</span>${f.excludes.slice(0, 6).map(exNo => {
          const ef = MCRFans.byNo(exNo);
          return ef ? `<a class="sp-ex-chip" href="#fan-${ef.no}">${esc(pick(ef.name, lang))} (${ef.points})</a>` : '';
        }).join('')}</div>`
        : '';
      return `<article class="sp-fan-card" id="fan-${f.no}">
        <div class="sp-fan-head"><strong>#${f.no} · ${esc(pick(f.name, lang))}</strong><span class="sp-fan-badge">${f.points}${c.ptsUnit}</span></div>
        <p class="sp-fan-desc">${esc(pick(f.desc, lang))}</p>
        ${renderHand(ex, lang, rootRel)}
        ${exList}
        <div class="sp-fan-foot">
          <a class="sp-fan-drill" href="${quizBase}?fan=${f.no}">${esc(c.drillLink)}</a>
        </div>
      </article>`;
    }).join('');
    return `<section class="sp-sec" id="pts-${g.points}">
      <h2>${g.points}${c.ptsUnit} (${g.fans.length})</h2>
      <div class="sp-fan-list">${cards}</div>
    </section>`;
  }).join('');

  const toolsSection = `<section class="sp-sec">
    <h2>${esc(c.toolsSecTitle)}</h2>
    <div class="sp-grid">
      ${c.toolCards.map(([slug, h3, p, link]) => `<article class="sp-card">
        <h3>${esc(h3)}</h3>
        <p>${esc(p)}</p>
        <a class="sp-card-link" href="${relHref(slug, lang, rootRel)}">${esc(link)}</a>
      </article>`).join('')}
    </div>
  </section>`;

  const trapsSection = `<section class="sp-sec" id="${c.trapsId}">
    <h2>${esc(c.trapsTitle)}</h2>
    <p>${esc(c.trapsLead)}</p>
    <div class="sp-trap-list">
      ${c.traps.map(([title, desc, qs]) => `<article class="sp-trap-card">
        <h3>${esc(title)}</h3>
        <p>${esc(desc)}</p>
        <a href="${calcBase}?${qs}">${esc(c.verifyBtn)}</a>
      </article>`).join('')}
    </div>
  </section>`;

  const templatesSection = `<section class="sp-sec" id="${c.tplId}">
    <h2>${esc(c.tplTitle)}</h2>
    <p>${esc(c.tplLead)}</p>
    <div class="sp-grid">
      ${c.tpls.map(([h3, p]) => `<article class="sp-card">
        <h3>${esc(h3)}</h3>
        <p>${esc(p)}</p>
      </article>`).join('')}
    </div>
    <div class="sp-cta-row" style="margin-top:16px">
      <a class="btn" href="${effBase}">${esc(c.tplBtn)}</a>
    </div>
  </section>`;

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">CHINESE OFFICIAL MAHJONG · ALL 81 PATTERNS</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${calcBase}">${esc(c.toolCards[0][3])}</a>
        <a class="btn alt" href="${quizBase}">${esc(c.toolCards[1][3])}</a>
        <a class="btn alt" href="${appHref(lang, 'play/mcr', rootRel)}">${esc(c.cta1)}</a>
      </div>
      <div class="sp-toc">${toc}</div>
    </section>
    ${toolsSection}
    ${sections}
    ${trapsSection}
    ${templatesSection}
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/mcr', rootRel)}">${esc(c.cta1)}</a>
        <a class="btn alt" href="${appHref(lang, 'mcr', rootRel)}">${esc(c.cta2)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('mcr-mahjong-81-fans', lang, c.crumb),
      { '@type': 'Article', headline: c.h1, description: c.desc, inLanguage: SITE_UI[lang].htmlLang, image: ogImageFor(lang).url }
    ]
  };

  return wrapPage({ slug: 'mcr-mahjong-81-fans', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildSichuanPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const c = {
    zh: {
      crumb: '四川血战到底规则',
      title: '四川麻将血战到底规则、定缺与番型算分图解 | 雀步',
      desc: '一页掌握四川麻将血战到底核心规则：108 张无字牌、开局定缺一门、只能碰杠不能吃、一家胡牌继续血战到底、带根翻倍与杠分结算，附 9 组真实牌型图解与免费牌桌。',
      keywords: '四川麻将,血战到底,四川麻将规则,定缺,四川麻将怎么算番,换三张,带根,龙七对',
      h1: '四川麻将血战到底：规则、定缺与番型算分图解',
      lead: '只用万、筒、条三门共 108 张牌，节奏极快、胡牌率极高！记住「定缺、不能吃、血战到底」三条铁律，看懂下方 9 组常见番型与杠分即可畅快开打。',
      cta1: '立即开打四川血战到底 →',
      cta2: '进入四川血战互动课程 →',
      secRules: '三大核心铁律',
      rules: [
        ['108 张牌 + 开局定缺一门', '去掉全部风牌、三元牌和花牌；发牌后每人必须选定一门缺门花色，打牌时必须优先打光缺门牌，胡牌时手里绝不能有缺门。'],
        ['只能碰、杠，不能吃', '四川麻将没有吃牌，只允许碰和杠（暗杠、引杠、绕杠），杠牌立即向未胡对手结算杠分。'],
        ['血战到底（一家胡，三家继续）', '第一家胡牌后并不结束本局，已胡玩家退场，其余玩家继续摸打直到三家胡牌或摸完牌墙！']
      ],
      secPatterns: '四川血战常见番型与杠分图解（9 组）',
      bannerTitle: '想体验一把停不下来的血战到底？',
      bannerDesc: '支持可选「换三张」、实时定缺提示与带根翻倍自动算分，打开浏览器免费即玩。'
    },
    tw: {
      crumb: '四川血戰到底規則',
      title: '四川麻將血戰到底規則、定缺與番型算分圖解 | 雀步',
      desc: '一頁掌握四川麻將血戰到底核心規則：108 張無字牌、開局定缺一門、只能碰槓不能吃、一家胡牌繼續血戰到底、帶根翻倍與槓分結算，附 9 組真實牌型圖解與免費牌桌。',
      keywords: '四川麻將,血戰到底,四川麻將規則,定缺,換三張,龍七對',
      h1: '四川麻將血戰到底：規則、定缺與番型算分圖解',
      lead: '只用萬、筒、條三門共 108 張牌，節奏極快、胡牌率極高！記住「定缺、不能吃、血戰到底」三條鐵律，看懂下方 9 組常見番型即可暢快開打。',
      cta1: '立即開打四川血戰到底 →',
      cta2: '進入四川血戰互動課程 →',
      secRules: '三大核心鐵律',
      rules: [
        ['108 張牌 + 開局定缺一門', '去掉全部風牌、三元牌與花牌；開局每人必須選定一門缺門花色，胡牌時手裡絕不能留有缺門。'],
        ['只能碰、槓，不能吃', '沒有吃牌，只允許碰與槓（暗槓、引槓、繞槓），開槓立即向未胡對手結算槓分。'],
        ['血戰到底', '第一家胡牌後牌局不結束，其餘玩家繼續摸打直到三家胡牌或摸完牌牆！']
      ],
      secPatterns: '四川血戰常見番型與槓分圖解（9 組）',
      bannerTitle: '想體驗一把節奏超快的血戰到底？',
      bannerDesc: '支援可選「換三張」、即時定缺提示與帶根翻倍自動算分，瀏覽器免費即玩。'
    },
    en: {
      crumb: 'Sichuan Blood Battle',
      title: 'Sichuan Blood Battle Mahjong Rules & Scoring | Mahjong Steps',
      desc: 'Learn Sichuan Blood Battle (Xuezhan Daodi) rules: 108 tiles, missing suit, no Chows, root x2 multipliers & 9 visual hands. Practice free with no sign-up.',
      keywords: 'sichuan mahjong rules, blood battle mahjong, xuezhan daodi, sichuan mahjong missing suit, sichuan mahjong scoring',
      h1: 'Sichuan Blood Battle Mahjong: Rules, Missing Suit & Scoring Guide',
      lead: 'Played with just 108 suited tiles (Characters, Dots, Bamboo — zero Winds or Dragons), Sichuan Blood Battle is fast, action-packed, and beginner-friendly. Master the 3 core rules and 9 visual scoring patterns below.',
      cta1: 'Play Sichuan Blood Battle Free →',
      cta2: 'Open Interactive Sichuan Course →',
      secRules: 'The 3 Golden Rules of Sichuan Blood Battle',
      rules: [
        ['108 Tiles + Mandatory Missing Suit', 'No Winds, Dragons, or Flowers. After the deal, every player chooses one suit to void and must discard all tiles of that suit before winning.'],
        ['Pungs & Kongs Only — No Chows', 'You cannot Chow in Sichuan Mahjong. Kongs settle immediate bonus payments with every still-active opponent.'],
        ['Blood Battle Continues After a Win', 'When one player wins, they exit with their payout while the remaining players keep playing until three players win or the wall runs dry.']
      ],
      secPatterns: '9 Sichuan Scoring Patterns & Kong Payments',
      bannerTitle: 'Ready for Blazing-Fast Blood Battle Action?',
      bannerDesc: 'Includes optional 3-Tile Opening Exchange, live missing-suit badges, and automatic root/kong scoring.'
    }
  }[lang];

  const cards = Examples.sichuan.map(item => `<article class="sp-fan-card">
    <div class="sp-fan-head"><strong>${esc(pick(item.title, lang))}</strong><span class="sp-fan-badge">${esc(pick(item.value, lang))}</span></div>
    <p class="sp-fan-desc">${esc(pick(item.description, lang))}</p>
    ${renderHand(item.example, lang, rootRel)}
  </article>`).join('');

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">SICHUAN BLOOD BATTLE MAHJONG</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/sc', rootRel)}">${esc(c.cta1)}</a>
        <a class="btn alt" href="${relHref('tools/sichuan-fan-calculator', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/sichuan-fan-calculator').nav, lang))} →</a>
        <a class="btn alt" href="${appHref(lang, 'bridge/sichuan', rootRel)}">${esc(c.cta2)}</a>
      </div>
      <div class="sp-inline-links">
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
        <span>·</span>
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secRules)}</h2>
      <div class="sp-grid">${c.rules.map(([h3, p]) => `<article class="sp-card"><h3>${esc(h3)}</h3><p>${esc(p)}</p></article>`).join('')}</div>
      <div class="sp-cta-row" style="margin-top:16px">
        <a class="btn" href="${relHref('tools/weekend-table', lang, rootRel)}?style=american&amp;from=am_guide">🀄 ${esc(lang === 'en' ? 'Teach your friends with a 60-sec challenge →' : (lang === 'tw' ? '用 60 秒小挑戰帶新手牌友熱身 →' : '用 60 秒小挑战带新手牌友热身 →'))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secPatterns)}</h2>
      <div class="sp-fan-list">${cards}</div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <a class="btn" href="${appHref(lang, 'play/sc', rootRel)}">${esc(c.cta1)}</a>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('sichuan-mahjong', lang, c.crumb),
      { '@type': 'Article', headline: c.h1, description: c.desc, inLanguage: SITE_UI[lang].htmlLang, image: ogImageFor(lang).url }
    ]
  };

  return wrapPage({ slug: 'sichuan-mahjong', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildAmericanPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const c = {
    zh: {
      crumb: '美式麻将玩法指南',
      title: '美式麻将规则、Charleston 换牌与 Joker 玩法指南 | 雀步',
      desc: '零基础看懂美式麻将（American Mah Jongg）：152 张含花牌与 Joker、开局 Charleston 三张换牌、Joker 替代与场内交换机制、原创教学牌型卡示例与免费在线牌桌练习。',
      keywords: '美式麻将,American Mahjong,Charleston换牌,美式麻将Joker规则,美式麻将牌型卡',
      h1: '美式麻将指南：Charleston 换牌、Joker 与牌型卡',
      lead: '美式麻将使用 152 张牌（含 8 张花牌与 8 张万能 Joker），核心乐趣在于「对照牌型卡拼组目标行」与「开局 Charleston 换牌」。以下结合 5 组原创教学牌型卡示例带你快速上手。',
      cta1: '立即体验美式麻将牌桌 →',
      cta2: '进入美式麻将互动课程 →',
      secRules: '美式麻将三大特色',
      rules: [
        ['Charleston 开局换牌', '发牌后先不直接摸打，四家按「右 → 对 → 左」顺序互相传递 3 张不需要的牌，快速重塑手牌方向。'],
        ['万能 Joker 规则', 'Joker 可在 3 张及以上的牌组（Pung / Kong / Quint）中替代任意牌，但绝不能用于单张或对子！且轮到你时可用自然牌换出桌面公开牌组里的 Joker。'],
        ['按牌型卡目标成牌', '美式麻将不按传统 4 顺子 1 对子胡牌，而是对照指定牌型卡的行结构凑牌（本站使用原创教学卡样，不代表官方 NMJL 年度卡）。']
      ],
      secPatterns: '原创教学卡样与 Joker 机制图解（5 组）',
      bannerTitle: '亲手练一局 Charleston 换牌与 Joker 交换！',
      bannerDesc: '内置清晰的换牌方向指引与实时目标牌型进度，免下载浏览器免费练手。'
    },
    tw: {
      crumb: '美式麻將玩法指南',
      title: '美式麻將規則、Charleston 換牌與 Joker 玩法指南 | 雀步',
      desc: '零基礎看懂美式麻將（American Mah Jongg）：152 張含花牌與 Joker、開局 Charleston 三張換牌、Joker 替代與場內交換機制、原創教學牌型卡示例與免費線上牌桌。',
      keywords: '美式麻將,American Mahjong,Charleston換牌,美式麻將Joker規則',
      h1: '美式麻將指南：Charleston 換牌、Joker 與牌型卡',
      lead: '美式麻將使用 152 張牌（含 8 張花牌與 8 張萬能 Joker），核心樂趣在於「對照牌型卡拼組目標行」與「開局 Charleston 換牌」。以下透過 5 組原創教學牌型示例帶你快速上手。',
      cta1: '立即體驗美式麻將牌桌 →',
      cta2: '進入美式麻將互動課程 →',
      secRules: '美式麻將三大特色',
      rules: [
        ['Charleston 開局換牌', '發牌後四家按「右 → 對 → 左」順序互相傳遞 3 張不需要的牌，快速調整手牌方向。'],
        ['萬能 Joker 規則', 'Joker 可在 3 張及以上的牌組（Pung / Kong / Quint）替代任意牌，絕不可用於單張或對子；輪到你時可用自然牌換出桌面公開組裡的 Joker。'],
        ['對照牌型卡成牌', '美式麻將對照牌型卡結構拼牌（本站使用原創教學卡樣，不代表官方 NMJL 年度卡）。']
      ],
      secPatterns: '原創教學卡樣與 Joker 機制圖解（5 组）'.replace('组', '組'),
      bannerTitle: '親手練一局 Charleston 換牌與 Joker 交換！',
      bannerDesc: '內建清晰的換牌方向指引與即時目標牌型進度，免下載免費練手。'
    },
    en: {
      crumb: 'American Mah Jongg',
      title: 'Free American Mah Jongg Online – No Sign-Up, Unlimited Practice',
      desc: 'Free online American Mah Jongg alternative: 152 tiles, 8 Jokers, Charleston passing & learning card. No sign-up, no download, 3–5 min pause/resume hands.',
      keywords: 'american mah jongg rules, how to play american mahjong, charleston mahjong pass, mahjong joker rules, free american mahjong practice, free ILoveMahj alternative, Real Mah Jongg free alternative, american mahjong online no sign up',
      h1: 'American Mah Jongg Guide: Charleston Pass, Jokers & Card Lines',
      lead: 'American Mah Jongg uses 152 tiles (including 8 Flowers and 8 wild Jokers) and revolves around completing target patterns on a hand card after the opening Charleston pass.',
      cta1: 'Play American Mah Jongg Free →',
      cta2: 'Open Interactive American Course →',
      secRules: 'Three Things That Make American Mah Jongg Unique',
      rules: [
        ['The Opening Charleston Pass', 'Before regular play begins, players pass 3 unwanted tiles Right → Across → Left (with an optional second round) to shape their hand toward a card line.'],
        ['Wild Jokers & On-Table Swaps', 'Jokers can substitute inside Pungs (3), Kongs (4), and Quints (5) — never in Singles or Pairs. On your turn, you may swap a matching natural tile for an exposed Joker anywhere on the table!'],
        ['Target Hand Card Lines', 'Instead of generic 4 sets + 1 pair, every win matches a specific line on the hand card. Mahjong Steps uses original teaching card lines for free practice (not an official NMJL card).']
      ],
      secPatterns: '5 Original Teaching Card Lines & Joker Rules',
      compareTitle: 'Free American Mah Jongg Online Alternative (No Sign-Up or Subscription)',
      compareCols: ['Feature', 'Paid Online Lobbies (e.g. ILoveMahj / Real Mah Jongg)', 'Mahjong Steps (Free Browser Trainer)'],
      compareRows: [
        ['Price & Account', 'Monthly/annual subscription + required account', '100% Free · No sign-up or credit card'],
        ['Session Length', '25–45 min live lobby matches with turn timers', '3–5 min hands vs AI · Close tab & resume anytime'],
        ['Practice Limits', 'Trial limits or paid tiers for bots/drills', 'Unlimited free hands & Charleston drills'],
        ['Card Used', 'Official annual NMJL copyrighted card', 'Original beginner-friendly learning card (for learning rules & mechanics)'],
        ['Best For', 'Competitive live multiplayer with official annual NMJL card', 'Quick 5-min coffee-break practice, beginners & Charleston/Joker refreshers']
      ],
      faqTitle: 'American Mah Jongg Online Practice FAQ',
      faqs: [
        ['Is there a free American Mah Jongg practice site with no sign-up or download?', 'Yes. Mahjong Steps runs directly in your browser with zero sign-up, zero download, and unlimited free hands vs AI—including a dedicated Charleston & Joker rules trainer. You can close the tab mid-hand and resume instantly.'],
        ['How is Mahjong Steps different from ILoveMahj or Real Mah Jongg?', 'Paid platforms like ILoveMahj and Real Mah Jongg offer live multiplayer using the copyrighted annual NMJL card. Mahjong Steps is a free, single-player browser alternative focused on 3–5 minute pause-and-resume practice hands, learning Charleston/Joker mechanics, and quick table refreshers without subscriptions or login walls.']
      ],
      bannerTitle: 'Practise the Charleston & Joker Swaps Risk-Free Online',
      bannerDesc: 'Step-by-step pass direction prompts and live Joker exchange buttons right in your browser.'
    }
  }[lang];

  const cards = Examples.american.map(item => `<article class="sp-fan-card">
    <div class="sp-fan-head"><strong>${esc(pick(item.title, lang))}</strong><span class="sp-fan-badge">${esc(pick(item.value, lang))}</span></div>
    <p class="sp-fan-desc">${esc(pick(item.description, lang))}</p>
    ${renderHand(item.example, lang, rootRel)}
  </article>`).join('');

  const compareSectionHtml = c.compareRows
    ? `<section class="sp-sec">
      <h2>${esc(c.compareTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.compareCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>
            ${c.compareRows.map(([feat, paid, free], idx) => `<tr><td><strong>${esc(feat)}</strong></td><td>${esc(paid)}</td><td>${idx === 3 ? esc(free) : `<strong>${esc(free)}</strong>`}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>`
    : '';

  const faqSectionHtml = c.faqs
    ? `<section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>`
    : '';

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">AMERICAN MAH JONGG · CHARLESTON &amp; JOKERS</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/am', rootRel)}">${esc(c.cta1)}</a>
        <a class="btn alt" href="${relHref('tools/american-charleston-trainer', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/american-charleston-trainer').nav, lang))} →</a>
        <a class="btn alt" href="${appHref(lang, 'american', rootRel)}">${esc(c.cta2)}</a>
      </div>
      <div class="sp-inline-links">
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
        <span>·</span>
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secRules)}</h2>
      <div class="sp-grid">${c.rules.map(([h3, p]) => `<article class="sp-card"><h3>${esc(h3)}</h3><p>${esc(p)}</p></article>`).join('')}</div>
      <div class="sp-cta-row" style="margin-top:16px">
        <a class="btn" href="${relHref('tools/weekend-table', lang, rootRel)}?style=american&amp;from=am_guide">🀄 ${esc(lang === 'en' ? 'Teach your friends with a 60-sec challenge →' : (lang === 'tw' ? '用 60 秒小挑戰帶新手牌友熱身 →' : '用 60 秒小挑战带新手牌友热身 →'))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secPatterns)}</h2>
      <div class="sp-fan-list">${cards}</div>
    </section>
    ${compareSectionHtml}
    ${faqSectionHtml}
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <a class="btn" href="${appHref(lang, 'play/am', rootRel)}">${esc(c.cta1)}</a>
    </section>`;

  const graph = [
    breadcrumbLd('american-mahjong', lang, c.crumb),
    { '@type': 'Article', headline: c.h1, description: c.desc, inLanguage: SITE_UI[lang].htmlLang, image: ogImageFor(lang).url }
  ];
  if (c.faqs) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: c.faqs.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a }
      }))
    });
  }
  const jsonLd = { '@context': 'https://schema.org', '@graph': graph };

  return wrapPage({ slug: 'american-mahjong', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildTilesPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '麻将牌图鉴大全',
      title: '麻将牌图鉴大全（144张/43种牌面名称）：万筒条、字牌与花牌高清对照 | 雀步',
      desc: '一页看全 144 张麻将牌（全部 43 种牌面高清图解与中英文名称）：万子、筒子、条子（索子）、东南西北风牌、中发白三元牌、春夏秋冬梅兰竹菊花牌与美式 Joker，新手一分钟认全麻将牌。',
      keywords: '麻将牌,麻雀牌,麻将牌面,麻将牌图鉴,麻将牌名称,144张麻将牌,万筒条,东南西北中发白,麻将花牌',
      h1: '麻将牌图鉴大全：144 张麻将牌（43 种牌面）高清速查',
      lead: '一副标准麻将牌共 136 张或 144 张（美式含 Joker 为 152 张），由下方 6 大类别、全部 43 种独立牌面组成。刚学麻将记不住“一筒、一条（幺鸡）、发财、白板”？一分钟高清认全所有麻将牌名称与顺子规则。',
      eyebrow: 'ALL 144 MAHJONG TILES · 43 UNIQUE DESIGNS',
      groups: [
        ['p', 'suit-p', '筒子（36）', '筒子（一筒 — 九筒 · 9 种 × 4 张 = 36 张）', '数字牌第一门：圆形铜钱图案，直接数圆点个数即可辨认 1 到 9，可组成顺子或刻子。'],
        ['s', 'suit-s', '条子（36）', '条子 / 索子（一条 — 九条 · 9 种 × 4 张 = 36 张）', '数字牌第二门：竹节图案，其中「一条」通常画成一只小鸟（俗称幺鸡），其余按竹子根数辨认 2 到 9，可组成顺子或刻子。'],
        ['m', 'suit-m', '万子（36）', '万子（一万 — 九万 · 9 种 × 4 张 = 36 张）', '数字牌第三门：上方为中文数字一到九，下方为红色「萬」字，相邻 3 张（如一二三万）可组成顺子，3 张相同组成刻子。'],
        ['winds', 'suit-winds', '风牌（16）', '风牌（东、南、西、北 · 4 种 × 4 张 = 16 张）', '字牌中的四风牌，不能连成顺子，只能凑刻子、杠或对子；符合圈风或门风时可加番。'],
        ['dragons', 'suit-dragons', '三元牌（12）', '三元牌 / 箭牌（红中、发财、白板 · 3 种 × 4 张 = 12 张）', '字牌中的三元牌，不能连成顺子，碰出或暗刻任意三元牌即可直接计番。'],
        ['f', 'suit-f', '花牌（8）', '花牌与季节牌（8 种 × 1 张 = 8 张）', '春、夏、秋、冬（四季）与梅、兰、菊、竹（四君子）。用于国标 MCR、部分港麻及美式麻将，摸到亮出补花加分。'],
        ['j', 'suit-j', '美式 Joker（8）', 'Joker 万能牌（美式麻将专用 · 8 张）', '仅用于美式麻将，可在 3 张及以上的牌组中替代任意牌，不可用于对子。']
      ],
      printLabel: '打印牌面速查表',
      toolsTitle: '用完图鉴？试试这些免费互动麻将工具',
      faqTitle: '麻将牌常见问题',
      faqs: [
        ['一副麻将一共有多少张牌（108 / 136 / 144 / 152 张区别）？', '基础数牌（万筒条 108 张）+ 字牌（28 张）= 136 张（经典无花香港麻将）；再加 8 张花牌 = 144 张（国标 MCR）；美式麻将再加 8 张 Joker = 152 张；四川血战只用万筒条三门共 108 张。'],
        ['哪些麻将牌可以组成顺子？哪些不能？', '只有同一花色的数字牌（万子、筒子、条子）可以按 1-2-3 至 7-8-9 顺序组成顺子；风牌（东南西北）与三元牌（中发白）属于字牌，只能组成刻子、杠或对子。'],
        ['为什么「一条」画成一只鸟？「白板」怎么认？', '传统麻将牌中「一条」多雕成麻雀或孔雀图案，俗称「幺鸡」；「白板」则是一块蓝框或纯白无字牌面，与红中、发财合称三元牌（箭牌）。']
      ],
      ctaGallery: '进入互动牌面图鉴 →',
      bannerTitle: '牌都认全了？上桌实战练一局！',
      bannerDesc: '零门槛浏览器直接开局，AI 教练一步步陪你出牌与鸣牌。'
    },
    tw: {
      crumb: '麻雀牌圖鑑大全',
      title: '麻雀牌圖鑑大全（144張/43種牌面名稱）：萬筒索、風牌、三元牌與花牌 | 雀步',
      desc: '一頁看全 144 張麻雀牌（全部 43 種牌面高清圖解與名稱）：萬子、筒子、索子（條子）、東南西北風牌、中發白三元牌、春夏秋冬梅蘭竹菊花牌與美式 Joker，零基礎一分鐘認全麻雀牌。',
      keywords: '麻雀牌,麻將牌,麻雀牌圖鑑,麻雀牌名稱,144張麻雀牌,萬筒索,東南西北中發白,麻雀花牌',
      h1: '麻雀牌圖鑑大全：144 張麻雀牌（43 種牌面）高清速查',
      lead: '一副標準麻雀牌共 136 張或 144 張（美式含 Joker 為 152 張），由下方 6 大類別、全部 43 種獨立牌面組成。剛學麻雀分不清一索（么雞）、發財、白板？一分鐘高清認全所有麻雀牌名稱與順子順序。',
      eyebrow: 'ALL 144 MAHJONG TILES · 43 UNIQUE DESIGNS',
      groups: [
        ['p', 'suit-p', '筒子（36）', '筒子（一筒 — 九筒 · 9 種 × 4 張 = 36 張）', '數字牌第一門：圓形銅錢圖案，數圓點數量即可辨認 1 到 9，可組成順子或刻子。'],
        ['s', 'suit-s', '索子（36）', '索子 / 條子（一索 — 九索 · 9 種 × 4 張 = 36 張）', '數字牌第二門：竹節圖案，其中「一索」通常畫成小鳥（俗稱么雞），其餘按竹節數辨認 2 到 9。'],
        ['m', 'suit-m', '萬子（36）', '萬子（一萬 — 九萬 · 9 種 × 4 張 = 36 張）', '數字牌第三門：上方為中文數字一到九，下方為紅色「萬」字，相鄰 3 張可組成順子，3 張相同組成刻子。'],
        ['winds', 'suit-winds', '風牌（16）', '風牌（東、南、西、北 · 4 種 × 4 張 = 16 張）', '字牌中的四風牌，不能組順子，只能湊刻子、槓或對眼；合圈風或門風可計番。'],
        ['dragons', 'suit-dragons', '三元牌（12）', '三元牌 / 箭牌（紅中、發財、白板 · 3 種 × 4 張 = 12 張）', '字牌中的三元牌，不能組順子，碰出或暗刻任意三元牌即可直接計番。'],
        ['f', 'suit-f', '花牌（8）', '花牌與季節牌（8 種 × 1 張 = 8 張）', '春、夏、秋、冬與梅、蘭、菊、竹，用於國標 MCR、帶花港麻與美式麻將。'],
        ['j', 'suit-j', '美式 Joker（8）', 'Joker 萬能牌（美式麻將專用 · 8 張）', '僅用於美式麻將，可在 3 張及以上的牌組中替代任意牌，不可用於對子。']
      ],
      printLabel: '列印牌面速查表',
      toolsTitle: '認完牌面？試試這些免費互動麻雀工具',
      faqTitle: '麻雀牌常見問題',
      faqs: [
        ['一副麻雀牌總共有幾張（108 / 136 / 144 / 152 張分別）？', '數牌（萬筒索 108 張）＋字牌（28 張）＝ 136 張（無花香港麻雀）；加 8 張花牌＝ 144 張（國標 MCR／帶花港麻）；美式麻將再加 8 張 Joker＝ 152 張；四川麻將只用三門數牌共 108 張。'],
        ['哪些麻雀牌可以組成順子？', '只有同一花色的萬子、筒子、索子能按 1-2-3 至 7-8-9 連號組成順子；東南西北風牌與中發白三元牌屬於字牌，只能組成刻子、槓或對眼。'],
        ['為什麼一索會畫成小鳥？白板是什麼？', '傳統麻雀牌的「一索」習慣雕成麻雀或小鳥圖案（俗稱么雞）；「白板」為藍框或空白牌面，與紅中、發財合稱三元牌。']
      ],
      ctaGallery: '進入互動牌面圖鑑 →',
      bannerTitle: '牌都認全了？上桌實戰練一局！',
      bannerDesc: '零門檻瀏覽器直接開局，AI 教練一步步陪你出牌與鳴牌。'
    },
    en: {
      crumb: 'All 144 Mahjong Tiles',
      title: 'All 144 Mahjong Tiles Chart: Names & Numbers | Mahjong Steps',
      desc: 'Visual chart of all 144 Mahjong tiles (43 designs with English indices): Dots, Bamboos, Characters, Winds, Dragons, Flowers & Jokers—4-player, not Solitaire.',
      keywords: 'all mahjong tiles, mahjong tiles chart, 144 mahjong tiles, mahjong tile names and numbers, printable mahjong tile chart, mahjong number tiles, mahjong tiles sequence, chinese mahjong tile names',
      h1: 'All 144 Mahjong Tiles Chart: Names, Numbers & Visual Guide',
      lead: 'A complete authentic 4-player Mahjong set (not tile-matching Solitaire) contains 136 to 144 tiles — or 152 with American Jokers — built from 43 unique tile designs with crisp English corner indices. Jump to any suit below or print this chart for your weekend table.',
      eyebrow: 'ALL 144 MAHJONG TILES · PRINTABLE VISUAL REFERENCE (NOT SOLITAIRE)',
      groups: [
        ['p', 'suit-p', 'Dots (36)', 'Dots / Circles — Number Tiles (1–9 · 4 copies each = 36 tiles)', 'Simply count the circular pips from 1 to 9. Forms both consecutive 3-tile sequences (Chows like 2-3-4 Dots) and triplets (Pungs).'],
        ['s', 'suit-s', 'Bamboos (36)', 'Bamboos / Bams — Number Tiles (1–9 · 4 copies each = 36 tiles)', 'Count the bamboo stalks from 2 to 9; 1 Bamboo is traditionally illustrated as a little bird (sparrow/peacock). Forms sequences and triplets.'],
        ['m', 'suit-m', 'Characters (36)', 'Characters / Man / Craks — Number Tiles (1–9 · 4 copies each = 36 tiles)', 'Chinese numeral 1–9 (yi, er, san, si, wu, liu, qi, ba, jiu) above the red Wan/Man symbol. Forms consecutive 3-tile sequences (Chows) and triplets.'],
        ['winds', 'suit-winds', 'Winds (16)', 'Winds — Honour Tiles (4 unique × 4 copies = 16 tiles)', 'East, South, West, and North Winds. Wind tiles cannot form sequences — only triplets (Pungs), Kongs, or pairs. Matching your Seat or Round Wind scores bonus faan.'],
        ['dragons', 'suit-dragons', 'Dragons (12)', 'Dragons — Honour Tiles (3 unique × 4 copies = 12 tiles)', 'Red, Green, and White Dragons. Dragon tiles cannot form sequences — any Dragon triplet scores instant faan in Hong Kong and MCR Mahjong.'],
        ['f', 'suit-f', 'Flowers & Seasons (8)', 'Flowers & Seasons — Bonus Tiles (8 unique × 1 copy = 8 tiles)', 'Spring, Summer, Autumn, and Winter (Seasons) plus Plum, Orchid, Chrysanthemum, and Bamboo (Flowers). Used in Chinese Official (MCR) and American Mah Jongg for bonus points.'],
        ['j', 'suit-j', 'American Jokers (8)', 'American Jokers — Wild Tiles (American Mah Jongg only · 8 copies)', 'Used only in American Mah Jongg (bringing the deck to 152 tiles). Substitutes inside Pungs, Kongs, and Quints — never in singles or pairs.']
      ],
      printLabel: 'Print Tile Chart',
      toolsTitle: 'Put Your Tile Reading to Work with Free Interactive Tools',
      faqTitle: 'Mahjong Tiles FAQ: Counts, Names & Sequences',
      faqs: [
        ['How many tiles are in a complete Mahjong set (136 vs 144 vs 152)?', 'Standard 4-player sets have 34 unique base tiles x 4 copies = 136 tiles (used in classic no-flower Hong Kong & Riichi). Adding 8 unique Flower & Season tiles makes 144 tiles (Chinese Official MCR). Adding 8 Jokers makes 152 tiles (American Mah Jongg), while Sichuan uses only the 108 numbered suit tiles.'],
        ['What are the names of the Mahjong number tiles (including Man/Characters)?', 'The three numbered suits (1 to 9 each) are Characters (also called Man, Wan, or Craks, reading 1–9 as yi, er, san, si, wu, liu, qi, ba, jiu), Dots (Circles/Pin), and Bamboo (Bams/Sou, where 1 Bamboo shows a bird).'],
        ['Which Mahjong tiles can form a sequence (Chow)?', 'Only three consecutive numbers of the same numbered suit (such as 1-2-3 Characters, 4-5-6 Dots, or 7-8-9 Bamboo) can form a sequence. Winds, Dragons, and Flowers can never make sequences.'],
        ['How many tiles does each player hold in a Mahjong hand (13 vs 14)?', 'Players keep 13 tiles in hand during normal play and draw or claim a 14th tile to complete a winning hand of 4 sets (sequences or triplets) + 1 pair.']
      ],
      ctaGallery: 'Open Interactive Tile Gallery →',
      bannerTitle: 'Recognize the Tiles? Try Your First Hand!',
      bannerDesc: 'Launch a beginner-friendly live table with real-time AI coaching and zero sign-up.'
    }
  }[lang];

  const filterTilesForGroup = (key) => {
    if (key === 'winds') return ['z1', 'z2', 'z3', 'z4'];
    if (key === 'dragons') return ['z5', 'z6', 'z7'];
    return Art.ids.filter(id => id[0] === key);
  };

  const tocHtml = c.groups.map(([, anchorId, jumpLabel]) =>
    `<a href="#${anchorId}">${esc(jumpLabel)}</a>`
  ).join('');

  const sections = c.groups.map(([key, anchorId, , h2, desc]) => {
    const tiles = filterTilesForGroup(key);
    return `<section class="sp-sec" id="${anchorId}">
      <h2>${esc(h2)}</h2>
      <p>${esc(desc)}</p>
      <div class="sp-tile-grid">
        ${tiles.map(id => `<figure class="sp-tile-fig">${tileHtml(id, lang, rootRel, false, 'lg')}<figcaption>${esc(Utils.tileName(id, lang, 'default'))}</figcaption></figure>`).join('')}
      </div>
    </section>`;
  }).join('');

  const toolSlugs = [
    'tools/weekend-table',
    'tools/wait-calculator',
    'tools/hk-faan-calculator',
    'tools/sichuan-fan-calculator',
    'tools/american-charleston-trainer'
  ];
  const toolCardsHtml = toolSlugs.map(s => {
    const tp = TOPICS.find(t => t.slug === s);
    return `<article class="sp-card"><h3>${esc(pick(tp.nav, lang))}</h3><p>${esc(pick(tp.dir, lang))}</p><a class="sp-card-link" href="${relHref(s, lang, rootRel)}">${esc(lang === 'en' ? 'Open tool →' : (lang === 'tw' ? '立即開啟 →' : '立即打开 →'))}</a></article>`;
  }).join('');

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <button type="button" class="btn sp-print-btn" onclick="window.print()">${esc(c.printLabel)}</button>
        <a class="btn alt" href="${relHref('tools/weekend-table', lang, rootRel)}?from=tiles">🀄 ${esc(lang === 'en' ? 'Hosting a Mahjong Night? Prep your table →' : (lang === 'tw' ? '準備組局打麻雀？生成 4 人熱身邀請 →' : '准备组局打麻将？生成 4 人热身邀请 →'))}</a>
        <a class="btn alt" href="${appHref(lang, 'guide', rootRel)}">${esc(pick(TOPICS[0].dir, lang))} →</a>
        <a class="btn alt" href="${appHref(lang, 'gallery', rootRel)}">${esc(c.ctaGallery)}</a>
      </div>
      <nav class="sp-toc" aria-label="${esc(lang === 'en' ? 'Jump to tile suit' : (lang === 'tw' ? '快速跳轉牌面類別' : '快速跳转牌面类别'))}">${tocHtml}</nav>
    </section>
    ${sections}
    <section class="sp-sec sp-no-print">
      <h2>${esc(c.toolsTitle)}</h2>
      <div class="sp-grid">${toolCardsHtml}</div>
    </section>
    <section class="sp-sec sp-no-print">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <a class="btn" href="${appHref(lang, 'coach/hk', rootRel)}">${esc(ui.ctaCoach)}</a>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('mahjong-tiles', lang, c.crumb),
      { '@type': 'Article', headline: c.h1, description: c.desc, inLanguage: ui.htmlLang, image: ogImageFor(lang).url },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({ slug: 'mahjong-tiles', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildPlayPage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '免费在线麻将牌桌',
      title: '在线玩4人麻将免费网页版：随时暂停续局、免下载免注册｜雀步',
      desc: '免下载、免注册打开浏览器即玩的免费在线麻将网页版！支持香港麻将、中国国标 MCR、四川血战到底与美式麻将四套实战牌桌，内置 AI 切牌/吃碰杠目标路线建议、实时听牌预览与免费桌布盲盒。',
      keywords: '免费在线麻将,在线麻将网页版,单机麻将网页版,AI麻将练习,免下载麻将游戏',
      h1: '免费在线麻将网页版：四套牌桌 + AI 教练陪打',
      lead: '无需下载 App，无需注册账号，手机与电脑打开浏览器即开即打。内置纯前端 AI 牌效与目标番型教练、实时听牌预览、快/中/慢四档节奏与 8 款可免费盲盒解锁的个性牌桌皮肤。',
      modes: [
        ['play/hk', '香港麻将牌桌', '3 番起胡、10 番封顶，可选开启「七对子（4 番）」桌规，内置 AI 达标路线分析。', '开打香港麻将 →'],
        ['play/sc', '四川血战到底牌桌', '108 张无字牌、开局定缺、一家胡牌继续血战到底，可选开启「换三张」。', '开打四川血战 →'],
        ['play/mcr', '中国国标 MCR 牌桌', '144 张含花牌完整牌墙、8 分起和自动裁定，支持全部 81 番种速查与复核。', '开打国标 MCR →'],
        ['play/am', '美式麻将牌桌', '完整 Charleston 三张换牌流程、Joker 替代与场内自然牌交换。', '开打美式麻将 →']
      ],
      secFair: '100% 本地确定性公平洗牌 & 同牌序 Seed 挑战好友',
      fairDesc: '每一局牌墙均在浏览器本地使用 xorshift32 + Fisher–Yates 确定性算法洗牌，绝无后端暗箱控牌；对局顶栏与结算区支持一键复制带 Seed 编号的挑战链接（如 #play/hk?seed=123456），好友打开即可打出与你完全相同牌墙顺序的一局，比拼谁的决策更稳！',
      secVault: '特色功能：AI 教练 + 雀步藏宝阁（免费盲盒与 SSR 闪卡）',
      vaultDesc: '每局牌局胡出清一色、满贯十番、国标清龙、十三幺等稀有牌型即可永久点亮 20 张全息 R/SR/SSR 闪卡；同时免费积攒星火抽取 8 款桌布与牌背皮肤（含「黑金尊享」「琉璃星穹」SSR 主题），每 5 抽必出未拥有 SR/SSR！'
    },
    tw: {
      crumb: '免費線上麻雀牌桌',
      title: '線上玩4人麻雀免費網頁版：隨時暫停續局、免下載免註冊｜雀步',
      desc: '免下載、免註冊打開瀏覽器即玩的免費線上麻雀網頁版！支援香港麻雀、中國國標 MCR、四川血戰到底與美式麻將四套實戰牌桌，內建 AI 切牌／吃碰槓建議、本地確定性公平洗牌與同牌序 Seed 挑戰連結。',
      keywords: '免費線上麻雀,線上麻雀網頁版,單機麻雀網頁版,AI麻雀練習',
      h1: '免費線上麻雀網頁版：四套牌桌 + AI 教練陪打',
      lead: '無需下載 App、無需註冊帳號，手機與電腦打開瀏覽器即開即打。內建 AI 牌效與目標番型教練、100% 本地確定性洗牌與同牌序 Seed 好友挑戰連結。',
      modes: [
        ['play/hk', '香港麻雀牌桌', '3 番起胡、10 番封頂，可選開啟「七對子（4 番）」桌規。', '開打香港麻雀 →'],
        ['play/sc', '四川血戰到底牌桌', '108 張無字牌、開局定缺、一家胡牌繼續血戰到底，可選「換三張」。', '開打四川血戰 →'],
        ['play/mcr', '中國國標 MCR 牌桌', '144 張含花牌完整牌牆、8 分起和自動裁定與 81 番速查。', '開打國標 MCR →'],
        ['play/am', '美式麻將牌桌', '完整 Charleston 換牌流程、Joker 替代與場內交換。', '開打美式麻將 →']
      ],
      secFair: '100% 本地確定性公平洗牌 & 同牌序 Seed 挑戰好友',
      fairDesc: '每局牌牆均在瀏覽器本地以 xorshift32 + Fisher–Yates 確定性洗牌，零後端控牌；對局與結算區可一鍵複製帶 Seed 編號的挑戰連結，讓好友打完全相同牌牆順序的一局！',
      secVault: '特色功能：AI 教練 + 雀步藏寶閣（免費盲盒與 SSR 閃卡）',
      vaultDesc: '打牌胡出清一色、滿貫十番、十三么等稀有牌型即可永久點亮 20 張全息 R/SR/SSR 閃卡，並免費攢星火抽 8 款桌布與牌背盲盒，每 5 抽保底未擁有 SR/SSR！'
    },
    en: {
      crumb: 'Play 4-Player Online',
      title: 'Play 4-Player Mahjong Online Free – No Download, Pause Anytime',
      desc: 'Play 3–5 minute real 4-player Mahjong in your browser—no download, no sign-up, unlimited AI hands. Close anytime and resume mid-hand. Not Solitaire.',
      keywords: 'play 4-player mahjong online free, four player mahjong, 4 person mahjong, authentic mahjong not solitaire, free browser mahjong game, online mahjong practice with AI, hong kong mahjong online, mcr mahjong online, sichuan mahjong online',
      h1: 'Play Free 4-Player Authentic Mahjong Online (Not Solitaire)',
      lead: 'Launch a genuine 4-player table directly in your browser — never tile-matching Solitaire, never a paywall, completely SFW. Includes live AI Target-Route coaching, 100% local deterministic shuffle (with shareable Deal Seed challenge links), and adjustable pacing.',
      modes: [
        ['play/hk', 'Hong Kong Mahjong Table', '3-faan minimum, 10-faan limit, optional 4-faan Seven Pairs toggle, and live AI target-route planning.', 'Play Hong Kong Table →'],
        ['play/sc', 'Sichuan Blood Battle Table', '108 suited tiles, missing-suit selection, optional 3-tile exchange, and continuous Blood Battle play.', 'Play Sichuan Table →'],
        ['play/mcr', 'Chinese Official MCR Table', 'Full 144-tile deck with flowers, automated 8-point checks, and 81-pattern reference.', 'Play MCR Table →'],
        ['play/am', 'American Mah Jongg Table', 'Full Charleston pass, wild Jokers, and on-table Joker exchanges with original teaching cards.', 'Play American Table →']
      ],
      secFair: '100% Local Fair Shuffle & Shareable Deal Seed Challenges',
      fairDesc: 'Every hand is shuffled locally in your browser using deterministic xorshift32 + Fisher-Yates — zero server intervention and zero rigged draws. Copy any Deal Seed link (such as #play/hk?seed=123456) from the table or result card so friends can play the exact same wall order.',
      secVault: 'AI Coach + Mahjong Vault (Free Blind Box & 20 SSR Pattern Cards)',
      vaultDesc: 'Win iconic hands like Full Flush, 10-Faan Limit, Pure Straight, or Thirteen Orphans to unlock 20 holographic R/SR/SSR cards, and earn free tickets to unbox 8 custom table felt & tile-back skins (guaranteed unowned SR/SSR within 5 pulls).'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(lang === 'en' ? 'AUTHENTIC 4-PLAYER MAHJONG (NOT SOLITAIRE) · LOCAL FAIR SHUFFLE' : 'FREE ONLINE MAHJONG TABLE · ZERO DOWNLOAD')}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play', rootRel)}">${esc(ui.ctaPlay)}</a>
        <a class="btn alt" href="${appHref(lang, 'daily', rootRel)}">${esc(ui.ctaDaily)}</a>
        <a class="btn alt" href="${appHref(lang, 'coach/hk', rootRel)}">${esc(ui.ctaCoach)}</a>
      </div>
      ${renderTrustBarHtml(lang)}
      <div class="sp-inline-links">
        <a href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-fan-calculator').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-fan-quiz', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-fan-quiz').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-efficiency-trainer').nav, lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(lang === 'en' ? 'Choose Your 4-Player Table' : (lang === 'tw' ? '選擇牌桌玩法即刻開局' : '选择牌桌玩法即刻开局'))}</h2>
      <div class="sp-grid">
        ${c.modes.map(([hash, h3, p, link]) => `<article class="sp-card">
          <h3>${esc(h3)}</h3>
          <p>${esc(p)}</p>
          <a class="sp-card-link" href="${appHref(lang, hash, rootRel)}">${esc(link)}</a>
        </article>`).join('')}
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secFair)}</h2>
      <p>${esc(c.fairDesc)}</p>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secVault)}</h2>
      <p>${esc(c.vaultDesc)}</p>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('play', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: ui.siteName,
        url: absUrl('play', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      }
    ]
  };

  return wrapPage({ slug: 'play', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml });
}

function buildDailyPuzzlePage(lang) {
  const depth = lang === 'zh' ? 1 : 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '每日 5 题麻将快练',
      title: '每日 5 题麻将快练：何切牌效（向听进张）与香港/国标/四川算番训练 | 雀步',
      desc: '每天 2 分钟像刷国际象棋战术题一样练麻将！全球同日 5 道确定性快练题（3 题何切向听与有效进张 + 2 题香港/国标 MCR/四川实战算番），答完生成 Wordle 风格 Emoji 战绩卡片一键分享。',
      keywords: '麻将每日一题,麻将何切练习,麻将牌效训练,向听数,进张数,香港麻将算番练习,国标麻将算番训练',
      h1: '每日 5 题麻将快练：何切牌效 & 实战算番训练器',
      lead: '想提高听牌速度却没空打一整场？每天花 2 分钟刷 5 道由纯 JS 牌效引擎与真实算番引擎校验的每日题目，答完生成可分享的 Emoji 战绩卡片，还可随时切换无限随机刷题模式！',
      ctaStart: '立即挑战今日 5 题 →',
      ctaPractice: '进入无限随机刷题模式 →',
      secFormat: '每天 5 题包含什么？',
      items: [
        ['第 1 题 · 听牌宽度何切（0 向听）', '在 14 张手牌中找出能进入「有效听牌张数最宽」的切牌，直觉建立多面听与好形意识。'],
        ['第 2 题 · 一向听牌效（带公开弃牌）', '综合桌面已见弃牌余张，精确比较前 3 候选切牌的向听数与有效进张数（Ukeire）。'],
        ['第 3 题 · 港麻 3 番目标路线何切', '不只会拼胡，更会做番：沿着混一色或对对胡等达标路线切掉多余闲张，避开不够番死听。'],
        ['第 4–5 题 · 实战算番拆解（香港 + 国标/四川）', '真实引擎实时算分，覆盖 3 番起胡门槛识别、10 番封顶、国标 8 分起和与四川带根倍数，答完自动按 4 组 1 对高亮拆牌。']
      ],
      secSample: '典型牌面示例：一眼看出进张差异与番种拆解',
      sampleNote: '示例手牌（混一色 + 三元牌，香港麻将 4 番起胡达标）：答题后自动按面子与将牌分组展示。',
      faqTitle: '常见问题',
      faqs: [
        ['每天的 5 道题所有人都一样吗？', '是的！每日 5 题按当天日期生成确定性题库，全球玩家同一天做到完全相同的 5 道题，方便发到群聊或社区对比 Emoji 战绩。'],
        ['答完今天 5 题还能继续刷吗？', '可以。随时切换到「自由刷题（随机 5 题）」模式无限练习，并且每日首次完成每日 5 题还会赠送藏宝阁星火用于抽免费桌布盲盒。']
      ]
    },
    tw: {
      crumb: '每日 5 題麻雀快練',
      title: '每日 5 題麻雀快練：何切牌效（向聽進張）與香港/國標/四川算番訓練 | 雀步',
      desc: '每天 2 分鐘像刷象棋戰術題一樣練麻雀！全球同日 5 道確定性快練題（3 題何切向聽與進張 + 2 題香港/國標 MCR/四川實戰算番），答完生成 Wordle 風格 Emoji 戰績卡片一鍵分享。',
      keywords: '麻雀每日一題,麻雀何切練習,牌效訓練,香港麻雀計番練習,國標麻將算番訓練',
      h1: '每日 5 題麻雀快練：何切牌效 & 實戰算番訓練器',
      lead: '想提升聽牌效率卻沒空打完整一局？每天花 2 分鐘刷 5 道由真實牌效引擎與算番引擎校驗的每日題目，答完生成可分享的 Emoji 戰績卡片，並支援無限隨機練習。',
      ctaStart: '立即挑戰今日 5 題 →',
      ctaPractice: '進入無限隨機刷題模式 →',
      secFormat: '每天 5 題包含什麼？',
      items: [
        ['第 1 題 · 聽牌寬度何切（0 向聽）', '從 14 張手牌找出進張最寬的聽牌切法，快速建立好形多面聽直覺。'],
        ['第 2 題 · 一向聽牌效（含桌面棄牌）', '結合桌面公開棄牌餘張，直觀比較前 3 候選切牌的向聽與有效進張（Ukeire）。'],
        ['第 3 題 · 港麻 3 番目標路線何切', '沿著混一色或對對胡等起胡路線切出多餘牌，避免不夠番死聽陷阱。'],
        ['第 4–5 題 · 實戰算番拆解（香港 + 國標/四川）', '真實規則引擎即時核算番數，答完自動高亮 4 組面子 + 1 對眼拆牌明細。']
      ],
      secSample: '典型牌面示例：番種拆解一目了然',
      sampleNote: '示例手牌（混一色 + 三元牌）：答題後自動按面子與對眼分組顯示。',
      faqTitle: '常見問題',
      faqs: [
        ['每天的 5 道題所有人都一樣嗎？', '是的，按當日日期確定性生成，全球玩家同一天做到相同 5 題，方便分享戰績互相比拼。'],
        ['答完今日 5 題還能繼續練嗎？', '可以，一鍵切換「自由刷題」無限練，每日完成還會贈送藏寶閣星火換免費盲盒券。']
      ]
    },
    en: {
      crumb: 'Daily 5 Mahjong Puzzles',
      title: 'Daily Mahjong Quiz & Unlimited Practice – Free, No Login',
      desc: 'Solve 5 daily Mahjong discard & scoring puzzles—then keep going in Unlimited Practice mode. Free, no login, works in 2–5 minutes on mobile or desktop.',
      keywords: 'daily mahjong puzzle, mahjong discard trainer, what would you discard mahjong, mahjong wwyd practice, mahjong scoring trainer, shanten ukeire trainer',
      h1: 'Daily 5 Mahjong Puzzles: WWYD Discard & Scoring Trainer',
      lead: 'Sharpen your 4-player Mahjong instincts in 2 minutes a day — just like chess tactics puzzles. Every day features the same 5 deterministic puzzles worldwide (3 WWYD tile-efficiency + 2 real-engine scoring hands) with instant Shanten/Ukeire breakdowns and a Wordle-style share card.',
      ctaStart: 'Solve Today’s 5 Puzzles →',
      ctaPractice: 'Open Unlimited Practice Mode →',
      secFormat: 'Inside Every Daily 5 Pack',
      items: [
        ['Puzzle 1 · Widest Tenpai (0-Shanten WWYD)', 'Pick the discard that puts your 14-tile hand into Tenpai with the highest number of live winning draws.'],
        ['Puzzle 2 · 1-Shanten Efficiency (With Visible Discards)', 'Account for visible table discards and compare the top 3 discard candidates by exact Shanten and Ukeire outs.'],
        ['Puzzle 3 · Hong Kong 3-Faan Target-Route WWYD', 'Balance speed with minimum scoring requirements: cut off-route tiles cleanly along Half Flush or All Triplets paths.'],
        ['Puzzles 4–5 · Real-Engine Scoring (Hong Kong + MCR / Sichuan)', 'Verify minimum-score traps (<3 faan / <8 pts), 10-faan caps, MCR patterns, and Sichuan root multipliers — with automatic 4-set + 1-pair visual grouping.']
      ],
      secSample: 'Visual Scoring & Grouping Breakdown',
      sampleNote: 'Example winning hand (Half Flush + Dragon Pung): every scoring puzzle reveals exact grouped sets and engine-verified fan items.',
      faqTitle: 'Frequently Asked Questions',
      faqs: [
        ['Does everyone get the same 5 puzzles each day?', 'Yes. Each day’s 5-puzzle pack is generated deterministically from the calendar date, so you can compare your Wordle-style Emoji grid with friends or on Reddit and Discord.'],
        ['Is this a tile-matching Solitaire puzzle?', 'No — these are authentic 4-player Mahjong strategy puzzles (What Would You Discard tile efficiency and hand scoring), backed by our real Shanten/Ukeire and scoring engines.'],
        ['Can I keep practising after finishing today’s 5?', 'Yes! Switch to unlimited Practice Mode anytime for fresh random 5-puzzle packs, and earn daily Vault stars toward free table themes.']
      ]
    }
  }[lang];

  const sampleHand = Examples.hk['9']; // Half Flush + Dragon example
  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">DAILY 5 MAHJONG PUZZLES · WWYD &amp; SCORING TRAINER</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'daily', rootRel)}">${esc(c.ctaStart)}</a>
        <a class="btn alt" href="${appHref(lang, 'daily/practice', rootRel)}">${esc(c.ctaPractice)}</a>
        <a class="btn alt" href="${appHref(lang, 'play', rootRel)}">${esc(ui.ctaPlay)}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secFormat)}</h2>
      <div class="sp-grid">
        ${c.items.map(([h3, p]) => `<article class="sp-card"><h3>${esc(h3)}</h3><p>${esc(p)}</p></article>`).join('')}
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.secSample)}</h2>
      <article class="sp-fan-card">
        <p class="sp-fan-desc">${esc(c.sampleNote)}</p>
        ${renderHand(sampleHand, lang, rootRel)}
      </article>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('daily-mahjong-puzzle', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('daily-mahjong-puzzle', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  const pkRedirectBase = lang === 'zh' ? '../?lang=zh&pk=' : '../?pk=';
  const pkRedirectScript = `<script>(function(){try{var s=location.search||'';var m=s.match(/(?:^\\?|&)pk=([^&]+)/i);if(m&&m[1]){location.replace('${pkRedirectBase}'+m[1]+'&ref=pk#daily');}}catch(_){}})();</script>`;

  return wrapPage({ slug: 'daily-mahjong-puzzle', lang, title: c.title, desc: c.desc, keywords: c.keywords, jsonLd, bodyHtml, extraHeadHtml: pkRedirectScript });
}

function buildWaitCalculatorPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '听牌与何切计算器',
      title: '麻将听牌计算器与何切牌效分析（向听数 / 有效进张） | 雀步',
      desc: '免费在线麻将听牌计算器与何切计算器：点选 13 张秒查全部听牌与理论余张，输入 14 张自动对比 Top 5 推荐切牌、向听数与有效进张（Ukeire），支持七对与十三幺。',
      keywords: '麻将听牌计算器,麻将何切计算器,向听数计算器,有效进张,麻将听什么牌,麻将牌效分析',
      eyebrow: 'WAIT & DISCARD EFFICIENCY CALCULATOR',
      h1: '麻将听牌 & 何切牌效计算器（向听数 / 进张）',
      lead: '免安装、纯浏览器秒算：点选 13 张手牌即时查出全部听牌与理论剩余张数；点选 14 张自动对比 Top 5 推荐切牌、切后向听数与有效进张（Ukeire）。默认已载入经典 14 张手牌，点选牌面即可修改。',
      noscript: '请启用浏览器 JavaScript 以使用互动麻将听牌与何切计算器。',
      howTitle: '怎么看懂「向听数」与「有效进张（Ukeire）」？',
      howBody: '向听数（Shanten）代表距离听牌还差几步有效进张：0 向听就是已经听牌（差 1 张成胡），1 向听代表再摸 1 张有效牌就能听牌。何切模式下，计算器会穷举每一张可切手牌，按「切后向听数最小 → 有效进张总数最多」排序列出 Top 5 方案。',
      faqTitle: '听牌与何切计算器常见问题',
      faqs: [
        ['13 张听牌模式和 14 张何切模式有什么区别？', '输入 13 张手牌时，计算器直接列出所有能降低向听数的有效牌（0 向听即全部胡牌听口）与场上理论余张；输入 14 张时，计算器会模拟切掉每一张牌，并横向对比 Top 5 最佳切牌的进张宽度。'],
        ['支持清一色多面听、七对子和十三幺吗？', '完全支持！引擎内置精确的标准 4 组 1 对向听拆解，并可勾选「计入七对子」与「计入十三幺」，即使是复杂的清一色五面听或九莲宝灯也能毫秒级列出全部听口。'],
        ['算完牌效后想实战练手怎么办？', '可以直接点击下方「每日 5 题何切快练」每天 2 分钟刷题，或直接进入免费 4 人实战牌桌，牌桌内置同源 AI 建议实时提示你的切牌牌效。']
      ],
      bannerTitle: '想把牌效直觉练到脱口而出？',
      bannerDesc: '去「每日 5 题」每天 2 分钟刷何切与算番题，或直接上免费 4 人牌桌边打边看 AI 牌效分析！'
    },
    tw: {
      crumb: '聽牌與何切計算器',
      title: '麻雀聽牌計算器與何切牌效分析（向聽數／有效進張） | 雀步',
      desc: '免費線上麻雀聽牌計算器與何切計算器：點選 13 張秒查全部聽牌與理論餘張，輸入 14 張自動對比 Top 5 推薦切牌、向聽數與有效進張（Ukeire），支援七對與十三么。',
      keywords: '麻雀聽牌計算器,麻將聽牌計算器,麻將何切計算器,向聽數計算器,麻雀聽咩牌,有效進張',
      eyebrow: 'WAIT & DISCARD EFFICIENCY CALCULATOR',
      h1: '麻雀聽牌 & 何切牌效計算器（向聽數／進張）',
      lead: '免安裝、純瀏覽器秒算：點選 13 張手牌即時查出全部聽牌與理論剩餘張數；點選 14 張自動對比 Top 5 推薦切牌、切後向聽數與有效進張（Ukeire）。預設已載入經典 14 張手牌，點選牌面即可修改。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動麻雀聽牌與何切計算器。',
      howTitle: '怎麼看懂「向聽數」與「有效進張（Ukeire）」？',
      howBody: '向聽數（Shanten）代表距離聽牌還差幾步有效進張：0 向聽就是已經聽牌（差 1 張成胡），1 向聽代表再摸 1 張有效牌就能聽牌。何切模式下，計算器會窮舉每一張可切手牌，按「切後向聽數最小 → 有效進張總數最多」排序列出 Top 5 方案。',
      faqTitle: '聽牌與何切計算器常見問題',
      faqs: [
        ['13 張聽牌模式和 14 張何切模式有什麼區別？', '輸入 13 張手牌時，計算器直接列出所有能推進向聽的有效牌（0 向聽即全部食胡聽口）與理論餘張；輸入 14 張時，會模擬切掉每一張牌並橫向對比 Top 5 最佳切牌的進張寬度。'],
        ['支援清一色多面聽、七對子和十三么嗎？', '完全支援！引擎內建精確的標準 4 組 1 對向聽拆解，並可勾選「計入七對子」與「計入十三么」，再複雜的清一色多面聽也能毫秒級列出全部聽口。'],
        ['算完牌效後想實戰練手怎麼辦？', '可直接點下方「每日 5 題快練」每天 2 分鐘刷題，或直接進入免費 4 人實戰牌桌，牌桌內建同源 AI 建議即時提示你的切牌效率。']
      ],
      bannerTitle: '想把牌效直覺練到脫口而出？',
      bannerDesc: '去「每日 5 題」每天 2 分鐘刷何切與算番題，或直接上免費 4 人牌桌邊打邊看 AI 牌效分析！'
    },
    en: {
      crumb: 'Wait & Discard Calculator',
      title: 'Free Mahjong Wait & Shanten Calculator – Online, No Login',
      desc: 'Instant online Mahjong wait & discard calculator (no sign-up): enter 13 tiles for Tenpai waits or 14 tiles to compare Top 5 discards by Shanten & Ukeire.',
      keywords: 'mahjong wait calculator, mahjong tenpai calculator, mahjong discard calculator, shanten ukeire calculator, mahjong wwyd calculator, what tiles am i waiting on mahjong',
      eyebrow: 'FREE MAHJONG SHANTEN & UKEIRE TOOL',
      h1: 'Mahjong Wait & Discard Efficiency Calculator (Tenpai / Shanten / Ukeire)',
      lead: 'Instant browser-native Mahjong hand analyzer — zero sign-up. Enter 13 tiles to reveal your exact Shanten and every winning wait, or enter 14 tiles to compare the Top 5 optimal discards by Shanten and Ukeire (live improving draws).',
      noscript: 'Enable JavaScript in your browser to use the interactive Mahjong Wait & Discard Calculator.',
      howTitle: 'How Shanten & Ukeire Work',
      howBody: 'Shanten measures how many tile improvements away your hand is from Tenpai (0-shanten = ready to win on 1 tile; 1-shanten = one draw away from Tenpai). Ukeire counts the exact number of live remaining tiles (out of 4 copies each) that lower your Shanten. In 14-tile WWYD mode, the calculator tests every possible discard and ranks the Top 5 plays.',
      faqTitle: 'Mahjong Wait & Discard Calculator FAQ',
      faqs: [
        ['What is the difference between 13-tile mode and 14-tile mode?', 'With 13 tiles, the calculator shows your current Shanten and lists every tile that improves your hand (or wins immediately at 0-shanten) along with theoretical remaining copies. With 14 tiles, it simulates every legal discard and ranks the Top 5 cuts by post-discard Shanten and total Ukeire.'],
        ['Does this wait calculator support complex flush waits, Seven Pairs, and Thirteen Orphans?', 'Yes. The pure-JS engine evaluates exact standard 4-sets + 1-pair decompositions (including multi-sided pure flush waits) plus optional Seven Pairs and Thirteen Orphans toggles.'],
        ['How can I practise tile efficiency after testing my hand?', 'Try our Daily 5 WWYD & Scoring Puzzles for a 2-minute daily workout, or jump straight into a free 4-player Mahjong table with the exact same live AI Shanten & Ukeire advisor.']
      ],
      bannerTitle: 'Ready to Sharpen Your Discard Instincts?',
      bannerDesc: 'Drill 5 daily WWYD & scoring hands in 2 minutes, or practise at a free 4-player table with live AI tile-efficiency hints!'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-efficiency-trainer').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-fan-calculator').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="wait" data-lang="${lang}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.howTitle)}</h2>
      <p>${esc(c.howBody)}</p>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'daily', rootRel)}">${esc(ui.ctaDaily)}</a>
        <a class="btn alt" href="${appHref(lang, 'play', rootRel)}">${esc(ui.ctaPlay)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/wait-calculator', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/wait-calculator', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/wait-calculator',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['meld.js', 'tile-art.js', 'tile-utils.js', 'playground/efficiency.js', 'tools/wait-calculator.js']
  });
}

function buildHKFaanCalculatorPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '香港麻将算番器',
      title: '香港麻将算番器（三番起胡 · 十番封顶自动计番计分） | 雀步',
      desc: '免费在线香港麻将算番器（港麻算番器）：支持 14 张暗牌与明牌吃碰杠副露录入、自摸/点炮与圈风门风设置，自动高亮 4 组 1 对拆牌、校验 3 番起胡与 10 番封顶积分。',
      keywords: '香港麻将算番器,港麻算番器,香港麻将计番器,三番起胡计算,香港麻将积分表,香港麻将怎么算番',
      eyebrow: 'HONG KONG MAHJONG FAAN CALCULATOR',
      h1: '香港麻将算番器（3 番起胡 · 10 番封顶自动计分）',
      lead: '打完一手港麻拿不准到底几番、够不够 3 番起胡？点选暗牌与吃/碰/杠副露，实时自动拆分「4 组面子 + 1 对将牌」、列出逐项番种明细与香港半辣上积分结算。默认已载入混一色碰红中 4 番示例。',
      noscript: '请启用浏览器 JavaScript 以使用互动香港麻将算番器。',
      faqTitle: '香港麻将算番器常见问题',
      faqs: [
        ['香港麻将「3 番起胡、10 番封顶」是怎么判定的？', '传统无花香港麻将要求胡牌手牌的所有加番合计至少达到 3 番才能宣告胡牌（低于 3 番视为鸡胡不能胡）；合计超过 10 番时统一按 10 番满贯封顶结算。'],
        ['吃、碰、明杠和暗杠怎么输入到算番器里？', '在牌桌面板下方的「点选下方牌面时」切换为「+ 明吃」「+ 明碰」「+ 明杠」或「+ 暗杠」，再点击下方牌面即可一键生成副露（添加顺子时点击顺子最小的那张 1–7 即可）。'],
        ['支持七对子桌规吗？', '支持！勾选顶部的「启用七对子（4 番桌规）」即可按 4 番起算并叠加混一色、清一色、自摸等番种（与雀步实战牌桌的七对开关完全一致）。']
      ],
      ctaChart: '查看香港麻将 30 组完整番数表 →',
      ctaTable: '去免费香港麻将牌桌实战 →',
      bannerTitle: '想查阅全部 30 组香港麻将番型或直接打一局？',
      bannerDesc: '查看带真实牌面示例的 30 番完整速查表，或直接进入带 AI 达标路线提示的香港麻将实战牌桌！'
    },
    tw: {
      crumb: '香港麻雀計番器',
      title: '香港麻雀計番器（三番起胡・十番封頂自動算番計分） | 雀步',
      desc: '免費線上香港麻雀計番器（港麻算番器）：支援 14 張暗牌與上碰槓副露錄入、自摸／出銃與圈風門風設定，自動高亮 4 組 1 對拆牌、校驗 3 番起胡與 10 番封頂積分。',
      keywords: '香港麻雀計番器,港麻算番器,麻雀計番器,香港麻雀算番,三番起胡,香港麻雀計分',
      eyebrow: 'HONG KONG MAHJONG FAAN CALCULATOR',
      h1: '香港麻雀計番器（3 番起胡 · 10 番封頂自動計分）',
      lead: '食完一手香港麻雀不確定有幾番、夠不夠 3 番起胡？點選暗牌與上／碰／槓副露，即時自動拆牌「4 組面子 + 1 對眼」、列出逐項番種明細與香港半辣上積分結算。預設已載入混一色碰紅中 4 番示例。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動香港麻雀計番器。',
      faqTitle: '香港麻雀計番器常見問題',
      faqs: [
        ['香港麻雀「3 番起胡、10 番封頂」是怎麼判定的？', '傳統無花香港麻雀要求食胡手牌的所有番種合計至少達到 3 番才可宣告食胡（不足 3 番不能食胡）；合計超過 10 番時統一按 10 番滿貫封頂結算。'],
        ['上（吃）、碰、明槓和暗槓怎麼輸入？', '在牌桌面板下方切換為「+ 上」「+ 碰」「+ 明槓」或「+ 暗槓」，再點擊下方牌面即可一鍵加入副露（加入順子時點擊最小的那張 1–7 即可）。'],
        ['支援七對子桌規嗎？', '支援！勾選頂部的「啟用七對子（4 番桌規）」即可按 4 番起算並疊加混一色、清一色、自摸等番種，與雀步實戰牌桌完全一致。']
      ],
      ctaChart: '查看香港麻雀 30 組完整番數表 →',
      ctaTable: '去免費香港麻雀牌桌實戰 →',
      bannerTitle: '想查閱全部 30 組香港麻雀番型或直接打一局？',
      bannerDesc: '瀏覽附真實牌面示例的 30 番完整計番表，或直接進入帶 AI 達標路線提示的香港麻雀實戰牌桌！'
    },
    en: {
      crumb: 'HK Faan Calculator',
      title: 'Hong Kong Mahjong Faan Calculator – Free Online Scorer',
      desc: 'Free online Hong Kong Mahjong faan calculator (no login): enter concealed tiles or melds, toggle self-draw, winds & 7 Pairs for instant itemized faan.',
      keywords: 'hong kong mahjong faan calculator, hk mahjong scoring calculator, hong kong mahjong score calculator, mahjong faan calculator, 3 faan minimum calculator',
      eyebrow: 'FREE HONG KONG MAHJONG SCORING TOOL',
      h1: 'Hong Kong Mahjong Faan & Points Calculator (3-Faan Min · 10-Faan Limit)',
      lead: 'Calculate your Hong Kong Mahjong hand score instantly in your browser. Add concealed tiles plus 0–4 exposed Chow, Pung, or Kong melds, choose Self-Draw vs Discard Win and Round/Seat Winds, and see the 4-sets + 1-pair breakdown, 3-faan minimum check, and HKMA payout.',
      noscript: 'Enable JavaScript in your browser to use the interactive Hong Kong Mahjong Faan Calculator.',
      faqTitle: 'Hong Kong Mahjong Faan Calculator FAQ',
      faqs: [
        ['How do the 3-faan minimum and 10-faan limit cap work?', 'Classic no-flower Hong Kong Mahjong requires at least 3 total faan to declare a legal win. Hands below 3 faan are flagged in red, while hands scoring 10 or more faan cap at the 10-faan Limit Hand payout.'],
        ['How do I enter exposed Chows, Pungs, and Kongs?', 'Click "+ Chow", "+ Pung", "+ Open Kong", or "+ Closed Kong" inside the green felt tray, then click the tile in the picker below (for a Chow, click the lowest tile 1–7 of the sequence).'],
        ['Does this calculator support the Seven Pairs house rule?', 'Yes! Tick "Allow Seven Pairs (4-faan house rule)" at the top to score Seven Pairs (4 faan) combined with Half Flush, Full Flush, or Self-Draw — matching our live HK table option.']
      ],
      ctaChart: 'Browse All 30 HK Faan Patterns →',
      ctaTable: 'Play Free Hong Kong Mahjong Table →',
      bannerTitle: 'Need the Full 30-Faan Chart or a Live Practice Table?',
      bannerDesc: 'Review all 30 visual Hong Kong Mahjong scoring hands, or play free online with our AI Target-Route coach!'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-efficiency-trainer').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-fan-calculator').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="hk" data-lang="${lang}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${relHref('hong-kong-mahjong', lang, rootRel)}">${esc(c.ctaChart)}</a>
        <a class="btn alt" href="${appHref(lang, 'play/hk', rootRel)}">${esc(c.ctaTable)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/hk-faan-calculator', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/hk-faan-calculator', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/hk-faan-calculator',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['meld.js', 'tile-art.js', 'tile-utils.js', 'course/hk-rules.js', 'playground/judges.js', 'tools/hk-faan-calculator.js']
  });
}

function buildWeekendTablePage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: 'Mahjong Night · 好友组局',
      title: 'Mahjong Night：4 人麻将组局邀请 & 60 秒同桌挑战（免注册） | 雀步',
      desc: '约好友打麻将，10 秒发起一场 Mahjong Night！支持美式、香港、四川血战与国标 MCR：一键邀请 3 位牌友、先回复赴约、同桌 4 人玩同一道 60 秒实战挑战题，可选 10 分钟新手热身与高清邀请函 PNG / 二维码。',
      keywords: 'Mahjong Night,麻将组局邀请,四人麻将约局,60秒麻将挑战,麻将新手热身,周末麻将聚会工具',
      eyebrow: 'MAHJONG NIGHT · INVITE FRIENDS · WARM UP TOGETHER',
      h1: 'Mahjong Night：约齐一桌 · 60 秒同桌挑战 & 10 分钟热身',
      lead: '无论是周末家庭局、平日朋友桌还是社团教学，10 秒生成专属 4 人邀请函（无广告、免注册）：牌友打开后先一键回复出席，再花 60 秒挑战同一手牌，答完立刻把同一题无剧透甩给另一个朋友圈！',
      noscript: '请启用浏览器 JavaScript 以使用互动 Mahjong Night 4 人组局邀请与 60 秒同桌挑战。',
      howTitle: '为什么牌友聚会都在用 Mahjong Night？',
      cards: [
        ['10 秒发出温暖邀请（支持分享图与二维码）', '填称呼、选玩法与时间即可生成带独立编号的邀请链接，支持手机原生分享、1080×1350 高清邀请函图 PNG 与离线现场二维码。'],
        ['先一键回复出席，再玩 60 秒同桌挑战', '零前置门槛！受邀牌友打开直接点「我来！」，再花 60 秒和同桌 4 人挑战同一手牌（美式换牌/港麻 3 番/川麻定缺/国标 8 分）。'],
        ['可选 10 分钟热身 & 下周一键再约', '零基础新手可随时展开可选 10 分钟热身与同牌序 AI 练习桌；老房主下周回来点一下就能换新编号与新题继续约局。']
      ],
      faqTitle: 'Mahjong Night 常见问题',
      faqs: [
        ['发起或打开 Mahjong Night 邀请需要注册或下载 App 吗？', '完全不需要。手机和电脑浏览器打开即用，免登录、零广告；邀请函与分享图绝不收集或公开任何私人住址。'],
        ['支持哪些 4 人麻将玩法的 60 秒同桌挑战？', '全面支持美式麻将（Charleston 换 3 张 + Joker 禁传防呆）、香港麻将（3 番起胡判定）、四川血战到底（13 张定缺取舍）与中国国标 MCR（8 分起和含花牌陷阱），共 20 道精选同桌实牌题。'],
        ['受邀朋友需要先练完 10 分钟才能回复参加吗？', '完全不用！出席回复与 10 分钟热身彻底解耦：朋友进页 3 秒即可回复能否参加，60 秒小挑战与 10 分钟完整热身完全自愿按需使用。']
      ],
      bannerTitle: '聚会前还想备一份高清牌面速查表？',
      bannerDesc: '支持一键打印的 144 张麻将牌速查图鉴，搭配 5 分钟零基础图文指南，新手上桌零压力！'
    },
    tw: {
      crumb: 'Mahjong Night · 好友組局',
      title: 'Mahjong Night：4 人麻雀組局邀請 & 60 秒同桌挑戰（免註冊） | 雀步',
      desc: '約好友打麻雀，10 秒發起一場 Mahjong Night！支援美式、香港、四川血戰與國標 MCR：一鍵邀請 3 位牌友、先回覆赴約、同桌 4 人挑戰同一道 60 秒實戰題，可選 10 分鐘新手熱身與邀請函圖／二維碼。',
      keywords: 'Mahjong Night,麻雀組局邀請,四人麻雀約局,60秒麻雀挑戰,麻雀新手熱身',
      eyebrow: 'MAHJONG NIGHT · INVITE FRIENDS · WARM UP TOGETHER',
      h1: 'Mahjong Night：約齊一桌 · 60 秒同桌挑戰 & 10 分鐘熱身',
      lead: '無論是週末家庭局、平日朋友桌還是社團教學，10 秒生成專屬 4 人邀請函（免下載、免註冊）：牌友點開先回覆出席，再花 60 秒挑戰同一手牌！',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動 Mahjong Night 4 人組局邀請與 60 秒同桌挑戰。',
      howTitle: '為什麼牌友聚會都在用 Mahjong Night？',
      cards: [
        ['10 秒發出溫暖邀請（支援分享圖與二維碼）', '填稱呼、選玩法與時間即可生成獨立編號邀請連結，支援手機原生分享、1080×1350 高清邀請函圖 PNG 與離線現場二維碼。'],
        ['先一鍵回覆出席，再玩 60 秒同桌挑戰', '零前置門檻！受邀牌友進頁直接點「我來！」，再花 60 秒與同桌 4 人挑戰同一手牌。'],
        ['可選 10 分鐘熱身 & 下週一鍵再約', '新手可隨時展開 10 分鐘完整熱身與同牌序 AI 牌桌；莊主下週回來一鍵換新編號與新題繼續約局。']
      ],
      faqTitle: 'Mahjong Night 常見問題',
      faqs: [
        ['發起或打開 Mahjong Night 邀請需要註冊或下載 App 嗎？', '完全不需要。瀏覽器打開即用，免登入、零廣告，且絕不公開任何私人住址。'],
        ['支援哪些 4 人麻雀玩法的 60 秒挑戰？', '全面支援美式麻將（Charleston 換牌與 Joker 防呆）、香港麻雀（3 番起胡）、四川血戰（定缺策略）與中國國標 MCR（8 分起和）。'],
        ['受邀朋友需要先練完 10 分鐘才能回覆參加嗎？', '不用！出席回覆、60 秒挑戰與 10 分鐘熱身完全獨立，朋友進頁即可直接回覆。']
      ],
      bannerTitle: '聚會前還想備一份可列印牌面速查表？',
      bannerDesc: '搭配 144 張高清麻雀牌圖鑑速查表與 5 分鐘圖文指南，新手上桌更有自信！'
    },
    en: {
      crumb: 'Mahjong Night',
      title: 'Mahjong Night: 4-Player Invite & 60-Sec Challenge | Mahjong Steps',
      desc: 'Create a free Mahjong Night invite in 10 seconds with a 60-second same-hand Table Challenge for American, HK, Sichuan or MCR Mahjong—no app or sign-up.',
      keywords: 'mahjong night invite, host mahjong night, mahjong table challenge, charleston challenge with friends, 4 player mahjong night, mahjong beginner warmup',
      eyebrow: 'MAHJONG NIGHT · INVITE FRIENDS · WARM UP TOGETHER',
      h1: 'Mahjong Night: Invite 3 Friends & Play a 60-Sec Table Challenge',
      lead: 'Invite friends. Warm up together. Play better. Build a warm Mahjong Night invite in 10 seconds for American, Hong Kong, Sichuan, or Chinese Official (MCR) Mahjong — guests RSVP immediately, tackle the exact same 60-second hand, and optionally open a 10-minute refresher.',
      noscript: 'Enable JavaScript in your browser to create or open a Mahjong Night invite and 60-second Table Challenge.',
      howTitle: 'How Mahjong Night Works',
      cards: [
        ['10-Second Warm Invite + Share Kit', 'Enter your name, pick your ruleset and time, and share in 2 taps via Native Web Share, group-chat text, a 1080×1350 Invite Card PNG, or an offline QR code — zero sign-up and never exposing private addresses.'],
        ['Instant RSVP + 60-Sec Shared Table Challenge', 'Guests RSVP right away with zero friction, then play the exact same 60-second hand (American Charleston pass with Joker Guard, HK 3-faan ruling, Sichuan missing suit, or MCR 8-pt trap) before game night.'],
        ['Optional 10-Min Warmup & Play Again Next Week', 'First-time players can expand an optional 10-minute refresher with a shared-seed AI practice table, while hosts can reuse last week’s setup in one tap with a brand-new challenge.']
      ],
      faqTitle: 'Mahjong Night FAQ',
      faqs: [
        ['Do guests need to complete a 10-minute warmup before replying?', 'Never! RSVP is instant and completely decoupled from the 60-second challenge and optional 10-minute refresher — beginners feel welcome, and experienced players get a fun table hand to debate.'],
        ['Which authentic 4-player Mahjong rulesets are included?', 'All four: American Mah Jongg (Charleston & Jokers), Hong Kong Mahjong (3-faan minimum), Sichuan Blood Battle (108 tiles & missing suit), and Chinese Official MCR (8-point minimum) — never tile-matching Solitaire.'],
        ['Do I need an account or app install to host a Mahjong Night?', 'No app, no account, and zero paywalls. Each invite uses its own unique table ID so next week’s game starts completely fresh with a new 60-second challenge.']
      ],
      bannerTitle: 'Need a Printable Tile Reference for Your Table?',
      bannerDesc: 'Print our clean 144-tile visual chart or send beginners to the 5-Minute 4-Player Guide.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-sec sp-sec-night-mount">
      <div id="toolRoot" data-tool="weekend" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-hero sp-hero-night-seo">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <span>·</span>
        <a href="${relHref('guide', lang, rootRel)}">${esc(pick(TOPICS[0].dir, lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.howTitle)}</h2>
      <div class="sp-grid">
        ${c.cards.map(([h3, p]) => `<article class="sp-card"><h3>${esc(h3)}</h3><p>${esc(p)}</p></article>`).join('')}
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <a class="btn alt" href="${appHref(lang, 'play', rootRel)}">${esc(ui.ctaPlay)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/weekend-table', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/weekend-table', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/weekend-table',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['tile-art.js', 'tile-utils.js', 'tools/night-challenges.js', 'tools/qr-mini.js', 'tools/weekend-table.js']
  });
}

function buildSichuanFanCalculatorPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '四川麻将算番器',
      title: '四川麻将血战到底算番器（定缺花猪校验 / 带根 / 封顶倍数） | 雀步',
      desc: '免费在线四川麻将算番器（血战到底计番器）：点选 108 张万筒条与碰/明杠/暗杠副露，实时校验定缺花猪、自动识别清一色/对对胡/七对/龙七对/金钩钓与带根数量，支持 3/4/5 番封顶与一键分享牌面链接。',
      keywords: '四川麻将算番器,血战到底算番器,四川麻将怎么算番,四川麻将带根倍数,定缺花猪判定,龙七对几番,清一色对对胡几番',
      eyebrow: 'SICHUAN BLOOD BATTLE FAN CALCULATOR',
      h1: '四川麻将血战到底算番器（定缺校验 · 带根翻倍 · 3/4/5 番封顶）',
      lead: '打完一手血战到底吵不清清一色七对加一根到底算几番几倍？选好定缺花色，点选暗牌与碰/杠副露，毫秒级自动检测花猪违例、拆分 4 组 1 对、统计全部带根与杠上花/抢杠胡加番，并支持复制带牌面 URL 发群复核。',
      noscript: '请启用浏览器 JavaScript 以使用互动四川麻将算番器。',
      tableTitle: '四川血战到底常用番型与倍数速查表（支持复合叠加）',
      tableCols: ['番型 / 加番项', '番数', '倍率参考', '说明'],
      tableRows: [
        ['平胡（基本胡）', '0 番', '1×', '满足定缺且 4 组 1 对即可起胡'],
        ['对对胡（碰碰胡）', '+1 番', '2×', '4 组全为刻子/杠 + 1 对将'],
        ['清一色 / 暗七对 / 金钩钓', '+2 番', '4×', '可复合叠加（如清一色 + 对对胡 = 3 番，清一色 + 七对 = 4 番）'],
        ['龙七对 / 全幺九 / 将对', '+3 番', '8×', '龙七对含自带 1 根；其余额外 4 张同牌继续每根 +1 番'],
        ['带根 / 自摸 / 杠上花 / 抢杠胡 / 海底', '每项 +1 番', '×2 递增', '支持自由切换 3 番（8×）/ 4 番（16×）/ 5 番（32×）封顶桌规']
      ],
      faqTitle: '四川麻将算番器常见问题',
      faqs: [
        ['什么是「定缺」和「花猪」？算番器会自动拦截吗？', '四川血战到底要求每位玩家开局选定一门缺门花色（万、筒或条）。若胡牌手牌或碰/杠副露中仍留有缺门牌，即属「未缺门（花猪）」违例，算番器会立即标红拦截并提示具体缺门牌张。'],
        ['「带根」是怎么统计和翻倍的？', '手牌加碰/杠副露中，每凑齐 4 张相同的牌即记为 1 根（暗杠、明杠或手里 4 张同牌皆算），每 1 根额外 +1 番（即总倍率 ×2）。算番器会自动扫描所有 4 张同牌并计入总番。'],
        ['清一色七对、清一色对对胡支持复合叠加吗？', '支持！本计算器启用完整民间/线上主流复合叠加计番（例如清一色 + 对对胡 = 3 番、清一色 + 七对 = 4 番，再叠带根与杠上花），并可在顶部自由切换 3 番 / 4 番 / 5 番封顶。'],
        ['怎么把算好的牌发给微信群牌友一起核对？', '点击结果区旁的「复制此手牌分享链接」，即可生成带 ?hand=...&miss=...&cap=... 的纯静态链接，好友点开即可还原一模一样的牌面与算番明细。']
      ],
      ctaRules: '查看四川血战规则与 9 组图解 →',
      ctaTable: '去免费四川血战牌桌实战 →',
      bannerTitle: '算清楚番数了？来一局停不下来的四川血战到底！',
      bannerDesc: '支持 108 张纯数牌、实时定缺高亮、可选换三张与三家胡完为止的真正血战模式。'
    },
    tw: {
      crumb: '四川麻將算番器',
      title: '四川麻將血戰到底算番器（定缺花豬校驗／帶根／封頂倍數） | 雀步',
      desc: '免費線上四川麻將算番器（血戰到底計番器）：點選 108 張萬筒條與碰／明槓／暗槓副露，即時校驗定缺花豬、自動識別清一色／對對胡／七對／龍七對與帶根數量，支援 3/4/5 番封頂與一鍵分享連結。',
      keywords: '四川麻將算番器,血戰到底算番器,四川麻將帶根,定缺花豬,龍七對幾番,清一色七對',
      eyebrow: 'SICHUAN BLOOD BATTLE FAN CALCULATOR',
      h1: '四川麻將血戰到底算番器（定缺校驗 · 帶根翻倍 · 3/4/5 番封頂）',
      lead: '選好定缺花色並點選暗牌與碰／槓副露，毫秒級自動檢測花豬違例、拆分 4 組 1 對、統計帶根與槓上花加番，支援 3/4/5 番封頂與複製牌面連結給牌友核對。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動四川麻將算番器。',
      tableTitle: '四川血戰到底常用番型與倍數速查表（支援複合疊加）',
      tableCols: ['番型 / 加番項', '番數', '倍率參考', '說明'],
      tableRows: [
        ['平胡（基本胡）', '0 番', '1×', '滿足定缺且 4 組 1 對即可起胡'],
        ['對對胡（碰碰胡）', '+1 番', '2×', '4 組全為刻子／槓 + 1 對將'],
        ['清一色 / 暗七對 / 金鉤釣', '+2 番', '4×', '支援複合疊加（如清一色 + 對對胡 = 3 番、清一色 + 七對 = 4 番）'],
        ['龍七對 / 全么九 / 將對', '+3 番', '8×', '龍七對含自帶 1 根；額外 4 張同牌每根續加 +1 番'],
        ['帶根 / 自摸 / 槓上花 / 搶槓胡 / 海底', '每項 +1 番', '×2 遞增', '可自由切換 3 番（8×）／4 番（16×）／5 番（32×）封頂桌規']
      ],
      faqTitle: '四川麻將算番器常見問題',
      faqs: [
        ['什麼是「定缺」與「花豬」？', '四川血戰到底開局每人必須選定一門缺門花色。若胡牌時手牌或副露仍含缺門牌即屬花豬違例，算番器會立即標紅提醒。'],
        ['「帶根」怎麼計算？', '手牌加碰／槓中每湊齊 4 張同牌記為 1 根，每根 +1 番（倍率 ×2），算番器自動掃描計入。'],
        ['支援清一色對對胡、清一色七對複合疊加嗎？', '支援！並可在上方自由切換 3 番 / 4 番 / 5 番封頂桌規。'],
        ['可以把算好的牌分享給牌友覆核嗎？', '點擊「複製此手牌分享連結」即可產生帶參數連結，好友打開立即還原完全一致的牌面與番數明細。']
      ],
      ctaRules: '查看四川血戰規則與 9 組圖解 →',
      ctaTable: '去免費四川血戰牌桌實戰 →',
      bannerTitle: '算清楚番數了？來打一局真正的四川血戰到底！',
      bannerDesc: '支援 108 張純數牌、即時定缺高亮與可選換三張，打開瀏覽器免費開打。'
    },
    en: {
      crumb: 'Sichuan Fan Calculator',
      title: 'Sichuan Mahjong Fan Calculator – Free Online Scorer (No Login)',
      desc: 'Free online Sichuan Blood Battle fan calculator: check Missing Suit, auto-count Roots (x2), Seven Pairs, Full Flush & 3/4/5-fan caps. No sign-up required.',
      keywords: 'sichuan mahjong fan calculator, sichuan blood battle scoring calculator, xuezhan daodi calculator, sichuan mahjong roots multiplier, mahjong missing suit piggy check',
      eyebrow: 'FREE SICHUAN BLOOD BATTLE SCORING TOOL',
      h1: 'Sichuan Blood Battle Mahjong Fan & Multiplier Calculator',
      lead: 'Verify any Sichuan Blood Battle (Xuezhan Daodi) hand in milliseconds. Select your Missing Suit (Characters, Dots, or Bamboo), click concealed tiles plus Pungs/Kongs, and get automatic Piggy validation, compound pattern stacking (Full Flush + Seven Pairs, All Triplets, Dragon Seven Pairs), Root (+1 fan / x2) counts, and a shareable hand URL.',
      noscript: 'Enable JavaScript in your browser to use the interactive Sichuan Blood Battle Fan Calculator.',
      tableTitle: 'Sichuan Blood Battle Fan & Multiplier Quick Chart (Compound Stacking)',
      tableCols: ['Pattern / Bonus', 'Fan', 'Multiplier', 'Notes'],
      tableRows: [
        ['Ordinary Win (Ping Hu)', '0 fan', '1x', 'Legal win as long as Missing Suit is completely void'],
        ['All Triplets (Dui Dui Hu)', '+1 fan', '2x', '4 triplets/Kongs + 1 pair'],
        ['Full Flush / Seven Pairs / Golden Hook', '+2 fan', '4x', 'Stacks cleanly (Full Flush + All Triplets = 3 fan; Full Flush + Seven Pairs = 4 fan)'],
        ['Dragon Seven Pairs / All Terminals / 2-5-8 Pair', '+3 fan', '8x', 'Dragon Seven Pairs counts 7 pairs with a 4-of-a-kind root'],
        ['Each Root / Self-Draw / Kong Draw / Robbing Kong / Last Tile', '+1 fan each', 'x2 per fan', 'Toggle 3-fan (8x), 4-fan (16x), or 5-fan (32x) table cap anytime']
      ],
      faqTitle: 'Sichuan Blood Battle Fan Calculator FAQ',
      faqs: [
        ['How does the Missing Suit (Piggy / Hua Zhu) check work?', 'In Sichuan Blood Battle, every player chooses one suit (Characters, Dots, or Bamboo) to void at the start of the hand. If any tile of that suit remains in your hand or melds, the calculator flags an illegal Piggy hand immediately.'],
        ['How are Roots (Gen) counted in Sichuan Mahjong?', 'Every set of 4 identical tiles across your concealed hand and exposed Pungs/Kongs counts as 1 Root, adding +1 fan (doubling your payout multiplier) automatically.'],
        ['Does this calculator stack compound Sichuan patterns?', 'Yes — compound patterns such as Full Flush + All Triplets (3 fan) and Full Flush + Seven Pairs (4 fan) stack cleanly alongside Roots and table bonuses, with a configurable 3-fan, 4-fan, or 5-fan cap toggle.'],
        ['Can I share a disputed table hand with friends?', 'Click "Copy Shareable Hand Link" to create a compact URL encoding the exact hand, melds, missing suit, bonuses, and cap so friends see the exact same breakdown.']
      ],
      ctaRules: 'Read Full Sichuan Rules & 9 Visual Patterns →',
      ctaTable: 'Play Free Sichuan Blood Battle Table →',
      bannerTitle: 'Ready to Play a Live Sichuan Blood Battle Hand?',
      bannerDesc: '108 suited tiles, live missing-suit badges, optional 3-tile exchange, and continuous Blood Battle play.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <span>·</span>
        <a href="${relHref('sichuan-mahjong', lang, rootRel)}">${esc(c.ctaRules)}</a>
        <span>·</span>
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="sichuan" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.tableTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.tableCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>
            ${c.tableRows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/sc', rootRel)}">${esc(c.ctaTable)}</a>
        <a class="btn alt" href="${relHref('sichuan-mahjong', lang, rootRel)}">${esc(c.ctaRules)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/sichuan-fan-calculator', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/sichuan-fan-calculator', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/sichuan-fan-calculator',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['meld.js', 'tile-art.js', 'tile-utils.js', 'course/hk-rules.js', 'course/sichuan-rules.js', 'course/sichuan-score.js', 'playground/judges.js', 'tools/sichuan-fan-calculator.js']
  });
}

function buildAmericanTrainerPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '美式 Charleston & Joker 训练器',
      title: '美式麻将 Charleston 换牌模拟器 & Joker 规则 10 题训练器 | 雀步',
      desc: '免费互动美式麻将（American Mah Jongg）专项训练器：一步步演练第一/第二轮 Charleston（右-对-左 / 左-对-右）、盲传与友情换牌（内置 Joker 禁传防呆），外加 10 道最易争议的 Joker 牌桌判例快测。',
      keywords: '美式麻将Charleston换牌,Charleston模拟器,美式麻将Joker规则,Joker交换规则,American Mah Jongg训练',
      eyebrow: 'AMERICAN MAH JONGG · CHARLESTON & JOKER TRAINER',
      h1: '美式麻将 Charleston 换牌模拟器 & Joker 争议判例训练器',
      lead: '把美式麻将新手最容易卡壳的两个环节拆开练透：模块 1 带你手把手走完第一轮（右→对→左）、可选第二轮（左→对→右）、盲传与友情换牌（实时防呆拦截误传 Joker）；模块 2 收录 10 道线下牌桌最常争论的 Joker 判例题，支持单题分享链接。',
      disclaimer: '原创教学声明：本工具仅提供通用 Charleston 换牌流程演练与 Joker 核心规则教学，使用雀步原创示例手牌，不复制、不替代任何受版权保护的 NMJL 官方年度牌型卡。',
      noscript: '请启用浏览器 JavaScript 以使用互动美式麻将 Charleston 与 Joker 训练器。',
      cheatTitle: 'Charleston 换牌顺序速查 & Joker 五条铁律',
      cheatCols: ['阶段 / 铁律', '关键规则'],
      cheatRows: [
        ['第一轮 Charleston（必做）', '右（Right）→ 对家（Across）→ 左（Left），最后一次左传允许「盲传（Blind Pass）」1–3 张。'],
        ['第二轮 Charleston（四家全同意）', '左（Left）→ 对家（Across）→ 右（Right），最后一次右传允许盲传；任一家叫停则跳过。'],
        ['友情换牌（Courtesy Pass）', '与对家协商互换 0–3 张牌，以双方愿意交换的较小张数为准。'],
        ['Joker 铁律 1–3', '① 严禁在任何 Charleston 或友情换牌中传出 Joker；② Joker 只能放进 3 张及以上的牌组（Pung/Kong/Quint），绝不可做单张或对子；③ 无人可碰/叫打出的 Joker。'],
        ['Joker 铁律 4–5', '④ 轮到自己回合时（摸牌或鸣牌后、打牌前），可用对应自然牌换出桌面任意公开牌组里的 Joker；⑤ 只要符合 3+ 组规定，可以用 1 张 Joker 在公开组内替代，甚至用于自摸或接炮胡牌。']
      ],
      faqTitle: '美式麻将 Charleston 与 Joker 常见问题',
      faqs: [
        ['Charleston 换牌时可以把 Joker 传给别人吗？', '绝对不可以！无论第一轮、第二轮、盲传还是友情换牌，任何时候都严禁传出 Joker。模拟器中若误点 Joker 会立即触发防呆提示。'],
        ['什么叫「盲传（Blind Pass）」？哪两步可以盲传？', '仅在第一轮的「最后左传（First Left）」和第二轮的「最后右传（Last Right）」可以使用：如果你手牌里凑不出 3 张想舍弃的牌，可以只出 1–2 张，再直接把刚收到的牌不看/顺手补足 3 张传出去。'],
        ['Joker 可以用在「对子（Pair）」或「单张（Single）」里吗？', '不可以。Joker 只能在 3 张及以上的同牌组合（Pung 刻子、Kong 杠、Quint 五张、Sextet 六张）中替代自然牌，绝不能替代单张、对子，也不能替代如 2026 年份牌型中的单张数字。'],
        ['什么时候可以去换桌面别人公开的 Joker？', '必须是轮到你出牌的回合（已经从牌墙摸牌或刚完成鸣牌，且还未打出手牌之前），才能用手里对应的自然牌去交换自己或对手桌面公开组里的 Joker；一次回合可以连续换多张。'],
        ['别人打出一张 Joker 到弃牌区，我可以叫牌拿走吗？', '不可以！被打出到桌面中央的 Joker 属于「死牌（Dead Tile）」，任何人都不能叫牌去碰、杠或胡这张被打出的 Joker。']
      ],
      ctaGuide: '阅读美式麻将完整图文指南 →',
      ctaTable: '去免费美式麻将牌桌实战 →',
      bannerTitle: '练熟 Charleston 与 Joker 了？去免费美式牌桌打一局！',
      bannerDesc: '内置原创教学牌型卡、换牌方向提示与桌面一键换 Joker 按钮，打开浏览器即玩。'
    },
    tw: {
      crumb: '美式 Charleston & Joker 訓練器',
      title: '美式麻將 Charleston 換牌模擬器 & Joker 規則 10 題訓練器 | 雀步',
      desc: '免費互動美式麻將（American Mah Jongg）專項訓練器：一步步演練第一／第二輪 Charleston（右-對-左／左-對-右）、盲傳與友情換牌（內建 Joker 禁傳防呆），外加 10 道最常爭議的 Joker 判例快測。',
      keywords: '美式麻將Charleston換牌,Charleston模擬器,美式麻將Joker規則,American Mah Jongg訓練',
      eyebrow: 'AMERICAN MAH JONGG · CHARLESTON & JOKER TRAINER',
      h1: '美式麻將 Charleston 換牌模擬器 & Joker 爭議判例訓練器',
      lead: '把美式麻將最容易混淆的兩大環節一次練透：模組 1 逐步演練第一輪（右→對→左）、第二輪（左→對→右）、盲傳與友情換牌（即時攔截誤傳 Joker）；模組 2 收錄 10 道牌桌最常爭論的 Joker 判例題，支援單題分享。',
      disclaimer: '原創教學聲明：本工具僅提供通用 Charleston 換牌流程與 Joker 核心規則教學，使用雀步原創示例手牌，不複製、不替代任何受版權保護的 NMJL 官方年度牌型卡。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動美式麻將 Charleston 與 Joker 訓練器。',
      cheatTitle: 'Charleston 換牌順序速查 & Joker 五條鐵律',
      cheatCols: ['階段 / 鐵律', '關鍵規則'],
      cheatRows: [
        ['第一輪 Charleston（必做）', '右（Right）→ 對家（Across）→ 左（Left），最後左傳支援盲傳（Blind Pass）1–3 張。'],
        ['第二輪 Charleston（全員同意）', '左（Left）→ 對家（Across）→ 右（Right），最後右傳支援盲傳；任一家叫停即跳過。'],
        ['友情換牌（Courtesy Pass）', '與對家協商互換 0–3 張牌，以雙方較小張數為準。'],
        ['Joker 鐵律 1–3', '① 嚴禁在任何換牌階段傳出 Joker；② Joker 只能放進 3 張以上的同牌組（Pung/Kong/Quint），絕不可做單張或對子；③ 打出的 Joker 為死牌，無人可叫走。'],
        ['Joker 鐵律 4–5', '④ 輪到自己回合（摸牌／鳴牌後、打牌前），可用對應自然牌換出桌面任意公開組裡的 Joker；⑤ 符合 3+ 張組別規則時可用 Joker 助胡。']
      ],
      faqTitle: '美式麻將 Charleston 與 Joker 常見問題',
      faqs: [
        ['Charleston 換牌時可以傳出 Joker 嗎？', '絕對不可以！無論任何輪次、盲傳或友情換牌都嚴禁傳出 Joker。'],
        ['哪兩步允許盲傳（Blind Pass）？', '僅限第一輪最後左傳（First Left）與第二輪最後右傳（Last Right），可出 1–2 張並直接用收到的牌湊滿 3 張傳出。'],
        ['Joker 可以用來代替對子或單張嗎？', '不可以，Joker 只能放進 3 張及以上的同牌組合（Pung/Kong/Quint）。'],
        ['什麼時候可以換桌面公開組裡的 Joker？', '輪到你的回合（摸牌或鳴牌後、棄牌前），用對應自然牌即可交換自己或對手公開組的 Joker。'],
        ['別人打出 Joker 到棄牌區能搶走嗎？', '不能，被打出的 Joker 是死牌，任何玩家皆不可叫走。']
      ],
      ctaGuide: '閱讀美式麻將完整圖文指南 →',
      ctaTable: '去免費美式麻將牌桌實戰 →',
      bannerTitle: '練熟 Charleston 與 Joker 了？來免費美式牌桌實戰一局！',
      bannerDesc: '內建原創教學牌型卡、換牌方向提示與桌面一鍵換 Joker 按鈕，免下載即玩。'
    },
    en: {
      crumb: 'Charleston & Joker Trainer',
      title: 'American Mah Jongg Charleston & Joker Trainer – Free Online',
      desc: 'Free unlimited American Mah Jongg Charleston simulator (R-A-L / L-A-R, Blind & Courtesy Pass) with live Joker Guard + 10 Joker dispute quizzes. No login.',
      keywords: 'american mah jongg charleston practice, charleston mahjong simulator, american mahjong joker rules quiz, blind pass mahjong, courtesy pass mahjong, can you pass a joker in charleston',
      eyebrow: 'AMERICAN MAH JONGG · CHARLESTON & JOKER TRAINER',
      h1: 'American Mah Jongg Charleston Pass Simulator & Joker Rules Trainer',
      lead: 'Master the two parts of American Mah Jongg that trip up beginners and spark weekend table debates. Module 1 walks you step-by-step through First Charleston (Right-Across-Left), optional Second Charleston (Left-Across-Right), Blind Pass, and Courtesy Pass with a real-time Joker Guard. Module 2 tests 10 classic Joker table rulings with shareable links.',
      disclaimer: 'Original Teaching Drills Notice: This free trainer teaches universal Charleston pass mechanics and core Joker rulings using original practice hands. It does not copy, host, or replace the copyrighted National Mah Jongg League (NMJL) Annual Card.',
      noscript: 'Enable JavaScript in your browser to use the interactive American Mah Jongg Charleston & Joker Trainer.',
      cheatTitle: 'Charleston Pass Order Cheat-Sheet & 5 Joker Iron Rules',
      cheatCols: ['Phase / Rule', 'How It Works at the Table'],
      cheatRows: [
        ['First Charleston (Mandatory)', 'Right -> Across -> Left. Blind Pass (1-3 tiles) is allowed only on the First Left pass.'],
        ['Second Charleston (Unanimous Vote)', 'Left -> Across -> Right. If any single player votes Stop, skip straight to Courtesy Pass. Blind Pass is allowed on the Last Right pass.'],
        ['Courtesy Pass (Across Only)', 'Negotiate 0, 1, 2, or 3 tiles with the player across from you — both pass the lower number offered.'],
        ['Joker Rules 1-3', '1) Never pass a Joker in any Charleston or Courtesy pass; 2) Jokers belong ONLY in sets of 3+ identical tiles (Pungs, Kongs, Quints) — never Singles or Pairs; 3) A discarded Joker is dead and can never be called.'],
        ['Joker Rules 4-5', '4) On your turn (after drawing/calling and before discarding), you may redeem an exposed Joker from any player’s rack (including your own) using the matching natural tile; 5) Jokers inside valid 3+ groups can complete a winning hand.']
      ],
      faqTitle: 'American Mah Jongg Charleston & Joker FAQ',
      faqs: [
        ['Can you ever pass a Joker during the Charleston or Courtesy Pass?', 'Never! Passing a Joker is strictly illegal in First Charleston, Second Charleston, Blind Pass, and Courtesy Pass. Our simulator blocks any Joker click with an instant guard alert.'],
        ['When is a Blind Pass legal in American Mah Jongg?', 'A Blind Pass (stealing 1, 2, or 3 tiles straight from the incoming pass without adding them to your hand) is legal ONLY on First Left (end of First Charleston) and Last Right (end of Second Charleston).'],
        ['Can a Joker be used in a Pair, a Single, or a 2026-style year group?', 'No. Jokers can substitute only inside groups of 3 or more identical tiles (Pung, Kong, Quint, Sextet). They can never represent a Single, a Pair, or individual digits in a year hand.'],
        ['When am I allowed to exchange a natural tile for an exposed Joker?', 'Only during your own turn — after drawing from the wall (or claiming a discard) and before making your discard. You may redeem an exposed Joker from any player’s exposure, including your own, and even make multiple exchanges in one turn.'],
        ['What happens if someone discards a Joker?', 'A discarded Joker is immediately dead. No player may call a discarded Joker for a Pung, Kong, or Mah Jongg — play simply moves to the next player in turn.']
      ],
      ctaGuide: 'Read the Full American Mah Jongg Guide →',
      ctaTable: 'Play Free American Mah Jongg Table →',
      bannerTitle: 'Ready to Try a Full American Mah Jongg Hand?',
      bannerDesc: 'Practice Charleston passes, wild Jokers, and on-table Joker swaps free in your browser.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-disclaimer">${esc(c.disclaimer)}</div>
      <div class="sp-inline-links">
        <a href="${relHref('mahjong-tiles', lang, rootRel)}">${esc(tilesChartAnchor(lang))}</a>
        <span>·</span>
        <a href="${relHref('american-mahjong', lang, rootRel)}">${esc(c.ctaGuide)}</a>
        <span>·</span>
        <a href="${relHref('tools/weekend-table', lang, rootRel)}">${esc(weekendCtaLabel(lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="american" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.cheatTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.cheatCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>
            ${c.cheatRows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/am', rootRel)}">${esc(c.ctaTable)}</a>
        <a class="btn alt" href="${relHref('american-mahjong', lang, rootRel)}">${esc(c.ctaGuide)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/american-charleston-trainer', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/american-charleston-trainer', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/american-charleston-trainer',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['tile-art.js', 'tile-utils.js', 'tools/american-charleston-trainer.js']
  });
}

function buildMCRFanCalculatorPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '国标 81 番算番器',
      title: '国标麻将算番器（81番全量自动计分与不重复校验）｜雀步',
      desc: '免费在线中国国标麻将（MCR / EMA）81 番自动算番器，免登录免下载：支持吃碰杠副露、指定和牌张、五原则不重复排除明细、8 番起和与诈和校验及一键分享验牌。',
      keywords: '国标麻将算番器,国标81番计算器,MCR算番器,国标麻将怎么算番,不重复原则,8番起和',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · 81-FAN CALCULATOR',
      h1: '中国国标麻将（MCR）全量 81 番自动算番器',
      lead: '内置世界麻将组织（WMO / EMA）完整 81 番引擎与五项计分原则（不重复、不拆移、不得相同、套算一次、就高不就低）。点选暗牌、明吃/明碰/明暗杠与和牌张，实时区分绿色有效番与红色「被排除项」，花牌严格不计入 8 番起和门槛。',
      noscript: '请启用浏览器 JavaScript 以使用互动国标麻将 81 番算番器。',
      rulesTitle: '世界麻将组织（WMO / EMA）国标算番五大原则速查',
      rulesCols: ['计分原则', '核心判定规则与常见误区'],
      rulesRows: [
        ['1. 不重复原则', '凡已在某高番种中必然包含的低番种一律不再重复计分（例如清一色不计无字、断幺不计无字、七对不计门前清与单调将）。本算番器会在红色排除框逐条列出原因。'],
        ['2. 不拆移原则', '确定一种牌型拆法后，不得将已经成组的牌拆开重新组合去凑另一项番种。'],
        ['3. 不得相同原则', '凡已组合过某一番种的牌，不能再以完全相同的牌组重复计入同一番种。'],
        ['4. 套算一次原则', '已与其他牌组套算过的面子，最多只能再与尚未组合的牌组套算一次（例如清龙 123/456/789m 搭配 123p 可计 1 次喜相逢，但不可在清龙内部再拆连六）。'],
        ['5. 就高不就低 & 8 番起和', '同一手牌存在多种合法拆法时，自动取总番数最高的一套；且基础有效番必须 ≥ 8 番方可和牌，花牌仅在达标后额外加分。']
      ],
      faqTitle: '国标麻将 81 番算番器常见问题',
      faqs: [
        ['花牌可以算进国标麻将 8 番起和门槛吗？', '绝对不可以！根据 WMO/EMA 官方竞赛规则，手牌基础番数必须至少达到 8 番才能合法和牌（如 7 番 + 2 张花牌仍算不足 8 番诈和）；只有基础番 ≥ 8 番后，每张花牌才额外加 +1 分。'],
        ['为什么我的手牌明明满足「无字」，算番器却标红排除了？', '因为触发了「不重复原则」。例如你已经计入了清一色（24 番）或断幺（2 番），这两种牌型本身就必然不含字牌，所以不能再重复计 1 番无字。算番器会用红框明确说明是被哪一项排除的。'],
        ['国标麻将 8 番底分结算（自摸 vs 点炮）是怎么算的？', '官方竞赛采用底分 8 分制：点炮和牌时，点炮者付「番数 + 8」，其余两家各付底分 8；自摸和牌时，其余三家每人各付「番数 + 8」。算番器下方会自动算出三家应付明细。'],
        ['算好的争议牌可以发给牌友复核吗？', '可以！点击结果区「复制验牌分享链接」，好友打开 URL 即可 100% 还原相同的手牌、副露、和牌张、圈门风、花牌与完整红绿算番明细。']
      ],
      ctaQuiz: '去国标算番挑战测测眼力 →',
      ctaGuide: '查看全部 81 番图文速查表 →',
      ctaTable: '去免费国标 MCR 牌桌实战 →',
      bannerTitle: '验完牌还想练手速与眼力？挑战今日国标算番 5 题！',
      bannerDesc: '每天 5 道由同一套 81 番引擎实时验题的算番挑战，专治不重复陷阱与 6–7 番诈和。'
    },
    tw: {
      crumb: '國標 81 番算番器',
      title: '國標麻將算番器（81番全量自動計分與不重複校驗）｜雀步',
      desc: '免費線上中國國標麻將（MCR / EMA）81 番自動算番器，免登入免下載：支援吃碰槓副露、指定和牌張、五原則不重複排除明細、8 番起和與詐和校驗及一鍵分享驗牌。',
      keywords: '國標麻將算番器,國標81番計算器,MCR算番器,不重複原則,8番起和',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · 81-FAN CALCULATOR',
      h1: '中國國標麻將（MCR）全量 81 番自動算番器',
      lead: '內建世界麻將組織（WMO / EMA）完整 81 番引擎與五項計分原則（不重複、不拆移、不得相同、套算一次、就高不就低）。點選暗牌、明吃/明碰/明暗槓與和牌張，即時區分綠色有效番與紅色「被排除項」，花牌嚴格不計入 8 番起和門檻。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動國標麻將 81 番算番器。',
      rulesTitle: '世界麻將組織（WMO / EMA）國標算番五大原則速查',
      rulesCols: ['計分原則', '核心判定規則與常見誤區'],
      rulesRows: [
        ['1. 不重複原則', '凡已在某高番種中必然包含的低番種一律不再重複計分（例如清一色不計無字、斷么不計無字、七對不計門前清與單調將）。'],
        ['2. 不拆移原則', '確定一種牌型拆法後，不得將已成組的牌拆開重組去湊另一番種。'],
        ['3. 不得相同原則', '已組合過某番種的牌不可再以完全相同組合重複計分。'],
        ['4. 套算一次原則', '已與其他牌組套算過的面子，最多只能再與未組合的牌組套算一次。'],
        ['5. 就高不就低 & 8 番起和', '多種合法拆法自動取最高分；基礎有效番必須 ≥ 8 番方可和牌，花牌僅於達標後加分。']
      ],
      faqTitle: '國標麻將 81 番算番器常見問題',
      faqs: [
        ['花牌可以算進國標麻將 8 番起和門檻嗎？', '絕對不可以！基礎番數必須至少達到 8 番才能合法和牌，達標後每張花牌再額外加 +1 分。'],
        ['為什麼滿足「無字」卻被標紅排除？', '觸發了「不重複原則」（例如清一色或斷么本身必無字），算番器會於紅框標明排除原因。'],
        ['國標底分 8 分制如何結算？', '點炮時點炮者付「番數 + 8」，另兩家各付 8；自摸時三家各付「番數 + 8」。'],
        ['可以把爭議牌局連結分享給牌友覆核嗎？', '點擊「複製驗牌分享連結」即可產生帶參數連結，打開即 100% 還原完整牌面與紅綠算番明細。']
      ],
      ctaQuiz: '去國標算番挑戰測測眼力 →',
      ctaGuide: '查看全部 81 番圖文速查表 →',
      ctaTable: '去免費國標 MCR 牌桌實戰 →',
      bannerTitle: '驗完牌想練眼力？挑戰今日國標算番 5 題！',
      bannerDesc: '每天 5 道由同一套 81 番引擎即時驗題的算番挑戰，專治不重複陷阱與詐和。'
    },
    en: {
      crumb: 'MCR 81-Fan Calculator',
      title: 'MCR Mahjong Fan Calculator – Free Online 81-Fan Scorer (No Login)',
      desc: 'Free online Chinese Official (MCR / EMA) Mahjong fan calculator with no sign-up: full 81-fan engine, non-repetition exclusion breakdown & 8-pt minimum check.',
      keywords: 'mcr mahjong fan calculator, chinese official mahjong calculator, ema mahjong scoring calculator, mcr 81 fans calculator, mahjong 8 point minimum check',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR / EMA) · 81-FAN CALCULATOR',
      h1: 'Chinese Official Mahjong (MCR) 81-Fan Calculator',
      lead: 'Score any Chinese Official / EMA Mahjong hand in seconds with zero sign-up. Powered by a complete 81-fan WMO Five-Principles engine that separates green valid fans from red Non-Repetition & Once-Only exclusions, enforces the 8-point minimum (excluding bonus flowers), and generates shareable verification URLs.',
      noscript: 'Enable JavaScript in your browser to use the interactive MCR 81-Fan Calculator.',
      rulesTitle: 'The 5 Official WMO / EMA MCR Scoring Principles',
      rulesCols: ['Principle', 'How the Engine Enforces It'],
      rulesRows: [
        ['1. Non-Repetition', 'Lower fans inherently implied by a higher pattern are never double-counted (e.g., Full Flush excludes No Honors; Seven Pairs excludes Concealed Hand & Single Wait). All excluded fans appear in the red alert panel.'],
        ['2. No Rearrangement', 'Once tiles are grouped into a winning decomposition, you cannot rearrange them mid-calculation to double-claim another pattern.'],
        ['3. No Identical Reuse', 'A set of tiles already scored for a pattern cannot be reused identically to score the same pattern again.'],
        ['4. Once-Only Combination', 'A meld already paired in one relational fan may combine at most once more with an unused meld—enforced via exact maximum-weight spanning hyperforest optimization.'],
        ['5. Highest Score & 8-Pt Minimum', 'When multiple legal decompositions exist, the calculator automatically picks the highest-scoring layout. Base patterns must total at least 8 points before bonus Flower tiles (+1 pt each) are added.']
      ],
      faqTitle: 'MCR Mahjong Fan Calculator FAQ',
      faqs: [
        ['Do Flower tiles count toward the 8-point minimum in MCR Mahjong?', 'No. Under official WMO and EMA Mahjong Competition Rules, your hand must reach at least 8 points from base scoring patterns alone. Flower tiles add +1 point each only after the 8-point threshold is met.'],
        ['Why does the calculator show excluded fans in a red box?', 'MCR’s Non-Repetition and Once-Only principles are the #1 source of scoring disputes. Displaying every implied or once-only excluded fan alongside the exact higher pattern that overrides it lets you audit table rulings instantly.'],
        ['How does official MCR Base-8 settlement work?', 'On a Self-Drawn win (Zimo), each of the 3 opponents pays (Total Points + 8). On a Discard win, the discarder pays (Total Points + 8) while the other two players each pay the 8-point base.'],
        ['Can I share a disputed MCR hand with my club or EMA referee?', 'Yes—click "Copy Verification Link" to generate a compact URL encoding the exact concealed hand, melds, winning tile, winds, flowers, and special win flags.']
      ],
      ctaQuiz: 'Test Your Scoring in MCR Daily 5 Quiz →',
      ctaGuide: 'Browse All 81 MCR Patterns Chart →',
      ctaTable: 'Play Free 4-Player MCR Table →',
      bannerTitle: 'Ready to Test Your 81-Fan Scoring Speed?',
      bannerDesc: 'Try our MCR Daily 5 & Unlimited Quiz—100% live-verified by the exact same 81-fan engine.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('mcr-mahjong-81-fans', lang, rootRel)}">${esc(c.ctaGuide)}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-fan-quiz', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-fan-quiz').nav, lang))}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'tools/mcr-efficiency-trainer').nav, lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="mcr-calc" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.rulesTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.rulesCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>${c.rulesRows.map(row => `<tr><td><strong>${esc(row[0])}</strong></td><td>${esc(row[1])}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${relHref('tools/mcr-fan-quiz', lang, rootRel)}">${esc(c.ctaQuiz)}</a>
        <a class="btn alt" href="${appHref(lang, 'play/mcr', rootRel)}">${esc(c.ctaTable)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/mcr-fan-calculator', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/mcr-fan-calculator', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/mcr-fan-calculator',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['meld.js', 'tile-art.js', 'tile-utils.js', 'course/hk-rules.js', 'course/mcr-fans.js', 'course/mcr-score.js', 'tools/mcr-fan-calculator.js']
  });
}

function buildMCRFanQuizPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '国标算番挑战 & 每日 5 题',
      title: '国标麻将算番训练 & 每日 5 题（含不重复与诈和陷阱）｜雀步',
      desc: '免费国标麻将（MCR / EMA）81 番算番挑战：全球同步 UTC 每日 5 题 + 无限刷题（基础/不重复/地狱诈和）、速算与点选番种双模式、错题本与红绿排除复盘。免登录即练。',
      keywords: '国标麻将算番练习,国标81番题库,MCR算番测试,国标麻将每日5题,国标诈和陷阱',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · SCORING QUIZ & DAILY 5',
      h1: '国标麻将 81 番算番挑战 & 每日 5 题',
      lead: '想在国标赛场或雀庄里 3 秒报出准确番数？本训练器所有题目均由全量 81 番五原则引擎实时出题校验（零错题），内置全球同步 UTC 每日 5 题、三大难度无限练习、6–7 番诈和陷阱、自动错题本，以及一键导出 Wordle 战绩与海报。',
      noscript: '请启用浏览器 JavaScript 以使用互动国标麻将 81 番算番挑战。',
      tiersTitle: '三大训练梯度与双答题模式说明',
      tiersCols: ['梯度 / 模式', '训练重点'],
      tiersRows: [
        ['🟢 入门必会（高频 8+ 番）', '花龙、清龙、七对、混一色、三色三步高、五门齐、碰碰和等 80% 实战高频起和牌型。'],
        ['🟡 不重复进阶（排除陷阱）', '专攻清一色不计无字、七对不计门清、一色三同顺、组合龙与双暗杠等常见多算误区。'],
        ['🔴 地狱级（6–7 番诈和 & 套算一次）', '包含 7 番 + 花牌假够番、无番和（8 番）、抢杠和不计绝张及套算一次边界案例。'],
        ['⚡ 模式 A 速算 / 🧩 模式 B 精确点番', '新手可用速算模式快练总番 + 合法/诈和判断；进阶玩家切换点选番种，逐一勾选每一个有效番。']
      ],
      faqTitle: '国标麻将算番挑战常见问题',
      faqs: [
        ['每日 5 题什么时候刷新？全球玩家拿到的题目一样吗？', '每日 5 题按 UTC 零点自动刷新，使用确定性算法生成，全球玩家同一天做到完全相同的 5 道题（含基础、不重复与诈和梯队），答完可分享无剧透 Emoji 战绩。'],
        ['答错的题目会自动保存吗？', '会的。所有未全对的题目都会自动加入浏览器本地「错题本」（无需注册账号），随时点开错题本反复刷到熟练为止，也可点击「去算番器拆解」自由改牌实验。'],
        ['如何只练习某一个特定番种（例如花龙或组合龙）？', '在「国标 81 番图解表」任意番种卡片底部点击「练包含此番的算番题」，或在网址后加上 ?fan=39（1–81 任意编号）即可直达定向专练包！']
      ],
      ctaCalc: '去 81 番算番器自由验牌 →',
      ctaEff: '去凑 8 番何切训练器 →',
      ctaGuide: '查国标 81 番图解表 →',
      bannerTitle: '算番练熟了？接下来练开局「如何快速凑出 8 番」！',
      bannerDesc: '试试国标凑 8 番何切训练器，识别低番死手陷阱，并支持 5 巡续摸演练。'
    },
    tw: {
      crumb: '國標算番挑戰 & 每日 5 題',
      title: '國標麻將算番訓練 & 每日 5 題（含不重複與詐和陷阱）｜雀步',
      desc: '免費國標麻將（MCR / EMA）81 番算番挑戰：全球同步 UTC 每日 5 題 + 無限刷題（基礎/不重複/地獄詐和）、速算與點選番種雙模式、錯題本與紅綠排除覆盤。免登入即練。',
      keywords: '國標麻將算番練習,國標81番題庫,MCR算番測試,國標麻將每日5題',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · SCORING QUIZ & DAILY 5',
      h1: '國標麻將 81 番算番挑戰 & 每日 5 題',
      lead: '想在國標牌桌 3 秒精準報番？本訓練器全數題目皆由 81 番五原則引擎即時校驗，提供全球同步 UTC 每日 5 題、三大難度無限練習、6–7 番詐和陷阱與自動錯題本。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動國標麻將算番挑戰。',
      tiersTitle: '三大訓練梯度與雙答題模式說明',
      tiersCols: ['梯度 / 模式', '訓練重點'],
      tiersRows: [
        ['🟢 入門必會（高頻 8+ 番）', '花龍、清龍、七對、混一色、三色三步高、五門齊與碰碰和等高頻起和牌型。'],
        ['🟡 不重複進階（排除陷阱）', '專攻清一色不計無字、七對不計門清、組合龍與雙暗槓等常見多算誤區。'],
        ['🔴 地獄級（6–7 番詐和 & 套算一次）', '包含 7 番 + 花牌假夠番、無番和、搶槓和不計絕張及套算一次邊界判例。'],
        ['⚡ 模式 A 速算 / 🧩 模式 B 精確點番', '支援快速填總分 + 合法/詐和判斷，或精確逐一點選所有有效番種。']
      ],
      faqTitle: '國標麻將算番挑戰常見問題',
      faqs: [
        ['每日 5 題什麼時候刷新？', '按 UTC 零點自動刷新，全球玩家同日做到完全相同的 5 題，答完可分享無劇透 Emoji 戰績卡片。'],
        ['答錯的題目會保留嗎？', '會自動加入本地錯題本（免註冊），隨時可重複複習或一鍵跳轉算番器自由改牌驗證。'],
        ['可以只針對單一番種專項練習嗎？', '可從國標 81 番圖解表點擊「練包含此番的算番題」，或以 ?fan=編號 直達專項練習包。']
      ],
      ctaCalc: '去 81 番算番器自由驗牌 →',
      ctaEff: '去湊 8 番何切訓練器 →',
      ctaGuide: '查國標 81 番圖解表 →',
      bannerTitle: '算番熟練了？接著練開局「怎麼快速湊出 8 番」！',
      bannerDesc: '試試國標湊 8 番何切訓練器，避開低番死手陷阱並體驗 5 巡續摸。'
    },
    en: {
      crumb: 'MCR Scoring Quiz & Daily 5',
      title: 'MCR Mahjong Scoring Quiz & Daily 5 – Free Unlimited Practice',
      desc: 'Master Chinese Official (MCR / EMA) 81-fan scoring with Daily 5 challenges, Unlimited Practice, 6–7 pt trap hands & red/green exclusion breakdowns. No login.',
      keywords: 'mcr mahjong scoring quiz, chinese official mahjong quiz, ema mahjong scoring practice, mcr 81 fan test, mahjong daily 5 mcr',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR / EMA) · SCORING QUIZ & DAILY 5',
      h1: 'MCR Mahjong 81-Fan Scoring Quiz & Daily 5',
      lead: 'Train rapid, tournament-accurate MCR / EMA hand scoring with zero sign-up. Every single hand is adjudicated live by our full 81-fan Five-Principles engine—featuring a global UTC Daily 5 pack, Unlimited Practice across 3 tiers (including 6–7 pt false-win traps), dual answer modes, and an automatic local Mistake Book.',
      noscript: 'Enable JavaScript in your browser to use the interactive MCR Mahjong Scoring Quiz.',
      tiersTitle: '3 Difficulty Tiers & Dual Answer Modes',
      tiersCols: ['Tier / Mode', 'What You Train'],
      tiersRows: [
        ['🟢 Starter (High-Frequency 8+ Pts)', 'Mixed Straight, Pure Straight, Seven Pairs, Half Flush, All Types, All Pungs, and Mixed Shifted Chows.'],
        ['🟡 Non-Repetition Traps', 'Master implied exclusions such as Full Flush excluding No Honors, Seven Pairs excluding Concealed Hand, and Knitted Straight interactions.'],
        ['🔴 Hell Tier (6–7 Pt Fraud & Once-Only)', 'Spot illegal 7-pt + Flowers hands, Chicken Hand (8 pts), Robbing the Kong excluding Last Tile, and Once-Only meld constraints.'],
        ['⚡ Fast Score vs 🧩 Exact Fan Picker', 'Use Fast Score for rapid points + Legal/False-Win reflexes, or switch to Exact Fan Picker to select every valid pattern by name.']
      ],
      faqTitle: 'MCR Scoring Quiz & Daily 5 FAQ',
      faqs: [
        ['When does the MCR Daily 5 reset and does everyone get the same hands?', 'The Daily 5 resets at 00:00 UTC every day using a deterministic seed, so players worldwide solve the exact same 5-hand pack and can share spoiler-free Emoji grids or PNG scorecards.'],
        ['How does the Mistake Book work without an account?', 'Any question you miss or score close on is saved automatically in your browser’s local storage under the Mistake Book tab. You can drill missed hands anytime or open any hand directly in the 81-Fan Calculator.'],
        ['Can I drill a single specific MCR fan like Mixed Straight or Knitted Straight?', 'Yes! Click "Practice this fan →" on any of the 81 cards in our MCR 81-Fan Guide (or append ?fan=1..81 to this URL) to launch a targeted pack containing that exact pattern.']
      ],
      ctaCalc: 'Open MCR 81-Fan Calculator →',
      ctaEff: 'Train 8-Pt Discards (WWYD) →',
      ctaGuide: 'Browse All 81 MCR Patterns →',
      bannerTitle: 'Now Build 8-Point Hands From Turn 1!',
      bannerDesc: 'Pair your scoring instincts with our MCR 8-Fan Efficiency Trainer and spot low-fan dead-hand traps early.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(c.ctaCalc)}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(c.ctaEff)}</a>
        <span>·</span>
        <a href="${relHref('mcr-mahjong-81-fans', lang, rootRel)}">${esc(c.ctaGuide)}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="mcr-quiz" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.tiersTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.tiersCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>${c.tiersRows.map(row => `<tr><td><strong>${esc(row[0])}</strong></td><td>${esc(row[1])}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${relHref('tools/mcr-efficiency-trainer', lang, rootRel)}">${esc(c.ctaEff)}</a>
        <a class="btn alt" href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(c.ctaCalc)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/mcr-fan-quiz', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/mcr-fan-quiz', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/mcr-fan-quiz',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['meld.js', 'tile-art.js', 'tile-utils.js', 'course/hk-rules.js', 'course/mcr-fans.js', 'course/fan-examples-data.js', 'course/mcr-score.js', 'tools/mcr-fan-quiz.js']
  });
}

function buildMCREfficiencyTrainerPage(lang) {
  const depth = (lang === 'zh' ? 0 : 1) + 2;
  const rootRel = '../'.repeat(depth);
  const ui = SITE_UI[lang];
  const c = {
    zh: {
      crumb: '国标凑 8 番何切训练器',
      title: '国标麻将凑 8 番何切与做牌效率训练器（低番死手预警）｜雀步',
      desc: '免费国标麻将（MCR / EMA）起手定型与凑 8 番何切训练器：覆盖花龙、组合龙、五门齐、清龙、七对、三色三步高等路线，对比纯速度与 8 番效率，附死手预警与 5 巡续摸模拟。',
      keywords: '国标麻将何切,国标麻将怎么凑8番,MCR做牌训练,花龙五门齐组合龙,国标牌效训练器',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · 8-FAN WWYD & EFFICIENCY TRAINER',
      h1: '国标麻将凑 8 番何切与做牌效率训练器',
      lead: '打国标麻将最大的痛点不是听不了牌，而是「听牌了却只有 3–5 番成为死手」。本训练器同时计算常规纯向听与 10+ 条国标 8 番主力路线（花龙 / 组合龙 / 清龙 / 五门齐 / 混一色 / 七对 / 三色三步高 / 碰碰和），自动标出「⚠️ 低番陷阱 / 易死手」切牌，并支持连续 5 巡续摸演练。',
      noscript: '请启用浏览器 JavaScript 以使用互动国标麻将凑 8 番何切训练器。',
      routesTitle: '国标麻将开局 8 番主力路线判断速查',
      routesCols: ['主力路线', '核心特征', '典型起和方案'],
      routesRows: [
        ['花龙（8 番）', '三门各占 123 / 456 / 789 中一段，已有 6+ 张骨架', '单靠花龙即满 8 番，允许吃碰提速'],
        ['组合龙（12 番）', '三门分散出现 147 / 258 / 369 累计 ≥ 7 张', '12 番直接起和，切忌误拆看似孤张的 147/258/369'],
        ['五门齐（6+ 复合）', '万、筒、条 + 风牌对 + 箭牌对全部出现', '五门齐（6）+ 箭刻/圈门风/门清（2）轻松达标'],
        ['混一色 / 清龙 / 七对', '单花色 ≥ 8 张，或同花色 1–9 缺 ≤ 2 张，或对子 ≥ 4 组', '果断清空异色中张噪音，避免速度与番数两头落空']
      ],
      faqTitle: '国标凑 8 番何切训练器常见问题',
      faqs: [
        ['为什么有时候纯向听最快的切牌会被标红「⚠️ 低番陷阱 / 易死手」？', '国标麻将实行 8 番起和。若某张切牌虽然保留了最多两面搭子，却破坏了花龙、组合龙或五门齐的骨架，导致距离任何 8 番主线反而慢了 2 向听以上，实战中极易打成无番死手。'],
        ['「继续摸下一张（第 2–5 巡）」是怎么模拟的？', '点击续摸后，训练器会从本局剩余真实 136 张牌墙中随机发一张新牌进手，你可以连续演练 3–5 巡切牌，亲眼验证自己的大局路线是否顺利进入 8 番听牌！'],
        ['除了 12 副精选教学局，能随机发新牌练习吗？', '可以！点击顶栏「🎲 随机发一副多路线手牌」，引擎会自动从完整牌墙抽选至少包含 2 条竞争 8 番路线的实战起手，无限免费练习。']
      ],
      ctaCalc: '打开国标 81 番算番器 →',
      ctaQuiz: '挑战国标算番每日 5 题 →',
      ctaTable: '去免费国标 MCR 牌桌实战 →',
      bannerTitle: '定型思路清晰了？立刻去 4 人国标牌桌实战验证！',
      bannerDesc: '免下载免注册，内置同源 AI 8 番目标路线教练与 81 番自动裁定。'
    },
    tw: {
      crumb: '國標湊 8 番何切訓練器',
      title: '國標麻將湊 8 番何切與做牌效率訓練器（低番死手預警）｜雀步',
      desc: '免費國標麻將（MCR / EMA）起手定型與湊 8 番何切訓練器：涵蓋花龍、組合龍、五門齊、清龍、七對與三色三步高，對比純速度與 8 番效率，附死手預警與 5 巡續摸。',
      keywords: '國標麻將何切,國標麻將怎麼湊8番,MCR做牌訓練,花龍五門齊組合龍',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR) · 8-FAN WWYD & EFFICIENCY TRAINER',
      h1: '國標麻將湊 8 番何切與做牌效率訓練器',
      lead: '打國標最怕「聽牌卻不足 8 番變成死手」。本訓練器同步計算常規純向聽與 10+ 條國標 8 番主力路線，自動標出「⚠️ 低番陷阱 / 易死手」切牌，並支援連續 5 巡續摸演練。',
      noscript: '請啟用瀏覽器 JavaScript 以使用互動國標湊 8 番何切訓練器。',
      routesTitle: '國標麻將開局 8 番主力路線判斷速查',
      routesCols: ['主力路線', '核心特徵', '典型起和方案'],
      routesRows: [
        ['花龍（8 番）', '三門各占 123 / 456 / 789 中一段，已有 6+ 張骨架', '單靠花龍即滿 8 番，吃碰自由提速'],
        ['組合龍（12 番）', '三門分散出現 147 / 258 / 369 累計 ≥ 7 張', '12 番直接起和，切忌誤拆看似孤張的骨幹牌'],
        ['五門齊（6+ 複合）', '萬、筒、條 + 風牌對 + 箭牌對全部出現', '五門齊（6）+ 箭刻/門清（2）穩過 8 番'],
        ['混一色 / 清龍 / 七對', '單花色 ≥ 8 張，或同花色 1–9 缺 ≤ 2 張，或對子 ≥ 4 組', '果斷清掉異色雜張，避免速度與番數兩頭空']
      ],
      faqTitle: '國標湊 8 番何切訓練器常見問題',
      faqs: [
        ['為什麼純向聽最快的切牌會被標記為「低番陷阱」？', '若為了純速度而拆掉花龍、組合龍或五門齊的關鍵牌，會讓 8 番主線倒退，實戰中極易落入無番死手。'],
        ['5 巡續摸演練如何運作？', '從本局剩餘真實 136 張牌牆持續發牌，讓你體驗連續 5 巡決策並觀察路線向聽推進。'],
        ['支援無限隨機發牌練習嗎？', '點擊頂欄「隨機發一副多路線手牌」即可自動抽取含 2 條以上競爭路線的新手牌無限練習。']
      ],
      ctaCalc: '開啟國標 81 番算番器 →',
      ctaQuiz: '挑戰國標算番每日 5 題 →',
      ctaTable: '去免費國標 MCR 牌桌實戰 →',
      bannerTitle: '定型思路清晰了？立即上 4 人國標牌桌實戰驗證！',
      bannerDesc: '免下載免註冊，內建同源 AI 8 番目標路線教練與 81 番自動裁定。'
    },
    en: {
      crumb: 'MCR 8-Fan Efficiency Trainer',
      title: 'MCR Mahjong WWYD & 8-Fan Efficiency Trainer – Free Online',
      desc: 'Practice MCR Mahjong opening discards & 8-point route building (Mixed Straight, All Types, Knitted, Seven Pairs) with dead-hand trap warnings. Free, no login.',
      keywords: 'mcr mahjong wwyd, mcr mahjong efficiency trainer, chinese official mahjong strategy, how to reach 8 points mcr, mahjong knitted straight trainer',
      eyebrow: 'CHINESE OFFICIAL MAHJONG (MCR / EMA) · 8-FAN WWYD TRAINER',
      h1: 'MCR Mahjong WWYD & 8-Point Efficiency Trainer',
      lead: 'In Chinese Official Mahjong (MCR), raw tile-efficiency speed alone can lead straight into an illegal 4-point dead hand. Click a discard on 14-tile opening hands to compare Raw Speed vs 8-Point Route Efficiency across Mixed Straight, Knitted Straight, Pure Straight, All Types, Half Flush, and Seven Pairs—with Low-Fan Dead-Hand warnings and 5-turn follow-up draws.',
      noscript: 'Enable JavaScript in your browser to use the interactive MCR 8-Fan Efficiency Trainer.',
      routesTitle: 'MCR Turn-1 8-Point Route Decision Cheat Sheet',
      routesCols: ['8-Pt Route', 'Opening Signal', 'Why It Works'],
      routesRows: [
        ['Mixed Straight (8 pts)', '6+ tiles already fitting 123a + 456b + 789c across 3 suits', 'Hits 8 points outright—call Chows freely to race into Tenpai'],
        ['Knitted Straight (12 pts)', '7+ tiles across 147a + 258b + 369c', 'Hidden 12-point highway that standard instincts accidentally discard'],
        ['All Types (6 + 2+)', 'All 5 categories (m, p, s, Wind, Dragon) live early', 'Pairs with a Dragon/Wind Pung or Concealed Hand to rescue scattered deals'],
        ['Half Flush / Pure Straight / Seven Pairs', '8+ tiles in one suit, 7+ of 1–9 in one suit, or 4+ pairs', 'Clear off-suit middle floaters early so speed and points align']
      ],
      faqTitle: 'MCR 8-Fan Efficiency Trainer FAQ',
      faqs: [
        ['Why does a fast raw-shanten discard trigger a "Low-Fan Dead-Hand Trap" warning?', 'Because MCR enforces a strict 8-point minimum! A discard that keeps generic two-sided shapes while breaking your Mixed Straight, Knitted Straight, or All Types skeleton often falls 2+ shanten behind any legal 8-point win.'],
        ['How does the 3–5 turn follow-up draw simulation work?', 'After comparing your Turn-1 cut against the Top 3 recommendations, click "Draw Next Tile" to pull real tiles from the remaining 136-tile MCR wall for up to 5 turns and watch your 8-point route advance toward Tenpai.'],
        ['Can I practice unlimited random MCR hands beyond the 12 curated drills?', 'Yes—click "Deal Random Multi-Route Hand" to generate fresh 14-tile hands filtered for at least two competing 8-point routes, completely free with no login.']
      ],
      ctaCalc: 'Open MCR 81-Fan Calculator →',
      ctaQuiz: 'Try MCR Scoring Quiz & Daily 5 →',
      ctaTable: 'Play Free 4-Player MCR Table →',
      bannerTitle: 'Put Your 8-Point Route Instincts to Work at a Live Table!',
      bannerDesc: 'Play 3–5 minute 4-player MCR hands vs AI with live target-route coaching and zero sign-up.'
    }
  }[lang];

  const bodyHtml = `
    ${breadcrumbHtml(lang, rootRel, c.crumb)}
    <section class="sp-hero">
      <div class="eyebrow">${esc(c.eyebrow)}</div>
      <h1>${esc(c.h1)}</h1>
      <p class="sp-lead">${esc(c.lead)}</p>
      <div class="sp-inline-links">
        <a href="${relHref('tools/mcr-fan-calculator', lang, rootRel)}">${esc(c.ctaCalc)}</a>
        <span>·</span>
        <a href="${relHref('tools/mcr-fan-quiz', lang, rootRel)}">${esc(c.ctaQuiz)}</a>
        <span>·</span>
        <a href="${relHref('mcr-mahjong-81-fans', lang, rootRel)}">${esc(pick(TOPICS.find(t => t.slug === 'mcr-mahjong-81-fans').nav, lang))}</a>
      </div>
    </section>
    <section class="sp-sec">
      <div id="toolRoot" data-tool="mcr-eff" data-lang="${lang}" data-root-rel="${rootRel}">
        <noscript><p class="noscript-banner">${esc(c.noscript)}</p></noscript>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.routesTitle)}</h2>
      <div class="sp-quick-table-wrap">
        <table class="sp-quick-table">
          <thead><tr>${c.routesCols.map(col => `<th>${esc(col)}</th>`).join('')}</tr></thead>
          <tbody>${c.routesRows.map(row => `<tr><td><strong>${esc(row[0])}</strong></td><td>${esc(row[1])}</td><td>${esc(row[2])}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>
    <section class="sp-sec">
      <h2>${esc(c.faqTitle)}</h2>
      <div class="seo-faq">
        ${c.faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </section>
    <section class="sp-banner">
      <div><h2>${esc(c.bannerTitle)}</h2><p>${esc(c.bannerDesc)}</p></div>
      <div class="sp-cta-row">
        <a class="btn" href="${appHref(lang, 'play/mcr', rootRel)}">${esc(c.ctaTable)}</a>
        <a class="btn alt" href="${relHref('tools/mcr-fan-quiz', lang, rootRel)}">${esc(c.ctaQuiz)}</a>
      </div>
    </section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd('tools/mcr-efficiency-trainer', lang, c.crumb),
      {
        '@type': 'WebApplication',
        name: c.crumb,
        url: absUrl('tools/mcr-efficiency-trainer', lang),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser)',
        inLanguage: ui.htmlLang,
        image: ogImageFor(lang).url,
        description: c.desc,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }
    ]
  };

  return wrapPage({
    slug: 'tools/mcr-efficiency-trainer',
    lang,
    title: c.title,
    desc: c.desc,
    keywords: c.keywords,
    jsonLd,
    bodyHtml,
    extraStyles: ['tools/tools.css'],
    extraScripts: ['tile-art.js', 'tile-utils.js', 'playground/efficiency.js', 'tools/mcr-efficiency-trainer.js']
  });
}

const BUILDERS = {
  guide: buildGuidePage,
  'daily-mahjong-puzzle': buildDailyPuzzlePage,
  'hong-kong-mahjong': buildHKPage,
  'mcr-mahjong-81-fans': buildMCRPage,
  'sichuan-mahjong': buildSichuanPage,
  'american-mahjong': buildAmericanPage,
  'mahjong-tiles': buildTilesPage,
  play: buildPlayPage,
  'tools/wait-calculator': buildWaitCalculatorPage,
  'tools/hk-faan-calculator': buildHKFaanCalculatorPage,
  'tools/weekend-table': buildWeekendTablePage,
  'tools/sichuan-fan-calculator': buildSichuanFanCalculatorPage,
  'tools/american-charleston-trainer': buildAmericanTrainerPage,
  'tools/mcr-fan-calculator': buildMCRFanCalculatorPage,
  'tools/mcr-fan-quiz': buildMCRFanQuizPage,
  'tools/mcr-efficiency-trainer': buildMCREfficiencyTrainerPage
};

function writeOut(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function buildAll() {
  const sitemapEntries = [
    { loc: `${ORIGIN}/`, priority: '1.0' }
  ];
  let generatedCount = 0;

  // 1. Localized Homepages (/tw/ and /en/)
  for (const lang of ['tw', 'en']) {
    const html = buildLocalizedHome(lang);
    writeOut(`${lang}/index.html`, html);
    sitemapEntries.push({ loc: absUrl('', lang), priority: '1.0' });
    generatedCount++;
  }

  // 2. 7 Topic Pages x 3 Languages (21 pages)
  for (const tp of TOPICS) {
    const fn = BUILDERS[tp.slug];
    for (const lang of ['zh', 'tw', 'en']) {
      const html = fn(lang);
      const outPath = lang === 'zh' ? `${tp.slug}/index.html` : `${lang}/${tp.slug}/index.html`;
      writeOut(outPath, html);
      sitemapEntries.push({ loc: absUrl(tp.slug, lang), priority: tp.priority });
      generatedCount++;
    }
  }

  // 3. Generate sitemap.xml (24 URLs total)
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map(u => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  writeOut('sitemap.xml', sitemap);

  console.log(`Generated ${generatedCount} static SEO landing pages + updated sitemap.xml (${sitemapEntries.length} total indexable URLs).`);
}

if (require.main === module) {
  buildAll();
}

module.exports = { buildAll, TOPICS, urlPath, absUrl };
