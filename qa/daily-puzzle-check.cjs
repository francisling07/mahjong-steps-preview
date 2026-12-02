'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const Daily = require('../playground/daily-puzzle.js');
const Eff = require('../playground/efficiency.js');
const Judges = require('../playground/judges.js');
const MCR = require('../course/mcr-score.js');

// 1. Verify 30 consecutive days of deterministic generation & 100% engine consistency
let mcrDays = 0;
let scDays = 0;
for (let day = 1; day <= 30; day++) {
  const dateKey = `2026-12-${String(day).padStart(2, '0')}`;
  const packA = Daily.generateDailyPack(dateKey);
  const packB = Daily.generateDailyPack(dateKey);
  assert.deepEqual(packA, packB, `${dateKey}: daily pack must be 100% deterministic`);
  assert.equal(packA.puzzles.length, 5, `${dateKey}: must have 5 puzzles`);

  // Q1 & Q2: verify against MahjongEfficiency.rankDiscards
  for (const idx of [0, 1]) {
    const q = packA.puzzles[idx];
    assert.equal(q.kind, 'discard-efficiency');
    assert.equal(q.hand.length, 14);
    const vis34 = Eff.buildVisible34([q.visibleDiscards || []], []);
    const ranked = Eff.rankDiscards(q.hand, 0, vis34, { allowSevenPairs: true, allowOrphans: false, allowHonors: true });
    assert.equal(ranked[0].shanten, q.bestShanten, `${dateKey} Q${idx + 1}: bestShanten mismatch`);
    assert.equal(ranked[0].ukeire, q.bestUkeire, `${dateKey} Q${idx + 1}: bestUkeire mismatch`);
    for (const bt of q.bestTiles) {
      const g = Daily.gradeAnswer(q, bt);
      assert.equal(g.status, 'best');
      assert.equal(g.correct, true);
    }
  }

  // Q3: verify HK Target-Route WWYD
  {
    const q3 = packA.puzzles[2];
    assert.equal(q3.hand.length, 14);
    assert.ok(q3.bestTiles.length >= 1);
    const gBest = Daily.gradeAnswer(q3, q3.bestTiles[0]);
    assert.equal(gBest.status, 'best');
  }

  // Q4: verify HK scoring against MahjongPlaygroundJudges
  {
    const q4 = packA.puzzles[3];
    assert.equal(q4.kind, 'score-hk');
    assert.ok(q4.choices.some(ch => ch.id === q4.correctId), `${dateKey} Q4: correctId must be in choices`);
    const fake = { hands: [[], [], [], []], melds: [[], [], [], []], roundWind: q4.roundWind, options: { hkSevenPairs: false } };
    fake.hands[q4.seat] = q4.hand;
    fake.melds[q4.seat] = q4.melds;
    const judged = Judges.judge('hk', fake, q4.seat, q4.source);
    const expectedId = judged.legal ? String(Math.min(10, judged.fan)) : '0';
    assert.equal(q4.correctId, expectedId, `${dateKey} Q4: HK score must match judges.js`);
  }

  // Q5: verify MCR or Sichuan scoring against real engine
  {
    const q5 = packA.puzzles[4];
    assert.ok(q5.choices.some(ch => ch.id === q5.correctId), `${dateKey} Q5: correctId must be in choices`);
    if (q5.kind === 'score-mcr') {
      mcrDays++;
      const res = MCR.evaluate(q5.hand, q5.melds, {
        source: q5.source, seatWind: q5.seatWind, roundWind: q5.roundWind,
        flowers: 0, winTile: q5.winTile, method: 'normal', lastTile: false
      });
      const expectedId = res.legal ? String(res.baseFan) : '0';
      assert.equal(q5.correctId, expectedId, `${dateKey} Q5: MCR score must match mcr-score.js`);
    } else {
      scDays++;
      assert.equal(q5.kind, 'score-sc');
      const fake = {
        hands: [q5.hand, [], [], []],
        melds: [q5.melds, [], [], []],
        missingSuit: [q5.missingSuit, 'm', 'p', 's'],
        active: [true, true, true, true],
        wall: ['m1', 'p1', 's1']
      };
      const judged = Judges.judge('sc', fake, 0, q5.source);
      assert.equal(q5.correctId, String(judged.settlement.points), `${dateKey} Q5: SC points must match judges.js`);
    }
  }
}
assert.ok(mcrDays >= 8 && scDays >= 8, `Expected balanced MCR (${mcrDays}) and Sichuan (${scDays}) rotation across 30 days`);

