/* Mahjong Night — The Table Challenge (60-Second Shared Hand Puzzles).
   20 curated hands (5 per ruleset: American, Hong Kong, Sichuan, MCR).
   - Strategy challenges (American Charleston pass, Sichuan Missing Suit): explain trade-offs without rigid single-rank shaming.
   - Rule challenges (HK 3-faan min, MCR 8-pt min): clear engine-consistent ruling + itemized breakdown.
   Dual-loaded: browser global `MahjongNightChallenges` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const CHALLENGES = {
    american: [
      {
        id: 'am-c1',
        kind: 'charleston',
        title: {
          zh: '第一轮 Charleston · 向右传哪 3 张？',
          tw: '第一輪 Charleston · 向右傳哪 3 張？',
          en: 'First Right Charleston · Which 3 tiles would you pass?'
        },
        prompt: {
          zh: '点击下方 13 张起手牌中你想传出的 3 张（记住：绝不能传 Joker！）',
          tw: '點擊下方 13 張起手牌中你想傳出的 3 張（記住：絕不能傳 Joker！）',
          en: 'Tap the 3 tiles you would pass RIGHT (Remember: never pass a Joker!)'
        },
        hand: ['p2', 'p2', 'p4', 'p4', 'p6', 'p6', 'p8', 'm1', 's3', 's9', 'z1', 'f1', 'j1'],
        suggested: ['m1', 's3', 's9'],
        analysis: {
          zh: '这手牌已有 2/4/6 筒三组偶数对子，外加 8 筒与花牌/Joker 支撑，非常贴合「偶数牌型（Evens）」方向。老手通常会先传出孤立的奇数散牌（如 1 万、3 条、9 条），保留筒子偶数骨架与东风（或花牌）。不过若你想保 1-3-9 奇数潜力拆 8 筒，也完全可以——聚会时看看同桌谁和你传得一样！',
          tw: '這手牌已有 2/4/6 筒三組偶數對子，外加 8 筒與花牌／Joker 支撐，非常貼合「偶數牌型（Evens）」方向。老手通常會先傳出孤立的奇數散牌（如 1 萬、3 索、9 索），保留筒子偶數骨架與花牌。聚會時看看同桌誰和你傳得一樣！',
          en: 'With pairs of 2, 4, and 6 Dots plus 8 Dot, a Flower, and a Joker, this hand leans strongly toward an Evens line. Many players pass isolated odd tiles (such as 1 Crak, 3 Bam, and 9 Bam) while protecting the even Dots core. Keeping East Wind vs passing it is a classic table debate — see who at your table picked the same 3!'
        }
      },
      {
        id: 'am-c2',
        kind: 'charleston',
        title: {
          zh: '第一轮 Charleston · 留连号还是留字牌？',
          tw: '第一輪 Charleston · 留連號還是留字牌？',
          en: 'First Right Charleston · Consecutive Run or Winds?'
        },
        prompt: {
          zh: '从这 13 张起手牌里选 3 张向右传出（点 Joker 会触发禁传提示）',
          tw: '從這 13 張起手牌裡選 3 張向右傳出（點 Joker 會觸發禁傳提示）',
          en: 'Pick 3 tiles to pass RIGHT from this 13-tile hand (Jokers stay in your rack!)'
        },
        hand: ['s4', 's4', 's5', 's5', 's6', 's7', 'm5', 'p5', 'm1', 'p9', 'z2', 'z7', 'j1'],
        suggested: ['m1', 'p9', 'z2'],
        analysis: {
          zh: '手牌同时握有「4-5-6-7 条连号」和「三门 5（5 条、5 万、5 筒）」两个好方向，外加白板（Soap）和 Joker。先传掉边缘孤张 1 万、9 筒与单张南风，可以同时保留连号与同数（Like Numbers）两条灵活退路！',
          tw: '手牌同時握有「4-5-6-7 索連號」與「三門 5（5 索、5 萬、5 筒）」兩個好方向，外加白板與 Joker。先傳掉邊緣孤張 1 萬、9 筒與單張南風，能同時保留連號與同數兩條靈活退路！',
          en: 'You have two live paths here: a 4-5-6-7 Bam Consecutive Run AND three 5s across suits (5 Bam, 5 Crak, 5 Dot), backed by a Joker. Passing distant edge tiles like 1 Crak, 9 Dot, and South Wind keeps both paths alive — though some players toss White Dragon instead to avoid giving away a Soap!'
        }
      },
      {
        id: 'am-c3',
        kind: 'charleston',
        title: {
          zh: '第一轮 Charleston · 风箭牌开局怎么舍？',
          tw: '第一輪 Charleston · 風箭牌開局怎麼捨？',
          en: 'First Right Charleston · Winds & Dragons Dilemma'
        },
        prompt: {
          zh: '手里风牌和三元牌很多，你会先传出哪 3 张？',
          tw: '手裡風牌和三元牌很多，你會先傳出哪 3 張？',
          en: 'Heavy on Winds & Dragons — which 3 tiles leave your rack first?'
        },
        hand: ['z1', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'm2', 'm8', 'p3', 's7', 'f2', 'j1'],
        suggested: ['m2', 'p3', 's7'],
        analysis: {
          zh: '已经集齐 E-S-W-N 四风（带东风对子）以及红中、发财与花牌，非常契合 Winds–Dragons 路线。老手大多会优先清理不搭边的数字散牌（如 2 万、3 筒、7 条），同时注意不要把红中/发财轻易传给下家。聚会开打前先比比谁更敢守风牌！',
          tw: '已經集齊東西南北四風（帶東風對子）以及紅中、發財與花牌，非常契合 Winds–Dragons 路線。老手多會先清理不搭邊的數字散牌（如 2 萬、3 筒、7 索），同時小心別輕易傳出紅中與發財！',
          en: 'You already hold all four Winds (E-S-W-N with a pair of Easts), two Dragons, a Flower, and a Joker — textbook Winds–Dragons territory. Most players pass unrelated numbered tiles (such as 2 Crak, 3 Dot, 7 Bam) while keeping 8 Crak or Dragons for flexibility. Would your table agree?'
        }
      },
      {
        id: 'am-c4',
        kind: 'charleston',
        title: {
          zh: '第一轮 Charleston · 1-3-5-7-9 奇数还是 3-6-9？',
          tw: '第一輪 Charleston · 1-3-5-7-9 奇數還是 3-6-9？',
          en: 'First Right Charleston · Odds or 3-6-9?'
        },
        prompt: {
          zh: '起手 3/6/9 与奇数交织，选 3 张你最愿意放手的牌：',
          tw: '起手 3/6/9 與奇數交織，選 3 張你最願意放手的牌：',
          en: '3-6-9 and Odds overlap here — pick 3 tiles to send RIGHT:'
        },
        hand: ['m3', 'm3', 'm6', 'm9', 'p3', 'p6', 'p9', 's2', 's4', 's8', 'z3', 'f3', 'j1'],
        suggested: ['s2', 's4', 's8'],
        analysis: {
          zh: '万子和筒子都有完整的 3-6-9 骨架（外加 3 万对子与花牌、Joker），而条子全是 2/4/8 偶数。把 2/4/8 条传出去，能把全副牌干净聚焦到 3-6-9 路线——当然也有谨慎玩家怕一次送出三个偶数帮对手凑 Evens，改拆一张西风替代，这就是聚会讨论的乐趣！',
          tw: '萬子與筒子都有完整的 3-6-9 骨架（外加 3 萬對子、花牌與 Joker），而索子全是 2/4/8 偶數。傳出 2/4/8 索能迅速聚焦 3-6-9 路線；也有防守型玩家會避免一次送三個偶數而改傳西風，聚會時問問大家吧！',
          en: 'Both Craks and Dots hold full 3-6-9 skeletons (with a pair of 3 Craks, a Flower, and a Joker), while Bams are 2-4-8 evens. Passing 2-4-8 Bams locks in 3-6-9 immediately — though defensive players often swap out one even tile for West Wind so they don’t hand an opponent three evens at once!'
        }
      },
      {
        id: 'am-c5',
        kind: 'charleston',
        title: {
          zh: '第一轮 Charleston · 2 张 Joker 在手怎么挑？',
          tw: '第一輪 Charleston · 2 張 Joker 在手怎麼挑？',
          en: 'First Right Charleston · Two Jokers in Hand!'
        },
        prompt: {
          zh: '手里有 2 张 Joker 绝不能传！从其余自然牌里选 3 张向右传：',
          tw: '手裡有 2 張 Joker 絕不能傳！從其餘自然牌裡選 3 張向右傳：',
          en: 'Lucky deal with 2 Jokers (never pass them!). Choose 3 natural tiles to pass:'
        },
        hand: ['m7', 'm7', 'm8', 'm8', 'm9', 'p1', 'p2', 's3', 's5', 'z4', 'z5', 'j1', 'j1'],
        suggested: ['p1', 's3', 'z4'],
        analysis: {
          zh: '7-8-9 万已有两对加 9 万，配上红中与双 Joker 非常接近高数连号（7-8-9 Consecutive Run）。低端孤张 1 筒、3 条、北风（或 2 筒、5 条）最容易舍弃，记得坚决保护 7/8/9 万与红中！',
          tw: '7-8-9 萬已有兩對加 9 萬，配上紅中與雙 Joker 非常接近高數連號。低端孤張 1 筒、3 索、北風（或 2 筒、5 索）最容易捨棄，記得堅決保護 7/8/9 萬與紅中！',
          en: 'Pairs of 7 and 8 Crak plus 9 Crak, Red Dragon, and two Jokers point straight to a high 7-8-9 Consecutive Run. Low isolated tiles like 1 Dot, 3 Bam, and North Wind (or 2 Dot / 5 Bam) are the cleanest passes while guarding your Craks and matching Red Dragon.'
        }
      }
    ],
    hk: [
      {
        id: 'hk-c1',
        kind: 'rule',
        title: {
          zh: '港麻 3 番起胡 · 这手牌能胡吗？',
          tw: '港麻 3 番起胡 · 這手牌能食胡嗎？',
          en: 'Hong Kong 3-Faan Minimum · Can You Declare Win?'
        },
        prompt: {
          zh: '东圈南家，手里 14 张全暗牌（点炮胡），这手牌够不够 3 番起胡？',
          tw: '東圈南家，手裡 14 張全暗牌（出銃食胡），這手牌夠不夠 3 番起胡？',
          en: 'East Round, South Seat · Concealed discard win (no flowers). Does this reach the 3-faan minimum?'
        },
        hand: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p5', 'p5', 'z5', 'z5', 'z5'],
        melds: [],
        options: {
          zh: ['够 3 番！可以胡牌（混一色 + 红中 + 门清）', '不够 3 番，属于鸡胡不能胡'],
          tw: ['夠 3 番！可以食胡（混一色 + 紅中 + 門清）', '不夠 3 番，屬於雞胡不能食胡'],
          en: ['Yes — 3+ Faan! (Half Flush + Red Dragon + Concealed)', 'No — Under 3 Faan (Cannot Win)']
        },
        correct: 0,
        analysis: {
          zh: '✅ 合法胡牌！合计 5 番：混一色（3 番）+ 番牌红中（1 番）+ 门前清（1 番）= 5 番，远超港麻 3 番起胡门槛。即使副露碰出红中，仍有混一色 3 番 + 红中 1 番 = 4 番稳胡！',
          tw: '✅ 合法食胡！合計 5 番：混一色（3 番）+ 番牌紅中（1 番）+ 門前清（1 番）= 5 番，穩過三番起胡門檻！',
          en: '✅ Legal Win — 5 Faan total! Half Flush (3 faan) + Red Dragon triplet (1 faan) + Concealed Hand (1 faan) = 5 faan, comfortably clearing the 3-faan minimum.'
        }
      },
      {
        id: 'hk-c2',
        kind: 'rule',
        title: {
          zh: '港麻 3 番陷阱 · 吃过一组还能胡吗？',
          tw: '港麻 3 番陷阱 · 上過一組還能食胡嗎？',
          en: 'Hong Kong 3-Faan Trap · Open Hand Discard Win'
        },
        prompt: {
          zh: '东圈西家，已明吃 1-2-3 万，别人点炮 6 筒成胡（全顺子）。够 3 番起胡吗？',
          tw: '東圈西家，已明上 1-2-3 萬，別人出銃 6 筒成胡（全順子）。夠 3 番起胡嗎？',
          en: 'East Round, West Seat · 1 open Chow (1-2-3 Craks), discard win on 6 Dot. Does it reach 3 faan?'
        },
        hand: ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's2', 's3', 's4', 's7', 's8', 's9', 'm8', 'm8'],
        melds: ['m1-m2-m3'],
        options: {
          zh: ['够 3 番，全顺子就能胡', '不够 3 番！平胡只有 1 番，不能胡'],
          tw: ['夠 3 番，全順子就能食胡', '不夠 3 番！平胡只有 1 番，不能食胡'],
          en: ['Yes — All Sequences is enough to win', 'No — Only 1 Faan (All Sequences), under 3-faan min!']
        },
        correct: 1,
        analysis: {
          zh: '⚠️ 不够 3 番（不能胡）！这副牌虽然是工整的平胡（1 番），但因为吃过牌丢了门清、又是点炮没有自摸、也没有混一色或番牌，总计仅 1 番，属于经典新手「不够番死听」陷阱！',
          tw: '⚠️ 不夠 3 番（不能食胡）！雖然是平胡（1 番），但因已上牌失去門清、又非自摸且無混一色或番牌，合計僅 1 番，是新手最常踩的「唔夠番」陷阱！',
          en: '⚠️ Under 3 Faan (Illegal Win)! Even though the 4-sets + 1-pair shape is complete, All Sequences alone is only 1 faan (no Concealed, no Self-Draw, no Dragons, no Flush). Classic beginner trap!'
        }
      },
      {
        id: 'hk-c3',
        kind: 'rule',
        title: {
          zh: '港麻 3 番判定 · 碰出 3 组对对胡',
          tw: '港麻 3 番判定 · 碰出 3 組對對胡',
          en: 'Hong Kong 3-Faan Check · Exposed All Triplets'
        },
        prompt: {
          zh: '虽然碰出了 3 组副露，但全部都是刻子加一对将（点炮胡），够 3 番吗？',
          tw: '雖然碰出了 3 組副露，但全部都是刻子加一對眼（出銃食胡），夠 3 番嗎？',
          en: '3 exposed Pungs, winning by discard on the 4th triplet. Does All Triplets clear 3 faan?'
        },
        hand: ['m2', 'm2', 'm2', 'p7', 'p7', 'p7', 's4', 's4', 's4', 's9', 's9', 's9', 'm5', 'm5'],
        melds: ['m2-m2-m2', 'p7-p7-p7', 's4-s4-s4'],
        options: {
          zh: ['够 3 番！对对胡本身就是 3 番', '不够 3 番，因为副露太多扣分'],
          tw: ['夠 3 番！對對胡本身就是 3 番', '不夠 3 番，因為副露太多扣分'],
          en: ['Yes — All Triplets alone is 3 Faan!', 'No — Exposed melds drop it under 3 Faan']
        },
        correct: 0,
        analysis: {
          zh: '✅ 够 3 番！在香港麻将里，对对胡（碰碰胡）本身就是实打实的 3 番，副露并不会扣番——这也是新手最快达成 3 番起胡的两条捷径之一（另一条是混一色 3 番）。',
          tw: '✅ 夠 3 番！香港麻雀中對對胡本身即值 3 番，碰牌不會扣番，是新手最快湊夠三番起胡的兩條捷徑之一（另一條是混一色）。',
          en: '✅ Legal Win — 3 Faan! In Hong Kong Mahjong, All Triplets (Dui Dui Hu) scores 3 faan on its own even with open Pungs, making it one of the two fastest routes to 3 faan (alongside Half Flush).'
        }
      },
      {
        id: 'hk-c4',
        kind: 'rule',
        title: {
          zh: '港麻 3 番边界 · 门清 + 平胡 + 自摸',
          tw: '港麻 3 番邊界 · 門清 + 平胡 + 自摸',
          en: 'Hong Kong 3-Faan Edge Case · Concealed Self-Draw'
        },
        prompt: {
          zh: '三门混杂无字牌，但全程没吃碰杠（门清）且全顺子（平胡），最后自摸成胡！够 3 番吗？',
          tw: '三門混雜無字牌，但全程無上碰槓（門清）且全順子（平胡），最後自摸食胡！夠 3 番嗎？',
          en: 'Mixed suits, no honours — completely concealed All Sequences, won by Self-Draw. Legal 3 faan?'
        },
        hand: ['m2', 'm3', 'm4', 'p1', 'p2', 'p3', 'p6', 'p7', 'p8', 's3', 's4', 's5', 's8', 's8'],
        melds: [],
        options: {
          zh: ['够 3 番！（平胡 1 + 门清 1 + 自摸 1 = 3 番）', '不够 3 番，没有混一色或番牌凑不齐'],
          tw: ['夠 3 番！（平胡 1 + 門清 1 + 自摸 1 = 3 番）', '不夠 3 番，沒有混一色或番牌湊不齊'],
          en: ['Yes — Exactly 3 Faan! (All Sequences 1 + Concealed 1 + Self-Draw 1)', 'No — Mixed suits without Honours cannot reach 3 Faan']
        },
        correct: 0,
        analysis: {
          zh: '✅ 刚好 3 番达标！平胡（1 番）+ 门前清（1 番）+ 自摸（1 番）= 3 番。注意：同样这副牌如果靠别人「点炮」就只有 2 番不能胡，必须靠自摸补齐第 3 番！',
          tw: '✅ 剛好 3 番達標！平胡（1）+ 門前清（1）+ 自摸（1）= 3 番。注意若靠別人出銃就只有 2 番唔夠胡，這張自摸太關鍵！',
          en: '✅ Exactly 3 Faan! All Sequences (1) + Concealed Hand (1) + Self-Draw (1) = 3 faan. Notice that winning this exact hand off a discard would only be 2 faan — Self-Draw saves the hand!'
        }
      },
      {
        id: 'hk-c5',
        kind: 'rule',
        title: {
          zh: '港麻圈风门风 · 碰了西风算不算番？',
          tw: '港麻圈風門風 · 碰了西風算不算番？',
          en: 'Hong Kong Wind Faan · Does West Wind Score?'
        },
        prompt: {
          zh: '东圈南家，明碰西风 + 明吃一组顺子（非混一色、非对对胡），点炮成胡。够 3 番吗？',
          tw: '東圈南家，明碰西風 + 明上一組順子（非混一色、非對對胡），出銃食胡。夠 3 番嗎？',
          en: 'East Round, South Seat · Open West Wind Pung + open Chow (mixed suits), discard win. Legal 3 faan?'
        },
        hand: ['z3', 'z3', 'z3', 'm3', 'm4', 'm5', 'p2', 'p3', 'p4', 's6', 's7', 's8', 'p9', 'p9'],
        melds: ['z3-z3-z3', 'm3-m4-m5'],
        options: {
          zh: ['够 3 番，碰风牌很值钱', '不够 3 番！这手牌甚至是 0 番'],
          tw: ['夠 3 番，碰風牌很值錢', '不夠 3 番！這手牌甚至是 0 番'],
          en: ['Yes — A Wind triplet clears 3 Faan', 'No — 0 Faan! West is neither Round Wind nor Seat Wind']
        },
        correct: 1,
        analysis: {
          zh: '⚠️ 0 番（绝不能胡）！当前是「东圈・南家」，西风既不是圈风也不是你的门风，完全不计番；又因为有刻子不算平胡、已副露不算门清，整手牌 0 番！记住：三元牌（中发白）永远有番，风牌只看圈风和门风。',
          tw: '⚠️ 0 番（不能食胡）！東圈南家碰西風既非圈風亦非門風完全無番；有刻子不計平胡、已副露無門清，全手 0 番！',
          en: '⚠️ 0 Faan (Cannot Win)! In East Round as South Seat, West Wind is neither the Round Wind nor your Seat Wind (0 faan). With an open Pung, there is no All Sequences and no Concealed either!'
        }
      }
    ],
    sc: [
      {
        id: 'sc-c1',
        kind: 'missing',
        title: {
          zh: '四川血战定缺 · 起手 13 张定缺哪一门？',
          tw: '四川血戰定缺 · 起手 13 張定缺哪一門？',
          en: 'Sichuan Missing Suit · Which Suit Would You Void?'
        },
        prompt: {
          zh: '四川血战必须选定一门彻底打光（绝不能留花猪）。看这 13 张，你会定缺哪门？',
          tw: '四川血戰必須選定一門徹底打光（絕不能留花豬）。看這 13 張，你會定缺哪門？',
          en: 'You must void one suit completely before winning. Which suit do you drop here?'
        },
        hand: ['m1', 'm5', 'm9', 'p2', 'p3', 'p4', 'p6', 'p6', 's3', 's4', 's5', 's7', 's8'],
        suggested: 'm',
        analysis: {
          zh: '万子只有 3 张且全是互不相连的 1/5/9 孤张，筒子（5 张含顺子+对子）和条子（5 张含顺子+两面搭子）都很整齐。大多数老手会果断定缺「万子」，3 巡就能打光安全上听！',
          tw: '萬子只有 3 張且全是互不相連的 1/5/9 孤張，筒子與索子各自有 5 張完整結構。多數老手會果斷定缺「萬子」，3 巡內打光安全聽牌！',
          en: 'Characters has only 3 disconnected tiles (1, 5, 9), while Dots (5 tiles with a sequence + pair) and Bamboo (5 tiles with a sequence + open wait) are both strong. Most players immediately void Characters so they clear it in 3 turns!'
        }
      },
      {
        id: 'sc-c2',
        kind: 'missing',
        title: {
          zh: '四川定缺取舍 · 3 张成顺 vs 4 张散牌',
          tw: '四川定缺取捨 · 3 張成順 vs 4 張散牌',
          en: 'Sichuan Missing Suit · 3 Connected vs 4 Scattered?'
        },
        prompt: {
          zh: '筒子虽然只有 3 张，但正好是 4-5-6 筒成顺；条子有 4 张但全是 1/2/8/9 散张。你缺哪门？',
          tw: '筒子雖只有 3 張但正好成順；索子 4 張卻全是邊張散牌。你會定缺哪一門？',
          en: 'Dots has 3 tiles (a finished 4-5-6 sequence), while Bamboo has 4 edge tiles (1, 2, 8, 9). Your call?'
        },
        hand: ['m2', 'm3', 'm4', 'm6', 'm6', 'm7', 'p4', 'p5', 'p6', 's1', 's2', 's8', 's9'],
        suggested: 's',
        analysis: {
          zh: '这是四川牌桌上最爱争论的经典局！选「缺条」的思路是保住已成型的 4-5-6 筒成顺、直接甩掉低效边张 1/2/8/9 条；选「缺筒」的思路则是只看最少张数（3 张）抢先打光避免卡缺。两派都有拥趸，问问牌友怎么选！',
          tw: '這是牌桌上最常爭論的經典局！選「缺索」能保住已成型的 4-5-6 筒並甩掉低效邊張；選「缺筒」則是搶最少張數最快打光。兩派各有道理，問問牌友怎麼選！',
          en: 'A classic Sichuan table debate! Voiding Bamboo keeps your finished 4-5-6 Dots sequence and dumps awkward edge tiles (1-2 and 8-9 Bamboo). Voiding Dots clears your missing suit 1 turn faster (3 tiles vs 4). Both camps argue passionately — see where your group lands!'
        }
      },
      {
        id: 'sc-c3',
        kind: 'missing',
        title: {
          zh: '四川定缺 · 清一色大牌机会？',
          tw: '四川定缺 · 清一色大牌機會？',
          en: 'Sichuan Missing Suit · Chase a Full Flush?'
        },
        prompt: {
          zh: '手里已有 7 张筒子，万子 3 张（含 2 万对子），条子 3 张（1/4/9 条）。你会定缺哪门？',
          tw: '手裡已有 7 張筒子，萬子 3 張（含對子），索子 3 張散牌。你定缺哪一門？',
          en: '7 Dots already, plus 3 Craks (with a pair) and 3 scattered Bams. Which suit gets voided?'
        },
        hand: ['p1', 'p2', 'p3', 'p5', 'p5', 'p7', 'p8', 'm2', 'm2', 'm6', 's1', 's4', 's9'],
        suggested: 's',
        analysis: {
          zh: '万子和条子都是 3 张，但条子是 1/4/9 全散张，定缺「条子」不仅最快打光，还保留了 2 万对子作为快速平胡兜底；如果后续连进筒子，随时可以切掉万子直冲清一色（+2 番 / 4 倍）！',
          tw: '萬子與索子皆為 3 張，但索子全是 1/4/9 孤張。定缺「索子」既能快速打光，又保留 2 萬對子兜底，摸順筒子還可隨時轉清一色！',
          en: 'Craks and Bams are tied at 3 tiles, but Bams are completely disconnected (1, 4, 9). Voiding Bamboo clears fast, keeps your 2 Crak pair as a quick safety route, and still leaves the door wide open to pivot into a Full Flush (+2 fan / 4×)!'
        }
      },
      {
        id: 'sc-c4',
        kind: 'missing',
        title: {
          zh: '四川定缺 · 暗七对胚子怎么缺？',
          tw: '四川定缺 · 暗七對胚子怎麼缺？',
          en: 'Sichuan Missing Suit · Seven Pairs Potential'
        },
        prompt: {
          zh: '手里已有 5 对子！万子有 2 对，条子有 2 对，筒子只有 1 对加 1 张孤牌。你缺哪门？',
          tw: '手裡已有 5 對子！萬子 2 對、索子 2 對，筒子僅 1 對加 1 張單牌。你會定缺哪門？',
          en: 'Already holding 5 pairs! 2 pairs in Craks, 2 pairs in Bams, and 1 pair + 1 lone tile in Dots. Void which?'
        },
        hand: ['m3', 'm3', 'm8', 'm8', 'm9', 's2', 's2', 's6', 's6', 's7', 'p4', 'p4', 'p9'],
        suggested: 'p',
        analysis: {
          zh: '定缺「筒子」虽要忍痛拆掉 4 筒对子，但能保住万子 + 条子合计 10 张牌和 4 对半骨架，无论冲暗七对（+2 番）还是碰碰胡/大对子（+1 番）都顺滑无比！',
          tw: '定缺「筒子」雖需拆掉 4 筒對子，但保住萬子加索子共 10 張牌與 4 對骨架，無論走暗七對或大對子都極為順手！',
          en: 'Voiding Dots breaks one pair (4 Dots), yet preserves 10 tiles and 4 full pairs across Craks and Bams — giving you a clean sprint toward Seven Pairs (+2 fan) or All Triplets (+1 fan)!'
        }
      },
      {
        id: 'sc-c5',
        kind: 'missing',
        title: {
          zh: '四川定缺 · 带着 1 根（暗杠胚）在手里',
          tw: '四川定缺 · 手裡已經帶了 1 根',
          en: 'Sichuan Missing Suit · Protect Your Root (4-of-a-Kind)!'
        },
        prompt: {
          zh: '手里已有 4 张 5 条（天生自带 1 根 ×2 倍！），万子 4 张、筒子 3 张。选哪门定缺？',
          tw: '手裡已有 4 張 5 索（自帶 1 根 ×2 倍！），萬子 4 張、筒子 3 張。定缺哪門？',
          en: 'You already hold four 5 Bams (a built-in Root = 2× multiplier!). Craks has 4 tiles, Dots has 3. Void which?'
        },
        hand: ['s5', 's5', 's5', 's5', 's2', 's8', 'm3', 'm4', 'm6', 'm7', 'p1', 'p6', 'p9'],
        suggested: 'p',
        analysis: {
          zh: '毫无疑问定缺「筒子」！不仅只有 3 张孤张（1/6/9 筒）最好甩，还能完整保护 4 张 5 条自带 1 根（翻倍）以及万子 3-4 / 6-7 两副好搭子，冲胡速度拉满。',
          tw: '毫無疑問定缺「筒子」！3 張孤張最快打光，同時完整保住 4 張 5 索自帶 1 根與萬子兩組中張好搭！',
          en: 'Void Dots without hesitation! Its 3 scattered tiles (1, 6, 9 Dots) dump effortlessly while protecting your 4× 5 Bams Root (+1 fan / 2×) and strong middle Crak connectors (3-4 and 6-7).'
        }
      }
    ],
    mcr: [
      {
        id: 'mcr-c1',
        kind: 'rule',
        title: {
          zh: '国标 8 分起和陷阱 · 花牌算不算起和分？',
          tw: '國標 8 分起和陷阱 · 花牌算不算起和分？',
          en: 'Chinese Official (MCR) 8-Point Trap · Do Flowers Count?'
        },
        prompt: {
          zh: '门清混一色（6 分）+ 2 张花牌（各 +1 分），别人点炮成和（无其他高番）。能宣布和牌吗？',
          tw: '門清混一色（6 分）+ 2 張花牌（各 +1 分），別人點炮成和。能宣布和牌嗎？',
          en: 'Half Flush (6 pts) + Concealed Hand (2 pts? Wait — check!) with 2 Flowers (+2 pts). Can you declare win on a discard?'
        },
        hand: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'z1', 'z1', 'z1', 'z2', 'z2'],
        melds: ['m1-m2-m3'],
        flowers: 2,
        options: {
          zh: ['能和！混一色 6 分 + 2 张花牌 = 8 分', '不能和！花牌不计入 8 分起和门槛'],
          tw: ['能和！混一色 6 分 + 2 張花牌 = 8 分', '不能和！花牌不計入 8 分起和門檻'],
          en: ['Yes — Half Flush (6 pts) + 2 Flowers (2 pts) = 8 pts', 'No — Flower tiles do NOT count toward the 8-pt minimum!']
        },
        correct: 1,
        analysis: {
          zh: '⚠️ 不能和！国标 MCR 铁律：花牌（每张 +1 分）只在满足 8 分起和之后才叠加计分，绝不计入 8 分起和门槛！本题明吃过 1-2-3 万（非门清），只有混一色 6 分（若东风非圈门风再加幺九刻 1 分也仅 7 分），因此不够 8 分！',
          tw: '⚠️ 不能和！國標 MCR 鐵律：花牌只在滿足 8 分起和之後才疊加，絕不計入 8 分門檻！本手已明吃無門清，不含花牌不足 8 分！',
          en: '⚠️ Illegal Win! In Chinese Official (MCR), bonus Flower tiles (+1 pt each) are added ONLY AFTER you already reach 8 base points — they NEVER count toward the 8-point minimum! With an open Chow and Half Flush (6 pts) + Terminal/Honour Pung (1 pt) = 7 base pts, this hand falls 1 point short!'
        }
      },
      {
        id: 'mcr-c2',
        kind: 'rule',
        title: {
          zh: '国标 8 分起和 · 清龙（一条龙）够分吗？',
          tw: '國標 8 分起和 · 清龍（一條龍）夠分嗎？',
          en: 'Chinese Official (MCR) · Pure Straight (16 Points)'
        },
        prompt: {
          zh: '副露吃过两组，但凑齐了同花色 1-2-3 + 4-5-6 + 7-8-9 条（清龙），点炮成和。够 8 分吗？',
          tw: '副露吃過兩組，但湊齊了同花色 1-9 索（清龍），點炮成和。夠 8 分嗎？',
          en: '2 open Chows, holding 1-9 Bamboo (Pure Straight) + 1 sequence + pair, winning off discard. Enough for 8 pts?'
        },
        hand: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 'm4', 'm5', 'm6', 'p2', 'p2'],
        melds: ['s1-s2-s3', 's7-s8-s9'],
        flowers: 0,
        options: {
          zh: ['够 8 分！清龙单一项就有 16 分', '不够 8 分，因为吃过牌没有门清'],
          tw: ['夠 8 分！清龍單一項就有 16 分', '不夠 8 分，因為吃過牌沒有門清'],
          en: ['Yes — Pure Straight alone scores 16 points!', 'No — Exposed Chows keep it under 8 points']
        },
        correct: 0,
        analysis: {
          zh: '✅ 轻松达标（16+ 分）！国标麻将里「清龙（同花色 1-9 三副顺子）」单一项就高达 16 分，而且允许副露吃牌！这也是国标新手最容易记住、最爽快的 8 分以上大番之一。',
          tw: '✅ 輕鬆達標（16+ 分）！國標麻將中「清龍（同花色 1-9）」單項即值 16 分且允許吃牌，是新手最實用的達標路線！',
          en: '✅ Legal Win (16+ pts)! Pure Straight (1-2-3, 4-5-6, 7-8-9 of one suit) is worth 16 points on its own in MCR — even with open Chows — making it one of the friendliest beginner routes past 8 points.'
        }
      },
      {
        id: 'mcr-c3',
        kind: 'rule',
        title: {
          zh: '国标 8 分起和 · 碰碰和（对对和）够分吗？',
          tw: '國標 8 分起和 · 碰碰和（對對和）夠分嗎？',
          en: 'Chinese Official (MCR) · Is All Pungs Enough?'
        },
        prompt: {
          zh: '全明碰（4 组普通中张数牌刻子 + 一对中张将，三门齐全、无字牌、点炮和），够 8 分吗？',
          tw: '全明碰（4 組中張數牌刻子 + 中張將牌，三門齊全、無字牌、點炮和），夠 8 分嗎？',
          en: 'Open All Pungs (all middle tiles 2–8, all 3 suits, no honours), discard win. Does it reach 8 pts?'
        },
        hand: ['m2', 'm2', 'm2', 'p4', 'p4', 'p4', 'p6', 'p6', 'p6', 's5', 's5', 's5', 's8', 's8'],
        melds: ['m2-m2-m2', 'p4-p4-p4', 's5-s5-s5'],
        flowers: 0,
        options: {
          zh: ['够 8 分！碰碰和（6 分）+ 断幺（2 分）= 8 分', '不够 8 分！碰碰和只有 6 分'],
          tw: ['夠 8 分！碰碰和（6 分）+ 斷么（2 分）= 8 分', '不夠 8 分！碰碰和只有 6 分'],
          en: ['Yes — All Pungs (6 pts) + All Simples (2 pts) = 8 pts!', 'No — All Pungs is only 6 pts']
        },
        correct: 0,
        analysis: {
          zh: '✅ 刚好 8 分精准过线！这手牌全部是 2–8 中张牌，满足「断幺（All Simples，2 分）」+「碰碰和（All Pungs，6 分）」= 8 分！注意若其中混进一张 1 或 9，断幺消失就只剩 7 分（碰碰和 6 + 幺九刻 1）而无法起和！',
          tw: '✅ 剛好 8 分精準過線！全副皆為 2–8 中張牌，構成「斷么 2 分 + 碰碰和 6 分 = 8 分」；若混入 1 或 9 則斷么失效僅剩 7 分！',
          en: '✅ Exactly 8 Points! Every tile is between 2 and 8, giving All Simples (2 pts) + All Pungs (6 pts) = 8 points. Swap even one middle tile for a 1 or 9 and you lose All Simples (dropping to 7 pts)!'
        }
      },
      {
        id: 'mcr-c4',
        kind: 'rule',
        title: {
          zh: '国标 8 分起和 · 经典「三色三步高 + 平和」',
          tw: '國標 8 分起和 · 經典「三色三步高 + 平和」',
          en: 'Chinese Official (MCR) · Mixed Shifted Chows + All Chows'
        },
        prompt: {
          zh: '含 2-3-4 万、3-4-5 筒、4-5-6 条（三色三步高 6 分）+ 7-8-9 条 + 5 万对子（全顺子无字牌），够 8 分吗？',
          tw: '含 2-3-4 萬、3-4-5 筒、4-5-6 索（三色三步高 6 分）+ 7-8-9 索 + 5 萬將（全順子無字），夠 8 分嗎？',
          en: '2-3-4 Craks, 3-4-5 Dots, 4-5-6 Bams (Mixed Shifted Chows = 6 pts) + 7-8-9 Bams + 5 Crak pair (All Chows = 2 pts). Legal 8 pts?'
        },
        hand: ['m2', 'm3', 'm4', 'p3', 'p4', 'p5', 's4', 's5', 's6', 's7', 's8', 's9', 'm5', 'm5'],
        melds: ['m2-m3-m4'],
        flowers: 0,
        options: {
          zh: ['够 8 分！（三色三步高 6 + 平和 2 + 连六 1 = 9 分）', '不够 8 分，都是小顺子没大番'],
          tw: ['夠 8 分！（三色三步高 6 + 平和 2 + 連六 1 = 9 分）', '不夠 8 分，都是小順子沒大番'],
          en: ['Yes — 9 pts! (Mixed Shifted Chows 6 + All Chows 2 + Short Straight 1)', 'No — Plain sequences cannot clear 8 pts']
        },
        correct: 0,
        analysis: {
          zh: '✅ 合计 9 分轻松起和！三色三步高（6 分）+ 平和（2 分，全顺子且数牌作将）+ 连六（1 分，4-5-6 与 7-8-9 条）= 9 分！这正是国标麻将最有魅力的「小番组合凑 8 分」思路。',
          tw: '✅ 合計 9 分輕鬆起和！三色三步高（6）+ 平和（2）+ 連六（1）= 9 分，正是國標最迷人的小番組合技！',
          en: '✅ Legal Win — 9 Points! Mixed Shifted Chows (6 pts) + All Chows (2 pts) + Short Straight 4–9 Bamboo (1 pt) = 9 pts. Combining compact 1–6 pt patterns is the heart of MCR!'
        }
      },
      {
        id: 'mcr-c5',
        kind: 'rule',
        title: {
          zh: '国标 8 分起和 · 暗七对直接够分吗？',
          tw: '國標 8 分起和 · 暗七對直接夠分嗎？',
          en: 'Chinese Official (MCR) · Seven Pairs (24 Points!)'
        },
        prompt: {
          zh: '7 个毫无花色规律的对子（含风牌与数牌），凑齐第 7 对点炮成和，够 8 分吗？',
          tw: '7 個毫無花色規律的對子（含風牌與數牌），點炮成和，夠 8 分嗎？',
          en: 'Seven completely mixed pairs (suits + winds), won on a discard. Does Seven Pairs reach 8 points in MCR?'
        },
        hand: ['m1', 'm1', 'm6', 'm6', 'p3', 'p3', 'p8', 'p8', 's2', 's2', 's9', 's9', 'z1', 'z1'],
        melds: [],
        flowers: 0,
        options: {
          zh: ['够！国标七对高达 24 分（直接是门槛 3 倍）', '不够，七对在国标只有 4 分'],
          tw: ['夠！國標七對高達 24 分（直接是門檻 3 倍）', '不夠，七對在國標只有 4 分'],
          en: ['Yes — Seven Pairs is worth 24 points in MCR!', 'No — Seven Pairs is only 4 points']
        },
        correct: 0,
        analysis: {
          zh: '✅ 24 分大番！国标 MCR 的七对子价值 24 分（远高于港麻桌规 4 番与四川 2 番），只要摸成任意 7 对即轻松过 8 分门槛！',
          tw: '✅ 24 分大番！國標 MCR 的七對子高達 24 分，只要湊滿任意 7 對即遠超 8 分門檻！',
          en: '✅ Huge 24-Point Win! In Chinese Official (MCR), Seven Pairs scores a massive 24 points on its own (3× the 8-point minimum) regardless of suits.'
        }
      }
    ]
  };

  function listForStyle(style) {
    return CHALLENGES[style] || CHALLENGES.american;
  }

  function findById(cid, fallbackStyle) {
    if (cid) {
      const clean = String(cid).trim().toLowerCase();
      for (const style of Object.keys(CHALLENGES)) {
        const hit = CHALLENGES[style].find(item => item.id === clean);
        if (hit) return { style, challenge: hit };
      }
    }
    const st = CHALLENGES[fallbackStyle] ? fallbackStyle : 'american';
    return { style: st, challenge: CHALLENGES[st][0] };
  }

  function nextForStyle(style, currentCid) {
    const list = listForStyle(style);
    const idx = list.findIndex(item => item.id === currentCid);
    if (idx < 0) return list[0];
    return list[(idx + 1) % list.length];
  }

  const api = {
    CHALLENGES,
    listForStyle,
    findById,
    nextForStyle
  };

  global.MahjongNightChallenges = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
