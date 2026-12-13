/* P1-C1: Standalone Sichuan Blood Battle Fan & Multiplier Calculator.
   Reuses course/sichuan-rules.js, course/sichuan-score.js, playground/judges.js, tile-art.js, tile-utils.js.
   Supports compound fan stacking (e.g. Full Flush + Seven Pairs = 4 fan, Full Flush + All Triplets = 3 fan),
   Missing Suit Piggy check, automatic Root detection, 3/4/5-fan cap toggle & shareable hand URL.
   Dual-loaded: browser global `MahjongSichuanFanCalculatorTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const SC = isNode ? require('../course/sichuan-rules.js') : global.SichuanLearningRules;
  const SCScore = isNode ? require('../course/sichuan-score.js') : global.SichuanLearningScore;
  const Judges = isNode ? require('../playground/judges.js') : global.MahjongPlaygroundJudges;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const SUIT_ROWS = [
    { key: 'm', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
    { key: 'p', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
    { key: 's', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] }
  ];

  const PRESETS = [
    {
      id: 'triplets-root',
      missingSuit: 'm',
      concealed: ['p5', 'p5', 'p5', 's3', 's3', 's3', 's7', 's7', 's7', 'p8', 'p8'],
      melds: [{ type: 'kong', tiles: ['p2', 'p2', 'p2', 'p2'], concealed: false }],
      source: 'discard', extras: [], cap: 3,
      label: { zh: '示例 1：大对子带 1 根（2 番 · 4 倍）', tw: '示例 1：大對子帶 1 根（2 番 · 4 倍）', en: 'Example 1: All Triplets + 1 Root (2 Fan · 4×)' }
    },
    {
      id: 'flush-seven-pairs',
      missingSuit: 'm',
      concealed: ['p1', 'p1', 'p2', 'p2', 'p4', 'p4', 'p5', 'p5', 'p7', 'p7', 'p9', 'p9', 'p9', 'p9'],
      melds: [],
      source: 'selfDraw', extras: [], cap: 5,
      label: { zh: '示例 2：清一色龙七对（5 番 · 32 倍）', tw: '示例 2：清一色龍七對（5 番 · 32 倍）', en: 'Example 2: Full Flush Dragon 7 Pairs (5 Fan)' }
    },
    {
      id: 'piggy-pitfall',
      missingSuit: 'm',
      concealed: ['m2', 'm3', 'm4', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 's3', 's4', 's5', 's8', 's8'],
      melds: [],
      source: 'discard', extras: [], cap: 3,
      label: { zh: '示例 3：平胡花猪避坑（未打缺）', tw: '示例 3：平胡花豬避坑（未打缺）', en: 'Example 3: Missing-Suit Piggy Pitfall' }
    }
  ];

  const COPY = {
    zh: {
      presetsLbl: '经典牌例：',
      clear: '全部清空',
      missingLbl: '定缺花色（必须打光）：',
      suits: { m: '万子', p: '筒子', s: '条子' },
      winModeLbl: '和牌方式',
      selfDraw: '自摸（每家另加底分 +1）',
      discard: '点炮',
      capLbl: '封顶规则',
      caps: { 3: '3 番封顶（8 倍 · 竞赛基准）', 4: '4 番封顶（16 倍）', 5: '5 番封顶（32 倍）' },
      extras: { kongWin: '杠上开花 (+1 番)', robKong: '抢杠胡 (+1 番)', lastTile: '海底捞月 (+1 番)' },
      handTitle: '手牌与副露（四川麻将只用万/筒/条，不可吃牌）',
      emptyHand: '点击下方万/筒/条加入手牌，或点上方预设牌例体验',
      addModeLbl: '点选下方牌面时：',
      modes: { concealed: '加暗牌', pung: '+ 碰(刻子)', kong: '+ 明杠(算1根)', ckong: '+ 暗杠(算1根)' },
      meldTag: { pung: '碰', kong: '明杠', ckong: '暗杠' },
      statusReady: (c, m) => `暗牌 ${c} 张 + 副露 ${m} 组 · 牌数已齐`,
      statusNeed: (need, m) => `副露 ${m} 组 · 还需 ${need} 张暗牌`,
      hint: '四川血战到底仅使用 108 张万/筒/条，必须打光定缺花色且不可吃牌；每有 1 组 4 张相同（含暗手 4 张、明杠、暗杠）自动记为 +1 根（×2 倍）。',
      resTitle: '四川血战到底算番结果',
      needTitle: '继续补齐手牌即可自动算番',
      needDesc: n => `还需选择 ${n} 张暗牌（或添加碰/杠副露）凑齐 14 张标准牌数。`,
      piggyBadge: '⚠️ 花猪！未打光定缺花色不可胡',
      piggyDesc: s => `手牌或副露中仍包含你定的缺门「${s}」，按四川血战到底规则不能胡牌；若打到流局还需赔付「花猪」罚分！请先移出缺门牌或切换定缺花色。`,
      notWinBadge: '尚未构成胡牌牌型',
      notWinDesc: '已打光缺门且牌数已齐，但无法拆分成「4 组面子 + 1 对将」或「七对子」。',
      winBadge: (f, mult) => `合法胡牌 · ${f} 番（${mult} 倍）`,
      capBadge: (cap, mult, raw) => `已达 ${cap} 番封顶 · ${mult} 倍（原始 ${raw} 番）`,
      fanUnit: '番',
      pairTag: '将',
      concealedTag: '暗',
      items: {
        ordinary: '平胡（基础底牌）',
        allTriplets: '对对胡 / 大对子',
        sevenPairs: '七对子',
        dragonSevenPairs: '七对子（含根即龙七对）',
        fullFlush: '清一色',
        roots: n => `带 ${n} 根（每根 +1 番 / ×2）`,
        kongWin: '杠上开花',
        robKong: '抢杠胡',
        lastTile: '海底捞月'
      },
      settleDiscard: (f, mult) => `点炮结算：放炮者付 <strong>${mult} 倍</strong>（${f} 番 = 2^${f} 倍底分）。`,
      settleSelf: (f, mult) => `自摸结算（自摸加底）：未胡各家每人付 <strong>${mult} 倍 + 1 底</strong>（${f} 番 = ${mult} 倍，若 3 家未胡共收 ${(mult + 1) * 3} 分）。`,
      shareBtn: '复制「这手牌算番链接」甩群裁决 🔗',
      copiedBtn: '✓ 手牌算番链接已复制！',
      note: '注：支持清一色+七对/清一色+大对子等大众常见复合叠加，并支持 3/4/5 番封顶切换；单项牌型在 3 番封顶下与雀步实战牌桌及每日 5 题引擎 100% 一致。'
    },
    tw: {
      presetsLbl: '經典牌例：',
      clear: '全部清空',
      missingLbl: '定缺花色（必須打光）：',
      suits: { m: '萬子', p: '筒子', s: '索子' },
      winModeLbl: '胡牌方式',
      selfDraw: '自摸（每家另加底分 +1）',
      discard: '點炮／出銃',
      capLbl: '封頂規則',
      caps: { 3: '3 番封頂（8 倍 · 競賽基準）', 4: '4 番封頂（16 倍）', 5: '5 番封頂（32 倍）' },
      extras: { kongWin: '槓上開花 (+1 番)', robKong: '搶槓胡 (+1 番)', lastTile: '海底撈月 (+1 番)' },
      handTitle: '手牌與副露（四川麻將只用萬／筒／索，不可吃牌）',
      emptyHand: '點擊下方萬／筒／索加入手牌，或點上方預設牌例體驗',
      addModeLbl: '點選下方牌面時：',
      modes: { concealed: '加暗牌', pung: '+ 碰(刻子)', kong: '+ 明槓(算1根)', ckong: '+ 暗槓(算1根)' },
      meldTag: { pung: '碰', kong: '明槓', ckong: '暗槓' },
      statusReady: (c, m) => `暗牌 ${c} 張 + 副露 ${m} 組 · 牌數已齊`,
      statusNeed: (need, m) => `副露 ${m} 組 · 還需 ${need} 張暗牌`,
      hint: '四川血戰到底僅使用 108 張萬／筒／索，必須打光定缺花色且不可吃牌；每有 1 組 4 張相同自動記為 +1 根（×2 倍）。',
      resTitle: '四川血戰到底算番結果',
      needTitle: '繼續補齊手牌即可自動算番',
      needDesc: n => `還需選擇 ${n} 張暗牌（或加入碰／槓副露）湊齊 14 張標準牌數。`,
      piggyBadge: '⚠️ 花豬！未打光定缺花色不可胡',
      piggyDesc: s => `手牌或副露中仍包含你的缺門「${s}」，按四川血戰到底規則不能胡牌；流局還需賠付花豬罰分！請先移出缺門牌或切換定缺花色。`,
      notWinBadge: '尚未構成胡牌牌型',
      notWinDesc: '已打光缺門且牌數已齊，但無法拆分成「4 組面子 + 1 對將」或「七對子」。',
      winBadge: (f, mult) => `合法胡牌 · ${f} 番（${mult} 倍）`,
      capBadge: (cap, mult, raw) => `已達 ${cap} 番封頂 · ${mult} 倍（原始 ${raw} 番）`,
      fanUnit: '番',
      pairTag: '眼',
      concealedTag: '暗',
      items: {
        ordinary: '平胡（基礎底牌）',
        allTriplets: '對對胡／大對子',
        sevenPairs: '七對子',
        dragonSevenPairs: '七對子（含根即龍七對）',
        fullFlush: '清一色',
        roots: n => `帶 ${n} 根（每根 +1 番 / ×2）`,
        kongWin: '槓上開花',
        robKong: '搶槓胡',
        lastTile: '海底撈月'
      },
      settleDiscard: (f, mult) => `點炮結算：放炮者付 <strong>${mult} 倍</strong>（${f} 番 = 2^${f} 倍底分）。`,
      settleSelf: (f, mult) => `自摸結算（自摸加底）：未胡各家每人付 <strong>${mult} 倍 + 1 底</strong>（${f} 番 = ${mult} 倍，若 3 家未胡共收 ${(mult + 1) * 3} 分）。`,
      shareBtn: '複製「這手牌算番連結」甩群裁決 🔗',
      copiedBtn: '✓ 手牌算番連結已複製！',
      note: '註：支援清一色+七對／清一色+大對子等常見複合疊加，並支援 3/4/5 番封頂切換；單項牌型在 3 番封頂下與實戰牌桌及每日 5 題引擎 100% 一致。'
    },
    en: {
      presetsLbl: 'Preset Hands:',
      clear: 'Clear All',
      missingLbl: 'Missing Suit (must be cleared):',
      suits: { m: 'Characters (m)', p: 'Dots (p)', s: 'Bamboo (s)' },
      winModeLbl: 'Win Type',
      selfDraw: 'Self-Draw (+1 base bonus each)',
      discard: 'Discard Win',
      capLbl: 'Fan Cap',
      caps: { 3: '3-Fan Cap (8× · Tournament)', 4: '4-Fan Cap (16×)', 5: '5-Fan Cap (32×)' },
      extras: { kongWin: 'Kong Draw (+1 fan)', robKong: 'Robbing Kong (+1 fan)', lastTile: 'Last Tile (+1 fan)' },
      handTitle: 'Hand & Melds (108 suited tiles only — no Chows in Sichuan)',
      emptyHand: 'Click Craks, Dots, or Bams below, or pick a preset hand above',
      addModeLbl: 'Click picker to add:',
      modes: { concealed: 'Concealed Tile', pung: '+ Pung', kong: '+ Open Kong (1 Root)', ckong: '+ Closed Kong (1 Root)' },
      meldTag: { pung: 'Pung', kong: 'Open Kong', ckong: 'Closed Kong' },
      statusReady: (c, m) => `${c} concealed + ${m} melds · Ready to score`,
      statusNeed: (need, m) => `${m} melds · Add ${need} more concealed tile${need === 1 ? '' : 's'}`,
      hint: 'Sichuan Blood Battle uses 108 numbered tiles (no Winds/Dragons/Chows). You must discard every tile of your Missing Suit. Every 4-of-a-kind counts as +1 Root (×2 multiplier).',
      resTitle: 'Sichuan Blood Battle Score Result',
      needTitle: 'Add tiles to calculate fan & multiplier',
      needDesc: n => `Add ${n} more concealed tile${n === 1 ? '' : 's'} (or Pung/Kong melds) to complete a winning hand.`,
      piggyBadge: '⚠️ Piggy (Hua Zhu)! Missing Suit Not Cleared',
      piggyDesc: s => `Your hand still holds tiles from your chosen Missing Suit (${s}). Under Sichuan rules you CANNOT win and face a Piggy penalty on wall exhaustion! Remove those tiles or switch Missing Suit.`,
      notWinBadge: 'Not a Winning Shape',
      notWinDesc: 'Missing suit is clear and tile count is full, but these tiles do not form 4 sets + 1 pair or Seven Pairs.',
      winBadge: (f, mult) => `Valid Win · ${f} Fan (${mult}×)`,
      capBadge: (cap, mult, raw) => `Capped at ${cap} Fan · ${mult}× (Raw ${raw} Fan)`,
      fanUnit: 'fan',
      pairTag: 'Pair',
      concealedTag: 'Closed',
      items: {
        ordinary: 'Ordinary Hand (Base)',
        allTriplets: 'All Triplets (Dui Dui Hu)',
        sevenPairs: 'Seven Pairs',
        dragonSevenPairs: 'Dragon Seven Pairs (7 Pairs + Root)',
        fullFlush: 'Full Flush (Qing Yi Se)',
        roots: n => `${n} Root${n === 1 ? '' : 's'} (+1 fan / ×2 each)`,
        kongWin: 'Win on Kong Replacement',
        robKong: 'Robbing the Kong',
        lastTile: 'Last Tile Win'
      },
      settleDiscard: (f, mult) => `Discard Win Payout: Discarder pays <strong>${mult}×</strong> (${f} fan = 2^${f}× base).`,
      settleSelf: (f, mult) => `Self-Draw Payout (+1 bonus): Each active opponent pays <strong>${mult}× + 1</strong> (${f} fan = ${mult}×; up to ${(mult + 1) * 3} pts if 3 opponents remain).`,
      shareBtn: 'Copy Shareable Hand Score Link 🔗',
      copiedBtn: '✓ Hand Score Link Copied!',
      note: 'Supports compound stacking (e.g. Full Flush + Seven Pairs / All Triplets) with configurable 3/4/5-fan caps; single-pattern hands at 3-fan cap match our live table & Daily 5 engine 100%.'
    }
  };

  function sortTiles(list) {
    if (Utils && typeof Utils.sortHand === 'function') return Utils.sortHand(list.slice());
    return list.slice().sort();
  }

  function tileName(id, lang) {
    if (Utils && typeof Utils.tileName === 'function') return Utils.tileName(id, lang);
    return id;
  }

  function tileSvg(id, lang) {
    const art = Art && typeof Art.svg === 'function' ? Art.svg(id) : id;
    return `<span class="tile" role="img" aria-label="${tileName(id, lang)}">${art}</span>`;
  }

  function encodeHandQuery(st) {
    const q = new URLSearchParams();
    q.set('miss', st.missingSuit);
    q.set('cap', String(st.cap));
    q.set('src', st.source === 'selfDraw' ? 's' : 'd');
    if (st.extras.length) q.set('ex', st.extras.join(','));
    const mStr = st.melds.map(m => `${m.type === 'pung' ? 'p' : (m.concealed ? 'c' : 'k')}:${m.tiles[0]}`).join(';');
    q.set('hand', st.concealed.join(',') + (mStr ? '|' + mStr : ''));
    q.set('ref', 'calc');
    return q.toString();
  }

  function decodeHandQuery(searchStr) {
    const raw = String(searchStr || '').replace(/^\?/, '');
    if (!raw) return null;
    const q = new URLSearchParams(raw);
    const handRaw = q.get('hand');
    if (!handRaw) return null;
    const [cPart, mPart] = handRaw.split('|');
    const tileRe = /^[mps][1-9]$/;
    const concealed = (cPart ? cPart.split(',') : []).filter(t => tileRe.test(t)).slice(0, 14);
    const melds = [];
    if (mPart) {
      for (const seg of mPart.split(';').slice(0, 4)) {
        const [kind, t] = seg.split(':');
        if (!tileRe.test(t)) continue;
        if (kind === 'p') melds.push({ type: 'pung', tiles: [t, t, t], concealed: false });
        else if (kind === 'k') melds.push({ type: 'kong', tiles: [t, t, t, t], concealed: false });
        else if (kind === 'c') melds.push({ type: 'kong', tiles: [t, t, t, t], concealed: true });
      }
    }
    const miss = ['m', 'p', 's'].includes(q.get('miss')) ? q.get('miss') : 'm';
    const cap = [3, 4, 5].includes(Number(q.get('cap'))) ? Number(q.get('cap')) : 3;
    const source = q.get('src') === 's' ? 'selfDraw' : 'discard';
    const validEx = ['kongWin', 'robKong', 'lastTile'];
    const extras = (q.get('ex') || '').split(',').filter(x => validEx.includes(x));
    return { missingSuit: miss, concealed: sortTiles(concealed), melds, cap, source, extras };
  }

  function evaluateSichuanHand({ concealed, melds, missingSuit, source, extras, cap }) {
    const cleanMelds = (melds || []).slice(0, 4);
    const needConcealed = 14 - cleanMelds.length * 3;
    const hand = sortTiles((concealed || []).filter(t => /^[mps][1-9]$/.test(t)));
    if (hand.length !== needConcealed) {
      return { status: 'incomplete', need: Math.max(0, needConcealed - hand.length), expected: needConcealed, count: hand.length };
    }
    const allTiles = hand.concat(cleanMelds.flatMap(m => m.tiles));
    const miss = ['m', 'p', 's'].includes(missingSuit) ? missingSuit : 'm';
    if (allTiles.some(t => t[0] === miss)) {
      return { status: 'piggy', missingSuit: miss };
    }
    if (!SC.isWinning(hand, cleanMelds, miss)) {
      return { status: 'not-winning' };
    }
    const suits = new Set(allTiles.map(t => t[0]));
    const isFlush = suits.size === 1;
    const isSP = Judges.sevenPairs(hand, cleanMelds);
    const layouts = isSP ? [] : Judges.decompose(hand, cleanMelds);
    const tripLayout = layouts.find(l => l.groups.every(g => g.type === 'pung' || g.type === 'kong'));
    const isTriplets = !isSP && !!tripLayout;
    const roots = SCScore.countRoots(hand, cleanMelds) || 0;
    const validExtras = (extras || []).filter(x => ['kongWin', 'robKong', 'lastTile'].includes(x));
    const capFan = [3, 4, 5].includes(Number(cap)) ? Number(cap) : 3;

    const breakdown = [];
    if (isSP) breakdown.push({ id: roots > 0 ? 'dragonSevenPairs' : 'sevenPairs', fan: 2 });
    else if (isTriplets) breakdown.push({ id: 'allTriplets', fan: 1 });
    if (isFlush) breakdown.push({ id: 'fullFlush', fan: 2 });
    if (roots > 0) breakdown.push({ id: 'roots', count: roots, fan: roots });
    for (const ex of validExtras) breakdown.push({ id: ex, fan: 1 });
    if (!breakdown.length) breakdown.push({ id: 'ordinary', fan: 0 });

    const rawFan = breakdown.reduce((s, x) => s + x.fan, 0);
    const finalFan = Math.min(capFan, rawFan);
    const multiplier = Math.pow(2, finalFan);

    let decomp = null;
    if (isSP) {
      const pairs = [];
      for (let i = 0; i < hand.length; i += 2) pairs.push([hand[i], hand[i + 1]]);
      decomp = { kind: 'sevenPairs', pairs };
    } else if (tripLayout || layouts[0]) {
      const l = tripLayout || layouts[0];
      decomp = { kind: 'standard', groups: l.groups, pair: l.pair };
    }

    return {
      status: 'win',
      rawFan,
      finalFan,
      capFan,
      capped: rawFan > capFan,
      multiplier,
      roots,
      source: source === 'selfDraw' ? 'selfDraw' : 'discard',
      breakdown,
      decomp
    };
  }

  function copyClipboard(text) {
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).catch(() => {});
      } else if (global.document && typeof global.document.createElement === 'function' && global.document.body) {
        const ta = global.document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        global.document.body.appendChild(ta);
        ta.select();
        try { global.document.execCommand('copy'); } catch (_) {}
        global.document.body.removeChild(ta);
      }
    } catch (_) {}
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = COPY[rootEl.dataset.lang] ? rootEl.dataset.lang : 'zh';
    const search = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const fromUrl = decodeHandQuery(search);
    const p0 = PRESETS[0];

    const state = {
      lang,
      missingSuit: fromUrl ? fromUrl.missingSuit : p0.missingSuit,
      concealed: fromUrl ? fromUrl.concealed : sortTiles(p0.concealed),
      melds: fromUrl ? fromUrl.melds : p0.melds.map(m => ({ type: m.type, tiles: m.tiles.slice(), concealed: !!m.concealed })),
      source: fromUrl ? fromUrl.source : p0.source,
      extras: fromUrl ? fromUrl.extras : p0.extras.slice(),
      cap: fromUrl ? fromUrl.cap : p0.cap,
      addMode: 'concealed',
      activePreset: fromUrl ? null : p0.id,
      copiedLink: false
    };

    function allCounts() {
      const m = Object.create(null);
      for (const t of state.concealed) m[t] = (m[t] || 0) + 1;
      for (const g of state.melds) for (const t of g.tiles) m[t] = (m[t] || 0) + 1;
      return m;
    }

    function maxConcealed() {
      return 14 - state.melds.length * 3;
    }

    function canAdd(id, counts) {
      const used = counts[id] || 0;
      if (state.addMode === 'concealed') return used < 4 && state.concealed.length < maxConcealed();
      if (state.melds.length >= 4) return false;
      if (state.concealed.length > 14 - (state.melds.length + 1) * 3) return false;
      if (state.addMode === 'pung') return used <= 1;
      if (state.addMode === 'kong' || state.addMode === 'ckong') return used === 0;
      return false;
    }

    function shareUrl() {
      const prefix = lang === 'zh' ? '' : `${lang}/`;
      const origin = (typeof global.location !== 'undefined' && global.location && /^https?:/.test(global.location.origin) && !/localhost|127\.0\.0\.1/.test(global.location.origin))
        ? global.location.origin
        : 'https://mahjongsteps.com';
      return `${origin}/${prefix}tools/sichuan-fan-calculator/?${encodeHandQuery(state)}`;
    }

    function renderDecomp(c, decomp) {
      if (!decomp) return '';
      if (decomp.kind === 'sevenPairs') {
        return `<div class="mj-hk-decomp">${decomp.pairs.map(pr => `<div class="mj-hk-group is-pair">${pr.map(t => tileSvg(t, lang)).join('')}</div>`).join('')}</div>`;
      }
      const meldsHtml = decomp.groups.map((g, idx) => {
        const isExp = idx < state.melds.length;
        const mObj = isExp ? state.melds[idx] : null;
        const tag = isExp ? (mObj.type === 'kong' ? (mObj.concealed ? c.meldTag.ckong : c.meldTag.kong) : c.meldTag.pung) : c.concealedTag;
        return `<div class="mj-hk-group"><small>${tag}</small>${g.tiles.map(t => tileSvg(t, lang)).join('')}</div>`;
      }).join('');
      const pairHtml = `<div class="mj-hk-group is-pair"><small>${c.pairTag}</small>${tileSvg(decomp.pair, lang)}${tileSvg(decomp.pair, lang)}</div>`;
      return `<div class="mj-hk-decomp">${meldsHtml}${pairHtml}</div>`;
    }

    function renderResult(c, res) {
      if (res.status === 'incomplete') {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.needTitle}</h2>
            <span class="mj-tool-badge warn">${res.count} / ${res.expected}</span>
          </div>
          <p style="margin:0;color:#4a5d48;font-size:14px;line-height:1.6">${c.needDesc(res.need)}</p>
        </div>`;
      }
      if (res.status === 'piggy') {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.resTitle}</h2>
            <span class="mj-tool-badge bad">${c.piggyBadge}</span>
          </div>
          <p style="margin:0;color:#8e2519;font-size:14px;line-height:1.65;font-weight:650">${c.piggyDesc(c.suits[res.missingSuit])}</p>
        </div>`;
      }
      if (res.status === 'not-winning') {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.resTitle}</h2>
            <span class="mj-tool-badge bad">${c.notWinBadge}</span>
          </div>
          <p style="margin:0;color:#6e2a20;font-size:14px;line-height:1.6">${c.notWinDesc}</p>
        </div>`;
      }
      const badgeCls = res.capped ? 'gold' : 'ok';
      const badgeTxt = res.capped ? c.capBadge(res.capFan, res.multiplier, res.rawFan) : c.winBadge(res.finalFan, res.multiplier);
      const itemsHtml = `<div class="mj-hk-list">${res.breakdown.map(b => {
        const lbl = b.id === 'roots' ? c.items.roots(b.count) : (c.items[b.id] || b.id);
        return `<div class="mj-hk-item"><span>${lbl}</span><b>${b.fan > 0 ? `+${b.fan}` : '0'} ${c.fanUnit}</b></div>`;
      }).join('')}</div>`;
      const settleHtml = `<div class="mj-hk-settlement">${res.source === 'selfDraw' ? c.settleSelf(res.finalFan, res.multiplier) : c.settleDiscard(res.finalFan, res.multiplier)}</div>`;

      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h2 class="mj-tool-res-title">${c.resTitle}</h2>
          <span class="mj-tool-badge ${badgeCls}">${badgeTxt}</span>
        </div>
        ${renderDecomp(c, res.decomp)}
        ${itemsHtml}
        ${settleHtml}
        <div class="mj-share-hand-bar">
          <button type="button" class="btn alt" data-sc-share>${state.copiedLink ? c.copiedBtn : c.shareBtn}</button>
        </div>
        <p class="mj-hk-note">${c.note}</p>
      </div>`;
    }

    function render() {
      const c = COPY[state.lang];
      const counts = allCounts();
      const need = Math.max(0, maxConcealed() - state.concealed.length);
      const isReady = need === 0;
      const statusText = isReady ? c.statusReady(state.concealed.length, state.melds.length) : c.statusNeed(need, state.melds.length);
      const res = evaluateSichuanHand(state);

      const meldsHtml = state.melds.length
        ? `<div class="mj-tool-melds">${state.melds.map((m, idx) => {
            const tag = m.type === 'kong' ? (m.concealed ? c.meldTag.ckong : c.meldTag.kong) : c.meldTag.pung;
            return `<div class="mj-tool-meld-chip">
              <small>${tag}</small>
              ${m.tiles.map(t => tileSvg(t, lang)).join('')}
              <button type="button" class="mj-tool-meld-del" data-sc-del-meld="${idx}" aria-label="Remove meld">×</button>
            </div>`;
          }).join('')}</div>`
        : '';

      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${c.presetsLbl}</span>
            ${PRESETS.map(p => `<button type="button" class="mj-tool-chip${state.activePreset === p.id ? ' active' : ''}" data-sc-preset="${p.id}">${p.label[lang]}</button>`).join('')}
            <button type="button" class="mj-tool-chip danger" data-sc-clear>${c.clear}</button>
          </div>
          <div class="mj-tool-presets" style="width:100%">
            <span>${c.missingLbl}</span>
            ${['m', 'p', 's'].map(s => `<button type="button" class="mj-tool-chip${state.missingSuit === s ? ' active' : ''}" data-sc-miss="${s}">${c.suits[s]}</button>`).join('')}
          </div>
          <div class="mj-tool-toggles" style="width:100%">
            <label>${c.winModeLbl}
              <select data-sc-select="source">
                <option value="selfDraw"${state.source === 'selfDraw' ? ' selected' : ''}>${c.selfDraw}</option>
                <option value="discard"${state.source === 'discard' ? ' selected' : ''}>${c.discard}</option>
              </select>
            </label>
            <label>${c.capLbl}
              <select data-sc-select="cap">
                ${[3, 4, 5].map(k => `<option value="${k}"${state.cap === k ? ' selected' : ''}>${c.caps[k]}</option>`).join('')}
              </select>
            </label>
            ${['kongWin', 'robKong', 'lastTile'].map(ex => `<label><input type="checkbox" data-sc-extra="${ex}"${state.extras.includes(ex) ? ' checked' : ''}>${c.extras[ex]}</label>`).join('')}
          </div>
        </div>

        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong>${c.handTitle}</strong>
            <span class="mj-tool-rack-status${isReady ? ' is-ready' : ''}">${statusText}</span>
          </div>
          ${meldsHtml}
          <div class="mj-tool-hand">
            ${state.concealed.length ? state.concealed.map((t, i) => `<button type="button" class="mj-tool-hand-tile" data-sc-remove="${i}" aria-label="${tileName(t, lang)}">${tileSvg(t, lang)}</button>`).join('') : `<div class="mj-tool-hand-empty">${c.emptyHand}</div>`}
          </div>
          <div class="mj-tool-meld-builder">
            <strong>${c.addModeLbl}</strong>
            ${['concealed', 'pung', 'kong', 'ckong'].map(m => `<button type="button" class="mj-tool-mode-btn${state.addMode === m ? ' active' : ''}" data-sc-mode="${m}">${c.modes[m]}</button>`).join('')}
          </div>
          <p class="mj-tool-rack-hint">${c.hint}</p>
        </div>

        ${renderResult(c, res)}

        <div class="mj-tool-picker" aria-label="Tile picker">
          ${SUIT_ROWS.map(row => `<div class="mj-tool-picker-row">
            <span class="mj-tool-suit-lbl">${c.suits[row.key]}${state.missingSuit === row.key ? (lang === 'en' ? ' (Missing)' : ' (缺)') : ''}</span>
            <div class="mj-tool-picker-tiles">
              ${row.tiles.map(id => {
                const used = counts[id] || 0;
                const ok = canAdd(id, counts);
                return `<button type="button" class="mj-pick-btn" data-sc-add="${id}"${ok ? '' : ' disabled'} title="${tileName(id, lang)}">${tileSvg(id, lang)}${used ? `<span class="mj-pick-cnt">${used}</span>` : ''}</button>`;
              }).join('')}
            </div>
          </div>`).join('')}
        </div>
      </div>`;
    }

    rootEl.addEventListener('click', e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn) return;
      const d = btn.dataset || {};
      if (d.scPreset) {
        const p = PRESETS.find(x => x.id === d.scPreset);
        if (p) {
          state.missingSuit = p.missingSuit;
          state.concealed = sortTiles(p.concealed);
          state.melds = p.melds.map(m => ({ type: m.type, tiles: m.tiles.slice(), concealed: !!m.concealed }));
          state.source = p.source;
          state.extras = p.extras.slice();
          state.cap = p.cap;
          state.addMode = 'concealed';
          state.activePreset = p.id;
          state.copiedLink = false;
          render();
        }
        return;
      }
      if ('scClear' in d) {
        state.concealed = [];
        state.melds = [];
        state.addMode = 'concealed';
        state.activePreset = null;
        state.copiedLink = false;
        render();
        return;
      }
      if (d.scMiss && ['m', 'p', 's'].includes(d.scMiss)) {
        state.missingSuit = d.scMiss;
        state.copiedLink = false;
        render();
        return;
      }
      if (d.scMode) { state.addMode = d.scMode; render(); return; }
      if (d.scDelMeld !== undefined) {
        const idx = Number(d.scDelMeld);
        if (idx >= 0 && idx < state.melds.length) {
          state.melds.splice(idx, 1);
          state.activePreset = null;
          state.copiedLink = false;
          render();
        }
        return;
      }
      if (d.scRemove !== undefined) {
        const idx = Number(d.scRemove);
        if (idx >= 0 && idx < state.concealed.length) {
          state.concealed.splice(idx, 1);
          state.activePreset = null;
          state.copiedLink = false;
          render();
        }
        return;
      }
      if (d.scAdd) {
        const id = d.scAdd;
        const counts = allCounts();
        if (!canAdd(id, counts)) return;
        if (state.addMode === 'concealed') state.concealed = sortTiles(state.concealed.concat(id));
        else if (state.addMode === 'pung') { state.melds.push({ type: 'pung', tiles: [id, id, id], concealed: false }); state.addMode = 'concealed'; }
        else if (state.addMode === 'kong') { state.melds.push({ type: 'kong', tiles: [id, id, id, id], concealed: false }); state.addMode = 'concealed'; }
        else if (state.addMode === 'ckong') { state.melds.push({ type: 'kong', tiles: [id, id, id, id], concealed: true }); state.addMode = 'concealed'; }
        state.activePreset = null;
        state.copiedLink = false;
        render();
        return;
      }
      if ('scShare' in d) {
        copyClipboard(shareUrl());
        state.copiedLink = true;
        render();
      }
    });

    rootEl.addEventListener('change', e => {
      const d = e.target && e.target.dataset ? e.target.dataset : {};
      if (d.scSelect === 'source') { state.source = e.target.value === 'selfDraw' ? 'selfDraw' : 'discard'; state.copiedLink = false; render(); return; }
      if (d.scSelect === 'cap') { state.cap = Number(e.target.value) || 3; state.copiedLink = false; render(); return; }
      if (d.scExtra) {
        const ex = d.scExtra;
        if (e.target.checked) { if (!state.extras.includes(ex)) state.extras.push(ex); }
        else state.extras = state.extras.filter(x => x !== ex);
        state.copiedLink = false;
        render();
      }
    });

    render();
    return { state, render, evaluate: () => evaluateSichuanHand(state) };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="sichuan"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = { PRESETS, evaluateSichuanHand, encodeHandQuery, decodeHandQuery, mount };
  global.MahjongSichuanFanCalculatorTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
