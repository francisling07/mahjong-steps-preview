/* Full 81-Fan WMO / EMA Chinese Official Mahjong (MCR) Adjudication Engine.
   Implements all 5 official principles: Non-Repetition (with excluded[] audit trail),
   No Rearrangement, No Identical Reuse, Once-Only Combination (spanning hyperforest),
   and Highest Score across all legal decompositions.
   Dual-loaded: browser global `MahjongMCRScore` + Node CommonJS `module.exports`. */
(function (g) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const F = isNode ? require('./mcr-fans.js') : g.MahjongMCRFans;
  const HK = isNode ? require('./hk-rules.js') : g.HKLearningRules;

  const SUITS = ['m', 'p', 's'];
  const PERMS = ['mps', 'msp', 'pms', 'psm', 'smp', 'spm'];
  const HONORS = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  const ORPHANS = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  const GREEN_SET = new Set(['s2', 's3', 's4', 's6', 's8', 'z6']);
  const REVERSIBLE_SET = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p8', 'p9', 's2', 's4', 's5', 's6', 's8', 's9', 'z7']);
  const BASIC_TILES = SUITS.flatMap(s => Array.from({ length: 9 }, (_, i) => s + (i + 1))).concat(HONORS);

  const suit = t => t && (t[0] === 'm' || t[0] === 'p' || t[0] === 's');
  const isHonor = t => t && t[0] === 'z';
  const isWind = t => /^z[1-4]$/.test(t || '');
  const isDragon = t => /^z[5-7]$/.test(t || '');
  const terminal = t => isHonor(t) || t[1] === '1' || t[1] === '9';
  const count = a => {
    const c = Object.create(null);
    for (let i = 0; i < a.length; i++) c[a[i]] = (c[a[i]] || 0) + 1;
    return c;
  };
  const fanInfo = no => F.byNo(no);
  const points = no => F.byNo(no).points;

  function decompose(h, ms) {
    const c = count(h);
    const out = [];
    const seenKeys = new Set();
    const needed = 4 - ms.length;
    const exposed = ms.map(m => ({
      type: m.type,
      tiles: m.tiles.slice().sort(),
      exposed: !m.concealed,
      concealed: !!m.concealed
    }));

    function solve(chosen, pair) {
      const keys = Object.keys(c).filter(t => c[t] > 0).sort();
      if (chosen.length === needed) {
        if (!keys.length) {
          const sig = pair + '|' + chosen.map(g => g.type[0] + g.tiles[0]).sort().join(',');
          if (!seenKeys.has(sig)) {
            seenKeys.add(sig);
            out.push({ kind: 'standard', groups: exposed.concat(chosen), pair });
          }
        }
        return;
      }
      if (!keys.length) return;
      const t = keys[0];
      if (c[t] >= 3) {
        c[t] -= 3;
        solve(chosen.concat({ type: 'pung', tiles: [t, t, t], exposed: false, concealed: true }), pair);
        c[t] += 3;
      }
      if (/^[mps][1-7]$/.test(t)) {
        const a = t[0] + (Number(t[1]) + 1);
        const b = t[0] + (Number(t[1]) + 2);
        if (c[a] > 0 && c[b] > 0) {
          c[t]--; c[a]--; c[b]--;
          solve(chosen.concat({ type: 'chow', tiles: [t, a, b], exposed: false, concealed: true }), pair);
          c[t]++; c[a]++; c[b]++;
        }
      }
    }

    for (const p of Object.keys(c).sort()) {
      if (c[p] >= 2) {
        c[p] -= 2;
        solve([], p);
        c[p] += 2;
      }
    }
    return out;
  }

  function sevenPairs(h, ms) {
    return !ms.length && h.length === 14 && Object.values(count(h)).every(n => n === 2 || n === 4);
  }

  function shiftedSeven(h, ms) {
    if (!sevenPairs(h, ms)) return false;
    const c = count(h);
    const keys = Object.keys(c).sort();
    return keys.length === 7 && keys.every((t, i) =>
      suit(t) && t[0] === keys[0][0] && Number(t[1]) === Number(keys[0][1]) + i && c[t] === 2
    );
  }

  function orphans(h, ms) {
    if (ms.length || h.length !== 14) return false;
    const c = count(h);
    return ORPHANS.every(t => c[t] >= 1) && Object.keys(c).length === 13 && Object.values(c).filter(n => n === 2).length === 1;
  }

  function nineGates(h, ms, winTile) {
    if (ms.length || h.length !== 14 || h.some(t => !suit(t) || t[0] !== h[0][0])) return false;
    const s = h[0][0];
    const checkWith = wt => {
      const c = count(h);
      if (!c[wt]) return false;
      c[wt]--;
      return c[s + '1'] === 3 && c[s + '9'] === 3 && Array.from({ length: 7 }, (_, i) => s + (i + 2)).every(t => c[t] === 1);
    };
    if (winTile) return checkWith(winTile);
    for (const t of new Set(h)) if (checkWith(t)) return true;
    return false;
  }

  function knittedInfo(h, ms) {
    if (ms.length || h.length !== 14 || new Set(h).size !== 14) return null;
    for (const perm of PERMS) {
      const suitedGrid = [1, 4, 7].map(n => perm[0] + n)
        .concat([2, 5, 8].map(n => perm[1] + n), [3, 6, 9].map(n => perm[2] + n));
      const fullGrid = HONORS.concat(suitedGrid);
      if (h.every(t => fullGrid.includes(t))) {
        const isGreater = HONORS.every(t => h.includes(t));
        const hasFullKnittedStraight = suitedGrid.every(t => h.includes(t));
        return { fanNo: isGreater ? 20 : 34, hasFullKnittedStraight, perm, suitedGrid };
      }
    }
    return null;
  }

  function knittedKind(h, ms) {
    const info = knittedInfo(h, ms);
    return info ? info.fanNo : null;
  }

  function knittedStraightLayouts(h, ms) {
    if (ms.length > 1) return [];
    const layouts = [];
    const seen = new Set();
    for (const perm of PERMS) {
      const grid = [1, 4, 7].map(n => perm[0] + n)
        .concat([2, 5, 8].map(n => perm[1] + n), [3, 6, 9].map(n => perm[2] + n));
      const c = count(h);
      if (!grid.every(t => c[t] >= 1)) continue;
      for (const t of grid) c[t]--;
      const rest = Object.entries(c).flatMap(([t, n]) => Array(n).fill(t)).sort();
      if (ms.length === 1) {
        if (rest.length === 2 && rest[0] === rest[1]) {
          const m = ms[0];
          const gObj = { type: m.type, tiles: m.tiles.slice().sort(), exposed: !m.concealed, concealed: !!m.concealed };
          const sig = perm + '|' + rest[0] + '|' + gObj.type + gObj.tiles[0];
          if (!seen.has(sig)) {
            seen.add(sig);
            layouts.push({ kind: 'knittedStraight', perm, knittedTiles: grid, groups: [gObj], pair: rest[0] });
          }
        }
        continue;
      }
      if (rest.length !== 5) continue;
      for (const p of new Set(rest)) {
        if (rest.filter(t => t === p).length < 2) continue;
        const three = rest.slice();
        three.splice(three.indexOf(p), 1);
        three.splice(three.indexOf(p), 1);
        three.sort();
        if (three.every(t => t === three[0])) {
          const sig = perm + '|' + p + '|p' + three[0];
          if (!seen.has(sig)) {
            seen.add(sig);
            layouts.push({
              kind: 'knittedStraight', perm, knittedTiles: grid,
              groups: [{ type: 'pung', tiles: three, exposed: false, concealed: true }],
              pair: p
            });
          }
        } else if (
          three.every(t => suit(t) && t[0] === three[0][0]) &&
          Number(three[0][1]) + 1 === Number(three[1][1]) &&
          Number(three[1][1]) + 1 === Number(three[2][1])
        ) {
          const sig = perm + '|' + p + '|c' + three[0];
          if (!seen.has(sig)) {
            seen.add(sig);
            layouts.push({
              kind: 'knittedStraight', perm, knittedTiles: grid,
              groups: [{ type: 'chow', tiles: three, exposed: false, concealed: true }],
              pair: p
            });
          }
        }
      }
    }
    return layouts;
  }

  function knittedStraight(h, ms) {
    return knittedStraightLayouts(h, ms).length > 0;
  }

  function validate(h, ms) {
    if (!Array.isArray(h) || !Array.isArray(ms) || ms.length > 4) return false;
    if (h.some(t => !/^[mps][1-9]$|^z[1-7]$/.test(t))) return false;
    const all = h.concat(ms.flatMap(m => (m && m.tiles) || []));
    if (all.some(t => !/^[mps][1-9]$|^z[1-7]$/.test(t))) return false;
    const c = count(all);
    if (Object.values(c).some(n => n > 4)) return false;
    if (h.length !== 14 - 3 * ms.length) return false;
    return ms.every(m => {
      if (!m || !['chow', 'pung', 'kong'].includes(m.type) || !Array.isArray(m.tiles)) return false;
      if (m.tiles.length !== (m.type === 'kong' ? 4 : 3)) return false;
      if (m.type !== 'chow') return m.tiles.every(t => t === m.tiles[0]);
      const ts = m.tiles.slice().sort();
      return ts.every(t => suit(t) && t[0] === ts[0][0]) &&
        Number(ts[0][1]) + 1 === Number(ts[1][1]) &&
        Number(ts[1][1]) + 1 === Number(ts[2][1]);
    });
  }

  function shape(h, ms) {
    return validate(h, ms) && (
      (HK && typeof HK.isWinning === 'function' ? HK.isWinning(h, ms) : decompose(h, ms).length > 0) ||
      sevenPairs(h, ms) ||
      orphans(h, ms) ||
      !!knittedInfo(h, ms) ||
      knittedStraight(h, ms)
    );
  }

  function soleWait(h, ms, winTile) {
    if (!winTile || !h.includes(winTile)) return false;
    const pre = h.slice();
    pre.splice(pre.indexOf(winTile), 1);
    const physical = count(pre.concat(ms.flatMap(m => m.tiles)));
    const waits = BASIC_TILES.filter(t => (physical[t] || 0) < 4 && shape(pre.concat(t), ms));
    return waits.length === 1 && waits[0] === winTile;
  }

  function detectWaitFan(layout, winTile) {
    if (!layout || !winTile) return null;
    if (layout.kind !== 'standard' && layout.kind !== 'knittedStraight') return null;
    if (layout.pair === winTile) return 79;
    for (const m of layout.groups) {
      if (m.type === 'chow' && !m.exposed && m.tiles.includes(winTile)) {
        const start = m.tiles[0];
        if ((start[1] === '1' && winTile === start[0] + '3') || (start[1] === '7' && winTile === start[0] + '7')) return 77;
        if (winTile === m.tiles[1]) return 78;
      }
    }
    return null;
  }

  function settlement(baseFan, flowerFan, source) {
    const score = baseFan + flowerFan;
    if (source === 'selfDraw') return { paymentEach: 8 + score, total: 3 * (8 + score), payerCount: 3 };
    return { discarder: 8 + score, others: 8, total: 24 + score };
  }

  // Enumerate all candidate multi-meld relational fans for a 4-meld standard layout.
  // Each candidate is { no, pts, melds: [idx...] } where indices refer to layout.groups (0..3).
  function collectRelationalCandidates(groups, pair) {
    const cands = [];
    const isChow = i => groups[i].type === 'chow';
    const isPung = i => groups[i].type === 'pung' || groups[i].type === 'kong';
    const head = i => groups[i].tiles[0];
    const rank = i => Number(groups[i].tiles[0][1]);
    const gSuit = i => groups[i].tiles[0][0];

    const chowIdxs = [0, 1, 2, 3].filter(isChow);
    const pungIdxs = [0, 1, 2, 3].filter(isPung);

    // --- 4-meld relational fans ---
    if (chowIdxs.length === 4) {
      const s0 = gSuit(0);
      const allSameSuit = chowIdxs.every(i => gSuit(i) === s0);
      const ranksSorted = chowIdxs.map(rank).sort((a, b) => a - b);

      // 13 一色双龙会 (64): 123, 123, 789, 789 in one suit + 55 in same suit
      if (allSameSuit && pair === s0 + '5' && ranksSorted.join(',') === '1,1,7,7') {
        cands.push({ no: 13, pts: 64, melds: [0, 1, 2, 3] });
      }
      // 14 一色四同顺 (48)
      if (allSameSuit && ranksSorted.every(r => r === ranksSorted[0])) {
        cands.push({ no: 14, pts: 48, melds: [0, 1, 2, 3] });
      }
      // 16 一色四步高 (32): step 1 or step 2
      if (allSameSuit) {
        const d1 = ranksSorted[1] - ranksSorted[0];
        if ((d1 === 1 || d1 === 2) && ranksSorted[2] - ranksSorted[1] === d1 && ranksSorted[3] - ranksSorted[2] === d1) {
          cands.push({ no: 16, pts: 32, melds: [0, 1, 2, 3] });
        }
      }
      // 29 三色双龙会 (16): 123+789 in two suits + 55 in third suit
      if (pair && suit(pair) && pair[1] === '5') {
        const otherSuits = SUITS.filter(s => s !== pair[0]);
        const need = [otherSuits[0] + '1', otherSuits[0] + '7', otherSuits[1] + '1', otherSuits[1] + '7'].sort().join(',');
        const have = chowIdxs.map(head).sort().join(',');
        if (have === need) {
          cands.push({ no: 29, pts: 16, melds: [0, 1, 2, 3] });
        }
      }
    }

    if (pungIdxs.length === 4 && pungIdxs.every(i => suit(head(i)))) {
      const s0 = gSuit(0);
      if (pungIdxs.every(i => gSuit(i) === s0)) {
        const r = pungIdxs.map(rank).sort((a, b) => a - b);
        // 15 一色四节高 (48)
        if (r[1] === r[0] + 1 && r[2] === r[1] + 1 && r[3] === r[2] + 1) {
          cands.push({ no: 15, pts: 48, melds: [0, 1, 2, 3] });
        }
      }
    }

    // --- 3-meld relational fans ---
    for (let a = 0; a < 4; a++) {
      for (let b = a + 1; b < 4; b++) {
        for (let c = b + 1; c < 4; c++) {
          const idxs = [a, b, c];
          if (idxs.every(isChow)) {
            const hs = idxs.map(head);
            const ss = idxs.map(gSuit);
            const rs = idxs.map(rank);
            const sameSuit = ss[0] === ss[1] && ss[1] === ss[2];
            const distinctSuits = new Set(ss).size === 3;
            const rSorted = rs.slice().sort((x, y) => x - y);

            // 23 一色三同顺 (24)
            if (sameSuit && rs[0] === rs[1] && rs[1] === rs[2]) {
              cands.push({ no: 23, pts: 24, melds: idxs });
            }
            // 28 清龙 (16)
            if (sameSuit && rSorted.join(',') === '1,4,7') {
              cands.push({ no: 28, pts: 16, melds: idxs });
            }
            // 30 一色三步高 (16): step 1 or step 2
            if (sameSuit && ((rSorted[1] - rSorted[0] === 1 && rSorted[2] - rSorted[1] === 1) || (rSorted[1] - rSorted[0] === 2 && rSorted[2] - rSorted[1] === 2))) {
              cands.push({ no: 30, pts: 16, melds: idxs });
            }
            // 39 花龙 (8)
            if (distinctSuits && rSorted.join(',') === '1,4,7') {
              cands.push({ no: 39, pts: 8, melds: idxs });
            }
            // 41 三色三同顺 (8)
            if (distinctSuits && rs[0] === rs[1] && rs[1] === rs[2]) {
              cands.push({ no: 41, pts: 8, melds: idxs });
            }
            // 51 三色三步高 (6)
            if (distinctSuits && rSorted[1] === rSorted[0] + 1 && rSorted[2] === rSorted[1] + 1) {
              cands.push({ no: 51, pts: 6, melds: idxs });
            }
          } else if (idxs.every(i => isPung(i) && suit(head(i)))) {
            const ss = idxs.map(gSuit);
            const rs = idxs.map(rank);
            const sameSuit = ss[0] === ss[1] && ss[1] === ss[2];
            const distinctSuits = new Set(ss).size === 3;
            const rSorted = rs.slice().sort((x, y) => x - y);

            // 24 一色三节高 (24)
            if (sameSuit && rSorted[1] === rSorted[0] + 1 && rSorted[2] === rSorted[1] + 1) {
              cands.push({ no: 24, pts: 24, melds: idxs });
            }
            // 32 三同刻 (16)
            if (distinctSuits && rs[0] === rs[1] && rs[1] === rs[2]) {
              cands.push({ no: 32, pts: 16, melds: idxs });
            }
            // 42 三色三节高 (8)
            if (distinctSuits && rSorted[1] === rSorted[0] + 1 && rSorted[2] === rSorted[1] + 1) {
              cands.push({ no: 42, pts: 8, melds: idxs });
            }
          }
        }
      }
    }

    // --- 2-meld relational fans ---
    for (let a = 0; a < 4; a++) {
      for (let b = a + 1; b < 4; b++) {
        const idxs = [a, b];
        if (isChow(a) && isChow(b)) {
          const sa = gSuit(a), sb = gSuit(b);
          const ra = rank(a), rb = rank(b);
          const lo = Math.min(ra, rb), hi = Math.max(ra, rb);
          // 69 一般高 (1)
          if (sa === sb && ra === rb) cands.push({ no: 69, pts: 1, melds: idxs });
          // 70 喜相逢 (1)
          if (sa !== sb && ra === rb) cands.push({ no: 70, pts: 1, melds: idxs });
          // 71 连六 (1)
          if (sa === sb && hi - lo === 3) cands.push({ no: 71, pts: 1, melds: idxs });
          // 72 老少副 (1)
          if (sa === sb && lo === 1 && hi === 7) cands.push({ no: 72, pts: 1, melds: idxs });
        } else if (isPung(a) && isPung(b) && suit(head(a)) && suit(head(b))) {
          // 65 双同刻 (2)
          if (gSuit(a) !== gSuit(b) && rank(a) === rank(b)) {
            cands.push({ no: 65, pts: 2, melds: idxs });
          }
        }
      }
    }
    return cands;
  }

  // Exact WMO Once-Only Principle (套算一次) + No Identical Reuse (不得相同) + Highest Score (就高不就低):
  // Pack relational hyperedges into a maximum-weight acyclic hyperforest over {0, 1, 2, 3}.
  function solveRelationalPacking(cands) {
    if (!cands.length) return { chosen: [], rejected: [] };
    // Sort highest points first, larger meld span first, lower fan no first
    const ordered = cands.slice().sort((a, b) => b.pts - a.pts || b.melds.length - a.melds.length || a.no - b.no);

    let bestScore = -1;
    let bestChosen = [];

    function findRoot(parent, x) {
      while (parent[x] !== x) x = parent[x];
      return x;
    }

    function canAdd(parent, melds) {
      const roots = new Set();
      for (let i = 0; i < melds.length; i++) {
        const r = findRoot(parent, melds[i]);
        if (roots.has(r)) return false;
        roots.add(r);
      }
      return true;
    }

    function mergeAll(parent, melds) {
      const next = parent.slice();
      const r0 = findRoot(next, melds[0]);
      for (let i = 1; i < melds.length; i++) {
        next[findRoot(next, melds[i])] = r0;
      }
      return next;
    }

    function dfs(idx, parent, chosen, score, compsLeft) {
      if (score > bestScore || (score === bestScore && chosen.length < bestChosen.length)) {
        bestScore = score;
        bestChosen = chosen.slice();
      }
      if (idx >= ordered.length || compsLeft <= 1) return;

      // Upper bound pruning: remaining merges <= compsLeft - 1
      let upper = score;
      let rem = compsLeft - 1;
      for (let k = idx; k < ordered.length && rem > 0; k++) {
        upper += ordered[k].pts;
        rem -= (ordered[k].melds.length - 1);
      }
      if (upper < bestScore) return;

      const cand = ordered[idx];
      if (canAdd(parent, cand.melds)) {
        chosen.push(cand);
        dfs(idx + 1, mergeAll(parent, cand.melds), chosen, score + cand.pts, compsLeft - (cand.melds.length - 1));
        chosen.pop();
      }
      dfs(idx + 1, parent, chosen, score, compsLeft);
    }

    dfs(0, [0, 1, 2, 3], [], 0, 4);

    // Record rejected candidates with the highest-scoring chosen blocker sharing melds with them
    const chosenSet = new Set(bestChosen);
    const rejected = [];
    for (const c of ordered) {
      if (chosenSet.has(c)) continue;
      // Find a chosen fan that overlaps >= 1 meld (prefer subset blocker, then largest overlap)
      let blocker = null;
      let bestOverlap = 0;
      for (const ch of bestChosen) {
        const overlap = c.melds.filter(m => ch.melds.includes(m)).length;
        if (overlap > bestOverlap || (overlap === bestOverlap && blocker && ch.pts > blocker.pts)) {
          bestOverlap = overlap;
          blocker = ch;
        }
      }
      if (blocker) {
        const isSubset = c.melds.every(m => blocker.melds.includes(m));
        rejected.push({
          no: c.no,
          excludedByNo: blocker.no,
          reasonKey: isSubset ? 'implied' : 'once-only'
        });
      }
    }

    return { chosen: bestChosen, rejected };
  }

  // Official WMO Non-Repetition implication map: fanNo -> array of fanNos implied/excluded by it.
  // Note: relational sub-fans (69/70/71/72/65/23/24/30) are already enforced by hyperforest packing,
  // and still kept here for cross-category exclusions (e.g. 14 -> 64, 13 -> 22/63/76, etc.).
  const NON_REPETITION = {
    1: [38, 49, 60, 61, 73],
    2: [54, 59],
    4: [22, 62, 73, 76, 79],
    5: [17, 48, 57, 67, 74, 79],
    6: [19, 22, 62, 76, 79],
    7: [52, 62, 79],
    8: [18, 49, 55, 73, 76],
    9: [38],
    10: [54, 59],
    11: [49, 55, 73],
    12: [33, 49, 62, 66],
    13: [19, 22, 63, 69, 72, 76],
    14: [23, 24, 64, 69],
    15: [23, 24, 49],
    16: [30, 71, 72],
    17: [48, 57, 67, 74],
    18: [49, 55, 73],
    19: [62, 79],
    20: [34, 52, 62, 79],
    21: [49, 68, 76],
    22: [76],
    23: [24, 69],
    24: [23],
    25: [36, 76],
    26: [68, 76],
    27: [37, 76],
    29: [63, 70, 72, 76],
    31: [68, 76],
    33: [66],
    34: [52, 62, 79],
    36: [76],
    37: [76],
    40: [75],
    44: [80],
    46: [80],
    47: [58],
    48: [66, 67],
    53: [79],
    54: [59],
    56: [62, 80],
    57: [74],
    63: [76],
    68: [76]
  };

  function evaluateLayout(layout, h, ms, all, cts, ctx, onlyWait) {
    const source = ctx.source === 'discard' ? 'discard' : 'selfDraw';
    const roundWind = ctx.roundWind || 'z1';
    const seatWind = ctx.seatWind || 'z1';
    const isConcealedHand = ms.every(m => m.type === 'kong' && m.concealed);
    const allExposedMelds = ms.length === 4 && ms.every(m => !m.concealed);

    const found = []; // array of fan numbers
    const directExcluded = []; // { no, excludedByNo, reasonKey }
    const add = (no, n = 1) => {
      for (let i = 0; i < n; i++) found.push(no);
    };
    const addEx = (no, byNo, reasonKey) => {
      directExcluded.push({ no, excludedByNo: byNo, reasonKey: reasonKey || 'implied' });
    };

    const suits = new Set(all.filter(suit).map(t => t[0]));
    const hasHonors = all.some(isHonor);
    const kind = layout.kind;
    let usedOnceOnly = false;

    // 1. Special hand patterns & layout-specific fans
    if (kind === 'nineGates') {
      add(4);
      // Record classic non-repetition educational items
      addEx(22, 4, 'implied');
      addEx(76, 4, 'implied');
      if (source === 'discard') addEx(62, 4, 'implied');
      addEx(73, 4, 'implied');
    } else if (kind === 'orphans') {
      add(7);
      addEx(52, 7, 'implied');
      if (source === 'discard') addEx(62, 7, 'implied');
      if (onlyWait) addEx(79, 7, 'implied');
    } else if (kind === 'shiftedSeven') {
      add(6);
      addEx(19, 6, 'implied');
      addEx(22, 6, 'implied');
      addEx(76, 6, 'implied');
      if (source === 'discard') addEx(62, 6, 'implied');
      if (onlyWait) addEx(79, 6, 'implied');
      // Shifted seven pairs can still combine with All Green / Reversible / Upper / Lower / All Simples
      if (all.every(t => GREEN_SET.has(t))) add(3);
      if (all.every(t => REVERSIBLE_SET.has(t))) add(40);
      if (all.every(t => suit(t) && ![1, 9].includes(Number(t[1])))) add(68);
    } else if (kind === 'knitted') {
      add(layout.fanNo); // 20 or 34
      if (layout.fanNo === 20) addEx(34, 20, 'implied');
      if (layout.fanNo === 34 && layout.hasFullKnittedStraight) add(35);
      addEx(52, layout.fanNo, 'implied');
      if (source === 'discard') addEx(62, layout.fanNo, 'implied');
      if (onlyWait) addEx(79, layout.fanNo, 'implied');
    } else if (kind === 'sevenPairs') {
      add(19);
      if (source === 'discard') addEx(62, 19, 'implied');
      if (onlyWait) addEx(79, 19, 'implied');
      // Composition fans that combine with Seven Pairs
      if (all.every(t => GREEN_SET.has(t))) add(3);
      if (all.every(t => REVERSIBLE_SET.has(t))) add(40);
      if (all.every(isHonor)) add(11);
      if (suits.size === 1 && !hasHonors) add(22);
      else if (suits.size === 1 && hasHonors) add(50);
      if (all.every(t => suit(t) && Number(t[1]) >= 7)) add(25);
      if (all.every(t => suit(t) && Number(t[1]) <= 3)) add(27);
      if (all.every(t => suit(t) && Number(t[1]) >= 4 && Number(t[1]) <= 6)) add(26);
      if (all.every(t => suit(t) && Number(t[1]) >= 6)) add(36);
      if (all.every(t => suit(t) && Number(t[1]) <= 4)) add(37);
      if (all.every(t => suit(t) && ![1, 9].includes(Number(t[1])))) add(68);
      if (suits.size === 3 && all.some(isWind) && all.some(isDragon)) add(52);
      if (suits.size === 2) add(75);
      if (!hasHonors) add(76);
      for (const n of Object.values(cts)) if (n === 4) add(64);
    } else if (kind === 'knittedStraight') {
      add(35);
      const grp = layout.groups[0];
      const pair = layout.pair;
      const pungs = grp.type === 'pung' || grp.type === 'kong' ? [grp] : [];
      const kongs = grp.type === 'kong' ? [grp] : [];
      // All Chows (平和): knitted straight (3 chows) + 1 chow + suited pair
      if (grp.type === 'chow' && suit(pair)) add(63);
      if (suits.size === 3 && all.some(isWind) && all.some(isDragon)) add(52);
      if (!hasHonors) add(76);
      if (kongs.length === 1) add(kongs[0].concealed ? 67 : 74);
      // Pung fans on extraGroup
      for (const p of pungs) {
        const pt = p.tiles[0];
        if (isDragon(pt)) {
          add(59);
          addEx(73, 59, 'implied');
        } else if (isWind(pt)) {
          let countedWind = false;
          if (pt === roundWind) { add(60); countedWind = true; addEx(73, 60, 'implied'); }
          if (pt === seatWind) { add(61); countedWind = true; addEx(73, 61, 'implied'); }
          if (!countedWind) add(73);
        } else if (terminal(pt)) {
          add(73);
        }
      }
      if (onlyWait) {
        const wf = detectWaitFan(layout, ctx.winTile);
        if (wf) add(wf);
      }
    } else if (kind === 'standard') {
      const groups = layout.groups;
      const pair = layout.pair;
      const pungs = groups.filter(x => x.type === 'pung' || x.type === 'kong');
      const chows = groups.filter(x => x.type === 'chow');
      const kongs = groups.filter(x => x.type === 'kong');
      const pungTiles = pungs.map(x => x.tiles[0]);
      const winds = pungTiles.filter(isWind);
      const dragons = pungTiles.filter(isDragon);

      // Composition & set-wide fans
      if (all.every(t => GREEN_SET.has(t))) add(3);
      if (all.every(t => REVERSIBLE_SET.has(t))) add(40);
      if (kongs.length === 4) add(5);
      else if (kongs.length === 3) add(17);

      if (winds.length === 4) add(1);
      else if (winds.length === 3 && isWind(pair) && !winds.includes(pair)) add(9);
      else if (winds.length === 3) add(38);

      if (dragons.length === 3) add(2);
      else if (dragons.length === 2 && isDragon(pair) && !dragons.includes(pair)) add(10);
      else if (dragons.length === 2) add(54);

      if (all.every(isHonor)) add(11);
      if (all.every(t => suit(t) && (t[1] === '1' || t[1] === '9')) && pungs.length === 4) add(8);
      if (all.every(terminal) && hasHonors && all.some(suit) && pungs.length === 4) add(18);
      if (all.every(t => suit(t) && ['2', '4', '6', '8'].includes(t[1])) && pungs.length === 4) add(21);

      if (pungs.length === 4) add(49);
      if (chows.length === 4 && pair && suit(pair)) add(63);

      if (suits.size === 1 && !hasHonors) add(22);
      else if (suits.size === 1 && hasHonors) add(50);

      if (all.every(t => suit(t) && Number(t[1]) >= 7)) add(25);
      if (all.every(t => suit(t) && Number(t[1]) <= 3)) add(27);
      if (all.every(t => suit(t) && Number(t[1]) >= 4 && Number(t[1]) <= 6)) add(26);
      if (all.every(t => suit(t) && Number(t[1]) >= 6)) add(36);
      if (all.every(t => suit(t) && Number(t[1]) <= 4)) add(37);

      if (all.every(t => suit(t) && ![1, 9].includes(Number(t[1])))) add(68);
      if (groups.every(x => x.tiles.some(terminal)) && pair && terminal(pair)) add(55);
      if (groups.every(x => x.tiles.some(t => t[1] === '5')) && pair && pair[1] === '5') add(31);
      if (suits.size === 3 && all.some(isWind) && all.some(isDragon)) add(52);
      if (allExposedMelds && source === 'discard' && (!ctx.winTile || pair === ctx.winTile)) add(53);

      // Kongs (when < 3 kongs)
      const concealedKongs = kongs.filter(x => x.concealed).length;
      const exposedKongs = kongs.filter(x => !x.concealed).length;
      if (kongs.length < 3) {
        if (concealedKongs === 2) add(48);
        else if (concealedKongs === 1) add(67);
        if (exposedKongs === 2) add(57);
        else if (exposedKongs === 1) add(74);
      } else {
        // Record excluded lower kong fans for transparency when 3 or 4 kongs
        const killer = kongs.length === 4 ? 5 : 17;
        if (concealedKongs >= 2) addEx(48, killer, 'implied');
        else if (concealedKongs === 1) addEx(67, killer, 'implied');
        if (exposedKongs >= 2) addEx(57, killer, 'implied');
        else if (exposedKongs === 1) addEx(74, killer, 'implied');
      }

      // Concealed pungs (careful with discard-completed pung!)
      // If winTile is in a concealed pung AND NOT also in the pair or a concealed chow, that pung was completed by discard (not concealed).
      const winInPairOrChow = ctx.winTile && (
        pair === ctx.winTile ||
        chows.some(x => !x.exposed && x.tiles.includes(ctx.winTile))
      );
      let discardConsumed = false;
      let concealedPungCount = 0;
      for (const p of pungs) {
        if (p.type === 'kong') {
          if (p.concealed) concealedPungCount++;
          continue;
        }
        if (p.exposed) continue;
        if (source === 'discard' && ctx.winTile && p.tiles[0] === ctx.winTile && !winInPairOrChow && !discardConsumed) {
          discardConsumed = true;
          continue;
        }
        concealedPungCount++;
      }
      if (concealedPungCount === 4) add(12);
      else if (concealedPungCount === 3) add(33);
      else if (concealedPungCount === 2) add(66);

      // Individual Dragon / Wind / Terminal Pungs (per-pung exclusion of 73!)
      for (const pt of pungTiles) {
        if (isDragon(pt)) {
          add(59);
          // 73 is implied by 59 (or 2/10/54)
          if (dragons.length === 1) addEx(73, 59, 'implied');
        } else if (isWind(pt)) {
          let windScoredBy = null;
          if (pt === roundWind) { add(60); windScoredBy = 60; }
          if (pt === seatWind) { add(61); windScoredBy = windScoredBy || 61; }
          if (windScoredBy) {
            if (winds.length < 4) addEx(73, windScoredBy, 'implied');
          } else {
            add(73);
          }
        } else if (terminal(pt)) {
          add(73);
        }
      }

      // 64 四归一 (Tile Hog): 4 copies across hand/melds, not a kong
      for (const [t, n] of Object.entries(cts)) {
        if (n === 4 && !kongs.some(x => x.tiles[0] === t)) add(64);
      }

      // Multi-meld relational fans solved by exact WMO Once-Only hyperforest packing
      const relCands = collectRelationalCandidates(groups, pair);
      const packed = solveRelationalPacking(relCands);
      for (const ch of packed.chosen) add(ch.no);
      if (packed.rejected.length) {
        for (const r of packed.rejected) {
          if (r.reasonKey === 'once-only') usedOnceOnly = true;
          addEx(r.no, r.excludedByNo, r.reasonKey);
        }
      }

      if (suits.size === 2) add(75);
      if (!hasHonors) add(76);

      if (onlyWait) {
        const wf = detectWaitFan(layout, ctx.winTile);
        if (wf) add(wf);
      }
    }

    // 2. Hand-wide concealed / win-method fans (shared across all layouts)
    if (isConcealedHand) {
      add(source === 'selfDraw' ? 56 : 62);
    }
    if (ctx.method === 'last-draw' && source === 'selfDraw') add(44);
    if (ctx.method === 'last-discard' && source === 'discard') add(45);
    if (ctx.method === 'kong-replacement' && source === 'selfDraw') add(46);
    if (ctx.method === 'rob-kong' && source === 'discard') add(47);
    if (ctx.lastTile === true) add(58);
    if (source === 'selfDraw') add(80);

    // 3. Apply Official Non-Repetition Principle (不重复原则) + capture excluded[] audit trail
    // Determine highest-scoring blocker for each excluded fan no
    const blockerMap = Object.create(null); // fanNo -> { byNo, byPts }
    for (const no of found) {
      const exList = NON_REPETITION[no];
      if (!exList) continue;
      const byPts = points(no);
      for (const exNo of exList) {
        if (!blockerMap[exNo] || byPts > blockerMap[exNo].byPts) {
          blockerMap[exNo] = { byNo: no, byPts };
        }
      }
    }

    const excludedList = [];
    const seenExKey = new Set();
    const recordExcluded = (no, byNo, reasonKey) => {
      if (no === byNo) return;
      const key = `${no}|${byNo}`;
      if (seenExKey.has(key)) return;
      seenExKey.add(key);
      const info = fanInfo(no);
      const byInfo = fanInfo(byNo);
      if (!info || !byInfo) return;
      excludedList.push({
        no,
        fan: info.points,
        name: info.name,
        excludedByNo: byNo,
        excludedByName: byInfo.name,
        reasonKey: reasonKey || 'implied'
      });
    };

    const selected = [];
    const seenSingle = new Set();
    const REPEATABLE = new Set([59, 64, 65, 69, 70, 71, 72, 73, 74]);

    for (const no of found) {
      if (blockerMap[no]) {
        recordExcluded(no, blockerMap[no].byNo, 'implied');
        continue;
      }
      if (!REPEATABLE.has(no)) {
        if (seenSingle.has(no)) continue;
        seenSingle.add(no);
      }
      selected.push(no);
    }

    // Add direct exclusions (hyperforest once-only rejections, per-pung 73 exclusions, special hand implied fans)
    const selectedSet = new Set(selected);
    for (const d of directExcluded) {
      // Only include if the blocker itself survived into selected (or if it's a relational/per-pung exclusion)
      if (!selectedSet.has(d.excludedByNo)) continue;
      // Avoid showing a fan as excluded if that same fan was actually counted elsewhere (unless once-only duplicate)
      if (selectedSet.has(d.no) && d.reasonKey !== 'once-only') continue;
      recordExcluded(d.no, d.excludedByNo, d.reasonKey);
    }

    // 4. Chicken Hand (43 无番和, 8 pts): ONLY when zero non-flower fans were scored!
    if (selected.length === 0) {
      selected.push(43);
    }

    // Sort breakdown highest points first, then official fan number
    selected.sort((a, b) => points(b) - points(a) || a - b);
    excludedList.sort((a, b) => b.fan - a.fan || a.no - b.no);

    const baseFan = selected.reduce((sum, no) => sum + points(no), 0);
    const principlesApplied = [];
    if (excludedList.some(x => x.reasonKey === 'implied')) principlesApplied.push('non-repetition');
    if (usedOnceOnly || excludedList.some(x => x.reasonKey === 'once-only')) principlesApplied.push('once-only');

    return {
      layout,
      baseFan,
      breakdown: selected.map(no => ({ no, fan: points(no), name: fanInfo(no).name })),
      excluded: excludedList,
      principlesApplied
    };
  }

  function evaluate(h, ms, ctx = {}) {
    const melds = Array.isArray(ms) ? ms : [];
    if (!shape(h, melds)) {
      return {
        shapeValid: false,
        coverage: 'full',
        legal: false,
        baseFan: 0,
        flowerFan: 0,
        totalFan: 0,
        breakdown: [],
        excluded: [],
        principlesApplied: [],
        reason: 'invalid-shape',
        settlement: null
      };
    }

    const source = ctx.source === 'discard' ? 'discard' : 'selfDraw';
    const all = h.concat(melds.flatMap(m => m.tiles));
    const cts = count(all);
    const f = Number.isInteger(ctx.flowers) ? Math.max(0, Math.min(8, ctx.flowers)) : 0;
    const onlyWait = soleWait(h, melds, ctx.winTile);

    // Build ALL competing legal layouts (Highest Score / 就高不就低)
    const candidateLayouts = [];
    if (nineGates(h, melds, ctx.winTile)) candidateLayouts.push({ kind: 'nineGates', groups: [], pair: null });
    if (orphans(h, melds)) candidateLayouts.push({ kind: 'orphans', groups: [], pair: null });
    if (shiftedSeven(h, melds)) candidateLayouts.push({ kind: 'shiftedSeven', groups: [], pair: null });
    if (sevenPairs(h, melds)) candidateLayouts.push({ kind: 'sevenPairs', groups: [], pair: null });
    const kInfo = knittedInfo(h, melds);
    if (kInfo) candidateLayouts.push({ kind: 'knitted', fanNo: kInfo.fanNo, hasFullKnittedStraight: kInfo.hasFullKnittedStraight, groups: [], pair: null });
    for (const kl of knittedStraightLayouts(h, melds)) candidateLayouts.push(kl);
    for (const sl of decompose(h, melds)) candidateLayouts.push(sl);

    let best = null;
    for (const layout of candidateLayouts) {
      const res = evaluateLayout(layout, h, melds, all, cts, ctx, onlyWait);
      if (!best || res.baseFan > best.baseFan) best = res;
    }

    const baseFan = best ? best.baseFan : 0;
    const legal = baseFan >= 8;
    const flowerFan = f;
    const principles = best ? best.principlesApplied.slice() : [];
    if (candidateLayouts.length > 1 && !principles.includes('highest-score')) {
      principles.push('highest-score');
    }

    return {
      shapeValid: true,
      coverage: 'full',
      legal,
      baseFan,
      flowerFan,
      totalFan: legal ? baseFan + flowerFan : baseFan,
      breakdown: best ? best.breakdown : [],
      excluded: best ? best.excluded : [],
      principlesApplied: principles,
      layout: best ? best.layout : null,
      reason: legal ? null : 'below-minimum-8',
      settlement: legal ? settlement(baseFan, flowerFan, source) : null
    };
  }

  function manual(h, ms, ctx, fanNos) {
    if (
      !shape(h, ms) ||
      !Array.isArray(fanNos) ||
      !fanNos.length ||
      new Set(fanNos).size !== fanNos.length ||
      fanNos.some(no => !Number.isInteger(no) || no < 1 || no > 80 || !F.byNo(no))
    ) return null;
    const baseFan = fanNos.reduce((n, no) => n + points(no), 0);
    if (baseFan < 8) return null;
    const flowerFan = Number.isInteger(ctx.flowers) ? Math.max(0, Math.min(8, ctx.flowers)) : 0;
    const source = ctx.source === 'discard' ? 'discard' : 'selfDraw';
    return {
      shapeValid: true,
      coverage: 'self-reviewed',
      legal: true,
      baseFan,
      flowerFan,
      totalFan: baseFan + flowerFan,
      breakdown: fanNos.map(no => ({ no, fan: points(no), name: F.byNo(no).name })),
      excluded: [],
      principlesApplied: [],
      reason: null,
      settlement: settlement(baseFan, flowerFan, source)
    };
  }

  const api = {
    evaluate,
    manual,
    shape,
    decompose,
    settlement,
    sevenPairs,
    shiftedSeven,
    orphans,
    nineGates,
    knittedKind,
    knittedStraight,
    NON_REPETITION
  };
  g.MahjongMCRScore = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
