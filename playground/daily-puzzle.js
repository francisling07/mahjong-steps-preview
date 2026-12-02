/* Daily 5-Puzzle Mahjong Trainer (WWYD Discard Efficiency + Target-Route + HK/MCR/SC Scoring).
   100% pure-JS, zero dependencies, deterministic by dateKey (YYYY-MM-DD), verified directly by
   MahjongEfficiency, MahjongPlaygroundJudges, and MahjongMCRScore.
   Dual-loaded: browser global `MahjongDailyPuzzle` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Eff = isNode ? require('./efficiency.js') : global.MahjongEfficiency;
  const Judges = isNode ? require('./judges.js') : global.MahjongPlaygroundJudges;
  const MCR = isNode ? require('../course/mcr-score.js') : global.MahjongMCRScore;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const STORAGE_KEY = 'mahjong-steps-daily-v1';
  const SUITS = ['m', 'p', 's'];
  const HONORS = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  const DRAGONS = ['z5', 'z6', 'z7'];
  const WINDS = ['z1', 'z2', 'z3', 'z4'];

  function sortTiles(list) {
    if (Utils && typeof Utils.sortHand === 'function') return Utils.sortHand(list.slice());
    const order = t => ({ m: 0, p: 1, s: 2, z: 3, f: 4, j: 5 }[t[0]] ?? 9) * 10 + Number(t[1] || 0);
    return list.slice().sort((a, b) => order(a) - order(b));
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function makeRng(seed) {
    let state = (Number(seed) >>> 0) || 0x9e3779b9;
    function step() {
      state ^= state << 13;
      state >>>= 0;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state;
    }
    for (let i = 0; i < 6; i++) step();
    return step;
  }

  function randInt(rng, max) {
    return max <= 0 ? 0 : rng() % max;
  }

  function pickOne(rng, arr) {
    return arr[randInt(rng, arr.length)];
  }

  function shuffleArr(rng, arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = randInt(rng, i + 1);
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function getTodayKey(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isValidDateKey(key) {
    return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key);
  }

  function prevDateKey(dateKey) {
    if (!isValidDateKey(dateKey)) return '';
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - 1);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  function countMap(tiles) {
    const c = Object.create(null);
    for (let i = 0; i < tiles.length; i++) c[tiles[i]] = (c[tiles[i]] || 0) + 1;
    return c;
  }

  function canAddTiles(counts, addition) {
    const tmp = Object.create(null);
    for (let i = 0; i < addition.length; i++) {
      const t = addition[i];
      tmp[t] = (tmp[t] || 0) + 1;
      if ((counts[t] || 0) + tmp[t] > 4) return false;
    }
    return true;
  }

  function addTiles(hand, counts, addition) {
    for (let i = 0; i < addition.length; i++) {
      const t = addition[i];
      hand.push(t);
      counts[t] = (counts[t] || 0) + 1;
    }
  }

  function randomMeld(rng, suitPool, allowHonorTriplet) {
    const useTrip = rng() % 4 === 0;
    if (useTrip) {
      if (allowHonorTriplet && rng() % 2 === 0) {
        const h = pickOne(rng, HONORS);
        return [h, h, h];
      }
      const s = pickOne(rng, suitPool);
      const n = 1 + randInt(rng, 9);
      return [s + n, s + n, s + n];
    }
    const s = pickOne(rng, suitPool);
    const n = 1 + randInt(rng, 7);
    return [s + n, s + (n + 1), s + (n + 2)];
  }

  function randomTaatsu(rng, suitPool) {
    const s = pickOne(rng, suitPool);
    const kind = rng() % 4;
    if (kind === 0) {
      const n = 1 + randInt(rng, 9);
      return [s + n, s + n]; // pair
    }
    if (kind === 1 || kind === 2) {
      const n = 1 + randInt(rng, 8);
      return [s + n, s + (n + 1)]; // ryanmen / penchan
    }
    const n = 1 + randInt(rng, 7);
    return [s + n, s + (n + 2)]; // kanchan
  }

  function randomSingle(rng, suitPool, allowHonors) {
    if (allowHonors && rng() % 4 === 0) return pickOne(rng, HONORS);
    const s = pickOne(rng, suitPool);
    const n = 1 + randInt(rng, 9);
    return s + n;
  }

  // Generate a crisp WWYD Discard Efficiency puzzle (targetShanten = 0 for Tenpai, 1 for 1-Shanten).
  function generateEfficiencyPuzzle(rng, slotIndex, targetShanten) {
    const opts = { allowSevenPairs: true, allowOrphans: false, allowHonors: true };
    const wantVisible = targetShanten === 1;
    let fallback = null;

    for (let attempt = 0; attempt < 260; attempt++) {
      const hand = [];
      const counts = Object.create(null);
      const suitPool = rng() % 3 === 0 ? shuffleArr(rng, SUITS).slice(0, 2) : SUITS;
      const meldsToAdd = targetShanten === 0 ? 3 : 2;
      const taatsuToAdd = targetShanten === 0 ? 1 : 2;

      let ok = true;
      for (let m = 0; m < meldsToAdd; m++) {
        let added = false;
        for (let t = 0; t < 12; t++) {
          const blk = randomMeld(rng, suitPool, attempt % 3 === 0);
          if (canAddTiles(counts, blk)) { addTiles(hand, counts, blk); added = true; break; }
        }
        if (!added) { ok = false; break; }
      }
      if (!ok) continue;

      // Add a pair
      let pairAdded = false;
      for (let t = 0; t < 12; t++) {
        const pTile = randomSingle(rng, suitPool, false);
        if (canAddTiles(counts, [pTile, pTile])) { addTiles(hand, counts, [pTile, pTile]); pairAdded = true; break; }
      }
      if (!pairAdded) continue;

      for (let k = 0; k < taatsuToAdd; k++) {
        let added = false;
        for (let t = 0; t < 12; t++) {
          const blk = randomTaatsu(rng, suitPool);
          if (canAddTiles(counts, blk)) { addTiles(hand, counts, blk); added = true; break; }
        }
        if (!added) { ok = false; break; }
      }
      if (!ok) continue;

      while (hand.length < 14) {
        const sTile = randomSingle(rng, suitPool, true);
        if (canAddTiles(counts, [sTile])) addTiles(hand, counts, [sTile]);
      }
      if (hand.length !== 14) continue;

      const sorted = sortTiles(hand);
      const hand34 = Eff.to34(sorted);
      const rawShanten = Eff.calculateShanten(hand34, 0, opts);
      if (rawShanten < 0) continue; // Already winning — skip

      // Optional visible discards for Q2 realism
      const visibleDiscards = [];
      if (wantVisible) {
        for (let v = 0; v < 5; v++) {
          const vt = randomSingle(rng, SUITS, true);
          if ((counts[vt] || 0) < 4) {
            visibleDiscards.push(vt);
            counts[vt] = (counts[vt] || 0) + 1;
          }
        }
      }
      const vis34 = Eff.buildVisible34([visibleDiscards], []);
      const ranked = Eff.rankDiscards(sorted, 0, vis34, opts);
      if (!ranked.length) continue;

      const best = ranked[0];
      if (best.shanten !== targetShanten) continue;
      const minUkeire = targetShanten === 0 ? 6 : 12;
      if (best.ukeire < minUkeire) continue;

      const bestSet = ranked.filter(r => r.shanten === best.shanten && r.ukeire === best.ukeire);
      const nonBest = ranked.filter(r => r.shanten > best.shanten || r.ukeire < best.ukeire);
      if (!nonBest.length) continue;

      const nextBest = nonBest[0];
      const ukeireGap = nextBest.shanten === best.shanten ? best.ukeire - nextBest.ukeire : 99;

      const candidate = {
        id: `q${slotIndex + 1}-eff-${targetShanten}`,
        slot: slotIndex + 1,
        kind: 'discard-efficiency',
        ruleset: 'hk',
        targetShanten,
        hand: sorted,
        melds: [],
        visibleDiscards,
        seatWind: 'z1',
        roundWind: 'z1',
        bestTiles: bestSet.map(x => x.tile),
        bestShanten: best.shanten,
        bestUkeire: best.ukeire,
        ranked: ranked.map(r => ({
          tile: r.tile,
          shanten: r.shanten,
          ukeire: r.ukeire,
          ukeireTiles: r.ukeireTiles.slice()
        }))
      };

      if (!fallback) fallback = candidate;
      // Require crisp separation (unique or dual best discard with clear gap over runner-up)
      if (bestSet.length <= 2 && ukeireGap >= (targetShanten === 0 ? 3 : 4) && ranked.length >= 6) {
        return candidate;
      }
    }

    if (fallback) return fallback;
    // Guaranteed deterministic fallback (should never be reached in practice)
    const safeHand = sortTiles(['m2', 'm3', 'm4', 'p3', 'p4', 'p5', 's6', 's7', 's8', 'p7', 'p8', 'm5', 'm5', 'z4']);
    const ranked = Eff.rankDiscards(safeHand, 0, new Int8Array(34), opts);
    const best = ranked[0];
    return {
      id: `q${slotIndex + 1}-eff-fallback`,
      slot: slotIndex + 1,
      kind: 'discard-efficiency',
      ruleset: 'hk',
      targetShanten: best.shanten,
      hand: safeHand,
      melds: [],
      visibleDiscards: [],
      seatWind: 'z1',
      roundWind: 'z1',
      bestTiles: ranked.filter(r => r.shanten === best.shanten && r.ukeire === best.ukeire).map(r => r.tile),
      bestShanten: best.shanten,
      bestUkeire: best.ukeire,
      ranked: ranked.map(r => ({ tile: r.tile, shanten: r.shanten, ukeire: r.ukeire, ukeireTiles: r.ukeireTiles.slice() }))
    };
  }

  // Generate Q3: Hong Kong 3-Faan Target-Route WWYD puzzle (Half Flush or All Triplets).
  function generateRoutePuzzle(rng, slotIndex) {
    const wantHalfFlush = rng() % 3 !== 0; // 2/3 Half Flush, 1/3 All Triplets
    const opts = { allowSevenPairs: false, allowOrphans: true, allowHonors: true };
    let fallback = null;

    for (let attempt = 0; attempt < 220; attempt++) {
      const hand = [];
      const counts = Object.create(null);
      const mainSuit = pickOne(rng, SUITS);
      const otherSuits = SUITS.filter(s => s !== mainSuit);

      if (wantHalfFlush) {
        // 2 melds in mainSuit/honors + 1 honor pair + 1 mainSuit taatsu + 1 off-suit spoiler + 1 extra mainSuit/honor tile
        const honorPung = pickOne(rng, [DRAGONS[0], DRAGONS[1], DRAGONS[2], 'z1']);
        addTiles(hand, counts, [honorPung, honorPung, honorPung]);

        for (let m = 0; m < 2; m++) {
          for (let t = 0; t < 12; t++) {
            const blk = randomMeld(rng, [mainSuit], false);
            if (canAddTiles(counts, blk)) { addTiles(hand, counts, blk); break; }
          }
        }
        // Main suit pair or honor pair
        for (let t = 0; t < 12; t++) {
          const p = rng() % 3 === 0 ? pickOne(rng, HONORS) : mainSuit + (1 + randInt(rng, 9));
          if (canAddTiles(counts, [p, p])) { addTiles(hand, counts, [p, p]); break; }
        }
        // Main suit taatsu
        for (let t = 0; t < 12; t++) {
          const blk = randomTaatsu(rng, [mainSuit]);
          if (canAddTiles(counts, blk)) { addTiles(hand, counts, blk); break; }
        }
        // 1 off-suit spoiler tile (clearly outside Half Flush)
        const offSuit = pickOne(rng, otherSuits);
        const spoiler = offSuit + (2 + randInt(rng, 7));
        if (hand.length === 13 && canAddTiles(counts, [spoiler])) {
          addTiles(hand, counts, [spoiler]);
        }
        while (hand.length < 14) {
          const fill = rng() % 3 === 0 ? pickOne(rng, HONORS) : mainSuit + (1 + randInt(rng, 9));
          if (canAddTiles(counts, [fill])) addTiles(hand, counts, [fill]);
        }
      } else {
        // All Triplets (对对胡 3 faan): 2 triplets + 3 pairs + 2 singles (one clearly unconnected sequence-side spoiler)
        for (let m = 0; m < 2; m++) {
          for (let t = 0; t < 12; t++) {
            const tile = rng() % 3 === 0 ? pickOne(rng, HONORS) : pickOne(rng, SUITS) + (1 + randInt(rng, 9));
            if (canAddTiles(counts, [tile, tile, tile])) { addTiles(hand, counts, [tile, tile, tile]); break; }
          }
        }
        for (let p = 0; p < 3; p++) {
          for (let t = 0; t < 12; t++) {
            const tile = rng() % 4 === 0 ? pickOne(rng, HONORS) : pickOne(rng, SUITS) + (1 + randInt(rng, 9));
            if ((counts[tile] || 0) === 0 && canAddTiles(counts, [tile, tile])) {
              addTiles(hand, counts, [tile, tile]);
              break;
            }
          }
        }
        while (hand.length < 14) {
          const tile = pickOne(rng, SUITS) + (1 + randInt(rng, 9));
          if ((counts[tile] || 0) === 0) addTiles(hand, counts, [tile]);
        }
      }

      if (hand.length !== 14) continue;
      const sorted = sortTiles(hand);
      const full34 = Eff.to34(sorted);
      if (Eff.calculateShanten(full34, 0, opts) < 0) continue; // Already winning

      const routes = Eff.evaluateRoutes(full34, [], 'hk', 0, 'z1', { hkSevenPairs: false });
      const targetRoute = routes.find(r => wantHalfFlush ? (r.id === 'halfFlush' && r.suit === mainSuit) : r.id === 'allTriplets');
      if (!targetRoute || targetRoute.shanten > 1) continue;

      // Evaluate every unique discard specifically on the target route
      const vis34 = new Int8Array(34);
      const seen = Object.create(null);
      const ranked = [];
      for (let i = 0; i < sorted.length; i++) {
        const tile = sorted[i];
        const idx = Eff.TILE_TO_IDX[tile];
        if (seen[idx]) continue;
        seen[idx] = true;
        full34[idx]--;
        vis34[idx]++;
        const rSh = targetRoute.evalShanten(full34);
        const rUk = Eff.calculateRouteUkeire(full34, vis34, opts, { ...targetRoute, shanten: rSh });
        vis34[idx]--;
        full34[idx]++;
        ranked.push({
          tile,
          shanten: rSh,
          ukeire: rUk.ukeire,
          ukeireTiles: rUk.tiles.slice()
        });
      }
      ranked.sort((a, b) => a.shanten - b.shanten || b.ukeire - a.ukeire);
      if (!ranked.length) continue;

      const best = ranked[0];
      if (best.shanten > 1 || best.ukeire < 4) continue;

      const bestSet = ranked.filter(r => r.shanten === best.shanten && r.ukeire === best.ukeire);
      const nonBest = ranked.filter(r => r.shanten > best.shanten || r.ukeire < best.ukeire);
      if (!nonBest.length) continue;

      const candidate = {
        id: `q${slotIndex + 1}-route-${targetRoute.id}`,
        slot: slotIndex + 1,
        kind: 'discard-route',
        ruleset: 'hk',
        targetRoute: {
          id: targetRoute.id,
          suit: targetRoute.suit || null,
          label: targetRoute.label
        },
        hand: sorted,
        melds: [],
        visibleDiscards: [],
        seatWind: 'z1',
        roundWind: 'z1',
        bestTiles: bestSet.map(x => x.tile),
        bestShanten: best.shanten,
        bestUkeire: best.ukeire,
        ranked
      };

      if (!fallback) fallback = candidate;
      if (bestSet.length <= 2 && (nonBest[0].shanten > best.shanten || best.ukeire - nonBest[0].ukeire >= 3)) {
        return candidate;
      }
    }

    return fallback || generateEfficiencyPuzzle(rng, slotIndex, 0);
  }

  // Helper to build a clean 4-choice scoring options list around the true answer
  function buildScoreChoices(rng, correctKey, poolKeys, labelFn) {
    const chosen = [correctKey];
    const shuffledPool = shuffleArr(rng, poolKeys.filter(k => k !== correctKey));
    for (let i = 0; i < shuffledPool.length && chosen.length < 4; i++) {
      chosen.push(shuffledPool[i]);
    }
    // Sort numerically/logically for clean reading (0 / <min first, then ascending numbers)
    chosen.sort((a, b) => Number(a) - Number(b));
    return chosen.map(k => ({
      id: String(k),
      value: k,
      label: labelFn(k)
    }));
  }

  // Generate Q4: Hong Kong Mahjong Scoring Trainer (100% verified by MahjongPlaygroundJudges)
  function generateHKScoringPuzzle(rng, slotIndex) {
    const suit = pickOne(rng, SUITS);
    const otherSuits = SUITS.filter(s => s !== suit);
    const s2 = otherSuits[0];
    const s3 = otherSuits[1];
    const dragon = pickOne(rng, DRAGONS);

    // 10 diverse archetypes covering 1-faan trap up to 10-faan cap
    const archetypes = [
      // 0: Insufficient fan (<3 faan) — All Sequences + Concealed (discard win) = 2 faan!
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', s2 + '2', s2 + '3', s2 + '4', s3 + '5', s3 + '6', s3 + '7', suit + '7', suit + '8', suit + '9', 'z2', 'z2'],
        melds: [],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 1: 3-faan classic combo — All Sequences (1) + Concealed (1) + Self-draw (1) = 3 faan
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', s2 + '3', s2 + '4', s2 + '5', s3 + '4', s3 + '5', s3 + '6', s2 + '7', s2 + '8', s2 + '9', 'z3', 'z3'],
        melds: [],
        seat: 0,
        source: 'selfDraw',
        roundWind: 'z1'
      }),
      // 2: Half Flush (3) exposed + Dragon (1) = 4 faan
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '9', 'z2', 'z2'],
        melds: [{ type: 'pung', tiles: [dragon, dragon, dragon] }],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 3: Half Flush (3) + Dragon (1) + Concealed (1) + Self-draw (1) = 6 faan
      () => ({
        hand: [suit + '2', suit + '3', suit + '4', suit + '6', suit + '7', suit + '8', dragon, dragon, dragon, suit + '1', suit + '2', suit + '3', 'z4', 'z4'],
        melds: [],
        seat: 0,
        source: 'selfDraw',
        roundWind: 'z1'
      }),
      // 4: All Triplets (3) + East Seat Wind (1) + East Round Wind (1) = 5 faan (exposed)
      () => ({
        hand: [suit + '2', suit + '2', suit + '2', s2 + '5', s2 + '5', s2 + '5', s3 + '8', s3 + '8', s3 + '8', 'z3', 'z3'],
        melds: [{ type: 'pung', tiles: ['z1', 'z1', 'z1'] }],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 5: Half Flush (3) + All Triplets (3) + Dragon (1) = 7 faan (exposed)
      () => ({
        hand: [suit + '1', suit + '1', suit + '1', suit + '5', suit + '5', suit + '5', suit + '9', suit + '9', suit + '9', 'z2', 'z2'],
        melds: [{ type: 'pung', tiles: [dragon, dragon, dragon] }],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 6: Full Flush (7) + All Sequences (1) (exposed) = 8 faan
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '9', suit + '5', suit + '5'],
        melds: [{ type: 'chow', tiles: [suit + '2', suit + '3', suit + '4'] }],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 7: Full Flush (7) + All Sequences (1) + Concealed (1) + Self-draw (1) = 10 faan (Limit!)
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '7', suit + '8', suit + '9', suit + '5', suit + '5'],
        melds: [],
        seat: 0,
        source: 'selfDraw',
        roundWind: 'z1'
      }),
      // 8: Dragon (1) + Seat Wind (1) + Round Wind (1) = 3 faan (exposed)
      () => ({
        hand: [suit + '2', suit + '3', suit + '4', s2 + '5', s2 + '6', s2 + '7', 'z1', 'z1', 'z1', s3 + '9', s3 + '9'],
        melds: [{ type: 'pung', tiles: [dragon, dragon, dragon] }],
        seat: 0,
        source: 'discard',
        roundWind: 'z1'
      }),
      // 9: Insufficient fan (<3 faan) — Exposed Dragon (1) + Self-draw (1) = 2 faan!
      () => ({
        hand: [suit + '2', suit + '3', suit + '4', s2 + '4', s2 + '5', s2 + '6', s3 + '7', s3 + '8', s3 + '9', suit + '8', suit + '8'],
        melds: [{ type: 'pung', tiles: [dragon, dragon, dragon] }],
        seat: 1,
        source: 'selfDraw',
        roundWind: 'z1'
      })
    ];

    const spec = pickOne(rng, archetypes)();
    const hand = sortTiles(spec.hand);
    const melds = spec.melds;
    const fakeState = {
      hands: [hand, [], [], []],
      melds: [melds, [], [], []],
      roundWind: spec.roundWind,
      options: { hkSevenPairs: false }
    };
    fakeState.hands[spec.seat] = hand;
    fakeState.melds[spec.seat] = melds;
    const judged = Judges.judge('hk', fakeState, spec.seat, spec.source);
    const cappedFan = Math.min(10, judged.fan);
    const answerVal = judged.legal ? cappedFan : 0; // 0 means "< 3 faan (Cannot win)"

    const distractorPool = [0, 3, 4, 5, 6, 7, 8, 10];
    const choices = buildScoreChoices(rng, answerVal, distractorPool, v => {
      if (v === 0) {
        return {
          zh: '不足 3 番（不能胡）',
          tw: '不足 3 番（不能胡）',
          en: 'Under 3 faan (Cannot win)'
        };
      }
      if (v === 10) {
        return { zh: '10 番（满贯封顶）', tw: '10 番（滿貫封頂）', en: '10 faan (Limit cap)' };
      }
      return { zh: `${v} 番`, tw: `${v} 番`, en: `${v} faan` };
    });

    const layouts = typeof Judges.decompose === 'function' ? Judges.decompose(hand, melds) : [];
    const layout = layouts[0] || null;

    return {
      id: `q${slotIndex + 1}-score-hk`,
      slot: slotIndex + 1,
      kind: 'score-hk',
      ruleset: 'hk',
      hand,
      melds,
      seat: spec.seat,
      seatWind: WINDS[spec.seat],
      roundWind: spec.roundWind,
      source: spec.source,
      legal: judged.legal,
      rawFan: judged.fan,
      cappedFan,
      correctId: String(answerVal),
      choices,
      breakdown: judged.breakdown,
      layout
    };
  }

  // Generate Q5: Alternates between Chinese Official MCR (8-pt min) and Sichuan Blood Battle scoring
  function generateMCRorSCScoringPuzzle(rng, slotIndex, useSichuan) {
    const suit = pickOne(rng, SUITS);
    const otherSuits = SUITS.filter(s => s !== suit);
    const s2 = otherSuits[0];
    const s3 = otherSuits[1];

    if (useSichuan) {
      const missingSuit = s3;
      const scArchetypes = [
        // 0: Ordinary + 1 root = 1 fan
        () => ({
          hand: [suit + '2', suit + '2', suit + '2', suit + '2', suit + '3', suit + '4', s2 + '3', s2 + '4', s2 + '5', s2 + '6', s2 + '7', s2 + '8', suit + '9', suit + '9'],
          melds: [],
          source: 'discard'
        }),
        // 1: All Triplets (1) + 1 root = 2 fan
        () => ({
          hand: [suit + '2', suit + '2', suit + '2', suit + '5', suit + '5', suit + '5', s2 + '7', s2 + '7', s2 + '7', s2 + '9', s2 + '9'],
          melds: [{ type: 'kong', tiles: [s2 + '3', s2 + '3', s2 + '3', s2 + '3'] }],
          source: 'discard'
        }),
        // 2: Full Flush (2) + 0 roots = 2 fan
        () => ({
          hand: [suit + '1', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '9', suit + '3', suit + '4', suit + '5', suit + '8', suit + '8'],
          melds: [],
          source: 'selfDraw'
        }),
        // 3: Full Flush (2) + 2 roots = 4 fan
        () => ({
          hand: [suit + '2', suit + '2', suit + '2', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '8'],
          melds: [{ type: 'kong', tiles: [suit + '9', suit + '9', suit + '9', suit + '9'] }],
          source: 'discard'
        }),
        // 4: Seven Pairs (2) + 1 root (龙七对) = 3 fan
        () => ({
          hand: [suit + '2', suit + '2', suit + '2', suit + '2', suit + '5', suit + '5', suit + '8', suit + '8', s2 + '3', s2 + '3', s2 + '6', s2 + '6', s2 + '9', s2 + '9'],
          melds: [],
          source: 'selfDraw'
        }),
        // 5: Ordinary (0) + 0 roots = 0 fan (平胡 1 倍)
        () => ({
          hand: [suit + '1', suit + '2', suit + '3', suit + '5', suit + '6', suit + '7', s2 + '2', s2 + '3', s2 + '4', s2 + '7', s2 + '8', s2 + '9', suit + '4', suit + '4'],
          melds: [],
          source: 'discard'
        })
      ];

      const spec = pickOne(rng, scArchetypes)();
      const hand = sortTiles(spec.hand);
      const melds = spec.melds;
      const fakeState = {
        hands: [hand, [], [], []],
        melds: [melds, [], [], []],
        missingSuit: [missingSuit, suit, s2, suit],
        active: [true, true, true, true],
        wall: ['m1', 'p1', 's1']
      };
      const judged = Judges.judge('sc', fakeState, 0, spec.source);
      const points = judged.settlement.points; // 1, 2, 4, or 8 (capped at 3 fan / 8 pts)
      const totalFan = Math.round(Math.log2(points));
      const choices = [1, 2, 4, 8].map(pts => {
        const f = Math.round(Math.log2(pts));
        return {
          id: String(pts),
          value: pts,
          label: f === 3
            ? { zh: '3 番封顶（8 分）', tw: '3 番封頂（8 分）', en: '3 fan cap (8 pts)' }
            : { zh: `${f} 番（${pts} 分）`, tw: `${f} 番（${pts} 分）`, en: `${f} fan (${pts} pts)` }
        };
      });
      const layouts = typeof Judges.decompose === 'function' ? Judges.decompose(hand, melds) : [];

      return {
        id: `q${slotIndex + 1}-score-sc`,
        slot: slotIndex + 1,
        kind: 'score-sc',
        ruleset: 'sc',
        hand,
        melds,
        missingSuit,
        source: spec.source,
        scBase: judged.base,
        roots: judged.roots,
        points,
        rawPoints: judged.settlement.rawPoints,
        capped: judged.settlement.capped,
        totalFan,
        correctId: String(points),
        choices,
        layout: layouts[0] || null
      };
    }

    // MCR Scoring Trainer (100% verified by MahjongMCRScore.evaluate)
    const mcrArchetypes = [
      // 0: Pure Straight (清龙 16) + Mixed sequences
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '9', s2 + '3', s2 + '4', s2 + '5', s3 + '8', s3 + '8'],
        melds: [],
        source: 'discard',
        winTile: s2 + '3'
      }),
      // 1: Seven Pairs (七对 24)
      () => ({
        hand: [suit + '2', suit + '2', suit + '5', suit + '5', s2 + '3', s2 + '3', s2 + '8', s2 + '8', s3 + '4', s3 + '4', s3 + '7', s3 + '7', 'z5', 'z5'],
        melds: [],
        source: 'discard',
        winTile: 'z5'
      }),
      // 2: Full Flush (清一色 24)
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '9', suit + '2', suit + '2'],
        melds: [{ type: 'pung', tiles: [suit + '5', suit + '5', suit + '5'] }],
        source: 'discard',
        winTile: suit + '7'
      }),
      // 3: All Pungs (碰碰和 6) + Dragon Pung (箭刻 2) + ...
      () => ({
        hand: [suit + '2', suit + '2', suit + '2', s2 + '5', s2 + '5', s2 + '5', s3 + '8', s3 + '8', s3 + '8', 'z2', 'z2'],
        melds: [{ type: 'pung', tiles: ['z5', 'z5', 'z5'] }],
        source: 'discard',
        winTile: s3 + '8'
      }),
      // 4: Half Flush (混一色 6) + Dragon Pung (箭刻 2) + ...
      () => ({
        hand: [suit + '2', suit + '3', suit + '4', suit + '5', suit + '6', suit + '7', suit + '8', suit + '8', suit + '8', 'z3', 'z3'],
        melds: [{ type: 'pung', tiles: ['z6', 'z6', 'z6'] }],
        source: 'selfDraw',
        winTile: suit + '4'
      }),
      // 5: All Simples + Peace Hand + Fully Concealed / Self-draw (classic 8+ or <8 test!)
      () => ({
        hand: [suit + '2', suit + '3', suit + '4', s2 + '3', s2 + '4', s2 + '5', s3 + '5', s3 + '6', s3 + '7', suit + '6', suit + '7', suit + '8', s2 + '6', s2 + '6'],
        melds: [],
        source: 'selfDraw',
        winTile: suit + '8'
      }),
      // 6: Under 8 pts trap! (Exposed simple sequence + discard win -> <8 pts)
      () => ({
        hand: [suit + '1', suit + '2', suit + '3', s2 + '4', s2 + '5', s2 + '6', s3 + '7', s3 + '8', s3 + '9', 'z2', 'z2'],
        melds: [{ type: 'chow', tiles: [s2 + '2', s2 + '3', s2 + '4'] }],
        source: 'discard',
        winTile: s3 + '8'
      })
    ];

    const spec = pickOne(rng, mcrArchetypes)();
    const hand = sortTiles(spec.hand);
    const melds = spec.melds;
    const evalRes = MCR.evaluate(hand, melds, {
      source: spec.source,
      seatWind: 'z1',
      roundWind: 'z1',
      flowers: 0,
      winTile: spec.winTile,
      method: 'normal',
      lastTile: false
    });
    const baseFan = evalRes.baseFan;
    const legal = evalRes.legal; // baseFan >= 8
    const answerVal = legal ? baseFan : 0; // 0 = "< 8 pts (Cannot win)"

    const nearby = [0, 8, 10, 12, 16, 18, 20, 24, 26, 28, 30, 32, 40, 42];
    const pool = [...new Set(nearby.concat([
      Math.max(8, baseFan - 2),
      Math.max(8, baseFan - 4),
      baseFan + 2,
      baseFan + 4
    ]))].filter(v => v === 0 || v >= 8);

    const choices = buildScoreChoices(rng, answerVal, pool, v => {
      if (v === 0) {
        return {
          zh: '不足 8 分（不能和）',
          tw: '不足 8 分（不能和）',
          en: 'Under 8 pts (Cannot win)'
        };
      }
      return { zh: `${v} 分`, tw: `${v} 分`, en: `${v} pts` };
    });

    const layouts = typeof Judges.decompose === 'function' ? Judges.decompose(hand, melds) : [];

    return {
      id: `q${slotIndex + 1}-score-mcr`,
      slot: slotIndex + 1,
      kind: 'score-mcr',
      ruleset: 'mcr',
      hand,
      melds,
      seatWind: 'z1',
      roundWind: 'z1',
      source: spec.source,
      winTile: spec.winTile,
      legal,
      baseFan,
      correctId: String(answerVal),
      choices,
      breakdown: evalRes.breakdown || [],
      layout: layouts[0] || null
    };
  }

  function generatePackFromSeed(seed, meta) {
    const rng = makeRng(seed);
    const useSichuan = (seed & 1) === 1;
    const q1 = generateEfficiencyPuzzle(rng, 0, 0);
    const q2 = generateEfficiencyPuzzle(rng, 1, 1);
    const q3 = generateRoutePuzzle(rng, 2);
    const q4 = generateHKScoringPuzzle(rng, 3);
    const q5 = generateMCRorSCScoringPuzzle(rng, 4, useSichuan);
    return {
      mode: meta.mode,
      dateKey: meta.dateKey || null,
      seed: seed >>> 0,
      puzzles: [q1, q2, q3, q4, q5]
    };
  }

  function generateDailyPack(dateKey) {
    const key = isValidDateKey(dateKey) ? dateKey : getTodayKey();
    const seed = hashString(`mahjong-steps-daily-v1:${key}`);
    return generatePackFromSeed(seed, { mode: 'daily', dateKey: key });
  }

  function generatePracticePack(seed) {
    const s = Number.isInteger(seed) && seed >= 0 && seed <= 4294967295
      ? seed
      : Math.floor(Math.random() * 4294967295);
    return generatePackFromSeed(s, { mode: 'practice', dateKey: null });
  }

  // Grade a single answer: returns { status: 'best'|'ok'|'miss', correct: boolean, chosen, entry }
  function gradeAnswer(puzzle, answer) {
    if (!puzzle) return { status: 'miss', correct: false, chosen: answer };
    if (puzzle.kind === 'discard-efficiency' || puzzle.kind === 'discard-route') {
      const tile = String(answer || '');
      const entry = puzzle.ranked.find(r => r.tile === tile) || null;
      if (!entry) return { status: 'miss', correct: false, chosen: tile, entry: null };
      if (puzzle.bestTiles.includes(tile)) {
        return { status: 'best', correct: true, chosen: tile, entry };
      }
      if (entry.shanten === puzzle.bestShanten) {
        return { status: 'ok', correct: false, chosen: tile, entry };
      }
      return { status: 'miss', correct: false, chosen: tile, entry };
    }
    const chosenId = String(answer ?? '');
    const isRight = chosenId === String(puzzle.correctId);
    return { status: isRight ? 'best' : 'miss', correct: isRight, chosen: chosenId };
  }

  function statusEmoji(status) {
    if (status === 'best') return '🟩';
    if (status === 'ok') return '🟨';
    return '🟥';
  }

  function formatShareText(pack, grades, streak, lang) {
    const l = lang === 'en' ? 'en' : lang === 'tw' ? 'tw' : 'zh';
    const list = Array.isArray(grades) ? grades : [];
    const total = pack && Array.isArray(pack.puzzles) ? pack.puzzles.length : 5;
    const score = list.filter(g => g && g.status === 'best').length;
    const wwydRight = list.slice(0, 3).filter(g => g && g.status === 'best').length;
    const scoreRight = list.slice(3, 5).filter(g => g && g.status === 'best').length;
    const grid = list.map(g => statusEmoji(g?.status)).join('');
    const tag = pack && pack.dateKey ? `#${pack.dateKey}` : (pack ? `Seed #${pack.seed}` : '');
    const url = pack && pack.mode === 'daily'
      ? `https://mahjongsteps.com/?lang=${l}#daily`
      : `https://mahjongsteps.com/?lang=${l}#daily/practice`;

    if (l === 'en') {
      const streakLine = streak > 0 ? `\n🔥 Streak: ${streak} day${streak === 1 ? '' : 's'}` : '';
      return `🀄 Mahjong Steps Daily 5 ${tag} · ${score}/${total}\n${grid} (WWYD ${wwydRight}/3 · Scoring ${scoreRight}/2)${streakLine}\n${url}`;
    }
    if (l === 'tw') {
      const streakLine = streak > 0 ? `\n🔥 連續打卡 ${streak} 天` : '';
      return `🀄 雀步每日 5 題 ${tag} · ${score}/${total}\n${grid} (何切 ${wwydRight}/3 · 算番 ${scoreRight}/2)${streakLine}\n${url}`;
    }
    const streakLine = streak > 0 ? `\n🔥 连续打卡 ${streak} 天` : '';
    return `🀄 雀步每日 5 题 ${tag} · ${score}/${total}\n${grid} (何切 ${wwydRight}/3 · 算番 ${scoreRight}/2)${streakLine}\n${url}`;
  }

  // Persistence for daily history & streaks
  let memStore = null;

  function defaultStore() {
    return { version: 1, streak: 0, bestStreak: 0, lastDate: '', completed: Object.create(null) };
  }

  function loadStore() {
    if (memStore) return memStore;
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          memStore = {
            version: 1,
            streak: Number.isInteger(parsed.streak) ? parsed.streak : 0,
            bestStreak: Number.isInteger(parsed.bestStreak) ? parsed.bestStreak : 0,
            lastDate: typeof parsed.lastDate === 'string' ? parsed.lastDate : '',
            completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : Object.create(null)
          };
          return memStore;
        }
      }
    } catch (_) {}
    memStore = defaultStore();
    return memStore;
  }

  function saveStore(store) {
    memStore = store;
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
    return store;
  }

  function recordDailyCompletion(dateKey, answers, grades) {
    if (!isValidDateKey(dateKey)) return loadStore();
    const store = loadStore();
    const score = grades.filter(g => g && g.status === 'best').length;
    const total = grades.length;
    const alreadyDone = !!store.completed[dateKey];

    if (!alreadyDone) {
      if (store.lastDate === prevDateKey(dateKey)) {
        store.streak += 1;
      } else if (store.lastDate !== dateKey) {
        store.streak = 1;
      }
      if (store.streak > store.bestStreak) store.bestStreak = store.streak;
      store.lastDate = dateKey;
      store.completed[dateKey] = {
        answers: answers.slice(),
        statuses: grades.map(g => g ? g.status : 'miss'),
        score,
        total
      };
      saveStore(store);
    }
    return {
      alreadyDone,
      streak: store.streak,
      bestStreak: store.bestStreak,
      record: store.completed[dateKey]
    };
  }

  function getDailyRecord(dateKey) {
    const store = loadStore();
    return {
      record: isValidDateKey(dateKey) ? (store.completed[dateKey] || null) : null,
      streak: store.streak,
      bestStreak: store.bestStreak,
      lastDate: store.lastDate
    };
  }

  function resetStore() {
    memStore = defaultStore();
    try {
      if (global.localStorage) global.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return memStore;
  }

  const api = {
    getTodayKey,
    isValidDateKey,
    prevDateKey,
    generateDailyPack,
    generatePracticePack,
    gradeAnswer,
    statusEmoji,
    formatShareText,
    recordDailyCompletion,
    getDailyRecord,
    resetStore
  };

  global.MahjongDailyPuzzle = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
