/* Advice uses only the player's hand, exposed melds, discards and public settings.
   Integrates pure-JS Shanten + Ukeire efficiency analysis and AI strategy for:
   - Discard decisions (turn phase)
   - Self-draw win & concealed/added kong decisions (turn phase)
   - Chow / Pung / Kong / Win / Pass decisions (claim phase) */
(function (g) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Engine = isNode ? require('./full-engine.js') : g.MahjongFullPlayEngine;
  const Judges = isNode ? require('./judges.js') : g.MahjongPlaygroundJudges;
  const Eff = isNode ? require('./efficiency.js') : g.MahjongEfficiency;
  const BotAI = isNode ? require('./bot-ai.js') : g.MahjongBotAI;
  const HK = isNode ? require('../course/hk-rules.js') : g.HKLearningRules;
  const SC = isNode ? require('../course/sichuan-rules.js') : g.SichuanLearningRules;
  const MCR = isNode ? require('../course/mcr-score.js') : g.MahjongMCRScore;

  const L = (zh, tw, en) => ({ zh, tw, en });
  const suitName = { m: L('万', '萬', 'craks'), p: L('筒', '筒', 'dots'), s: L('条', '索', 'bams') };

  function tileName(t, lang) {
    if (!t) return '';
    if (t === 'j1') return 'Joker';
    if ('mps'.includes(t[0])) return `${t[1]} ${suitName[t[0]][lang]}`;
    if (t[0] === 'z') {
      return (lang === 'en'
        ? ['East', 'South', 'West', 'North', 'Red', 'Green', 'White']
        : lang === 'tw'
          ? ['東', '南', '西', '北', '中', '發', '白']
          : ['东', '南', '西', '北', '中', '发', '白'])[Number(t[1]) - 1];
    }
    if (t[0] === 'f') {
      return (lang === 'en'
        ? ['Spring', 'Summer', 'Autumn', 'Winter', 'Plum', 'Orchid', 'Chrysanthemum', 'Bamboo']
        : lang === 'tw'
          ? ['春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹']
          : ['春', '夏', '秋', '冬', '梅', '兰', '菊', '竹'])[Number(t[1]) - 1] || t;
    }
    return t;
  }

  const cts = h => { const c = {}; for (const t of h) c[t] = (c[t] || 0) + 1; return c; };
  const totalCopies = t => t[0] === 'f' ? 1 : t === 'j1' ? 8 : 4;
  function visible(s) { return s.hands[0].concat(s.melds.flatMap(ms => ms.flatMap(m => m.tiles)), s.discards.flat(), s.flowers?.flat() || []); }
  function remaining(s, tile) { return Math.max(0, totalCopies(tile) - (cts(visible(s))[tile] || 0)); }

  function value(hand, t) {
    const c = cts(hand), n = Number(t[1]);
    let v = (c[t] || 0) * 3;
    if ('mps'.includes(t[0])) {
      for (const d of [-2, -1, 1, 2]) {
        const x = n + d;
        if (x >= 1 && x <= 9) v += (c[t[0] + x] || 0) * (Math.abs(d) === 1 ? 2 : 1);
      }
    }
    if (t === 'j1') v += 12;
    return v;
  }

  function isHkShape(s, testHand) {
    if (HK.isWinning(testHand, s.melds[0])) return true;
    if (s.options?.hkSevenPairs && Judges && typeof Judges.sevenPairs === 'function') {
      return Judges.sevenPairs(testHand, s.melds[0]);
    }
    return false;
  }

  function shantenLabel(shanten) {
    if (shanten <= 0) return L('已听牌', '已聽牌', 'Tenpai');
    return L(`${shanten} 向听`, `${shanten} 向聽`, `${shanten}-shanten`);
  }

  function countPairsInHand(hand) {
    const c = cts(hand);
    let pairs = 0;
    for (const n of Object.values(c)) pairs += (n >> 1);
    return pairs;
  }

  function isValueHonor0(s, tile) {
    if (BotAI && typeof BotAI.isValueHonor === 'function') {
      return BotAI.isValueHonor(tile, 0, s.roundWind || 'z1');
    }
    return ['z1', 'z5', 'z6', 'z7'].includes(tile) || tile === (s.roundWind || 'z1');
  }

  function detectFlush0(s) {
    if (BotAI && typeof BotAI.detectFlushTarget === 'function') {
      return BotAI.detectFlushTarget(s.hands[0], s.melds[0] || [], s.mode);
    }
    return null;
  }

  function actionName(kind) {
    const map = {
      win: L('胡牌', '胡牌', 'Declare win'),
      review: L('自主核分', '自主核分', 'Self review score'),
      chow: L('吃', '吃', 'Chow'),
      pung: L('碰', '碰', 'Pung'),
      kong: L('杠', '槓', 'Kong'),
      pass: L('过牌', '過牌', 'Pass')
    };
    return map[kind] || L(kind, kind, kind);
  }

  function adviseClaim(s, a) {
    const actions = a.actions || [];
    if (actions.length <= 1) return null;
    const discardTile = a.discard;

    // 1. Direct legal win is always top recommendation.
    const winAct = actions.find(x => x.kind === 'win');
    if (winAct) {
      const unit = s.mode === 'mcr' ? L('和牌', '和牌', 'win') : L('胡牌', '胡牌', 'win');
      return {
        kind: 'claim',
        actionId: winAct.id,
        actionKind: 'win',
        title: L(`建议${unit.zh}`, `建議${unit.tw}`, 'Recommended: Declare win'),
        tile: discardTile,
        used: [],
        afterDiscard: null,
        reason: L(
          `这张 ${tileName(discardTile, 'zh')} 可直接成立合法${unit.zh}，建议立刻拿下本局。`,
          `這張 ${tileName(discardTile, 'tw')} 可直接成立合法${unit.tw}，建議立刻拿下本局。`,
          `${tileName(discardTile, 'en')} completes a legal winning hand. Declare win now.`
        ),
        claimOptions: actions.map(x => ({
          id: x.id, kind: x.kind, used: x.used || [], recommended: x.id === winAct.id
        })),
        keep: [],
        visibleOnly: true
      };
    }

    // 2. MCR self-review winning shape (when auto-scorer needs player confirmation)
    const reviewAct = actions.find(x => x.kind === 'review');
    if (reviewAct && s.mode === 'mcr') {
      return {
        kind: 'claim',
        actionId: reviewAct.id,
        actionKind: 'review',
        title: L('建议先点「自主核分」', '建議先點「自主核分」', 'Recommended: Check Self review'),
        tile: discardTile,
        used: [],
        afterDiscard: null,
        reason: L(
          `这张 ${tileName(discardTile, 'zh')} 已可组成完整和牌结构；请点「自主核分」确认番种是否满 8 分。`,
          `這張 ${tileName(discardTile, 'tw')} 已可組成完整和牌結構；請點「自主核分」確認番種是否滿 8 分。`,
          `${tileName(discardTile, 'en')} completes a winning shape. Open Self review to check if your verified patterns reach 8 points.`
        ),
        claimOptions: actions.map(x => ({
          id: x.id, kind: x.kind, used: x.used || [], recommended: x.id === reviewAct.id
        })),
        keep: [],
        visibleOnly: true
      };
    }

    const hand = s.hands[0];
    const melds = s.melds[0] || [];

    // 3. American Mahjong claim advice (card-aware)
    if (s.mode === 'am' || !Eff) {
      const pairs = countPairsInHand(hand);
      const sevenPairsLikely = melds.length === 0 && pairs >= 5 && !hand.includes('j1');
      const calls = actions.filter(x => x.kind !== 'pass');
      let chosen = actions.find(x => x.kind === 'pass') || actions[0];
      let reason = L(
        '当前手牌接近暗手七对结构（原创卡 D），建议过牌保持暗手。',
        '當前手牌接近暗手七對結構（原創卡 D），建議過牌保持暗手。',
        'Your hand is close to concealed Seven Pairs (Card D). Pass to keep it concealed.'
      );
      if (!sevenPairsLikely && calls.length) {
        // Prefer kong/pung using fewest Jokers
        const sorted = calls.slice().sort((x, y) => {
          const jx = (x.used || []).filter(t => t === 'j1').length;
          const jy = (y.used || []).filter(t => t === 'j1').length;
          return jx - jy || (y.kind === 'kong' ? 1 : 0) - (x.kind === 'kong' ? 1 : 0);
        });
        const bestCall = sorted[0];
        const jokersUsed = (bestCall.used || []).filter(t => t === 'j1').length;
        if (jokersUsed <= 1) {
          chosen = bestCall;
          reason = L(
            `对照原创卡 A/B/C，${actionName(chosen.kind).zh}出这组能快速成型${jokersUsed === 0 ? '且不消耗 Joker' : '（仅用 1 张 Joker）'}。`,
            `對照原創卡 A/B/C，${actionName(chosen.kind).tw}出這組能快速成型${jokersUsed === 0 ? '且不消耗 Joker' : '（僅用 1 張 Joker）'}。`,
            `Matches Cards A/B/C cleanly and speeds up your hand${jokersUsed === 0 ? ' without spending a Joker' : ' using only 1 Joker'}.`
          );
        } else {
          reason = L(
            '此鸣牌需消耗过多 Joker，建议过牌保留 Joker 的灵活替代价值。',
            '此鳴牌需消耗過多 Joker，建議過牌保留 Joker 的靈活替代價值。',
            'Calling here spends too many Jokers. Pass to preserve Joker flexibility.'
          );
        }
      }
      return {
        kind: 'claim',
        actionId: chosen.id,
        actionKind: chosen.kind,
        title: L(`建议${actionName(chosen.kind).zh}`, `建議${actionName(chosen.kind).tw}`, `Recommended: ${actionName(chosen.kind).en}`),
        tile: discardTile,
        used: chosen.used || [],
        afterDiscard: null,
        reason,
        claimOptions: actions.map(x => ({
          id: x.id, kind: x.kind, used: x.used || [], recommended: x.id === chosen.id
        })),
        keep: [],
        visibleOnly: true
      };
    }

    // 4. Efficiency + Rule-aware Claim Advice for HK, Sichuan, and MCR
    const visible34 = Eff.buildVisible34(s.discards, s.melds);
    const opts = Eff.modeOptions(s.mode, s.options, s.missingSuit?.[0]);
    const beforeCounts = Eff.to34(hand);
    const beforeShanten = Eff.calculateShanten(beforeCounts, melds.length, opts);
    const beforeUk = Eff.calculateUkeire(beforeCounts, melds.length, visible34, opts, beforeShanten);

    const flushTarget = s.mode === 'sc' ? null : detectFlush0(s);
    const bonusFn = BotAI && typeof BotAI.makeBonusFn === 'function'
      ? BotAI.makeBonusFn(s, 0, hand, melds, visible34, flushTarget)
      : null;

    const pairs = countPairsInHand(hand);
    const spProtected = melds.length === 0 && pairs >= 5 && (
      (s.mode === 'hk' && !!s.options?.hkSevenPairs) || s.mode === 'sc' || s.mode === 'mcr'
    );
    const hasChows = melds.some(m => m.type === 'chow');
    const pungMelds = melds.filter(m => m.type === 'pung' || m.type === 'kong').length;
    const pairOrTrip = Object.values(cts(hand)).filter(n => n >= 2).length;
    const valHonor = isValueHonor0(s, discardTile);

    const allSuitsWithTile = new Set(
      hand.concat(melds.flatMap(m => m.tiles), discardTile)
        .filter(t => 'mps'.includes(t[0]))
        .map(t => t[0])
    );
    const keepsFlush = allSuitsWithTile.size <= 1 || (!!flushTarget && (discardTile[0] === flushTarget.suit || discardTile[0] === 'z'));
    const tripletRoute = !hasChows && (pungMelds >= 1 || pairOrTrip >= 3);

    const evaluated = [];
    // Baseline: Pass
    evaluated.push({
      id: 'pass',
      kind: 'pass',
      used: [],
      shanten: beforeShanten,
      ukeire: beforeUk.ukeire,
      afterDiscard: null,
      eligible: true,
      rankScore: -beforeShanten * 1000 + beforeUk.ukeire * 12
    });

    for (const opt of actions) {
      if (opt.kind === 'pass') continue;
      const after = Eff.evaluateClaim(hand, melds.length, visible34, discardTile, opt.used || [], opts, bonusFn);
      if (!after) continue;

      const improved = after.shanten < beforeShanten;
      const sameBetter = after.shanten === beforeShanten && after.ukeire > beforeUk.ukeire;
      const sameKeep = after.shanten === beforeShanten && after.ukeire >= beforeUk.ukeire;

      let eligible = false;
      let ruleTag = '';

      if (spProtected && opt.kind !== 'kong') {
        eligible = false;
        ruleTag = 'keep-seven-pairs';
      } else if (s.mode === 'hk') {
        if (opt.kind === 'chow') {
          eligible = keepsFlush && (improved || sameBetter);
          ruleTag = keepsFlush ? 'hk-flush' : 'hk-no-fan';
        } else if (opt.kind === 'kong') {
          eligible = (valHonor || keepsFlush || tripletRoute) && after.shanten <= beforeShanten;
          ruleTag = valHonor ? 'hk-value' : keepsFlush ? 'hk-flush' : tripletRoute ? 'hk-triplets' : 'hk-no-fan';
        } else {
          eligible = (valHonor || keepsFlush || tripletRoute) && (improved || sameKeep);
          ruleTag = valHonor ? 'hk-value' : keepsFlush ? 'hk-flush' : tripletRoute ? 'hk-triplets' : 'hk-no-fan';
        }
      } else if (s.mode === 'sc') {
        if (opt.kind === 'kong') {
          eligible = after.shanten <= beforeShanten;
          ruleTag = 'sc-kong';
        } else {
          eligible = improved || (after.shanten === beforeShanten && after.ukeire > beforeUk.ukeire + 1);
          ruleTag = eligible ? 'eff-up' : 'eff-flat';
        }
      } else if (s.mode === 'mcr') {
        if (opt.kind === 'kong') {
          eligible = after.shanten <= beforeShanten;
          ruleTag = 'mcr-kong';
        } else if (opt.kind === 'pung') {
          eligible = improved || (valHonor && sameKeep);
          ruleTag = valHonor ? 'mcr-value' : eligible ? 'eff-up' : 'mcr-keep-concealed';
        } else {
          eligible = improved && beforeShanten <= 2;
          ruleTag = eligible ? 'eff-up' : 'mcr-keep-concealed';
        }
      }

      const kindBonus = opt.kind === 'kong' ? 35 : opt.kind === 'pung' ? (valHonor ? 45 : 15) : 0;
      const rankScore = -after.shanten * 1000 + after.ukeire * 12 + kindBonus;
      evaluated.push({
        id: opt.id,
        kind: opt.kind,
        used: opt.used || [],
        shanten: after.shanten,
        ukeire: after.ukeire,
        afterDiscard: after.bestDiscard,
        eligible,
        ruleTag,
        rankScore
      });
    }

    const eligibleCalls = evaluated
      .filter(x => x.kind !== 'pass' && x.eligible)
      .sort((x, y) => y.rankScore - x.rankScore || x.shanten - y.shanten || y.ukeire - x.ukeire);

    const best = eligibleCalls.length ? eligibleCalls[0] : evaluated[0];

    // Build clear localized reason
    let reason;
    const beforeSh = shantenLabel(beforeShanten);
    const afterSh = shantenLabel(best.shanten);
    if (best.kind === 'pass') {
      if (spProtected) {
        reason = L(
          `当前手牌已有 ${pairs} 个对子，接近七对子路线；建议过牌保持暗手，不要鸣牌破坏七对。`,
          `當前手牌已有 ${pairs} 個對子，接近七對子路線；建議過牌保持暗手，不要鳴牌破壞七對。`,
          `You already hold ${pairs} pairs toward Seven Pairs. Pass to keep your hand concealed.`
        );
      } else if (s.mode === 'hk') {
        reason = L(
          `建议过牌（维持 ${beforeSh.zh} · 进张 ${beforeUk.ukeire} 张）：此时鸣牌会失去门前清（1 番），且尚未形成混一色/对对胡/番牌刻子，容易不够香港 3 番起胡。`,
          `建議過牌（維持 ${beforeSh.tw} · 進張 ${beforeUk.ukeire} 張）：此時鳴牌會失去門前清（1 番），且尚未形成混一色/對對胡/番牌刻子，容易不夠香港 3 番起胡。`,
          `Pass (${beforeSh.en}, ${beforeUk.ukeire} outs): calling forfeits Concealed Hand (1 faan) without securing a 3-faan route like Half Flush, All Triplets, or a value honour.`
        );
      } else if (s.mode === 'mcr') {
        reason = L(
          `建议过牌（维持 ${beforeSh.zh} · 进张 ${beforeUk.ukeire} 张）：此时鸣牌不能明显提速，保留门前清（2 番）或不求人（4 番）更利于凑满国标 8 分起和。`,
          `建議過牌（維持 ${beforeSh.tw} · 進張 ${beforeUk.ukeire} 張）：此時鳴牌不能明顯提速，保留門前清（2 番）或不求人（4 番）更利於湊滿國標 8 分起和。`,
          `Pass (${beforeSh.en}, ${beforeUk.ukeire} outs): calling does not justify giving up Concealed Hand (2 pts) or Fully Concealed (4 pts) toward the 8-point minimum.`
        );
      } else {
        reason = L(
          `建议过牌（维持 ${beforeSh.zh} · 进张 ${beforeUk.ukeire} 张）：鸣牌不会缩短向听或拓宽进张，保持暗手更灵活。`,
          `建議過牌（維持 ${beforeSh.tw} · 進張 ${beforeUk.ukeire} 張）：鳴牌不會縮短向聽或拓寬進張，保持暗手更靈活。`,
          `Pass (${beforeSh.en}, ${beforeUk.ukeire} outs): calling does not improve shanten or draws; staying concealed keeps more flexibility.`
        );
      }
    } else {
      const act = actionName(best.kind);
      const cutNote = best.afterDiscard
        ? L(`，鸣牌后建议切 ${tileName(best.afterDiscard, 'zh')}`, `，鳴牌後建議切 ${tileName(best.afterDiscard, 'tw')}`, `, then discard ${tileName(best.afterDiscard, 'en')}`)
        : L('并摸一张补牌', '並摸一張補牌', ' and draw a replacement tile');
      const extraTag = best.ruleTag === 'hk-value' || best.ruleTag === 'mcr-value'
        ? L('自带番牌加分，', '自帶番牌加分，', 'Scores value-honour points and ')
        : best.ruleTag === 'hk-flush'
          ? L('契合混一色/清一色路线，', '契合混一色/清一色路線，', 'Preserves your Flush route and ')
          : best.ruleTag === 'hk-triplets'
            ? L('推进对对胡（3 番）路线，', '推進對對胡（3 番）路線，', 'Builds toward All Triplets (3 faan) and ')
            : best.ruleTag === 'sc-kong'
              ? L('不退向听且可直接赚杠分，', '不退向聽且可直接賺槓分，', 'Earns kong bonus without losing speed; ')
              : L('', '', '');
      const prog = best.shanten < beforeShanten
        ? L(`向听由 ${beforeSh.zh} 推进至 ${afterSh.zh}`, `向聽由 ${beforeSh.tw} 推進至 ${afterSh.tw}`, `improves from ${beforeSh.en} to ${afterSh.en}`)
        : L(`保持 ${afterSh.zh}（进张 ${best.ukeire} 张）`, `保持 ${afterSh.tw}（進張 ${best.ukeire} 張）`, `keeps ${afterSh.en} (${best.ukeire} outs)`);
      reason = L(
        `建议${act.zh}：${extraTag.zh}${prog.zh}${cutNote.zh}。`,
        `建議${act.tw}：${extraTag.tw}${prog.tw}${cutNote.tw}。`,
        `${act.en}: ${extraTag.en}${prog.en}${cutNote.en}.`
      );
    }

    const title = best.kind === 'pass'
      ? L('建议过牌', '建議過牌', 'Recommended: Pass')
      : L(`建议${actionName(best.kind).zh}`, `建議${actionName(best.kind).tw}`, `Recommended: ${actionName(best.kind).en}`);

    return {
      kind: 'claim',
      actionId: best.id,
      actionKind: best.kind,
      title,
      tile: discardTile,
      used: best.used || [],
      afterDiscard: best.afterDiscard,
      shanten: best.shanten,
      ukeire: best.ukeire,
      beforeShanten,
      beforeUkeire: beforeUk.ukeire,
      reason,
      claimOptions: evaluated.map(x => ({
        id: x.id,
        kind: x.kind,
        used: x.used || [],
        shanten: x.shanten,
        ukeire: x.ukeire,
        afterDiscard: x.afterDiscard,
        recommended: x.id === best.id
      })),
      keep: [],
      visibleOnly: true
    };
  }

  function evaluateTurnKong(s, a, bestDiscard, visible34, opts) {
    if (!a.kongs || !a.kongs.length || !Eff) return null;
    const hand = s.hands[0];
    const melds = s.melds[0] || [];
    const pairs = countPairsInHand(hand);
    const spProtected = melds.length === 0 && pairs >= 5 && (
      (s.mode === 'hk' && !!s.options?.hkSevenPairs) || s.mode === 'sc' || s.mode === 'mcr'
    );
    const flushTarget = s.mode === 'sc' ? null : detectFlush0(s);

    for (let i = 0; i < a.kongs.length; i++) {
      const k = a.kongs[i];
      if (spProtected && k.kind === 'concealed') continue;

      const nextHand = hand.slice();
      const removeCount = k.kind === 'concealed' ? 4 : 1;
      for (let r = 0; r < removeCount; r++) {
        const pos = nextHand.indexOf(k.tile);
        if (pos >= 0) nextHand.splice(pos, 1);
      }
      const nextMeldsCount = k.kind === 'concealed' ? melds.length + 1 : melds.length;
      const nextShanten = Eff.calculateShanten(Eff.to34(nextHand), nextMeldsCount, opts);
      if (nextShanten > bestDiscard.shanten) continue;

      const valHonor = isValueHonor0(s, k.tile);
      const keepsFlush = !flushTarget || k.tile[0] === flushTarget.suit || k.tile[0] === 'z';
      const worthIt = s.mode === 'sc'
        || s.mode === 'mcr'
        || (s.mode === 'hk' && (k.kind === 'concealed' || valHonor || keepsFlush));

      if (!worthIt) continue;

      const kLabel = k.kind === 'added'
        ? L('加杠', '加槓', 'Added kong')
        : L('暗杠', '暗槓', 'Concealed kong');
      const sh = shantenLabel(nextShanten);
      const extra = s.mode === 'sc'
        ? L('不退向听且可直接获得杠分', '不退向聽且可直接獲得槓分', 'earns kong bonus without slowing your hand')
        : s.mode === 'mcr'
          ? L('不退向听且增加杠牌番分', '不退向聽且增加槓牌番分', 'adds kong points without losing shanten')
          : k.kind === 'concealed'
            ? L('暗杠保留门清并多摸一张补牌', '暗槓保留門清並多摸一張補牌', 'keeps concealed status and draws a replacement tile')
            : L('不退向听且多摸一张补牌', '不退向聽且多摸一張補牌', 'draws a replacement tile without losing shanten');
      return {
        kind: 'kong',
        kongIndex: i,
        kongKind: k.kind,
        title: L(`建议${kLabel.zh}`, `建議${kLabel.tw}`, `Recommended: ${kLabel.en}`),
        tile: k.tile,
        shanten: nextShanten,
        ukeire: bestDiscard.ukeire,
        reason: L(
          `建议${kLabel.zh} ${tileName(k.tile, 'zh')}：维持 ${sh.zh}，${extra.zh}。`,
          `建議${kLabel.tw} ${tileName(k.tile, 'tw')}：維持 ${sh.tw}，${extra.tw}。`,
          `Declare ${kLabel.en} with ${tileName(k.tile, 'en')} (${sh.en}): ${extra.en}.`
        ),
        keep: [],
        visibleOnly: true
      };
    }
    return null;
  }

  function verifyTenpaiLegality(s, restHand, waitTiles) {
    if (!waitTiles || !waitTiles.length || !Judges) return { discardLegal: false, selfDrawLegal: false };
    const melds = s.melds[0] || [];
    const roundWind = s.roundWind || 'z1';
    let discardLegal = false;
    let selfDrawLegal = false;
    for (let i = 0; i < waitTiles.length; i++) {
      const wt = waitTiles[i];
      if (wt.remaining <= 0) continue;
      const test = restHand.concat(wt.tile);
      if (s.mode === 'hk') {
        const jd = Judges.hkScore(test, melds, 0, 'discard', roundWind, s.options);
        if (jd && jd.legal) { discardLegal = true; selfDrawLegal = true; break; }
        const js = Judges.hkScore(test, melds, 0, 'selfDraw', roundWind, s.options);
        if (js && js.legal) selfDrawLegal = true;
      } else if (s.mode === 'mcr') {
        const baseCtx = { seatWind: 'z1', roundWind, flowers: s.flowers?.[0]?.length || 0, winTile: wt.tile };
        const jd = MCR.evaluate(test, melds, { ...baseCtx, source: 'discard' });
        if (jd && (jd.legal || (jd.baseFan || 0) >= 8)) { discardLegal = true; selfDrawLegal = true; break; }
        const js = MCR.evaluate(test, melds, { ...baseCtx, source: 'selfDraw' });
        if (js && (js.legal || (js.baseFan || 0) >= 8)) selfDrawLegal = true;
      } else {
        discardLegal = true;
        selfDrawLegal = true;
        break;
      }
    }
    return { discardLegal, selfDrawLegal };
  }

  function rankRouteAwareDiscards(s, hand, legalIndices, visible34, opts) {
    const melds = s.melds[0] || [];
    const routeOpts = {
      ...opts,
      seatWind: 'z1',
      roundWind: s.roundWind || 'z1'
    };
    const counts34 = Eff.to34(hand);
    const vis = new Int8Array(visible34);
    const seen = Object.create(null);
    const scMissing = s.mode === 'sc' && hand.some(x => x[0] === s.missingSuit[0]);
    const results = [];

    for (let k = 0; k < legalIndices.length; k++) {
      const handIdx = legalIndices[k];
      const tile = hand[handIdx];
      const idx = Eff.TILE_TO_IDX[tile];
      if (idx === undefined || seen[idx]) continue;
      seen[idx] = true;

      counts34[idx]--;
      vis[idx]++;

      const routes = Eff.evaluateRoutes(counts34, melds, s.mode, routeOpts);
      const bestRoute = routes[0];
      const routeUk = Eff.calculateRouteUkeire(counts34, vis, opts, bestRoute);
      const rawShanten = Eff.calculateShanten(counts34, melds.length, opts);

      let legalWinMode = null;
      let score = -bestRoute.shanten * 1000 + routeUk.ukeire * 14 + bestRoute.priority * 0.8;

      // Tie-breakers: safe tile + shed guest honors/terminals first
      score += Math.min(3, vis[idx] - 1) * 1.5;
      if (tile[0] === 'z') score += isValueHonor0(s, tile) ? -6 : 4;
      else if ('mps'.includes(tile[0])) {
        const n = Number(tile[1]);
        if (n === 1 || n === 9) score += 2.0;
        else if (n === 2 || n === 8) score += 0.8;
      }
      if (scMissing && tile[0] === s.missingSuit[0]) score += 3000;

      // Minimum-score legality check at tenpai (prevents dead 0/1/2-faan tenpai in HK and <8-pt dead tenpai in MCR)
      if ((s.mode === 'hk' || s.mode === 'mcr') && (bestRoute.shanten <= 0 || rawShanten <= 0)) {
        const rest = hand.slice(0, handIdx).concat(hand.slice(handIdx + 1));
        const waitPool = bestRoute.shanten <= 0
          ? routeUk.tiles
          : Eff.calculateUkeire(counts34, melds.length, vis, opts, rawShanten).tiles;
        const ver = verifyTenpaiLegality(s, rest, waitPool);
        if (ver.discardLegal) {
          legalWinMode = 'both';
          score += 480;
        } else if (ver.selfDrawLegal) {
          legalWinMode = 'selfDraw';
          score += 200;
        } else if (bestRoute.shanten <= 0) {
          legalWinMode = 'insufficient';
          score -= 1500;
        }
      }

      vis[idx]--;
      counts34[idx]++;

      results.push({
        index: handIdx,
        tile,
        shanten: bestRoute.shanten,
        rawShanten,
        ukeire: routeUk.ukeire,
        ukeireTiles: routeUk.tiles,
        route: {
          id: bestRoute.id,
          suit: bestRoute.suit,
          label: bestRoute.label,
          shanten: bestRoute.shanten,
          ukeire: routeUk.ukeire,
          legalWinMode
        },
        score
      });
    }

    results.sort((a, b) => b.score - a.score || a.shanten - b.shanten || b.ukeire - a.ukeire || a.index - b.index);
    return results;
  }

  function textFor(s, t, retained, seen, effInfo) {
    const c = cts(retained), groups = [];
    for (const x of Object.keys(c)) if (c[x] >= 3) groups.push([x, x, x]);
    if (s.mode !== 'am') for (const suit of 'mps') for (let n = 1; n <= 7; n++) if (c[suit + n] && c[suit + (n + 1)] && c[suit + (n + 2)]) groups.push([suit + n, suit + (n + 1), suit + (n + 2)]);
    for (const x of Object.keys(c)) if (c[x] >= 2) groups.push([x, x]);
    if (s.mode !== 'am') for (const suit of 'mps') for (let n = 1; n <= 8; n++) if (c[suit + n] && c[suit + (n + 1)]) groups.push([suit + n, suit + (n + 1)]);
    const keep = groups.slice(0, 2);
    const missing = s.mode === 'sc' && s.missingSuit[0] === t[0];

    let reason;
    if (missing) {
      reason = L('先打完定缺花色；保留其他两门的连接。', '先打完定缺花色；保留其他兩門的連接。', 'Clear the missing suit first; keep links in the other two suits.');
    } else if (s.mode === 'am') {
      reason = L('这张与当前对子、刻子和 Joker 的搭配较少；对照原创教学卡样继续整理。', '這張與當前對子、刻子和 Joker 的搭配較少；對照原創教學卡樣繼續整理。', 'This tile supports fewer current pairs, groups or jokers. Compare your hand with the original practice card.');
    } else if (effInfo) {
      const sh = shantenLabel(effInfo.shanten);
      const rLbl = effInfo.route?.label;
      const lm = effInfo.route?.legalWinMode;
      const modeTail = lm === 'both'
        ? L('，点炮或自摸均已满起胡番数。', '，放銃或自摸均已滿起胡番數。', ' — legal on both discard and self-draw.')
        : lm === 'selfDraw'
          ? L('，需自摸达成起胡番数。', '，需自摸達成起胡番數。', ' — self-draw completes the minimum score.')
          : L('。', '。', '.');
      if (effInfo.shanten <= 0) {
        reason = L(
          `沿「${rLbl ? rLbl.zh : '达标牌型'}」切这张直接听牌，可见有效进张 ${effInfo.ukeire} 张${modeTail.zh}`,
          `沿「${rLbl ? rLbl.tw : '達標牌型'}」切這張直接聽牌，可見有效進張 ${effInfo.ukeire} 張${modeTail.tw}`,
          `Follows ${rLbl ? rLbl.en : 'target route'} into tenpai with ${effInfo.ukeire} visible outs${modeTail.en}`
        );
      } else {
        reason = L(
          `按起胡达标路线「${rLbl ? rLbl.zh : '牌效'}」测算：切这张保持 ${sh.zh}，有效进张 ${effInfo.ukeire} 张，避免陷入不够番的死听。`,
          `按起胡達標路線「${rLbl ? rLbl.tw : '牌效'}」測算：切這張保持 ${sh.tw}，有效進張 ${effInfo.ukeire} 張，避免陷入不夠番的死聽。`,
          `Toward ${rLbl ? rLbl.en : 'legal score'}: keeps ${sh.en} with ${effInfo.ukeire} improving draws while avoiding low-score dead waits.`
        );
      }
    } else {
      reason = L('这张与手牌的相邻牌或对子连接较少；尽量保留已有组合。', '這張與手牌的相鄰牌或對子連接較少；盡量保留已有組合。', 'This tile connects less with nearby tiles or pairs. Keep your stronger groups.');
    }

    return {
      kind: 'discard',
      title: L('建议打这张', '建議打這張', 'Suggested discard'),
      tile: t,
      reason,
      keep,
      seen,
      remaining: remaining(s, t)
    };
  }

  function advice(s) {
    if (!s) return null;
    const a = Engine.available(s);
    if (!a) return null;

    // 1. Claim phase (Chow / Pung / Kong / Win / Pass)
    if (s.phase === 'claim') {
      return adviseClaim(s, a);
    }

    if (s.phase !== 'turn' || s.turn !== 0) return null;

    // 2. Self-draw legal win
    if (a.canWin) {
      const drawn = s.hands[0][s.hands[0].length - 1];
      const unit = s.mode === 'mcr' ? L('和牌', '和牌', 'win') : L('胡牌', '胡牌', 'win');
      return {
        kind: 'win',
        actionKind: 'win',
        index: a.discards?.length ? a.discards[0] : 0,
        title: L(`建议自摸${unit.zh}`, `建議自摸${unit.tw}`, 'Recommended: Self-draw win'),
        tile: drawn,
        reason: L(
          `当前手牌已达成合法自摸${unit.zh}，建议立刻宣布${unit.zh}结算！`,
          `當前手牌已達成合法自摸${unit.tw}，建議立刻宣佈${unit.tw}結算！`,
          'Your hand is a legal self-draw win. Declare win now!'
        ),
        keep: [],
        visibleOnly: true
      };
    }

    if (!a.discards?.length) return null;
    const hand = s.hands[0];
    const visCounts = cts(visible(s)), handCounts = cts(hand);
    const remOf = tile => Math.max(0, totalCopies(tile) - (visCounts[tile] || 0));

    // 3. Use Target-Route Shanten + Ukeire engine (scoring-legal routes for HK/MCR, fast routes for SC)
    if (Eff && (s.mode === 'hk' || s.mode === 'sc' || s.mode === 'mcr')) {
      const visible34 = Eff.buildVisible34(s.discards, s.melds);
      const opts = Eff.modeOptions(s.mode, s.options, s.missingSuit?.[0]);
      const ranked = typeof Eff.evaluateRoutes === 'function'
        ? rankRouteAwareDiscards(s, hand, a.discards, visible34, opts)
        : Eff.rankDiscards(hand, s.melds[0].length, visible34, opts, a.discards, null);
      if (ranked.length) {
        const best = ranked[0];
        const topCands = ranked.slice(0, 3).map(x => ({
          index: x.index,
          tile: x.tile,
          shanten: x.shanten,
          ukeire: x.ukeire,
          routeLabel: x.route?.label || null
        }));

        // Check concealed / added kong opportunity before normal discard
        const kongRec = evaluateTurnKong(s, a, best, visible34, opts);
        if (kongRec) {
          kongRec.index = best.index;
          kongRec.route = best.route || null;
          kongRec.candidates = topCands;
          return kongRec;
        }

        const rest = hand.slice(0, best.index).concat(hand.slice(best.index + 1));
        const publicSeen = Math.max(0, totalCopies(best.tile) - remOf(best.tile) - (handCounts[best.tile] || 0));
        const waitCount = best.shanten <= 0 ? best.ukeire : 0;
        const result = textFor(s, best.tile, rest, publicSeen, best);
        result.index = best.index;
        result.waitCount = waitCount;
        result.shanten = best.shanten;
        result.ukeire = best.ukeire;
        result.ukeireTiles = best.ukeireTiles;
        result.route = best.route || null;
        result.candidates = topCands;
        result.visibleOnly = true;
        if (waitCount > 0) {
          const lm = best.route?.legalWinMode;
          result.waitNote = lm === 'both'
            ? L(`按目标牌型可见约 ${waitCount} 张有效胡牌张（点炮/自摸均满起胡番）。`, `按目標牌型可見約 ${waitCount} 張有效胡牌張（放銃/自摸均滿起胡番）。`, `About ${waitCount} visible outs qualify on both discard and self-draw.`)
            : lm === 'selfDraw'
              ? L(`按目标牌型可见约 ${waitCount} 张有效听口，需自摸达到起胡番数。`, `按目標牌型可見約 ${waitCount} 張有效聽口，需自摸達到起胡番數。`, `About ${waitCount} visible outs; self-draw reaches the minimum score.`)
              : L(`按牌型可见约 ${waitCount} 张有效胡牌张；实际胡牌仍需核对番数。`, `按牌型可見約 ${waitCount} 張有效胡牌張；實際胡牌仍需核對番數。`, `About ${waitCount} visible outs complete the shape; scoring still needs checking.`);
        }
        return result;
      }
    }

    // 4. Fallback (American Mahjong or if Efficiency module is absent)
    const candidates = a.discards.map(i => {
      const t = hand[i], rest = hand.slice(0, i).concat(hand.slice(i + 1));
      const isolation = value(rest, t);
      const publicSeen = Math.max(0, totalCopies(t) - remOf(t) - (handCounts[t] || 0));
      const score = -isolation * 3 + publicSeen * 0.5;
      return { i, t, rest, wait: 0, score, seen: publicSeen };
    }).sort((a1, b1) => b1.score - a1.score || a1.i - b1.i);
    const best = candidates[0];
    const result = textFor(s, best.t, best.rest, best.seen, null);
    result.index = best.i;
    result.waitCount = best.wait;
    result.visibleOnly = true;
    return result;
  }

  function hint(s) {
    if (!s) return null;
    if (s.phase === 'exchange') return L('选三张同一花色交换；看看哪一门最分散。', '選三張同一花色交換；看看哪一門最分散。', 'Pass three tiles of one suit. Look for your least connected suit.');
    if (s.phase === 'missing') return L('定缺后必须先打光这一门，且胡牌时不能含这一门。', '定缺後必須先打光這一門，且胡牌時不能含這一門。', 'After choosing a missing suit, clear it first and keep it out of your winning hand.');
    if (s.phase === 'charleston') return L('每次传三张，不能传 Joker；优先留下对子和相同牌。', '每次傳三張，不能傳 Joker；優先留下對子和相同牌。', 'Pass three tiles, never a Joker. Keep pairs and matching groups.');
    if (s.phase === 'claim') return L('观察这张弃牌能否让你胡牌；碰或吃会公开牌组，也会改变摸牌顺序。', '觀察這張棄牌能否讓你胡牌；碰或吃會公開牌組，也會改變摸牌順序。', 'Check whether this discard completes your hand. Claiming exposes a group and changes turn order.');
    if (s.phase === 'ended') return L('复盘：比较公开弃牌和你的手牌，看看哪些等待已经变少。', '複盤：比較公開棄牌和你的手牌，看看哪些等待已經變少。', 'Review your hand against public discards to spot waits that became scarce.');
    const wall = s.wall.length, active = s.active.filter(Boolean).length;
    const publicCount = cts(s.discards.flat().concat(s.melds.flatMap(ms => ms.flatMap(m => m.tiles))));
    const top = Object.entries(publicCount).sort((a, b) => b[1] - a[1])[0];
    const observe = top && top[1] >= 2
      ? L(`公开区已有 ${top[1]} 张 ${tileName(top[0], 'zh')}，留意它的剩余张数。`, `公開區已有 ${top[1]} 張 ${tileName(top[0], 'tw')}，留意它的剩餘張數。`, `There are ${top[1]} public copies of ${tileName(top[0], 'en')}; check how many remain.`)
      : L('查看各家的弃牌，判断等待是否变少。', '查看各家的棄牌，判斷等待是否變少。', 'Check each discard pool for shrinking waits.');
    const join = base => L(`${base.zh} ${observe.zh}`, `${base.tw} ${observe.tw}`, `${base.en} ${observe.en}`);
    if (s.mode === 'sc') return join(L(`仍有 ${active} 人摸打，牌墙 ${wall} 张。`, `仍有 ${active} 人摸打，牌牆 ${wall} 張。`, `${active} players remain; the wall has ${wall} tiles.`));
    if (s.mode === 'am') return join(L(`牌墙 ${wall} 张。Joker 只能用于三张及以上的组。`, `牌牆 ${wall} 張。Joker 只能用於三張及以上的組。`, `Wall: ${wall}. Jokers go in groups of three or more.`));
    if (s.mode === 'mcr') return join(L(`牌墙 ${wall} 张，已补花 ${s.flowers[0].length} 张；起和须有 8 个非花番种分。`, `牌牆 ${wall} 張，已補花 ${s.flowers[0].length} 張；起和須有 8 個非花番種分。`, `Wall: ${wall}; your flowers: ${s.flowers[0].length}. A win needs eight non-flower points.`));
    const spNote = s.options?.hkSevenPairs
      ? L('已开启七对子（4 番）桌规；', '已開啟七對子（4 番）桌規；', 'Seven Pairs (4 faan) is enabled; ')
      : L('', '', '');
    return join(L(`${spNote.zh}牌墙 ${wall} 张；胡牌还需满足本桌最低番数。`, `${spNote.tw}牌牆 ${wall} 張；胡牌還需滿足本桌最低番數。`, `${spNote.en}Wall: ${wall}. A win must meet the table's minimum fan.`));
  }

  function candidateTiles(mode) {
    const suited = 'mps'.split('').flatMap(k => Array.from({ length: 9 }, (_, n) => k + (n + 1)));
    return mode === 'sc' ? suited : suited.concat(Array.from({ length: 7 }, (_, n) => 'z' + (n + 1)));
  }

  function waitsForDiscard(s, discardIndex) {
    if (!s || s.phase !== 'turn' || s.turn !== 0 || !Number.isInteger(discardIndex)) return null;
    if (s.mode === 'am') return { waits: [], totalRemaining: 0, hasLegalWin: false };
    const hand = s.hands[0];
    if (discardIndex < 0 || discardIndex >= hand.length) return null;
    const rest = hand.slice(0, discardIndex).concat(hand.slice(discardIndex + 1));
    if (s.mode === 'sc' && rest.some(t => t[0] === s.missingSuit?.[0])) return { waits: [], totalRemaining: 0, hasLegalWin: false };
    const visCounts = cts(visible(s));
    const remOf = tile => Math.max(0, totalCopies(tile) - (visCounts[tile] || 0));
    const waits = [];
    let totalRemaining = 0, hasLegalWin = false;
    for (const x of candidateTiles(s.mode)) {
      if (s.mode === 'sc' && x[0] === s.missingSuit?.[0]) continue;
      const testHand = rest.concat(x);
      const shapeOk = s.mode === 'hk'
        ? isHkShape(s, testHand)
        : s.mode === 'mcr'
          ? MCR.shape(testHand, s.melds[0])
          : SC.isWinning(testHand, s.melds[0], s.missingSuit[0]);
      if (!shapeOk) continue;
      const rem = remOf(x);
      let legal = true;
      if (Judges) {
        if (s.mode === 'hk') {
          const j = Judges.hkScore(testHand, s.melds[0], 0, 'discard', s.roundWind, s.options);
          legal = !!j?.legal;
        } else if (s.mode === 'mcr') {
          const j = MCR.evaluate(testHand, s.melds[0], { source: 'discard', seatWind: 'z1', roundWind: s.roundWind || 'z1', flowers: s.flowers?.[0]?.length || 0, winTile: x });
          legal = !!j?.legal;
        }
      }
      if (legal) hasLegalWin = true;
      totalRemaining += rem;
      waits.push({ tile: x, remaining: rem, legal });
    }
    return { waits, totalRemaining, hasLegalWin };
  }

  function tenpaiMap(s) {
    const out = Object.create(null);
    if (!s || s.phase !== 'turn' || s.turn !== 0 || s.mode === 'am') return out;
    const a = Engine.available(s);
    if (!a?.discards?.length) return out;
    const seenTile = Object.create(null);
    for (const i of a.discards) {
      const t = s.hands[0][i];
      if (!(t in seenTile)) seenTile[t] = waitsForDiscard(s, i);
      if (seenTile[t] && seenTile[t].waits.length) out[i] = seenTile[t];
    }
    return out;
  }

  const api = { advice, hint, remaining, visible, waitsForDiscard, tenpaiMap };
  g.MahjongFullPlayAdvisor = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
