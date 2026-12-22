/* Comprehensive 40-case WMO / EMA MCR 81-Fan Adjudication Test Suite.
   Covers all 5 official principles (Non-Repetition + excluded[], No Rearrangement,
   No Identical Reuse, Once-Only Combination, Highest Score) and classic trap hands.
   Run: node tests/mcr-score.test.cjs */
'use strict';

const assert = require('node:assert/strict');
const Score = require('../course/mcr-score.js');

const hasFan = (res, no) => res.breakdown.some(x => x.no === no);
const countFan = (res, no) => res.breakdown.filter(x => x.no === no).length;
const hasExcluded = (res, no, byNo) =>
  res.excluded.some(x => x.no === no && (byNo === undefined || x.excludedByNo === byNo));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error(`FAIL [${name}]: ${err.message}`);
    throw err;
  }
}

// 1. 连七对自摸（不计清一色/门清/单调将，自摸计不求人）
test('01. Seven Shifted Pairs (self-draw adds Fully Concealed Hand)', () => {
  const h = ['m2', 'm2', 'm3', 'm3', 'm4', 'm4', 'm5', 'm5', 'm6', 'm6', 'm7', 'm7', 'm8', 'm8'];
  const r = Score.evaluate(h, [], { source: 'selfDraw', winTile: 'm5' });
  assert.equal(r.legal, true);
  assert.equal(r.coverage, 'full');
  assert.ok(hasFan(r, 6) && hasFan(r, 56) && hasFan(r, 68), '连七对(88)+不求人(4)+断幺(2)');
  assert.ok(!hasFan(r, 19) && !hasFan(r, 22) && !hasFan(r, 62) && !hasFan(r, 79) && !hasFan(r, 80));
  assert.ok(hasExcluded(r, 22, 6) && hasExcluded(r, 80, 56));
});

// 2. 连七对点炮（含 1-7 不带断幺）
test('02. Seven Shifted Pairs (discard win = 88 pts)', () => {
  const h = ['p1', 'p1', 'p2', 'p2', 'p3', 'p3', 'p4', 'p4', 'p5', 'p5', 'p6', 'p6', 'p7', 'p7'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'p7' });
  assert.equal(r.baseFan, 88);
  assert.ok(hasFan(r, 6) && !hasFan(r, 22) && !hasFan(r, 62) && !hasFan(r, 76));
  assert.ok(hasExcluded(r, 22, 6) && hasExcluded(r, 62, 6));
});

