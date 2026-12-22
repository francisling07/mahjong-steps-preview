/* Chinese Official Mahjong (MCR) 81-Fan Scoring Quiz & UTC Daily 5.
   100% ground-truth verified live by course/mcr-score.js (zero wrong answers).
   Supports UTC Daily 5 + Streak + Wordle/Canvas share, Unlimited Practice (3 tiers),
   ?fan={no} targeted drill deep links, Local Mistake Book, and Dual Answer Modes.
   Dual-loaded: browser global `MahjongMCRQuizTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Score = isNode ? require('../course/mcr-score.js') : global.MahjongMCRScore;
  const Fans = isNode ? require('../course/mcr-fans.js') : global.MahjongMCRFans;
  const Examples = isNode ? require('../course/fan-examples-data.js') : global.MahjongFanExamples;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function xorshift32(seed) {
    let x = (seed >>> 0) || 2463534242;
    return () => {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17; x >>>= 0;
      x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    };
  }

  function utcDateKey(now) {
    const d = now instanceof Date ? now : new Date();
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Curated 24 handcrafted quiz cases across 3 tiers (starter / nonrep / hell),
  // PLUS dynamic conversion of course/fan-examples-data.js mcr[1..81] for ?fan={no} deep links!
  // Every single case is adjudicated live via Score.evaluate() so answers are 100% engine-verified.
  const QUESTION_BANK = [
    // --- TIER 1: STARTER (Common high-frequency 8+ pt hands) ---
    { id: 'q-s01', tier: 'starter', concealed: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m2','m3','m4','p5','p5'], melds: [], winTile: 's9', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-s02', tier: 'starter', concealed: ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p5','p5'], melds: [{ type: 'pung', tiles: ['s3','s3','s3'], concealed: false }], winTile: 'm6', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 1 },
    { id: 'q-s03', tier: 'starter', concealed: ['m2','m2','m5','m5','p3','p3','p8','p8','s4','s4','s7','s7','z1','z1'], melds: [], winTile: 'z1', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-s04', tier: 'starter', concealed: ['p2','p3','p4','p6','p7','p8','z5','z5','z5','p5','p5'], melds: [{ type: 'pung', tiles: ['p9','p9','p9'], concealed: false }], winTile: 'p8', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 2 },
    { id: 'q-s05', tier: 'starter', concealed: ['m2','m3','m4','p3','p4','p5','s4','s5','s6','m7','m7'], melds: [{ type: 'chow', tiles: ['p6','p7','p8'], concealed: false }], winTile: 's6', source: 'selfDraw', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-s06', tier: 'starter', concealed: ['m3','m3','m3','p7','p7','p7','z1','z1'], melds: [{ type: 'pung', tiles: ['s2','s2','s2'], concealed: false }, { type: 'pung', tiles: ['z6','z6','z6'], concealed: false }], winTile: 'z1', source: 'discard', roundWind: 'z1', seatWind: 'z2', flowers: 0 },
    { id: 'q-s07', tier: 'starter', concealed: ['m2','m3','m4','p2','p3','p4','s2','s3','s4','m8','m8'], melds: [{ type: 'pung', tiles: ['p5','p5','p5'], concealed: false }], winTile: 's4', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-s08', tier: 'starter', concealed: ['m1','m2','m3','p5','p6','p7','s7','s8','s9','z1','z1'], melds: [{ type: 'pung', tiles: ['z5','z5','z5'], concealed: false }], winTile: 'p7', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 1 },

    // --- TIER 2: NON-REPETITION (Classic exclusion traps) ---
    { id: 'q-n01', tier: 'nonrep', concealed: ['m2','m3','m4','m4','m5','m6','m6','m7','m8','m5','m5'], melds: [{ type: 'pung', tiles: ['m2','m2','m2'], concealed: false }], winTile: 'm8', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 1 },
    { id: 'q-n02', tier: 'nonrep', concealed: ['p1','p2','p3','p2','p3','p4','s4','s5','s6','z7','z7'], melds: [{ type: 'pung', tiles: ['s8','s8','s8'], concealed: false }], winTile: 's6', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n03', tier: 'nonrep', concealed: ['m1','m2','m3','m7','m8','m9','p1','p2','p3','s5','s5'], melds: [{ type: 'chow', tiles: ['p7','p8','p9'], concealed: false }], winTile: 'm2', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n04', tier: 'nonrep', concealed: ['m2','m2','m2','p4','p4','p4','s8','s8'], melds: [{ type: 'pung', tiles: ['s6','s6','s6'], concealed: false }, { type: 'pung', tiles: ['m8','m8','m8'], concealed: false }], winTile: 's8', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n05', tier: 'nonrep', concealed: ['m7','m8','m9','p7','p8','p9','s7','s8','s9','m9','m9'], melds: [{ type: 'pung', tiles: ['s8','s8','s8'], concealed: false }], winTile: 'm9', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n06', tier: 'nonrep', concealed: ['m1','m4','m7','p2','p5','p8','s3','s6','s9','m2','m3','m4','p5','p5'], melds: [], winTile: 'm2', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n07', tier: 'nonrep', concealed: ['m2','m3','m4','p5','p6','p7','s8','s8'], melds: [{ type: 'kong', tiles: ['m7','m7','m7','m7'], concealed: true }, { type: 'kong', tiles: ['s3','s3','s3','s3'], concealed: true }], winTile: 'm4', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-n08', tier: 'nonrep', concealed: ['m1','m2','m3','p1','p2','p3','s1','s2','s3','s2','s2'], melds: [{ type: 'chow', tiles: ['m1','m2','m3'], concealed: false }], winTile: 's2', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },

    // --- TIER 3: HELL (6-7 pt Fraud Traps, Chicken Hand, Once-Only, Special Win Exclusions) ---
    { id: 'q-h01', tier: 'hell', concealed: ['m2','m3','m4','m4','m5','m6','z2','z2'], melds: [{ type: 'pung', tiles: ['m7','m7','m7'], concealed: false }, { type: 'pung', tiles: ['m8','m8','m8'], concealed: false }], winTile: 'm6', source: 'selfDraw', roundWind: 'z1', seatWind: 'z1', flowers: 2 },
    { id: 'q-h02', tier: 'hell', concealed: ['m2','m3','m4','p5','p6','p7','s7','s8','s9','z2','z2'], melds: [{ type: 'pung', tiles: ['m5','m5','m5'], concealed: false }], winTile: 'm4', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-h03', tier: 'hell', concealed: ['m2','m3','m4','p5','p6','p7','s7','s8','s9','s5','s5'], melds: [{ type: 'pung', tiles: ['m5','m5','m5'], concealed: false }], winTile: 'm4', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 3 },
    { id: 'q-h04', tier: 'hell', concealed: ['m1','m2','m3','m1','m2','m3','m7','m8','m9','p5','p5'], melds: [{ type: 'pung', tiles: ['s5','s5','s5'], concealed: false }], winTile: 'm7', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 2 },
    { id: 'q-h05', tier: 'hell', concealed: ['m1','m2','m3','m4','m5','m6','m7','m8','m9','z1','z1'], melds: [{ type: 'chow', tiles: ['p1','p2','p3'], concealed: false }], winTile: 'm6', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-h06', tier: 'hell', concealed: ['m2','m2','m2','m3','m3','m3','m4','m4','m4','p6','p7','p8','s5','s5'], melds: [], winTile: 'p8', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 },
    { id: 'q-h07', tier: 'hell', concealed: ['m2','m3','m4','p5','p6','p7','s7','s8','s9','z2','z2'], melds: [{ type: 'pung', tiles: ['m5','m5','m5'], concealed: false }], winTile: 'm4', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0, method: 'rob-kong', lastTile: true },
    { id: 'q-h08', tier: 'hell', concealed: ['m1','m4','m7','p2','p5','p8','s3','s6','s9','z1','z2','z3','z5','z6'], melds: [], winTile: 'z6', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0 }
  ];

  // Build a live quiz question from course/fan-examples-data.js mcr[fanNo] for ?fan={no} deep links!
  function buildQuestionFromExample(fanNo) {
    if (!Examples || !Examples.mcr || !Examples.mcr[String(fanNo)]) return null;
    const ex = Examples.mcr[String(fanNo)];
    if (!ex || !Array.isArray(ex.groups)) return null;
    const concealed = [];
    const melds = [];
    for (const grp of ex.groups) {
      if (grp.length === 4 && grp.every(t => t === grp[0])) {
        melds.push({ type: 'kong', tiles: grp.slice(), concealed: fanNo === 48 || fanNo === 67 || fanNo === 12 });
      } else {
        for (const t of grp) concealed.push(t);
      }
    }
    if (!Score.shape(concealed, melds)) return null;
    const ctx = {
      source: [44, 46, 56, 80].includes(fanNo) ? 'selfDraw' : 'discard',
      roundWind: 'z1',
      seatWind: 'z1',
      flowers: fanNo === 81 ? 2 : 0,
      winTile: ex.winTile && concealed.includes(ex.winTile) ? ex.winTile : concealed[concealed.length - 1],
      method: fanNo === 44 ? 'last-draw' : fanNo === 45 ? 'last-discard' : fanNo === 46 ? 'kong-replacement' : fanNo === 47 ? 'rob-kong' : undefined,
      lastTile: fanNo === 58
    };
    const ev = Score.evaluate(concealed, melds, ctx);
    if (!ev.shapeValid) return null;
    return {
      id: `ex-fan-${fanNo}`,
      tier: 'custom',
      concealed,
      melds,
      winTile: ctx.winTile,
      source: ctx.source,
      roundWind: ctx.roundWind,
      seatWind: ctx.seatWind,
      flowers: ctx.flowers,
      method: ctx.method || 'normal',
      lastTile: !!ctx.lastTile
    };
  }

  function evaluateQuestion(q) {
    return Score.evaluate(q.concealed, q.melds || [], {
      source: q.source || 'discard',
      roundWind: q.roundWind || 'z1',
      seatWind: q.seatWind || 'z1',
      flowers: q.flowers || 0,
      winTile: q.winTile,
      method: q.method && q.method !== 'normal' ? q.method : undefined,
      lastTile: !!q.lastTile
    });
  }

  function buildDailyPack(dateStr) {
    const rng = xorshift32(hashSeed(`mcr-daily-5:${dateStr}`));
    const pickFrom = (arr, count) => {
      const pool = arr.slice();
      const out = [];
      while (out.length < count && pool.length) {
        const idx = Math.floor(rng() * pool.length);
        out.push(pool.splice(idx, 1)[0]);
      }
      return out;
    };
    const s = pickFrom(QUESTION_BANK.filter(q => q.tier === 'starter'), 2);
    const n = pickFrom(QUESTION_BANK.filter(q => q.tier === 'nonrep'), 2);
    const h = pickFrom(QUESTION_BANK.filter(q => q.tier === 'hell'), 1);
    return [...s, ...n, ...h];
  }

  function buildTargetedFanPack(fanNo) {
    const out = [];
    const exQ = buildQuestionFromExample(fanNo);
    if (exQ) out.push(exQ);
    for (const q of QUESTION_BANK) {
      const ev = evaluateQuestion(q);
      if (ev.breakdown.some(x => x.no === fanNo) || ev.excluded.some(x => x.no === fanNo || x.excludedByNo === fanNo)) {
        if (!out.some(x => x.id === q.id)) out.push(q);
      }
    }
    // Pad to at least 3 questions with related tier hands
    for (const q of QUESTION_BANK) {
      if (out.length >= 3) break;
      if (!out.some(x => x.id === q.id)) out.push(q);
    }
    return out.slice(0, 5);
  }

  const COPY = {
    zh: {
      tabDaily: '每日 5 题（UTC 同题）',
      tabUnlimited: '无限自由练习',
      tabMistakes: n => `错题本 (${n})`,
      tiers: { all: '全部随机', starter: '入门（高频 30 番）', nonrep: '进阶（不重复原则）', hell: '地狱（诈和 & 套算一次）' },
      modeFast: '模式 A：极速算分',
      modePick: '模式 B：精准找番',
      targetedBanner: (no, name) => `🎯 专项练番模式：优先练习包含【#${no} ${name}】或其不重复边界的算番题`,
      dailyStreak: n => `🔥 连胜 ${n} 天`,
      qCounter: (i, t) => `第 ${i} / ${t} 题`,
      ctxSelf: '自摸', ctxDiscard: '点炮', ctxRound: '圈风', ctxSeat: '门风', ctxFlowers: n => `${n} 张花牌（不计起和）`,
      winds: { z1: '东', z2: '南', z3: '西', z4: '北' },
      methods: { 'last-draw': '妙手回春', 'last-discard': '海底捞月', 'kong-replacement': '杠上开花', 'rob-kong': '抢杠和' },
      lastTileTag: '和绝张',
      concealedLbl: '暗牌区（金框为和牌张）',
      meldsLbl: '副露区',
      meldTag: { chow: '吃', pung: '碰', kong: '明杠', ckong: '暗杠' },
      winTag: '和',
      fastPrompt: '输入有效番数（不含花牌），并判断是否达到 8 番起和门槛：',
      verdictLegal: '✅ 够 8 番 · 合法和牌',
      verdictFraud: '⚠️ 不足 8 番 · 诈和',
      pickPrompt: '勾选构成这手牌的全部有效番种（已排除的不计番不要勾选）：',
      pickedSum: (sum, ok) => `已选合计：${sum} 番（${ok ? '合法 ≥ 8 番' : '不足 8 番诈和'}）`,
      submit: '提交核对答案',
      next: '下一题 →',
      finishDaily: '查看今日战报 →',
      newPack: '再来一组 5 题（无限）',
      perfect: '🎯 完全正确！',
      close: '🟨 差一点！方向对了但番数略有偏差',
      wrong: '🟥 掉坑里啦！看看引擎拆解',
      truthLine: (base, legal, fl) => legal
        ? `标准答案：有效 ${base} 番（合法和牌${fl > 0 ? `，+${fl} 花共 ${base + fl} 分` : ''}）`
        : `标准答案：有效仅 ${base} 番（不足 8 番 · 诈和！${fl > 0 ? `${fl} 张花牌不计起和` : ''}）`,
      validTitle: '绿色有效番种',
      excludedTitle: '红色不重复 / 套算一次排除警示',
      exImplied: (by, byP, nm, p) => `已计【${by} ${byP} 番】→ 不计【${nm} ${p} 番】`,
      exOnceOnly: (by, byP, nm, p) => `套算一次：受【${by} ${byP} 番】覆盖 → 不再重复计【${nm} ${p} 番】`,
      addMistake: '★ 加入错题本',
      rmMistake: '✓ 已在错题本（点击移出）',
      openCalc: '在算番器中拆解此牌 →',
      emptyMistakes: '错题本目前为空！答完任何一题都可以点击「加入错题本」收藏易错牌例。',
      summaryTitle: (score, total) => `今日 MCR 算番挑战：${score} / ${total}`,
      copyShare: '复制无剧透战绩文本',
      savePng: '保存战绩图 PNG',
      copied: '已复制无剧透战绩，快发给牌友 PK！',
      dailyDoneNote: '今日 UTC 5 题已完成并锁定成绩！切换到「无限自由练习」可继续无限制刷题。'
    },
    tw: {
      tabDaily: '每日 5 題（UTC 同題）',
      tabUnlimited: '無限自由練習',
      tabMistakes: n => `錯題本 (${n})`,
      tiers: { all: '全部隨機', starter: '入門（高頻 30 番）', nonrep: '進階（不重複原則）', hell: '地獄（詐和 & 套算一次）' },
      modeFast: '模式 A：極速算分',
      modePick: '模式 B：精準找番',
      targetedBanner: (no, name) => `🎯 專項練番模式：優先練習包含【#${no} ${name}】或其不重複邊界的算番題`,
      dailyStreak: n => `🔥 連勝 ${n} 天`,
      qCounter: (i, t) => `第 ${i} / ${t} 題`,
      ctxSelf: '自摸', ctxDiscard: '點炮', ctxRound: '圈風', ctxSeat: '門風', ctxFlowers: n => `${n} 張花牌（不計起和）`,
      winds: { z1: '東', z2: '南', z3: '西', z4: '北' },
      methods: { 'last-draw': '妙手回春', 'last-discard': '海底撈月', 'kong-replacement': '槓上開花', 'rob-kong': '搶槓和' },
      lastTileTag: '和絕張',
      concealedLbl: '暗牌區（金框為和牌張）',
      meldsLbl: '副露區',
      meldTag: { chow: '吃', pung: '碰', kong: '明槓', ckong: '暗槓' },
      winTag: '和',
      fastPrompt: '輸入有效番數（不含花牌），並判斷是否達到 8 番起和門檻：',
      verdictLegal: '✅ 夠 8 番 · 合法和牌',
      verdictFraud: '⚠️ 不足 8 番 · 詐和',
      pickPrompt: '勾選構成這手牌的全部有效番種（已排除的不計番不要勾選）：',
      pickedSum: (sum, ok) => `已選合計：${sum} 番（${ok ? '合法 ≥ 8 番' : '不足 8 番詐和'}）`,
      submit: '提交核對答案',
      next: '下一題 →',
      finishDaily: '查看今日戰報 →',
      newPack: '再來一組 5 題（無限）',
      perfect: '🎯 完全正確！',
      close: '🟨 差一點！方向對了但番數略有偏差',
      wrong: '🟥 掉坑裡啦！看看引擎拆解',
      truthLine: (base, legal, fl) => legal
        ? `標準答案：有效 ${base} 番（合法和牌${fl > 0 ? `，+${fl} 花共 ${base + fl} 分` : ''}）`
        : `標準答案：有效僅 ${base} 番（不足 8 番 · 詐和！${fl > 0 ? `${fl} 張花牌不計起和` : ''}）`,
      validTitle: '綠色有效番種',
      excludedTitle: '紅色不重複／套算一次排除警示',
      exImplied: (by, byP, nm, p) => `已計【${by} ${byP} 番】→ 不計【${nm} ${p} 番】`,
      exOnceOnly: (by, byP, nm, p) => `套算一次：受【${by} ${byP} 番】覆蓋 → 不再重複計【${nm} ${p} 番】`,
      addMistake: '★ 加入錯題本',
      rmMistake: '✓ 已在錯題本（點擊移出）',
      openCalc: '在算番器中拆解此牌 →',
      emptyMistakes: '錯題本目前為空！答完任何一題都可以點擊「加入錯題本」收藏易錯牌例。',
      summaryTitle: (score, total) => `今日 MCR 算番挑戰：${score} / ${total}`,
      copyShare: '複製無劇透戰績文字',
      savePng: '儲存戰績圖 PNG',
      copied: '已複製無劇透戰績，快發給牌友 PK！',
      dailyDoneNote: '今日 UTC 5 題已完成並鎖定成績！切換到「無限自由練習」可繼續無限制刷題。'
    },
    en: {
      tabDaily: 'Daily 5 (UTC)',
      tabUnlimited: 'Unlimited Practice',
      tabMistakes: n => `Mistake Book (${n})`,
      tiers: { all: 'All Mixed', starter: 'Starter (Top 30 Fans)', nonrep: 'Intermediate (Non-Repetition)', hell: 'Hell (6–7pt Traps & Once-Only)' },
      modeFast: 'Mode A: Fast Score',
      modePick: 'Mode B: Exact Fan Picker',
      targetedBanner: (no, name) => `🎯 Targeted Fan Drill: prioritizing hands featuring #${no} ${name} & its exclusion rules`,
      dailyStreak: n => `🔥 ${n}-Day Streak`,
      qCounter: (i, t) => `Hand ${i} / ${t}`,
      ctxSelf: 'Self-Draw', ctxDiscard: 'Discard Win', ctxRound: 'Round', ctxSeat: 'Seat', ctxFlowers: n => `${n} Flower${n > 1 ? 's' : ''} (excluded from 8-pt min)`,
      winds: { z1: 'East', z2: 'South', z3: 'West', z4: 'North' },
      methods: { 'last-draw': 'Last Tile Draw', 'last-discard': 'Last Tile Claim', 'kong-replacement': 'Kong Replacement', 'rob-kong': 'Robbing the Kong' },
      lastTileTag: 'Last Visible Tile',
      concealedLbl: 'Concealed Hand (Gold = Win Tile)',
      meldsLbl: 'Exposed / Kong Melds',
      meldTag: { chow: 'Chow', pung: 'Pung', kong: 'Kong', ckong: 'Closed Kong' },
      winTag: 'WIN',
      fastPrompt: 'Enter qualifying base points (excluding flowers) and judge if this hand meets the 8-pt minimum:',
      verdictLegal: '✅ Valid Win (≥ 8 pts)',
      verdictFraud: '⚠️ Invalid / Fraud (< 8 pts)',
      pickPrompt: 'Select every qualifying fan that scores on this hand (skip implied/excluded fans):',
      pickedSum: (sum, ok) => `Selected total: ${sum} pts (${ok ? 'Valid ≥ 8' : 'Invalid < 8'})`,
      submit: 'Check Answer',
      next: 'Next Hand →',
      finishDaily: 'View Daily Report →',
      newPack: 'Deal Fresh 5 Hands (Unlimited)',
      perfect: '🎯 Spot On!',
      close: '🟨 Close! Right verdict, slight point diff',
      wrong: '🟥 Caught by the trap! See engine breakdown',
      truthLine: (base, legal, fl) => legal
        ? `Official Answer: ${base} qualifying pts (Valid Win${fl > 0 ? `, +${fl} flower${fl > 1 ? 's' : ''} = ${base + fl} total` : ''})`
        : `Official Answer: Only ${base} qualifying pts (Invalid < 8 pts!${fl > 0 ? ` ${fl} flower${fl > 1 ? 's' : ''} never count toward 8-pt min` : ''})`,
      validTitle: 'Green · Qualifying Fans',
      excludedTitle: 'Red · Non-Repetition & Once-Only Exclusions',
      exImplied: (by, byP, nm, p) => `Excluded ${nm} (${p}) — implied by ${by} (${byP})`,
      exOnceOnly: (by, byP, nm, p) => `Once-Only: ${nm} (${p}) covered by ${by} (${byP})`,
      addMistake: '★ Save to Mistake Book',
      rmMistake: '✓ Saved in Mistake Book (click to remove)',
      openCalc: 'Inspect in 81-Fan Calculator →',
      emptyMistakes: 'Your Mistake Book is empty. Save any tricky hand after submitting to drill it again anytime.',
      summaryTitle: (score, total) => `MCR Daily 5 Score: ${score} / ${total}`,
      copyShare: 'Copy Spoiler-Free Result',
      savePng: 'Download Result Card PNG',
      copied: 'Copied spoiler-free result — share it with your MCR group!',
      dailyDoneNote: 'Today’s UTC Daily 5 is locked! Switch to Unlimited Practice to keep training with zero limits.'
    }
  };

  function tileSvg(id, lang) {
    if (!Art || typeof Art.svg !== 'function') return `<span class="tile">${esc(id)}</span>`;
    return `<span class="tile" title="${esc(Utils ? Utils.tileName(id, lang) : id)}">${Art.svg(id)}</span>`;
  }

  function storageGet(key) {
    try { return Utils && Utils.storage ? Utils.storage.readJson(key) : null; } catch (_) { return null; }
  }
  function storageSet(key, val) {
    try { return Utils && Utils.storage ? Utils.storage.writeJson(key, val) : false; } catch (_) { return false; }
  }

  function renderShareCardCanvas(dateStr, grades, score, total, elapsedSec, lang) {
    if (typeof global.document === 'undefined' || typeof global.document.createElement !== 'function') return null;
    const canvas = global.document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(540, 380, 80, 540, 540, 760);
    grad.addColorStop(0, '#0e6152');
    grad.addColorStop(0.6, '#06493e');
    grad.addColorStop(1, '#042d26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = 'rgba(212,176,100,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, 996, 996);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#edd088';
    ctx.font = '800 28px "Avenir Next", Inter, sans-serif';
    ctx.fillText(`MAHJONG STEPS · MCR 81-FAN DAILY 5 · ${dateStr}`, 540, 148);

    ctx.fillStyle = '#faf8f2';
    ctx.font = '700 84px Baskerville, Georgia, "Songti SC", serif';
    ctx.fillText(lang === 'en' ? `Score ${score} / ${total}` : `今日战绩 ${score} / ${total}`, 540, 310);

    const emojiRow = grades.map(g => g === 'perfect' ? '🟩' : g === 'close' ? '🟨' : '🟥').join(' ');
    ctx.font = '96px sans-serif';
    ctx.fillText(emojiRow, 540, 520);

    ctx.fillStyle = '#d6e7e0';
    ctx.font = '600 34px "Avenir Next", Inter, sans-serif';
    ctx.fillText(lang === 'en' ? `Completed in ${elapsedSec}s · Zero Spoilers` : `用时 ${elapsedSec} 秒 · 无剧透战报`, 540, 670);

    ctx.fillStyle = '#f4cc72';
    ctx.font = '700 32px "Avenir Next", Inter, sans-serif';
    ctx.fillText(lang === 'en' ? 'mahjongsteps.com/en/tools/mcr-fan-quiz/' : 'mahjongsteps.com/tools/mcr-fan-quiz/', 540, 910);

    return canvas;
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = ['zh', 'tw', 'en'].includes(rootEl.dataset.lang) ? rootEl.dataset.lang : 'zh';
    const rootRel = rootEl.dataset.rootRel || '../../';
    const c = COPY[lang] || COPY.zh;
    const langPrefix = lang === 'zh' ? '' : `${lang}/`;
    const calcBase = `${rootRel}${langPrefix}tools/mcr-fan-calculator/`;

    const dateStr = utcDateKey();
    const dailySaved = storageGet('mj-mcr-daily-v1') || { lastDate: '', streak: 0, records: {} };
    const mistakesSaved = Array.isArray(storageGet('mj-mcr-mistakes-v1')) ? storageGet('mj-mcr-mistakes-v1') : [];

    // Check URL ?fan={no} deep link
    const searchStr = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const params = new URLSearchParams(searchStr.replace(/^\?/, ''));
    const paramFan = Number(params.get('fan'));
    const targetedFan = Number.isInteger(paramFan) && paramFan >= 1 && paramFan <= 81 ? paramFan : null;

    const todayRec = dailySaved.records && dailySaved.records[dateStr] ? dailySaved.records[dateStr] : null;

    const state = {
      tab: targetedFan ? 'unlimited' : 'daily', // 'daily' | 'unlimited' | 'mistakes'
      tier: 'all',
      targetedFan,
      answerMode: 'fast', // 'fast' | 'pick'
      pack: targetedFan ? buildTargetedFanPack(targetedFan) : buildDailyPack(dateStr),
      idx: 0,
      inputScore: '',
      verdict: 'legal', // 'legal' | 'fraud'
      pickedFans: [],
      submitted: false,
      lastGrade: null, // 'perfect' | 'close' | 'wrong'
      grades: todayRec && !targetedFan ? todayRec.grades.slice() : [],
      startedAt: Date.now(),
      elapsedSec: todayRec ? todayRec.elapsedSec : 0,
      showSummary: !!(todayRec && !targetedFan),
      mistakes: mistakesSaved.slice(),
      shareFeedback: '',
      dailyStreak: dailySaved.streak || 0
    };

    function currentQ() {
      return state.pack[state.idx] || null;
    }

    function resetQuestionInput() {
      state.inputScore = '';
      state.verdict = 'legal';
      state.pickedFans = [];
      state.submitted = false;
      state.lastGrade = null;
    }

    function startUnlimitedPack(tier) {
      state.tab = 'unlimited';
      state.tier = tier || state.tier;
      state.targetedFan = null;
      const pool = state.tier === 'all' ? QUESTION_BANK.slice() : QUESTION_BANK.filter(q => q.tier === state.tier);
      const rng = xorshift32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
      const out = [];
      while (out.length < Math.min(5, pool.length)) {
        const i = Math.floor(rng() * pool.length);
        out.push(pool.splice(i, 1)[0]);
      }
      state.pack = out;
      state.idx = 0;
      state.grades = [];
      state.showSummary = false;
      state.startedAt = Date.now();
      resetQuestionInput();
    }

    function startMistakesPack() {
      state.tab = 'mistakes';
      state.targetedFan = null;
      state.pack = state.mistakes.map(id => {
        const hit = QUESTION_BANK.find(q => q.id === id);
        if (hit) return hit;
        const m = String(id).match(/^ex-fan-(\d+)$/);
        return m ? buildQuestionFromExample(Number(m[1])) : null;
      }).filter(Boolean);
      state.idx = 0;
      state.grades = [];
      state.showSummary = false;
      state.startedAt = Date.now();
      resetQuestionInput();
    }

    function saveMistakes() {
      storageSet('mj-mcr-mistakes-v1', state.mistakes);
    }

    function saveDailyRecord() {
      const elapsed = Math.max(5, Math.round((Date.now() - state.startedAt) / 1000));
      state.elapsedSec = elapsed;
      const rec = storageGet('mj-mcr-daily-v1') || { lastDate: '', streak: 0, records: {} };
      if (!rec.records[dateStr]) {
        const prevDate = rec.lastDate;
        let nextStreak = 1;
        if (prevDate) {
          const diffDays = Math.round((new Date(dateStr + 'T00:00:00Z') - new Date(prevDate + 'T00:00:00Z')) / 86400000);
          if (diffDays === 1) nextStreak = (rec.streak || 0) + 1;
          else if (diffDays === 0) nextStreak = rec.streak || 1;
        }
        rec.lastDate = dateStr;
        rec.streak = nextStreak;
        rec.records[dateStr] = { grades: state.grades.slice(), elapsedSec: elapsed };
        storageSet('mj-mcr-daily-v1', rec);
        state.dailyStreak = nextStreak;
      }
    }

    function calcLinkForQ(q) {
      const p = new URLSearchParams();
      p.set('hand', q.concealed.join(','));
      if (q.melds && q.melds.length) {
        p.set('melds', q.melds.map(m => `${m.type === 'kong' && m.concealed ? 'ckong' : m.type}:${m.tiles[0]}`).join(','));
      }
      if (q.winTile) p.set('win', q.winTile);
      if (q.source && q.source !== 'discard') p.set('src', q.source);
      if (q.roundWind) p.set('rw', q.roundWind);
      if (q.seatWind) p.set('sw', q.seatWind);
      if (q.flowers) p.set('fl', String(q.flowers));
      if (q.method && q.method !== 'normal') p.set('m', q.method);
      if (q.lastTile) p.set('lt', '1');
      return `${calcBase}?${p.toString()}`;
    }

    function renderSummary() {
      const perfectCnt = state.grades.filter(g => g === 'perfect').length;
      const emoji = state.grades.map(g => g === 'perfect' ? '🟩' : g === 'close' ? '🟨' : '🟥').join(' ');
      return `<div class="mj-tool-result mj-mcr-quiz-summary">
        <div class="mj-mn-gold-kicker">${state.tab === 'daily' ? `UTC DAILY 5 · ${dateStr}` : 'MCR PRACTICE COMPLETE'}</div>
        <h2 class="mj-tool-res-title">${esc(c.summaryTitle(perfectCnt, state.grades.length))}</h2>
        <div class="dp-emoji-grid">${emoji}</div>
        ${state.tab === 'daily' ? `<p class="mj-hk-note">${esc(c.dailyDoneNote)}</p>` : ''}
        <div class="dp-summary-actions">
          <button type="button" class="btn" data-mq-copy>📋 ${esc(c.copyShare)}</button>
          <button type="button" class="btn alt" data-mq-png>🖼️ ${esc(c.savePng)}</button>
          <button type="button" class="btn alt" data-mq-new-unlimited>♾️ ${esc(c.newPack)}</button>
        </div>
        ${state.shareFeedback ? `<p class="mj-mcr-share-ok" style="margin-top:10px">${esc(state.shareFeedback)}</p>` : ''}
      </div>`;
    }

    function renderQuestionCard() {
      const q = currentQ();
      if (!q) {
        return `<div class="mj-tool-result"><p>${esc(c.emptyMistakes)}</p></div>`;
      }
      const ev = evaluateQuestion(q);

      // Context chips
      const ctxChips = [
        q.source === 'selfDraw' ? c.ctxSelf : c.ctxDiscard,
        `${c.ctxRound}: ${c.winds[q.roundWind || 'z1']}`,
        `${c.ctxSeat}: ${c.winds[q.seatWind || 'z1']}`
      ];
      if (q.flowers > 0) ctxChips.push(c.ctxFlowers(q.flowers));
      if (q.method && c.methods[q.method]) ctxChips.push(c.methods[q.method]);
      if (q.lastTile) ctxChips.push(c.lastTileTag);

      let winDone = false;
      const handTiles = q.concealed.map(t => {
        const isW = !winDone && t === q.winTile;
        if (isW) winDone = true;
        return `<span class="mj-mcr-q-tile${isW ? ' is-win-slot' : ''}">${tileSvg(t, lang)}${isW ? `<span class="mj-mcr-win-pill">${esc(c.winTag)}</span>` : ''}</span>`;
      }).join('');

      const meldsHtml = q.melds && q.melds.length
        ? `<div class="mj-mcr-q-melds"><span class="mj-mcr-q-lbl">${esc(c.meldsLbl)}</span><div class="mj-tool-melds">${q.melds.map(m => {
          const tag = m.type === 'kong' && m.concealed ? c.meldTag.ckong : c.meldTag[m.type];
          return `<span class="mj-tool-meld-chip"><small>${esc(tag)}</small>${m.tiles.map(t => tileSvg(t, lang)).join('')}</span>`;
        }).join('')}</div></div>`
        : '';

      // Answer panel (Mode A: Fast Score | Mode B: Exact Fan Picker)
      let answerHtml = '';
      if (!state.submitted) {
        if (state.answerMode === 'fast') {
          const quickNums = [1, 6, 7, 8, 10, 12, 16, 18, 24, 26];
          answerHtml = `<div class="mj-mcr-answer-box">
            <p class="mj-mcr-ans-prompt">${esc(c.fastPrompt)}</p>
            <div class="mj-mcr-fast-row">
              <input type="number" min="0" max="300" inputmode="numeric" class="mj-mcr-score-input" data-mq-score-input value="${esc(state.inputScore)}" placeholder="0–120">
              <button type="button" class="mj-tool-chip${state.verdict === 'legal' ? ' active' : ''}" data-mq-verdict="legal">${esc(c.verdictLegal)}</button>
              <button type="button" class="mj-tool-chip${state.verdict === 'fraud' ? ' active' : ''}" data-mq-verdict="fraud">${esc(c.verdictFraud)}</button>
            </div>
            <div class="mj-mcr-quick-nums">${quickNums.map(n => `<button type="button" class="mj-tool-chip" data-mq-qnum="${n}">${n}</button>`).join('')}</div>
            <button type="button" class="btn" data-mq-submit>${esc(c.submit)}</button>
          </div>`;
        } else {
          // Mode B: Grouped fan chips (popular + all relevant tiers)
          const groups = [
            { lbl: '88–24', nos: [1,2,3,4,5,6,7,8,11,12,13,14,15,16,18,19,20,21,22,23,24,25,26,27] },
            { lbl: '16–8', nos: [28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48] },
            { lbl: '6–4', nos: [49,50,51,52,53,54,55,56,57,58] },
            { lbl: '2–1', nos: [59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80] }
          ];
          const pickedSum = state.pickedFans.reduce((s, no) => s + Fans.byNo(no).points, 0);
          answerHtml = `<div class="mj-mcr-answer-box">
            <p class="mj-mcr-ans-prompt">${esc(c.pickPrompt)}</p>
            <div class="mj-mcr-picked-sum">${esc(c.pickedSum(pickedSum, pickedSum >= 8))}</div>
            ${groups.map(g => `<div class="mj-mcr-tier-group">
              <small>${g.lbl}</small>
              <div class="mj-mcr-fan-chips">${g.nos.map(no => {
                const f = Fans.byNo(no);
                const on = state.pickedFans.includes(no);
                return `<button type="button" class="mj-tool-chip${on ? ' active' : ''}" data-mq-pick-fan="${no}">${esc(f.name[lang] || f.name.zh)} (${f.points})</button>`;
              }).join('')}</div>
            </div>`).join('')}
            <button type="button" class="btn" data-mq-submit style="margin-top:12px">${esc(c.submit)}</button>
          </div>`;
        }
      } else {
        const gradeCls = state.lastGrade === 'perfect' ? 'ok' : state.lastGrade === 'close' ? 'warn' : 'bad';
        const gradeTxt = state.lastGrade === 'perfect' ? c.perfect : state.lastGrade === 'close' ? c.close : c.wrong;
        const inMistakes = state.mistakes.includes(q.id);
        const validItems = ev.breakdown.map(item =>
          `<span class="mj-mcr-fan-item is-valid"><span>${esc(item.name[lang] || item.name.zh)}</span><b>+${item.fan}</b></span>`
        ).join('');
        const exBox = ev.excluded && ev.excluded.length
          ? `<div class="mj-mcr-ex-box">
              <div class="mj-mcr-ex-title">🚫 ${esc(c.excludedTitle)}</div>
              <ul class="mj-mcr-ex-list">${ev.excluded.map(ex => {
                const msg = ex.reasonKey === 'once-only'
                  ? c.exOnceOnly(ex.excludedByName[lang] || ex.excludedByName.zh, Fans.byNo(ex.excludedByNo).points, ex.name[lang] || ex.name.zh, ex.fan)
                  : c.exImplied(ex.excludedByName[lang] || ex.excludedByName.zh, Fans.byNo(ex.excludedByNo).points, ex.name[lang] || ex.name.zh, ex.fan);
                return `<li>${esc(msg)}</li>`;
              }).join('')}</ul>
            </div>`
          : '';
        const isLast = state.idx >= state.pack.length - 1;
        answerHtml = `<div class="mj-mcr-reveal-box">
          <div class="mj-tool-res-head">
            <span class="mj-tool-badge ${gradeCls}">${esc(gradeTxt)}</span>
            <strong>${esc(c.truthLine(ev.baseFan, ev.legal, ev.flowerFan))}</strong>
          </div>
          <div class="mj-mcr-subhead">✅ ${esc(c.validTitle)}</div>
          <div class="mj-hk-list">${validItems}</div>
          ${exBox}
          <div class="mj-share-hand-bar">
            <button type="button" class="btn" data-mq-next>${esc(isLast ? c.finishDaily : c.next)}</button>
            <button type="button" class="btn alt" data-mq-toggle-mistake="${esc(q.id)}">${esc(inMistakes ? c.rmMistake : c.addMistake)}</button>
            <a class="btn alt" href="${esc(calcLinkForQ(q))}">${esc(c.openCalc)}</a>
          </div>
        </div>`;
      }

      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <span class="mj-tool-badge ok">${esc(c.qCounter(state.idx + 1, state.pack.length))}</span>
          <div class="mj-mcr-mode-switch">
            <button type="button" class="mj-tool-chip${state.answerMode === 'fast' ? ' active' : ''}" data-mq-amode="fast">${esc(c.modeFast)}</button>
            <button type="button" class="mj-tool-chip${state.answerMode === 'pick' ? ' active' : ''}" data-mq-amode="pick">${esc(c.modePick)}</button>
          </div>
        </div>
        <div class="dp-chips">${ctxChips.map(x => `<span class="dp-chip">${esc(x)}</span>`).join('')}</div>
        <div class="mj-tool-rack-box">
          ${meldsHtml}
          <div class="mj-mcr-q-lbl" style="color:#edd088;margin-bottom:6px">${esc(c.concealedLbl)}</div>
          <div class="mj-tool-hand">${handTiles}</div>
        </div>
        ${answerHtml}
      </div>`;
    }

    function render() {
      const targetedFanObj = state.targetedFan ? Fans.byNo(state.targetedFan) : null;
      const tierBar = state.tab === 'unlimited'
        ? `<div class="mj-tool-bar">
            <div class="mj-tool-presets">
              ${['all', 'starter', 'nonrep', 'hell'].map(tk =>
                `<button type="button" class="mj-tool-chip${state.tier === tk && !state.targetedFan ? ' active' : ''}" data-mq-tier="${tk}">${esc(c.tiers[tk])}</button>`
              ).join('')}
            </div>
          </div>`
        : '';

      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-tool-bar">
          <div class="mj-am-tabs">
            <button type="button" class="mj-am-tab${state.tab === 'daily' ? ' active' : ''}" data-mq-tab="daily">${esc(c.tabDaily)}</button>
            <button type="button" class="mj-am-tab${state.tab === 'unlimited' ? ' active' : ''}" data-mq-tab="unlimited">${esc(c.tabUnlimited)}</button>
            <button type="button" class="mj-am-tab${state.tab === 'mistakes' ? ' active' : ''}" data-mq-tab="mistakes">${esc(c.tabMistakes(state.mistakes.length))}</button>
          </div>
          ${state.dailyStreak > 0 ? `<span class="dp-streak-pill">${esc(c.dailyStreak(state.dailyStreak))}</span>` : ''}
        </div>
        ${targetedFanObj ? `<div class="mj-mn-notice">${esc(c.targetedBanner(targetedFanObj.no, targetedFanObj.name[lang] || targetedFanObj.name.zh))}</div>` : ''}
        ${tierBar}
        ${state.showSummary ? renderSummary() : renderQuestionCard()}
      </div>`;
    }

    rootEl.addEventListener('input', e => {
      const t = e.target;
      if (t && t.dataset && 'mqScoreInput' in t.dataset) {
        state.inputScore = t.value;
        const n = Number(t.value);
        if (t.value !== '' && !Number.isNaN(n)) {
          state.verdict = n >= 8 ? 'legal' : 'fraud';
        }
      }
    });

    rootEl.addEventListener('click', async e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn || !btn.dataset) return;
      const d = btn.dataset;

      if (d.mqTab) {
        state.shareFeedback = '';
        if (d.mqTab === 'daily') {
          state.tab = 'daily';
          state.targetedFan = null;
          state.pack = buildDailyPack(dateStr);
          const saved = storageGet('mj-mcr-daily-v1');
          const rec = saved && saved.records && saved.records[dateStr];
          if (rec) {
            state.grades = rec.grades.slice();
            state.elapsedSec = rec.elapsedSec;
            state.showSummary = true;
          } else {
            state.idx = 0;
            state.grades = [];
            state.showSummary = false;
            state.startedAt = Date.now();
            resetQuestionInput();
          }
        } else if (d.mqTab === 'unlimited') {
          startUnlimitedPack(state.tier);
        } else if (d.mqTab === 'mistakes') {
          startMistakesPack();
        }
        render();
        return;
      }

      if (d.mqTier) {
        startUnlimitedPack(d.mqTier);
        render();
        return;
      }

      if (d.mqAmode) {
        state.answerMode = d.mqAmode;
        render();
        return;
      }

      if (d.mqVerdict) {
        state.verdict = d.mqVerdict;
        render();
        return;
      }

      if (d.mqQnum !== undefined) {
        state.inputScore = d.mqQnum;
        state.verdict = Number(d.mqQnum) >= 8 ? 'legal' : 'fraud';
        render();
        return;
      }

      if (d.mqPickFan !== undefined) {
        const no = Number(d.mqPickFan);
        const i = state.pickedFans.indexOf(no);
        if (i >= 0) state.pickedFans.splice(i, 1);
        else state.pickedFans.push(no);
        render();
        return;
      }

      if ('mqSubmit' in d) {
        const q = currentQ();
        if (!q || state.submitted) return;
        const ev = evaluateQuestion(q);
        let grade = 'wrong';
        if (state.answerMode === 'fast') {
          const userNum = Number(state.inputScore);
          const userLegal = state.verdict === 'legal';
          if (userLegal === ev.legal && state.inputScore !== '' && userNum === ev.baseFan) grade = 'perfect';
          else if (userLegal === ev.legal && state.inputScore !== '' && Math.abs(userNum - ev.baseFan) <= 2) grade = 'close';
        } else {
          const userSet = new Set(state.pickedFans);
          const truthSet = new Set(ev.breakdown.map(x => x.no));
          const exact = userSet.size === truthSet.size && [...truthSet].every(no => userSet.has(no));
          const userSum = state.pickedFans.reduce((s, no) => s + Fans.byNo(no).points, 0);
          if (exact) grade = 'perfect';
          else if ((userSum >= 8) === ev.legal && Math.abs(userSum - ev.baseFan) <= 2) grade = 'close';
        }
        state.submitted = true;
        state.lastGrade = grade;
        state.grades.push(grade);
        if (grade !== 'perfect' && !state.mistakes.includes(q.id)) {
          state.mistakes.push(q.id);
          saveMistakes();
        }
        render();
        return;
      }

      if ('mqNext' in d) {
        if (state.idx < state.pack.length - 1) {
          state.idx++;
          resetQuestionInput();
        } else {
          state.showSummary = true;
          if (state.tab === 'daily') saveDailyRecord();
        }
        render();
        return;
      }

      if (d.mqToggleMistake) {
        const id = d.mqToggleMistake;
        const i = state.mistakes.indexOf(id);
        if (i >= 0) state.mistakes.splice(i, 1);
        else state.mistakes.push(id);
        saveMistakes();
        render();
        return;
      }

      if ('mqNewUnlimited' in d) {
        startUnlimitedPack(state.tier);
        render();
        return;
      }

      if ('mqCopy' in d) {
        const perfectCnt = state.grades.filter(g => g === 'perfect').length;
        const emoji = state.grades.map(g => g === 'perfect' ? '🟩' : g === 'close' ? '🟨' : '🟥').join('');
        const url = `https://mahjongsteps.com/${langPrefix}tools/mcr-fan-quiz/`;
        const txt = lang === 'en'
          ? `MCR 81-Fan Daily 5 · ${dateStr}\n${emoji} (${perfectCnt}/${state.grades.length}) · ${state.elapsedSec || 45}s\nZero spoilers — beat my score: ${url}`
          : `国标 81 番每日 5 题 · ${dateStr}\n${emoji}（${perfectCnt}/${state.grades.length}）· ${state.elapsedSec || 45} 秒\n无剧透挑战同题：${url}`;
        try {
          if (global.navigator && global.navigator.clipboard) await global.navigator.clipboard.writeText(txt);
          state.shareFeedback = c.copied;
        } catch (_) {
          state.shareFeedback = txt;
        }
        render();
        return;
      }

      if ('mqPng' in d) {
        const perfectCnt = state.grades.filter(g => g === 'perfect').length;
        const canvas = renderShareCardCanvas(dateStr, state.grades, perfectCnt, state.grades.length, state.elapsedSec || 45, lang);
        if (canvas && typeof canvas.toDataURL === 'function' && typeof global.document !== 'undefined') {
          const a = global.document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = `mcr-daily5-${dateStr}.png`;
          global.document.body.appendChild(a);
          a.click();
          global.document.body.removeChild(a);
        }
      }
    });

    render();
    return { getState: () => state, render };
  }

  function autoMount() {
    if (typeof global.document === 'undefined') return;
    const el = global.document.getElementById('toolRoot');
    if (el && el.dataset && el.dataset.tool === 'mcr-quiz') mount(el);
  }

  if (typeof global.document !== 'undefined') {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  const api = { mount, QUESTION_BANK, buildDailyPack, buildTargetedFanPack, evaluateQuestion, utcDateKey };
  global.MahjongMCRQuizTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
