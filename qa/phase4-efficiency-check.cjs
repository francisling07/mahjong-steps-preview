'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const Eff = require('../playground/efficiency.js');
const Judges = require('../playground/judges.js');
const Engine = require('../playground/full-engine.js');
const Advisor = require('../playground/advisor.js');

// 1. Pure-JS Shanten & Ukeire exactness (concealed-only, melds never split)
{
  // Complete winning 4+1 hand -> shanten = -1
  const win14 = ['m1', 'm2', 'm3', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 's2', 's3', 's4', 'z1', 'z1'];
  assert.equal(Eff.calculateShanten(Eff.to34(win14), 0, { allowSevenPairs: false, allowOrphans: true }), -1);

  // Tenpai 13-tile hand waiting on p2/p5 -> shanten = 0, ukeire = 8 (no public discards)
  const tenpai13 = ['m1', 'm2', 'm3', 'p3', 'p4', 's2', 's3', 's4', 's7', 's8', 's9', 'z5', 'z5'];
  const c13 = Eff.to34(tenpai13);
  assert.equal(Eff.calculateShanten(c13, 0, { allowSevenPairs: false, allowOrphans: true }), 0);
  const ukFull = Eff.calculateUkeire(c13, 0, new Int8Array(34), { allowSevenPairs: false, allowOrphans: true, allowHonors: true });
  assert.equal(ukFull.ukeire, 8, 'Ryanmen p3-p4 wait should have 8 outs (4x p2 + 4x p5)');
  assert.deepEqual(ukFull.tiles.map(x => x.tile), ['p2', 'p5']);

  // Public visible discards reduce Ukeire accurately (3x p2 and 4x p5 seen -> only 1 out left)
  const vis = Eff.buildVisible34([['p2', 'p2', 'p2', 'p5', 'p5', 'p5', 'p5'], [], [], []], [[], [], [], []]);
  const ukSeen = Eff.calculateUkeire(c13, 0, vis, { allowSevenPairs: false, allowOrphans: true, allowHonors: true });
  assert.equal(ukSeen.ukeire, 1, 'Ukeire must subtract public discards');

  // With 1 exposed meld (10 concealed tiles), shanten must stay concealed-only and NEVER allow Seven Pairs
  const melded10 = ['m1', 'm1', 'p2', 'p2', 's3', 's3', 's5', 's5', 'z1', 'z1'];
  assert.equal(Eff.calculateShanten(Eff.to34(melded10), 1, { allowSevenPairs: true, allowOrphans: true }), 2,
    'Exposed meld must disable Seven Pairs and count only remaining standard melds');

  // Seven Pairs shanten toggles properly (without 7-pairs, 7 unrelated pairs = 1 head + 4 taatsu = 3-shanten)
  const sp14 = ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z5'];
  assert.equal(Eff.calculateShanten(Eff.to34(sp14), 0, { allowSevenPairs: false, allowOrphans: true }), 3,
    'Without Seven Pairs enabled, 7 unrelated pairs is 3-shanten in standard 4+1 structure');
  assert.equal(Eff.calculateShanten(Eff.to34(sp14), 0, { allowSevenPairs: true, allowOrphans: true }), -1,
    'With Seven Pairs enabled, 7 pairs has shanten = -1');

  // Thirteen Orphans shanten
  const ko13 = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  assert.equal(Eff.calculateShanten(Eff.to34(ko13), 0, { allowSevenPairs: false, allowOrphans: true }), 0,
    '13-way Thirteen Orphans wait should be shanten = 0');

  // Sichuan missing suit tiles never form valid melds in shanten calculation
  const scHand = ['m1', 'm2', 'm3', 'p1', 'p2', 'p3', 'p5', 'p6', 'p7', 's2', 's3', 's4', 's9', 's9'];
  assert.equal(Eff.calculateShanten(Eff.to34(scHand), 0, { allowSevenPairs: true, allowOrphans: false, missingSuit: 'm' }), 1,
    'Missing suit meld m1-m2-m3 must not count toward winning shanten in Sichuan');

  // Claim simulation keeps locked meld separated
  const claimHand = ['m2', 'm3', 'p4', 'p5', 'p6', 's2', 's3', 's4', 's7', 's8', 's9', 'z5', 'z5'];
  const afterChi = Eff.evaluateClaim(claimHand, 0, new Int8Array(34), 'm4', ['m2', 'm3'], { allowSevenPairs: false, allowOrphans: true, allowHonors: true });
  assert.ok(afterChi && afterChi.shanten === 0, 'Claiming m4 to complete m2-m3-m4 should evaluate post-claim shanten accurately');
}

