'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const Vault = require(path.join(root, 'playground/vault.js'));

// 1. Unit tests for MahjongVault core economy, pity, duplicate refund & 4-ruleset card unlocking
{
  let snap = Vault.reset();
  assert.equal(snap.tickets, 1, 'New player starts with 1 welcome blind-box ticket');
  assert.deepEqual(snap.ownedThemes, ['emerald'], 'Classic Emerald is owned by default');
  assert.equal(snap.equippedTheme, 'emerald', 'Classic Emerald is equipped by default');
  assert.equal(snap.totalThemeCount, 8, 'Vault defines 8 table themes');
  assert.equal(snap.totalCardCount, 20, 'Vault defines 20 R/SR/SSR pattern flashcards');

  // Guide bonus is one-time
  const b1 = Vault.claimGuideBonus();
  const b2 = Vault.claimGuideBonus();
  assert.equal(b1.claimed, true, 'First guide bonus claim succeeds');
  assert.equal(b1.tickets, 2, 'Guide bonus adds +1 ticket');
  assert.equal(b2.claimed, false, 'Second guide bonus claim is ignored');

  // Deterministic SSR pull (roll < 0.14)
  const ssrPull = Vault.openBlindBox(() => 0.01);
  assert.equal(ssrPull.ok, true);
  assert.equal(ssrPull.theme.rarity, 'SSR', 'Low RNG roll hits SSR pool');
  assert.equal(ssrPull.isNew, true, 'First SSR pull is brand new');
  assert.equal(Vault.getEquippedTheme(), ssrPull.theme.id, 'Newly unlocked theme auto-equips');

  // Equip check: owned succeeds, unowned fails
  assert.equal(Vault.equipTheme('emerald'), true);
  assert.equal(Vault.getEquippedTheme(), 'emerald');
  assert.equal(Vault.equipTheme('sakura'), false, 'Cannot equip unowned theme');

  // Duplicate pull refund & star->ticket conversion
  Vault.reset();
  // Force duplicate emerald (R tier, roll=0.90, dup-protection roll=0.90 >= 0.72, pick idx 0 = emerald)
  const dup1 = Vault.openBlindBox(() => 0.90);
  // Pick index 0 on pool length 3 needs last roll < 1/3: let's supply sequence
  Vault.reset();
  const seq = [0.90, 0.90, 0.0]; // R tier -> skip unowned preference -> index 0 ('emerald')
  let idx = 0;
  const dupPull = Vault.openBlindBox(() => seq[idx++]);
  assert.equal(dupPull.ok, true);
  assert.equal(dupPull.theme.id, 'emerald');
  assert.equal(dupPull.isNew, false, 'Pulling emerald again is a duplicate');
  assert.equal(dupPull.duplicateStars, 50, 'Duplicate R theme refunds 50 stars');
  assert.equal(dupPull.ticketsLeft, 0);

  // No-ticket guard
  const emptyPull = Vault.openBlindBox();
  assert.equal(emptyPull.ok, false);
  assert.equal(emptyPull.reason, 'no-tickets');

  // 5-pull pity check: 4 R pulls raise pity to 4, 5th pull guarantees unowned SR/SSR even with high RNG roll
  Vault.reset();
  // Grant tickets via recordRoundEnd (HK SSR win gives >= 2 tickets + stars)
  const hkSsrWin = {
    mode: 'hk',
    phase: 'ended',
    winners: [{
      seat: 0,
      source: 'selfDraw',
      judged: {
        fan: 10,
        breakdown: [{ id: 'fullFlush' }, { id: 'allTriplets' }]
      }
    }]
  };
  const r1 = Vault.recordRoundEnd(hkSsrWin);
  assert.equal(r1.won, true);
  assert.equal(r1.dailyBonus, true, 'First completed hand of the day grants daily +60 stars');
  assert.ok(r1.ticketsEarned >= 3, 'First HK 10-faan Full Flush unlocks SSR cards and awards instant tickets');
  const unlockedIds = r1.newlyUnlocked.map(c => c.id);
  for (const need of ['win_first', 'self_draw', 'full_flush', 'all_triplets', 'hk_high_fan', 'hk_limit']) {
    assert.ok(unlockedIds.includes(need), `HK SSR win must unlock card ${need}`);
  }
  // Ensure we have >= 5 tickets for pity test
  Vault.claimGuideBonus();
  assert.ok(Vault.getSnapshot().tickets >= 5, 'Enough tickets for 5-pull pity test');

  for (let i = 0; i < 4; i++) {
    const rSeq = [0.90, 0.90, 0.0]; // always R duplicate emerald -> pity++
    let j = 0;
    const p = Vault.openBlindBox(() => rSeq[j++]);
    assert.equal(p.theme.rarity, 'R', `Pull ${i + 1} is R`);
    assert.equal(p.pityTriggered, false);
  }
  assert.equal(Vault.getSnapshot().pity, 4, 'After 4 R pulls, pity reaches threshold 4');
  const pityPull = Vault.openBlindBox(() => 0.99);
  assert.equal(pityPull.ok, true);
  assert.equal(pityPull.pityTriggered, true, '5th pull triggers pity guarantee');
  assert.ok(pityPull.theme.rarity === 'SR' || pityPull.theme.rarity === 'SSR', 'Pity guarantees SR or SSR');
  assert.equal(pityPull.isNew, true, 'Pity guarantees an unowned high-rarity theme');
  assert.equal(pityPull.pity, 0, 'Pity counter resets after hitting SR/SSR');

  // Verify SC, MCR, AM card unlocking & daily bonus non-duplication
  const scRes = Vault.recordRoundEnd({
    mode: 'sc',
    phase: 'ended',
    winners: [{ seat: 0, source: 'discard', judged: { base: 'sevenPairs', roots: 2 } }]
  });
  assert.equal(scRes.dailyBonus, false, 'Daily bonus only triggers once per day');
  for (const need of ['sc_ordinary', 'sc_roots', 'seven_pairs']) {
    assert.ok(scRes.newlyUnlocked.some(c => c.id === need), `Sichuan win must unlock ${need}`);
  }

  const mcrRes = Vault.recordRoundEnd({
    mode: 'mcr',
    phase: 'ended',
    winners: [{ seat: 0, source: 'selfDraw', judged: { totalFan: 24, breakdown: [{ no: 25 }] } }]
  });
  for (const need of ['mcr_8pt', 'mcr_straight', 'mcr_high']) {
    assert.ok(mcrRes.newlyUnlocked.some(c => c.id === need), `MCR win must unlock ${need}`);
  }

  const amRes = Vault.recordRoundEnd({
    mode: 'am',
    phase: 'ended',
    winners: [{ seat: 0, source: 'discard', judged: { lineId: 'seven-pairs', jokerless: true } }]
  });
  for (const need of ['am_card_win', 'am_jokerless']) {
    assert.ok(amRes.newlyUnlocked.some(c => c.id === need), `American win must unlock ${need}`);
  }
}

