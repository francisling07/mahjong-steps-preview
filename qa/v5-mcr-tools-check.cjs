'use strict';

const assert = require('node:assert/strict');
const Score = require('../course/mcr-score.js');
const Eff = require('../playground/efficiency.js');
const CalcTool = require('../tools/mcr-fan-calculator.js');
const QuizTool = require('../tools/mcr-fan-quiz.js');
const EffTool = require('../tools/mcr-efficiency-trainer.js');

function makeMockRoot(attrs) {
  const listeners = Object.create(null);
  return {
    dataset: Object.assign({}, attrs),
    innerHTML: '',
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    trigger(type, evt) { (listeners[type] || []).forEach(fn => fn(evt)); }
  };
}

function assertNoChinese(html, label) {
  const stripped = html.replace(/<[^>]+>/g, ' ');
  const leak = stripped.match(/[\u4e00-\u9fff].{0,15}/);
  assert.ok(!leak, `${label}: leaked Chinese text in EN render: ${leak ? leak[0] : ''}`);
}

// 1. MCR 81-Fan Calculator checks
{
  assert.equal(CalcTool.PRESETS.length, 4, 'Calculator must expose 4 presets');
  for (const p of CalcTool.PRESETS) {
    const ev = Score.evaluate(p.concealed, p.melds, {
      source: p.source, roundWind: p.roundWind, seatWind: p.seatWind,
      flowers: p.flowers, winTile: p.winTile, method: p.method, lastTile: p.lastTile
    });
    assert.equal(ev.shapeValid, true, `Preset ${p.id} must be shapeValid`);
    if (p.id === 'fraud-7pt') {
      assert.equal(ev.legal, false, 'Preset 2 (fraud-7pt) must be illegal (<8 base fan)');
      assert.equal(ev.baseFan, 7, 'Preset 2 baseFan must be 7');
      assert.equal(ev.flowerFan, 2, 'Preset 2 flowerFan must be 2');
    } else {
      assert.equal(ev.legal, true, `Preset ${p.id} must be legal (>=8 base fan)`);
    }
    if (p.id === 'non-rep-flush') {
      assert.ok(ev.excluded.some(x => x.no === 76), 'Preset 3 must list excluded No Honors (#76)');
    }
  }

  // Query round-trip
  const qStr = CalcTool.encodeStateQuery(CalcTool.PRESETS[1]);
  const decoded = CalcTool.decodeStateQuery('?' + qStr);
  assert.deepEqual(decoded.concealed, CalcTool.PRESETS[1].concealed, 'Query round-trip concealed tiles');
  assert.equal(decoded.melds.length, 2, 'Query round-trip melds length');
  assert.equal(decoded.flowers, 2, 'Query round-trip flowers');
  assert.equal(decoded.source, 'selfDraw', 'Query round-trip source');

  // Mount in zh & en
  global.document = { documentElement: { dataset: { lang: 'en' } } };
  const rootEn = makeMockRoot({ tool: 'mcr-calc', lang: 'en', rootRel: '../../../' });
  CalcTool.mount(rootEn, { lang: 'en', rootRel: '../../../' });
  assert.ok(rootEn.innerHTML.includes('mj-mcr-fan-item is-valid'), 'Calculator EN mount must render valid fan cards');
  assertNoChinese(rootEn.innerHTML, 'MCR Calculator EN');

  const rootZh = makeMockRoot({ tool: 'mcr-calc', lang: 'zh', rootRel: '../../' });
  const inst = CalcTool.mount(rootZh, { lang: 'zh', rootRel: '../../' });
  assert.ok(rootZh.innerHTML.includes('mj-mcr-fan-item is-valid'), 'Calculator ZH mount must render valid fan cards');
  assert.ok(inst.getState().concealed.length === 14, 'Calculator default preset must load 14 concealed tiles');
}