// 2. HK Seven Pairs house-rule toggle (default OFF vs opt-in ON)
{
  const sp14 = ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z5'];
  const spHalfFlush = ['m1', 'm1', 'm2', 'm2', 'm4', 'm4', 'm6', 'm6', 'm8', 'm8', 'z1', 'z1', 'z5', 'z5'];
  const spFullFlush = ['p1', 'p1', 'p2', 'p2', 'p4', 'p4', 'p5', 'p5', 'p7', 'p7', 'p8', 'p8', 'p9', 'p9'];

  // Default OFF: classic HKMA rejects Seven Pairs
  assert.equal(Judges.hkScore(sp14, [], 0, 'discard', 'z1', { hkSevenPairs: false }), null);
  assert.equal(Judges.hkScore(sp14, [], 0, 'discard', 'z1'), null);

  // Opt-in ON: 4 faan base, +1 self-draw, +3 half-flush, +7 full-flush (capped at 10)
  const jDiscard = Judges.hkScore(sp14, [], 0, 'discard', 'z1', { hkSevenPairs: true });
  assert.ok(jDiscard && jDiscard.legal && jDiscard.fan === 4 && jDiscard.breakdown.some(x => x.id === 'sevenPairs'),
    'HK Seven Pairs discard should be legal 4 faan');

  const jSelf = Judges.hkScore(sp14, [], 0, 'selfDraw', 'z1', { hkSevenPairs: true });
  assert.ok(jSelf && jSelf.legal && jSelf.fan === 5, 'HK Seven Pairs self-draw should be 5 faan');

  const jHalf = Judges.hkScore(spHalfFlush, [], 0, 'discard', 'z1', { hkSevenPairs: true });
  assert.ok(jHalf && jHalf.legal && jHalf.fan === 7, 'HK Half-Flush Seven Pairs should be 7 faan (4 + 3)');

  const jFull = Judges.hkScore(spFullFlush, [], 0, 'selfDraw', 'z1', { hkSevenPairs: true });
  assert.ok(jFull && jFull.legal && jFull.fan === 10, 'HK Full-Flush Seven Pairs should cap at 10 faan');

  // Engine + Advisor respect state.options.hkSevenPairs
  const sOff = Engine.start('hk', 12, { hkSevenPairs: false });
  sOff.hands[0] = sp14.slice();
  assert.equal(Engine.available(sOff).canWin, false, 'Engine must reject HK Seven Pairs when option is off');

  const sOn = Engine.start('hk', 12, { hkSevenPairs: true });
  sOn.hands[0] = sp14.slice();
  assert.equal(Engine.available(sOn).canWin, true, 'Engine must allow HK Seven Pairs win when option is on');
  const winRes = Engine.act(sOn, { type: 'win' });
  assert.equal(winRes.accepted, true);
  assert.equal(winRes.state.phase, 'ended');
  assert.equal(winRes.state.winners[0].judged.fan, 5);

  // Advisor waitsForDiscard recognizes Seven Pairs tenpai when hkSevenPairs is enabled
  const sWait = Engine.start('hk', 13, { hkSevenPairs: true });
  sWait.hands[0] = ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z2'];
  const wInfo = Advisor.waitsForDiscard(sWait, 13); // discard z2 -> wait on z5
  assert.ok(wInfo && wInfo.waits.some(w => w.tile === 'z5' && w.legal), 'Advisor tenpai wait must recognize legal HK Seven Pairs wait');
}

