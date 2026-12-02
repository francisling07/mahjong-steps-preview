/* Daily 5-Puzzle Interactive UI (WWYD Discard Efficiency + Target-Route + HK/MCR/SC Scoring).
   Pure vanilla HTML/JS, full zh / tw / en localization, zero external dependencies. */
(function (g) {
  'use strict';

  const D = g.MahjongDailyPuzzle;
  const art = g.MahjongTileArt;
  const Utils = g.MahjongUtils || null;
  const Sound = g.MahjongSound || null;
  const Vault = g.MahjongVault || null;

  const L = {
    zh: {
      eyebrow: 'DAILY 5 MAHJONG PUZZLES',
      title: '每日 5 题：何切 & 算番快练',
      sub: '全球同日同一批确定性 5 题（3 题何切牌效 + 2 题实战算番），1 分钟热身牌感。',
      back: '← 返回首页',
      tabDaily: '今日 5 题',
      tabPractice: '自由刷题（随机 5 题）',
      streak: '连续打卡 {n} 天',
      progress: '第 {cur} / {total} 题',
      seedTag: '题库编号',
      badges: {
        eff0: '何切 · 听牌效率',
        eff1: '何切 · 一向听进张',
        route: '何切 · 港麻三番路线',
        hk: '算番 · 香港麻将（3 番起胡）',
        mcr: '算番 · 国标 MCR（8 分起和）',
        sc: '算番 · 四川血战到底'
      },
      prompts: {
        eff0: '打出哪一张能进入「进张最宽」的听牌状态？点击下方任意手牌作答。',
        eff1: '现在 1 向听：打出哪一张能获得最多的有效进张（最快听牌）？',
        route: '香港麻将 3 番起胡：沿着「{route}」路线推进，你会先打哪一张？',
        hk: '按香港麻将（无花、3 番起胡、10 番封顶）计算，这手牌合计几番？',
        mcr: '按中国国标麻将 MCR（8 分起和、不含花牌）计算，这手牌合计几分？',
        sc: '按四川血战到底（平胡 0 番 / 大对子 1 番 / 清一色·七对 2 番，每根 +1 番，3 番封顶）计算，这手牌几番？'
      },
      ctx: {
        roundEast: '东圈',
        seatWinds: ['门风东', '门风南', '门风西', '门风北'],
        selfDraw: '自摸',
        discardWin: '点炮胡',
        concealed: '门前清（无明副露）',
        exposed: '有明副露',
        missingSuit: '定缺：{suit}',
        visibleDiscards: '桌面已见弃牌（影响余张）',
        meldsLabel: '已公开副露',
        handLabel: '你的手牌'
      },
      suits: { m: '万子', p: '筒子', s: '条子' },
      statusBest: '最佳答案！',
      statusOk: '未退向听（次优选择）',
      statusMiss: '有更优解',
      scoreRight: '算番准确！',
      scoreWrong: '算差了一点，看拆解：',
      bestCut: '最优切牌',
      yourCut: '你的选择',
      shantenTenpai: '听牌（0 向听）',
      shantenN: '{n} 向听',
      ukeireLabel: '有效进张 {n} 张',
      improvingTiles: '有效进张牌面',
      topOptions: '前 3 候选切牌对比',
      breakdownTitle: '牌型拆解与番种明细',
      nextBtn: '下一题 →',
      finishBtn: '查看今日战绩 →',
      summaryTitleDaily: '今日 5 题完成！',
      summaryTitlePractice: '自由练习 5 题完成！',
      summaryScore: '最佳答对 {score} / {total}',
      summarySub: '🟩 最佳 · 🟨 未退向听 · 🟥 失误（点击下方题号可随时复盘）',
      copyBtn: '一键复制战绩卡片',
      copiedBtn: '✓ 已复制战绩卡片！',
      practiceAgain: '再来 5 题（随机练习）→',
      backToDaily: '返回今日 5 题',
      playTableBtn: '趁热打一局实战牌桌 →',
      vaultReward: '每日打卡奖励：+{stars} 星火{tickets}',
      vaultTicketBonus: '（已自动兑换 +{n} 张盲盒券！）',
      openVault: '去藏宝阁开盲盒 →',
      reviewLabel: '复盘单题',
      hkFans: {
        allSequences: '平胡', allTriplets: '对对胡', allHonors: '字一色',
        fullFlush: '清一色', halfFlush: '混一色', dragon: '三元牌',
        seatWind: '门风', roundWind: '圈风', concealed: '门清',
        selfDraw: '自摸', sevenPairs: '七对子', orphans: '十三幺'
      },
      scBases: { ordinary: '平胡（0 番 / 1 分）', allTriplets: '大对子（1 番 / 2 分）', fullFlush: '清一色（2 番 / 4 分）', sevenPairs: '七对（2 番 / 4 分）' },
      scRoots: '带 {n} 根（每根 ×2）',
      scCapped: '已达 3 番封顶（8 分）',
      hkUnderMin: '合计仅 {n} 番，未满香港麻将 3 番起胡门槛。',
      mcrUnderMin: '合计仅 {n} 分，未满国标麻将 8 分起和门槛。',
      unitFaan: '番',
      unitPts: '分'
    },
    tw: {
      eyebrow: 'DAILY 5 MAHJONG PUZZLES',
      title: '每日 5 題：何切 & 算番快練',
      sub: '全球同日同一批確定性 5 題（3 題何切牌效 + 2 題實戰算番），1 分鐘熱身牌感。',
      back: '← 返回首頁',
      tabDaily: '今日 5 題',
      tabPractice: '自由刷題（隨機 5 題）',
      streak: '連續打卡 {n} 天',
      progress: '第 {cur} / {total} 題',
      seedTag: '題庫編號',
      badges: {
        eff0: '何切 · 聽牌效率',
        eff1: '何切 · 一向聽進張',
        route: '何切 · 港麻三番路線',
        hk: '算番 · 香港麻雀（3 番起胡）',
        mcr: '算番 · 國標 MCR（8 分起和）',
        sc: '算番 · 四川血戰到底'
      },
      prompts: {
        eff0: '打出哪一張能進入「進張最寬」的聽牌狀態？點擊下方任意手牌作答。',
        eff1: '現在 1 向聽：打出哪一張能獲得最多的有效進張（最快聽牌）？',
        route: '香港麻雀 3 番起胡：沿著「{route}」路線推進，你會先打哪一張？',
        hk: '按香港麻雀（無花、3 番起胡、10 番封頂）計算，這手牌合計幾番？',
        mcr: '按中國國標麻將 MCR（8 分起和、不含花牌）計算，這手牌合計幾分？',
        sc: '按四川血戰到底（平胡 0 番 / 大對子 1 番 / 清一色·七對 2 番，每根 +1 番，3 番封頂）計算，這手牌幾番？'
      },
      ctx: {
        roundEast: '東圈',
        seatWinds: ['門風東', '門風南', '門風西', '門風北'],
        selfDraw: '自摸',
        discardWin: '放銃胡',
        concealed: '門前清（無明副露）',
        exposed: '有明副露',
        missingSuit: '定缺：{suit}',
        visibleDiscards: '桌面已見棄牌（影響餘張）',
        meldsLabel: '已公開副露',
        handLabel: '你的手牌'
      },
      suits: { m: '萬子', p: '筒子', s: '索子' },
      statusBest: '最佳答案！',
      statusOk: '未退向聽（次優選擇）',
      statusMiss: '有更優解',
      scoreRight: '算番準確！',
      scoreWrong: '算差了一點，看拆解：',
      bestCut: '最優切牌',
      yourCut: '你的選擇',
      shantenTenpai: '聽牌（0 向聽）',
      shantenN: '{n} 向聽',
      ukeireLabel: '有效進張 {n} 張',
      improvingTiles: '有效進張牌面',
      topOptions: '前 3 候選切牌對比',
      breakdownTitle: '牌型拆解與番種明細',
      nextBtn: '下一題 →',
      finishBtn: '查看今日戰績 →',
      summaryTitleDaily: '今日 5 題完成！',
      summaryTitlePractice: '自由練習 5 題完成！',
      summaryScore: '最佳答對 {score} / {total}',
      summarySub: '🟩 最佳 · 🟨 未退向聽 · 🟥 失誤（點擊下方題號可隨時復盤）',
      copyBtn: '一鍵複製戰績卡片',
      copiedBtn: '✓ 已複製戰績卡片！',
      practiceAgain: '再來 5 題（隨機練習）→',
      backToDaily: '返回今日 5 題',
      playTableBtn: '趁熱打一局實戰牌桌 →',
      vaultReward: '每日打卡獎勵：+{stars} 星火{tickets}',
      vaultTicketBonus: '（已自動兌換 +{n} 張盲盒券！）',
      openVault: '去藏寶閣開盲盒 →',
      reviewLabel: '復盤單題',
      hkFans: {
        allSequences: '平胡', allTriplets: '對對胡', allHonors: '字一色',
        fullFlush: '清一色', halfFlush: '混一色', dragon: '三元牌',
        seatWind: '門風', roundWind: '圈風', concealed: '門清',
        selfDraw: '自摸', sevenPairs: '七對子', orphans: '十三么'
      },
      scBases: { ordinary: '平胡（0 番 / 1 分）', allTriplets: '大對子（1 番 / 2 分）', fullFlush: '清一色（2 番 / 4 分）', sevenPairs: '七對（2 番 / 4 分）' },
      scRoots: '帶 {n} 根（每根 ×2）',
      scCapped: '已達 3 番封頂（8 分）',
      hkUnderMin: '合計僅 {n} 番，未滿香港麻雀 3 番起胡門檻。',
      mcrUnderMin: '合計僅 {n} 分，未滿國標麻將 8 分起和門檻。',
      unitFaan: '番',
      unitPts: '分'
    },
    en: {
      eyebrow: 'DAILY 5 MAHJONG PUZZLES',
      title: 'Daily 5: WWYD & Scoring Trainer',
      sub: 'Same deterministic 5 puzzles worldwide each day (3 discard efficiency + 2 real-engine scoring). 2-minute daily warmup.',
      back: '← Back home',
      tabDaily: 'Today’s 5',
      tabPractice: 'Practice Mode (Random 5)',
      streak: '{n}-day streak',
      progress: 'Puzzle {cur} / {total}',
      seedTag: 'Seed',
      badges: {
        eff0: 'WWYD · Tenpai Width',
        eff1: 'WWYD · 1-Shanten Ukeire',
        route: 'WWYD · HK 3-Faan Route',
        hk: 'Scoring · Hong Kong (3-Faan Min)',
        mcr: 'Scoring · Chinese Official MCR (8-Pt Min)',
        sc: 'Scoring · Sichuan Blood Battle'
      },
      prompts: {
        eff0: 'Which discard puts this hand into the widest Tenpai (most winning draws)? Tap any tile below.',
        eff1: 'You are 1-shanten. Which discard maximizes your improving draws (Ukeire) toward Tenpai?',
        route: 'Hong Kong 3-faan minimum: following the "{route}" route, which tile should you discard?',
        hk: 'Under Hong Kong rules (no flowers, 3-faan min, 10-faan cap), what does this winning hand score?',
        mcr: 'Under Chinese Official MCR (8-point min, excluding flowers), what does this hand score?',
        sc: 'Under Sichuan Blood Battle (Ordinary 0 / Triplets 1 / Flush or 7 Pairs 2, +1 per Root, 3-fan cap), what is this hand’s fan?'
      },
      ctx: {
        roundEast: 'East Round',
        seatWinds: ['Seat: East', 'Seat: South', 'Seat: West', 'Seat: North'],
        selfDraw: 'Self-Draw',
        discardWin: 'Discard Win',
        concealed: 'Concealed (no melds)',
        exposed: 'Exposed meld(s)',
        missingSuit: 'Missing suit: {suit}',
        visibleDiscards: 'Visible table discards (affect remaining outs)',
        meldsLabel: 'Exposed melds',
        handLabel: 'Your hand'
      },
      suits: { m: 'Characters', p: 'Dots', s: 'Bamboo' },
      statusBest: 'Optimal answer!',
      statusOk: 'Kept shanten (suboptimal outs)',
      statusMiss: 'There is a stronger move',
      scoreRight: 'Spot-on scoring!',
      scoreWrong: 'Close — check the breakdown:',
      bestCut: 'Best discard',
      yourCut: 'Your pick',
      shantenTenpai: 'Tenpai (0-shanten)',
      shantenN: '{n}-shanten',
      ukeireLabel: '{n} improving draws',
      improvingTiles: 'Improving tiles',
      topOptions: 'Top 3 discard candidates',
      breakdownTitle: 'Hand decomposition & scoring breakdown',
      nextBtn: 'Next puzzle →',
      finishBtn: 'See today’s result →',
      summaryTitleDaily: 'Daily 5 Complete!',
      summaryTitlePractice: 'Practice Pack Complete!',
      summaryScore: 'Optimal: {score} / {total}',
      summarySub: '🟩 Optimal · 🟨 Kept shanten · 🟥 Miss (tap any puzzle # below to review)',
      copyBtn: 'Copy Shareable Result',
      copiedBtn: '✓ Result Copied!',
      practiceAgain: 'New 5-Puzzle Practice →',
      backToDaily: 'Back to Today’s 5',
      playTableBtn: 'Play a Live Hand Now →',
      vaultReward: 'Daily completion bonus: +{stars} stars{tickets}',
      vaultTicketBonus: ' (+{n} free blind-box ticket unlocked!)',
      openVault: 'Open Blind Box Vault →',
      reviewLabel: 'Review puzzle',
      hkFans: {
        allSequences: 'All Sequences', allTriplets: 'All Triplets', allHonors: 'All Honors',
        fullFlush: 'Full Flush', halfFlush: 'Half Flush', dragon: 'Dragon Pung',
        seatWind: 'Seat Wind', roundWind: 'Round Wind', concealed: 'Concealed',
        selfDraw: 'Self-Draw', sevenPairs: 'Seven Pairs', orphans: 'Thirteen Orphans'
      },
      scBases: { ordinary: 'Ordinary (0 fan / 1 pt)', allTriplets: 'All Triplets (1 fan / 2 pts)', fullFlush: 'Full Flush (2 fan / 4 pts)', sevenPairs: 'Seven Pairs (2 fan / 4 pts)' },
      scRoots: '{n} Root(s) (×2 each)',
      scCapped: 'Capped at 3 fan (8 pts)',
      hkUnderMin: 'Total is {n} faan — below Hong Kong’s 3-faan minimum.',
      mcrUnderMin: 'Total is {n} pts — below MCR’s 8-point minimum.',
      unitFaan: ' faan',
      unitPts: ' pts'
    }
  };

  let lang = 'zh';
  let pack = null;
  let index = 0;
  let answers = [];
  let grades = [];
  let showSummary = false;
  let copied = false;
  let copyTimer = null;
  let dailyVaultReward = null;
  let onAsyncUpdate = null;

  const c = () => L[lang] || L.zh;
  const esc = Utils
    ? Utils.esc
    : x => String(x ?? '').replace(/[&<>"']/g, y => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[y]));

  function tileName(id) {
    if (Utils) return Utils.tileName(id, lang, 'short');
    return id;
  }

  function tileHtml(id) {
    return `<span class="tile" role="img" aria-label="${esc(tileName(id))}">${art.svg(id)}</span>`;
  }

  function clearCopyTimer() {
    if (copyTimer !== null && typeof g.clearTimeout === 'function') g.clearTimeout(copyTimer);
    copyTimer = null;
  }

  function loadDaily(dateKey) {
    const key = D.isValidDateKey(dateKey) ? dateKey : D.getTodayKey();
    pack = D.generateDailyPack(key);
    const saved = D.getDailyRecord(key);
    if (saved && saved.record && Array.isArray(saved.record.answers) && saved.record.answers.length === pack.puzzles.length) {
      answers = saved.record.answers.slice();
      grades = pack.puzzles.map((p, i) => D.gradeAnswer(p, answers[i]));
      index = 0;
      showSummary = true;
    } else {
      answers = Array(pack.puzzles.length).fill(null);
      grades = Array(pack.puzzles.length).fill(null);
      index = 0;
      showSummary = false;
    }
    copied = false;
    dailyVaultReward = null;
  }

  function loadPractice(seed) {
    pack = D.generatePracticePack(seed);
    answers = Array(pack.puzzles.length).fill(null);
    grades = Array(pack.puzzles.length).fill(null);
    index = 0;
    showSummary = false;
    copied = false;
    dailyVaultReward = null;
  }

  function ensurePack() {
    if (!pack && D) loadDaily();
  }

  function badgeFor(p) {
    if (p.kind === 'discard-efficiency') return p.targetShanten === 0 ? c().badges.eff0 : c().badges.eff1;
    if (p.kind === 'discard-route') return c().badges.route;
    if (p.kind === 'score-hk') return c().badges.hk;
    if (p.kind === 'score-mcr') return c().badges.mcr;
    return c().badges.sc;
  }

  function promptFor(p) {
    if (p.kind === 'discard-efficiency') return p.targetShanten === 0 ? c().prompts.eff0 : c().prompts.eff1;
    if (p.kind === 'discard-route') {
      const routeName = p.targetRoute?.label?.[lang] || p.targetRoute?.label?.zh || '';
      return c().prompts.route.replace('{route}', routeName);
    }
    if (p.kind === 'score-hk') return c().prompts.hk;
    if (p.kind === 'score-mcr') return c().prompts.mcr;
    return c().prompts.sc;
  }

  function shantenText(sh) {
    return sh <= 0 ? c().shantenTenpai : c().shantenN.replace('{n}', String(sh));
  }

  function contextChipsHtml(p) {
    const chips = [];
    if (p.kind === 'score-sc') {
      chips.push(c().ctx.missingSuit.replace('{suit}', c().suits[p.missingSuit] || p.missingSuit));
      chips.push(p.source === 'selfDraw' ? c().ctx.selfDraw : c().ctx.discardWin);
    } else if (p.kind === 'score-hk' || p.kind === 'score-mcr') {
      chips.push(c().ctx.roundEast);
      chips.push(c().ctx.seatWinds[p.seat || 0] || c().ctx.seatWinds[0]);
      chips.push(p.source === 'selfDraw' ? c().ctx.selfDraw : c().ctx.discardWin);
      chips.push(p.melds && p.melds.length ? c().ctx.exposed : c().ctx.concealed);
    } else if (p.kind === 'discard-route') {
      chips.push(c().ctx.roundEast);
      chips.push(c().ctx.seatWinds[0]);
      const rName = p.targetRoute?.label?.[lang] || p.targetRoute?.label?.zh || '';
      if (rName) chips.push(rName);
    } else {
      chips.push(c().ctx.roundEast);
      chips.push(c().ctx.concealed);
    }
    return `<div class="dp-chips">${chips.map(x => `<span class="dp-chip">${esc(x)}</span>`).join('')}</div>`;
  }

  function groupedHandHtml(p) {
    const meldsHtml = (p.melds || []).map(m =>
      `<span class="dp-group is-exposed">${m.tiles.map(t => tileHtml(t)).join('')}</span>`
    ).join('');
    if (p.layout && Array.isArray(p.layout.groups)) {
      const concealedGroups = p.layout.groups.slice((p.melds || []).length);
      const groupsHtml = concealedGroups.map(grp =>
        `<span class="dp-group">${grp.tiles.map(t => tileHtml(t)).join('')}</span>`
      ).join('');
      const pairHtml = p.layout.pair
        ? `<span class="dp-group is-pair">${tileHtml(p.layout.pair)}${tileHtml(p.layout.pair)}</span>`
        : '';
      return `<div class="dp-grouped-hand">${meldsHtml}${groupsHtml}${pairHtml}</div>`;
    }
    // Seven pairs or fallback
    const sorted = p.hand.slice();
    const isSeven = !p.melds?.length && sorted.length === 14 && sorted.every((t, i) => i % 2 === 1 || sorted[i + 1] === t);
    if (isSeven) {
      let pairs = '';
      for (let i = 0; i < 14; i += 2) {
        pairs += `<span class="dp-group is-pair">${tileHtml(sorted[i])}${tileHtml(sorted[i + 1])}</span>`;
      }
      return `<div class="dp-grouped-hand">${pairs}</div>`;
    }
    return `<div class="dp-grouped-hand">${meldsHtml}<span class="dp-group">${sorted.map(t => tileHtml(t)).join('')}</span></div>`;
  }

  function discardFeedbackHtml(p, grade) {
    const statusCls = grade.status === 'best' ? 'is-best' : grade.status === 'ok' ? 'is-ok' : 'is-miss';
    const headText = grade.status === 'best' ? c().statusBest : grade.status === 'ok' ? c().statusOk : c().statusMiss;
    const bestEntry = p.ranked[0];
    const bestLabel = p.bestTiles.map(tileName).join(lang === 'en' ? ' / ' : ' / ');
    const top3 = p.ranked.slice(0, 3);

    const outsHtml = bestEntry.ukeireTiles.slice(0, 10).map(u =>
      `<span class="dp-out-chip">${tileHtml(u.tile)}<small>×${u.remaining}</small></span>`
    ).join('');

    const tableRows = top3.map((opt, idx) => {
      const isUser = opt.tile === grade.chosen;
      const isBest = p.bestTiles.includes(opt.tile);
      return `<div class="dp-rank-row${isBest ? ' is-best' : ''}${isUser ? ' is-user' : ''}">
        <span class="dp-rank-num">#${idx + 1}</span>
        <span class="dp-rank-tile">${tileHtml(opt.tile)} <strong>${esc(tileName(opt.tile))}</strong>${isUser ? ` <em>(${esc(c().yourCut)})</em>` : ''}</span>
        <span class="dp-rank-meta">${esc(shantenText(opt.shanten))} · <b>${esc(c().ukeireLabel.replace('{n}', String(opt.ukeire)))}</b></span>
      </div>`;
    }).join('');

    return `<div class="dp-feedback ${statusCls}" role="status">
      <div class="dp-fb-head">
        <strong>${D.statusEmoji(grade.status)} ${esc(headText)}</strong>
        <span>${esc(c().bestCut)}: <b>${esc(bestLabel)}</b> (${esc(shantenText(p.bestShanten))} · ${esc(c().ukeireLabel.replace('{n}', String(p.bestUkeire)))})</span>
      </div>
      ${outsHtml ? `<div class="dp-outs-block"><div class="dp-sublabel">${esc(c().improvingTiles)}</div><div class="dp-outs-list">${outsHtml}</div></div>` : ''}
      <div class="dp-ranks-block">
        <div class="dp-sublabel">${esc(c().topOptions)}</div>
        ${tableRows}
      </div>
    </div>`;
  }

  function scoreFeedbackHtml(p, grade) {
    const statusCls = grade.status === 'best' ? 'is-best' : 'is-miss';
    const headText = grade.status === 'best' ? c().scoreRight : c().scoreWrong;
    let itemsHtml = '';
    let noteHtml = '';

    if (p.kind === 'score-hk') {
      itemsHtml = (p.breakdown || []).map(x =>
        `<span class="dp-fan-pill">${esc(c().hkFans[x.id] || x.id)} <b>+${x.fan}${c().unitFaan}</b></span>`
      ).join('');
      if (!p.legal) {
        noteHtml = `<p class="dp-under-note">${esc(c().hkUnderMin.replace('{n}', String(p.rawFan)))}</p>`;
      }
    } else if (p.kind === 'score-mcr') {
      itemsHtml = (p.breakdown || []).map(x =>
        `<span class="dp-fan-pill">${esc(x.name?.[lang] || x.no)} <b>+${x.fan}${c().unitPts}</b></span>`
      ).join('');
      if (!p.legal) {
        noteHtml = `<p class="dp-under-note">${esc(c().mcrUnderMin.replace('{n}', String(p.baseFan)))}</p>`;
      }
    } else if (p.kind === 'score-sc') {
      const pills = [`<span class="dp-fan-pill">${esc(c().scBases[p.scBase] || p.scBase)}</span>`];
      if (p.roots > 0) pills.push(`<span class="dp-fan-pill">${esc(c().scRoots.replace('{n}', String(p.roots)))}</span>`);
      if (p.capped) pills.push(`<span class="dp-fan-pill">${esc(c().scCapped)}</span>`);
      itemsHtml = pills.join('');
    }

    return `<div class="dp-feedback ${statusCls}" role="status">
      <div class="dp-fb-head">
        <strong>${D.statusEmoji(grade.status)} ${esc(headText)}</strong>
      </div>
      <div class="dp-sublabel">${esc(c().breakdownTitle)}</div>
      ${groupedHandHtml(p)}
      <div class="dp-fan-pills">${itemsHtml}</div>
      ${noteHtml}
    </div>`;
  }

  function renderPuzzleView() {
    const p = pack.puzzles[index];
    const answered = answers[index] !== null;
    const grade = grades[index];
    const isDiscard = p.kind === 'discard-efficiency' || p.kind === 'discard-route';
    const allDone = answers.every(a => a !== null);

    const meldsSection = p.melds && p.melds.length
      ? `<div class="dp-melds"><div class="dp-sublabel">${esc(c().ctx.meldsLabel)}</div><div class="dp-melds-row">${p.melds.map(m => `<span class="dp-group is-exposed">${m.tiles.map(t => tileHtml(t)).join('')}</span>`).join('')}</div></div>`
      : '';

    const visibleSection = p.visibleDiscards && p.visibleDiscards.length
      ? `<div class="dp-visible"><div class="dp-sublabel">${esc(c().ctx.visibleDiscards)}</div><div class="dp-visible-row">${p.visibleDiscards.map(t => tileHtml(t)).join('')}</div></div>`
      : '';

    let interactionHtml = '';
    if (isDiscard) {
      interactionHtml = `<div class="dp-hand-label">${esc(c().ctx.handLabel)}</div>
        <div class="dp-hand-rack" role="group" aria-label="${esc(c().ctx.handLabel)}">
          ${p.hand.map((t, i) => {
            const isPicked = answered && grade && grade.chosen === t;
            const isBest = answered && p.bestTiles.includes(t);
            const cls = [
              'dp-tile-btn',
              isBest ? 'is-best' : '',
              isPicked && !isBest ? (grade.status === 'ok' ? 'is-ok' : 'is-miss') : '',
              answered ? 'is-locked' : ''
            ].filter(Boolean).join(' ');
            return `<button type="button" class="${cls}" data-daily-pick="${t}" data-daily-idx="${i}"${answered ? ' disabled' : ''} aria-label="${esc(tileName(t))}">${tileHtml(t)}</button>`;
          }).join('')}
        </div>`;
    } else {
      interactionHtml = `${meldsSection}
        <div class="dp-hand-label">${esc(c().ctx.handLabel)}</div>
        <div class="dp-hand-static">${p.hand.map(t => tileHtml(t)).join('')}</div>
        <div class="dp-choices" role="group">
          ${p.choices.map(ch => {
            const isPicked = answered && String(answers[index]) === ch.id;
            const isCorrect = answered && ch.id === p.correctId;
            const cls = [
              'dp-choice-btn',
              isCorrect ? 'is-best' : '',
              isPicked && !isCorrect ? 'is-miss' : ''
            ].filter(Boolean).join(' ');
            return `<button type="button" class="${cls}" data-daily-choice="${esc(ch.id)}"${answered ? ' disabled' : ''}>${esc(ch.label[lang] || ch.label.zh)}</button>`;
          }).join('')}
        </div>`;
    }

    const fbHtml = answered && grade
      ? (isDiscard ? discardFeedbackHtml(p, grade) : scoreFeedbackHtml(p, grade))
      : '';

    const navNextHtml = answered
      ? `<div class="dp-next-row">
          ${index < pack.puzzles.length - 1
            ? `<button type="button" class="btn" data-daily-next>${esc(c().nextBtn)}</button>`
            : `<button type="button" class="btn" data-daily-summary>${esc(c().finishBtn)}</button>`}
          ${allDone && index < pack.puzzles.length - 1
            ? `<button type="button" class="btn alt" data-daily-summary>${esc(c().finishBtn)}</button>`
            : ''}
        </div>`
      : '';

    return `<section class="dp-card">
      <div class="dp-card-head">
        <span class="dp-badge">${esc(badgeFor(p))}</span>
        <span class="dp-step">${esc(c().progress.replace('{cur}', String(index + 1)).replace('{total}', String(pack.puzzles.length)))}</span>
      </div>
      <p class="dp-prompt">${esc(promptFor(p))}</p>
      ${contextChipsHtml(p)}
      ${visibleSection}
      ${interactionHtml}
      ${fbHtml}
      ${navNextHtml}
    </section>`;
  }

  function renderSummaryView() {
    const score = grades.filter(gItem => gItem && gItem.status === 'best').length;
    const total = pack.puzzles.length;
    const saved = pack.dateKey ? D.getDailyRecord(pack.dateKey) : D.getDailyRecord(D.getTodayKey());
    const streak = saved ? saved.streak : 0;
    const shareText = D.formatShareText(pack, grades, streak, lang);
    const title = pack.mode === 'daily' ? c().summaryTitleDaily : c().summaryTitlePractice;

    const rewardHtml = dailyVaultReward && dailyVaultReward.awarded
      ? `<div class="dp-vault-bonus" role="status">
          <span>✦ ${esc(c().vaultReward
            .replace('{stars}', String(dailyVaultReward.starsEarned))
            .replace('{tickets}', dailyVaultReward.ticketsEarned > 0 ? c().vaultTicketBonus.replace('{n}', String(dailyVaultReward.ticketsEarned)) : ''))}</span>
          <button type="button" class="btn alt" data-daily-vault>${esc(c().openVault)}</button>
        </div>`
      : '';

    return `<section class="dp-card dp-summary">
      <div class="dp-summary-score">${esc(c().summaryScore.replace('{score}', String(score)).replace('{total}', String(total)))}</div>
      <h2>${esc(title)}</h2>
      <div class="dp-emoji-grid" aria-label="Score grid">${grades.map(gItem => D.statusEmoji(gItem?.status)).join(' ')}</div>
      <p class="dp-summary-sub">${esc(c().summarySub)}</p>
      ${rewardHtml}
      <pre class="dp-share-preview">${esc(shareText)}</pre>
      <div class="dp-summary-actions">
        <button type="button" class="btn" data-daily-copy>${esc(copied ? c().copiedBtn : c().copyBtn)}</button>
        <button type="button" class="btn alt" data-daily-practice>${esc(c().practiceAgain)}</button>
        ${pack.mode === 'practice' ? `<button type="button" class="btn alt" data-daily-today>${esc(c().backToDaily)}</button>` : ''}
        <button type="button" class="btn alt" data-daily-play>${esc(c().playTableBtn)}</button>
      </div>
      <div class="dp-review-bar">
        <span>${esc(c().reviewLabel)}:</span>
        ${pack.puzzles.map((p, i) => `<button type="button" class="dp-jump-btn" data-daily-jump="${i}">#${i + 1} ${D.statusEmoji(grades[i]?.status)}</button>`).join('')}
      </div>
    </section>`;
  }

  function html() {
    ensurePack();
    const rec = D.getDailyRecord(pack.dateKey || D.getTodayKey());
    const streak = rec ? rec.streak : 0;
    const tagText = pack.mode === 'daily' ? `#${pack.dateKey}` : `${c().seedTag} #${pack.seed}`;

    const dots = pack.puzzles.map((p, i) => {
      const gItem = grades[i];
      const st = gItem ? gItem.status : 'pending';
      const isCur = !showSummary && i === index;
      const canJump = showSummary || gItem !== null;
      return `<button type="button" class="dp-dot is-${st}${isCur ? ' is-cur' : ''}" data-daily-jump="${i}"${canJump ? '' : ' disabled'}>${i + 1}</button>`;
    }).join('');

    return `<div class="workspace dp-page">
      <button type="button" class="back" data-daily-back>${esc(c().back)}</button>
      <div class="dp-head">
        <div>
          <div class="eyebrow">${esc(c().eyebrow)} · ${esc(tagText)}</div>
          <h1>${esc(c().title)}</h1>
          <p class="sub">${esc(c().sub)}</p>
        </div>
        ${streak > 0 ? `<div class="dp-streak-pill">🔥 ${esc(c().streak.replace('{n}', String(streak)))}</div>` : ''}
      </div>
      <div class="dp-toolbar">
        <div class="dp-mode-tabs">
          <button type="button" class="pg-tab${pack.mode === 'daily' ? ' active' : ''}" data-daily-today aria-pressed="${pack.mode === 'daily'}">${esc(c().tabDaily)}</button>
          <button type="button" class="pg-tab${pack.mode === 'practice' ? ' active' : ''}" data-daily-practice aria-pressed="${pack.mode === 'practice'}">${esc(c().tabPractice)}</button>
        </div>
        <div class="dp-dots" aria-label="Progress">${dots}</div>
      </div>
      ${showSummary ? renderSummaryView() : renderPuzzleView()}
    </div>`;
  }

  function copyShareText() {
    const saved = pack.dateKey ? D.getDailyRecord(pack.dateKey) : D.getDailyRecord(D.getTodayKey());
    const text = D.formatShareText(pack, grades, saved ? saved.streak : 0, lang);
    try {
      if (g.navigator && g.navigator.clipboard && typeof g.navigator.clipboard.writeText === 'function') {
        g.navigator.clipboard.writeText(text).catch(() => {});
      } else if (g.document && typeof g.document.createElement === 'function' && g.document.body) {
        const ta = g.document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        g.document.body.appendChild(ta);
        ta.select();
        try { g.document.execCommand('copy'); } catch (_) {}
        g.document.body.removeChild(ta);
      }
    } catch (_) {}
    copied = true;
    clearCopyTimer();
    if (typeof g.setTimeout === 'function') {
      copyTimer = g.setTimeout(() => {
        copyTimer = null;
        copied = false;
        if (typeof onAsyncUpdate === 'function') onAsyncUpdate();
      }, 2200);
    }
    return text;
  }

  function finalizeIfComplete() {
    if (!pack || !answers.every(a => a !== null)) return;
    if (pack.mode === 'daily' && pack.dateKey) {
      const score = grades.filter(x => x && x.status === 'best').length;
      D.recordDailyCompletion(pack.dateKey, answers, grades);
      if (Vault && typeof Vault.recordDailyComplete === 'function') {
        const rw = Vault.recordDailyComplete(pack.dateKey, score, pack.puzzles.length);
        if (rw && rw.awarded) dailyVaultReward = rw;
      }
    }
  }

  function dispatch(el) {
    ensurePack();
    const d = el && el.dataset ? el.dataset : {};
    if (d.dailyBack !== undefined) return 'back';
    if (d.dailyPlay !== undefined) return 'play';
    if (d.dailyVault !== undefined) return 'vault';
    if (d.dailyToday !== undefined) { loadDaily(); return 'view'; }
    if (d.dailyPractice !== undefined) { loadPractice(); return 'view'; }
    if (d.dailyCopy !== undefined) { copyShareText(); return 'local'; }
    if (d.dailyJump !== undefined) {
      const idx = Number(d.dailyJump);
      if (Number.isInteger(idx) && idx >= 0 && idx < pack.puzzles.length) {
        index = idx;
        showSummary = false;
      }
      return 'local';
    }
    if (d.dailyNext !== undefined) {
      if (index < pack.puzzles.length - 1) {
        index++;
      } else {
        finalizeIfComplete();
        showSummary = true;
      }
      return 'local';
    }
    if (d.dailySummary !== undefined) {
      finalizeIfComplete();
      showSummary = true;
      return 'local';
    }
    if (d.dailyPick !== undefined && answers[index] === null) {
      const val = String(d.dailyPick);
      answers[index] = val;
      grades[index] = D.gradeAnswer(pack.puzzles[index], val);
      if (Sound) Sound.play(grades[index].status === 'best' ? 'claim' : 'discard');
      finalizeIfComplete();
      return 'local';
    }
    if (d.dailyChoice !== undefined && answers[index] === null) {
      const val = String(d.dailyChoice);
      answers[index] = val;
      grades[index] = D.gradeAnswer(pack.puzzles[index], val);
      if (Sound) Sound.play(grades[index].status === 'best' ? 'claim' : 'select');
      finalizeIfComplete();
      return 'local';
    }
    return null;
  }

  g.MahjongDailyUI = {
    enter(arg) {
      clearCopyTimer();
      copied = false;
      if (arg === 'practice') loadPractice();
      else if (D && D.isValidDateKey(arg)) loadDaily(arg);
      else loadDaily();
    },
    setLang(v) { if (L[v]) lang = v; },
    setOnUpdate(fn) { onAsyncUpdate = typeof fn === 'function' ? fn : null; },
    getRouteHash() {
      if (!pack) return '#daily';
      return pack.mode === 'practice' ? '#daily/practice' : '#daily';
    },
    getState() { return { pack, index, answers: answers.slice(), grades: grades.slice(), showSummary }; },
    html,
    dispatch
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