// 2. Verify share card formatting in all 3 languages (and zero Chinese in English)
{
  const pack = Daily.generateDailyPack('2026-12-01');
  const grades = [
    { status: 'best' }, { status: 'best' }, { status: 'ok' },
    { status: 'best' }, { status: 'miss' }
  ];
  const zh = Daily.formatShareText(pack, grades, 3, 'zh');
  const tw = Daily.formatShareText(pack, grades, 3, 'tw');
  const en = Daily.formatShareText(pack, grades, 3, 'en');
  assert.ok(zh.includes('🟩🟩🟨🟩🟥') && zh.includes('3/5') && zh.includes('连续打卡 3 天'));
  assert.ok(tw.includes('🟩🟩🟨🟩🟥') && tw.includes('連續打卡 3 天'));
  assert.ok(en.includes('🟩🟩🟨🟩🟥') && en.includes('3/5') && en.includes('Streak: 3 days'));
  assert.ok(!/[\u4e00-\u9fff]/.test(en), `English share text must contain zero Chinese chars: ${en}`);
}

// 3. Full Browser-VM E2E flow: #daily/2026-12-01 -> solve all 5 -> streak + idempotent Vault reward + copy + practice
{
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...indexHtml.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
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
  const ctx = vm.createContext({
    window: null,
    globalThis: null,
    console,
    Math,
    Date,
    setTimeout: () => 1,
    clearTimeout: () => {},
    navigator: { clipboard: { writeText: t => { copiedText = String(t); return Promise.resolve(); } } },
    document: {
      title: '',
      documentElement: { lang: 'zh-Hans' },
      querySelector: sel => sel.startsWith('#') ? nodes[sel.slice(1)] || null : mk('other'),
      getElementById: () => null
    },
    location: { origin: 'https://mahjongsteps.com', pathname: '/', search: '?lang=en', hash: '#daily/2026-12-01' },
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

  const click = dataset => {
    const el = {
      dataset,
      hasAttribute: k => k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset,
      getAttribute: () => null,
      focus: () => {}
    };
    listeners['app:click']({ target: { closest: sel => sel === 'button' ? el : null } });
    return appHtml;
  };

  assert.ok(appHtml.includes('Daily 5: WWYD &amp; Scoring Trainer'), 'English Daily 5 header should render');
  assert.ok(!/[\u4e00-\u9fff]/.test(appHtml.replace(/<[^>]+>/g, ' ')), 'English Daily 5 UI must have zero Chinese text');

  const st0 = ctx.MahjongDailyUI.getState();
  assert.equal(st0.pack.dateKey, '2026-12-01');
  const starsBefore = ctx.MahjongVault.getSnapshot().stars;

  for (let i = 0; i < 5; i++) {
    const p = st0.pack.puzzles[i];
    if (p.kind.startsWith('discard-')) {
      click({ dailyPick: p.bestTiles[0] });
    } else {
      click({ dailyChoice: p.correctId });
    }
    if (i < 4) click({ dailyNext: '' });
    else click({ dailySummary: '' });
  }

  assert.ok(appHtml.includes('5 / 5'), 'Summary should show 5 / 5 for all optimal answers');
  assert.ok(appHtml.includes('🟩 🟩 🟩 🟩 🟩'), 'Summary should display 5 green squares');
  const starsAfter = ctx.MahjongVault.getSnapshot().stars;
  assert.equal(starsAfter - starsBefore, 60, 'Completing Daily 5 with 5/5 should award +60 stars (40 + 20 bonus)');

  // Idempotency check: calling recordDailyComplete again for same date awards 0
  const dup = ctx.MahjongVault.recordDailyComplete('2026-12-01', 5, 5);
  assert.equal(dup.awarded, false);

  // Copy share card
  click({ dailyCopy: '' });
  assert.ok(copiedText.includes('Mahjong Steps Daily 5 #2026-12-01 · 5/5'));

  // Switch to Practice Mode
  click({ dailyPractice: '' });
  const stPractice = ctx.MahjongDailyUI.getState();
  assert.equal(stPractice.pack.mode, 'practice');
  assert.equal(stPractice.showSummary, false);
}

console.log(`PASS P1 Daily 5-Puzzle check: 30 days verified (MCR ${mcrDays}d / SC ${scDays}d), engine parity, trilingual share card & Vault E2E OK`);