// 3. Upgraded Advisor returns shanten, ukeire, ukeireTiles, candidates & UI renders them + HK toggle
{
  const s = Engine.start('hk', 5, {});
  const ad = Advisor.advice(s);
  assert.ok(ad && typeof ad.shanten === 'number' && typeof ad.ukeire === 'number', 'Advisor must return numeric shanten and ukeire');
  assert.ok(Array.isArray(ad.ukeireTiles) && Array.isArray(ad.candidates) && ad.candidates.length >= 2,
    'Advisor must return ukeireTiles and top discard candidates');

  // Boot UI in VM and verify HK Seven Pairs toggle & Efficiency advice box render
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const store = new Map();
  let appHtml = '';
  const el = {
    innerHTML: '',
    value: 'zh',
    textContent: '',
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    scrollIntoView() {}
  };
  const appEl = {
    get innerHTML() { return appHtml; },
    set innerHTML(v) { appHtml = v; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  const document = {
    title: '',
    documentElement: { lang: 'zh-Hans' },
    querySelector(sel) { return sel === '#app' ? appEl : el; }
  };
  const ctx = vm.createContext({
    window: null,
    document,
    location: { hash: '' },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console,
    Math,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(root, src), 'utf8'), ctx, { filename: src });
  }
  const UI = ctx.MahjongFullPlayUI;
  UI.enter('hk');
  const setupHtml = UI.html();
  assert.ok(setupHtml.includes('data-full-option="hkSevenPairs"'), 'HK setup must expose hkSevenPairs toggle');
  UI.dispatch({ dataset: { fullOption: 'hkSevenPairs' } });
  UI.dispatch({ dataset: { fullStart: '' } });
  assert.equal(UI.getState().options.hkSevenPairs, true, 'Toggling hkSevenPairs must start HK game with option enabled');
  UI.dispatch({ dataset: { fullAdvice: '' } });
  const gameHtml = UI.html();
  assert.ok(gameHtml.includes('七对') && gameHtml.includes('fp-eff-box') && gameHtml.includes('fp-eff-cands'),
    'Active game must display HK Seven Pairs badge and tile-efficiency advice breakdown');
  assert.ok(gameHtml.includes('AI 建议'), 'Toolbar button must be labeled AI 建议');

  // 3b. Claim-phase AI advice & automatic AI 推荐 badge on claim buttons
  const scClaim = Engine.start('hk', 18, {});
  // Value honor pung (Red dragon z5) + Half Flush direction -> AI should recommend Pung + show AI 推荐 badge
  scClaim.hands[0] = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'p9', 's9', 'z1', 'z5', 'z5'];
  scClaim.melds[0] = [];
  scClaim.phase = 'claim';
  scClaim.pending = { discarder: 2, tile: 'z5', robKong: false };
  const claimAd = Advisor.advice(scClaim);
  assert.ok(claimAd && claimAd.kind === 'claim' && claimAd.actionKind === 'pung',
    `Expected AI to recommend pung on Red dragon z5, got ${claimAd?.actionKind}`);
  assert.ok(claimAd.afterDiscard && claimAd.claimOptions.length >= 2, 'Claim advice must provide afterDiscard and option comparison');

  // Mixed-suit non-value chow in HK -> AI should recommend Pass to protect Concealed / 3-faan route
  const hkNoFanChow = Engine.start('hk', 19, {});
  hkNoFanChow.hands[0] = ['m2', 'm3', 'p4', 'p5', 'p8', 's2', 's3', 's6', 's7', 'm8', 'm9', 'z2', 'z2'];
  hkNoFanChow.melds[0] = [];
  hkNoFanChow.phase = 'claim';
  hkNoFanChow.pending = { discarder: 3, tile: 'm4', robKong: false };
  const passAd = Advisor.advice(hkNoFanChow);
  assert.ok(passAd && passAd.kind === 'claim' && passAd.actionKind === 'pass',
    `Expected AI to recommend pass on low-fan mixed HK chow, got ${passAd?.actionKind}`);

  // Sichuan concealed kong on own turn -> AI should recommend kong
  const scKong = Engine.start('sc', 20, {});
  scKong.phase = 'turn';
  scKong.turn = 0;
  scKong.missingSuit = ['m', 'p', 's', 'm'];
  scKong.hands[0] = ['p2', 'p2', 'p2', 'p2', 'p5', 'p6', 'p7', 's2', 's3', 's4', 's6', 's7', 's9', 's9'];
  scKong.melds[0] = [];
  const kongAd = Advisor.advice(scKong);
  assert.ok(kongAd && kongAd.kind === 'kong' && kongAd.tile === 'p2',
    `Expected AI to recommend concealed kong p2 in Sichuan, got ${kongAd?.kind}`);

  // UI renders AI 推荐 badge automatically on claim buttons AND enables AI 建议 button in claim phase
  const liveState = UI.getState();
  liveState.hands[0] = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'p9', 's9', 'z1', 'z5', 'z5'];
  liveState.melds[0] = [];
  liveState.phase = 'claim';
  liveState.pending = { discarder: 2, tile: 'z5', robKong: false };
  const claimUiHtml = UI.html();
  assert.ok(claimUiHtml.includes('fp-ai-badge') && claimUiHtml.includes('AI 推荐'),
    'Claim action bar must automatically display AI 推荐 badge on recommended button');
  assert.ok(!claimUiHtml.includes('data-full-advice aria-pressed="true" hidden') && !claimUiHtml.includes('data-full-advice aria-pressed="false" hidden'),
    'AI 建议 button must stay visible during claim phase with callable actions');

  // 3c. Target-Route Engine: MUST steer away from HK 1-2 faan dead tenpai into legal 3-faan route!
  const deadTrap = Engine.start('hk', 21, {});
  // Screenshot hand + m2: discarding m2 gives 0-shanten dead tenpai (1 faan discard / 2 faan self-draw);
  // discarding m1 gives legal 3-faan tenpai on m3 (All Sequences + Concealed + Self-Draw = 3 faan)!
  deadTrap.hands[0] = ['m1', 'm1', 'm2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 's2', 's3', 's4', 'z2', 'z2'];
  deadTrap.melds[0] = [];
  deadTrap.phase = 'turn';
  deadTrap.turn = 0;
  const trapAd = Advisor.advice(deadTrap);
  assert.ok(trapAd && trapAd.kind === 'discard', 'Expected discard advice on dead-tenpai trap hand');
  assert.equal(trapAd.tile, 'm1', `AI must discard m1 for legal 3-faan All Sequences self-draw instead of dead tenpai m2 (got ${trapAd.tile})`);
  assert.equal(trapAd.route?.id, 'allSequences', `Expected target route allSequences, got ${trapAd.route?.id}`);
  assert.equal(trapAd.route?.legalWinMode, 'selfDraw', 'Legal win mode must flag self-draw required for 3 faan');
  assert.ok(trapAd.ukeireTiles.some(x => x.tile === 'm3'), 'Route ukeire must identify m3 as legal winning out');

  // HK Half Flush 3-faan route: AI targets m Half Flush (priority over self-draw-only All Sequences) and sheds off-suit tiles
  const hkFlush = Engine.start('hk', 22, {});
  hkFlush.hands[0] = ['m1', 'm2', 'm3', 'm4', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'z1', 'z1', 'p4', 's8'];
  hkFlush.melds[0] = [];
  hkFlush.phase = 'turn';
  hkFlush.turn = 0;
  const flushAd = Advisor.advice(hkFlush);
  assert.ok(flushAd && ['p4', 's8'].includes(flushAd.tile),
    `Expected HK Half Flush route to shed off-suit tile, got ${flushAd?.tile}`);
  assert.ok(['halfFlush', 'fullFlush'].includes(flushAd.route?.id),
    `Expected HK flush route, got ${flushAd.route?.id}`);

  // UI displays target route pill (.fp-eff-route) inside AI advice panel
  liveState.hands[0] = deadTrap.hands[0].slice();
  liveState.melds[0] = [];
  liveState.phase = 'turn';
  liveState.turn = 0;
  liveState.pending = null;
  const routeUiHtml = UI.html();
  assert.ok(routeUiHtml.includes('fp-eff-route') && routeUiHtml.includes('目标路线'),
    'AI advice panel must display target scoring route pill');

  // Toolbar layout: AI advice button is leftmost with golden .fp-ai-chip; pace & sound are rightmost
  const toolsMatch = routeUiHtml.match(/<div class="fp-game-tools">([\s\S]*?)<\/div>/);
  assert.ok(toolsMatch, 'Toolbar container must exist');
  const toolsInner = toolsMatch[1];
  const idxAdvice = toolsInner.indexOf('data-full-advice');
  const idxRestart = toolsInner.indexOf('data-full-restart');
  const idxPace = toolsInner.indexOf('data-full-pace');
  const idxSound = toolsInner.indexOf('data-full-sound');
  assert.ok(idxAdvice >= 0 && idxAdvice < idxRestart && idxRestart < idxPace && idxPace < idxSound,
    'Toolbar must order AI advice on the left and pace/sound at the rightmost end');
  assert.ok(toolsInner.includes('fp-ai-chip') && toolsInner.includes('fp-advice-btn'),
    'AI advice button must render highlighted golden AI chip');

  // English UI audit: ZERO leaked Chinese characters in HK/SC/MCR settlement & advice panels
  UI.setLang('en');
  const enTurnHtml = UI.html();
  const enTurnText = enTurnHtml.replace(/<[^>]+>/g, ' ');
  assert.ok(!/[\u4e00-\u9fff\uff1a\u3001]/.test(enTurnText),
    `English table turn UI must not leak Chinese characters/punctuation: ${enTurnText.match(/[\u4e00-\u9fff\uff1a\u3001].{0,15}/)?.[0]}`);

  // Simulate HK 6-faan win settlement in English -> must show "6 faan", NEVER "6 番"
  const hkWinState = Engine.start('hk', 25, {});
  hkWinState.phase = 'ended';
  hkWinState.result = { type: 'win', winners: [], points: [192, -64, -64, -64], wallRemaining: 40 };
  hkWinState.winners = [{
    seat: 0,
    source: 'selfDraw',
    discarder: null,
    tile: 'm9',
    judged: { legal: true, fan: 6, breakdown: [{ id: 'halfFlush', fan: 3 }, { id: 'dragon', fan: 1 }, { id: 'concealed', fan: 1 }, { id: 'selfDraw', fan: 1 }] }
  }];
  Object.assign(liveState, hkWinState);
  const enWinHtml = UI.html();
  assert.ok(enWinHtml.includes('6 faan') && !enWinHtml.includes('番'),
    'English HK win modal must show "6 faan" instead of "6 番"');
  const enWinText = enWinHtml.replace(/<[^>]+>/g, ' ');
  assert.ok(!/[\u4e00-\u9fff\uff1a\u3001]/.test(enWinText),
    `English HK win modal must not leak Chinese characters: ${enWinText.match(/[\u4e00-\u9fff\uff1a\u3001].{0,15}/)?.[0]}`);

  // Sichuan win in English must localize base pattern ("Seven pairs", not "sevenPairs")
  const scWinState = Engine.start('sc', 26, {});
  scWinState.phase = 'ended';
  scWinState.result = { type: 'three-wins', winners: [], points: [15, -5, -5, -5], wallRemaining: 30 };
  scWinState.winners = [{
    seat: 0,
    source: 'selfDraw',
    discarder: null,
    tile: 's9',
    judged: { legal: true, base: 'sevenPairs', roots: 1, extras: [] }
  }];
  Object.assign(liveState, scWinState);
  const enScHtml = UI.html();
  assert.ok(enScHtml.includes('Seven pairs') && !enScHtml.includes('sevenPairs'),
    'English Sichuan settlement must localize base name instead of raw key');
  UI.setLang('zh');
}

