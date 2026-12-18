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
    style: { setProperty() {} },
    get innerHTML() { return rendered; },
    set innerHTML(v) { rendered = v; },
    addEventListener() {},
    querySelector() { return null; },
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

// === 2. P1-B (V3 Upgrade): Mahjong Night (Dual-path URL, 3-lang params, 20 Challenges, Offline QR, Clipboard fallback, XSS, Telemetry) ===
{
  const Wk = require(path.join(ROOT, 'tools', 'weekend-table.js'));
  const Ch = require(path.join(ROOT, 'tools', 'night-challenges.js'));
  const QR = require(path.join(ROOT, 'tools', 'qr-mini.js'));
  const U = require(path.join(ROOT, 'tile-utils.js'));

  // 2a. Dual-environment buildInviteUrl (production domain + GitHub Pages subpath)
  const prodUrl = Wk.buildInviteUrl(
    { tid: 'k7m2p9x4', host: 'Sarah', style: 'american', when: 'Saturday 7PM', cid: 'am-c1' },
    'en',
    { origin: 'https://mahjongsteps.com', pathname: '/en/tools/weekend-table/' }
  );
  assert.ok(prodUrl.startsWith('https://mahjongsteps.com/en/tools/weekend-table/?') && prodUrl.includes('tid=k7m2p9x4') && prodUrl.includes('cid=am-c1'), `Bad prod URL: ${prodUrl}`);

  const ghUrl = Wk.buildInviteUrl(
    { tid: 'k7m2p9x4', host: 'Sarah', style: 'american', when: 'Saturday 7PM', cid: 'am-c1' },
    'en',
    { origin: 'https://francisling07.github.io', pathname: '/mahjong-steps-preview/en/tools/weekend-table/index.html' }
  );
  assert.ok(ghUrl.startsWith('https://francisling07.github.io/mahjong-steps-preview/en/tools/weekend-table/?'), `GitHub Pages subpath lost: ${ghUrl}`);

  // 2b. Unique tid generation & XSS sanitization
  const t1 = Wk.generateTid();
  const t2 = Wk.generateTid();
  assert.ok(/^[a-z0-9]{8}$/.test(t1) && t1 !== t2, 'generateTid must emit unique 8-char IDs');
  const parsed = Wk.parseInviteQuery('?tid=k7m2p9x4&host=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3ESarah&style=american&when=Saturday+7PM&cid=am-c2', 'en');
  assert.ok(parsed && parsed.isGuest && parsed.tid === 'k7m2p9x4' && parsed.style === 'american' && parsed.cid === 'am-c2', 'Mahjong Night invite query must parse tid/host/style/when/cid');
  assert.ok(!parsed.host.includes('<img') && !parsed.host.includes('onerror'), `XSS leaked in parsed host: ${parsed.host}`);

  // 2c. Entry point preselect (?style=american&from=charleston) stays in Host mode + style alias normalization
  const pre = Wk.parseInviteQuery('?style=american&from=charleston', 'en');
  assert.ok(pre && !pre.isGuest && pre.preselectStyle === 'american' && pre.from === 'charleston', 'Entry preselect must stay host mode with preselectStyle + from');
  assert.equal(Wk.parseInviteQuery('?style=sichuan', 'zh').preselectStyle, 'sc', 'style=sichuan must normalize to sc');
  assert.equal(Wk.parseInviteQuery('?style=hongkong', 'en').preselectStyle, 'hk', 'style=hongkong must normalize to hk');
  assert.equal(Wk.parseInviteQuery('?style=hong-kong', 'en').preselectStyle, 'hk', 'style=hong-kong must normalize to hk');
  assert.equal(Wk.parseInviteQuery('?style=am', 'zh').preselectStyle, 'american', 'style=am must normalize to american');
  assert.equal(Wk.parseInviteQuery('?style=guobiao', 'zh').preselectStyle, 'mcr', 'style=guobiao must normalize to mcr');
  const aliasGuest = Wk.parseInviteQuery('?tid=a1b2c3d4&host=Mei&style=sichuan', 'zh');
  assert.equal(aliasGuest.style, 'sc', 'Guest invite style=sichuan must normalize to sc');

  // 2c-seo. EN Mahjong Night meta description stays <= 155 chars (no Google SERP truncation)
  const enNightHtml = fs.readFileSync(path.join(ROOT, 'en', 'tools', 'weekend-table', 'index.html'), 'utf8');
  const enDescMatch = enNightHtml.match(/<meta name="description" content="([^"]+)">/);
  assert.ok(enDescMatch && enDescMatch[1].length <= 155, `EN Mahjong Night meta description too long (${enDescMatch ? enDescMatch[1].length : 0} chars)`);

  // 2d. 20 curated 60-sec Table Challenges across 4 rulesets & zero Chinese leaks in English
  for (const st of ['american', 'hk', 'sc', 'mcr']) {
    const list = Ch.listForStyle(st);
    assert.equal(list.length, 5, `Style ${st} must have 5 challenges`);
    for (const item of list) {
      assert.ok(item.hand.length >= 13 && item.title.en && item.analysis.en, `Invalid challenge ${item.id}`);
      assert.ok(!/[\u4e00-\u9fff]/.test(item.title.en + ' ' + item.prompt.en + ' ' + item.analysis.en), `EN challenge ${item.id} leaked Chinese`);
      if (st === 'american') assert.ok(item.hand.includes('j1'), `American challenge ${item.id} must include Joker for guard drill`);
    }
  }

  // 2e. Offline QR generator
  const qrM = QR.makeMatrix(prodUrl);
  assert.ok(qrM.size >= 29 && qrM.modules.length === qrM.size, 'Offline QR matrix must build cleanly');
  assert.ok(QR.toSvg(prodUrl).startsWith('<svg '), 'Offline QR must render valid inline SVG');

  // 2f. Zero-PII telemetry filter + preview suppression
  const safe = U.pickSafeMnProps({ tid: 'k7m2p9x4', host: 'SecretName', when: '123 Main St', style: 'american', cid: 'am-c1', duration_sec: 19 });
  assert.equal(safe.host, undefined, 'Zero-PII telemetry must strip host');
  assert.equal(safe.when, undefined, 'Zero-PII telemetry must strip when');
  assert.equal(safe.tid, 'k7m2p9x4');
  assert.equal(U.track('mn_guest_rsvp', { tid: 'k7m2p9x4', isPreview: true }), false, 'Preview mode must suppress telemetry');

  // 2g. Boot English Host mode with entry preselect
  const enHost = bootToolPage('en/tools/weekend-table/index.html', 'weekend', 'en', '../../../', '?style=american&from=charleston');
  assert.ok(enHost.rendered.includes('data-mn-create') && enHost.rendered.includes('data-mn-input="hostName"') && enHost.rendered.includes('mj-mn-art-card') && enHost.rendered.includes('Mahjong <em>Night</em>'), 'EN Mahjong Night host view must render editorial split card & setup form');

  // 2h. Boot English Guest mode with XSS probe & verify 0-barrier RSVP + 60-sec challenge + optional 10-min warmup
  const enGuest = bootToolPage(
    'en/tools/weekend-table/index.html',
    'weekend',
    'en',
    '../../../',
    '?tid=k7m2p9x4&host=%3Cimg%20src=x%20onerror=alert(1)%3ESarah&style=american&when=Saturday+7PM&cid=am-c1'
  );
  assert.ok(enGuest.rendered.includes('data-mn-rsvp="in"') && enGuest.rendered.includes('data-mn-ch-expand') && enGuest.rendered.includes('data-mn-warmup-toggle'), 'EN Guest view must render instant RSVP, 60-sec challenge preview & optional 10-min warmup toggle');
  assert.ok(!enGuest.rendered.includes('<img src=x') && !enGuest.rendered.includes('onerror=alert'), 'EN Guest view must neutralize XSS');

  // 2i. Boot ZH Host & Guest pages
  const zhHost = bootToolPage('tools/weekend-table/index.html', 'weekend', 'zh', '../../', '');
  assert.ok(zhHost.rendered.includes('data-mn-create') && zhHost.rendered.includes('Mahjong <em>Night</em>'), 'ZH Mahjong Night host must render cleanly');

  // 2j. Verify all 6 high-conversion entry points in static pages & JS modules
  assert.ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('tools/weekend-table/?from=home'), 'ZH home must link ?from=home');
  assert.ok(fs.readFileSync(path.join(ROOT, 'en/index.html'), 'utf8').includes('tools/weekend-table/?from=home'), 'EN home must link ?from=home');
  assert.ok(fs.readFileSync(path.join(ROOT, 'en/american-mahjong/index.html'), 'utf8').includes('tools/weekend-table/?style=american&amp;from=am_guide'), 'EN American guide must link ?style=american&from=am_guide');
  assert.ok(fs.readFileSync(path.join(ROOT, 'en/mahjong-tiles/index.html'), 'utf8').includes('tools/weekend-table/?from=tiles'), 'EN tiles page must link ?from=tiles');
  assert.ok(fs.readFileSync(path.join(ROOT, 'tools/american-charleston-trainer.js'), 'utf8').includes('style=american&from=charleston'), 'Charleston trainer must link ?style=american&from=charleston');
  assert.ok(fs.readFileSync(path.join(ROOT, 'playground/daily-ui.js'), 'utf8').includes('tools/weekend-table/?from=daily5'), 'Daily 5 summary must link ?from=daily5');
  assert.ok(fs.readFileSync(path.join(ROOT, 'playground/full-ui.js'), 'utf8').includes('&from=ai_table'), 'AI table result must link ?style=...&from=ai_table');

  // 2k. Verify bespoke Shanghai-garden emerald felt artwork assets exist & CSS uses direct relative URLs (safe on Safari + subpath hosts)
  const toolsCss = fs.readFileSync(path.join(ROOT, 'tools', 'tools.css'), 'utf8');
  assert.ok(!toolsCss.includes('var(--mn-felt-'), 'tools/tools.css must not use var(--mn-felt-*) relative URLs (breaks on subpath hosts & Safari)');
  for (const art of ['felt-square.jpg', 'felt-wide.jpg', 'felt-portrait.jpg']) {
    const p = path.join(ROOT, 'assets', 'mahjong-night', art);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 20000, `Missing Mahjong Night artwork: ${art}`);
    assert.ok(toolsCss.includes(`url('../assets/mahjong-night/${art}')`), `tools/tools.css must reference ../assets/mahjong-night/${art} directly`);
  }

  // 2l. Async copyClipboard failure returns false (never fakes success)
  Wk.copyClipboard('test').then(ok => {
    assert.equal(ok, false, 'copyClipboard without DOM/navigator must return false');
  });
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
