'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://mahjongsteps.com';

// 1. Parse sitemap.xml and validate 51 indexable URLs
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(locs.length, 51, `sitemap.xml must list exactly 51 URLs (found ${locs.length})`);
const locSet = new Set(locs);
assert.equal(locSet.size, 51, 'All sitemap URLs must be unique');

function urlToFile(url) {
  assert.ok(url.startsWith(ORIGIN + '/'), `Sitemap URL must start with ${ORIGIN}/: ${url}`);
  const rel = url.slice(ORIGIN.length + 1);
  return path.join(ROOT, rel, 'index.html');
}

// 2. Audit every single one of the 42 pages
let checkedAssets = 0;
let checkedLinks = 0;
const seenTitles = new Set();
const seenDescs = new Set();
const decodeEnt = s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

for (const url of locs) {
  const file = urlToFile(url);
  assert.ok(fs.existsSync(file), `Missing HTML file for sitemap URL ${url}: ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  const pageDir = path.dirname(file);
  const relPath = path.relative(ROOT, file);

  // Canonical & 4-way hreflang
  assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `${relPath}: canonical must equal ${url}`);
  for (const hl of ['zh-Hans', 'zh-Hant', 'en', 'x-default']) {
    const m = html.match(new RegExp(`<link rel="alternate" hreflang="${hl}" href="([^"]+)">`));
    assert.ok(m, `${relPath}: missing hreflang="${hl}"`);
    assert.ok(locSet.has(m[1]), `${relPath}: hreflang="${hl}" target not in sitemap: ${m[1]}`);
  }

  // Core metadata + JSON-LD + uniqueness + OG/Twitter sync
  const titleM = html.match(/<title>([^<]{12,})<\/title>/);
  const descM = html.match(/<meta name="description" content="([^"]{40,})">/);
  assert.ok(titleM, `${relPath}: missing or too short <title>`);
  assert.ok(descM, `${relPath}: missing or too short description`);
  const decodedTitle = decodeEnt(titleM[1]);
  const decodedDesc = decodeEnt(descM[1]);
  assert.ok(!seenTitles.has(decodedTitle), `${relPath}: duplicate <title>: ${decodedTitle}`);
  assert.ok(!seenDescs.has(decodedDesc), `${relPath}: duplicate meta description: ${decodedDesc}`);
  seenTitles.add(decodedTitle);
  seenDescs.add(decodedDesc);
  assert.ok(html.includes(`property="og:title" content="${titleM[1]}"`), `${relPath}: og:title must match <title>`);
  assert.ok(html.includes(`property="og:description" content="${descM[1]}"`), `${relPath}: og:description must match meta description`);
  assert.ok(html.includes(`name="twitter:title" content="${titleM[1]}"`), `${relPath}: twitter:title must match <title>`);
  assert.ok(html.includes(`name="twitter:description" content="${descM[1]}"`), `${relPath}: twitter:description must match meta description`);
  assert.ok(html.includes('property="og:image"') && html.includes('name="twitter:card"'), `${relPath}: missing OG/Twitter tags`);
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, `${relPath}: missing JSON-LD`);
  const parsedLd = JSON.parse(ldMatch[1]);
  assert.ok(parsedLd['@context'] === 'https://schema.org', `${relPath}: invalid JSON-LD @context`);

  // V4 English Title (<= 68 chars) & Meta Description (<= 160 chars) strict SERP bounds
  if (url.startsWith(`${ORIGIN}/en/`)) {
    assert.ok(decodedTitle.length <= 68, `${relPath}: EN title exceeds 68 chars (${decodedTitle.length}): ${decodedTitle}`);
    assert.ok(decodedDesc.length <= 160, `${relPath}: EN meta description exceeds 160 chars (${decodedDesc.length}): ${decodedDesc}`);
  }

  // V4 Anti-Friction Trust Bar on all 3 homes + all 3 /play/ pages
  if (
    url === `${ORIGIN}/` || url === `${ORIGIN}/tw/` || url === `${ORIGIN}/en/` ||
    url === `${ORIGIN}/play/` || url === `${ORIGIN}/tw/play/` || url === `${ORIGIN}/en/play/`
  ) {
    assert.ok(html.includes('class="ms-trust-bar"') && (html.match(/class="ms-trust-chip"/g) || []).length === 5, `${relPath}: must render 5 anti-friction trust chips`);
  }

  // Verify every relative CSS/img asset & internal HTML link resolves on disk
  for (const [, src] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:https?:|mailto:|tel:|#|data:)/i.test(src)) continue;
    const clean = src.split('#')[0].split('?')[0];
    if (!clean) continue;
    const resolved = path.resolve(pageDir, clean);
    const exists = fs.existsSync(resolved) || fs.existsSync(path.join(resolved, 'index.html'));
    assert.ok(exists, `${relPath}: broken relative reference "${src}" -> ${resolved}`);
    if (clean.endsWith('.svg') || clean.endsWith('.css') || clean.endsWith('.png')) checkedAssets++;
    else checkedLinks++;
  }

  // Content completeness for topic hubs
  if (url.includes('/hong-kong-mahjong/')) {
    assert.equal((html.match(/class="sp-fan-card"/g) || []).length, 30, `${relPath}: must render all 30 HK faan cards`);
  }
  if (url.includes('/mcr-mahjong-81-fans/')) {
    assert.equal((html.match(/class="sp-fan-card"/g) || []).length, 81, `${relPath}: must render all 81 MCR fan cards`);
    assert.ok(html.includes('id="fan-1"') && html.includes('id="fan-81"'), `${relPath}: must render #fan-1..#fan-81 anchors`);
    assert.ok(html.includes('?fan=1') && html.includes('?fan=81'), `${relPath}: must render ?fan=1..81 drill deep links`);
    assert.ok(html.includes('id="non-rep-traps"') && html.includes('id="fast-8pt-templates"'), `${relPath}: must render Top 10 Traps & 6 Fast Templates sections`);
  }
  if (url.includes('/sichuan-mahjong/')) {
    assert.equal((html.match(/class="sp-fan-card"/g) || []).length, 9, `${relPath}: must render all 9 Sichuan pattern cards`);
  }
  if (url.includes('/american-mahjong/')) {
    assert.equal((html.match(/class="sp-fan-card"/g) || []).length, 5, `${relPath}: must render all 5 American pattern cards`);
    if (url.startsWith(`${ORIGIN}/en/`)) {
      assert.ok(html.includes('Free American Mah Jongg Online Alternative (No Sign-Up or Subscription)'), `${relPath}: missing V4 comparison section`);
      assert.ok(html.includes('ILoveMahj') && html.includes('Real Mah Jongg'), `${relPath}: comparison table must reference ILoveMahj & Real Mah Jongg objectively`);
      const faqNode = parsedLd['@graph'].find(x => x['@type'] === 'FAQPage');
      assert.ok(faqNode && Array.isArray(faqNode.mainEntity) && faqNode.mainEntity.length === 2, `${relPath}: must include 2-item FAQPage JSON-LD`);
    }
  }
  if (url.includes('/mahjong-tiles/')) {
    assert.equal((html.match(/class="sp-tile-fig"/g) || []).length, 43, `${relPath}: must render all 43 Mahjong tiles`);
    assert.ok(html.includes('window.print()'), `${relPath}: must include Print Tile Chart button`);
    for (const anchor of ['#suit-p', '#suit-s', '#suit-m', '#suit-winds', '#suit-dragons', '#suit-f', '#suit-j']) {
      assert.ok(html.includes(`href="${anchor}"`), `${relPath}: missing quick jump anchor ${anchor}`);
    }
    if (url.startsWith(`${ORIGIN}/en/`)) {
      assert.ok(html.includes('<title>All 144 Mahjong Tiles Chart: Names &amp; Numbers | Mahjong Steps</title>'), `${relPath}: EN tiles title must match V4 target`);
    }
  }
  if (url.includes('/daily-mahjong-puzzle/')) {
    assert.ok(html.includes('pk=([^&]+)') && html.includes('#daily'), `${relPath}: daily-mahjong-puzzle must include 0ms ?pk= redirect into SPA #daily`);
  }
  if (url.includes('/tools/wait-calculator/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="wait"'), `${relPath}: must mount wait calculator #toolRoot`);
    assert.ok(html.includes('playground/efficiency.js') && html.includes('tools/wait-calculator.js'), `${relPath}: must load efficiency & wait-calculator scripts`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/hk-faan-calculator/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="hk"'), `${relPath}: must mount HK faan calculator #toolRoot`);
    assert.ok(html.includes('playground/judges.js') && html.includes('tools/hk-faan-calculator.js'), `${relPath}: must load judges & hk-faan-calculator scripts`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/weekend-table/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="weekend"'), `${relPath}: must mount weekend table #toolRoot`);
    assert.ok(html.includes('tools/night-challenges.js') && html.includes('tools/qr-mini.js') && html.includes('tools/weekend-table.js'), `${relPath}: must load night-challenges, qr-mini & weekend-table scripts`);
    assert.ok(html.includes('location.search'), `${relPath}: language switcher must preserve query params`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/sichuan-fan-calculator/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="sichuan"'), `${relPath}: must mount Sichuan fan calculator #toolRoot`);
    assert.ok(html.includes('course/sichuan-score.js') && html.includes('tools/sichuan-fan-calculator.js'), `${relPath}: must load sichuan-score & sichuan-fan-calculator scripts`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/american-charleston-trainer/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="american"'), `${relPath}: must mount American trainer #toolRoot`);
    assert.ok(html.includes('tools/american-charleston-trainer.js'), `${relPath}: must load tools/american-charleston-trainer.js`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/mcr-fan-calculator/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="mcr-calc"'), `${relPath}: must mount MCR calculator #toolRoot`);
    assert.ok(html.includes('meld.js') && html.includes('course/mcr-score.js') && html.includes('tools/mcr-fan-calculator.js'), `${relPath}: must load meld, mcr-score & mcr-fan-calculator scripts`);
    assert.ok(parsedLd['@graph'].some(x => x['@type'] === 'WebApplication') && parsedLd['@graph'].some(x => x['@type'] === 'FAQPage'), `${relPath}: must include WebApplication & FAQPage JSON-LD`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/mcr-fan-quiz/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="mcr-quiz"'), `${relPath}: must mount MCR quiz #toolRoot`);
    assert.ok(html.includes('meld.js') && html.includes('course/mcr-score.js') && html.includes('course/fan-examples-data.js') && html.includes('tools/mcr-fan-quiz.js'), `${relPath}: must load meld, mcr-score, fan-examples-data & mcr-fan-quiz scripts`);
    assert.ok(parsedLd['@graph'].some(x => x['@type'] === 'WebApplication') && parsedLd['@graph'].some(x => x['@type'] === 'FAQPage'), `${relPath}: must include WebApplication & FAQPage JSON-LD`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }
  if (url.includes('/tools/mcr-efficiency-trainer/')) {
    assert.ok(html.includes('id="toolRoot" data-tool="mcr-eff"'), `${relPath}: must mount MCR efficiency trainer #toolRoot`);
    assert.ok(html.includes('playground/efficiency.js') && html.includes('tools/mcr-efficiency-trainer.js'), `${relPath}: must load efficiency & mcr-efficiency-trainer scripts`);
    assert.ok(parsedLd['@graph'].some(x => x['@type'] === 'WebApplication') && parsedLd['@graph'].some(x => x['@type'] === 'FAQPage'), `${relPath}: must include WebApplication & FAQPage JSON-LD`);
    assert.ok(html.includes('MAHJONG_ASSET_BASE='), `${relPath}: must set MAHJONG_ASSET_BASE`);
  }

  // Unified language dropdown on all 27 pages
  assert.ok(/<label class="language">[\s\S]*?<select\b/.test(html), `${relPath}: must render unified <label class="language"><select> dropdown`);

  // Localized SPA homepages (/tw/ and /en/) must embed full interactive SPA shell & board
  if (url === `${ORIGIN}/tw/` || url === `${ORIGIN}/en/`) {
    const expLang = url.endsWith('/en/') ? 'en' : 'tw';
    assert.ok(html.includes(`data-prerendered="${expLang}"`), `${relPath}: localized SPA home must prerender for ${expLang}`);
    assert.ok(html.includes('class="mahjong-board"'), `${relPath}: localized SPA home must include .mahjong-board`);
    assert.ok(html.includes('<script src="../app.js" defer></script>'), `${relPath}: localized SPA home must load ../app.js`);
  }

  // Strict zero-Chinese leak & English OG cover audit on all /en/ pages
  if (url.startsWith(`${ORIGIN}/en/`)) {
    assert.ok(html.includes('<html lang="en">'), `${relPath}: must declare lang="en"`);
    assert.ok(html.includes(`property="og:image" content="${ORIGIN}/assets/og-cover-en.png"`), `${relPath}: English page must use og-cover-en.png for og:image`);
    assert.ok(html.includes(`name="twitter:image" content="${ORIGIN}/assets/og-cover-en.png"`), `${relPath}: English page must use og-cover-en.png for twitter:image`);
    assert.ok(!html.includes('og-cover.png'), `${relPath}: English page must not reference Chinese og-cover.png`);
    const cleaned = html
      .replace(/<label class="language"[\s\S]*?<\/label>/g, ' ')
      .replace(/<div class="seo-links-langs"[\s\S]*?<\/div>/g, ' ')
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<[^>]+>/g, ' ');
    const leak = cleaned.match(/[\u4e00-\u9fff].{0,15}/);
    assert.ok(!leak, `${relPath}: English SEO page leaked Chinese text: ${leak ? leak[0] : ''}`);
  }
}

// 3. Verify localized SPA homepages (/en/ and /tw/) boot cleanly with ../assets/ and full interactivity
for (const subLang of ['en', 'tw']) {
  const subHtml = fs.readFileSync(path.join(ROOT, subLang, 'index.html'), 'utf8');
  const store = new Map();
  let appHtml = '';
  const mk = id => ({
    id, value: subLang, textContent: '', innerHTML: '', dataset: id === 'app' ? { prerendered: subLang } : {},
    children: id === 'app' ? [{}] : [],
    get innerHTML() { return id === 'app' ? appHtml : ''; },
    set innerHTML(v) { if (id === 'app') appHtml = v; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    scrollIntoView() {}
  });
  const nodes = { app: mk('app'), lang: mk('lang'), homeBtn: mk('homeBtn'), guideBtn: mk('guideBtn'), dailyBtn: mk('dailyBtn'), vaultBtn: mk('vaultBtn'), learnBtn: mk('learnBtn'), foot: mk('foot') };
  const ctx = vm.createContext({
    window: null,
    document: {
      title: '',
      documentElement: { lang: subLang === 'en' ? 'en' : 'zh-Hant' },
      querySelector: sel => sel.startsWith('#') ? nodes[sel.slice(1)] || null : mk('other'),
      getElementById: () => ({ scrollIntoView() {} })
    },
    location: { search: '', hash: '#coach/hk' },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console, Math, Date,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  const inlineCfg = subHtml.match(/<script>(window\.MAHJONG_ASSET_BASE=[^<]+)<\/script>/);
  assert.ok(inlineCfg, `${subLang}/index.html must inject MAHJONG_ASSET_BASE config`);
  vm.runInContext(inlineCfg[1], ctx, { filename: `${subLang}/inline-config.js` });
  for (const [, src] of subHtml.matchAll(/<script src="([^"]+)"/g)) {
    const filePath = path.resolve(ROOT, subLang, src);
    vm.runInContext(fs.readFileSync(filePath, 'utf8'), ctx, { filename: src });
  }
  assert.equal(ctx.MAHJONG_ASSET_BASE, '../', `${subLang}/index.html must set MAHJONG_ASSET_BASE='../'`);
  assert.equal(nodes.lang.value, subLang, `${subLang}/index.html must boot in ${subLang}`);
  assert.ok(ctx.MahjongTileArt.svg('m1').includes('src="../assets/hongkong/'), `${subLang}/index.html tiles must resolve ../assets/hongkong/`);
  const st = ctx.MahjongFullPlayUI.getState();
  assert.ok(st && st.mode === 'hk' && st.phase === 'turn', `${subLang}/#coach/hk must start a live HK hand`);
  assert.ok(appHtml.includes('src="../assets/hongkong/'), `${subLang}/#coach/hk rendered table must use ../assets/hongkong/ tile URLs`);
}

// 4. Verify root index.html ?lang=en#coach/hk deep-link handoff still works
{
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const store = new Map();
  let appHtml = '';
  const mk = id => ({
    id, value: 'zh', textContent: '', dataset: {}, children: [],
    get innerHTML() { return id === 'app' ? appHtml : ''; },
    set innerHTML(v) { if (id === 'app') appHtml = v; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    scrollIntoView() {}
  });
  const nodes = { app: mk('app'), lang: mk('lang'), homeBtn: mk('homeBtn'), guideBtn: mk('guideBtn'), dailyBtn: mk('dailyBtn'), vaultBtn: mk('vaultBtn'), learnBtn: mk('learnBtn'), foot: mk('foot') };
  const ctx = vm.createContext({
    window: null,
    document: {
      title: '',
      documentElement: { lang: 'zh-Hans' },
      querySelector: sel => sel.startsWith('#') ? nodes[sel.slice(1)] || null : mk('other'),
      getElementById: () => ({ scrollIntoView() {} })
    },
    location: { search: '?lang=en', hash: '#coach/hk' },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console, Math, Date,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  for (const [, src] of indexHtml.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, src), 'utf8'), ctx, { filename: src });
  }
  assert.equal(nodes.lang.value, 'en', '?lang=en must switch app language to English');
  assert.equal(ctx.document.documentElement.lang, 'en', 'document lang must update to en');
  const st = ctx.MahjongFullPlayUI.getState();
  assert.ok(st && st.mode === 'hk' && st.phase === 'turn', '#coach/hk must immediately start a live HK hand');
  assert.equal(ctx.MahjongFullPlayUI.getPace(), 'slow', '#coach/hk must enable beginner slow pace');
  assert.equal(ctx.MahjongVault.getSnapshot().tickets, 2, '#coach/hk must award the +1 guide bonus ticket');
}

console.log(`PASS SEO multi-page matrix: ${locs.length} URLs, 4-way hreflang, ${checkedAssets} assets & ${checkedLinks} internal links verified, zero English leaks, ?lang=en#coach/hk handoff OK`);
