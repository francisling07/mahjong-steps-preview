/* Deterministic training Bot AI decisions for all four Mahjong rulesets.
   Powered by pure-JS Shanten + Ukeire tile efficiency + rule-aware scoring strategy + light defense.
   Uses ONLY the bot's own hand and public table state (never peeks at hidden hands or future wall).
   Dual-loaded: browser global `MahjongBotAI` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;
  const Eff = isNode ? require('./efficiency.js') : global.MahjongEfficiency;
  const Judges = isNode ? require('./judges.js') : global.MahjongPlaygroundJudges;

  const SEAT_WINDS = ['z1', 'z2', 'z3', 'z4'];

  const order = Utils
    ? Utils.tileOrder
    : x => ({ m: 0, p: 1, s: 2, z: 3, f: 4, j: 5 })[x[0]] * 10 + Number(x[1]);

  const counts = Utils
    ? Utils.countTiles
    : h => {
      const c = Object.create(null);
      for (const t of h) c[t] = (c[t] || 0) + 1;
      return c;
    };

  function chooseMissing(hand) {
    const c = { m: 0, p: 0, s: 0 };
    for (const x of hand) if (c[x[0]] !== undefined) c[x[0]]++;
    return ['m', 'p', 's'].sort((a, b) => c[a] - c[b] || a.localeCompare(b))[0];
  }

  function chooseExchange(hand) {
    const suits = ['m', 'p', 's'].sort(
      (a, b) => hand.filter(x => x[0] === a).length - hand.filter(x => x[0] === b).length
    );
    for (const suit of suits) {
      const indices = hand.map((x, i) => (x[0] === suit ? i : -1)).filter(i => i >= 0);
      if (indices.length >= 3) return indices.slice(0, 3);
    }
    return null;
  }

  function tileSupport(hand, tile) {
    const c = counts(hand);
    const n = Number(tile[1]);
    const suit = tile[0];
    let score = (c[tile] - 1) * 4;
    if ('mps'.includes(suit)) {
      for (const d of [-2, -1, 1, 2]) {
        const x = n + d;
        if (x >= 1 && x <= 9) {
          score += (c[suit + x] || 0) * (Math.abs(d) === 1 ? 1.8 : 0.7);
        }
      }
    }
    if (tile === 'j1') score += 8;
    return score;
  }

  function chooseCharlestonPass(hand) {
    const ranked = hand
      .map((t, i) => ({ t, i, v: tileSupport(hand, t) }))
      .filter(x => x.t !== 'j1')
      .sort((a, b) => a.v - b.v || order(b.t) - order(a.t) || a.i - b.i);
    return ranked.slice(0, 3).map(x => x.i).sort((a, b) => a - b);
  }

  function isValueHonor(tile, seat, roundWind) {
    return tile === 'z5' || tile === 'z6' || tile === 'z7' || tile === SEAT_WINDS[seat] || tile === (roundWind || 'z1');
  }

  function detectFlushTarget(hand, melds, mode) {
    const suitCounts = { m: 0, p: 0, s: 0 };
    let honors = 0;
    const meldSuits = new Set();
    for (const m of melds) {
      for (const t of m.tiles) {
        if (suitCounts[t[0]] !== undefined) {
          suitCounts[t[0]]++;
          meldSuits.add(t[0]);
        } else if (t[0] === 'z') honors++;
      }
    }
    // If exposed melds already span 2+ numbered suits, flush is impossible.
    if (meldSuits.size > 1) return null;
    for (const t of hand) {
      if (suitCounts[t[0]] !== undefined) suitCounts[t[0]]++;
      else if (t[0] === 'z') honors++;
    }
    const ranked = ['m', 'p', 's'].sort((a, b) => suitCounts[b] - suitCounts[a]);
    const topSuit = meldSuits.size === 1 ? [...meldSuits][0] : ranked[0];
    const totalInFlush = suitCounts[topSuit] + honors;
    if (mode === 'hk') {
      if (meldSuits.size === 1 && totalInFlush >= 8) return { suit: topSuit, strength: 2 };
      if (totalInFlush >= 9) return { suit: topSuit, strength: 2 };
      if (totalInFlush >= 8 && suitCounts[topSuit] >= 5) return { suit: topSuit, strength: 1 };
      return null;
    }
    if (meldSuits.size === 1 && totalInFlush >= 9) return { suit: topSuit, strength: 1 };
    if (totalInFlush >= 10) return { suit: topSuit, strength: 1 };
    return null;
  }

  function makeBonusFn(state, seat, hand, melds, visible34, flushTarget) {
    const mode = state.mode;
    const roundWind = state.roundWind || 'z1';
    const handCounts = counts(hand);
    const hasChows = melds.some(m => m.type === 'chow');
    const pungMelds = melds.filter(m => m.type === 'pung' || m.type === 'kong').length;
    const pairOrTripletCount = Object.values(handCounts).filter(n => n >= 2).length;
    const tripletRoute = mode === 'hk' && !hasChows && (pungMelds >= 1 || pairOrTripletCount >= 4);

    return (tile, idx, afterCounts34, shanten, uk) => {
      let bonus = 0;

      // 1. Light defense tie-breaker: prefer shedding tiles already seen in public pool.
      bonus += Math.min(3, visible34[idx]) * 1.5;

      // 2. Shape quality tie-breaker: discard guest honors/terminals before flexible middle tiles.
      if (tile[0] === 'z') {
        bonus += isValueHonor(tile, seat, roundWind) ? -8 : 5;
      } else if ('mps'.includes(tile[0])) {
        const n = Number(tile[1]);
        if (n === 1 || n === 9) bonus += 2.2;
        else if (n === 2 || n === 8) bonus += 1.0;
      }

      // 3. Rule-specific scoring direction (crucial for HK 3-faan minimum!).
      if (flushTarget && 'mps'.includes(tile[0]) && tile[0] !== flushTarget.suit) {
        bonus += mode === 'hk' ? (flushTarget.strength >= 2 ? 1200 : 520) : 28;
      }
      if (tripletRoute && (handCounts[tile] || 0) === 1) {
        bonus += pungMelds >= 2 ? 480 : 140;
      }

      // 4. HK 3-faan route & tenpai verification: steer toward legal 3-faan routes and hard-reject dead <3-faan tenpai.
      if (mode === 'hk' && Eff && typeof Eff.evaluateRoutes === 'function') {
        const routeOpts = {
          allowSevenPairs: !!state.options?.hkSevenPairs,
          seatWind: SEAT_WINDS[seat] || 'z1',
          roundWind
        };
        const routes = Eff.evaluateRoutes(afterCounts34, melds, 'hk', routeOpts);
        if (routes.length) {
          const rSh = routes[0].shanten;
          // Penalize discards that drift away from ALL legal 3-faan routes
          if (rSh > shanten) bonus -= (rSh - shanten) * 650;
        }
      }

      if (mode === 'hk' && shanten === 0 && Judges && uk && uk.tiles.length) {
        const rest = hand.slice();
        const rmIdx = rest.indexOf(tile);
        if (rmIdx >= 0) rest.splice(rmIdx, 1);
        let hasDiscardLegal = false;
        let hasSelfDrawLegal = false;
        for (let w = 0; w < uk.tiles.length; w++) {
          const wt = uk.tiles[w];
          if (wt.remaining <= 0) continue;
          const test = rest.concat(wt.tile);
          const jd = Judges.hkScore(test, melds, seat, 'discard', roundWind, state.options);
          if (jd && jd.legal) { hasDiscardLegal = true; break; }
          const js = Judges.hkScore(test, melds, seat, 'selfDraw', roundWind, state.options);
          if (js && js.legal) hasSelfDrawLegal = true;
        }
        if (hasDiscardLegal) bonus += 480;
        else if (hasSelfDrawLegal) bonus += 180;
        else bonus -= 1400;
      }

      return bonus;
    };
  }

  function chooseDiscard(state, seat, legalIndices) {
    if (!legalIndices || !legalIndices.length) return -1;
    const hand = state.hands[seat];

    // American Mahjong follows annual card patterns rather than standard shanten.
    if (state.mode === 'am' || !Eff) {
      let best = legalIndices[0];
      let value = Infinity;
      for (const i of legalIndices) {
        const t = hand[i];
        const v = tileSupport(hand, t) + (state.mode === 'am' && t === 'j1' ? 100 : 0);
        if (v < value || (v === value && order(t) > order(hand[best]))) {
          best = i;
          value = v;
        }
      }
      return best;
    }

    const melds = state.melds[seat] || [];
    const visible34 = Eff.buildVisible34(state.discards, state.melds);
    const opts = Eff.modeOptions(state.mode, state.options, state.missingSuit?.[seat]);
    const flushSuit = state.mode === 'sc' ? null : detectFlushTarget(hand, melds, state.mode);
    const bonusFn = makeBonusFn(state, seat, hand, melds, visible34, flushSuit);
    const ranked = Eff.rankDiscards(hand, melds.length, visible34, opts, legalIndices, bonusFn);
    return ranked.length ? ranked[0].index : legalIndices[0];
  }

  function shouldBotClaim(state, seat, tile, option, visible34) {
    if (state.mode === 'am' || !Eff) return true;
    const hand = state.hands[seat];
    const melds = state.melds[seat] || [];
    const opts = Eff.modeOptions(state.mode, state.options, state.missingSuit?.[seat]);
    const beforeCounts = Eff.to34(hand);
    const beforeShanten = Eff.calculateShanten(beforeCounts, melds.length, opts);
    const beforeUk = Eff.calculateUkeire(beforeCounts, melds.length, visible34, opts, beforeShanten);
    const after = Eff.evaluateClaim(hand, melds.length, visible34, tile, option.used, opts);
    if (!after) return false;

    const improved = after.shanten < beforeShanten;
    const sameBetter = after.shanten === beforeShanten && after.ukeire > beforeUk.ukeire;
    const sameKeep = after.shanten === beforeShanten && after.ukeire >= beforeUk.ukeire;

    if (state.mode === 'sc') {
      if (option.kind === 'kong') return after.shanten <= beforeShanten;
      return improved || (after.shanten === beforeShanten && after.ukeire > beforeUk.ukeire + 1);
    }

    if (state.mode === 'hk') {
      const roundWind = state.roundWind || 'z1';
      const valHonor = option.kind !== 'chow' && isValueHonor(tile, seat, roundWind);
      const allSuits = new Set(
        hand.concat(melds.flatMap(m => m.tiles), tile)
          .filter(t => 'mps'.includes(t[0]))
          .map(t => t[0])
      );
      const flushTarget = detectFlushTarget(hand, melds, 'hk');
      const pureFlush = allSuits.size <= 1;
      const keepsFlush = pureFlush || (!!flushTarget && (tile[0] === flushTarget.suit || tile[0] === 'z'));
      const hasChows = melds.some(m => m.type === 'chow');
      const pungMelds = melds.filter(m => m.type === 'pung' || m.type === 'kong').length;
      const pairOrTrip = Object.values(counts(hand)).filter(n => n >= 2).length;
      const tripletRoute = option.kind !== 'chow' && !hasChows && (pungMelds >= 1 || pairOrTrip >= 3);

      if (option.kind === 'chow') {
        return keepsFlush && (improved || sameBetter);
      }
      if (option.kind === 'kong') {
        return (valHonor || keepsFlush || tripletRoute) && after.shanten <= beforeShanten;
      }
      return (valHonor || keepsFlush || tripletRoute) && (improved || sameKeep || after.shanten <= beforeShanten);
    }

    if (state.mode === 'mcr') {
      const roundWind = state.roundWind || 'z1';
      const valHonor = option.kind !== 'chow' && isValueHonor(tile, seat, roundWind);
      if (option.kind === 'kong') return after.shanten <= beforeShanten;
      if (option.kind === 'pung') return improved || (valHonor && sameKeep);
      return improved && beforeShanten <= 2;
    }

    return improved;
  }

  function chooseClaim(state, discarder, tile, claimChoicesFn) {
    const visible34 = Eff && state.mode !== 'am'
      ? Eff.buildVisible34(state.discards, state.melds)
      : null;

    if (state.mode === 'mcr') {
      const calls = [];
      for (let gap = 1; gap < 4; gap++) {
        const seat = (discarder + gap) % 4;
        if (seat === 0) continue;
        for (const option of claimChoicesFn(state, seat, discarder, tile)) {
          if (shouldBotClaim(state, seat, tile, option, visible34)) {
            calls.push({ seat, gap, option });
          }
        }
      }
      calls.sort(
        (a, b) =>
          (a.option.kind === 'chow' ? 1 : 0) - (b.option.kind === 'chow' ? 1 : 0) ||
          a.gap - b.gap ||
          (a.option.kind === 'kong' ? 0 : 1) - (b.option.kind === 'kong' ? 0 : 1)
      );
      return calls.length ? { seat: calls[0].seat, option: calls[0].option } : null;
    }

    // Standard priority: Pung/Kong beats Chow across seats; closer seat breaks ties.
    const candidates = [];
    for (let gap = 1; gap < 4; gap++) {
      const seat = (discarder + gap) % 4;
      if (seat === 0 || !state.active[seat]) continue;
      const options = claimChoicesFn(state, seat, discarder, tile);
      for (const option of options) {
        if (state.mode === 'am') {
          if (option.kind === 'pung') candidates.push({ seat, gap, option });
          continue;
        }
        if (shouldBotClaim(state, seat, tile, option, visible34)) {
          candidates.push({ seat, gap, option });
        }
      }
    }
    if (!candidates.length) return null;
    candidates.sort(
      (a, b) =>
        (a.option.kind === 'chow' ? 1 : 0) - (b.option.kind === 'chow' ? 1 : 0) ||
        (a.option.kind === 'kong' ? 0 : 1) - (b.option.kind === 'kong' ? 0 : 1) ||
        a.gap - b.gap
    );
    return { seat: candidates[0].seat, option: candidates[0].option };
  }

  function chooseSelfKong(state, seat) {
    if (state.mode !== 'mcr' || !state.wall.length) return null;
    const added = state.melds[seat]
      .map((m, i) => ({ m, i }))
      .find(x => x.m.type === 'pung' && state.hands[seat].includes(x.m.tiles[0]));
    if (added) {
      return { kind: 'added', tile: added.m.tiles[0], meldIndex: added.i };
    }
    const c = counts(state.hands[seat]);
    const four = Object.keys(c).find(t => c[t] === 4);
    if (four && state.melds[seat].length < 4) {
      return { kind: 'concealed', tile: four };
    }
    return null;
  }

  const api = {
    chooseMissing,
    chooseExchange,
    tileSupport,
    chooseCharlestonPass,
    chooseDiscard,
    chooseClaim,
    chooseSelfKong,
    isValueHonor,
    detectFlushTarget,
    makeBonusFn,
    shouldBotClaim
  };

  global.MahjongBotAI = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