// 2. Full App VM integration test: #vault route, blind box UI, card album, table theme & zero English leaks
function bootApp(initialHash) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const store = new Map();
  const listeners = {};
  let appHtml = '';

  function mkElem(id) {
    return {
      id,
      value: 'zh',
      textContent: '',
      get innerHTML() { return id === 'app' ? appHtml : ''; },
      set innerHTML(v) { if (id === 'app') appHtml = v; },
      addEventListener(name, fn) { listeners[id + ':' + name] = fn; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      scrollIntoView() {}
    };
  }
  const nodes = {
    app: mkElem('app'),
    lang: mkElem('lang'),
    homeBtn: mkElem('homeBtn'),
    guideBtn: mkElem('guideBtn'),
    vaultBtn: mkElem('vaultBtn'),
    learnBtn: mkElem('learnBtn'),
    foot: mkElem('foot')
  };
  const document = {
    title: '',
    documentElement: { lang: 'zh-Hans' },
    querySelector(sel) {
      if (sel === '.brand') return mkElem('brand');
      if (sel.startsWith('#')) return nodes[sel.slice(1)] || null;
      return null;
    },
    getElementById() { return { scrollIntoView() {} }; }
  };
  const ctx = vm.createContext({
    window: null,
    document,
    location: { hash: initialHash || '' },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console,
    Math,
    Date,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(root, src), 'utf8'), ctx, { filename: src });
  }
  function click(dataset) {
    const el = {
      dataset,
      hasAttribute(k) { return k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset; },
      getAttribute() { return null; },
      focus() {}
    };
    listeners['app:click']({ target: { closest(sel) { return sel === 'button' ? el : null; } } });
    return appHtml;
  }
  return { ctx, nodes, listeners, click, getHtml: () => appHtml };
}

