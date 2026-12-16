'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');

function bootToolPage(relHtmlPath, expectedTool, expectedLang, expectedAssetBase, searchStr) {
  const fullPath = path.join(ROOT, relHtmlPath);
  const pageDir = path.dirname(fullPath);
  const html = fs.readFileSync(fullPath, 'utf8');
  const store = new Map();
  let rendered = '';
  const rootEl = {
    id: 'toolRoot',
    dataset: { tool: expectedTool, lang: expectedLang, rootRel: expectedAssetBase },
    get innerHTML() { return rendered; },
    set innerHTML(v) { rendered = v; },
    addEventListener() {},
    querySelectorAll() { return []; }
  };
  const ctx = vm.createContext({
    window: null,
    document: {
      readyState: 'complete',
      querySelector: sel => sel.includes('#toolRoot') ? rootEl : null,
      addEventListener() {}
    },
    location: {
      origin: 'https://mahjongsteps.com',
      pathname: '/' + relHtmlPath.replace(/index\.html$/, ''),
      search: searchStr || '',
      hash: ''
    },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    URLSearchParams,
    console, Math, Date, Int8Array, Set, Map, JSON
  });
  ctx.window = ctx;
  const inlineCfg = html.match(/<script>(window\.MAHJONG_ASSET_BASE=[^<]+)<\/script>/);
  assert.ok(inlineCfg, `${relHtmlPath}: missing MAHJONG_ASSET_BASE inline script`);
  vm.runInContext(inlineCfg[1], ctx, { filename: 'inline-config.js' });
  assert.equal(ctx.MAHJONG_ASSET_BASE, expectedAssetBase, `${relHtmlPath}: wrong MAHJONG_ASSET_BASE`);

  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    const file = path.resolve(pageDir, src);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: src });
  }
  assert.ok(rendered.length > 500, `${relHtmlPath}: tool failed to render interactive HTML`);
  assert.ok(!/<script/i.test(rendered), `${relHtmlPath}: rendered HTML must never contain raw <script> tags`);
  if (expectedLang === 'en') {
    const stripped = rendered.replace(/<[^>]+>/g, ' ');
    const leak = stripped.match(/[\u4e00-\u9fff].{0,15}/);
    assert.ok(!leak, `${relHtmlPath}: English rendered tool UI leaked Chinese: ${leak ? leak[0] : ''}`);
  }
  return { rendered, ctx, store };
}

