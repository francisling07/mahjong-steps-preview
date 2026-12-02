'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...indexHtml.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);

function bootApp({ search = '', hash = '' }) {
  const store = new Map();
  const listeners = {};
  let appHtml = '';
  let copiedText = '';
  const mk = id => ({
    id, value: 'zh', textContent: '', dataset: {}, children: [],
    get innerHTML() { return id === 'app' ? appHtml : ''; },
    set innerHTML(v) { if (id === 'app') appHtml = v; },
    addEventListener(name, fn) { listeners[`${id}:${name}`] = fn; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    scrollIntoView() {}
  });
  const nodes = {
    app: mk('app'), lang: mk('lang'), homeBtn: mk('homeBtn'),
    guideBtn: mk('guideBtn'), dailyBtn: mk('dailyBtn'),
    vaultBtn: mk('vaultBtn'), learnBtn: mk('learnBtn'), foot: mk('foot')
  };
  const loc = { origin: 'https://mahjongsteps.com', pathname: '/', search, hash };
  const ctx = vm.createContext({
    window: null,
    globalThis: null,
    console,
    Math,
    Date,
    setTimeout: () => 1,
    clearTimeout: () => {},
    navigator: {
      clipboard: {
        writeText: txt => { copiedText = String(txt); return Promise.resolve(); }
      }
    },
    document: {
      title: '',
      documentElement: { lang: 'zh-Hans' },
      querySelector: sel => sel.startsWith('#') ? nodes[sel.slice(1)] || null : mk('other'),
      getElementById: () => null
    },
    location: loc,
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    scrollTo: () => {}
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.window.addEventListener = () => {};

  for (const rel of scripts) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  return {
    ctx,
    nodes,
    loc,
    getHtml: () => appHtml,
    getCopied: () => copiedText,
    click(dataset) {
      const el = {
        dataset,
        hasAttribute: k => k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset,
        getAttribute: () => null,
        focus: () => {}
      };
      listeners['app:click']({ target: { closest: sel => sel === 'button' ? el : null } });
      return appHtml;
    }
  };
}

// 1. Deep-link ?lang=en#play/hk?seed=123456&7p=1 launches exact deterministic hand
{
  const app = bootApp({ search: '?lang=en', hash: '#play/hk?seed=123456&7p=1' });
  const st = app.ctx.MahjongFullPlayUI.getState();
  assert.ok(st, 'Should auto-start live table from seed URL');
  assert.equal(st.mode, 'hk');
  assert.equal(st.seed, 123456);
  assert.equal(st.options.hkSevenPairs, true);
  assert.equal(app.nodes.lang.value, 'en');

  const expected = app.ctx.MahjongFullPlayEngine.start('hk', 123456, { hkSevenPairs: true });
  assert.deepEqual(st.hands, expected.hands, 'Dealt hands must match deterministic seed exactly');
  assert.deepEqual(st.wall, expected.wall, 'Remaining wall must match deterministic seed exactly');
  assert.equal(app.ctx.MahjongFullPlayUI.getShareHash(), '#play/hk?seed=123456&7p=1');
  assert.ok(app.getHtml().includes('Seed #123456'), 'Challenge banner must display Seed #123456');

  // Click share button -> copies full challenge URL
  app.click({ fullShare: '' });
  assert.equal(app.getCopied(), 'https://mahjongsteps.com/?lang=en#play/hk?seed=123456&7p=1');
  assert.ok(app.getHtml().includes('Link Copied'), 'Share button should show copied confirmation');
}

// 2. Invalid seed gracefully falls back to setup screen with Fair Shuffle badge
{
  const app = bootApp({ search: '?lang=en', hash: '#play/sc?seed=999999999999' });
  assert.equal(app.ctx.MahjongFullPlayUI.getState(), null, 'Out-of-range seed should fall back to setup screen');
  assert.ok(app.getHtml().includes('xorshift32'), 'Setup screen must show local deterministic fair-shuffle explanation');
  assert.ok(app.getHtml().includes('fp-seed-box'), 'Setup screen must include manual Seed input box');
}

// 3. parseSeedInput handles raw integer, full challenge URL, and rejects invalid inputs
{
  const app = bootApp({ search: '?lang=zh', hash: '#home' });
  const parse = raw => JSON.parse(JSON.stringify(app.ctx.MahjongFullPlayUI.parseSeedInput(raw)));
  assert.deepEqual(parse('42'), { mode: null, seed: 42, options: {} });
  assert.deepEqual(parse('https://mahjongsteps.com/?lang=en#play/sc?seed=98765&ex=1'), {
    mode: 'sc',
    seed: 98765,
    options: { scExchange: true }
  });
  assert.equal(app.ctx.MahjongFullPlayUI.parseSeedInput('not-a-seed'), null);
  assert.equal(app.ctx.MahjongFullPlayUI.parseSeedInput('4294967296'), null);
}

// 4. Anti-Solitaire & Fair Shuffle positioning verified on English SEO pages
for (const rel of ['en/index.html', 'en/play/index.html', 'en/guide/index.html', 'en/daily-mahjong-puzzle/index.html']) {
  const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert.ok(/not solitaire/i.test(html), `${rel} must explicitly distinguish itself from Mahjong Solitaire`);
  assert.ok(/4-player/i.test(html), `${rel} must mention 4-player Mahjong`);
}

console.log('PASS P0 seed-share & anti-Solitaire check: deterministic URL seed, clipboard share, fallback, fair shuffle & English copy verified');
