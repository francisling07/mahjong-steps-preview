/* Pure-JS Mahjong Tile Efficiency Engine (Shanten + Ukeire + Claim Simulator).
   Zero dependencies, deterministic, and strictly concealed-only (never splits locked exposed melds).
   Dual-loaded: browser global `MahjongEfficiency` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;

  const IDX_TO_TILE = [];
  const TILE_TO_IDX = Object.create(null);
  for (const s of ['m', 'p', 's']) {
    for (let n = 1; n <= 9; n++) {
      const id = s + n;
      TILE_TO_IDX[id] = IDX_TO_TILE.length;
      IDX_TO_TILE.push(id);
    }
  }
  for (let n = 1; n <= 7; n++) {
    const id = 'z' + n;
    TILE_TO_IDX[id] = IDX_TO_TILE.length;
    IDX_TO_TILE.push(id);
  }

  const ORPHAN_INDICES = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const SUIT_OFFSET = { m: 0, p: 9, s: 18 };

  function to34(tiles) {
    const arr = new Int8Array(34);
    if (!tiles) return arr;
    for (let i = 0; i < tiles.length; i++) {
      const idx = TILE_TO_IDX[tiles[i]];
      if (idx !== undefined) arr[idx]++;
    }
    return arr;
  }

  function buildVisible34(discards, allMelds) {
    const vis = new Int8Array(34);
    if (Array.isArray(discards)) {
      for (let s = 0; s < discards.length; s++) {
        const pile = discards[s];
        if (!pile) continue;
        for (let i = 0; i < pile.length; i++) {
          const idx = TILE_TO_IDX[pile[i]];
          if (idx !== undefined) vis[idx]++;
        }
      }
    }
    if (Array.isArray(allMelds)) {
      for (let s = 0; s < allMelds.length; s++) {
        const ms = allMelds[s];
        if (!ms) continue;
        for (let m = 0; m < ms.length; m++) {
          const mt = ms[m] && ms[m].tiles;
          if (!mt) continue;
          for (let i = 0; i < mt.length; i++) {
            const idx = TILE_TO_IDX[mt[i]];
            if (idx !== undefined) vis[idx]++;
          }
        }
      }
    }
    return vis;
  }

  // Memoize suitProfile by exact base-5 key (5^9 = 1,953,125) for ~10x speedup with 100% exactness.
  const SUIT_PROFILE_CACHE = new Map();
  const SEQ_PROFILE_CACHE = new Map();
  const ZERO_PROFILE = new Int8Array([-1, -1, -1, -1, -1]);
  ZERO_PROFILE[0] = 0;

  // Extract Pareto-optimal (melds, taatsu) pairs for one numbered suit slice [base .. base+8].
  // Returns Int8Array of length 5 where bestT[m] = max taatsu achievable with m melds (-1 if unreachable).
  function suitProfile(counts, base) {
    let key = 0;
    for (let i = 0; i < 9; i++) key = key * 5 + counts[base + i];
    if (key === 0) return ZERO_PROFILE;
    const cached = SUIT_PROFILE_CACHE.get(key);
    if (cached !== undefined) return cached;

    const bestT = new Int8Array(5);
    bestT.fill(-1);

    function dfs(pos, m, t) {
      while (pos < 9 && counts[base + pos] === 0) pos++;
      if (pos === 9) {
        if (t > bestT[m]) bestT[m] = t;
        return;
      }
      const idx = base + pos;

      // 1. Triplet (koutsu)
      if (counts[idx] >= 3) {
        counts[idx] -= 3;
        dfs(pos, m + 1, t);
        counts[idx] += 3;
      }

      // 2. Sequence (shuntsu)
      if (pos <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
        counts[idx]--;
        counts[idx + 1]--;
        counts[idx + 2]--;
        dfs(pos, m + 1, t);
        counts[idx]++;
        counts[idx + 1]++;
        counts[idx + 2]++;
      }

      // 3. Pair as taatsu
      if (counts[idx] >= 2) {
        counts[idx] -= 2;
        dfs(pos, m, t + 1);
        counts[idx] += 2;
      }

      // 4. Adjacent proto-sequence (ryanmen / penchan)
      if (pos <= 7 && counts[idx + 1] > 0) {
        counts[idx]--;
        counts[idx + 1]--;
        dfs(pos, m, t + 1);
        counts[idx]++;
        counts[idx + 1]++;
      }

      // 5. Gap proto-sequence (kanchan)
      if (pos <= 6 && counts[idx + 2] > 0) {
        counts[idx]--;
        counts[idx + 2]--;
        dfs(pos, m, t + 1);
        counts[idx]++;
        counts[idx + 2]++;
      }

      // 6. Skip one copy at pos
      counts[idx]--;
      dfs(pos, m, t);
      counts[idx]++;
    }

    dfs(0, 0, 0);
    if (SUIT_PROFILE_CACHE.size < 20000) SUIT_PROFILE_CACHE.set(key, bestT);
    return bestT;
  }

  function combineProfiles(a, b) {
    const out = new Int8Array(5);
    out.fill(-1);
    for (let ma = 0; ma <= 4; ma++) {
      if (a[ma] < 0) continue;
      for (let mb = 0; mb <= 4 - ma; mb++) {
        if (b[mb] < 0) continue;
        const m = ma + mb;
        const t = a[ma] + b[mb];
        if (t > out[m]) out[m] = t;
      }
    }
    return out;
  }

  function honorProfile(counts) {
    let m = 0;
    let t = 0;
    for (let i = 27; i < 34; i++) {
      const c = counts[i];
      if (c >= 3) m++;
      else if (c === 2) t++;
    }
    const out = new Int8Array(5);
    out.fill(-1);
    if (m <= 4) out[m] = t;
    return out;
  }

  function evalBestShantenFromProfile(prof, need, hasPair) {
    let best = 8;
    for (let m = 0; m <= 4; m++) {
      const tRaw = prof[m];
      if (tRaw < 0) continue;
      const effM = m > need ? need : m;
      const maxT = need - effM;
      const effT = tRaw > maxT ? maxT : tRaw;
      const s = (need - effM) * 2 - effT - (hasPair ? 1 : 0);
      if (s < best) best = s;
    }
    return best;
  }

  // Exact standard 4-sets + 1-pair shanten on CONCEALED tiles only (never breaks locked melds).
  function standardShanten(counts34, meldsCount, skipSuitOffset) {
    const need = Math.max(0, 4 - (meldsCount || 0));
    const suitBases = [0, 9, 18];
    const baseProfs = suitBases.map(base =>
      base === skipSuitOffset ? (() => { const z = new Int8Array(5); z.fill(-1); z[0] = 0; return z; })() : suitProfile(counts34, base)
    );
    const hProf = honorProfile(counts34);

    // Case 0: no pair extracted
    let combined = combineProfiles(combineProfiles(baseProfs[0], baseProfs[1]), combineProfiles(baseProfs[2], hProf));
    let best = evalBestShantenFromProfile(combined, need, false);

    // Case 1: try extracting a pair from each suit or honors
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const base = suitBases[sIdx];
      if (base === skipSuitOffset) continue;
      const otherSuits = combineProfiles(
        baseProfs[(sIdx + 1) % 3],
        combineProfiles(baseProfs[(sIdx + 2) % 3], hProf)
      );
      for (let p = 0; p < 9; p++) {
        const idx = base + p;
        if (counts34[idx] < 2) continue;
        counts34[idx] -= 2;
        const pProf = suitProfile(counts34, base);
        counts34[idx] += 2;
        const sh = evalBestShantenFromProfile(combineProfiles(pProf, otherSuits), need, true);
        if (sh < best) best = sh;
      }
    }

    // Try extracting a pair from honors
    const allSuits = combineProfiles(combineProfiles(baseProfs[0], baseProfs[1]), baseProfs[2]);
    for (let i = 27; i < 34; i++) {
      if (counts34[i] < 2) continue;
      counts34[i] -= 2;
      const hp = honorProfile(counts34);
      counts34[i] += 2;
      const sh = evalBestShantenFromProfile(combineProfiles(allSuits, hp), need, true);
      if (sh < best) best = sh;
    }

    return best;
  }

  // Seven Pairs shanten (allows 4-of-a-kind as 2 pairs, matching Sichuan, MCR & HK Seven Pairs).
  function sevenPairsShanten(counts34, skipSuitOffset) {
    let pairs = 0;
    for (let i = 0; i < 34; i++) {
      if (skipSuitOffset >= 0 && i >= skipSuitOffset && i < skipSuitOffset + 9) continue;
      pairs += (counts34[i] >> 1);
    }
    return 6 - pairs;
  }

  // Thirteen Orphans shanten (only valid when meldsCount === 0).
  function orphansShanten(counts34) {
    let unique = 0;
    let hasPair = 0;
    for (let i = 0; i < ORPHAN_INDICES.length; i++) {
      const c = counts34[ORPHAN_INDICES[i]];
      if (c >= 1) unique++;
      if (c >= 2) hasPair = 1;
    }
    return 13 - unique - hasPair;
  }

  function calculateShanten(counts34, meldsCount, opts) {
    const mCount = meldsCount || 0;
    const o = opts || {};
    const skipSuitOffset = o.missingSuit && SUIT_OFFSET[o.missingSuit] !== undefined
      ? SUIT_OFFSET[o.missingSuit]
      : -1;

    let best = standardShanten(counts34, mCount, skipSuitOffset);
    if (mCount === 0) {
      if (o.allowSevenPairs) {
        const sp = sevenPairsShanten(counts34, skipSuitOffset);
        if (sp < best) best = sp;
      }
      if (o.allowOrphans && skipSuitOffset < 0) {
        const ko = orphansShanten(counts34);
        if (ko < best) best = ko;
      }
    }
    return best;
  }

  function modeOptions(mode, stateOptions, missingSuit) {
    if (mode === 'sc') {
      return { allowSevenPairs: true, allowOrphans: false, allowHonors: false, missingSuit: missingSuit || null };
    }
    if (mode === 'mcr') {
      return { allowSevenPairs: true, allowOrphans: true, allowHonors: true, missingSuit: null };
    }
    // HK default: no Seven Pairs, yes Thirteen Orphans; opt-in hkSevenPairs toggle enables Seven Pairs
    return {
      allowSevenPairs: !!(stateOptions && stateOptions.hkSevenPairs),
      allowOrphans: true,
      allowHonors: true,
      missingSuit: null
    };
  }

  // Calculate effective draws (Ukeire) for a concealed hand (3*(4-meldsCount)+1 tiles).
  // `visible34` must contain public discards + ALL melds (including own melds), NOT own concealed hand.
  function calculateUkeire(counts34, meldsCount, visible34, opts, precomputedShanten) {
    const o = opts || {};
    const baseShanten = precomputedShanten !== undefined
      ? precomputedShanten
      : calculateShanten(counts34, meldsCount, o);
    const maxIdx = o.allowHonors === false ? 27 : 34;
    const skipSuitOffset = o.missingSuit && SUIT_OFFSET[o.missingSuit] !== undefined
      ? SUIT_OFFSET[o.missingSuit]
      : -1;

    let total = 0;
    const tiles = [];
    for (let i = 0; i < maxIdx; i++) {
      if (skipSuitOffset >= 0 && i >= skipSuitOffset && i < skipSuitOffset + 9) continue;
      if (counts34[i] >= 4) continue;
      const rem = Math.max(0, 4 - (counts34[i] + (visible34 ? visible34[i] : 0)));
      counts34[i]++;
      const nextShanten = calculateShanten(counts34, meldsCount, o);
      counts34[i]--;
      if (nextShanten < baseShanten) {
        total += rem;
        tiles.push({ tile: IDX_TO_TILE[i], remaining: rem });
      }
    }
    return { shanten: baseShanten, ukeire: total, tiles };
  }

  // Rank all legal discards from concealed hand by (shanten asc, ukeire desc, optional strategic bonus desc).
  function rankDiscards(concealed, meldsCount, visible34, opts, legalIndices, bonusFn) {
    const counts34 = to34(concealed);
    const vis = visible34 ? new Int8Array(visible34) : new Int8Array(34);
    const allowed = Array.isArray(legalIndices) ? legalIndices : concealed.map((_, i) => i);
    const seen = Object.create(null);
    const results = [];

    for (let k = 0; k < allowed.length; k++) {
      const handIdx = allowed[k];
      const tile = concealed[handIdx];
      const idx = TILE_TO_IDX[tile];
      if (idx === undefined || seen[idx]) continue;
      seen[idx] = true;

      counts34[idx]--;
      vis[idx]++;
      const shanten = calculateShanten(counts34, meldsCount, opts);
      const uk = calculateUkeire(counts34, meldsCount, vis, opts, shanten);
      const bonus = typeof bonusFn === 'function' ? bonusFn(tile, idx, counts34, shanten, uk) : 0;
      vis[idx]--;
      counts34[idx]++;

      results.push({
        index: handIdx,
        tile,
        shanten,
        ukeire: uk.ukeire,
        ukeireTiles: uk.tiles,
        bonus,
        score: -shanten * 1000 + uk.ukeire * 12 + bonus
      });
    }

    results.sort((a, b) => b.score - a.score || a.shanten - b.shanten || b.ukeire - a.ukeire || a.index - b.index);
    return results;
  }

  // Simulate claiming `discardTile` with `usedTiles` from concealed hand, then pick best post-claim discard.
  // Exposed melds are strictly separated from concealed counts so they can never be broken or miscounted.
  function evaluateClaim(concealed, meldsCount, visible34, discardTile, usedTiles, opts, bonusFn) {
    const nextConcealed = concealed.slice();
    for (let i = 0; i < usedTiles.length; i++) {
      const pos = nextConcealed.indexOf(usedTiles[i]);
      if (pos < 0) return null;
      nextConcealed.splice(pos, 1);
    }
    const vis = visible34 ? new Int8Array(visible34) : new Int8Array(34);
    for (let i = 0; i < usedTiles.length; i++) {
      const idx = TILE_TO_IDX[usedTiles[i]];
      if (idx !== undefined) vis[idx]++;
    }
    // discardTile is already in public discards; do not double count it.
    const nextMeldsCount = (meldsCount || 0) + 1;
    // After a kong (3 used tiles), player draws a replacement tile rather than discarding immediately.
    if (usedTiles.length === 3) {
      const c34 = to34(nextConcealed);
      const sh = calculateShanten(c34, nextMeldsCount, opts);
      const uk = calculateUkeire(c34, nextMeldsCount, vis, opts, sh);
      return { shanten: sh, ukeire: uk.ukeire, bestDiscard: null };
    }
    const ranked = rankDiscards(nextConcealed, nextMeldsCount, vis, opts, null, bonusFn);
    if (!ranked.length) return null;
    return {
      shanten: ranked[0].shanten,
      ukeire: ranked[0].ukeire,
      bestDiscard: ranked[0].tile,
      score: ranked[0].score
    };
  }

  // Sequence-only profile for one suit (used for All Sequences / 平胡 shanten — no triplets, no pair-taatsu).
  function seqSuitProfile(counts, base) {
    let key = 0;
    for (let i = 0; i < 9; i++) key = key * 5 + counts[base + i];
    if (key === 0) return ZERO_PROFILE;
    const cached = SEQ_PROFILE_CACHE.get(key);
    if (cached !== undefined) return cached;

    const bestT = new Int8Array(5);
    bestT.fill(-1);

    function dfs(pos, m, t) {
      while (pos < 9 && counts[base + pos] === 0) pos++;
      if (pos === 9) {
        if (t > bestT[m]) bestT[m] = t;
        return;
      }
      const idx = base + pos;

      if (pos <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
        counts[idx]--;
        counts[idx + 1]--;
        counts[idx + 2]--;
        dfs(pos, m + 1, t);
        counts[idx]++;
        counts[idx + 1]++;
        counts[idx + 2]++;
      }

      if (pos <= 7 && counts[idx + 1] > 0) {
        counts[idx]--;
        counts[idx + 1]--;
        dfs(pos, m, t + 1);
        counts[idx]++;
        counts[idx + 1]++;
      }

      if (pos <= 6 && counts[idx + 2] > 0) {
        counts[idx]--;
        counts[idx + 2]--;
        dfs(pos, m, t + 1);
        counts[idx]++;
        counts[idx + 2]++;
      }

      counts[idx]--;
      dfs(pos, m, t);
      counts[idx]++;
    }

    dfs(0, 0, 0);
    if (SEQ_PROFILE_CACHE.size < 20000) SEQ_PROFILE_CACHE.set(key, bestT);
    return bestT;
  }

  // Exact All-Sequences (平胡) shanten on concealed hand + exposed chow melds.
  function allSequencesShanten(counts34, melds, allowHonorPair) {
    const ms = melds || [];
    for (let i = 0; i < ms.length; i++) {
      if (ms[i].type !== 'chow') return 99;
    }
    const need = Math.max(0, 4 - ms.length);
    const bases = [0, 9, 18];
    const baseProfs = bases.map(base => seqSuitProfile(counts34, base));
    const combinedAll = combineProfiles(combineProfiles(baseProfs[0], baseProfs[1]), baseProfs[2]);
    let best = evalBestShantenFromProfile(combinedAll, need, false);

    // Try extracting a suited pair
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const base = bases[sIdx];
      const other = combineProfiles(baseProfs[(sIdx + 1) % 3], baseProfs[(sIdx + 2) % 3]);
      for (let p = 0; p < 9; p++) {
        const idx = base + p;
        if (counts34[idx] < 2) continue;
        counts34[idx] -= 2;
        const pProf = seqSuitProfile(counts34, base);
        counts34[idx] += 2;
        const sh = evalBestShantenFromProfile(combineProfiles(pProf, other), need, true);
        if (sh < best) best = sh;
      }
    }

    // Optional honor pair (HKMA permits honor pair in All Sequences; MCR does not)
    if (allowHonorPair !== false) {
      for (let i = 27; i < 34; i++) {
        if (counts34[i] >= 2) {
          const sh = evalBestShantenFromProfile(combinedAll, need, true);
          if (sh < best) best = sh;
          break;
        }
      }
    }
    return best;
  }

  // Exact All-Triplets (对对胡 / 碰碰和) shanten on concealed tiles + exposed pung/kong melds.
  function allTripletsShanten(counts34, melds) {
    const ms = melds || [];
    for (let i = 0; i < ms.length; i++) {
      if (ms[i].type === 'chow') return 99;
    }
    const need = Math.max(0, 4 - ms.length);
    let triplets = 0;
    let pairs = 0;
    for (let i = 0; i < 34; i++) {
      if (counts34[i] >= 3) triplets++;
      else if (counts34[i] === 2) pairs++;
    }
    const effTrip = triplets > need ? need : triplets;
    const rem = need - effTrip;
    if (pairs > 0) {
      const extraPairs = Math.min(pairs - 1, rem);
      return rem * 2 - extraPairs - 1;
    }
    return rem * 2;
  }

  // Exact Half Flush (混一色) or Full Flush (清一色) shanten for one target suit ('m'|'p'|'s').
  function flushShanten(counts34, melds, suit, allowHonors) {
    const offset = SUIT_OFFSET[suit];
    if (offset === undefined) return 99;
    const ms = melds || [];
    for (let i = 0; i < ms.length; i++) {
      const mt = ms[i].tiles || [];
      for (let j = 0; j < mt.length; j++) {
        const s = mt[j][0];
        if (s === suit) continue;
        if (allowHonors && s === 'z') continue;
        return 99;
      }
    }
    const masked = new Int8Array(34);
    for (let p = 0; p < 9; p++) masked[offset + p] = counts34[offset + p];
    if (allowHonors) {
      for (let i = 27; i < 34; i++) masked[i] = counts34[i];
    }
    return standardShanten(masked, ms.length, -1);
  }

  // Value-honor route shanten: guarantees at least one triplet/meld of a value honor (dragons / seat / round wind).
  function valueHonorShanten(counts34, melds, valueHonorIndices) {
    const ms = melds || [];
    const vhSet = new Set(valueHonorIndices || []);
    let alreadyHasVH = false;
    for (let i = 0; i < ms.length; i++) {
      if (ms[i].type !== 'chow' && ms[i].tiles && ms[i].tiles.length) {
        const idx = TILE_TO_IDX[ms[i].tiles[0]];
        if (vhSet.has(idx)) { alreadyHasVH = true; break; }
      }
    }
    if (alreadyHasVH) return standardShanten(counts34, ms.length, -1);

    let best = 99;
    for (const vi of vhSet) {
      const cnt = counts34[vi];
      if (cnt >= 3) {
        counts34[vi] -= 3;
        const sh = standardShanten(counts34, ms.length + 1, -1);
        counts34[vi] += 3;
        if (sh < best) best = sh;
      } else if (cnt === 2) {
        counts34[vi] -= 2;
        const sh = standardShanten(counts34, ms.length + 1, -1) + 1;
        counts34[vi] += 2;
        if (sh < best) best = sh;
      } else if (cnt === 1) {
        counts34[vi] -= 1;
        const sh = standardShanten(counts34, ms.length + 1, -1) + 2;
        counts34[vi] += 1;
        if (sh < best) best = sh;
      }
    }
    return best;
  }

  // Pure Straight (清龙, MCR 16 pts): 1-9 of `suit` + 1 extra meld + 1 pair.
  function pureStraightShanten(counts34, melds, suit) {
    const offset = SUIT_OFFSET[suit];
    if (offset === undefined) return 99;
    const ms = melds || [];
    const covered = [false, false, false]; // 123, 456, 789
    let otherMelds = 0;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (m.type === 'chow' && m.tiles && m.tiles.length === 3 && m.tiles[0][0] === suit) {
        const nums = m.tiles.map(t => Number(t[1])).sort((a, b) => a - b);
        if (nums[0] === 1 && nums[1] === 2 && nums[2] === 3 && !covered[0]) { covered[0] = true; continue; }
        if (nums[0] === 4 && nums[1] === 5 && nums[2] === 6 && !covered[1]) { covered[1] = true; continue; }
        if (nums[0] === 7 && nums[1] === 8 && nums[2] === 9 && !covered[2]) { covered[2] = true; continue; }
      }
      otherMelds++;
    }
    if (otherMelds > 1) return 99;
    const rem = new Int8Array(counts34);
    let missingStraight = 0;
    for (let g = 0; g < 3; g++) {
      if (covered[g]) continue;
      for (let d = 0; d < 3; d++) {
        const idx = offset + g * 3 + d;
        if (rem[idx] > 0) rem[idx]--;
        else missingStraight++;
      }
    }
    const extraSh = standardShanten(rem, 3 + otherMelds, -1);
    return missingStraight + extraSh;
  }

  const SUIT_PERMS = [
    ['m', 'p', 's'], ['m', 's', 'p'], ['p', 'm', 's'],
    ['p', 's', 'm'], ['s', 'm', 'p'], ['s', 'p', 'm']
  ];

  // Mixed Straight (花龙, MCR 8 pts): 123 in suit A, 456 in suit B, 789 in suit C + 1 extra meld + 1 pair.
  function mixedStraightShanten(counts34, melds) {
    const ms = melds || [];
    let best = 99;
    for (let p = 0; p < SUIT_PERMS.length; p++) {
      const [s1, s2, s3] = SUIT_PERMS[p];
      const targets = [[s1, 1], [s2, 4], [s3, 7]];
      const covered = [false, false, false];
      let otherMelds = 0;
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        let matched = false;
        if (m.type === 'chow' && m.tiles && m.tiles.length === 3) {
          const ts = m.tiles.slice().sort();
          const st = ts[0][0];
          const lo = Number(ts[0][1]);
          for (let g = 0; g < 3; g++) {
            if (!covered[g] && targets[g][0] === st && targets[g][1] === lo) {
              covered[g] = true;
              matched = true;
              break;
            }
          }
        }
        if (!matched) otherMelds++;
      }
      if (otherMelds > 1) continue;
      const rem = new Int8Array(counts34);
      let missing = 0;
      for (let g = 0; g < 3; g++) {
        if (covered[g]) continue;
        const base = SUIT_OFFSET[targets[g][0]] + (targets[g][1] - 1);
        for (let d = 0; d < 3; d++) {
          if (rem[base + d] > 0) rem[base + d]--;
          else missing++;
        }
      }
      const sh = missing + standardShanten(rem, 3 + otherMelds, -1);
      if (sh < best) best = sh;
    }
    return best;
  }

  // Mixed Shifted Chows (三色三步高, MCR 6 pts + composite >= 8): n..n+2, n+1..n+3, n+2..n+4 across 3 suits.
  function mixedShiftedChowsShanten(counts34, melds) {
    const ms = melds || [];
    let best = 99;
    for (let start = 1; start <= 5; start++) {
      for (let p = 0; p < SUIT_PERMS.length; p++) {
        const [s1, s2, s3] = SUIT_PERMS[p];
        const targets = [[s1, start], [s2, start + 1], [s3, start + 2]];
        const covered = [false, false, false];
        let otherMelds = 0;
        for (let i = 0; i < ms.length; i++) {
          const m = ms[i];
          let matched = false;
          if (m.type === 'chow' && m.tiles && m.tiles.length === 3) {
            const ts = m.tiles.slice().sort();
            const st = ts[0][0];
            const lo = Number(ts[0][1]);
            for (let g = 0; g < 3; g++) {
              if (!covered[g] && targets[g][0] === st && targets[g][1] === lo) {
                covered[g] = true;
                matched = true;
                break;
              }
            }
          }
          if (!matched) otherMelds++;
        }
        if (otherMelds > 1) continue;
        const rem = new Int8Array(counts34);
        let missing = 0;
        for (let g = 0; g < 3; g++) {
          if (covered[g]) continue;
          const base = SUIT_OFFSET[targets[g][0]] + (targets[g][1] - 1);
          for (let d = 0; d < 3; d++) {
            if (rem[base + d] > 0) rem[base + d]--;
            else missing++;
          }
        }
        const sh = missing + standardShanten(rem, 3 + otherMelds, -1);
        if (sh < best) best = sh;
      }
    }
    return best;
  }

  // Knitted Straight (组合龙, MCR 12 pts): 147a + 258b + 369c + 1 extra meld + 1 pair (melds <= 1).
  function knittedStraightShanten(counts34, melds) {
    const ms = melds || [];
    if (ms.length > 1) return 99;
    let best = 99;
    for (let p = 0; p < SUIT_PERMS.length; p++) {
      const [s1, s2, s3] = SUIT_PERMS[p];
      const rem = new Int8Array(counts34);
      let missing = 0;
      const offsets = [
        [SUIT_OFFSET[s1], [0, 3, 6]],
        [SUIT_OFFSET[s2], [1, 4, 7]],
        [SUIT_OFFSET[s3], [2, 5, 8]]
      ];
      for (let g = 0; g < 3; g++) {
        const off = offsets[g][0];
        const ds = offsets[g][1];
        for (let k = 0; k < 3; k++) {
          if (rem[off + ds[k]] > 0) rem[off + ds[k]]--;
          else missing++;
        }
      }
      const sh = missing + standardShanten(rem, 3 + ms.length, -1);
      if (sh < best) best = sh;
    }
    return best;
  }

  // Lesser/Greater Honors & Knitted Tiles (全不靠 / 七星不靠, MCR 12/24 pts, melds === 0).
  function lesserKnittedShanten(counts34) {
    let best = 13;
    let honorUnique = 0;
    for (let i = 27; i < 34; i++) if (counts34[i] > 0) honorUnique++;
    for (let p = 0; p < SUIT_PERMS.length; p++) {
      const [s1, s2, s3] = SUIT_PERMS[p];
      let suitedUnique = 0;
      const offsets = [
        [SUIT_OFFSET[s1], [0, 3, 6]],
        [SUIT_OFFSET[s2], [1, 4, 7]],
        [SUIT_OFFSET[s3], [2, 5, 8]]
      ];
      for (let g = 0; g < 3; g++) {
        const off = offsets[g][0];
        const ds = offsets[g][1];
        for (let k = 0; k < 3; k++) if (counts34[off + ds[k]] > 0) suitedUnique++;
      }
      const total = Math.min(14, honorUnique + suitedUnique);
      const sh = 13 - total;
      if (sh < best) best = sh;
    }
    return best;
  }

  // All Types (五门齐, MCR 6 pts + composite >= 8): m + p + s + wind + dragon all represented in 5 blocks.
  function allTypesShanten(counts34, melds) {
    const ms = melds || [];
    const hasCat = [false, false, false, false, false]; // m, p, s, wind, dragon
    for (let i = 0; i < ms.length; i++) {
      const t = ms[i].tiles && ms[i].tiles[0];
      if (!t) continue;
      if (t[0] === 'm') hasCat[0] = true;
      else if (t[0] === 'p') hasCat[1] = true;
      else if (t[0] === 's') hasCat[2] = true;
      else if (/^z[1-4]$/.test(t)) hasCat[3] = true;
      else if (/^z[5-7]$/.test(t)) hasCat[4] = true;
    }
    const baseSh = standardShanten(counts34, ms.length, -1);
    let penalty = 0;
    const ranges = [[0, 9], [9, 18], [18, 27], [27, 31], [31, 34]];
    for (let c = 0; c < 5; c++) {
      if (hasCat[c]) continue;
      const [lo, hi] = ranges[c];
      let maxCopy = 0;
      let totalCopy = 0;
      for (let i = lo; i < hi; i++) {
        if (counts34[i] > maxCopy) maxCopy = counts34[i];
        totalCopy += counts34[i];
      }
      if (c >= 3) {
        // Winds / Dragons need at least a pair or pung to be usable
        if (maxCopy >= 2) penalty += 0;
        else if (maxCopy === 1) penalty += 1;
        else penalty += 2;
      } else {
        if (totalCopy >= 2) penalty += 0;
        else if (totalCopy === 1) penalty += 1;
        else penalty += 2;
      }
    }
    return baseSh + penalty;
  }

  // All Simples + Chows (断幺 + 平和 + 门清/一般高 >= 8): tiles restricted to 2..8.
  function allSimplesChowsShanten(counts34, melds) {
    const ms = melds || [];
    for (let i = 0; i < ms.length; i++) {
      const ts = ms[i].tiles || [];
      if (ms[i].type !== 'chow' || ts.some(t => t[0] === 'z' || t[1] === '1' || t[1] === '9')) return 99;
    }
    const filtered = new Int8Array(34);
    for (let s = 0; s < 3; s++) {
      const base = s * 9;
      for (let d = 1; d <= 7; d++) filtered[base + d] = counts34[base + d];
    }
    return allSequencesShanten(filtered, ms, false);
  }

  // Outside Hand (全带幺, MCR 4 pts + composite >= 8): every meld & pair contains 1/9 or honor.
  function outsideHandShanten(counts34, melds) {
    const ms = melds || [];
    for (let i = 0; i < ms.length; i++) {
      const ts = ms[i].tiles || [];
      if (!ts.some(t => t[0] === 'z' || t[1] === '1' || t[1] === '9')) return 99;
    }
    const filtered = new Int8Array(34);
    for (let s = 0; s < 3; s++) {
      const base = s * 9;
      for (const d of [0, 1, 2, 6, 7, 8]) filtered[base + d] = counts34[base + d];
    }
    for (let i = 27; i < 34; i++) filtered[i] = counts34[i];
    return standardShanten(filtered, ms.length, -1);
  }

  const ROUTE_LABELS = {
    halfFlush: { zh: '混一色', tw: '混一色', en: 'Half Flush' },
    fullFlush: { zh: '清一色', tw: '清一色', en: 'Full Flush' },
    allTriplets: { zh: '对对胡', tw: '對對胡', en: 'All Triplets' },
    mcrTriplets: { zh: '碰碰和组合', tw: '碰碰和組合', en: 'All Pungs combo' },
    allSequences: { zh: '平胡自摸', tw: '平胡自摸', en: 'All Sequences + Self-Draw' },
    valueHonor: { zh: '番牌组合', tw: '番牌組合', en: 'Value Honour combo' },
    sevenPairs: { zh: '七对子', tw: '七對子', en: 'Seven Pairs' },
    orphans: { zh: '十三幺', tw: '十三么', en: 'Thirteen Orphans' },
    pureStraight: { zh: '清龙', tw: '清龍', en: 'Pure Straight' },
    mixedStraight: { zh: '花龙', tw: '花龍', en: 'Mixed Straight' },
    mixedShiftedChows: { zh: '三色三步高', tw: '三色三步高', en: 'Mixed Shifted Chows' },
    allTypes: { zh: '五门齐', tw: '五門齊', en: 'All Types' },
    allSimplesChows: { zh: '断幺平和组合', tw: '斷么平和組合', en: 'All Simples + Chows' },
    outsideHand: { zh: '全带幺组合', tw: '全帶么組合', en: 'Outside Hand combo' },
    knittedStraight: { zh: '组合龙', tw: '組合龍', en: 'Knitted Straight' },
    lesserKnitted: { zh: '全不靠 / 七星不靠', tw: '全不靠 / 七星不靠', en: 'Knitted Honors' },
    mcrConcealed: { zh: '门清 / 不求人组合', tw: '門清 / 不求人組合', en: 'Concealed / Self-Draw combo' },
    standard: { zh: '快速听牌', tw: '快速聽牌', en: 'Fast Tenpai' }
  };

  const SUIT_LABEL = {
    m: { zh: '万子', tw: '萬子', en: 'Characters' },
    p: { zh: '筒子', tw: '筒子', en: 'Dots' },
    s: { zh: '条子', tw: '索子', en: 'Bamboo' }
  };

  function routeNameObj(id, suit, fanHint) {
    const base = ROUTE_LABELS[id] || ROUTE_LABELS.standard;
    const sLbl = suit ? SUIT_LABEL[suit] : null;
    const prefix = sLbl
      ? { zh: sLbl.zh, tw: sLbl.tw, en: `${sLbl.en} ` }
      : { zh: '', tw: '', en: '' };
    const suffix = fanHint
      ? { zh: `（${fanHint.zh}）`, tw: `（${fanHint.tw}）`, en: ` (${fanHint.en})` }
      : { zh: '', tw: '', en: '' };
    return {
      zh: `${prefix.zh}${base.zh}${suffix.zh}`,
      tw: `${prefix.tw}${base.tw}${suffix.tw}`,
      en: `${prefix.en}${base.en}${suffix.en}`
    };
  }

  // Evaluate all scoring-legal target routes for the given ruleset & seat.
  // Returns sorted routes: [{ id, suit, shanten, priority, label, evalShanten(c34) }]
  function evaluateRoutes(counts34, melds, mode, opts) {
    const ms = melds || [];
    const o = opts || {};
    const seatWindIdx = TILE_TO_IDX[o.seatWind || 'z1'];
    const roundWindIdx = TILE_TO_IDX[o.roundWind || 'z1'];
    const vhIndices = [31, 32, 33, seatWindIdx, roundWindIdx].filter(x => x !== undefined);
    const routes = [];

    if (mode === 'sc') {
      const skip = o.missingSuit && SUIT_OFFSET[o.missingSuit] !== undefined ? SUIT_OFFSET[o.missingSuit] : -1;
      const stdSh = standardShanten(counts34, ms.length, skip);
      routes.push({
        id: 'standard', suit: null, shanten: stdSh, priority: 10,
        label: routeNameObj('standard', null, null),
        evalShanten: c34 => standardShanten(c34, ms.length, skip)
      });
      if (ms.length === 0) {
        const spSh = sevenPairsShanten(counts34, skip);
        routes.push({
          id: 'sevenPairs', suit: null, shanten: spSh, priority: 15,
          label: routeNameObj('sevenPairs', null, { zh: '4 分', tw: '4 分', en: '4 pts' }),
          evalShanten: c34 => sevenPairsShanten(c34, skip)
        });
      }
      for (const s of ['m', 'p', 's']) {
        if (s === o.missingSuit) continue;
        const ffSh = flushShanten(counts34, ms, s, false);
        if (ffSh <= stdSh + 1 && ffSh < 90) {
          routes.push({
            id: 'fullFlush', suit: s, shanten: ffSh, priority: 14,
            label: routeNameObj('fullFlush', s, { zh: '4 分', tw: '4 分', en: '4 pts' }),
            evalShanten: c34 => flushShanten(c34, ms, s, false)
          });
        }
      }
      routes.sort((a, b) => a.shanten - b.shanten || b.priority - a.priority);
      return routes;
    }

    if (mode === 'hk') {
      // 1. Half Flush (3 faan) & Full Flush (7 faan)
      for (const s of ['m', 'p', 's']) {
        const ffSh = flushShanten(counts34, ms, s, false);
        if (ffSh < 90) {
          routes.push({
            id: 'fullFlush', suit: s, shanten: ffSh, priority: 35,
            label: routeNameObj('fullFlush', s, { zh: '7 番', tw: '7 番', en: '7 faan' }),
            evalShanten: c34 => flushShanten(c34, ms, s, false)
          });
        }
        const hfSh = flushShanten(counts34, ms, s, true);
        if (hfSh < 90) {
          routes.push({
            id: 'halfFlush', suit: s, shanten: hfSh, priority: 30,
            label: routeNameObj('halfFlush', s, { zh: '3 番', tw: '3 番', en: '3 faan' }),
            evalShanten: c34 => flushShanten(c34, ms, s, true)
          });
        }
      }

      // 2. All Triplets (3 faan)
      const triSh = allTripletsShanten(counts34, ms);
      if (triSh < 90) {
        routes.push({
          id: 'allTriplets', suit: null, shanten: triSh, priority: 28,
          label: routeNameObj('allTriplets', null, { zh: '3 番', tw: '3 番', en: '3 faan' }),
          evalShanten: c34 => allTripletsShanten(c34, ms)
        });
      }

      // 3. Seven Pairs (4 faan, only when hkSevenPairs house rule is enabled)
      if (o.allowSevenPairs && ms.length === 0) {
        const spSh = sevenPairsShanten(counts34, -1);
        routes.push({
          id: 'sevenPairs', suit: null, shanten: spSh, priority: 32,
          label: routeNameObj('sevenPairs', null, { zh: '4 番', tw: '4 番', en: '4 faan' }),
          evalShanten: c34 => sevenPairsShanten(c34, -1)
        });
      }

      // 4. Value Honor route (>= 3 faan when concealed, or double-wind East, or 2+ value honors)
      const hasDoubleWind = seatWindIdx === roundWindIdx && counts34[seatWindIdx] >= 2;
      const vhMelds = ms.filter(m => m.type !== 'chow' && m.tiles?.[0] && vhIndices.includes(TILE_TO_IDX[m.tiles[0]])).length;
      const vhPairsOrTrips = vhIndices.filter(vi => counts34[vi] >= 2).length;
      const vhCanReach3 = ms.length === 0 || hasDoubleWind || (vhMelds + vhPairsOrTrips >= 2);
      if (vhCanReach3) {
        const vhSh = valueHonorShanten(counts34, ms, vhIndices);
        if (vhSh < 90) {
          routes.push({
            id: 'valueHonor', suit: null, shanten: vhSh, priority: 22,
            label: routeNameObj('valueHonor', null, { zh: '番牌+门清/自摸 3 番', tw: '番牌+門清/自摸 3 番', en: '3+ faan' }),
            evalShanten: c34 => valueHonorShanten(c34, ms, vhIndices)
          });
        }
      }

      // 5. All Sequences + Concealed + Self-Draw (1 + 1 + 1 = 3 faan, ONLY when concealed!)
      if (ms.length === 0) {
        const seqSh = allSequencesShanten(counts34, ms, true);
        if (seqSh < 90) {
          routes.push({
            id: 'allSequences', suit: null, shanten: seqSh, priority: 18,
            label: routeNameObj('allSequences', null, { zh: '平胡+门清+自摸 3 番', tw: '平胡+門清+自摸 3 番', en: '3 faan' }),
            evalShanten: c34 => allSequencesShanten(c34, ms, true)
          });
        }
        // 6. Thirteen Orphans (10 faan) when actually close
        const koSh = orphansShanten(counts34);
        if (koSh <= 3) {
          routes.push({
            id: 'orphans', suit: null, shanten: koSh, priority: 40,
            label: routeNameObj('orphans', null, { zh: '10 番', tw: '10 番', en: '10 faan' }),
            evalShanten: c34 => orphansShanten(c34)
          });
        }
      }

      // Fallback if exposed chows span 2+ suits (extremely rare): guide toward standard/value-honor recovery
      if (!routes.length) {
        const stdSh = standardShanten(counts34, ms.length, -1);
        routes.push({
          id: 'standard', suit: null, shanten: stdSh, priority: 1,
          label: routeNameObj('standard', null, null),
          evalShanten: c34 => standardShanten(c34, ms.length, -1)
        });
      }

      routes.sort((a, b) => a.shanten - b.shanten || b.priority - a.priority);
      return routes;
    }

    // MCR (8-point minimum)
    if (mode === 'mcr') {
      if (ms.length === 0) {
        const spSh = sevenPairsShanten(counts34, -1);
        routes.push({
          id: 'sevenPairs', suit: null, shanten: spSh, priority: 34,
          label: routeNameObj('sevenPairs', null, { zh: '24 分', tw: '24 分', en: '24 pts' }),
          evalShanten: c34 => sevenPairsShanten(c34, -1)
        });
        const koSh = orphansShanten(counts34);
        if (koSh <= 3) {
          routes.push({
            id: 'orphans', suit: null, shanten: koSh, priority: 45,
            label: routeNameObj('orphans', null, { zh: '88 分', tw: '88 分', en: '88 pts' }),
            evalShanten: c34 => orphansShanten(c34)
          });
        }
      }
      for (const s of ['m', 'p', 's']) {
        const ffSh = flushShanten(counts34, ms, s, false);
        if (ffSh < 90) {
          routes.push({
            id: 'fullFlush', suit: s, shanten: ffSh, priority: 36,
            label: routeNameObj('fullFlush', s, { zh: '24 分', tw: '24 分', en: '24 pts' }),
            evalShanten: c34 => flushShanten(c34, ms, s, false)
          });
        }
        const psSh = pureStraightShanten(counts34, ms, s);
        if (psSh < 90) {
          routes.push({
            id: 'pureStraight', suit: s, shanten: psSh, priority: 30,
            label: routeNameObj('pureStraight', s, { zh: '16 分', tw: '16 分', en: '16 pts' }),
            evalShanten: c34 => pureStraightShanten(c34, ms, s)
          });
        }
        const hfSh = flushShanten(counts34, ms, s, true);
        if (hfSh < 90) {
          routes.push({
            id: 'halfFlush', suit: s, shanten: hfSh, priority: 26,
            label: routeNameObj('halfFlush', s, { zh: '6 分+复合≥8 分', tw: '6 分+複合≥8 分', en: '8+ pts' }),
            evalShanten: c34 => flushShanten(c34, ms, s, true)
          });
        }
      }
      const triSh = allTripletsShanten(counts34, ms);
      if (triSh < 90) {
        routes.push({
          id: 'mcrTriplets', suit: null, shanten: triSh, priority: 24, estFan: 8,
          label: routeNameObj('mcrTriplets', null, { zh: '6 分+复合≥8 分', tw: '6 分+複合≥8 分', en: '8+ pts' }),
          evalShanten: c34 => allTripletsShanten(c34, ms)
        });
      }
      const msSh = mixedStraightShanten(counts34, ms);
      if (msSh < 90) {
        routes.push({
          id: 'mixedStraight', suit: null, shanten: msSh, priority: 31, estFan: 8,
          label: routeNameObj('mixedStraight', null, { zh: '8 分', tw: '8 分', en: '8 pts' }),
          evalShanten: c34 => mixedStraightShanten(c34, ms)
        });
      }
      const mscSh = mixedShiftedChowsShanten(counts34, ms);
      if (mscSh < 90) {
        routes.push({
          id: 'mixedShiftedChows', suit: null, shanten: mscSh, priority: 25, estFan: 8,
          label: routeNameObj('mixedShiftedChows', null, { zh: '6 分+平和/门清≥8 分', tw: '6 分+平和/門清≥8 分', en: '8+ pts' }),
          evalShanten: c34 => mixedShiftedChowsShanten(c34, ms)
        });
      }
      const atSh = allTypesShanten(counts34, ms);
      if (atSh < 90) {
        routes.push({
          id: 'allTypes', suit: null, shanten: atSh, priority: 23, estFan: 8,
          label: routeNameObj('allTypes', null, { zh: '6 分+门清/箭刻≥8 分', tw: '6 分+門清/箭刻≥8 分', en: '8+ pts' }),
          evalShanten: c34 => allTypesShanten(c34, ms)
        });
      }
      if (ms.length <= 1) {
        const ksSh = knittedStraightShanten(counts34, ms);
        if (ksSh <= 4) {
          routes.push({
            id: 'knittedStraight', suit: null, shanten: ksSh, priority: 33, estFan: 12,
            label: routeNameObj('knittedStraight', null, { zh: '12 分', tw: '12 分', en: '12 pts' }),
            evalShanten: c34 => knittedStraightShanten(c34, ms)
          });
        }
      }
      if (ms.length === 0) {
        const lkSh = lesserKnittedShanten(counts34);
        if (lkSh <= 4) {
          routes.push({
            id: 'lesserKnitted', suit: null, shanten: lkSh, priority: 29, estFan: 12,
            label: routeNameObj('lesserKnitted', null, { zh: '12/24 分', tw: '12/24 分', en: '12/24 pts' }),
            evalShanten: c34 => lesserKnittedShanten(c34)
          });
        }
        const asSh = allSimplesChowsShanten(counts34, ms);
        if (asSh < 90) {
          routes.push({
            id: 'allSimplesChows', suit: null, shanten: asSh, priority: 21, estFan: 8,
            label: routeNameObj('allSimplesChows', null, { zh: '断幺+平和+门清≥8 分', tw: '斷么+平和+門清≥8 分', en: '8+ pts' }),
            evalShanten: c34 => allSimplesChowsShanten(c34, ms)
          });
        }
      }
      const ohSh = outsideHandShanten(counts34, ms);
      if (ohSh <= 3) {
        routes.push({
          id: 'outsideHand', suit: null, shanten: ohSh, priority: 19, estFan: 8,
          label: routeNameObj('outsideHand', null, { zh: '全带幺+复合≥8 分', tw: '全帶么+複合≥8 分', en: '8+ pts' }),
          evalShanten: c34 => outsideHandShanten(c34, ms)
        });
      }
      const vhSh = valueHonorShanten(counts34, ms, vhIndices);
      if (vhSh < 90) {
        routes.push({
          id: 'valueHonor', suit: null, shanten: vhSh, priority: 18, estFan: 8,
          label: routeNameObj('valueHonor', null, { zh: '番牌+门清/复合≥8 分', tw: '番牌+門清/複合≥8 分', en: '8+ pts' }),
          evalShanten: c34 => valueHonorShanten(c34, ms, vhIndices)
        });
      }
      if (ms.length === 0) {
        const seqSh = allSequencesShanten(counts34, ms, false);
        if (seqSh < 90) {
          routes.push({
            id: 'mcrConcealed', suit: null, shanten: seqSh, priority: 15, estFan: 8,
            label: routeNameObj('mcrConcealed', null, { zh: '不求人+平和等≥8 分', tw: '不求人+平和等≥8 分', en: '8+ pts' }),
            evalShanten: c34 => allSequencesShanten(c34, ms, false)
          });
        }
      }
      if (!routes.length) {
        const stdSh = standardShanten(counts34, ms.length, -1);
        routes.push({
          id: 'standard', suit: null, shanten: stdSh, priority: 1,
          label: routeNameObj('standard', null, null),
          evalShanten: c34 => standardShanten(c34, ms.length, -1)
        });
      }
      routes.sort((a, b) => a.shanten - b.shanten || b.priority - a.priority);
      return routes;
    }

    return routes;
  }

  // Compute Ukeire specifically for a target scoring route's shanten function.
  function calculateRouteUkeire(counts34, visible34, opts, route) {
    const o = opts || {};
    const baseShanten = route.shanten;
    const maxIdx = o.allowHonors === false ? 27 : 34;
    const skipSuitOffset = o.missingSuit && SUIT_OFFSET[o.missingSuit] !== undefined
      ? SUIT_OFFSET[o.missingSuit]
      : -1;
    let total = 0;
    const tiles = [];
    for (let i = 0; i < maxIdx; i++) {
      if (skipSuitOffset >= 0 && i >= skipSuitOffset && i < skipSuitOffset + 9) continue;
      if (counts34[i] >= 4) continue;
      const rem = Math.max(0, 4 - (counts34[i] + (visible34 ? visible34[i] : 0)));
      counts34[i]++;
      const nextSh = route.evalShanten(counts34);
      counts34[i]--;
      if (nextSh < baseShanten) {
        total += rem;
        tiles.push({ tile: IDX_TO_TILE[i], remaining: rem });
      }
    }
    return { shanten: baseShanten, ukeire: total, tiles };
  }

  // Dedicated MCR 8-Point Opening & Discard Analyzer with Low-Fan Dead-Hand Trap Detection.
  // Evaluates every unique discard in a 14-tile hand on BOTH pure basic shanten and best >=8-pt route shanten.
  function analyzeMcrDiscards(hand14, melds, visible34, opts) {
    const ms = melds || [];
    const o = Object.assign({ allowSevenPairs: true, allowOrphans: true, allowHonors: true }, opts || {});
    const counts34 = to34(hand14);
    const vis = visible34 || new Int8Array(34);
    const seen = new Set();
    const candidates = [];

    for (let i = 0; i < hand14.length; i++) {
      const tile = hand14[i];
      if (seen.has(tile)) continue;
      seen.add(tile);
      const idx = TILE_TO_IDX[tile];
      if (idx === undefined || counts34[idx] <= 0) continue;

      counts34[idx]--;
      const baseSh = calculateShanten(counts34, ms.length, o);
      const baseUk = calculateUkeire(counts34, ms.length, vis, o, baseSh);
      const routes = evaluateRoutes(counts34, ms, 'mcr', o);
      // Prefer concrete 8-point target routes (exclude generic fallback 'standard' & 'mcrConcealed' if better concrete route exists)
      const concrete = routes.filter(r => r.id !== 'standard' && r.id !== 'mcrConcealed');
      const primary = concrete[0] || routes[0];
      const routeUk = primary ? calculateRouteUkeire(counts34, vis, o, primary) : { shanten: baseSh, ukeire: baseUk.ukeire, tiles: baseUk.tiles };
      counts34[idx]++;

      candidates.push({
        tile,
        baseShanten: baseSh,
        baseUkeire: baseUk.ukeire,
        baseDraws: baseUk.tiles,
        bestRoute: primary,
        routeShanten: primary ? primary.shanten : baseSh,
        routeUkeire: routeUk.ukeire,
        routeDraws: routeUk.tiles,
        topRoutes: routes.slice(0, 3).map(r => ({
          id: r.id,
          suit: r.suit,
          shanten: r.shanten,
          priority: r.priority,
          label: r.label
        }))
      });
    }

    if (!candidates.length) return [];
    const minRouteSh = Math.min(...candidates.map(c => c.routeShanten));
    const minBaseSh = Math.min(...candidates.map(c => c.baseShanten));

    for (const c of candidates) {
      const routeGap = c.routeShanten - minRouteSh;
      const deadHandSpread = c.routeShanten - c.baseShanten;
      if (routeGap >= 2 || (c.baseShanten === minBaseSh && routeGap >= 1 && deadHandSpread >= 2)) {
        c.deadHandTrap = true;
        c.trapLevel = routeGap >= 2 ? 'high' : 'medium';
      } else {
        c.deadHandTrap = false;
        c.trapLevel = 'none';
      }
      // Composite MCR score: lower routeShanten is king, then higher routeUkeire, then lower baseShanten, then baseUkeire
      c.mcrScore = -c.routeShanten * 1000 + c.routeUkeire * 12 - c.baseShanten * 40 + c.baseUkeire * 2 + (c.bestRoute ? c.bestRoute.priority : 0);
    }

    candidates.sort((a, b) => b.mcrScore - a.mcrScore);
    return candidates;
  }

  const api = {
    IDX_TO_TILE,
    TILE_TO_IDX,
    to34,
    buildVisible34,
    calculateShanten,
    calculateUkeire,
    allSequencesShanten,
    allTripletsShanten,
    flushShanten,
    valueHonorShanten,
    pureStraightShanten,
    mixedStraightShanten,
    mixedShiftedChowsShanten,
    knittedStraightShanten,
    lesserKnittedShanten,
    allTypesShanten,
    allSimplesChowsShanten,
    outsideHandShanten,
    evaluateRoutes,
    calculateRouteUkeire,
    analyzeMcrDiscards,
    rankDiscards,
    evaluateClaim,
    modeOptions
  };

  global.MahjongEfficiency = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