// === 1. P1-A: Daily 5 PK Challenge, Date Lock, Zero-XSS & Analytics Hook ===
{
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const store = new Map();
  let appHtml = '';
  const safeHydrated = [];
  const mk = id => ({
    id, value: 'en', textContent: '', dataset: {}, children: [],
    get innerHTML() { return id === 'app' ? appHtml : ''; },
    set innerHTML(v) { if (id === 'app') appHtml = v; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll(sel) {
      if (sel === '[data-safe-text]') {
        const matches = [...appHtml.matchAll(/data-safe-text="([^"]*)"/g)];
        return matches.map(m => {
          const obj = { dataset: { safeText: m[1] }, textContent: '' };
          safeHydrated.push(obj);
          return obj;
        });
      }
      return [];
    },
    scrollIntoView() {}
  });
  const nodes = { app: mk('app'), lang: mk('lang'), homeBtn: mk('homeBtn'), guideBtn: mk('guideBtn'), dailyBtn: mk('dailyBtn'), vaultBtn: mk('vaultBtn'), learnBtn: mk('learnBtn'), foot: mk('foot') };
  const ctx = vm.createContext({
    window: null,
    document: {
      title: '',
      documentElement: { lang: 'en' },
      querySelector: sel => sel.startsWith('#') ? nodes[sel.slice(1)] || null : mk('other'),
      getElementById: () => ({ scrollIntoView() {} })
    },
    location: {
      origin: 'https://mahjongsteps.com',
      pathname: '/en/',
      search: '?lang=en&pk=' + encodeURIComponent('1.20261210.GYGRR.<script>alert(1)</script>Alice'),
      hash: '#daily'
    },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console, Math, Date, Int8Array, Set, Map, JSON,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  for (const [, src] of indexHtml.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, src), 'utf8'), ctx, { filename: src });
  }

  // XSS & date lock check
  assert.ok(ctx.MahjongUtils && typeof ctx.MahjongUtils.sanitizeUserText === 'function', 'tile-utils must export sanitizeUserText');
  assert.equal(ctx.MahjongUtils.sanitizeUserText('<script>alert(1)</script>https://evil.com Bob', 18), 'alert(1) Bob');
  assert.ok(typeof ctx.msTrack === 'function', 'window.msTrack analytics hook must be defined');

  const DailyUI = ctx.MahjongDailyUI;
  assert.equal(DailyUI.parsePkParam('1.20991231.GGGGG.Future'), null, 'Future PK date must be rejected');
  assert.equal(DailyUI.parsePkParam('bad.token'), null, 'Malformed PK token must be rejected');

  const validPk = DailyUI.parsePkParam('1.20261210.GYGRR.Francis');
  assert.ok(validPk && validPk.dateKey === '2026-12-10' && validPk.score === 2, 'Valid PK token must decode dateKey and score');

  // Verify SPA booted directly into date-locked PK pack with zero raw <script>
  const st = DailyUI.getState();
  assert.equal(st.pack.mode, 'daily');
  assert.equal(st.pack.dateKey, '2026-12-10', 'Daily PK must lock pack to challenger dateKey 2026-12-10');
  assert.ok(st.activePk && !st.activePk.name.includes('<script>'), 'Challenger name must be XSS-sanitized');
  assert.ok(!/<script/i.test(appHtml), 'Rendered Daily PK HTML must contain zero <script> tags');
  assert.ok(appHtml.includes('dp-pk-banner'), 'Daily PK must show No-Spoiler challenge banner before completion');

  // Solve all 5 puzzles to unlock Head-to-Head VS card & Share Card Drawer
  for (let i = 0; i < 5; i++) {
    const cur = DailyUI.getState().pack.puzzles[i];
    if (cur.kind === 'wwyd') {
      DailyUI.dispatch({ dataset: { dailyPick: cur.best.tile } });
    } else {
      DailyUI.dispatch({ dataset: { dailyChoice: String(cur.correctId) } });
    }
    if (i < 4) DailyUI.dispatch({ dataset: { dailyNext: '' } });
    else DailyUI.dispatch({ dataset: { dailySummary: '' } });
  }
  const doneHtml = DailyUI.html();
  assert.ok(doneHtml.includes('dp-pk-vs'), 'Completed PK must render Head-to-Head VS card');
  assert.ok(doneHtml.includes('data-daily-pk-flip'), 'Completed PK must render Role-Flip challenge button');
  assert.ok(doneHtml.includes('data-daily-pk-toggle'), 'Completed PK must render Share Card & PK drawer toggle');

  // Open drawer and trigger pk-flip to verify pk_flipped tracking
  DailyUI.dispatch({ dataset: { dailyPkFlip: '' } });
  const drawerHtml = DailyUI.html();
  assert.ok(drawerHtml.includes('dp-pk-drawer') && drawerHtml.includes('data-daily-pk-clean'), 'PK drawer must render Clean Mode toggle & Canvas export');

  // Verify URL builder uses /daily-mahjong-puzzle/?pk=...&ref=pk
  const builtUrl = DailyUI.buildPkUrl('2026-12-10', ['best', 'ok', 'best', 'miss', 'miss'], 'Francis', 'en');
  assert.ok(builtUrl.includes('/en/daily-mahjong-puzzle/?pk=1.20261210.GYGRR.Francis&ref=pk'), `Unexpected PK URL: ${builtUrl}`);

  // Verify analytics ring buffer captured pk_arrived + pk_completed
  const events = JSON.parse(store.get('mahjong-steps-funnel-v1') || '[]').map(e => e.event);
  assert.ok(events.includes('pk_arrived') && events.includes('pk_completed'), `Expected pk_arrived & pk_completed in ${events}`);
}

// === 2. P1-B: Weekend 4-Player Table Warmup ===
{
  const Wk = require(path.join(ROOT, 'tools', 'weekend-table.js'));
  const parsed = Wk.parseInviteQuery('?host=%3Cscript%3Ealert(1)%3C/script%3ESarah&style=american&when=Saturday+7PM', 'en');
  assert.ok(parsed && parsed.style === 'american' && parsed.when === 'Saturday 7PM', 'Weekend invite query must parse host, style, and when');
  assert.ok(!parsed.host.includes('<script>'), 'Weekend host name must strip HTML tags');

  // Boot English Host mode
  const enHost = bootToolPage('en/tools/weekend-table/index.html', 'weekend', 'en', '../../../', '');
  assert.ok(enHost.rendered.includes('data-wk-create') && enHost.rendered.includes('data-wk-input="hostName"') && enHost.rendered.includes('data-wk-style'), 'EN Weekend host view must render setup form & create invite button');

  // Boot English Guest mode with XSS probe
  const enGuest = bootToolPage(
    'en/tools/weekend-table/index.html',
    'weekend',
    'en',
    '../../../',
    '?host=%3Cimg%20onerror=1%3ESarah&style=hk&when=This+Weekend'
  );
  assert.ok(enGuest.rendered.includes('mj-wk-bar') && enGuest.rendered.includes('mj-wk-quizzes') && enGuest.rendered.includes('data-wk-step1'), 'EN Weekend guest view must render 3-step checklist');
  assert.ok(!enGuest.rendered.includes('<img onerror'), 'EN Weekend guest view must neutralize XSS');

  // Boot ZH page
  const zhHost = bootToolPage('tools/weekend-table/index.html', 'weekend', 'zh', '../../', '');
  assert.ok(zhHost.rendered.includes('data-wk-create'), 'ZH Weekend table must render cleanly');
}

