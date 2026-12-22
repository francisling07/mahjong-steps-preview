/* Chinese Official Mahjong (MCR) 8-Point Opening & Discard Efficiency Trainer.
   100% powered by playground/efficiency.js (analyzeMcrDiscards / evaluateRoutes) + tile-art.js + tile-utils.js.
   Features:
   - 12 curated multi-route 14-tile MCR opening/early-turn scenarios + seeded random multi-route deal generator
   - Optional intuition route selector (Half Flush / Mixed Straight / Pure Straight / Seven Pairs / All Types /
     Mixed Shifted Chows / Knitted Straight / All Simples+Chows / All Pungs)
   - Your Discard vs Top 3 Recommended Cuts comparison table with Low-Fan Dead-Hand Trap badges
   - Trilingual coach commentary explaining why raw speed differs from 8-point legality
   - 3–5 turn follow-up draw simulation from the real remaining 136-tile MCR wall
   Dual-loaded: browser global `MahjongMCREfficiencyTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Eff = isNode ? require('../playground/efficiency.js') : global.MahjongEfficiency;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const ROUTE_CHOICES = [
    { id: 'mixedStraight', zh: '花龙 (8番)', tw: '花龍 (8番)', en: 'Mixed Straight (8)' },
    { id: 'halfFlush', zh: '混一色 (6+复合)', tw: '混一色 (6+複合)', en: 'Half Flush (8+)' },
    { id: 'pureStraight', zh: '清龙 (16番)', tw: '清龍 (16番)', en: 'Pure Straight (16)' },
    { id: 'sevenPairs', zh: '七对 (24番)', tw: '七對 (24番)', en: 'Seven Pairs (24)' },
    { id: 'allTypes', zh: '五门齐 (6+复合)', tw: '五門齊 (6+複合)', en: 'All Types (8+)' },
    { id: 'mixedShiftedChows', zh: '三色三步高 (6+复合)', tw: '三色三步高 (6+複合)', en: 'Mixed Shifted (8+)' },
    { id: 'knittedStraight', zh: '组合龙 (12番)', tw: '組合龍 (12番)', en: 'Knitted Straight (12)' },
    { id: 'allSimplesChows', zh: '断幺平和 (≥8)', tw: '斷么平和 (≥8)', en: 'Simples + Chows (8+)' },
    { id: 'mcrTriplets', zh: '碰碰和 (6+复合)', tw: '碰碰和 (6+複合)', en: 'All Pungs (8+)' }
  ];

  // 12 curated 14-tile MCR scenarios with competing 8-pt routes and real dead-hand traps
  const SCENARIOS = [
    {
      id: 'mcr-e01',
      tiles: ['m1', 'm2', 'm3', 'p4', 'p5', 's7', 's8', 's9', 'm5', 'm6', 'p8', 'p8', 'z5', 'z1'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '经典花龙 vs 五门齐分岔', tw: '經典花龍 vs 五門齊分岔', en: 'Mixed Straight vs All Types fork' },
      note: {
        zh: '已有 123万、45筒、789条，花龙仅差一张 6 筒即可成型；若盲目切掉 4/5 筒去保留两面 56 万，极易变成无番死手。',
        tw: '已有 123萬、45筒、789條，花龍僅差一張 6 筒即可成型；若盲目切掉 4/5 筒去保留兩面 56 萬，極易變成無番死手。',
        en: 'With 123m, 45p, and 789s, Mixed Straight (8 pts) is one 6p away. Cutting 4p/5p for raw speed risks a dead low-fan hand.'
      }
    },
    {
      id: 'mcr-e02',
      tiles: ['m1', 'm4', 'm7', 'p2', 'p5', 'p8', 's3', 's6', 'm2', 'm3', 's4', 's5', 'p5', 'z3'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '组合龙 12 番识别训练', tw: '組合龍 12 番識別訓練', en: 'Spotting 12-pt Knitted Straight' },
      note: {
        zh: '147万 + 258筒 + 36条 已齐 8 张组合龙骨架（仅差 9 条）！普通思维会拆掉看似孤张的 1/4/7 万，反而错失 12 番起和高速路。',
        tw: '147萬 + 258筒 + 36條 已齊 8 張組合龍骨架（僅差 9 條）！普通思維會拆掉看似孤張的 1/4/7 萬，反而錯失 12 番起和高速路。',
        en: '147m + 258p + 36s already holds 8 of 9 Knitted Straight tiles (only 9s missing)! Standard instincts cut 1/4/7m and miss an easy 12-pt win.'
      }
    },
    {
      id: 'mcr-e03',
      tiles: ['p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8', 'p9', 'm5', 'm6', 's3', 's4', 'p2', 'z6'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '筒子清龙 16 番 vs 混一色', tw: '筒子清龍 16 番 vs 混一色', en: 'Dots Pure Straight (16) vs Half Flush' },
      note: {
        zh: '筒子 1-9 已齐 8 张（仅差 5 筒），既能直冲 16 番清龙又能顺势转 24 番清一色；保留异色两面反而拖慢 8 番达标进度。',
        tw: '筒子 1-9 已齊 8 張（僅差 5 筒），既能直衝 16 番清龍又能順勢轉 24 番清一色；保留異色兩面反而拖慢 8 番達標進度。',
        en: 'Eight of the nine Dots tiles (1–9, missing only 5p) give both Pure Straight (16) and Full Flush (24). Drop off-suit floaters early.'
      }
    },
    {
      id: 'mcr-e04',
      tiles: ['m2', 'm2', 'm7', 'm7', 'p3', 'p3', 'p8', 'p8', 's5', 's5', 'z1', 'z1', 'm4', 's6'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '七对 24 番听牌在即', tw: '七對 24 番聽牌在即', en: 'Seven Pairs (24 pts) 1-Shanten' },
      note: {
        zh: '手牌已有 6 组对子，七对直接 24 番起和！此时绝不可贪恋顺子靠张，切掉单张边中张保留好单钓对子才是正解。',
        tw: '手牌已有 6 組對子，七對直接 24 番起和！此時絕不可貪戀順子靠張，切掉單張邊中張保留好單釣對子才是正解。',
        en: 'Six pairs are already locked in for 24-pt Seven Pairs. Avoid chasing sequences and discard the less flexible singleton.'
      }
    },
    {
      id: 'mcr-e05',
      tiles: ['m2', 'm3', 'm4', 'p3', 'p4', 'p5', 's4', 's5', 'm7', 'm8', 'p7', 'p7', 'z2', 'z5'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '三色三步高 vs 五门齐', tw: '三色三步高 vs 五門齊', en: 'Mixed Shifted Chows vs All Types' },
      note: {
        zh: '234万 + 345筒 + 45条 距离三色三步高（6番）仅差 6 条，配合断幺/平和/门清稳超 8 番；同时字牌兼顾五门齐。',
        tw: '234萬 + 345筒 + 45條 距離三色三步高（6番）僅差 6 條，配合斷么/平和/門清穩超 8 番；同時字牌兼顧五門齊。',
        en: '234m + 345p + 45s needs only 6s for Mixed Shifted Chows (6 pts), easily reaching 8+ with All Simples, All Chows, or Concealed Hand.'
      }
    },
    {
      id: 'mcr-e06',
      tiles: ['s1', 's2', 's3', 's5', 's5', 's6', 's7', 's8', 'z5', 'z5', 'z1', 'z1', 'm4', 'p6'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '条子混一色 + 箭刻 / 圈门风', tw: '條子混一色 + 箭刻 / 圈門風', en: 'Bamboo Half Flush + Dragon / Wind' },
      note: {
        zh: '条子 + 红中对 + 东风对已具备极佳混一色（6番）底子，碰出红中或东风再加 2 番即达标 8 番；异色孤张 4万/6筒应果断清空。',
        tw: '條子 + 紅中對 + 東風對已具備極佳混一色（6番）底子，碰出紅中或東風再加 2 番即達標 8 番；異色孤張 4萬/6筒應果斷清空。',
        en: 'Bamboo plus Red Dragon & East pairs form a fast Half Flush (6 pts) + Value Honor (2 pts) = 8 pts. Clear off-suit 4m / 6p immediately.'
      }
    },
    {
      id: 'mcr-e07',
      tiles: ['m1', 'm2', 'm3', 'p5', 'p6', 'p7', 's7', 's8', 'z1', 'z1', 'z6', 'z6', 'm5', 'p2'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '五门齐经典起步（万筒条风箭全齐）', tw: '五門齊經典起步（萬筒條風箭全齊）', en: 'Classic All Types (5 Categories Ready)' },
      note: {
        zh: '万、筒、条、风、箭五门全部成形，五门齐（6番）+ 箭刻/圈风/门清轻松破 8 番；注意别为了纯顺子效率拆掉风或箭对。',
        tw: '萬、筒、條、風、箭五門全部成形，五門齊（6番）+ 箭刻/圈風/門清輕鬆破 8 番；注意別為了純順子效率拆掉風或箭對。',
        en: 'All five categories (m, p, s, Wind, Dragon) are live for All Types (6 pts) + Honor/Concealed. Do not break your Wind or Dragon pair!'
      }
    },
    {
      id: 'mcr-e08',
      tiles: ['m3', 'm3', 'm3', 'p6', 'p6', 's2', 's2', 's8', 's8', 'z5', 'z5', 'm5', 'p4', 's4'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '碰碰和 + 箭刻 vs 七对双路线', tw: '碰碰和 + 箭刻 vs 七對雙路線', en: 'All Pungs + Dragon vs Seven Pairs' },
      note: {
        zh: '已有 1 暗刻 + 4 对子（含红中对），碰碰和（6番）+ 箭刻（2番）稳达 8 番，同时保持七对后路；零散中张顺子靠张反而是噪音。',
        tw: '已有 1 暗刻 + 4 對子（含紅中對），碰碰和（6番）+ 箭刻（2番）穩達 8 番，同時保持七對後路；零散中張順子靠張反而是噪音。',
        en: 'One concealed pung + four pairs (including Red Dragon) powers All Pungs (6) + Dragon Pung (2) = 8 pts while keeping Seven Pairs alive.'
      }
    },
    {
      id: 'mcr-e09',
      tiles: ['m2', 'm3', 'm4', 'm5', 'm6', 'p3', 'p4', 'p5', 's4', 's5', 's6', 's7', 'p7', 'z3'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '断幺 + 平和 + 门清低番警戒', tw: '斷么 + 平和 + 門清低番警戒', en: 'All Simples + Chows (Low-Fan Warning)' },
      note: {
        zh: '牌面极顺但缺乏高番大牌！断幺(2)+平和(2)+无字(1)+一般高/喜相逢/门清组合需谨慎守住门清与断幺，绝不可留字牌或随便吃碰断送 8 番。',
        tw: '牌面極順但缺乏高番大牌！斷么(2)+平和(2)+無字(1)+一般高/喜相逢/門清組合需謹慎守住門清與斷么，絕不可留字牌或隨便吃碰斷送 8 番。',
        en: 'Very fast hand, but low natural fan! You MUST protect All Simples (2) + All Chows (2) + Concealed/Self-Draw by cutting z3 first and avoiding reckless calls.'
      }
    },
    {
      id: 'mcr-e10',
      tiles: ['m1', 'm4', 'm7', 'p2', 'p8', 's3', 's6', 's9', 'z1', 'z2', 'z4', 'z5', 'z7', 'm5'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '全不靠 / 七星不靠 12–24 番', tw: '全不靠 / 七星不靠 12–24 番', en: 'Lesser / Greater Knitted Honors (12–24)' },
      note: {
        zh: '147万、28筒、369条 + 5 张独立字牌，距离 12 番全不靠仅差 1 张（距离 24 番七星不靠仅差 2 张字牌）！切掉冲突的 5 万即可听牌。',
        tw: '147萬、28筒、369條 + 5 張獨立字牌，距離 12 番全不靠僅差 1 張（距離 24 番七星不靠僅差 2 張字牌）！切掉衝突的 5 萬即可聽牌。',
        en: '147m, 28p, 369s plus 5 unique honors! Cutting the conflicting 5m puts you directly into Tenpai for 12-pt Lesser Honors & Knitted Tiles.'
      }
    },
    {
      id: 'mcr-e11',
      tiles: ['m1', 'm2', 'm3', 'm7', 'm8', 'm9', 'p1', 'p2', 's8', 's9', 'z1', 'z1', 'm5', 'p5'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '全带幺 + 圈门风 vs 花龙', tw: '全帶么 + 圈門風 vs 花龍', en: 'Outside Hand + Winds vs Mixed Straight' },
      note: {
        zh: '123万、789万、12筒、89条、东风对全带幺九，切掉中张 5 万 / 5 筒可直指全带幺(4)+双暗/圈门风/门清组合≥8番。',
        tw: '123萬、789萬、12筒、89條、東風對全帶么九，切掉中張 5 萬 / 5 筒可直指全帶么(4)+雙暗/圈門風/門清組合≥8番。',
        en: '123m, 789m, 12p, 89s, and East pair all carry terminals/honors. Cutting middle tiles (5m/5p) locks in Outside Hand + Wind combos.'
      }
    },
    {
      id: 'mcr-e12',
      tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm8', 'm9', 'p2', 'p3', 's6', 's7', 'm3', 'z7'],
      seatWind: 'z1', roundWind: 'z1',
      tag: { zh: '万子清龙 16 番 vs 清一色 24 番', tw: '萬子清龍 16 番 vs 清一色 24 番', en: 'Characters Pure Straight (16) vs Full Flush' },
      note: {
        zh: '万子 1–6 + 8–9 只差一张 7 万即成 16 番清龙，且万子已占 9 张可随时转 24 番清一色；保留异色两面会导致进张分散且容易无番。',
        tw: '萬子 1–6 + 8–9 只差一張 7 萬即成 16 番清龍，且萬子已佔 9 張可隨時轉 24 番清一色；保留異色兩面會導致進張分散且容易無番。',
        en: 'Characters hold 1–6 and 8–9 (only 7m away from 16-pt Pure Straight, and 9 tiles deep into 24-pt Full Flush). Trim off-suit distractions.'
      }
    }
  ];

  const COPY = {
    zh: {
      scenarioLbl: '教学局库：',
      randomBtn: '🎲 随机发一副多路线手牌',
      nextBtn: '下一题 →',
      resetBtn: '重置本局',
      intuitionLbl: '直觉路线预选（可选，帮助检验大局观）：',
      handTitle: (turn, left) => turn === 0
        ? `第 1 巡起手（14 张）· 点击任意一张手牌决定切牌`
        : `续摸第 ${turn + 1}/5 巡（牌墙余 ${left} 张）· 点击手牌继续决策`,
      hint: '国标麻将不能只看「向听数最快」——若走偏到不足 8 番的路线，听牌也会沦为死手。点选你想切出的牌，立即对比「纯速度 vs 凑 8 番效率」！',
      statusPick: '等待切牌决策',
      statusDone: (rank) => rank === 1 ? '🎯 最优 8 番切牌！' : `已切牌 · 位列 8 番推荐第 #${rank}`,
      drawnBanner: (tName, turn) => `第 ${turn + 1} 巡摸进：<strong>${tName}</strong>（下方金框高亮）`,
      thCut: '切牌',
      thBase: '纯速度（常规）',
      thRoute: '主力 8 番路线',
      thRouteEff: '路线向听 & 进张',
      thRisk: '8 番风险判定',
      yourTag: '你的切牌',
      bestTag: '推荐 #1',
      shantenTxt: s => s <= -1 ? '已和牌！' : s === 0 ? '听牌 (0向听)' : `${s} 向听`,
      ukeireTxt: n => `${n} 张进张`,
      riskHigh: '⚠️ 低番陷阱 / 易死手',
      riskMed: '⚠️ 偏离 8 番主线',
      riskSafe: '✓ 稳凑 8 番路线',
      coachTitle: '国标何切教练点评',
      coachBest: (cut, route, rSh, rUk) => `漂亮！切 <strong>${cut}</strong> 是本手最优的 8 番路线决策：直奔【${route}】（${rSh}，${rUk}），既兼顾速度又避免落入低番死手。`,
      coachTrap: (cut, bestCut, bestRoute, gap) => `⚠️ 切 <strong>${cut}</strong> 容易陷入低番死手陷阱！虽然常规牌效看似不慢，但主力 8 番路线比最优切法慢了 ${gap} 向听。更推荐切 <strong>${bestCut}</strong>，稳步推进【${bestRoute}】。`,
      coachAlt: (cut, rank, bestCut, bestRoute) => `切 <strong>${cut}</strong> 排在第 #${rank} 位，仍具一定可玩性；不过切 <strong>${bestCut}</strong> 推进【${bestRoute}】的 8 番综合进张与成型效率更高。`,
      intuitionMatch: name => `直觉命中：你预选的【${name}】与引擎首选 8 番路线完全一致！`,
      intuitionShift: (picked, top) => `大局观提示：你预选了【${picked}】，但当前手牌最快达标 8 番的主线其实是【${top}】，可对比二者向听差距。`,
      drawNextBtn: (turn) => `继续摸下一张 · 体验第 ${turn + 2}/5 巡 →`,
      simDoneMsg: '已完成 5 巡续摸演练！点击上方「下一题」或「随机发牌」继续打磨你的国标大局观。',
      tenpaiCongrats: '🎉 恭喜！本手已打入 8 番主力路线听牌（0 向听）状态！',
      historyTitle: '本局续摸轨迹',
      openCalcLink: '去 81 番参考表查该番种 →',
      playMcrLink: '去国标实战牌桌练一局 →'
    },
    tw: {
      scenarioLbl: '教學局庫：',
      randomBtn: '🎲 隨機發一副多路線手牌',
      nextBtn: '下一題 →',
      resetBtn: '重置本局',
      intuitionLbl: '直覺路線預選（可選，幫助檢驗大局觀）：',
      handTitle: (turn, left) => turn === 0
        ? `第 1 巡起手（14 張）· 點擊任意一張手牌決定切牌`
        : `續摸第 ${turn + 1}/5 巡（牌牆餘 ${left} 張）· 點擊手牌繼續決策`,
      hint: '國標麻將不能只看「向聽數最快」——若走偏到不足 8 番的路線，聽牌也會淪為死手。點選你想切出的牌，立即對比「純速度 vs 湊 8 番效率」！',
      statusPick: '等待切牌決策',
      statusDone: (rank) => rank === 1 ? '🎯 最優 8 番切牌！' : `已切牌 · 位列 8 番推薦第 #${rank}`,
      drawnBanner: (tName, turn) => `第 ${turn + 1} 巡摸進：<strong>${tName}</strong>（下方金框高亮）`,
      thCut: '切牌',
      thBase: '純速度（常規）',
      thRoute: '主力 8 番路線',
      thRouteEff: '路線向聽 & 進張',
      thRisk: '8 番風險判定',
      yourTag: '你的切牌',
      bestTag: '推薦 #1',
      shantenTxt: s => s <= -1 ? '已和牌！' : s === 0 ? '聽牌 (0向聽)' : `${s} 向聽`,
      ukeireTxt: n => `${n} 張進張`,
      riskHigh: '⚠️ 低番陷阱 / 易死手',
      riskMed: '⚠️ 偏離 8 番主線',
      riskSafe: '✓ 穩湊 8 番路線',
      coachTitle: '國標何切教練點評',
      coachBest: (cut, route, rSh, rUk) => `漂亮！切 <strong>${cut}</strong> 是本手最優的 8 番路線決策：直奔【${route}】（${rSh}，${rUk}），兼顧速度又避開低番死手。`,
      coachTrap: (cut, bestCut, bestRoute, gap) => `⚠️ 切 <strong>${cut}</strong> 容易陷入低番死手陷阱！雖常規牌效看似不慢，但主力 8 番路線比最優切法慢了 ${gap} 向聽。推薦改切 <strong>${bestCut}</strong> 推進【${bestRoute}】。`,
      coachAlt: (cut, rank, bestCut, bestRoute) => `切 <strong>${cut}</strong> 排在第 #${rank} 位，仍有一定空間；不過切 <strong>${bestCut}</strong> 推進【${bestRoute}】的 8 番綜合進張效率更高。`,
      intuitionMatch: name => `直覺命中：你預選的【${name}】與引擎首選 8 番路線完全一致！`,
      intuitionShift: (picked, top) => `大局觀提示：你預選了【${picked}】，但當前手牌最快達標 8 番的主線其實是【${top}】。`,
      drawNextBtn: (turn) => `繼續摸下一張 · 體驗第 ${turn + 2}/5 巡 →`,
      simDoneMsg: '已完成 5 巡續摸演練！點擊上方「下一題」或「隨機發牌」繼續打磨大局觀。',
      tenpaiCongrats: '🎉 恭喜！本手已打入 8 番主力路線聽牌（0 向聽）狀態！',
      historyTitle: '本局續摸軌跡',
      openCalcLink: '去 81 番參考表查該番種 →',
      playMcrLink: '去國標實戰牌桌練一局 →'
    },
    en: {
      scenarioLbl: 'Curated Hands:',
      randomBtn: '🎲 Deal Random Multi-Route Hand',
      nextBtn: 'Next Hand →',
      resetBtn: 'Reset Hand',
      intuitionLbl: 'Pick your target 8-pt route first (optional intuition check):',
      handTitle: (turn, left) => turn === 0
        ? `Turn 1 Opening Hand (14 tiles) — Click any tile to discard`
        : `Follow-up Turn ${turn + 1}/5 (${left} tiles in wall) — Click a tile to discard`,
      hint: 'In MCR (8-point minimum), raw speed alone can trap you in a dead 4-point hand. Click your discard to compare Raw Speed vs 8-Point Route Efficiency.',
      statusPick: 'Choose a discard',
      statusDone: (rank) => rank === 1 ? '🎯 Optimal 8-Pt Discard!' : `Discarded · Ranked #${rank} for 8-Pt`,
      drawnBanner: (tName, turn) => `Turn ${turn + 1} draw: <strong>${tName}</strong> (highlighted below)`,
      thCut: 'Discard',
      thBase: 'Raw Speed',
      thRoute: 'Best 8-Pt Route',
      thRouteEff: 'Route Shanten & Ukeire',
      thRisk: '8-Pt Risk Check',
      yourTag: 'Your Cut',
      bestTag: 'Best #1',
      shantenTxt: s => s <= -1 ? 'Winning!' : s === 0 ? 'Tenpai (0-sh)' : `${s}-shanten`,
      ukeireTxt: n => `${n} draws`,
      riskHigh: '⚠️ Low-Fan Dead-Hand Trap',
      riskMed: '⚠️ Off 8-Pt Main Line',
      riskSafe: '✓ Clean 8-Pt Path',
      coachTitle: 'MCR Discard Coach Breakdown',
      coachBest: (cut, route, rSh, rUk) => `Spot on! Discarding <strong>${cut}</strong> is the #1 MCR choice—staying locked on <strong>${route}</strong> (${rSh}, ${rUk}) without drifting into a low-fan dead hand.`,
      coachTrap: (cut, bestCut, bestRoute, gap) => `⚠️ Low-Fan Trap! Cutting <strong>${cut}</strong> may look fast in raw shanten, but it falls ${gap} shanten behind your best 8-point path. Prefer cutting <strong>${bestCut}</strong> toward <strong>${bestRoute}</strong>.`,
      coachAlt: (cut, rank, bestCut, bestRoute) => `Cutting <strong>${cut}</strong> ranks #${rank} and remains playable, but <strong>${bestCut}</strong> gives cleaner 8-point efficiency toward <strong>${bestRoute}</strong>.`,
      intuitionMatch: name => `Route read nailed: your intuition (${name}) matches the engine’s top 8-point target!`,
      intuitionShift: (picked, top) => `Route insight: you picked ${picked}, while the fastest 8-point anchor in this hand is actually ${top}.`,
      drawNextBtn: (turn) => `Draw Next Tile · Turn ${turn + 2}/5 →`,
      simDoneMsg: '5-turn follow-up drill complete! Pick the next scenario or deal a fresh random hand above.',
      tenpaiCongrats: '🎉 Nice! You reached Tenpai (0-shanten) on your 8-point target route!',
      historyTitle: 'Turn-by-Turn Trail',
      openCalcLink: 'Browse MCR 81-Fan Guide →',
      playMcrLink: 'Practice on 4-Player MCR Table →'
    }
  };

  function sortTiles(list) {
    return list.slice().sort((a, b) => Utils.tileOrder(a) - Utils.tileOrder(b));
  }

  function buildRemainingWall(handTiles, discards, seedNum) {
    const used = new Map();
    for (const t of handTiles) used.set(t, (used.get(t) || 0) + 1);
    for (const t of discards) used.set(t, (used.get(t) || 0) + 1);
    const wall = [];
    for (let i = 0; i < Eff.IDX_TO_TILE.length; i++) {
      const id = Eff.IDX_TO_TILE[i];
      const rem = Math.max(0, 4 - (used.get(id) || 0));
      for (let k = 0; k < rem; k++) wall.push(id);
    }
    // Fisher-Yates shuffle
    let x = (seedNum >>> 0) || (Date.now() & 0xffffffff) || 13579;
    for (let i = wall.length - 1; i > 0; i--) {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17; x >>>= 0;
      x ^= x << 5; x >>>= 0;
      const j = x % (i + 1);
      const tmp = wall[i];
      wall[i] = wall[j];
      wall[j] = tmp;
    }
    return wall;
  }

  function generateRandomMultiRouteHand(seed) {
    let x = (seed >>> 0) || ((Date.now() ^ 0x5bf03635) >>> 0) || 987654321;
    const nextRand = () => {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17; x >>>= 0;
      x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    };
    let bestHand = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const deck = [];
      for (let i = 0; i < Eff.IDX_TO_TILE.length; i++) {
        for (let k = 0; k < 4; k++) deck.push(Eff.IDX_TO_TILE[i]);
      }
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
      }
      const hand = sortTiles(deck.slice(0, 14));
      const c34 = Eff.to34(hand);
      const routes = Eff.evaluateRoutes(c34, [], 'mcr', { seatWind: 'z1', roundWind: 'z1' })
        .filter(r => r.id !== 'standard' && r.id !== 'mcrConcealed');
      if (routes.length >= 2 && routes[0].shanten <= 3 && routes[1].shanten <= routes[0].shanten + 1) {
        bestHand = hand;
        break;
      }
      if (!bestHand) bestHand = hand;
    }
    return {
      id: `rand-${seed || Date.now()}`,
      tiles: bestHand,
      seatWind: 'z1',
      roundWind: 'z1',
      tag: { zh: '随机实战多路线发牌', tw: '隨機實戰多路線發牌', en: 'Random Multi-Route Deal' },
      note: null
    };
  }

  function tileHtml(id, lang, extraCls) {
    const name = Utils ? Utils.tileName(id, lang, 'default') : id;
    const face = Art && typeof Art.svg === 'function' ? Art.svg(id) : esc(id);
    return `<span class="tile${extraCls ? ' ' + extraCls : ''}" title="${esc(name)}">${face}</span>`;
  }

  function mount(rootEl, opts) {
    if (!rootEl || !Eff || !Art || !Utils) return null;
    const htmlLang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || '';
    const lang = (opts && opts.lang) || (rootEl.dataset && rootEl.dataset.lang) || (htmlLang.startsWith('en') ? 'en' : htmlLang.includes('Hant') ? 'tw' : 'zh');
    const rootRel = (opts && opts.rootRel) || (rootEl.dataset && rootEl.dataset.rootRel) || (lang === 'zh' ? '../../' : '../../../');
    const C = COPY[lang] || COPY.zh;

    const state = {
      scenarioIdx: 0,
      scenario: SCENARIOS[0],
      hand: sortTiles(SCENARIOS[0].tiles),
      wall: [],
      discards: [],
      turn: 0, // 0..4 (up to 5 turns)
      drawnTile: null,
      intuitionRoute: null,
      chosenTile: null,
      analysis: null,
      history: []
    };

    function loadScenario(sc, seed) {
      state.scenario = sc;
      state.hand = sortTiles(sc.tiles);
      state.discards = [];
      state.wall = buildRemainingWall(state.hand, [], seed || (state.scenarioIdx + 1) * 7919);
      state.turn = 0;
      state.drawnTile = null;
      state.intuitionRoute = null;
      state.chosenTile = null;
      state.analysis = null;
      state.history = [];
      render();
    }

    function visible34Now() {
      return Eff.buildVisible34([], state.discards);
    }

    function pickDiscard(tileIdx) {
      if (state.chosenTile !== null) return;
      const tile = state.hand[tileIdx];
      if (!tile) return;
      const ranked = Eff.analyzeMcrDiscards(state.hand, [], visible34Now(), {
        seatWind: state.scenario.seatWind || 'z1',
        roundWind: state.scenario.roundWind || 'z1'
      });
      state.chosenTile = tile;
      state.analysis = ranked;

      const userRowIdx = ranked.findIndex(r => r.tile === tile);
      const userRow = ranked[userRowIdx];
      state.history.push({
        turn: state.turn + 1,
        drawn: state.drawnTile,
        discard: tile,
        rank: userRowIdx + 1,
        route: userRow && userRow.bestRoute ? userRow.bestRoute.label[lang] : '',
        routeShanten: userRow ? userRow.routeShanten : 0,
        trap: userRow ? userRow.deadHandTrap : false
      });

      // Remove 1 copy of chosen tile for follow-up state (kept visually until Draw Next)
      state.hand.splice(tileIdx, 1);
      state.discards.push(tile);
      render();
    }

    function drawNextTurn() {
      if (state.chosenTile === null || state.turn >= 4 || !state.wall.length) return;
      const next = state.wall.pop();
      state.turn++;
      state.drawnTile = next;
      state.hand = sortTiles(state.hand.concat(next));
      state.chosenTile = null;
      state.analysis = null;
      render();
    }

    function renderComparison() {
      if (!state.analysis || !state.chosenTile) return '';
      const ranked = state.analysis;
      const userIdx = ranked.findIndex(r => r.tile === state.chosenTile);
      const userRow = ranked[userIdx];
      const bestRow = ranked[0];
      if (!userRow || !bestRow) return '';

      // Build display list: Top 3 + User's discard if outside Top 3
      const rows = ranked.slice(0, 3).map((r, i) => ({ item: r, rank: i + 1, isUser: r.tile === state.chosenTile }));
      if (userIdx >= 3) {
        rows.push({ item: userRow, rank: userIdx + 1, isUser: true });
      }

      const routeName = r => (r.bestRoute && r.bestRoute.label ? (r.bestRoute.label[lang] || r.bestRoute.label.zh) : '—');
      const riskBadge = r => {
        if (r.trapLevel === 'high') return `<span class="mj-mcr-trap-badge is-high">${esc(C.riskHigh)}</span>`;
        if (r.trapLevel === 'medium') return `<span class="mj-mcr-trap-badge is-med">${esc(C.riskMed)}</span>`;
        return `<span class="mj-mcr-trap-badge is-safe">${esc(C.riskSafe)}</span>`;
      };

      const trs = rows.map(row => {
        const r = row.item;
        const cutName = Utils.tileName(r.tile, lang, 'default');
        const tags = [];
        if (row.rank === 1) tags.push(`<span class="mj-mcr-mini-tag is-best">${esc(C.bestTag)}</span>`);
        if (row.isUser) tags.push(`<span class="mj-mcr-mini-tag is-user">${esc(C.yourTag)}</span>`);
        return `<tr class="${row.isUser ? 'is-user-row' : ''}${row.rank === 1 ? ' is-best-row' : ''}">
          <td>
            <div class="mj-mcr-eff-cut">
              ${tileHtml(r.tile, lang)}
              <div><strong>#${row.rank} ${esc(cutName)}</strong>${tags.length ? `<div class="mj-mcr-mini-tags">${tags.join('')}</div>` : ''}</div>
            </div>
          </td>
          <td><strong>${esc(C.shantenTxt(r.baseShanten))}</strong><br><small>${esc(C.ukeireTxt(r.baseUkeire))}</small></td>
          <td><strong>${esc(routeName(r))}</strong></td>
          <td><strong>${esc(C.shantenTxt(r.routeShanten))}</strong><br><small>${esc(C.ukeireTxt(r.routeUkeire))}</small></td>
          <td>${riskBadge(r)}</td>
        </tr>`;
      }).join('');

      const cutName = Utils.tileName(userRow.tile, lang, 'default');
      const bestName = Utils.tileName(bestRow.tile, lang, 'default');
      const bestRouteStr = routeName(bestRow);
      let coachHtml = '';
      if (userIdx === 0) {
        coachHtml = C.coachBest(esc(cutName), esc(bestRouteStr), esc(C.shantenTxt(userRow.routeShanten)), esc(C.ukeireTxt(userRow.routeUkeire)));
      } else if (userRow.deadHandTrap) {
        const gap = Math.max(1, userRow.routeShanten - bestRow.routeShanten);
        coachHtml = C.coachTrap(esc(cutName), esc(bestName), esc(bestRouteStr), gap);
      } else {
        coachHtml = C.coachAlt(esc(cutName), userIdx + 1, esc(bestName), esc(bestRouteStr));
      }

      let intuitionNote = '';
      if (state.intuitionRoute && state.turn === 0) {
        const pickedObj = ROUTE_CHOICES.find(rc => rc.id === state.intuitionRoute);
        const pickedLbl = pickedObj ? pickedObj[lang] : state.intuitionRoute;
        const bestId = bestRow.bestRoute ? bestRow.bestRoute.id : '';
        if (bestId === state.intuitionRoute) {
          intuitionNote = `<p class="mj-mcr-eff-intuition is-hit">✓ ${esc(C.intuitionMatch(pickedLbl))}</p>`;
        } else {
          intuitionNote = `<p class="mj-mcr-eff-intuition">💡 ${esc(C.intuitionShift(pickedLbl, bestRouteStr))}</p>`;
        }
      }

      const scenarioNote = state.turn === 0 && state.scenario.note
        ? `<p class="mj-hk-note">${esc(state.scenario.note[lang] || state.scenario.note.zh)}</p>`
        : '';

      const tenpaiBanner = userRow.routeShanten <= 0
        ? `<div class="mj-mcr-eff-tenpai">${esc(C.tenpaiCongrats)}</div>`
        : '';

      const followUpCta = state.turn < 4 && state.wall.length
        ? `<button type="button" class="btn" data-act="draw-next">${esc(C.drawNextBtn(state.turn))}</button>`
        : `<p class="mj-hk-note">${esc(C.simDoneMsg)}</p>`;

      const prefix = lang === 'zh' ? '' : `${lang}/`;
      const guideUrl = `${rootRel}${prefix}mcr-mahjong-81-fans/`;
      const playUrl = `${rootRel}${prefix}play/`;

      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h3 class="mj-tool-res-title">${esc(C.coachTitle)}</h3>
          <span class="mj-tool-badge ${userIdx === 0 ? 'ok' : userRow.deadHandTrap ? 'bad' : 'warn'}">${esc(C.statusDone(userIdx + 1))}</span>
        </div>
        ${tenpaiBanner}
        <div class="mj-mcr-eff-insight">
          <p>${coachHtml}</p>
          ${intuitionNote}
          ${scenarioNote}
        </div>
        <div class="sp-quick-table-wrap">
          <table class="sp-quick-table mj-mcr-eff-table">
            <thead>
              <tr>
                <th>${esc(C.thCut)}</th>
                <th>${esc(C.thBase)}</th>
                <th>${esc(C.thRoute)}</th>
                <th>${esc(C.thRouteEff)}</th>
                <th>${esc(C.thRisk)}</th>
              </tr>
            </thead>
            <tbody>${trs}</tbody>
          </table>
        </div>
        <div class="mj-share-hand-bar">
          ${followUpCta}
          <button type="button" class="mj-tool-chip" data-act="next-sc">${esc(C.nextBtn)}</button>
          <a class="mj-tool-chip" href="${esc(guideUrl)}" style="text-decoration:none">${esc(C.openCalcLink)}</a>
          <a class="mj-tool-chip" href="${esc(playUrl)}" style="text-decoration:none">${esc(C.playMcrLink)}</a>
        </div>
      </div>`;
    }

    function renderHistory() {
      if (!state.history.length) return '';
      const items = state.history.map(h => {
        const dName = Utils.tileName(h.discard, lang, 'default');
        const drawPart = h.drawn ? `+${Utils.tileName(h.drawn, lang, 'default')} → ` : '';
        return `<span class="mj-mcr-hist-pill${h.rank === 1 ? ' is-best' : h.trap ? ' is-trap' : ''}">T${h.turn}: ${esc(drawPart)}−${esc(dName)} (#${h.rank}, ${esc(C.shantenTxt(h.routeShanten))})</span>`;
      }).join('');
      return `<div class="mj-mcr-hist-bar"><strong>${esc(C.historyTitle)}:</strong> ${items}</div>`;
    }

    function render() {
      const scenarioBtns = SCENARIOS.slice(0, 6).map((sc, i) =>
        `<button type="button" class="mj-tool-chip${state.scenario.id === sc.id ? ' active' : ''}" data-act="sc" data-idx="${i}">#${i + 1}</button>`
      ).join('');
      const scenarioBtns2 = SCENARIOS.slice(6).map((sc, i) =>
        `<button type="button" class="mj-tool-chip${state.scenario.id === sc.id ? ' active' : ''}" data-act="sc" data-idx="${i + 6}">#${i + 7}</button>`
      ).join('');

      const intuitionBtns = ROUTE_CHOICES.map(rc =>
        `<button type="button" class="mj-tool-chip${state.intuitionRoute === rc.id ? ' active' : ''}" data-act="intuition" data-rid="${rc.id}">${esc(rc[lang] || rc.zh)}</button>`
      ).join('');

      let drawnMarked = false;
      const handButtons = state.hand.map((id, idx) => {
        const isDrawn = !drawnMarked && state.drawnTile && id === state.drawnTile && state.chosenTile === null;
        if (isDrawn) drawnMarked = true;
        const disabled = state.chosenTile !== null;
        return `<button type="button" class="mj-mcr-eff-tile${isDrawn ? ' is-drawn' : ''}" data-act="cut" data-idx="${idx}"${disabled ? ' disabled' : ''} aria-label="${esc(Utils.tileName(id, lang, 'default'))}">${tileHtml(id, lang)}</button>`;
      }).join('');

      const drawnHtml = state.drawnTile && state.chosenTile === null
        ? `<div class="mj-mcr-drawn-note">${C.drawnBanner(esc(Utils.tileName(state.drawnTile, lang, 'default')), state.turn)}</div>`
        : '';

      const tagText = state.scenario.tag ? (state.scenario.tag[lang] || state.scenario.tag.zh) : '';

      rootEl.innerHTML = `<div class="mj-tool-wrap" data-tool="mcr-eff">
        <div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${esc(C.scenarioLbl)}</span>
            ${scenarioBtns}${scenarioBtns2}
          </div>
          <div class="mj-tool-presets">
            <button type="button" class="mj-tool-chip active" data-act="random">${esc(C.randomBtn)}</button>
            <button type="button" class="mj-tool-chip" data-act="reset">${esc(C.resetBtn)}</button>
          </div>
        </div>

        ${state.turn === 0 && state.chosenTile === null ? `<div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${esc(C.intuitionLbl)}</span>
            ${intuitionBtns}
          </div>
        </div>` : ''}

        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong>${esc(C.handTitle(state.turn, state.wall.length))}</strong>
            <span class="mj-tool-rack-status${state.chosenTile ? ' is-ready' : ''}">${esc(tagText)}</span>
          </div>
          ${drawnHtml}
          <div class="mj-tool-hand mj-mcr-eff-hand">${handButtons}</div>
          <p class="mj-tool-rack-hint">${esc(C.hint)}</p>
        </div>

        ${renderHistory()}
        ${renderComparison()}
      </div>`;
    }

    rootEl.addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'sc') {
        const idx = Number(btn.dataset.idx);
        if (SCENARIOS[idx]) {
          state.scenarioIdx = idx;
          loadScenario(SCENARIOS[idx]);
        }
      } else if (act === 'random') {
        const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
        const sc = generateRandomMultiRouteHand(seed);
        loadScenario(sc, seed);
      } else if (act === 'next-sc') {
        state.scenarioIdx = (state.scenarioIdx + 1) % SCENARIOS.length;
        loadScenario(SCENARIOS[state.scenarioIdx]);
      } else if (act === 'reset') {
        loadScenario(state.scenario);
      } else if (act === 'intuition') {
        const rid = btn.dataset.rid;
        state.intuitionRoute = state.intuitionRoute === rid ? null : rid;
        render();
      } else if (act === 'cut') {
        pickDiscard(Number(btn.dataset.idx));
      } else if (act === 'draw-next') {
        drawNextTurn();
      }
    });

    loadScenario(SCENARIOS[0]);
    return { state, render, pickDiscard, drawNextTurn, loadScenario };
  }

  const api = { mount, SCENARIOS, ROUTE_CHOICES, generateRandomMultiRouteHand };
  global.MahjongMCREfficiencyTool = api;
  if (isNode) module.exports = api;

  if (!isNode && typeof document !== 'undefined') {
    const boot = () => {
      const el = document.getElementById('toolRoot');
      if (el && el.dataset && el.dataset.tool === 'mcr-eff') mount(el, { lang: el.dataset.lang, rootRel: el.dataset.rootRel });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