// 3. 九莲宝灯点炮
test('03. Nine Gates (discard win = 88 pts, excludes Full Flush/Concealed/Terminal Pung)', () => {
  const h = ['m1', 'm1', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm9', 'm9', 'm5'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'm5' });
  assert.equal(r.baseFan, 88);
  assert.ok(hasFan(r, 4) && !hasFan(r, 22) && !hasFan(r, 62) && !hasFan(r, 73));
  assert.ok(hasExcluded(r, 22, 4) && hasExcluded(r, 62, 4) && hasExcluded(r, 73, 4));
});

// 4. 九莲宝灯自摸
test('04. Nine Gates (self-draw = 88 + 4 Fully Concealed = 92 pts)', () => {
  const h = ['s1', 's1', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's9', 's9', 's1'];
  const r = Score.evaluate(h, [], { source: 'selfDraw', winTile: 's1' });
  assert.equal(r.baseFan, 92);
  assert.ok(hasFan(r, 4) && hasFan(r, 56) && !hasFan(r, 80));
});

// 5. 大四喜（不计三风刻/碰碰和/圈风/门风/幺九刻）
test('05. Big Four Winds excludes Lesser Winds/All Pungs/Round & Seat Wind/Terminal Pung', () => {
  const h = ['m5', 'm5'];
  const ms = [
    { type: 'pung', tiles: ['z1', 'z1', 'z1'], concealed: false },
    { type: 'pung', tiles: ['z2', 'z2', 'z2'], concealed: false },
    { type: 'pung', tiles: ['z3', 'z3', 'z3'], concealed: false },
    { type: 'pung', tiles: ['z4', 'z4', 'z4'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm5', roundWind: 'z1', seatWind: 'z2' });
  assert.ok(hasFan(r, 1) && hasFan(r, 50) && hasFan(r, 53)); // 大四喜88 + 混一色6 + 全求人6 = 100
  assert.equal(r.baseFan, 100);
  assert.ok(!hasFan(r, 38) && !hasFan(r, 49) && !hasFan(r, 60) && !hasFan(r, 61) && !hasFan(r, 73) && !hasFan(r, 79));
  assert.ok(hasExcluded(r, 49, 1) && hasExcluded(r, 60, 1) && hasExcluded(r, 61, 1));
});

// 6. 小四喜（不计三风刻，另计圈风/门风）
test('06. Little Four Winds excludes Big Three Winds but keeps Round/Seat Wind', () => {
  const h = ['m2', 'm3', 'm4', 'z4', 'z4'];
  const ms = [
    { type: 'pung', tiles: ['z1', 'z1', 'z1'], concealed: false },
    { type: 'pung', tiles: ['z2', 'z2', 'z2'], concealed: false },
    { type: 'pung', tiles: ['z3', 'z3', 'z3'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm4', roundWind: 'z1', seatWind: 'z2' });
  assert.ok(hasFan(r, 9) && hasFan(r, 50) && hasFan(r, 60) && hasFan(r, 61) && hasFan(r, 73));
  assert.ok(!hasFan(r, 38));
});

// 7. 大三元（不计双箭刻/箭刻；独立 1/9 刻仍计幺九刻）
test('07. Big Three Dragons excludes Dragon Pungs, keeps independent Terminal Pung', () => {
  const h = ['m1', 'm1', 'm1', 'p5', 'p5'];
  const ms = [
    { type: 'pung', tiles: ['z5', 'z5', 'z5'], concealed: false },
    { type: 'pung', tiles: ['z6', 'z6', 'z6'], concealed: false },
    { type: 'pung', tiles: ['z7', 'z7', 'z7'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'p5' });
  assert.ok(hasFan(r, 2) && hasFan(r, 49) && hasFan(r, 73) && hasFan(r, 75));
  assert.ok(!hasFan(r, 54) && !hasFan(r, 59));
  assert.ok(hasExcluded(r, 59, 2));
});

// 8. 小三元
test('08. Little Three Dragons excludes Two Dragon Pungs & Dragon Pung', () => {
  const h = ['m2', 'm3', 'm4', 'p6', 'p7', 'p8', 'z7', 'z7'];
  const ms = [
    { type: 'pung', tiles: ['z5', 'z5', 'z5'], concealed: false },
    { type: 'pung', tiles: ['z6', 'z6', 'z6'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm4' });
  assert.ok(hasFan(r, 10) && hasFan(r, 75));
  assert.ok(!hasFan(r, 54) && !hasFan(r, 59));
});

// 9. 绿一色不含发财（叠加清一色 88+24）
test('09. All Green without Green Dragon combines with Full Flush', () => {
  const h = ['s2', 's3', 's4', 's2', 's3', 's4', 's6', 's6', 's6', 's8', 's8'];
  const ms = [{ type: 'pung', tiles: ['s8', 's8', 's8'], concealed: false }]; // wait: 5 s8 invalid; use s6/s8 properly
  const hValid = ['s2', 's3', 's4', 's2', 's3', 's4', 's6', 's6', 's6', 's8', 's8'];
  const msValid = [{ type: 'pung', tiles: ['s4', 's4', 's4'], concealed: false }];
  // s4 used 5 times -> use s2,s3,s4 x2 + s666 + s888 + s22? s2 used 4x ok!
  const hClean = ['s2', 's3', 's4', 's2', 's3', 's4', 's8', 's8', 's8', 's2', 's2'];
  const msClean = [{ type: 'pung', tiles: ['s6', 's6', 's6'], concealed: false }];
  const r = Score.evaluate(hClean, msClean, { source: 'discard', winTile: 's8' });
  assert.ok(hasFan(r, 3) && hasFan(r, 22) && hasFan(r, 68) && hasFan(r, 69) && hasFan(r, 64));
  assert.ok(!hasFan(r, 50) && !hasFan(r, 76));
});

// 10. 绿一色含发财（叠加混一色 88+6 + 箭刻 2）
test('10. All Green with Green Dragon combines with Half Flush + Dragon Pung', () => {
  const h = ['s2', 's3', 's4', 's6', 's6', 's6', 's8', 's8', 's8', 's2', 's2'];
  const ms = [{ type: 'pung', tiles: ['z6', 'z6', 'z6'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's4' });
  assert.ok(hasFan(r, 3) && hasFan(r, 50) && hasFan(r, 59) && hasFan(r, 66));
  assert.ok(!hasFan(r, 22) && !hasFan(r, 75));
});

// 11. 一色双龙会（64 分，不计七对/清一色/平和/无字/一般高/老少副）
test('11. Pure Terminal Chows (64 pts) excludes Seven Pairs/Full Flush/All Chows/No Honors/Double/Terminal Chows', () => {
  const h = ['m1', 'm2', 'm3', 'm1', 'm2', 'm3', 'm7', 'm8', 'm9', 'm7', 'm8', 'm9', 'm5', 'm5'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'm5' });
  assert.ok(hasFan(r, 13) && hasFan(r, 62) && hasFan(r, 79));
  assert.equal(r.baseFan, 67); // 64 + 门前清 2 + 单调将 1 = 67
  assert.ok(!hasFan(r, 19) && !hasFan(r, 22) && !hasFan(r, 63) && !hasFan(r, 69) && !hasFan(r, 72) && !hasFan(r, 76));
});

// 12. 三色双龙会（16 分，不计喜相逢/老少副/平和/无字）
test('12. Three-Suited Terminal Chows (16 pts) excludes Mixed Double/Terminal Chows/All Chows/No Honors', () => {
  const h = ['m1', 'm2', 'm3', 'm7', 'm8', 'm9', 'p1', 'p2', 'p3', 's5', 's5'];
  const ms = [{ type: 'chow', tiles: ['p7', 'p8', 'p9'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm2' });
  assert.ok(hasFan(r, 29) && hasFan(r, 78));
  assert.equal(r.baseFan, 17); // 16 + 坎张 1
  assert.ok(!hasFan(r, 63) && !hasFan(r, 70) && !hasFan(r, 72) && !hasFan(r, 76));
  assert.ok(hasExcluded(r, 63, 29) && hasExcluded(r, 76, 29));
});

// 13. 一色四同顺（48 分，排除四归一 64）
test('13. Quadruple Chow (48 pts) excludes Tile Hog (64) & Pure Double Chow (69)', () => {
  const h = ['m2', 'm3', 'm4', 'm2', 'm3', 'm4', 'm2', 'm3', 'm4', 'p5', 'p5'];
  const ms = [{ type: 'chow', tiles: ['m2', 'm3', 'm4'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm4' });
  assert.ok(hasFan(r, 14) && hasFan(r, 63) && hasFan(r, 68) && hasFan(r, 75));
  assert.ok(!hasFan(r, 64) && !hasFan(r, 69) && !hasFan(r, 23));
  assert.ok(hasExcluded(r, 64, 14));
});

// 14. 一色四节高（48 分，不计碰碰和）
test('14. Four Pure Shifted Pungs (48 pts) excludes All Pungs', () => {
  const h = ['p2', 'p2', 'p2', 'p3', 'p3', 'p3', 'p4', 'p4', 'p4', 'z1', 'z1'];
  const ms = [{ type: 'pung', tiles: ['p5', 'p5', 'p5'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'z1' });
  assert.ok(hasFan(r, 15) && hasFan(r, 33) && hasFan(r, 50));
  assert.ok(!hasFan(r, 49) && !hasFan(r, 24));
  assert.ok(hasExcluded(r, 49, 15));
});

// 15. 一色四步高（32 分，不计一色三步高/连六/老少副）
test('15. Four Pure Shifted Chows (32 pts) excludes Three Shifted / Short Straight / Terminal Chows', () => {
  const h = ['s1', 's2', 's3', 's3', 's4', 's5', 's5', 's6', 's7', 'm2', 'm2'];
  const ms = [{ type: 'chow', tiles: ['s7', 's8', 's9'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's5' });
  assert.ok(hasFan(r, 16) && hasFan(r, 63) && hasFan(r, 75));
  assert.ok(!hasFan(r, 30) && !hasFan(r, 71) && !hasFan(r, 72));
});

// 16. 就高不就低：暗手 222333444m 选 一色三节高(24)+三暗刻(16) 而非 一色三同顺(24)+平和(2)
test('16. Highest Score principle: concealed 222333444m picks Shifted Pungs + 3 Concealed Pungs over Triple Chow', () => {
  const h = ['m2', 'm2', 'm2', 'm3', 'm3', 'm3', 'm4', 'm4', 'm4', 'p6', 'p7', 'p8', 's5', 's5'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'p8' });
  assert.ok(hasFan(r, 24) && hasFan(r, 33) && hasFan(r, 68) && hasFan(r, 62));
  assert.ok(!hasFan(r, 23));
  assert.ok(r.principlesApplied.includes('highest-score'));
});

// 17. 不拆移原则：已有明吃 234m，不能拆成一色三节高，必须按一色三同顺计
test('17. No Rearrangement principle: exposed 234m forces Pure Triple Chow instead of Shifted Pungs', () => {
  const h = ['m2', 'm3', 'm4', 'm2', 'm3', 'm4', 'p6', 'p7', 'p8', 's5', 's5'];
  const ms = [{ type: 'chow', tiles: ['m2', 'm3', 'm4'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'p8' });
  assert.ok(hasFan(r, 23) && hasFan(r, 63) && hasFan(r, 68));
  assert.ok(!hasFan(r, 24) && !hasFan(r, 69));
});

// 18. 清幺九（64 分，不计碰碰和/混幺九/全带幺/幺九刻/无字，保留双同刻）
test('18. All Terminals (64 pts) keeps Double Pung while excluding All Pungs/Outside/Terminal Pung/No Honors', () => {
  const h = ['m1', 'm1', 'm1', 'p1', 'p1', 'p1', 's9', 's9'];
  const ms = [
    { type: 'pung', tiles: ['m9', 'm9', 'm9'], concealed: false },
    { type: 'pung', tiles: ['p9', 'p9', 'p9'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's9' });
  assert.ok(hasFan(r, 8) && countFan(r, 65) === 2 && hasFan(r, 66));
  assert.ok(!hasFan(r, 49) && !hasFan(r, 18) && !hasFan(r, 55) && !hasFan(r, 73) && !hasFan(r, 76));
});

// 19. 混幺九（32 分）
test('19. Mixed Terminals (32 pts) excludes All Pungs/Outside Hand/Terminal Pung', () => {
  const h = ['m1', 'm1', 'm1', 'z1', 'z1', 'z1', 's9', 's9'];
  const ms = [
    { type: 'pung', tiles: ['p9', 'p9', 'p9'], concealed: false },
    { type: 'pung', tiles: ['z5', 'z5', 'z5'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's9', roundWind: 'z1', seatWind: 'z2' });
  assert.ok(hasFan(r, 18) && hasFan(r, 52) && hasFan(r, 59) && hasFan(r, 60));
  assert.ok(!hasFan(r, 49) && !hasFan(r, 55) && !hasFan(r, 73));
});

// 20. 字一色（64 分）
test('20. All Honors (64 pts) excludes All Pungs/Outside Hand/Terminal Pung', () => {
  const h = ['z1', 'z1', 'z1', 'z7', 'z7'];
  const ms = [
    { type: 'pung', tiles: ['z2', 'z2', 'z2'], concealed: false },
    { type: 'pung', tiles: ['z5', 'z5', 'z5'], concealed: false },
    { type: 'pung', tiles: ['z6', 'z6', 'z6'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'z7', roundWind: 'z1', seatWind: 'z2' });
  assert.ok(hasFan(r, 11) && hasFan(r, 10) && hasFan(r, 60) && hasFan(r, 61));
  assert.ok(!hasFan(r, 49) && !hasFan(r, 55) && !hasFan(r, 73) && !hasFan(r, 75));
});

// 21. 全双刻（24 分，不计碰碰和/断幺/无字）
test('21. All Even Pungs (24 pts) excludes All Pungs, All Simples & No Honors', () => {
  const h = ['m2', 'm2', 'm2', 'p4', 'p4', 'p4', 's8', 's8'];
  const ms = [
    { type: 'pung', tiles: ['s6', 's6', 's6'], concealed: false },
    { type: 'pung', tiles: ['m8', 'm8', 'm8'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's8' });
  assert.ok(hasFan(r, 21) && hasFan(r, 66));
  assert.ok(!hasFan(r, 49) && !hasFan(r, 68) && !hasFan(r, 76));
  assert.ok(hasExcluded(r, 49, 21) && hasExcluded(r, 68, 21) && hasExcluded(r, 76, 21));
});

// 22. 全大（24 分，不计大于五/无字）
test('22. Upper Tiles (24 pts) excludes Above Five & No Honors', () => {
  const h = ['m7', 'm8', 'm9', 'p7', 'p8', 'p9', 's7', 's8', 's9', 'm9', 'm9'];
  const ms = [{ type: 'pung', tiles: ['s8', 's8', 's8'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm9' });
  assert.ok(hasFan(r, 25) && hasFan(r, 41));
  assert.ok(!hasFan(r, 36) && !hasFan(r, 76));
  assert.ok(hasExcluded(r, 36, 25) && hasExcluded(r, 76, 25));
});

// 23. 全中（24 分，不计断幺/无字）
test('23. Middle Tiles (24 pts) excludes All Simples & No Honors', () => {
  const h = ['m4', 'm5', 'm6', 'p4', 'p5', 'p6', 's4', 's5', 's6', 'm5', 'm5'];
  const ms = [{ type: 'pung', tiles: ['p5', 'p5', 'p5'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm5' });
  assert.ok(hasFan(r, 26) && hasFan(r, 31) && hasFan(r, 41));
  assert.ok(!hasFan(r, 68) && !hasFan(r, 76));
});

// 24. 全小（24 分，不计小于五/无字）
test('24. Lower Tiles (24 pts) excludes Below Five & No Honors', () => {
  const h = ['m1', 'm2', 'm3', 'p1', 'p2', 'p3', 's1', 's2', 's3', 's2', 's2'];
  const ms = [{ type: 'chow', tiles: ['m1', 'm2', 'm3'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 's2' });
  assert.ok(hasFan(r, 27) && hasFan(r, 41) && hasFan(r, 63) && hasFan(r, 69));
  assert.ok(!hasFan(r, 37) && !hasFan(r, 76));
});

// 25. 全带五（16 分，不计断幺/无字）
test('25. All Fives (16 pts) excludes All Simples & No Honors', () => {
  const h = ['m3', 'm4', 'm5', 'p5', 'p6', 'p7', 's4', 's5', 's6', 'm5', 'm5'];
  const ms = [{ type: 'chow', tiles: ['s5', 's6', 's7'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm3' });
  assert.ok(hasFan(r, 31) && hasFan(r, 63));
  assert.ok(!hasFan(r, 68) && !hasFan(r, 76));
});

// 26. 组合龙 + 平和 + 门前清（12+2+2=16）
test('26. Knitted Straight combines with All Chows + Concealed Hand (excludes No Honors)', () => {
  const h = ['m1', 'm4', 'm7', 'p2', 'p5', 'p8', 's3', 's6', 's9', 'm2', 'm3', 'm4', 'p5', 'p5'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'm2' });
  assert.equal(r.legal, true);
  assert.ok(hasFan(r, 35) && hasFan(r, 63) && hasFan(r, 62));
  assert.equal(r.baseFan, 16);
  assert.ok(!hasFan(r, 76) && hasExcluded(r, 76, 63));
});

// 27. 全不靠（12 分，不计五门齐/门前清/单调将）
test('27. Lesser Honors and Knitted Tiles (12 pts) excludes All Types/Concealed/Single Wait', () => {
  const h = ['m1', 'm4', 'm7', 'p2', 'p5', 's3', 's6', 's9', 'z1', 'z2', 'z3', 'z5', 'z6', 'z7'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'z7' });
  assert.equal(r.baseFan, 12);
  assert.ok(hasFan(r, 34) && !hasFan(r, 35) && !hasFan(r, 52) && !hasFan(r, 62) && !hasFan(r, 79));
});

// 28. 全不靠 + 组合龙（12 + 12 = 24 分）
test('28. Lesser Honors & Knitted Tiles + Knitted Straight (12 + 12 = 24 pts)', () => {
  const h = ['m1', 'm4', 'm7', 'p2', 'p5', 'p8', 's3', 's6', 's9', 'z1', 'z2', 'z3', 'z5', 'z6'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'z6' });
  assert.equal(r.baseFan, 24);
  assert.ok(hasFan(r, 34) && hasFan(r, 35));
});

// 29. 七星不靠自摸（24 + 不求人 4 = 28 分）
test('29. Greater Honors & Knitted Tiles self-draw = 24 + 4 Fully Concealed = 28 pts', () => {
  const h = ['m1', 'm4', 'm7', 'p2', 'p5', 's3', 's6', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  const r = Score.evaluate(h, [], { source: 'selfDraw', winTile: 's6' });
  assert.equal(r.baseFan, 28);
  assert.ok(hasFan(r, 20) && hasFan(r, 56) && !hasFan(r, 34) && !hasFan(r, 80));
});

// 30. 十三幺自摸（88 + 4 = 92 分）
test('30. Thirteen Orphans self-draw = 88 + 4 Fully Concealed = 92 pts', () => {
  const h = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z7'];
  const r = Score.evaluate(h, [], { source: 'selfDraw', winTile: 'z7' });
  assert.equal(r.baseFan, 92);
  assert.ok(hasFan(r, 7) && hasFan(r, 56) && !hasFan(r, 52) && !hasFan(r, 62) && !hasFan(r, 80));
});

// 31. 四暗刻（64 分，排除三暗刻/双暗刻/碰碰和/门前清）
test('31. Four Concealed Pungs (64 pts) excludes All Pungs/3 & 2 Concealed Pungs/Concealed Hand', () => {
  const h = ['m2', 'm2', 'm2', 'p5', 'p5', 'p5', 's7', 's7', 's7', 'z2', 'z2', 'z2', 'm8', 'm8'];
  const r = Score.evaluate(h, [], { source: 'discard', winTile: 'm8', roundWind: 'z1', seatWind: 'z1' });
  assert.ok(hasFan(r, 12) && hasFan(r, 73));
  assert.ok(!hasFan(r, 33) && !hasFan(r, 66) && !hasFan(r, 49) && !hasFan(r, 62));
  assert.ok(hasExcluded(r, 49, 12) && hasExcluded(r, 62, 12));
});

// 32. 三暗刻（排除双暗刻）
test('32. Three Concealed Pungs (16 pts) excludes Two Concealed Pungs', () => {
  const h = ['m2', 'm2', 'm2', 'p5', 'p5', 'p5', 's7', 's7', 's7', 'm8', 'm8'];
  const ms = [{ type: 'chow', tiles: ['s1', 's2', 's3'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm8' });
  assert.ok(hasFan(r, 33) && hasFan(r, 76));
  assert.ok(!hasFan(r, 66));
});

// 33. 四杠（88 分，排除三杠/双明杠/明杠/单调将）
test('33. Four Kongs (88 pts) excludes Three Kongs/Two Kongs/Kong/Single Wait', () => {
  const h = ['m5', 'm5'];
  const ms = [
    { type: 'kong', tiles: ['m2', 'm2', 'm2', 'm2'], concealed: false },
    { type: 'kong', tiles: ['p4', 'p4', 'p4', 'p4'], concealed: false },
    { type: 'kong', tiles: ['s6', 's6', 's6', 's6'], concealed: false },
    { type: 'kong', tiles: ['s8', 's8', 's8', 's8'], concealed: false }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm5' });
  assert.ok(hasFan(r, 5) && hasFan(r, 53));
  assert.ok(!hasFan(r, 17) && !hasFan(r, 57) && !hasFan(r, 74) && !hasFan(r, 79));
  assert.ok(hasExcluded(r, 79, 5));
});

// 34. 双暗杠（8 分，排除双暗刻 66 与暗杠 67；不破坏门清/不求人！）
test('34. Two Concealed Kongs (8 pts) excludes Two Concealed Pungs (66) & Concealed Kong (67), keeps Concealed Hand', () => {
  const h = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's8', 's8'];
  const ms = [
    { type: 'kong', tiles: ['m7', 'm7', 'm7', 'm7'], concealed: true },
    { type: 'kong', tiles: ['s3', 's3', 's3', 's3'], concealed: true }
  ];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm4' });
  assert.ok(hasFan(r, 48) && hasFan(r, 62) && hasFan(r, 68));
  assert.ok(!hasFan(r, 66) && !hasFan(r, 67) && !hasFan(r, 76));
  assert.ok(hasExcluded(r, 66, 48));
});

// 35. 套算一次 #1：123m 456m 789m 123p → 清龙(16) + 喜相逢(1)（绝不重复算连六/老少副）
test('35. Once-Only #1: 123m 456m 789m 123p scores Pure Straight(16) + Mixed Double Chow(1), no Short/Terminal Chow', () => {
  const h = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'z1', 'z1'];
  const ms = [{ type: 'chow', tiles: ['p1', 'p2', 'p3'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm6' });
  assert.ok(hasFan(r, 28) && countFan(r, 70) === 1 && hasFan(r, 75));
  assert.ok(!hasFan(r, 71) && !hasFan(r, 72));
  assert.equal(r.baseFan, 18); // 16 + 1 + 1
  assert.ok(hasExcluded(r, 71, 28) && hasExcluded(r, 72, 28));
});

// 36. 套算一次 #2：123m 123m 789m + 刻子 → 一般高(1) + 老少副(1) = 2（绝不多算第 2 个老少副！）
test('36. Once-Only #2: 123m 123m 789m scores Pure Double(1) + ONE Terminal Chows(1), blocks 2nd Terminal Chows', () => {
  const h = ['m1', 'm2', 'm3', 'm1', 'm2', 'm3', 'm7', 'm8', 'm9', 'p5', 'p5'];
  const ms = [{ type: 'pung', tiles: ['s5', 's5', 's5'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm7' });
  assert.equal(countFan(r, 69), 1);
  assert.equal(countFan(r, 72), 1, 'Must NOT double-count 72 Two Terminal Chows');
  assert.ok(r.excluded.some(x => x.no === 72 && x.reasonKey === 'once-only'));
});

// 37. 套算一次 #3：123m 456m 123p 456p → 最多 3 个 1 番（绝不构成 4 环多算第 4 个 1 番！）
test('37. Once-Only #3: 123m 456m 123p 456p caps 2-chow combos at 3 pts (acyclic spanning tree)', () => {
  const h = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'p1', 'p2', 'p3', 'z2', 'z2'];
  const ms = [{ type: 'chow', tiles: ['p4', 'p5', 'p6'], concealed: false }];
  const r = Score.evaluate(h, ms, { source: 'discard', winTile: 'm6' });
  const twoChowPts = r.breakdown.filter(x => [69, 70, 71, 72].includes(x.no)).reduce((s, x) => s + x.fan, 0);
  assert.equal(twoChowPts, 3, `Expected 3 pts from 2-chow combos (tree), got ${twoChowPts}`);
  assert.ok(r.principlesApplied.includes('once-only'));
});

// 38. 诈和边界：7 番 + 2 张花牌仍判不足 8 番（花牌严禁计入起和门槛！）
test('38. Fraud trap: 7 base points + 2 flowers is ILLEGAL (flowers never count toward 8-pt min)', () => {
  // 混一色(6) + 自摸(1) = 7 分（无连六/老少副/四归一/幺九刻/箭刻/圈门风，且双面听 m3/m6）+ 2 花仍不足 8 番！
  const hTrap = ['m2', 'm3', 'm4', 'm4', 'm5', 'm6', 'z2', 'z2'];
  const msTrap = [
    { type: 'pung', tiles: ['m7', 'm7', 'm7'], concealed: false },
    { type: 'pung', tiles: ['m8', 'm8', 'm8'], concealed: false }
  ];
  const r = Score.evaluate(hTrap, msTrap, { source: 'selfDraw', winTile: 'm6', flowers: 2 });
  assert.equal(r.shapeValid, true);
  assert.equal(r.baseFan, 7, `Expected 7 base pts (混一色6 + 自摸1), got ${r.baseFan}: ${JSON.stringify(r.breakdown)}`);
  assert.equal(r.flowerFan, 2);
  assert.equal(r.legal, false);
  assert.equal(r.reason, 'below-minimum-8');
  assert.equal(r.settlement, null);
});

// 39. 无番和(8分) 成立 vs 去掉字牌多出无字(1分) 跌回 1 番诈和！
test('39. Chicken Hand (8 pts) vs adding No Honors (1 pt) collapsing into 1-pt fraud hand', () => {
  // 含三门数牌 + 字牌将（避免缺一门、无字、平和、断幺、五门齐、双顺、门清、自摸、单调/边/坎）
  const hChicken = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's7', 's8', 's9', 'z2', 'z2'];
  const msChicken = [{ type: 'pung', tiles: ['m5', 'm5', 'm5'], concealed: false }];
  // winTile = 'm4' (waiting on m1/m4 -> NOT sole wait!)
  const rOk = Score.evaluate(hChicken, msChicken, { source: 'discard', winTile: 'm4' });
  assert.equal(rOk.legal, true);
  assert.equal(rOk.baseFan, 8);
  assert.ok(hasFan(rOk, 43) && rOk.breakdown.length === 1);

  // Swap z2,z2 pair for s5,s5 -> now No Honors (76, 1 pt) triggers -> 1 pt FRAUD!
  const hFraud = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's7', 's8', 's9', 's5', 's5'];
  const rBad = Score.evaluate(hFraud, msChicken, { source: 'discard', winTile: 'm4' });
  assert.equal(rBad.legal, false);
  assert.equal(rBad.baseFan, 1);
  assert.ok(hasFan(rBad, 76) && !hasFan(rBad, 43));
});

// 40. 特殊和牌方式排斥边界：妙手回春/杠上开花排斥自摸(80)，抢杠和(47)排斥和绝张(58)，推不倒(40)排斥缺一门(75)，清一色+断幺排斥无字(76)
test('40. Special win methods & composition exclusions (44/46->80, 47->58, 40->75, 22+68->76)', () => {
  const h = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's7', 's8', 's9', 'z2', 'z2'];
  const ms = [{ type: 'pung', tiles: ['m5', 'm5', 'm5'], concealed: false }];

  const rLastDraw = Score.evaluate(h, ms, { source: 'selfDraw', winTile: 'm4', method: 'last-draw' });
  assert.ok(hasFan(rLastDraw, 44) && !hasFan(rLastDraw, 80) && hasExcluded(rLastDraw, 80, 44));

  const rKongRep = Score.evaluate(h, ms, { source: 'selfDraw', winTile: 'm4', method: 'kong-replacement' });
  assert.ok(hasFan(rKongRep, 46) && !hasFan(rKongRep, 80) && hasExcluded(rKongRep, 80, 46));

  const rRob = Score.evaluate(h, ms, { source: 'discard', winTile: 'm4', method: 'rob-kong', lastTile: true });
  assert.ok(hasFan(rRob, 47) && !hasFan(rRob, 58) && hasExcluded(rRob, 58, 47));

  const hRev = ['p1', 'p2', 'p3', 'p2', 'p3', 'p4', 's4', 's5', 's6', 'z7', 'z7'];
  const msRev = [{ type: 'pung', tiles: ['s8', 's8', 's8'], concealed: false }];
  const rRev = Score.evaluate(hRev, msRev, { source: 'discard', winTile: 's6' });
  assert.ok(hasFan(rRev, 40) && !hasFan(rRev, 75) && hasExcluded(rRev, 75, 40));

  const hFlushSimples = ['m2', 'm3', 'm4', 'm4', 'm5', 'm6', 'm6', 'm7', 'm8', 'm5', 'm5'];
  const msFlushSimples = [{ type: 'pung', tiles: ['m2', 'm2', 'm2'], concealed: false }];
  const rFS = Score.evaluate(hFlushSimples, msFlushSimples, { source: 'discard', winTile: 'm8' });
  assert.ok(hasFan(rFS, 22) && hasFan(rFS, 68) && !hasFan(rFS, 76) && hasExcluded(rFS, 76, 22));
});

console.log(`PASS MCR 81-Fan 5-Principle Engine: ${passed}/40 edge-case tests passed (0 failed).`);
