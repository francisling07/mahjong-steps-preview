/* Standalone Chinese Official Mahjong (MCR / EMA) 81-Fan Calculator.
   100% powered by course/mcr-score.js + course/mcr-fans.js + tile-art.js + tile-utils.js.
   Dual-loaded: browser global `MahjongMCRCalculatorTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Score = isNode ? require('../course/mcr-score.js') : global.MahjongMCRScore;
  const Fans = isNode ? require('../course/mcr-fans.js') : global.MahjongMCRFans;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const SUIT_ROWS = [
    { key: 'm', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
    { key: 'p', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
    { key: 's', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
    { key: 'z', tiles: ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'] }
  ];

  const VALID_TILE = /^[mps][1-9]$|^z[1-7]$/;
  const WINDS = ['z1', 'z2', 'z3', 'z4'];

  const PRESETS = [
    {
      id: 'mixed-straight',
      concealed: ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 's9', 'm2', 'm3', 'm4', 'p5', 'p5'],
      melds: [],
      winTile: 's9', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 0, method: 'normal', lastTile: false,
      label: {
        zh: '示例 1：经典凑 8 番（花龙 + 平和 + 门清）',
        tw: '示例 1：經典湊 8 番（花龍 + 平和 + 門清）',
        en: 'Preset 1: Classic 8+ (Mixed Straight + All Chows)'
      }
    },
    {
      id: 'fraud-7pt',
      concealed: ['m2', 'm3', 'm4', 'm4', 'm5', 'm6', 'z2', 'z2'],
      melds: [
        { type: 'pung', tiles: ['m7', 'm7', 'm7'], concealed: false },
        { type: 'pung', tiles: ['m8', 'm8', 'm8'], concealed: false }
      ],
      winTile: 'm6', source: 'selfDraw', roundWind: 'z1', seatWind: 'z1', flowers: 2, method: 'normal', lastTile: false,
      label: {
        zh: '示例 2：诈和陷阱（7 番 + 2 花仍不足 8 番！）',
        tw: '示例 2：詐和陷阱（7 番 + 2 花仍不足 8 番！）',
        en: 'Preset 2: Fraud Trap (7 pts + 2 Flowers < 8)'
      }
    },
    {
      id: 'non-rep-flush',
      concealed: ['m2', 'm3', 'm4', 'm4', 'm5', 'm6', 'm6', 'm7', 'm8', 'm5', 'm5'],
      melds: [{ type: 'pung', tiles: ['m2', 'm2', 'm2'], concealed: false }],
      winTile: 'm8', source: 'discard', roundWind: 'z1', seatWind: 'z1', flowers: 1, method: 'normal', lastTile: false,
      label: {
        zh: '示例 3：不重复陷阱（清一色 + 断幺排除无字）',
        tw: '示例 3：不重複陷阱（清一色 + 斷么排除無字）',
        en: 'Preset 3: Non-Repetition (Full Flush excludes No Honors)'
      }
    },
    {
      id: 'knitted-straight',
      concealed: ['m1', 'm4', 'm7', 'p2', 'p5', 'p8', 's3', 's6', 's9', 'm2', 'm3', 'm4', 'p5', 'p5'],
      melds: [],
      winTile: 'm2', source: 'selfDraw', roundWind: 'z1', seatWind: 'z1', flowers: 0, method: 'normal', lastTile: false,
      label: {
        zh: '示例 4：高番大牌（组合龙 + 平和 + 不求人）',
        tw: '示例 4：高番大牌（組合龍 + 平和 + 不求人）',
        en: 'Preset 4: High Fan (Knitted Straight + All Chows)'
      }
    }
  ];

  const COPY = {
    zh: {
      presetsLbl: '教学示例：',
      clear: '全部清空',
      winModeLbl: '和牌方式',
      selfDraw: '自摸',
      discard: '点炮',
      roundWindLbl: '圈风',
      seatWindLbl: '门风',
      winds: ['东', '南', '西', '北'],
      flowersLbl: '花牌',
      methodLbl: '特殊和牌',
      methods: { normal: '常规和牌', 'last-draw': '妙手回春', 'last-discard': '海底捞月', 'kong-replacement': '杠上开花', 'rob-kong': '抢杠和' },
      lastTileOpt: '和绝张 (+4 番)',
      suits: { m: '万子', p: '筒子', s: '条子', z: '风与箭' },
      handTitle: '手牌与副露（点击暗牌指定和牌张，点 × 移出）',
      emptyHand: '请点击下方牌面板加入暗牌，或切换左侧模式添加明牌吃/碰/杠',
      addModeLbl: '点选下方牌面时：',
      modes: { concealed: '加暗牌', chow: '+ 明吃(顺子)', pung: '+ 明碰(刻子)', kong: '+ 明杠', ckong: '+ 暗杠' },
      meldTag: { chow: '吃', pung: '碰', kong: '明杠', ckong: '暗杠' },
      winTag: '和',
      statusReady: (c, m) => `暗牌 ${c} 张 + 副露 ${m} 组 · 牌数已齐`,
      statusNeed: (need, m) => `副露 ${m} 组 · 还需 ${need} 张暗牌`,
      hint: '点击任意暗牌可设为「和牌张（金框标注）」，用于精确判定边张/坎张/单调将与暗刻归属；花牌仅在达标 8 番后加分，不计入起和门槛。',
      resTitle: '国标麻将（MCR）81 番自动算番结果',
      needMoreTitle: '继续补齐手牌即可自动算番',
      needMoreDesc: need => `当前还需要再选 ${need} 张暗牌（或添加副露）凑齐 14 张标准牌数。`,
      notWinBadge: '尚未构成合法和牌牌型',
      notWinDesc: '牌数已齐，但无法拆成「4 组 + 1 将」（或七对 / 十三幺 / 全不靠 / 组合龙）。请检查牌面组合。',
      lowFanBadge: (base, fl) => fl > 0
        ? `⚠️ 不足 8 番起和门槛（当前有效 ${base} 番，${fl} 张花牌不计起和）`
        : `⚠️ 不足 8 番起和门槛（当前仅 ${base} 番 · 诈和风险）`,
      lowFanDesc: '国标麻将（WMO/EMA）规定有效番合计须达到 8 番方可和牌，花牌绝不计入起和门槛。下方列出当前得分与被排除项供排查：',
      legalBadge: (base, fl, tot) => fl > 0
        ? `✅ 合法和牌 · 有效 ${base} 番（+${fl} 花 = 总计 ${tot} 分）`
        : `✅ 合法和牌 · 有效 ${base} 番`,
      validTitle: '计入的有效番种（点击查看 81 番图解）',
      excludedTitle: '不重复 / 套算一次排除警示（以下看似符合但不重复计分）',
      exImplied: (byName, byFan, name, fan) => `已计【${byName} ${byFan} 番】，按不重复原则不计【${name} ${fan} 番】`,
      exOnceOnly: (byName, byFan, name, fan) => `受【${byName} ${byFan} 番】覆盖，按套算一次原则不再重复计【${name} ${fan} 番】`,
      fanUnit: '番',
      pairTag: '将',
      specialTag: { nineGates: '九莲宝灯特殊牌型', orphans: '十三幺特殊牌型', shiftedSeven: '连七对特殊牌型', sevenPairs: '七对特殊牌型', knitted: '全不靠 / 七星不靠牌型', knittedStraight: '组合龙（147/258/369）' },
      settleSelf: s => `官方底分 8 结算（自摸）：其余三家每人付 <strong>${s.paymentEach}</strong> 分，合计收取 <strong>${s.total}</strong> 分。`,
      settleDiscard: s => `官方底分 8 结算（点炮）：点炮者付 <strong>${s.discarder}</strong> 分，另两家各付 <strong>${s.others}</strong> 分，合计收取 <strong>${s.total}</strong> 分。`,
      shareBtn: '复制验牌分享链接',
      copied: '已复制！发给牌友点开即可还原一模一样的牌面与算番明细。',
      copyFallback: '请手动复制下方链接：',
      engineNote: '100% 复用本站全量 81 番五原则引擎（不重复、不拆移、不得相同、套算一次、就高不就低），与实战牌桌及算番挑战完全同源。'
    },
    tw: {
      presetsLbl: '教學示例：',
      clear: '全部清空',
      winModeLbl: '和牌方式',
      selfDraw: '自摸',
      discard: '點炮',
      roundWindLbl: '圈風',
      seatWindLbl: '門風',
      winds: ['東', '南', '西', '北'],
      flowersLbl: '花牌',
      methodLbl: '特殊和牌',
      methods: { normal: '常規和牌', 'last-draw': '妙手回春', 'last-discard': '海底撈月', 'kong-replacement': '槓上開花', 'rob-kong': '搶槓和' },
      lastTileOpt: '和絕張 (+4 番)',
      suits: { m: '萬子', p: '筒子', s: '條子', z: '風與箭' },
      handTitle: '手牌與副露（點擊暗牌指定和牌張，點 × 移出）',
      emptyHand: '請點擊下方牌面板加入暗牌，或切換左側模式加入明牌吃／碰／槓',
      addModeLbl: '點選下方牌面時：',
      modes: { concealed: '加暗牌', chow: '+ 明吃(順子)', pung: '+ 明碰(刻子)', kong: '+ 明槓', ckong: '+ 暗槓' },
      meldTag: { chow: '吃', pung: '碰', kong: '明槓', ckong: '暗槓' },
      winTag: '和',
      statusReady: (c, m) => `暗牌 ${c} 張 + 副露 ${m} 組 · 牌數已齊`,
      statusNeed: (need, m) => `副露 ${m} 組 · 還需 ${need} 張暗牌`,
      hint: '點擊任意暗牌可設為「和牌張（金框標註）」，精確判定邊張／坎張／單調將與暗刻；花牌僅在達標 8 番後加分，不計入起和門檻。',
      resTitle: '國標麻將（MCR）81 番自動算番結果',
      needMoreTitle: '繼續補齊手牌即可自動算番',
      needMoreDesc: need => `目前還需再選 ${need} 張暗牌（或加入副露）湊齊 14 張標準牌數。`,
      notWinBadge: '尚未構成合法和牌牌型',
      notWinDesc: '牌數已齊，但無法拆成「4 組 + 1 將」（或七對／十三么／全不靠／組合龍）。請檢查牌面組合。',
      lowFanBadge: (base, fl) => fl > 0
        ? `⚠️ 不足 8 番起和門檻（目前有效 ${base} 番，${fl} 張花牌不計起和）`
        : `⚠️ 不足 8 番起和門檻（目前僅 ${base} 番 · 詐和風險）`,
      lowFanDesc: '國標麻將（WMO/EMA）規定有效番合計須達 8 番方可和牌，花牌絕不計入起和門檻。下方列出目前得分與被排除項：',
      legalBadge: (base, fl, tot) => fl > 0
        ? `✅ 合法和牌 · 有效 ${base} 番（+${fl} 花 = 總計 ${tot} 分）`
        : `✅ 合法和牌 · 有效 ${base} 番`,
      validTitle: '計入的有效番種（點擊查看 81 番圖解）',
      excludedTitle: '不重複／套算一次排除警示（以下看似符合但不重複計分）',
      exImplied: (byName, byFan, name, fan) => `已計【${byName} ${byFan} 番】，按不重複原則不計【${name} ${fan} 番】`,
      exOnceOnly: (byName, byFan, name, fan) => `受【${byName} ${byFan} 番】覆蓋，按套算一次原則不再重複計【${name} ${fan} 番】`,
      fanUnit: '番',
      pairTag: '將',
      specialTag: { nineGates: '九蓮寶燈特殊牌型', orphans: '十三么特殊牌型', shiftedSeven: '連七對特殊牌型', sevenPairs: '七對特殊牌型', knitted: '全不靠／七星不靠牌型', knittedStraight: '組合龍（147/258/369）' },
      settleSelf: s => `官方底分 8 結算（自摸）：其餘三家每人付 <strong>${s.paymentEach}</strong> 分，合計收取 <strong>${s.total}</strong> 分。`,
      settleDiscard: s => `官方底分 8 結算（點炮）：點炮者付 <strong>${s.discarder}</strong> 分，另兩家各付 <strong>${s.others}</strong> 分，合計收取 <strong>${s.total}</strong> 分。`,
      shareBtn: '複製驗牌分享連結',
      copied: '已複製！發給牌友點開即可還原一模一樣的牌面與算番明細。',
      copyFallback: '請手動複製下方連結：',
      engineNote: '100% 複用本站全量 81 番五原則引擎（不重複、不拆移、不得相同、套算一次、就高不就低）。'
    },
    en: {
      presetsLbl: 'Teaching Presets:',
      clear: 'Clear All',
      winModeLbl: 'Win Type',
      selfDraw: 'Self-Draw',
      discard: 'Discard Win',
      roundWindLbl: 'Round Wind',
      seatWindLbl: 'Seat Wind',
      winds: ['East', 'South', 'West', 'North'],
      flowersLbl: 'Flowers',
      methodLbl: 'Special Win',
      methods: { normal: 'Standard', 'last-draw': 'Last Tile Draw', 'last-discard': 'Last Tile Claim', 'kong-replacement': 'Kong Replacement', 'rob-kong': 'Robbing the Kong' },
      lastTileOpt: 'Last Visible Tile (+4)',
      suits: { m: 'Characters', p: 'Dots', s: 'Bamboos', z: 'Honours' },
      handTitle: 'Hand & Melds (click concealed tile to set Win Tile, × to remove)',
      emptyHand: 'Click tiles below to add concealed tiles, or switch mode to add Chow/Pung/Kong melds',
      addModeLbl: 'Picker adds:',
      modes: { concealed: 'Concealed Tile', chow: '+ Chow', pung: '+ Pung', kong: '+ Open Kong', ckong: '+ Closed Kong' },
      meldTag: { chow: 'Chow', pung: 'Pung', kong: 'Kong', ckong: 'Closed Kong' },
      winTag: 'WIN',
      statusReady: (c, m) => `${c} concealed + ${m} melds · Ready`,
      statusNeed: (need, m) => `${m} melds · Add ${need} more tile${need === 1 ? '' : 's'}`,
      hint: 'Tap any concealed tile to highlight it as your Winning Tile (for exact Edge/Closed/Single Wait & concealed pung checks). Flowers only add after reaching the 8-point minimum.',
      resTitle: 'MCR 81-Fan Adjudication Result',
      needMoreTitle: 'Complete your 14-tile hand to score',
      needMoreDesc: need => `Add ${need} more concealed tile${need === 1 ? '' : 's'} (or melds) to form a complete hand.`,
      notWinBadge: 'Not a Winning Hand Shape',
      notWinDesc: 'Tile count is complete, but these tiles do not form 4 sets + 1 pair (or Seven Pairs / Thirteen Orphans / Knitted / Knitted Straight).',
      lowFanBadge: (base, fl) => fl > 0
        ? `⚠️ Below 8-Pt Minimum (${base} base pts · ${fl} flower${fl > 1 ? 's' : ''} excluded from min)`
        : `⚠️ Below 8-Pt Minimum (Currently ${base} pts · Invalid Win)`,
      lowFanDesc: 'WMO / EMA MCR requires at least 8 qualifying base points to declare a win (flower tiles never count toward the 8-pt threshold). Breakdown below:',
      legalBadge: (base, fl, tot) => fl > 0
        ? `✅ Valid Win · ${base} Base Pts (+${fl} Flower${fl > 1 ? 's' : ''} = ${tot} Total)`
        : `✅ Valid Win · ${base} Base Pts`,
      validTitle: 'Qualifying Fans (click any fan to jump to its 81-Fan diagram)',
      excludedTitle: 'Non-Repetition / Once-Only Exclusions (Not Double-Counted)',
      exImplied: (byName, byFan, name, fan) => `Excluded: ${name} (${fan} pt${fan > 1 ? 's' : ''}) — already implied by ${byName} (${byFan} pts)`,
      exOnceOnly: (byName, byFan, name, fan) => `Excluded: ${name} (${fan} pt${fan > 1 ? 's' : ''}) — Once-Only limit covered by ${byName} (${byFan} pts)`,
      fanUnit: 'pts',
      pairTag: 'Pair',
      specialTag: { nineGates: 'Nine Gates (88-pt Special)', orphans: 'Thirteen Orphans (88-pt Special)', shiftedSeven: 'Seven Shifted Pairs (88-pt Special)', sevenPairs: 'Seven Pairs', knitted: 'Honors & Knitted Tiles', knittedStraight: 'Knitted Straight (147/258/369)' },
      settleSelf: s => `WMO Base-8 Settlement (Self-Draw): each opponent pays <strong>${s.paymentEach}</strong> pts (total <strong>+${s.total}</strong> pts).`,
      settleDiscard: s => `WMO Base-8 Settlement (Discard): discarder pays <strong>${s.discarder}</strong> pts, other two pay <strong>${s.others}</strong> pts each (total <strong>+${s.total}</strong> pts).`,
      shareBtn: 'Copy Verification Link',
      copied: 'Copied! Share this link so friends see the exact same tiles, context & exclusion breakdown.',
      copyFallback: 'Copy this link manually:',
      engineNote: 'Powered by our full 81-fan WMO / EMA Five-Principles engine (Non-Repetition, No Rearrangement, No Identical Reuse, Once-Only Combination, Highest Score).'
    }
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function sortTiles(arr) {
    const order = { m: 0, p: 1, s: 2, z: 3 };
    return arr.slice().sort((a, b) => (order[a[0]] - order[b[0]]) || (Number(a[1]) - Number(b[1])));
  }

  function tileSvg(id, lang) {
    if (!Art || typeof Art.svg !== 'function') return `<span class="tile">${esc(id)}</span>`;
    const name = Utils ? Utils.tileName(id, lang) : id;
    return `<span class="tile" title="${esc(name)}">${Art.svg(id)}</span>`;
  }

  function encodeStateQuery(st) {
    const p = new URLSearchParams();
    p.set('hand', st.concealed.join(','));
    if (st.melds.length) {
      p.set('melds', st.melds.map(m => `${m.type === 'kong' && m.concealed ? 'ckong' : m.type}:${m.tiles[0]}`).join(','));
    }
    if (st.winTile) p.set('win', st.winTile);
    if (st.source !== 'discard') p.set('src', st.source);
    if (st.roundWind !== 'z1') p.set('rw', st.roundWind);
    if (st.seatWind !== 'z1') p.set('sw', st.seatWind);
    if (st.flowers > 0) p.set('fl', String(st.flowers));
    if (st.method && st.method !== 'normal') p.set('m', st.method);
    if (st.lastTile) p.set('lt', '1');
    return p.toString();
  }

  function decodeStateQuery(searchStr) {
    const raw = String(searchStr || '').replace(/^\?/, '');
    if (!raw) return null;
    const p = new URLSearchParams(raw);
    const presetId = p.get('preset');
    if (presetId) {
      const hit = PRESETS.find(x => x.id === presetId);
      if (hit) {
        return {
          concealed: hit.concealed.slice(),
          melds: hit.melds.map(m => ({ ...m, tiles: m.tiles.slice() })),
          winTile: hit.winTile,
          source: hit.source,
          roundWind: hit.roundWind,
          seatWind: hit.seatWind,
          flowers: hit.flowers,
          method: hit.method,
          lastTile: hit.lastTile
        };
      }
    }
    const handRaw = p.get('hand');
    if (!handRaw) return null;
    const concealed = handRaw.split(',').map(s => s.trim()).filter(t => VALID_TILE.test(t));
    const melds = [];
    const meldsRaw = p.get('melds');
    if (meldsRaw) {
      for (const tok of meldsRaw.split(',')) {
        const [kind, base] = tok.split(':');
        if (!VALID_TILE.test(base || '')) continue;
        if (kind === 'chow' && /^[mps][1-7]$/.test(base)) {
          const n = Number(base[1]);
          melds.push({ type: 'chow', tiles: [base, base[0] + (n + 1), base[0] + (n + 2)], concealed: false });
        } else if (kind === 'pung') {
          melds.push({ type: 'pung', tiles: [base, base, base], concealed: false });
        } else if (kind === 'kong') {
          melds.push({ type: 'kong', tiles: [base, base, base, base], concealed: false });
        } else if (kind === 'ckong') {
          melds.push({ type: 'kong', tiles: [base, base, base, base], concealed: true });
        }
      }
    }
    if (!concealed.length && !melds.length) return null;
    const winRaw = p.get('win');
    const src = p.get('src') === 'selfDraw' ? 'selfDraw' : 'discard';
    const rw = WINDS.includes(p.get('rw')) ? p.get('rw') : 'z1';
    const sw = WINDS.includes(p.get('sw')) ? p.get('sw') : 'z1';
    const fl = Math.max(0, Math.min(8, Number(p.get('fl')) || 0));
    const validMethods = ['normal', 'last-draw', 'last-discard', 'kong-replacement', 'rob-kong'];
    const method = validMethods.includes(p.get('m')) ? p.get('m') : 'normal';
    const lastTile = p.get('lt') === '1';
    return {
      concealed: sortTiles(concealed).slice(0, 14),
      melds: melds.slice(0, 4),
      winTile: VALID_TILE.test(winRaw || '') && concealed.includes(winRaw) ? winRaw : (concealed[concealed.length - 1] || null),
      source: src,
      roundWind: rw,
      seatWind: sw,
      flowers: fl,
      method,
      lastTile
    };
  }

  function tileCounts(concealed, melds) {
    const c = Object.create(null);
    for (const t of concealed) c[t] = (c[t] || 0) + 1;
    for (const m of melds) for (const t of m.tiles) c[t] = (c[t] || 0) + 1;
    return c;
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = ['zh', 'tw', 'en'].includes(rootEl.dataset.lang) ? rootEl.dataset.lang : 'zh';
    const rootRel = rootEl.dataset.rootRel || '../../';
    const c = COPY[lang] || COPY.zh;
    const langPrefix = lang === 'zh' ? '' : `${lang}/`;
    const fansPageBase = `${rootRel}${langPrefix}mcr-mahjong-81-fans/`;

    const initSearch = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const decoded = decodeStateQuery(initSearch);
    const p0 = PRESETS[0];

    const state = {
      concealed: decoded ? decoded.concealed : p0.concealed.slice(),
      melds: decoded ? decoded.melds : p0.melds.map(m => ({ ...m, tiles: m.tiles.slice() })),
      winTile: decoded ? decoded.winTile : p0.winTile,
      source: decoded ? decoded.source : p0.source,
      roundWind: decoded ? decoded.roundWind : p0.roundWind,
      seatWind: decoded ? decoded.seatWind : p0.seatWind,
      flowers: decoded ? decoded.flowers : p0.flowers,
      method: decoded ? decoded.method : p0.method,
      lastTile: decoded ? decoded.lastTile : p0.lastTile,
      addMode: 'concealed',
      activePreset: decoded ? '' : p0.id,
      shareFeedback: '',
      fallbackUrl: ''
    };

    function neededConcealed() {
      return Math.max(0, 14 - state.melds.length * 3);
    }

    function ensureWinTile() {
      if (state.winTile && state.concealed.includes(state.winTile)) return;
      state.winTile = state.concealed.length ? state.concealed[state.concealed.length - 1] : null;
    }

    function renderResult() {
      const need = neededConcealed();
      const diff = need - state.concealed.length;
      if (diff !== 0) {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.resTitle)}</h2>
            <span class="mj-tool-badge warn">${esc(diff > 0 ? c.needMoreTitle : c.notWinBadge)}</span>
          </div>
          <p>${esc(diff > 0 ? c.needMoreDesc(diff) : c.notWinDesc)}</p>
        </div>`;
      }

      ensureWinTile();
      const evalRes = Score.evaluate(state.concealed, state.melds, {
        source: state.source,
        roundWind: state.roundWind,
        seatWind: state.seatWind,
        flowers: state.flowers,
        winTile: state.winTile,
        method: state.method === 'normal' ? undefined : state.method,
        lastTile: state.lastTile
      });

      if (!evalRes.shapeValid) {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.resTitle)}</h2>
            <span class="mj-tool-badge bad">${esc(c.notWinBadge)}</span>
          </div>
          <p>${esc(c.notWinDesc)}</p>
        </div>`;
      }

      // Decomposition preview strip
      let decompHtml = '';
      if (evalRes.layout && evalRes.layout.kind === 'standard') {
        const grpHtml = evalRes.layout.groups.map(g =>
          `<span class="mj-hk-group">${g.exposed ? `<small>${esc(c.meldTag[g.type])}</small>` : (g.type === 'kong' ? `<small>${esc(c.meldTag.ckong)}</small>` : '')}${g.tiles.map(t => tileSvg(t, lang)).join('')}</span>`
        ).join('');
        const pairHtml = `<span class="mj-hk-group is-pair"><small>${esc(c.pairTag)}</small>${tileSvg(evalRes.layout.pair, lang)}${tileSvg(evalRes.layout.pair, lang)}</span>`;
        decompHtml = `<div class="mj-hk-decomp">${grpHtml}${pairHtml}</div>`;
      } else if (evalRes.layout && evalRes.layout.kind === 'knittedStraight') {
        const g = evalRes.layout.groups[0];
        decompHtml = `<div class="mj-hk-decomp">
          <span class="mj-hk-group"><small>${esc(c.specialTag.knittedStraight)}</small>${evalRes.layout.knittedTiles.map(t => tileSvg(t, lang)).join('')}</span>
          <span class="mj-hk-group">${g.tiles.map(t => tileSvg(t, lang)).join('')}</span>
          <span class="mj-hk-group is-pair"><small>${esc(c.pairTag)}</small>${tileSvg(evalRes.layout.pair, lang)}${tileSvg(evalRes.layout.pair, lang)}</span>
        </div>`;
      } else if (evalRes.layout && c.specialTag[evalRes.layout.kind]) {
        decompHtml = `<div class="mj-hk-decomp"><span class="mj-hk-group is-pair"><small>${esc(c.specialTag[evalRes.layout.kind])}</small>${state.concealed.map(t => tileSvg(t, lang)).join('')}</span></div>`;
      }

      const badgeCls = evalRes.legal ? (evalRes.baseFan >= 24 ? 'gold' : 'ok') : 'bad';
      const badgeTxt = evalRes.legal
        ? c.legalBadge(evalRes.baseFan, evalRes.flowerFan, evalRes.totalFan)
        : c.lowFanBadge(evalRes.baseFan, evalRes.flowerFan);

      const validItemsHtml = evalRes.breakdown.map(item =>
        `<a class="mj-mcr-fan-item is-valid" href="${esc(fansPageBase)}#fan-${item.no}">
          <span>${esc(item.name[lang] || item.name.zh)}</span>
          <b>+${item.fan} ${esc(c.fanUnit)}</b>
        </a>`
      ).join('');

      const excludedHtml = evalRes.excluded && evalRes.excluded.length
        ? `<div class="mj-mcr-ex-box">
            <div class="mj-mcr-ex-title">🚫 ${esc(c.excludedTitle)}</div>
            <ul class="mj-mcr-ex-list">
              ${evalRes.excluded.map(ex => {
                const msg = ex.reasonKey === 'once-only'
                  ? c.exOnceOnly(ex.excludedByName[lang] || ex.excludedByName.zh, Fans.byNo(ex.excludedByNo).points, ex.name[lang] || ex.name.zh, ex.fan)
                  : c.exImplied(ex.excludedByName[lang] || ex.excludedByName.zh, Fans.byNo(ex.excludedByNo).points, ex.name[lang] || ex.name.zh, ex.fan);
                return `<li>${esc(msg)}</li>`;
              }).join('')}
            </ul>
          </div>`
        : '';

      const settleHtml = evalRes.legal && evalRes.settlement
        ? `<div class="mj-hk-settlement">${state.source === 'selfDraw' ? c.settleSelf(evalRes.settlement) : c.settleDiscard(evalRes.settlement)}</div>`
        : `<p class="mj-mcr-warn-desc">${esc(c.lowFanDesc)}</p>`;

      const shareBar = `<div class="mj-share-hand-bar">
        <button type="button" class="btn alt" data-mcr-share>🔗 ${esc(c.shareBtn)}</button>
        ${state.shareFeedback ? `<span class="mj-mcr-share-ok">${esc(state.shareFeedback)}</span>` : ''}
      </div>
      ${state.fallbackUrl ? `<div class="mj-mn-fallback"><p>${esc(c.copyFallback)}</p><textarea rows="2" readonly>${esc(state.fallbackUrl)}</textarea></div>` : ''}`;

      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h2 class="mj-tool-res-title">${esc(c.resTitle)}</h2>
          <span class="mj-tool-badge ${badgeCls}">${esc(badgeTxt)}</span>
        </div>
        ${decompHtml}
        <div class="mj-mcr-subhead">✅ ${esc(c.validTitle)}</div>
        <div class="mj-hk-list">${validItemsHtml}</div>
        ${excludedHtml}
        ${settleHtml}
        ${shareBar}
        <p class="mj-hk-note">${esc(c.engineNote)}</p>
      </div>`;
    }

    function render() {
      const counts = tileCounts(state.concealed, state.melds);
      const need = neededConcealed();
      const diff = need - state.concealed.length;
      ensureWinTile();

      let winMarked = false;
      const concealedHtml = state.concealed.length
        ? state.concealed.map((t, idx) => {
          const isWin = !winMarked && t === state.winTile;
          if (isWin) winMarked = true;
          return `<span class="mj-mcr-hand-slot${isWin ? ' is-win-slot' : ''}">
            <button type="button" class="mj-mcr-pick-win" data-mcr-set-win="${idx}" title="${esc(Utils ? Utils.tileName(t, lang) : t)}">
              ${tileSvg(t, lang)}
              ${isWin ? `<span class="mj-mcr-win-pill">${esc(c.winTag)}</span>` : ''}
            </button>
            <button type="button" class="mj-mcr-rm-tile" data-mcr-rm-hand="${idx}" aria-label="Remove">×</button>
          </span>`;
        }).join('')
        : `<span class="mj-tool-hand-empty">${esc(c.emptyHand)}</span>`;

      const meldsHtml = state.melds.length
        ? `<div class="mj-tool-melds">${state.melds.map((m, idx) => {
          const tag = m.type === 'kong' && m.concealed ? c.meldTag.ckong : c.meldTag[m.type];
          return `<span class="mj-tool-meld-chip">
            <small>${esc(tag)}</small>
            ${m.tiles.map(t => tileSvg(t, lang)).join('')}
            <button type="button" class="mj-tool-meld-del" data-mcr-rm-meld="${idx}" aria-label="Remove meld">×</button>
          </span>`;
        }).join('')}</div>`
        : '';

      const presetsHtml = PRESETS.map(p =>
        `<button type="button" class="mj-tool-chip${state.activePreset === p.id ? ' active' : ''}" data-mcr-preset="${esc(p.id)}">${esc(p.label[lang] || p.label.zh)}</button>`
      ).join('');

      const modesHtml = ['concealed', 'chow', 'pung', 'kong', 'ckong'].map(m =>
        `<button type="button" class="mj-tool-mode-btn${state.addMode === m ? ' active' : ''}" data-mcr-mode="${m}">${esc(c.modes[m])}</button>`
      ).join('');

      const pickerRowsHtml = SUIT_ROWS.map(row => {
        const btns = row.tiles.map(t => {
          const used = counts[t] || 0;
          let disabled = false;
          if (state.addMode === 'concealed') {
            disabled = used >= 4 || state.concealed.length >= need;
          } else if (state.addMode === 'chow') {
            if (!/^[mps][1-7]$/.test(t) || state.melds.length >= 4 || state.concealed.length > 14 - (state.melds.length + 1) * 3) {
              disabled = true;
            } else {
              const n = Number(t[1]);
              const t2 = t[0] + (n + 1), t3 = t[0] + (n + 2);
              if ((counts[t] || 0) >= 4 || (counts[t2] || 0) >= 4 || (counts[t3] || 0) >= 4) disabled = true;
            }
          } else if (state.addMode === 'pung') {
            disabled = used > 1 || state.melds.length >= 4 || state.concealed.length > 14 - (state.melds.length + 1) * 3;
          } else {
            disabled = used > 0 || state.melds.length >= 4 || state.concealed.length > 14 - (state.melds.length + 1) * 3;
          }
          return `<button type="button" class="mj-pick-btn" data-mcr-pick="${t}"${disabled ? ' disabled' : ''}>
            ${tileSvg(t, lang)}
            ${used > 0 ? `<span class="mj-pick-cnt">${used}</span>` : ''}
          </button>`;
        }).join('');
        return `<div class="mj-tool-picker-row"><span class="mj-tool-suit-lbl">${esc(c.suits[row.key])}</span><div class="mj-tool-picker-tiles">${btns}</div></div>`;
      }).join('');

      const windOpts = (cur) => WINDS.map((w, i) => `<option value="${w}"${cur === w ? ' selected' : ''}>${esc(c.winds[i])}</option>`).join('');
      const flowerOpts = Array.from({ length: 9 }, (_, i) => `<option value="${i}"${state.flowers === i ? ' selected' : ''}>${i}</option>`).join('');
      const methodOpts = Object.keys(c.methods).map(k => `<option value="${k}"${state.method === k ? ' selected' : ''}>${esc(c.methods[k])}</option>`).join('');

      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${esc(c.presetsLbl)}</span>
            ${presetsHtml}
            <button type="button" class="mj-tool-chip danger" data-mcr-clear>${esc(c.clear)}</button>
          </div>
        </div>
        <div class="mj-tool-bar">
          <div class="mj-tool-toggles">
            <label>${esc(c.winModeLbl)}:
              <select data-mcr-opt="source">
                <option value="selfDraw"${state.source === 'selfDraw' ? ' selected' : ''}>${esc(c.selfDraw)}</option>
                <option value="discard"${state.source === 'discard' ? ' selected' : ''}>${esc(c.discard)}</option>
              </select>
            </label>
            <label>${esc(c.roundWindLbl)}: <select data-mcr-opt="roundWind">${windOpts(state.roundWind)}</select></label>
            <label>${esc(c.seatWindLbl)}: <select data-mcr-opt="seatWind">${windOpts(state.seatWind)}</select></label>
            <label>${esc(c.flowersLbl)}: <select data-mcr-opt="flowers">${flowerOpts}</select></label>
            <label>${esc(c.methodLbl)}: <select data-mcr-opt="method">${methodOpts}</select></label>
            <label><input type="checkbox" data-mcr-opt="lastTile"${state.lastTile ? ' checked' : ''}> ${esc(c.lastTileOpt)}</label>
          </div>
        </div>
        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong>${esc(c.handTitle)}</strong>
            <span class="mj-tool-rack-status${diff === 0 ? ' is-ready' : ''}">${esc(diff === 0 ? c.statusReady(state.concealed.length, state.melds.length) : c.statusNeed(Math.max(0, diff), state.melds.length))}</span>
          </div>
          ${meldsHtml}
          <div class="mj-tool-hand">${concealedHtml}</div>
          <div class="mj-tool-meld-builder">
            <strong>${esc(c.addModeLbl)}</strong>
            ${modesHtml}
          </div>
          <p class="mj-tool-rack-hint">${esc(c.hint)}</p>
        </div>
        <div class="mj-tool-picker">${pickerRowsHtml}</div>
        ${renderResult()}
      </div>`;
    }

    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (!t || !t.dataset || !t.dataset.mcrOpt) return;
      const k = t.dataset.mcrOpt;
      if (k === 'source') state.source = t.value === 'selfDraw' ? 'selfDraw' : 'discard';
      else if (k === 'roundWind' && WINDS.includes(t.value)) state.roundWind = t.value;
      else if (k === 'seatWind' && WINDS.includes(t.value)) state.seatWind = t.value;
      else if (k === 'flowers') state.flowers = Math.max(0, Math.min(8, Number(t.value) || 0));
      else if (k === 'method') {
        state.method = t.value;
        if (t.value === 'last-draw' || t.value === 'kong-replacement') state.source = 'selfDraw';
        else if (t.value === 'last-discard' || t.value === 'rob-kong') state.source = 'discard';
      } else if (k === 'lastTile') state.lastTile = !!t.checked;
      state.activePreset = '';
      state.shareFeedback = '';
      render();
    });

    rootEl.addEventListener('click', async e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn || !btn.dataset) return;
      const d = btn.dataset;

      if (d.mcrPreset) {
        const hit = PRESETS.find(x => x.id === d.mcrPreset);
        if (hit) {
          state.concealed = hit.concealed.slice();
          state.melds = hit.melds.map(m => ({ ...m, tiles: m.tiles.slice() }));
          state.winTile = hit.winTile;
          state.source = hit.source;
          state.roundWind = hit.roundWind;
          state.seatWind = hit.seatWind;
          state.flowers = hit.flowers;
          state.method = hit.method;
          state.lastTile = hit.lastTile;
          state.activePreset = hit.id;
          state.shareFeedback = '';
          state.fallbackUrl = '';
          render();
        }
        return;
      }

      if ('mcrClear' in d) {
        state.concealed = [];
        state.melds = [];
        state.winTile = null;
        state.flowers = 0;
        state.method = 'normal';
        state.lastTile = false;
        state.activePreset = '';
        state.shareFeedback = '';
        state.fallbackUrl = '';
        render();
        return;
      }

      if (d.mcrMode) {
        state.addMode = d.mcrMode;
        render();
        return;
      }

      if (d.mcrSetWin !== undefined) {
        const idx = Number(d.mcrSetWin);
        if (state.concealed[idx]) {
          state.winTile = state.concealed[idx];
          state.shareFeedback = '';
          render();
        }
        return;
      }

      if (d.mcrRmHand !== undefined) {
        const idx = Number(d.mcrRmHand);
        if (idx >= 0 && idx < state.concealed.length) {
          state.concealed.splice(idx, 1);
          state.activePreset = '';
          state.shareFeedback = '';
          ensureWinTile();
          render();
        }
        return;
      }

      if (d.mcrRmMeld !== undefined) {
        const idx = Number(d.mcrRmMeld);
        if (idx >= 0 && idx < state.melds.length) {
          state.melds.splice(idx, 1);
          state.activePreset = '';
          state.shareFeedback = '';
          render();
        }
        return;
      }

      if (d.mcrPick) {
        const t = d.mcrPick;
        const counts = tileCounts(state.concealed, state.melds);
        if (state.addMode === 'concealed') {
          if ((counts[t] || 0) < 4 && state.concealed.length < neededConcealed()) {
            state.concealed = sortTiles(state.concealed.concat(t));
            state.winTile = t;
          }
        } else if (state.addMode === 'chow' && /^[mps][1-7]$/.test(t)) {
          const n = Number(t[1]);
          const tiles = [t, t[0] + (n + 1), t[0] + (n + 2)];
          if (state.melds.length < 4 && tiles.every(x => (counts[x] || 0) < 4)) {
            state.melds.push({ type: 'chow', tiles, concealed: false });
          }
        } else if (state.addMode === 'pung') {
          if (state.melds.length < 4 && (counts[t] || 0) <= 1) {
            state.melds.push({ type: 'pung', tiles: [t, t, t], concealed: false });
          }
        } else if (state.addMode === 'kong' || state.addMode === 'ckong') {
          if (state.melds.length < 4 && (counts[t] || 0) === 0) {
            state.melds.push({ type: 'kong', tiles: [t, t, t, t], concealed: state.addMode === 'ckong' });
          }
        }
        state.activePreset = '';
        state.shareFeedback = '';
        render();
        return;
      }

      if ('mcrShare' in d) {
        const q = encodeStateQuery(state);
        const base = typeof global.location !== 'undefined' && global.location
          ? `${global.location.origin}${global.location.pathname}`
          : `https://mahjongsteps.com/${langPrefix}tools/mcr-fan-calculator/`;
        const fullUrl = `${base}?${q}`;
        let copied = false;
        try {
          if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
            await global.navigator.clipboard.writeText(fullUrl);
            copied = true;
          }
        } catch (_) {}
        if (copied) {
          state.shareFeedback = c.copied;
          state.fallbackUrl = '';
        } else {
          state.shareFeedback = '';
          state.fallbackUrl = fullUrl;
        }
        render();
      }
    });

    render();
    return { getState: () => state, render };
  }

  function autoMount() {
    if (typeof global.document === 'undefined') return;
    const el = global.document.getElementById('toolRoot');
    if (el && el.dataset && el.dataset.tool === 'mcr-calc') mount(el);
  }

  if (typeof global.document !== 'undefined') {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  const api = { mount, PRESETS, encodeStateQuery, decodeStateQuery };
  global.MahjongMCRCalculatorTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