// 4. Upgraded BotAI 40-hand benchmark across all 4 rulesets
{
  const bench = {};
  for (const mode of ['hk', 'sc', 'am', 'mcr']) {
    let wins = 0;
    let draws = 0;
    for (let seed = 0; seed < 40; seed++) {
      let s = Engine.start(mode, seed, {});
      let steps = 0;
      while (s.phase !== 'ended' && steps++ < 320) {
        const a = Engine.available(s);
        let action;
        if (a.phase === 'exchange') action = { type: 'exchange', indices: [0, 1, 2] };
        else if (a.phase === 'missing') action = { type: 'missing', suit: a.suits[0] };
        else if (a.phase === 'charleston') {
          const nonJoker = s.hands[0].map((t, i) => t === 'j1' ? -1 : i).filter(i => i >= 0).slice(0, 3);
          action = { type: 'charleston', indices: nonJoker };
        } else if (a.phase === 'claim') action = { type: 'claim', id: 'pass' };
        else action = { type: 'discard', index: a.discards[0] };
        const res = Engine.act(s, action);
        assert.equal(res.accepted, true, `${mode} seed ${seed}: ${res.reason}`);
        s = res.state;
      }
      assert.equal(s.phase, 'ended', `${mode} seed ${seed} did not end`);
      assert.equal(s.points.reduce((x, y) => x + y, 0), 0, `${mode} seed ${seed} point conservation`);
      if (s.winners.length > 0) wins++;
      else draws++;
    }
    bench[mode] = { wins, draws };
  }
  assert.ok(bench.sc.wins >= 12, `Upgraded Sichuan BotAI should beat old 4/40 baseline cleanly (got ${bench.sc.wins}/40)`);
  assert.ok(bench.hk.wins >= 20, `Upgraded HK BotAI should maintain strong win rate (got ${bench.hk.wins}/40)`);
  console.log('PASS Phase 4 efficiency engine, HK Seven Pairs & BotAI benchmark:', JSON.stringify(bench));
}