// === 3. P1-C1: Sichuan Blood Battle Fan Calculator ===
{
  const Sc = require(path.join(ROOT, 'tools', 'sichuan-fan-calculator.js'));
  const p1 = Sc.evaluateSichuanHand(Sc.PRESETS[0]);
  assert.equal(p1.status, 'win');
  assert.equal(p1.rawFan, 2);
  assert.equal(p1.roots, 1);
  assert.equal(p1.multiplier, 4);

  const p2 = Sc.evaluateSichuanHand(Sc.PRESETS[1]);
  assert.equal(p2.status, 'win');
  assert.equal(p2.rawFan, 5);
  assert.equal(p2.multiplier, 32);

  const p3 = Sc.evaluateSichuanHand(Sc.PRESETS[2]);
  assert.equal(p3.status, 'piggy');
  assert.equal(p3.missingSuit, Sc.PRESETS[2].missingSuit);

  const ordinary = Sc.evaluateSichuanHand({
    concealed: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'p2', 'p3', 'p4', 'p7', 'p8', 'p9', 'm9', 'm9'],
    melds: [], missingSuit: 's', source: 'discard', kongDraw: false, robKong: false, lastTile: false, capFan: 3
  });
  assert.equal(ordinary.status, 'win');
  assert.equal(ordinary.rawFan, 0);
  assert.equal(ordinary.multiplier, 1);

  const q = Sc.encodeHandQuery(Sc.PRESETS[0]);
  const dec = Sc.decodeHandQuery(q);
  assert.ok(dec && dec.missingSuit === 'm' && dec.melds.length === 1 && dec.concealed.length === 11, 'Sichuan share query roundtrip must match');

  const enSc = bootToolPage('en/tools/sichuan-fan-calculator/index.html', 'sichuan', 'en', '../../../', '');
  assert.ok(enSc.rendered.includes('Valid Win') && enSc.rendered.includes('4×'), 'EN Sichuan calculator must pre-render Preset 1');
  const zhSc = bootToolPage('tools/sichuan-fan-calculator/index.html', 'sichuan', 'zh', '../../', '');
  assert.ok(zhSc.rendered.includes('合法胡牌') && zhSc.rendered.includes('2 番'), 'ZH Sichuan calculator must pre-render Preset 1');
}

// === 4. P1-C2: American Charleston & Joker Trainer ===
{
  const Am = require(path.join(ROOT, 'tools', 'american-charleston-trainer.js'));
  assert.equal(Am.JOKER_QUIZZES.length, 10, 'American trainer must include exactly 10 Joker rule quizzes');
  assert.equal(Am.STEPS.length, 9, 'Charleston flow must define 9 states (R-A-L, vote, L-A-R, courtesy, done)');
  for (const q of Am.JOKER_QUIZZES) {
    assert.ok(q.id >= 1 && q.id <= 10 && q.opts.en.length >= 2 && q.exp.en.length > 20, `Invalid Joker quiz #${q.id}`);
  }

  const enAm = bootToolPage('en/tools/american-charleston-trainer/index.html', 'american', 'en', '../../../', '');
  assert.ok(enAm.rendered.includes('First Charleston') && enAm.rendered.includes('NMJL'), 'EN American trainer must render Charleston simulator & NMJL disclaimer');

  const enAmQuiz = bootToolPage('en/tools/american-charleston-trainer/index.html', 'american', 'en', '../../../', '?tab=joker&q=4');
  assert.ok(enAmQuiz.rendered.includes('id="joker-q-4"') && enAmQuiz.rendered.includes('data-am-share-q="4"'), 'EN American trainer ?tab=joker&q=4 must open Joker quiz #4');

  const zhAm = bootToolPage('tools/american-charleston-trainer/index.html', 'american', 'zh', '../../', '');
  assert.ok(zhAm.rendered.includes('第一轮') && zhAm.rendered.includes('NMJL'), 'ZH American trainer must render Charleston simulator & NMJL disclaimer');
}

// === 5. Static tile charts use the same Joker artwork as the interactive gallery ===
{
  const ctx = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'tile-art.js'), 'utf8'), ctx);
  const joker = ctx.MahjongTileArt.svg('j1');
  assert.match(joker, /<svg\b[\s\S]*<path\b/);
  for (const prefix of ['', 'tw/', 'en/']) {
    const file = prefix + 'mahjong-tiles/index.html';
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const section = html.match(/<section[^>]*id="suit-j"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
    assert.ok(section.includes(joker), `${file}: missing inline Joker artwork`);
    assert.match(section, /role="img"[^>]*aria-label="Joker"/, `${file}: missing accessible Joker name`);
    assert.doesNotMatch(section, /sp-joker-txt/);
  }
}

console.log('PASS V2 Growth Tools & PK: Daily 5 PK (date lock, zero-XSS, VS card, analytics), Weekend Table, Sichuan Calculator, American Charleston & 10 Joker Quizzes + EN/ZH VM boot + trilingual static Joker artwork OK');