// 2. MCR Scoring Quiz & Daily 5 checks
{
  assert.ok(QuizTool.QUESTION_BANK.length >= 24, 'Quiz QUESTION_BANK must have >= 24 handcrafted hands');
  let fraudCount = 0;
  let excludedCount = 0;
  for (const q of QuizTool.QUESTION_BANK) {
    const ev = QuizTool.evaluateQuestion(q);
    assert.equal(ev.shapeValid, true, `Quiz question ${q.id} must be shapeValid`);
    if (!ev.legal) fraudCount++;
    if (ev.excluded && ev.excluded.length > 0) excludedCount++;
  }
  assert.ok(fraudCount >= 3, `Quiz bank must include >=3 fraud (<8pt) trap hands (found ${fraudCount})`);
  assert.ok(excludedCount >= 10, `Quiz bank must include >=10 hands with non-repetition exclusions (found ${excludedCount})`);

  // Deterministic UTC Daily 5
  const p1 = QuizTool.buildDailyPack('2026-12-22');
  const p2 = QuizTool.buildDailyPack('2026-12-22');
  assert.equal(p1.length, 5, 'Daily 5 pack must have 5 questions');
  assert.deepEqual(p1.map(q => q.id), p2.map(q => q.id), 'Daily 5 must be deterministic for same UTC date');

  // Targeted ?fan={no} deep links
  for (const fanNo of [1, 18, 22, 35, 39, 53]) {
    const tPack = QuizTool.buildTargetedFanPack(fanNo);
    assert.ok(tPack.length >= 1, `?fan=${fanNo} must produce at least 1 question`);
    const ev0 = QuizTool.evaluateQuestion(tPack[0]);
    assert.equal(ev0.shapeValid, true, `?fan=${fanNo} first question must be shapeValid`);
  }

  // Mount in en & verify zero Chinese leak
  const qRootEn = makeMockRoot({ tool: 'mcr-quiz', lang: 'en', rootRel: '../../../' });
  QuizTool.mount(qRootEn, { lang: 'en', rootRel: '../../../' });
  assert.ok(qRootEn.innerHTML.includes('mj-mcr-score-input'), 'Quiz EN mount must render Fast Score input');
  assertNoChinese(qRootEn.innerHTML, 'MCR Quiz EN');
}

// 3. MCR 8-Fan Efficiency Trainer checks
{
  assert.ok(EffTool.SCENARIOS.length >= 12, 'Efficiency trainer must include >= 12 curated scenarios');
  for (const sc of EffTool.SCENARIOS) {
    assert.equal(sc.tiles.length, 14, `Scenario ${sc.id} must have 14 tiles`);
    const ranked = Eff.analyzeMcrDiscards(sc.tiles, [], null, { seatWind: sc.seatWind, roundWind: sc.roundWind });
    assert.ok(ranked.length >= 4, `Scenario ${sc.id} must rank multiple discards`);
    assert.ok(ranked[0].bestRoute && ranked[0].bestRoute.label && ranked[0].bestRoute.label.en, `Scenario ${sc.id} top discard must identify an 8-pt route`);
  }

  // Random generator
  const randSc = EffTool.generateRandomMultiRouteHand(20261222);
  assert.equal(randSc.tiles.length, 14, 'Random multi-route deal must have 14 tiles');

  // Mount in en, pick a discard, then draw next turn
  const eRootEn = makeMockRoot({ tool: 'mcr-eff', lang: 'en', rootRel: '../../../' });
  const eInst = EffTool.mount(eRootEn, { lang: 'en', rootRel: '../../../' });
  assert.ok(eRootEn.innerHTML.includes('mj-mcr-eff-tile'), 'Efficiency trainer EN must render 14 clickable tiles');
  assertNoChinese(eRootEn.innerHTML, 'MCR Efficiency EN (initial)');

  eInst.pickDiscard(0);
  assert.ok(eRootEn.innerHTML.includes('mj-mcr-eff-table'), 'Efficiency trainer must render comparison table after discard');
  assertNoChinese(eRootEn.innerHTML, 'MCR Efficiency EN (after discard)');

  eInst.drawNextTurn();
  assert.equal(eInst.state.turn, 1, 'drawNextTurn must advance turn to 1');
  assert.equal(eInst.state.hand.length, 14, 'Hand must return to 14 tiles after follow-up draw');
  assertNoChinese(eRootEn.innerHTML, 'MCR Efficiency EN (turn 2)');
}

console.log('PASS V5 MCR tools check: Calculator (4 presets + URL sync), Quiz (24 live-verified hands + UTC Daily 5 + ?fan= deep links), Efficiency Trainer (12 curated + random + 5-turn follow-up), zero EN leaks');
