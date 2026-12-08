/* Standalone Hong Kong Mahjong Faan & Points Calculator.
   100% reuses playground/judges.js + course/hk-rules.js + tile-art.js + tile-utils.js.
   Dual-loaded: browser global `MahjongHKFaanCalculatorTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Judges = isNode ? require('../playground/judges.js') : global.MahjongPlaygroundJudges;
  const HK = isNode ? require('../course/hk-rules.js') : global.HKLearningRules;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const SUIT_ROWS = [
    { key: 'm', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
    { key: 'p', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
    { key: 's', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
    { key: 'z', tiles: ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'] }
  ];

  const PRESETS = [
    {
      id: 'half-flush-dragon',
      concealed: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'z1', 'z1'],
      melds: [{ type: 'pung', tiles: ['z5', 'z5', 'z5'], concealed: false }],
      source: 'discard', seat: 0, roundWind: 'z1', hkSevenPairs: false,
      label: { zh: '示例 1：混一色碰红中（4 番）', tw: '示例 1：混一色碰紅中（4 番）', en: 'Example 1: Half Flush + Dragon (4 Faan)' }
    },
    {
      id: 'triplets-selfdraw',
      concealed: ['m4', 'm4', 'm4', 's7', 's7', 's7', 'z1', 'z1', 'z1', 'p9', 'p9'],
      melds: [{ type: 'pung', tiles: ['p2', 'p2', 'p2'], concealed: false }],
      source: 'selfDraw', seat: 0, roundWind: 'z1', hkSevenPairs: false,
      label: { zh: '示例 2：对对胡双东自摸（6 番）', tw: '示例 2：對對胡雙東自摸（6 番）', en: 'Example 2: All Triplets Self-Draw (6 Faan)' }
    },
    {
      id: 'full-flush-limit',
      concealed: ['s1', 's2', 's3', 's2', 's3', 's4', 's5', 's6', 's7', 's7', 's8', 's9', 's5', 's5'],
      melds: [],
      source: 'selfDraw', seat: 0, roundWind: 'z1', hkSevenPairs: false,
      label: { zh: '示例 3：清一色平胡满贯（10 番）', tw: '示例 3：清一色平胡滿貫（10 番）', en: 'Example 3: Full Flush Limit (10 Faan)' }
    }
  ];

  const FAN_NAMES = {
    allSequences: { zh: '平胡', tw: '平胡', en: 'All Sequences (Ping Wu)' },
    allTriplets: { zh: '对对胡', tw: '對對胡', en: 'All Triplets (Dui Dui Wu)' },
    halfFlush: { zh: '混一色', tw: '混一色', en: 'Half Flush (Wan Yat Sik)' },
    fullFlush: { zh: '清一色', tw: '清一色', en: 'Full Flush (Ching Yat Sik)' },
    allHonors: { zh: '字一色', tw: '字一色', en: 'All Honours (Zi Yat Sik)' },
    dragon: { zh: '三元牌刻子（中/发/白）', tw: '三元牌刻子（中／發／白）', en: 'Dragon Triplet / Kong' },
    seatWind: { zh: '门风刻子', tw: '門風刻子', en: 'Seat Wind Triplet / Kong' },
    roundWind: { zh: '圈风刻子', tw: '圈風刻子', en: 'Round Wind Triplet / Kong' },
    concealed: { zh: '门前清', tw: '門前清', en: 'Concealed Hand' },
    selfDraw: { zh: '自摸', tw: '自摸', en: 'Self-Draw (Zi Mo)' },
    orphans: { zh: '十三幺', tw: '十三么', en: 'Thirteen Orphans' },
    sevenPairs: { zh: '七对子（桌规）', tw: '七對子（桌規）', en: 'Seven Pairs (House Rule)' }
  };

  const COPY = {
    zh: {
      presetsLbl: '经典胡牌示例：',
      clear: '全部清空',
      winModeLbl: '胡牌方式',
      selfDraw: '自摸',
      discard: '点炮',
      roundWindLbl: '圈风',
      seatWindLbl: '门风',
      winds: ['东', '南', '西', '北'],
      sevenPairsOpt: '启用七对子（4 番桌规）',
      suits: { m: '万子', p: '筒子', s: '条子', z: '风与箭' },
      handTitle: '手牌与副露（点击单牌或 × 移出）',
      emptyHand: '请点击下方牌面板加入暗牌，或切换左侧模式添加明牌吃/碰/杠',
      addModeLbl: '点选下方牌面时：',
      modes: { concealed: '加暗牌', chow: '+ 明吃(顺子)', pung: '+ 明碰(刻子)', kong: '+ 明杠', ckong: '+ 暗杠' },
      meldTag: { chow: '吃', pung: '碰', kong: '明杠', ckong: '暗杠' },
      statusReady: (c, m) => `暗牌 ${c} 张 + 副露 ${m} 组 · 牌数已齐`,
      statusNeed: (need, m) => `副露 ${m} 组 · 还需 ${need} 张暗牌组成胡牌`,
      hint: '完整胡牌需要「4 组面子（含副露）+ 1 对将牌」，总暗牌数为 14 − 副露数 × 3；点「+ 明吃」时请点顺子的第一张牌（1–7）。',
      resTitle: '香港麻将算番与积分结果',
      needMoreTitle: '继续补齐手牌即可自动算番',
      needMoreDesc: need => `当前还需要再选 ${need} 张暗牌（或添加副露）凑齐 14 张标准牌数。`,
      notWinBadge: '尚未构成胡牌牌型',
      notWinDesc: '当前牌数已齐，但无法拆分成「4 组面子 + 1 对将牌」（或十三幺 / 七对子）。请检查暗牌组合。',
      lowFanBadge: f => `不足 3 番起胡门槛 · 当前 ${f} 番`,
      lowFanDesc: '香港麻将经典规则要求合计至少 3 番才可宣告胡牌；下方列出当前已达成的番种供排查：',
      legalBadge: f => `合法胡牌 · 合计 ${f} 番`,
      limitBadge: (raw) => raw > 10 ? `满贯封顶 · 10 番（原始 ${raw} 番）` : '满贯封顶 · 10 番',
      fanUnit: '番',
      pairTag: '将',
      meldConcealedTag: '暗',
      noFanYet: '当前为 0 番鸡胡（没有任何加番项）。',
      settleDiscard: (s) => `点炮结算（香港半辣上积分表）：放炮者独付 <strong>${s.total}</strong> 分（按 ${s.fan} 番结算）。`,
      settleSelf: (s) => `自摸结算（香港半辣上积分表）：其余三家每人付 <strong>${s.paymentEach}</strong> 分，合计收取 <strong>${s.total}</strong> 分（按 ${s.fan} 番结算）。`,
      engineNote: '算番引擎与雀步实战牌桌 100% 同源（无花、3 番起胡、10 番封顶经典核心番种）；花牌、大三元、大四喜等 30 组完整番种定义请参考香港麻将 30 番图解表。'
    },
    tw: {
      presetsLbl: '經典胡牌示例：',
      clear: '全部清空',
      winModeLbl: '胡牌方式',
      selfDraw: '自摸',
      discard: '出銃／點炮',
      roundWindLbl: '圈風',
      seatWindLbl: '門風',
      winds: ['東', '南', '西', '北'],
      sevenPairsOpt: '啟用七對子（4 番桌規）',
      suits: { m: '萬子', p: '筒子', s: '索子', z: '風與箭' },
      handTitle: '手牌與副露（點擊單牌或 × 移出）',
      emptyHand: '請點擊下方牌面板加入暗牌，或切換左側模式添加明牌上／碰／槓',
      addModeLbl: '點選下方牌面時：',
      modes: { concealed: '加暗牌', chow: '+ 上(順子)', pung: '+ 碰(刻子)', kong: '+ 明槓', ckong: '+ 暗槓' },
      meldTag: { chow: '上', pung: '碰', kong: '明槓', ckong: '暗槓' },
      statusReady: (c, m) => `暗牌 ${c} 張 + 副露 ${m} 組 · 牌數已齊`,
      statusNeed: (need, m) => `副露 ${m} 組 · 還需 ${need} 張暗牌組成胡牌`,
      hint: '完整胡牌需要「4 組面子（含副露）+ 1 對眼」，總暗牌數為 14 − 副露數 × 3；點「+ 上」時請點順子的第一張牌（1–7）。',
      resTitle: '香港麻雀計番與積分結果',
      needMoreTitle: '繼續補齊手牌即可自動計番',
      needMoreDesc: need => `目前還需要再選 ${need} 張暗牌（或加入副露）湊齊標準牌數。`,
      notWinBadge: '尚未構成胡牌牌型',
      notWinDesc: '目前牌數已齊，但無法拆分成「4 組面子 + 1 對眼」（或十三么／七對子）。請檢查暗牌組合。',
      lowFanBadge: f => `不足 3 番起胡門檻 · 目前 ${f} 番`,
      lowFanDesc: '香港麻雀經典規則要求合計至少 3 番才可宣告食胡；下方列出目前已達成的番種供排查：',
      legalBadge: f => `合法食胡 · 合計 ${f} 番`,
      limitBadge: (raw) => raw > 10 ? `滿貫封頂 · 10 番（原始 ${raw} 番）` : '滿貫封頂 · 10 番',
      fanUnit: '番',
      pairTag: '眼',
      meldConcealedTag: '暗',
      noFanYet: '目前為 0 番雞胡（沒有任何加番項）。',
      settleDiscard: (s) => `出銃結算（香港半辣上積分表）：出銃者獨付 <strong>${s.total}</strong> 分（按 ${s.fan} 番結算）。`,
      settleSelf: (s) => `自摸結算（香港半辣上積分表）：其餘三家每人付 <strong>${s.paymentEach}</strong> 分，合計收取 <strong>${s.total}</strong> 分（按 ${s.fan} 番結算）。`,
      engineNote: '計番引擎與雀步實戰牌桌 100% 同源（無花、3 番起胡、10 番封頂經典核心番種）；花牌、大三元、大四喜等 30 組完整番種定義請參考香港麻雀 30 番圖解表。'
    },
    en: {
      presetsLbl: 'Classic Hands:',
      clear: 'Clear All',
      winModeLbl: 'Win Type',
      selfDraw: 'Self-Draw',
      discard: 'Discard Win',
      roundWindLbl: 'Round Wind',
      seatWindLbl: 'Seat Wind',
      winds: ['East', 'South', 'West', 'North'],
      sevenPairsOpt: 'Allow Seven Pairs (4-faan house rule)',
      suits: { m: 'Craks (m)', p: 'Dots (p)', s: 'Bams (s)', z: 'Honours' },
      handTitle: 'Your Hand & Melds (click tile or × to remove)',
      emptyHand: 'Click tiles below to add concealed tiles, or switch mode to add Chow/Pung/Kong melds',
      addModeLbl: 'Click picker to add:',
      modes: { concealed: 'Concealed Tile', chow: '+ Chow (Seq)', pung: '+ Pung (Triplet)', kong: '+ Open Kong', ckong: '+ Closed Kong' },
      meldTag: { chow: 'Chow', pung: 'Pung', kong: 'Kong', ckong: 'Closed Kong' },
      statusReady: (c, m) => `${c} concealed + ${m} melds · Ready to score`,
      statusNeed: (need, m) => `${m} melds · Add ${need} more concealed tile${need === 1 ? '' : 's'}`,
      hint: 'A winning hand needs 4 sets (melds + concealed) + 1 pair (14 − melds × 3 concealed tiles). For "+ Chow", click the lowest tile (1–7) of the sequence.',
      resTitle: 'Hong Kong Mahjong Faan & Points Result',
      needMoreTitle: 'Add tiles to score your hand',
      needMoreDesc: need => `Select ${need} more concealed tile${need === 1 ? '' : 's'} (or add melds) to complete a full winning hand.`,
      notWinBadge: 'Not a Winning Shape',
      notWinDesc: 'You have the right tile count, but these tiles do not form 4 sets + 1 pair (or Thirteen Orphans / Seven Pairs). Adjust tiles to check again.',
      lowFanBadge: f => `Below 3-Faan Minimum · Currently ${f} Faan`,
      lowFanDesc: 'Classic Hong Kong Mahjong requires at least 3 faan to declare a win. Current scoring items are listed below:',
      legalBadge: f => `Valid Win · ${f} Faan`,
      limitBadge: (raw) => raw > 10 ? `10-Faan Limit Cap (Raw ${raw} Faan)` : '10-Faan Limit Hand',
      fanUnit: 'faan',
      pairTag: 'Pair',
      meldConcealedTag: 'Closed',
      noFanYet: '0 faan (Chicken Hand — no scoring patterns met yet).',
      settleDiscard: (s) => `Discard Win Payout (HKMA table): Discarder pays <strong>${s.total}</strong> pts (${s.fan} faan).`,
      settleSelf: (s) => `Self-Draw Payout (HKMA table): Each of the 3 opponents pays <strong>${s.paymentEach}</strong> pts — total <strong>${s.total}</strong> pts (${s.fan} faan).`,
      engineNote: 'Uses the exact same no-flower HK scoring engine as the live Mahjong Steps table (3-faan min, 10-faan cap). For flowers and rare limit patterns like Big Three Dragons, browse the full 30-Faan Chart below.'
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

  function scoreLayout(layout, melds, seat, source, roundWind, allTiles) {
    const suits = new Set(allTiles.filter(x => /^[mps]/.test(x)).map(x => x[0]));
    const hasHonor = allTiles.some(x => x[0] === 'z');
    const seats = ['z1', 'z2', 'z3', 'z4'];
    let fan = 0;
    if (layout.groups.every(x => x.type === 'chow')) fan += 1;
    if (layout.groups.every(x => x.type === 'pung' || x.type === 'kong')) fan += 3;
    if (suits.size === 0 && hasHonor) fan += 10;
    else if (suits.size === 1 && !hasHonor) fan += 7;
    else if (suits.size === 1 && hasHonor) fan += 3;
    for (const group of layout.groups) {
      if (group.type === 'chow') continue;
      const t = group.tiles[0];
      if (['z5', 'z6', 'z7'].includes(t)) fan += 1;
      if (t === seats[seat]) fan += 1;
      if (t === (roundWind || 'z1')) fan += 1;
    }
    if (melds.every(m => !!m.concealed)) fan += 1;
    if (source === 'selfDraw') fan += 1;
    return fan;
  }

  function evaluateHKHand({ concealed, melds, seat, source, roundWind, hkSevenPairs }) {
    const cleanMelds = (melds || []).slice(0, 4);
    const needConcealed = 14 - cleanMelds.length * 3;
    const hand = sortTiles(concealed || []);
    if (hand.length !== needConcealed) {
      return { status: 'incomplete', need: Math.max(0, needConcealed - hand.length), expected: needConcealed, count: hand.length };
    }
    const res = Judges.hkScore(hand, cleanMelds, seat || 0, source || 'discard', roundWind || 'z1', { hkSevenPairs: !!hkSevenPairs });
    if (!res) {
      return { status: 'not-winning', hand, melds: cleanMelds };
    }
    // Extract best visual decomposition (4 sets + 1 pair, Seven Pairs, or Thirteen Orphans)
    let decomp = null;
    const isOrph = res.breakdown.some(b => b.id === 'orphans');
    const isSP = res.breakdown.some(b => b.id === 'sevenPairs');
    if (isOrph) {
      decomp = { kind: 'orphans', tiles: hand };
    } else if (isSP) {
      const pairs = [];
      for (let i = 0; i < hand.length; i += 2) pairs.push([hand[i], hand[i + 1]]);
      decomp = { kind: 'sevenPairs', pairs };
    } else {
      const allTiles = hand.concat(cleanMelds.flatMap(m => m.tiles));
      const layouts = Judges.decompose(hand, cleanMelds);
      let bestLayout = layouts[0] || null;
      let bestVal = -1;
      for (const l of layouts) {
        const v = scoreLayout(l, cleanMelds, seat || 0, source || 'discard', roundWind || 'z1', allTiles);
        if (v > bestVal) { bestVal = v; bestLayout = l; }
      }
      if (bestLayout) decomp = { kind: 'standard', groups: bestLayout.groups, pair: bestLayout.pair };
    }
    const rawFan = res.fan;
    const cappedFan = Math.min(10, rawFan);
    const settlement = res.legal ? HK.settlement(rawFan, source || 'discard') : null;
    return {
      status: res.legal ? 'win' : 'low-fan',
      legal: res.legal,
      rawFan,
      cappedFan,
      isLimit: rawFan >= 10,
      breakdown: res.breakdown,
      settlement,
      decomp
    };
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = COPY[rootEl.dataset.lang] ? rootEl.dataset.lang : 'zh';
    const p0 = PRESETS[0];
    const state = {
      lang,
      concealed: sortTiles(p0.concealed),
      melds: p0.melds.map(m => ({ type: m.type, tiles: m.tiles.slice(), concealed: !!m.concealed })),
      source: p0.source,
      seat: p0.seat,
      roundWind: p0.roundWind,
      hkSevenPairs: p0.hkSevenPairs,
      addMode: 'concealed',
      activePreset: p0.id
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

    function canAddWithMode(id, counts) {
      const used = counts[id] || 0;
      if (state.addMode === 'concealed') {
        return used < 4 && state.concealed.length < maxConcealed();
      }
      if (state.melds.length >= 4) return false;
      if (state.concealed.length > 14 - (state.melds.length + 1) * 3) return false;
      if (state.addMode === 'chow') {
        if (!/^[mps][1-7]$/.test(id)) return false;
        const s = id[0], n = Number(id[1]);
        return (counts[id] || 0) < 4 && (counts[s + (n + 1)] || 0) < 4 && (counts[s + (n + 2)] || 0) < 4;
      }
      if (state.addMode === 'pung') return used <= 1;
      if (state.addMode === 'kong' || state.addMode === 'ckong') return used === 0;
      return false;
    }

    function renderDecomp(c, decomp) {
      if (!decomp) return '';
      if (decomp.kind === 'orphans') {
        return `<div class="mj-hk-decomp"><div class="mj-hk-group is-pair">${decomp.tiles.map(t => tileSvg(t, lang)).join('')}</div></div>`;
      }
      if (decomp.kind === 'sevenPairs') {
        return `<div class="mj-hk-decomp">${decomp.pairs.map(pr => `<div class="mj-hk-group is-pair">${pr.map(t => tileSvg(t, lang)).join('')}</div>`).join('')}</div>`;
      }
      const meldsHtml = decomp.groups.map((g, idx) => {
        const isExposedMeld = idx < state.melds.length;
        const mObj = isExposedMeld ? state.melds[idx] : null;
        const tag = isExposedMeld
          ? (mObj.type === 'kong' ? (mObj.concealed ? c.meldTag.ckong : c.meldTag.kong) : c.meldTag[mObj.type])
          : c.meldConcealedTag;
        return `<div class="mj-hk-group"><small>${tag}</small>${g.tiles.map(t => tileSvg(t, lang)).join('')}</div>`;
      }).join('');
      const pairHtml = `<div class="mj-hk-group is-pair"><small>${c.pairTag}</small>${tileSvg(decomp.pair, lang)}${tileSvg(decomp.pair, lang)}</div>`;
      return `<div class="mj-hk-decomp">${meldsHtml}${pairHtml}</div>`;
    }

    function renderResult(c, res) {
      if (res.status === 'incomplete') {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.needMoreTitle}</h2>
            <span class="mj-tool-badge warn">${res.count} / ${res.expected}</span>
          </div>
          <p style="margin:0;color:#4a5d48;font-size:14px;line-height:1.6">${c.needMoreDesc(res.need)}</p>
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
      const badgeCls = res.status === 'low-fan' ? 'bad' : (res.isLimit ? 'gold' : 'ok');
      const badgeText = res.status === 'low-fan'
        ? c.lowFanBadge(res.rawFan)
        : (res.isLimit ? c.limitBadge(res.rawFan) : c.legalBadge(res.rawFan));

      const itemsHtml = res.breakdown.length
        ? `<div class="mj-hk-list">${res.breakdown.map(b => {
            const label = (FAN_NAMES[b.id] && FAN_NAMES[b.id][lang]) || b.id;
            return `<div class="mj-hk-item"><span>${label}</span><b>+${b.fan} ${c.fanUnit}</b></div>`;
          }).join('')}</div>`
        : `<p style="margin:0 0 12px;color:#7a4508;font-size:13.5px;font-weight:700">${c.noFanYet}</p>`;

      const settleHtml = res.settlement
        ? `<div class="mj-hk-settlement">${res.settlement.mode === 'selfDraw' ? c.settleSelf(res.settlement) : c.settleDiscard(res.settlement)}</div>`
        : `<p style="margin:0 0 10px;color:#8e2519;font-size:13.5px;font-weight:700">${c.lowFanDesc}</p>`;

      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h2 class="mj-tool-res-title">${c.resTitle}</h2>
          <span class="mj-tool-badge ${badgeCls}">${badgeText}</span>
        </div>
        ${renderDecomp(c, res.decomp)}
        ${res.status === 'low-fan' ? settleHtml + itemsHtml : itemsHtml + settleHtml}
        <p class="mj-hk-note">${c.engineNote}</p>
      </div>`;
    }

    function render() {
      const c = COPY[state.lang];
      const counts = allCounts();
      const need = Math.max(0, maxConcealed() - state.concealed.length);
      const isReady = need === 0;
      const statusText = isReady ? c.statusReady(state.concealed.length, state.melds.length) : c.statusNeed(need, state.melds.length);
      const res = evaluateHKHand(state);

      const meldsHtml = state.melds.length
        ? `<div class="mj-tool-melds">${state.melds.map((m, idx) => {
            const tag = m.type === 'kong' ? (m.concealed ? c.meldTag.ckong : c.meldTag.kong) : c.meldTag[m.type];
            return `<div class="mj-tool-meld-chip">
              <small>${tag}</small>
              ${m.tiles.map(t => tileSvg(t, lang)).join('')}
              <button type="button" class="mj-tool-meld-del" data-hk-del-meld="${idx}" aria-label="Remove meld">×</button>
            </div>`;
          }).join('')}</div>`
        : '';

      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${c.presetsLbl}</span>
            ${PRESETS.map(p => `<button type="button" class="mj-tool-chip${state.activePreset === p.id ? ' active' : ''}" data-hk-preset="${p.id}">${p.label[lang]}</button>`).join('')}
            <button type="button" class="mj-tool-chip danger" data-hk-clear>${c.clear}</button>
          </div>
          <div class="mj-tool-toggles">
            <label>${c.winModeLbl}
              <select data-hk-select="source">
                <option value="selfDraw"${state.source === 'selfDraw' ? ' selected' : ''}>${c.selfDraw}</option>
                <option value="discard"${state.source === 'discard' ? ' selected' : ''}>${c.discard}</option>
              </select>
            </label>
            <label>${c.roundWindLbl}
              <select data-hk-select="roundWind">
                ${['z1', 'z2', 'z3', 'z4'].map((w, i) => `<option value="${w}"${state.roundWind === w ? ' selected' : ''}>${c.winds[i]}</option>`).join('')}
              </select>
            </label>
            <label>${c.seatWindLbl}
              <select data-hk-select="seat">
                ${[0, 1, 2, 3].map(i => `<option value="${i}"${state.seat === i ? ' selected' : ''}>${c.winds[i]}</option>`).join('')}
              </select>
            </label>
            <label><input type="checkbox" data-hk-opt="hkSevenPairs"${state.hkSevenPairs ? ' checked' : ''}>${c.sevenPairsOpt}</label>
          </div>
        </div>

        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong>${c.handTitle}</strong>
            <span class="mj-tool-rack-status${isReady ? ' is-ready' : ''}">${statusText}</span>
          </div>
          ${meldsHtml}
          <div class="mj-tool-hand">
            ${state.concealed.length ? state.concealed.map((t, i) => `<button type="button" class="mj-tool-hand-tile" data-hk-remove="${i}" aria-label="${tileName(t, lang)}">${tileSvg(t, lang)}</button>`).join('') : `<div class="mj-tool-hand-empty">${c.emptyHand}</div>`}
          </div>
          <div class="mj-tool-meld-builder">
            <strong>${c.addModeLbl}</strong>
            ${['concealed', 'chow', 'pung', 'kong', 'ckong'].map(m => `<button type="button" class="mj-tool-mode-btn${state.addMode === m ? ' active' : ''}" data-hk-mode="${m}">${c.modes[m]}</button>`).join('')}
          </div>
          <p class="mj-tool-rack-hint">${c.hint}</p>
        </div>

        ${renderResult(c, res)}

        <div class="mj-tool-picker" aria-label="Tile picker">
          ${SUIT_ROWS.map(row => `<div class="mj-tool-picker-row">
            <span class="mj-tool-suit-lbl">${c.suits[row.key]}</span>
            <div class="mj-tool-picker-tiles">
              ${row.tiles.map(id => {
                const used = counts[id] || 0;
                const ok = canAddWithMode(id, counts);
                return `<button type="button" class="mj-pick-btn" data-hk-add="${id}"${ok ? '' : ' disabled'} title="${tileName(id, lang)}">${tileSvg(id, lang)}${used ? `<span class="mj-pick-cnt">${used}</span>` : ''}</button>`;
              }).join('')}
            </div>
          </div>`).join('')}
        </div>
      </div>`;
    }

    rootEl.addEventListener('click', e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn) return;
      if (btn.dataset.hkPreset) {
        const p = PRESETS.find(x => x.id === btn.dataset.hkPreset);
        if (p) {
          state.concealed = sortTiles(p.concealed);
          state.melds = p.melds.map(m => ({ type: m.type, tiles: m.tiles.slice(), concealed: !!m.concealed }));
          state.source = p.source;
          state.seat = p.seat;
          state.roundWind = p.roundWind;
          state.hkSevenPairs = p.hkSevenPairs;
          state.addMode = 'concealed';
          state.activePreset = p.id;
          render();
        }
        return;
      }
      if ('hkClear' in btn.dataset) {
        state.concealed = [];
        state.melds = [];
        state.addMode = 'concealed';
        state.activePreset = null;
        render();
        return;
      }
      if (btn.dataset.hkMode) {
        state.addMode = btn.dataset.hkMode;
        render();
        return;
      }
      if (btn.dataset.hkDelMeld !== undefined) {
        const idx = Number(btn.dataset.hkDelMeld);
        if (idx >= 0 && idx < state.melds.length) {
          state.melds.splice(idx, 1);
          state.activePreset = null;
          render();
        }
        return;
      }
      if (btn.dataset.hkRemove !== undefined) {
        const idx = Number(btn.dataset.hkRemove);
        if (idx >= 0 && idx < state.concealed.length) {
          state.concealed.splice(idx, 1);
          state.activePreset = null;
          render();
        }
        return;
      }
      if (btn.dataset.hkAdd) {
        const id = btn.dataset.hkAdd;
        const counts = allCounts();
        if (!canAddWithMode(id, counts)) return;
        if (state.addMode === 'concealed') {
          state.concealed = sortTiles(state.concealed.concat(id));
        } else if (state.addMode === 'chow') {
          const s = id[0], n = Number(id[1]);
          state.melds.push({ type: 'chow', tiles: [id, s + (n + 1), s + (n + 2)], concealed: false });
          state.addMode = 'concealed';
        } else if (state.addMode === 'pung') {
          state.melds.push({ type: 'pung', tiles: [id, id, id], concealed: false });
          state.addMode = 'concealed';
        } else if (state.addMode === 'kong') {
          state.melds.push({ type: 'kong', tiles: [id, id, id, id], concealed: false });
          state.addMode = 'concealed';
        } else if (state.addMode === 'ckong') {
          state.melds.push({ type: 'kong', tiles: [id, id, id, id], concealed: true });
          state.addMode = 'concealed';
        }
        state.activePreset = null;
        render();
      }
    });

    rootEl.addEventListener('change', e => {
      const sel = e.target && e.target.dataset ? e.target.dataset.hkSelect : null;
      if (sel === 'source') { state.source = e.target.value === 'selfDraw' ? 'selfDraw' : 'discard'; render(); return; }
      if (sel === 'roundWind') { state.roundWind = e.target.value; render(); return; }
      if (sel === 'seat') { state.seat = Number(e.target.value) || 0; render(); return; }
      if (e.target && e.target.dataset && e.target.dataset.hkOpt === 'hkSevenPairs') {
        state.hkSevenPairs = !!e.target.checked;
        render();
      }
    });

    render();
    return { state, render, evaluate: () => evaluateHKHand(state) };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="hk"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = { PRESETS, FAN_NAMES, evaluateHKHand, mount };
  global.MahjongHKFaanCalculatorTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
