/* Mahjong Steps Vault: SSR/SR/R Flashcard Collection + Free Table-Theme Blind-Box Gacha.
   Pure-static, localStorage-backed (with in-memory fallback), zero external dependencies.
   Dual-loaded: browser global `MahjongVault` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const STORAGE_KEY = 'mahjong-steps-vault-v1';
  const STARS_PER_TICKET = 100;
  const PITY_THRESHOLD = 4; // After 4 non-SR/SSR pulls, next pull guarantees unowned SR/SSR

  const L = (zh, tw, en) => ({ zh, tw, en });

  const THEMES = [
    {
      id: 'emerald', rarity: 'R', defaultOwned: true,
      name: L('经典翡翠绿', '經典翡翠綠', 'Classic Emerald'),
      desc: L('传统绿呢牌桌配翠绿牌背，耐看护眼。', '傳統綠呢牌桌配翠綠牌背，耐看護眼。', 'Timeless emerald felt with jade tile backs.'),
      swatch: ['#1f604d', '#144235', '#70ae77']
    },
    {
      id: 'bamboo', rarity: 'R',
      name: L('竹影青岚', '竹影青嵐', 'Bamboo Mist'),
      desc: L('清雅竹青桌布配青瓷牌背，清爽透气。', '清雅竹青桌布配青瓷牌背，清爽透氣。', 'Fresh bamboo-teal felt with celadon backs.'),
      swatch: ['#24665c', '#184740', '#7dc4a8']
    },
    {
      id: 'indigo', rarity: 'R',
      name: L('青花瓷韵', '青花瓷韻', 'Blue Porcelain'),
      desc: L('沉静靛青桌布配钴蓝牌背，清冽典雅。', '沉靜靛青桌布配鈷藍牌背，清冽典雅。', 'Deep porcelain indigo felt with cobalt backs.'),
      swatch: ['#23486e', '#17324f', '#6b9fd4']
    },
    {
      id: 'walnut', rarity: 'SR',
      name: L('古风胡桃木', '古風胡桃木', 'Antique Walnut'),
      desc: L('深胡桃木桌框配暖松绿呢与琥珀牌背，老牌馆质感。', '深胡桃木桌框配暖松綠呢與琥珀牌背，老牌館質感。', 'Warm walnut rails, pine felt, and amber backs.'),
      swatch: ['#3c5a37', '#4a3220', '#d49a4c']
    },
    {
      id: 'sakura', rarity: 'SR',
      name: L('京都樱暮', '京都櫻暮', 'Kyoto Sakura'),
      desc: L('雅致绯红暮色桌布配浅樱牌背，温柔醒目。', '雅緻緋紅暮色桌布配淺櫻牌背，溫柔醒目。', 'Dusky plum-rose felt paired with soft sakura backs.'),
      swatch: ['#693549', '#4a2232', '#e8a2b8']
    },
    {
      id: 'midnight', rarity: 'SR',
      name: L('深夜墨玉', '深夜墨玉', 'Midnight Jade'),
      desc: L('极简暗墨玉台面配冷银微光，夜间打牌超舒适。', '極簡暗墨玉檯面配冷銀微光，夜間打牌超舒適。', 'Sleek dark slate-jade felt with cool silver trim.'),
      swatch: ['#23363b', '#142125', '#68a6a8']
    },
    {
      id: 'imperial', rarity: 'SSR',
      name: L('黑金尊享', '黑金尊享', 'Imperial Obsidian Gold'),
      desc: L('曜石暗绿呢配拉丝金框与黑金御用牌背，高番专属气场！', '曜石暗綠呢配拉絲金框與黑金御用牌背，高番專屬氣場！', 'Obsidian emerald felt, brushed gold frame & royal black-gold backs.'),
      swatch: ['#172b24', '#0e1b17', '#f0c457']
    },
    {
      id: 'celestial', rarity: 'SSR',
      name: L('琉璃星穹', '琉璃星穹', 'Celestial Astral'),
      desc: L('深海琉璃星夜桌布配星辉金边与星蓝牌背，稀有收藏。', '深海琉璃星夜桌布配星輝金邊與星藍牌背，稀有收藏。', 'Astral royal-navy felt with starlight gold accents & sapphire backs.'),
      swatch: ['#1e2b54', '#121a36', '#c59bf5']
    }
  ];

  const CARDS = [
    // === R Cards (8) ===
    {
      id: 'win_first', rarity: 'R', style: 'all',
      title: L('初胡留念', '初胡留念', 'First Victory'),
      hint: L('在任意玩法中赢下你的第一局。', '在任意玩法中贏下你的第一局。', 'Win your very first hand in any ruleset.'),
      tiles: ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's2', 's3', 's4', 'z5', 'z5', 'z5', 'p8', 'p8']
    },
    {
      id: 'self_draw', rarity: 'R', style: 'all',
      title: L('自摸天成', '自摸天成', 'Self-Draw Touch'),
      hint: L('在任意玩法中通过自摸胡牌。', '在任意玩法中透過自摸胡牌。', 'Win any hand by drawing the winning tile yourself.'),
      tiles: ['m2', 'm3', 'm4', 'p2', 'p3', 'p4', 's6', 's7', 's8', 'z6', 'z6', 'z6', 'm5', 'm5']
    },
    {
      id: 'hk_all_seq', rarity: 'R', style: 'hk',
      title: L('平胡顺水', '平胡順水', 'All Sequences'),
      hint: L('在香港麻将中胡出包含「平胡」的牌型。', '在香港麻雀中胡出包含「平胡」的牌型。', 'Win a Hong Kong hand scoring All Sequences.'),
      tiles: ['m1', 'm2', 'm3', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 's2', 's3', 's4', 'z2', 'z2']
    },
    {
      id: 'hk_dragon', rarity: 'R', style: 'hk',
      title: L('三元耀桌', '三元耀桌', 'Dragon Set'),
      hint: L('在香港麻将中凭中 / 发 / 白刻子胡牌。', '在香港麻雀中憑中 / 發 / 白刻子胡牌。', 'Win a Hong Kong hand with a Dragon triplet.'),
      tiles: ['z5', 'z5', 'z5', 'z6', 'z6', 'z6', 'm4', 'm5', 'm6', 'p2', 'p3', 'p4', 's9', 's9']
    },
    {
      id: 'hk_wind', rarity: 'R', style: 'hk',
      title: L('东风破阵', '東風破陣', 'Wind Mastery'),
      hint: L('在香港麻将中凭门风或圈风刻子胡牌。', '在香港麻雀中憑門風或圈風刻子胡牌。', 'Win a Hong Kong hand with Seat or Round Wind.'),
      tiles: ['z1', 'z1', 'z1', 'm2', 'm3', 'm4', 'm6', 'm7', 'm8', 'p3', 'p4', 'p5', 'm9', 'm9']
    },
    {
      id: 'sc_ordinary', rarity: 'R', style: 'sc',
      title: L('血战初捷', '血戰初捷', 'Blood Battle Win'),
      hint: L('在四川血战到底中打缺并成功胡牌。', '在四川血戰到底中打缺並成功胡牌。', 'Clear your missing suit and win in Sichuan Blood Battle.'),
      tiles: ['p1', 'p2', 'p3', 'p5', 'p6', 'p7', 's2', 's3', 's4', 's6', 's7', 's8', 's5', 's5']
    },
    {
      id: 'sc_roots', rarity: 'R', style: 'sc',
      title: L('带根生财', '帶根生財', 'Rooted Fortune'),
      hint: L('在四川血战到底中胡出带「根」的牌型。', '在四川血戰到底中胡出帶「根」的牌型。', 'Win a Sichuan hand containing at least 1 Root.'),
      tiles: ['p2', 'p2', 'p2', 'p2', 'p3', 'p4', 's3', 's4', 's5', 's7', 's8', 's9', 'p8', 'p8']
    },
    {
      id: 'am_card_win', rarity: 'R', style: 'am',
      title: L('美式卡成', '美式卡成', 'American Card Win'),
      hint: L('在美式麻将中按牌型卡成功胡牌。', '在美式麻將中按牌型卡成功胡牌。', 'Complete any target card line in American Mahjong.'),
      tiles: ['m3', 'm3', 'j1', 'p6', 'p6', 'p6', 's8', 's8', 'j1', 'z5', 'z5', 'z5', 'm9', 'm9']
    },

    // === SR Cards (7) ===
    {
      id: 'half_flush', rarity: 'SR', style: 'hk',
      title: L('混一色', '混一色', 'Half Flush'),
      hint: L('在香港或国标麻将中胡出「混一色」。', '在香港或國標麻將中胡出「混一色」。', 'Win with Half Flush in Hong Kong or MCR.'),
      tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm8', 'm8', 'm8', 'z5', 'z5', 'z5', 'z1', 'z1']
    },
    {
      id: 'all_triplets', rarity: 'SR', style: 'all',
      title: L('对对胡 · 大对子', '對對胡 · 大對子', 'All Triplets'),
      hint: L('在香港、四川或国标中胡出「对对胡 / 大对子 / 碰碰和」。', '在香港、四川或國標中胡出「對對胡 / 大對子 / 碰碰和」。', 'Win with All Triplets / All Pungs in HK, Sichuan, or MCR.'),
      tiles: ['m2', 'm2', 'm2', 'p5', 'p5', 'p5', 's7', 's7', 's7', 'z6', 'z6', 'z6', 'm9', 'm9']
    },
    {
      id: 'seven_pairs', rarity: 'SR', style: 'all',
      title: L('七对子', '七對子', 'Seven Pairs'),
      hint: L('在任意支持七对的玩法（含香港七对开关）中胡出七对子。', '在任意支援七對的玩法（含香港七對開關）中胡出七對子。', 'Win with Seven Pairs in Sichuan, MCR, American, or HK Seven Pairs.'),
      tiles: ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z5']
    },
    {
      id: 'hk_high_fan', rarity: 'SR', style: 'hk',
      title: L('六番高手', '六番高手', '6-Faan Specialist'),
      hint: L('在香港麻将中单局胡出 6 番或以上。', '在香港麻雀中單局胡出 6 番或以上。', 'Score 6 faan or higher in a single Hong Kong hand.'),
      tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 'z1', 'z1', 'z1', 'z5', 'z5']
    },
    {
      id: 'mcr_8pt', rarity: 'SR', style: 'mcr',
      title: L('国标起和', '國標起和', 'MCR Qualifier'),
      hint: L('在中国国标麻将 MCR 中达成 8 分起和。', '在中國國標麻將 MCR 中達成 8 分起和。', 'Qualify for an 8-point win in Chinese Official (MCR).'),
      tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'p4', 'p5', 'p6', 'z5', 'z5', 'z5', 's2', 's2']
    },
    {
      id: 'mcr_straight', rarity: 'SR', style: 'mcr',
      title: L('国标清龙', '國標清龍', 'Pure Straight'),
      hint: L('在中国国标麻将 MCR 中和出 16 分「清龙」。', '在中國國標麻將 MCR 中和出 16 分「清龍」。', 'Win with 16-point Pure Straight in MCR.'),
      tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'p3', 'p4', 'p5', 's8', 's8']
    },
    {
      id: 'am_jokerless', rarity: 'SR', style: 'am',
      title: L('纯牌无 Joker', '純牌無 Joker', 'Jokerless Master'),
      hint: L('在美式麻将中不用 Joker 完成高倍自然牌胡牌。', '在美式麻將中不用 Joker 完成高倍自然牌胡牌。', 'Win an American Mahjong hand with zero Jokers.'),
      tiles: ['m4', 'm4', 'm4', 'p7', 'p7', 'p7', 's2', 's2', 's2', 'z7', 'z7', 'z7', 'm1', 'm1']
    },

    // === SSR Cards (5) ===
    {
      id: 'full_flush', rarity: 'SSR', style: 'all',
      title: L('清一色', '清一色', 'Full Flush'),
      hint: L('在香港（7 番）、四川（4 分）或国标（24 分）中胡出「清一色」。', '在香港（7 番）、四川（4 分）或國標（24 分）中胡出「清一色」。', 'Win with a pure single-suit Full Flush in HK, Sichuan, or MCR.'),
      tiles: ['p1', 'p2', 'p3', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p9', 'p9', 'p5', 'p5']
    },
    {
      id: 'hk_limit', rarity: 'SSR', style: 'hk',
      title: L('满贯十番', '滿貫十番', '10-Faan Limit'),
      hint: L('在香港麻将中达成 10 番封顶满贯！', '在香港麻雀中達成 10 番封頂滿貫！', 'Hit the legendary 10-faan Limit Hand in Hong Kong Mahjong!'),
      tiles: ['m1', 'm1', 'm1', 'm3', 'm3', 'm3', 'm5', 'm5', 'm5', 'm7', 'm7', 'm7', 'm9', 'm9']
    },
    {
      id: 'all_honors', rarity: 'SSR', style: 'all',
      title: L('字一色', '字一色', 'All Honours'),
      hint: L('全副手牌皆为风牌与三元牌胡牌！', '全副手牌皆為風牌與三元牌胡牌！', 'Win using exclusively Winds and Dragons!'),
      tiles: ['z1', 'z1', 'z1', 'z2', 'z2', 'z2', 'z5', 'z5', 'z5', 'z6', 'z6', 'z6', 'z7', 'z7']
    },
    {
      id: 'orphans', rarity: 'SSR', style: 'all',
      title: L('十三幺', '十三么', 'Thirteen Orphans'),
      hint: L('在香港（10 番）或国标（88 分）中胡出传说牌型「十三幺」！', '在香港（10 番）或國標（88 分）中胡出傳說牌型「十三么」！', 'Win with the mythical Thirteen Orphans in HK or MCR!'),
      tiles: ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z5']
    },
    {
      id: 'mcr_high', rarity: 'SSR', style: 'mcr',
      title: L('国标 24 分宗师', '國標 24 分宗師', 'MCR 24+ Grandmaster'),
      hint: L('在中国国标麻将 MCR 中单局和出 24 分或以上！', '在中國國標麻將 MCR 中單局和出 24 分或以上！', 'Score 24 points or higher in a single MCR hand!'),
      tiles: ['s1', 's1', 's2', 's2', 's3', 's3', 's4', 's4', 's5', 's5', 's6', 's6', 's7', 's7']
    }
  ];

  const CARD_MAP = Object.create(null);
  CARDS.forEach(c => { CARD_MAP[c.id] = c; });
  const THEME_MAP = Object.create(null);
  THEMES.forEach(t => { THEME_MAP[t.id] = t; });

  function defaultData() {
    return {
      version: 1,
      tickets: 1, // Welcome blind-box ticket for immediate unboxing thrill!
      stars: 0,
      pity: 0,
      pulls: 0,
      wins: 0,
      guideBonusClaimed: false,
      lastDailyDate: '',
      lastDailyPuzzleDate: '',
      equippedTheme: 'emerald',
      ownedThemes: ['emerald'],
      cards: Object.create(null) // { [cardId]: { count, firstAt } }
    };
  }

  let memData = null;

  function todayKey() {
    try {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    } catch (_) {
      return '2026-11-30';
    }
  }

  function normalize(raw) {
    const d = defaultData();
    if (!raw || typeof raw !== 'object') return d;
    if (Number.isInteger(raw.tickets) && raw.tickets >= 0) d.tickets = raw.tickets;
    if (Number.isInteger(raw.stars) && raw.stars >= 0) d.stars = raw.stars;
    if (Number.isInteger(raw.pity) && raw.pity >= 0) d.pity = raw.pity;
    if (Number.isInteger(raw.pulls) && raw.pulls >= 0) d.pulls = raw.pulls;
    if (Number.isInteger(raw.wins) && raw.wins >= 0) d.wins = raw.wins;
    d.guideBonusClaimed = !!raw.guideBonusClaimed;
    if (typeof raw.lastDailyDate === 'string') d.lastDailyDate = raw.lastDailyDate;
    if (typeof raw.lastDailyPuzzleDate === 'string') d.lastDailyPuzzleDate = raw.lastDailyPuzzleDate;
    const owned = new Set(['emerald']);
    if (Array.isArray(raw.ownedThemes)) {
      for (const id of raw.ownedThemes) if (THEME_MAP[id]) owned.add(id);
    }
    d.ownedThemes = [...owned];
    d.equippedTheme = owned.has(raw.equippedTheme) ? raw.equippedTheme : 'emerald';
    if (raw.cards && typeof raw.cards === 'object') {
      for (const [id, info] of Object.entries(raw.cards)) {
        if (CARD_MAP[id] && info && Number.isInteger(info.count) && info.count > 0) {
          d.cards[id] = { count: info.count, firstAt: String(info.firstAt || '') };
        }
      }
    }
    return d;
  }

  function load() {
    if (memData) return memData;
    try {
      const s = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      memData = s ? normalize(JSON.parse(s)) : defaultData();
    } catch (_) {
      memData = defaultData();
    }
    return memData;
  }

  function save(d) {
    memData = normalize(d);
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(memData));
    } catch (_) {}
    return memData;
  }

  function addStarsAndConvert(d, starsDelta) {
    let ticketsGained = 0;
    d.stars += Math.max(0, starsDelta || 0);
    while (d.stars >= STARS_PER_TICKET) {
      d.stars -= STARS_PER_TICKET;
      d.tickets += 1;
      ticketsGained += 1;
    }
    return ticketsGained;
  }

  function detectUnlockedCardIds(mode, win) {
    const ids = ['win_first'];
    const j = (win && win.judged) || {};
    if (win && win.source === 'selfDraw') ids.push('self_draw');

    if (mode === 'hk') {
      const b = new Set((j.breakdown || []).map(x => x.id));
      if (b.has('allSequences')) ids.push('hk_all_seq');
      if (b.has('dragon')) ids.push('hk_dragon');
      if (b.has('seatWind') || b.has('roundWind')) ids.push('hk_wind');
      if (b.has('halfFlush')) ids.push('half_flush');
      if (b.has('allTriplets')) ids.push('all_triplets');
      if (b.has('sevenPairs')) ids.push('seven_pairs');
      if (b.has('fullFlush')) ids.push('full_flush');
      if (b.has('allHonors')) ids.push('all_honors');
      if (b.has('orphans')) ids.push('orphans');
      if ((j.fan || 0) >= 6) ids.push('hk_high_fan');
      if ((j.fan || 0) >= 10) ids.push('hk_limit');
    } else if (mode === 'sc') {
      ids.push('sc_ordinary');
      if ((j.roots || 0) >= 1) ids.push('sc_roots');
      if (j.base === 'allTriplets') ids.push('all_triplets');
      if (j.base === 'sevenPairs') ids.push('seven_pairs');
      if (j.base === 'fullFlush') ids.push('full_flush');
    } else if (mode === 'mcr') {
      ids.push('mcr_8pt');
      const nos = new Set((j.breakdown || []).map(x => x.no));
      if (nos.has(7)) ids.push('orphans');
      if (nos.has(14)) ids.push('all_honors');
      if (nos.has(22)) ids.push('full_flush');
      if (nos.has(6) || nos.has(19)) ids.push('seven_pairs');
      if (nos.has(25)) ids.push('mcr_straight');
      if (nos.has(49)) ids.push('all_triplets');
      if (nos.has(50)) ids.push('half_flush');
      if ((j.baseFan || j.totalFan || 0) >= 24) ids.push('mcr_high');
    } else if (mode === 'am') {
      ids.push('am_card_win');
      if (j.lineId === 'seven-pairs') ids.push('seven_pairs');
      if (j.jokerless) ids.push('am_jokerless');
    }
    return [...new Set(ids)].filter(id => !!CARD_MAP[id]);
  }

  // Record a completed table hand for seat 0 (player). Returns reward summary for celebration UI!
  function recordRoundEnd(state) {
    if (!state || state.phase !== 'ended') return null;
    const d = load();
    const today = todayKey();
    let starsEarned = 0;
    let directTickets = 0;
    let dailyBonus = false;

    if (d.lastDailyDate !== today) {
      d.lastDailyDate = today;
      starsEarned += 60;
      dailyBonus = true;
    }

    const playerWins = (state.winners || []).filter(w => w.seat === 0);
    const newlyUnlocked = [];
    const triggeredCards = [];

    if (playerWins.length) {
      d.wins += playerWins.length;
      const win = playerWins[0];
      const matchedIds = detectUnlockedCardIds(state.mode, win);
      let topRarity = 'R';
      for (const id of matchedIds) {
        const card = CARD_MAP[id];
        triggeredCards.push(card);
        if (card.rarity === 'SSR') topRarity = 'SSR';
        else if (card.rarity === 'SR' && topRarity === 'R') topRarity = 'SR';

        if (!d.cards[id]) {
          d.cards[id] = { count: 1, firstAt: today };
          newlyUnlocked.push(card);
          if (card.rarity === 'SSR') directTickets += 1;
          else starsEarned += 30;
        } else {
          d.cards[id].count += 1;
        }
      }
      starsEarned += 40;
      if (topRarity === 'SSR') directTickets += 1;
      else if (topRarity === 'SR') starsEarned += 50;
      else starsEarned += 20;
    }

    d.tickets += directTickets;
    const convertedTickets = addStarsAndConvert(d, starsEarned);
    save(d);

    return {
      won: playerWins.length > 0,
      dailyBonus,
      starsEarned,
      ticketsEarned: directTickets + convertedTickets,
      newlyUnlocked,
      triggeredCards,
      ticketsTotal: d.tickets,
      starsCurrent: d.stars
    };
  }

  function claimGuideBonus() {
    const d = load();
    if (d.guideBonusClaimed) return { claimed: false, tickets: d.tickets };
    d.guideBonusClaimed = true;
    d.tickets += 1;
    save(d);
    return { claimed: true, tickets: d.tickets };
  }

  function recordDailyComplete(dateKey, score, total) {
    const key = String(dateKey || todayKey()).trim();
    const d = load();
    if (!key || d.lastDailyPuzzleDate === key) {
      return {
        awarded: false,
        starsEarned: 0,
        ticketsEarned: 0,
        ticketsTotal: d.tickets,
        starsCurrent: d.stars
      };
    }
    d.lastDailyPuzzleDate = key;
    const starsEarned = 40 + (Number(score) >= Math.min(4, Number(total) || 5) ? 20 : 0);
    const ticketsEarned = addStarsAndConvert(d, starsEarned);
    save(d);
    return {
      awarded: true,
      starsEarned,
      ticketsEarned,
      ticketsTotal: d.tickets,
      starsCurrent: d.stars
    };
  }

  // Open 1 free Table-Theme Blind Box (deterministic RNG hookable for testing).
  function openBlindBox(rngFn) {
    const d = load();
    if (d.tickets <= 0) return { ok: false, reason: 'no-tickets', tickets: 0 };
    const rand = typeof rngFn === 'function' ? rngFn : Math.random;

    d.tickets -= 1;
    d.pulls += 1;

    const unownedHigh = THEMES.filter(x => (x.rarity === 'SR' || x.rarity === 'SSR') && !d.ownedThemes.includes(x.id));
    let pool;
    let pityTriggered = false;

    if (d.pity >= PITY_THRESHOLD && unownedHigh.length) {
      pool = unownedHigh;
      pityTriggered = true;
    } else {
      const roll = rand();
      let rarity = roll < 0.14 ? 'SSR' : roll < 0.48 ? 'SR' : 'R';
      pool = THEMES.filter(x => x.rarity === rarity);
      // Slight duplicate protection: 70% chance to prefer unowned within same rarity
      const unownedInTier = pool.filter(x => !d.ownedThemes.includes(x.id));
      if (unownedInTier.length && rand() < 0.72) pool = unownedInTier;
    }

    const picked = pool[Math.floor(rand() * pool.length)] || THEMES[0];
    const isNew = !d.ownedThemes.includes(picked.id);
    let duplicateStars = 0;
    let convertedTickets = 0;

    if (isNew) {
      d.ownedThemes.push(picked.id);
      // Auto-equip brand new SR/SSR theme? Keep user choice or auto-equip — let's auto-equip on first unlock for instant delight!
      d.equippedTheme = picked.id;
    } else {
      duplicateStars = picked.rarity === 'SSR' ? 80 : picked.rarity === 'SR' ? 60 : 50;
      convertedTickets = addStarsAndConvert(d, duplicateStars);
    }

    if (picked.rarity === 'SR' || picked.rarity === 'SSR') d.pity = 0;
    else d.pity += 1;

    save(d);
    return {
      ok: true,
      theme: picked,
      isNew,
      pityTriggered,
      duplicateStars,
      convertedTickets,
      ticketsLeft: d.tickets,
      starsCurrent: d.stars,
      pity: d.pity
    };
  }

  function equipTheme(themeId) {
    const d = load();
    if (!d.ownedThemes.includes(themeId)) return false;
    d.equippedTheme = themeId;
    save(d);
    return true;
  }

  function getSnapshot() {
    const d = load();
    return {
      ...d,
      ownedThemes: d.ownedThemes.slice(),
      cards: JSON.parse(JSON.stringify(d.cards)),
      unlockedCardCount: Object.keys(d.cards).length,
      totalCardCount: CARDS.length,
      totalThemeCount: THEMES.length,
      starsPerTicket: STARS_PER_TICKET,
      pityThreshold: PITY_THRESHOLD
    };
  }

  function reset() {
    memData = defaultData();
    try {
      if (global.localStorage) global.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return getSnapshot();
  }

  const api = {
    THEMES,
    CARDS,
    CARD_MAP,
    THEME_MAP,
    STARS_PER_TICKET,
    PITY_THRESHOLD,
    getSnapshot,
    getEquippedTheme: () => load().equippedTheme,
    recordRoundEnd,
    recordDailyComplete,
    claimGuideBonus,
    openBlindBox,
    equipTheme,
    reset
  };

  global.MahjongVault = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
