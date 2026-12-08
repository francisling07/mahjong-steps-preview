'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const WaitTool = require(path.join(ROOT, 'tools', 'wait-calculator.js'));
const HKTool = require(path.join(ROOT, 'tools', 'hk-faan-calculator.js'));

// 1. Unit-test Wait & Discard Efficiency Calculator
{
  // Preset 1: 14-tile WWYD -> cutting z5 gives 0-shanten 3-way tenpai (9 live draws)
  const r1 = WaitTool.evaluateHand(WaitTool.PRESETS[0].tiles, { allowSevenPairs: true, allowOrphans: true });
  assert.equal(r1.mode, '14');
  assert.equal(r1.isComplete, false);
  assert.equal(r1.top5.length, 5);
  assert.equal(r1.top5[0].tile, 'z5', 'Preset 1 optimal discard must be z5');
  assert.equal(r1.top5[0].shanten, 0, 'Preset 1 optimal discard must reach 0-shanten tenpai');
  assert.equal(r1.top5[0].ukeire, 9, 'Preset 1 optimal discard must have 9 live draws');

  // Preset 2: 13-tile 5-way wait (m1, m3, m4, m6, m7)
  const r2 = WaitTool.evaluateHand(WaitTool.PRESETS[1].tiles, { allowSevenPairs: true, allowOrphans: true });
  assert.equal(r2.mode, '13');
  assert.equal(r2.shanten, 0, 'Preset 2 must be 0-shanten tenpai');
  assert.equal(r2.waits.length, 5, `Preset 2 must have 5 waits (got ${r2.waits.length})`);
  assert.equal(r2.ukeire, 17, `Preset 2 must have 17 live draws (got ${r2.ukeire})`);

  // Preset 3: 14-tile 1-shanten efficiency
  const r3 = WaitTool.evaluateHand(WaitTool.PRESETS[2].tiles, { allowSevenPairs: true, allowOrphans: true });
  assert.equal(r3.mode, '14');
  assert.equal(r3.top5[0].shanten, 1);

  // Seven Pairs tenpai (13 tiles waiting on z5)
  const sp = WaitTool.evaluateHand(['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5'], { allowSevenPairs: true, allowOrphans: false });
  assert.equal(sp.shanten, 0);
  assert.equal(sp.waits.length, 1);
  assert.equal(sp.waits[0].tile, 'z5');

  // Incomplete hand
  const inc = WaitTool.evaluateHand(['m1', 'm2', 'm3'], {});
  assert.equal(inc.mode, 'incomplete');
  assert.equal(inc.count, 3);
}

// 2. Unit-test Hong Kong Mahjong Faan Calculator
{
  const r1 = HKTool.evaluateHKHand(HKTool.PRESETS[0]);
  assert.equal(r1.status, 'win');
  assert.equal(r1.rawFan, 4);
  assert.equal(r1.settlement.total, 64);

  const r2 = HKTool.evaluateHKHand(HKTool.PRESETS[1]);
  assert.equal(r2.status, 'win');
  assert.equal(r2.rawFan, 6);
  assert.equal(r2.settlement.total, 192);

  const r3 = HKTool.evaluateHKHand(HKTool.PRESETS[2]);
  assert.equal(r3.status, 'win');
  assert.equal(r3.rawFan, 10);
  assert.equal(r3.isLimit, true);
  assert.equal(r3.settlement.total, 768);

  // Under 3-faan minimum rejection
  const low = HKTool.evaluateHKHand({
    concealed: ['m1', 'm2', 'm3', 'p2', 'p3', 'p4', 's5', 's6', 's7', 's8', 's8'],
    melds: [{ type: 'chow', tiles: ['m4', 'm5', 'm6'], concealed: false }],
    source: 'discard', seat: 0, roundWind: 'z1', hkSevenPairs: false
  });
  assert.equal(low.status, 'low-fan');
  assert.equal(low.legal, false);
  assert.equal(low.rawFan, 1);
  assert.equal(low.settlement, null);

  // Seven Pairs 4-faan house rule
  const sp = HKTool.evaluateHKHand({
    concealed: ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z5'],
    melds: [], source: 'selfDraw', seat: 0, roundWind: 'z1', hkSevenPairs: true
  });
  assert.equal(sp.status, 'win');
  assert.equal(sp.rawFan, 5);

  // Non-winning shape
  const nw = HKTool.evaluateHKHand({
    concealed: ['m1', 'm3', 'm5', 'm7', 'm9', 'p2', 'p4', 'p6', 'p8', 's1', 's3', 's5', 'z1', 'z2'],
    melds: [], source: 'discard', seat: 0, roundWind: 'z1', hkSevenPairs: false
  });
  assert.equal(nw.status, 'not-winning');
}

// 3. VM Boot test of generated English & Chinese static tool HTML pages
function bootToolPage(relHtmlPath, expectedTool, expectedLang, expectedAssetBase) {
  const fullPath = path.join(ROOT, relHtmlPath);
  const pageDir = path.dirname(fullPath);
  const html = fs.readFileSync(fullPath, 'utf8');
  let rendered = '';
  const rootEl = {
    id: 'toolRoot',
    dataset: { tool: expectedTool, lang: expectedLang },
    get innerHTML() { return rendered; },
    set innerHTML(v) { rendered = v; },
    addEventListener() {}
  };
  const ctx = vm.createContext({
    window: null,
    document: {
      readyState: 'complete',
      querySelector: sel => sel.includes('#toolRoot') ? rootEl : null,
      addEventListener() {}
    },
    console, Math, Int8Array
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
  assert.ok(rendered.includes(`src="${expectedAssetBase}assets/hongkong/`), `${relHtmlPath}: tile art must resolve ${expectedAssetBase}assets/hongkong/`);
  if (expectedLang === 'en') {
    const stripped = rendered.replace(/<[^>]+>/g, ' ');
    const leak = stripped.match(/[\u4e00-\u9fff].{0,15}/);
    assert.ok(!leak, `${relHtmlPath}: English rendered tool UI leaked Chinese: ${leak ? leak[0] : ''}`);
  }
  return rendered;
}

const enWaitHtml = bootToolPage('en/tools/wait-calculator/index.html', 'wait', 'en', '../../../');
assert.ok(enWaitHtml.includes('Top 5 Ukeire') && enWaitHtml.includes('mj-wwyd-row is-best'), 'EN wait calculator must pre-render Top 5 WWYD result');

const zhWaitHtml = bootToolPage('tools/wait-calculator/index.html', 'wait', 'zh', '../../');
assert.ok(zhWaitHtml.includes('14 张何切推荐') && zhWaitHtml.includes('mj-wwyd-row is-best'), 'ZH wait calculator must pre-render Top 5 WWYD result');

const enHKHtml = bootToolPage('en/tools/hk-faan-calculator/index.html', 'hk', 'en', '../../../');
assert.ok(enHKHtml.includes('Valid Win · 4 Faan') && enHKHtml.includes('Half Flush'), 'EN HK faan calculator must pre-render 4-faan Half Flush result');

const zhHKHtml = bootToolPage('tools/hk-faan-calculator/index.html', 'hk', 'zh', '../../');
assert.ok(zhHKHtml.includes('合法胡牌 · 合计 4 番') && zhHKHtml.includes('混一色'), 'ZH HK faan calculator must pre-render 4-faan Half Flush result');

console.log('PASS P1 Interactive Calculators: Wait/WWYD (13/14-tile, 5-way wait, 7-pairs) & HK Faan (3-faan min, 10-faan cap, melds) + EN/ZH VM boot & zero-leak OK');