{
  const app = bootApp('#vault');
  assert.ok(app.nodes.vaultBtn.textContent.includes('(1)'), 'Nav badge displays welcome ticket count');
  let html = app.getHtml();
  assert.ok(html.includes('data-vault-open') && html.includes('vt-theme-grid'), 'Vault opens on Blind Box tab with open button and 8 theme shelf');
  assert.equal((html.match(/class="vt-theme-card/g) || []).length, 8, 'All 8 table themes are displayed');

  // Open 1 blind box
  html = app.click({ vaultOpen: '' });
  assert.ok(html.includes('vt-reveal'), 'Opening blind box displays reveal celebration card');
  const equipped = app.ctx.MahjongVault.getEquippedTheme();
  assert.ok(app.ctx.MahjongVault.THEME_MAP[equipped], 'Equipped theme is a valid theme ID');

  // Click "Play with this table" and start a live hand -> .fp-game applies data-table-theme
  app.click({ vaultPlay: '' });
  html = app.click({ fullStart: '' });
  assert.ok(html.includes(`data-table-theme="${equipped}"`), `Live table applies equipped theme data-table-theme="${equipped}"`);

  // Switch back to Vault via nav button & inspect Pattern Cards tab
  app.listeners['vaultBtn:click']();
  html = app.click({ vaultTab: 'cards' });
  assert.equal((html.match(/data-vault-card="/g) || []).length, 20, 'Cards tab renders all 20 flashcards');

  html = app.click({ vaultFilter: 'SSR' });
  assert.equal((html.match(/data-vault-card="/g) || []).length, 5, 'SSR filter shows exactly 5 SSR gold flashcards');

  // Unlock an SSR card and verify 'owned' filter displays it
  app.ctx.MahjongVault.recordRoundEnd({
    mode: 'hk',
    phase: 'ended',
    winners: [{ seat: 0, source: 'selfDraw', judged: { fan: 7, breakdown: [{ id: 'fullFlush' }] } }]
  });
  html = app.click({ vaultFilter: 'owned' });
  assert.ok(html.includes('data-vault-card="full_flush"') && html.includes('unlocked'), 'Owned filter shows newly unlocked SSR Full Flush card');

  // Guide bonus via #guide -> Play first hand with AI Coach
  const guideApp = bootApp('#guide');
  assert.equal(guideApp.ctx.MahjongVault.getSnapshot().tickets, 1);
  guideApp.click({ guidePlay: 'hk' });
  assert.equal(guideApp.ctx.MahjongVault.getSnapshot().tickets, 2, 'Launching first hand from 5-min guide grants +1 bonus blind-box ticket');

  // English UI audit: zero Chinese character leaks across both Blind Box and Cards tabs
  app.nodes.lang.value = 'en';
  app.listeners['lang:change']();
  assert.ok(app.nodes.vaultBtn.textContent.startsWith('Vault & Box'), 'English nav button translates cleanly');
  for (const tabId of ['box', 'cards']) {
    if (tabId === 'cards') app.click({ vaultFilter: 'all' });
    const rawHtml = app.click({ vaultTab: tabId });
    const textOnly = rawHtml
      .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
      .replace(/<span class="vt-crate-seal">雀<\/span>/g, ' ')
      .replace(/<[^>]+>/g, ' ');
    const leak = textOnly.match(/[\u4e00-\u9fff].{0,15}/);
    assert.ok(!leak, `English Vault tab "${tabId}" must not leak Chinese text: ${leak ? leak[0] : ''}`);
  }
}

console.log('PASS Vault & Blind-Box Gacha: 8 themes, 20 R/SR/SSR cards, 5-pull pity, duplicate refund, table theme equip & zero English leaks');
