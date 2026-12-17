/* P1-C2: American Mah Jongg Charleston & Joker Interactive Trainer.
   Module 1: Step-by-step First & Second Charleston + Blind Pass + Courtesy Pass with live Joker Guard.
   Module 2: 10 most-debated Joker Table-Dispute Scenarios with instant rules explanations & per-question share links.
   Original teaching drills only — never copies or replaces the copyrighted annual NMJL card.
   Dual-loaded: browser global `MahjongAmericanTrainerTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const SAMPLE_HANDS = [
    ['m2', 'm2', 'm5', 'p3', 'p3', 'p7', 's4', 's4', 's8', 'z1', 'z5', 'f1', 'j1', 'j1'],
    ['m1', 'm4', 'm4', 'p2', 'p6', 'p6', 's3', 's7', 's9', 'z2', 'z6', 'f2', 'f3', 'j1'],
    ['m3', 'm3', 'm8', 'p1', 'p5', 'p5', 's2', 's6', 's6', 'z3', 'z7', 'f4', 'j1', 'j1']
  ];

  const INCOMING_POOL = [
    'm1', 'm3', 'm6', 'm7', 'm9', 'p2', 'p4', 'p8', 'p9', 's1', 's5', 's7', 's9', 'z1', 'z2', 'z4', 'z5', 'z6', 'f1', 'f2'
  ];

  const STEPS = [
    { id: 'r1', blind: false, label: { zh: '1-右传', tw: '1-右傳', en: '1st Right' }, desc: { zh: '第一轮 Charleston 第 1 步：选 3 张不需要的牌传给右手边玩家（严禁传 Joker）。', tw: '第一輪 Charleston 第 1 步：選 3 張不需要的牌傳給右手邊玩家（嚴禁傳 Joker）。', en: 'First Charleston · Pass 1: Select 3 unwanted tiles to pass RIGHT (never pass a Joker!).' } },
    { id: 'a1', blind: false, label: { zh: '1-对传', tw: '1-對傳', en: '1st Across' }, desc: { zh: '第一轮第 2 步：选 3 张不需要的牌传给对面玩家。', tw: '第一輪第 2 步：選 3 張不需要的牌傳給對面玩家。', en: 'First Charleston · Pass 2: Select 3 unwanted tiles to pass ACROSS.' } },
    { id: 'l1', blind: true, label: { zh: '1-左传(可盲传)', tw: '1-左傳(可盲傳)', en: '1st Left (Blind OK)' }, desc: { zh: '第一轮最后一步（向左传）：支持「盲传（Blind Pass）」——你只需从手里出 0~3 张，不足 3 张的部分直接用对面刚传来的暗牌补齐传给左边！', tw: '第一輪最後一步（向左傳）：支援「盲傳（Blind Pass）」——只需從手裡出 0~3 張，不足部分直接用剛收到的暗牌補齊傳給左邊！', en: 'First Charleston · Final Pass LEFT: Blind Pass is allowed! Pick 0–3 tiles from your hand; any remaining slots pass blind from incoming tiles.' } },
    { id: 'decide', blind: false, label: { zh: '是否继续第 2 轮', tw: '是否繼續第 2 輪', en: '2nd Charleston?' }, desc: { zh: '第一轮完成！现在 4 位玩家表决是否进入第二轮（左 → 对 → 右）；只要有一人反对就跳过第二轮，直接进入友情换牌（Courtesy Pass）。', tw: '第一輪完成！現在表決是否進入第二輪（左 → 對 → 右）；只要有人反對就跳過第二輪，直接進入友情換牌。', en: 'First Charleston complete! Players vote whether to run the optional Second Charleston (Left → Across → Right) or stop and move to the Courtesy Pass.' } },
    { id: 'l2', blind: false, label: { zh: '2-左传', tw: '2-左傳', en: '2nd Left' }, desc: { zh: '第二轮第 1 步：选 3 张不需要的牌传给左手边玩家。', tw: '第二輪第 1 步：選 3 張不需要的牌傳給左手邊玩家。', en: 'Second Charleston · Pass 1: Select 3 tiles to pass LEFT.' } },
    { id: 'a2', blind: false, label: { zh: '2-对传', tw: '2-對傳', en: '2nd Across' }, desc: { zh: '第二轮第 2 步：选 3 张不需要的牌传给对面玩家。', tw: '第二輪第 2 步：選 3 張不需要的牌傳給對面玩家。', en: 'Second Charleston · Pass 2: Select 3 tiles to pass ACROSS.' } },
    { id: 'r2', blind: true, label: { zh: '2-右传(可盲传)', tw: '2-右傳(可盲傳)', en: '2nd Right (Blind OK)' }, desc: { zh: '第二轮最后一步（向右传）：再次支持「盲传（Blind Pass）」，从手里选 0~3 张即可！', tw: '第二輪最後一步（向右傳）：再次支援「盲傳（Blind Pass）」，從手裡選 0~3 張即可！', en: 'Second Charleston · Final Pass RIGHT: Blind Pass is allowed again — select 0–3 tiles from your hand!' } },
    { id: 'courtesy', blind: false, label: { zh: '友情换牌', tw: '友情換牌', en: 'Courtesy Pass' }, desc: { zh: '最后一步「友情换牌（Courtesy Pass）」：与对面玩家商议交换 0、1、2 或 3 张牌（同样严禁传 Joker！）。选好 0~3 张即可结束演练。', tw: '最後一步「友情換牌（Courtesy Pass）」：與對面玩家商議交換 0~3 張牌（同樣嚴禁傳 Joker！）。', en: 'Final step · Courtesy Pass Across: Agree with the player across from you to swap 0, 1, 2, or 3 tiles (still NO Jokers!). Pick 0–3 tiles to finish.' } },
    { id: 'done', blind: false, label: { zh: '演练完成', tw: '演練完成', en: 'Ready to Play!' }, desc: { zh: '恭喜！你已完整走通美式麻将开局 Charleston（R-A-L / L-A-R）与友情换牌流程！', tw: '恭喜！你已完整走通美式麻將開局 Charleston（R-A-L / L-A-R）與友情換牌流程！', en: 'Awesome! You just completed the full American Mah Jongg Charleston (R-A-L / L-A-R) and Courtesy Pass without a single illegal Joker pass!' } }
  ];

  const JOKER_QUIZZES = [
    {
      id: 1,
      q: { zh: '可以在「对子（Pair，2 张相同）」里用 1 张真牌 + 1 张 Joker 吗？', tw: '可以在「對子（Pair，2 張相同）」裡用 1 張真牌 + 1 張 Joker 嗎？', en: 'Can you use a Joker inside a Pair (2 identical tiles)?' },
      opts: { zh: ['不可以（绝对禁止）', '可以，只要是数字牌'], tw: ['不可以（絕對禁止）', '可以，只要是數字牌'], en: ['No — Jokers are NEVER allowed in Pairs', 'Yes, if it is a numbered suit'] },
      ok: 0,
      exp: { zh: '美式麻将核心铁律：Joker 只能用于 3 张及以上的相同牌组（Pung / Kong / Quint / Sextet），绝对不能用于单张或对子！', tw: '美式麻將核心鐵律：Joker 只能用於 3 張及以上的相同牌組，絕對不能用於單張或對子！', en: 'Golden Rule of Jokers: Jokers may ONLY substitute in sets of 3 or more identical tiles (Pungs, Kongs, Quints, Sextets) — NEVER in Singles or Pairs.' }
    },
    {
      id: 2,
      q: { zh: '牌型卡上像「2-0-2-6」或单张白板这样的「单张（Single）」可以用 Joker 替代吗？', tw: '牌型卡上像「2-0-2-6」或單張白板這樣的「單張（Single）」可以用 Joker 替代嗎？', en: 'Can a Joker stand in for a Single tile (such as a single Dragon or year digit)?' },
      opts: { zh: ['可以替代任何缺的牌', '绝对不能用于单张'], tw: ['可以替代任何缺的牌', '絕對不能用於單張'], en: ['Yes, a Joker replaces any single tile', 'No — Singles must always be natural tiles'] },
      ok: 1,
      exp: { zh: '单张（Singles）与对子（Pairs）都必须是 100% 真实牌面，绝不能用 Joker 替代。', tw: '單張與對子都必須是 100% 真實牌面，絕不能用 Joker 替代。', en: 'Every Single and Pair on a hand line must be made of 100% natural tiles.' }
    },
    {
      id: 3,
      q: { zh: '在 Charleston 换牌或最后一步盲传（Blind Pass）时，可以把 Joker 传出去吗？', tw: '在 Charleston 換牌或盲傳（Blind Pass）時，可以把 Joker 傳出去嗎？', en: 'Is it ever legal to pass a Joker during the Charleston, Blind Pass, or Courtesy Pass?' },
      opts: { zh: ['绝不允许，任何换牌步骤都禁传 Joker', '只有在盲传时可以'], tw: ['絕不允許，任何換牌步驟都禁傳 Joker', '只有在盲傳時可以'], en: ['Never — Jokers are forbidden in ALL passes', 'Only during a Blind Pass'] },
      ok: 0,
      exp: { zh: '无论第一轮、第二轮、盲传还是友情换牌，Joker 永远不能被传出！', tw: '無論第一輪、第二輪、盲傳還是友情換牌，Joker 永遠不能被傳出！', en: 'Jokers may NEVER be passed in the First Charleston, Second Charleston, Blind Pass, or Courtesy Pass.' }
    },
    {
      id: 4,
      q: { zh: '对手桌上亮出一组「五万 + 五万 + Joker」的碰牌，轮到你摸牌后手里正好有真「五万」，能换回那张 Joker 吗？', tw: '對手桌上亮出一組「五萬 + 五萬 + Joker」，輪到你摸牌後手裡有真「五萬」，能換回那張 Joker 嗎？', en: 'An opponent exposed [5 Crak, 5 Crak, Joker]. On your turn you hold a natural 5 Crak. Can you swap it for their Joker?' },
      opts: { zh: ['可以！用真五万把对手的 Joker 换进自己手里', '不能，别人已经亮出的牌不能动'], tw: ['可以！用真五萬把對手的 Joker 換進自己手裡', '不能，別人亮出的牌不能動'], en: ['Yes! Trade your natural 5 Crak for their exposed Joker', 'No — exposed sets are permanently locked'] },
      ok: 0,
      exp: { zh: '这就是美式麻将最精彩的「Joker Exchange（换回万能牌）」机制：轮到自己回合内，任何人都能用对应的真牌换回桌上任意一组已亮出的 Joker！', tw: '這就是美式麻將最精彩的 Joker Exchange 機制：輪到自己回合內，可用真牌換回桌上亮出的 Joker！', en: 'Yes! Any player on their own turn may redeem an exposed Joker from any rack by handing over the exact matching natural tile.' }
    },
    {
      id: 5,
      q: { zh: '如果是「你自己」桌上亮出的明杠里夹了 1 张 Joker，轮到你后来摸到对应的真牌，可以换回自己的 Joker 吗？', tw: '如果是「你自己」桌上亮出的明槓裡夾了 Joker，後來摸到真牌可以換回自己的 Joker 嗎？', en: 'Can you redeem an exposed Joker from YOUR OWN rack when you draw the matching natural tile?' },
      opts: { zh: ['可以，跟换对手的一样合法', '不行，只能换别人的'], tw: ['可以，跟換對手的一樣合法', '不行，只能換別人的'], en: ['Yes — redeeming your own exposed Joker is 100% legal', 'No — you can only swap with opponents'] },
      ok: 0,
      exp: { zh: '完全可以！在自己回合内，你可以把真牌放到自己的明牌组里，把自己的 Joker 拿回手里继续凑其他牌组。', tw: '完全可以！在自己回合內，可以把真牌換回自己的 Joker 繼續使用。', en: 'Yes! On your own turn, you may place the matching natural tile on your own exposure and take your own Joker back into your hand.' }
    },
    {
      id: 6,
      q: { zh: '什么时候才能发起「换回桌上 Joker」的操作？', tw: '什麼時候才能發起「換回桌上 Joker」的操作？', en: 'Exactly WHEN are you allowed to make a Joker exchange?' },
      opts: { zh: ['只要看到别人亮出就能立刻抢换', '必须在自己回合内（摸牌或鸣牌之后、打牌之前）'], tw: ['看到別人亮出就能立刻搶換', '必須在自己回合內（摸牌或鳴牌之後、打牌之前）'], en: ['Immediately out of turn whenever you spot one', 'Only during your own turn (after drawing/calling, before discarding)'] },
      ok: 1,
      exp: { zh: '必须等到轮到你的回合，先摸牌（或鸣牌）之后、打出弃牌之前才能换 Joker；打完牌回合结束就不能再换。', tw: '必須等到自己回合，摸牌或鳴牌之後、出牌之前才可交換 Joker。', en: 'Joker exchanges are ONLY legal during your own turn — after you draw or claim a discard and BEFORE you discard.' }
    },
    {
      id: 7,
      q: { zh: '同一回合里，你可以连续换回 2 张（甚至更多）桌上的 Joker 吗？', tw: '同一回合裡，你可以連續換回 2 張桌上的 Joker 嗎？', en: 'Can you redeem TWO (or more) exposed Jokers in the exact same turn?' },
      opts: { zh: ['可以，只要手里有对应的真牌，一回合不限次数', '每回合最多只能换 1 张'], tw: ['可以，只要手裡有對應真牌，一回合不限次數', '每回合最多只能換 1 張'], en: ['Yes — as many swaps as you hold matching natural tiles for', 'No — strictly 1 Joker swap per turn'] },
      ok: 0,
      exp: { zh: '只要在你自己的回合且尚未出牌，你手里有几张能匹配的真牌，就可以一口气全换完！', tw: '只要在自己回合且尚未出牌，不限交換次數！', en: 'Yes! There is no per-turn limit — as long as you hold the matching natural tiles before discarding, you may swap multiple Jokers in one turn.' }
    },
    {
      id: 8,
      q: { zh: '对手不小心把一张「Joker」打进了桌面弃牌堆，你可以喊碰、杠或胡把这张打出的 Joker 捡回来吗？', tw: '對手把一張「Joker」打進棄牌堆，你可以喊碰、槓或胡把這張打出的 Joker 撿回來嗎？', en: 'An opponent discards a Joker onto the table. Can you call it for a Pung, Kong, or Mah Jongg?' },
      opts: { zh: ['可以，谁喊谁拿', '绝对不能！打出的 Joker 视为死牌，无人可鸣或胡'], tw: ['可以，誰喊誰拿', '絕對不能！打出的 Joker 視為死牌，無人可鳴或胡'], en: ['Yes, anyone can call it', 'No — a discarded Joker is DEAD and can never be claimed'] },
      ok: 1,
      exp: { zh: '美式麻将铁律：弃牌堆里的 Joker 是彻底的「死牌」，既不能碰/杠，也不能用来宣告胡牌（Mah Jongg）！', tw: '棄牌堆裡的 Joker 是徹底的「死牌」，不能碰槓也不能用來食胡！', en: 'A discarded Joker is completely dead on the table — it can NEVER be called for an exposure or for Mah Jongg.' }
    },
    {
      id: 9,
      q: { zh: '对手打出一张「八条」，你手里没有八条但有 2 张 Joker，可以喊碰（亮出「八条 + Joker + Joker」）吗？', tw: '對手打出一張「八索」，你手裡沒有八索但有 2 張 Joker，可以喊碰亮出「八索 + Joker + Joker」嗎？', en: 'An opponent discards an 8 Bam. You have zero 8 Bams in hand, but you hold 2 Jokers. Can you call the 8 Bam for a Pung [8 Bam, Joker, Joker]?' },
      opts: { zh: ['可以！弃牌本身就是 1 张真牌，配 2 张 Joker 完全合法', '不行，手里必须至少先有 1 张真八条'], tw: ['可以！棄牌本身就是 1 張真牌，配 2 張 Joker 完全合法', '不行，手裡必須先有 1 張真八索'], en: ['Yes! The called discard + 2 Jokers is 100% legal', 'No — you must hold at least 1 natural 8 Bam in hand'] },
      ok: 0,
      exp: { zh: '完全合法！你只需凑齐一组 3 张（1 张被叫的真八条 + 2 张 Joker），不需要手里原本就有真八条。', tw: '完全合法！1 張叫來的真八索配 2 張 Joker 即構成合法碰牌。', en: '100% legal! Calling a natural discard with 2 Jokers (or 3 Jokers for a Kong) forms a valid exposed set.' }
    },
    {
      id: 10,
      q: { zh: '在需要「3 张花牌（FFF）」或「4 张花牌（FFFF）」的牌组里，可以用 Joker 代替花牌吗？', tw: '在需要「3 張花牌（FFF）」或「4 張花牌（FFFF）」的牌組裡，可以用 Joker 代替花牌嗎？', en: 'Can a Joker substitute for a Flower inside a 3-Flower Pung (FFF) or 4-Flower Kong (FFFF)?' },
      opts: { zh: ['可以！3 张及以上的花牌组可用 Joker 替代（但 2 张花对子不行）', '不行，花牌永远不能用 Joker 替代'], tw: ['可以！3 張及以上的花牌組可用 Joker 替代（但 2 張花對子不行）', '不行，花牌永遠不能用 Joker 替代'], en: ['Yes! Jokers work in 3+ Flower sets (never in a 2-Flower pair)', 'No — Jokers can never replace Flowers'] },
      ok: 0,
      exp: { zh: '在美式麻将中，所有 8 张花牌互相视为「同一种牌」，因此 3 张及以上花牌组（FFF / FFFF）都可以用 Joker 替代；但 2 张花对子（FF）绝不能用 Joker！', tw: '在美式麻將中花牌視為同種牌，3 張及以上花組可用 Joker，2 張花對子則不行！', en: 'Yes! Flowers are treated as identical tiles in American Mah Jongg, so Jokers are legal in FFF/FFFF sets — but NEVER in a 2-Flower pair (FF).' }
    }
  ];

  const COPY = {
    zh: {
      tabCharleston: '模块 1 · Charleston 传牌演练',
      tabJoker: '模块 2 · Joker 规则 10 题自测',
      newHand: '换一副新起手牌',
      handTitle: '你的美式起手牌（点击选中要传出的牌）',
      selectedBadge: (sel, req, isBlind) => isBlind ? `已选 ${sel} 张（支持盲传 0–3 张）` : `已选 ${sel} / ${req} 张`,
      jokerGuard: '⛔ 规则拦截：绝不能把 Joker 传进 Charleston！Joker 是最宝贵的万能牌，所有传牌与友情换牌阶段均严禁传出。',
      passBtn: '确认传出这 3 张牌 →',
      blindPassBtn: n => n === 3 ? '确认传出这 3 张牌 →' : `确认传出 ${n} 张 + 盲传补足 ${3 - n} 张 →`,
      courtesyBtn: n => n === 0 ? '跳过友情换牌（传 0 张）→' : `与对面友情交换这 ${n} 张牌 →`,
      runSecondBtn: '继续第二轮 Charleston（左 → 对 → 右）→',
      stopSecondBtn: '停止第二轮，直接友情换牌 →',
      restartBtn: '再来一遍 Charleston 演练 ↻',
      quizScore: (right, answered) => `已答 ${answered} / 10 题 · 答对 ${right} 题`,
      shareQBtn: '复制这道题考好友 🔗',
      copiedQBtn: '✓ 单题链接已复制！',
      disclaimer: '原创教学声明：本演练工具采用原创教学牌例与通用规则流程（Original Teaching Drills），专为新手练熟 Charleston 传牌顺序（R-A-L / L-A-R）与 Joker 交换规则而设计，绝不复制、不包含亦不替代受版权保护的 NMJL 年度官方牌型卡（Official NMJL Card）。'
    },
    tw: {
      tabCharleston: '模組 1 · Charleston 傳牌演練',
      tabJoker: '模組 2 · Joker 規則 10 題自測',
      newHand: '換一副新起手牌',
      handTitle: '你的美式起手牌（點擊選中要傳出的牌）',
      selectedBadge: (sel, req, isBlind) => isBlind ? `已選 ${sel} 張（支援盲傳 0–3 張）` : `已選 ${sel} / ${req} 張`,
      jokerGuard: '⛔ 規則攔截：絕不能把 Joker 傳進 Charleston！Joker 是最寶貴的萬能牌，所有傳牌與友情換牌階段均嚴禁傳出。',
      passBtn: '確認傳出這 3 張牌 →',
      blindPassBtn: n => n === 3 ? '確認傳出這 3 張牌 →' : `確認傳出 ${n} 張 + 盲傳補足 ${3 - n} 張 →`,
      courtesyBtn: n => n === 0 ? '跳過友情換牌（傳 0 張）→' : `與對面友情交換這 ${n} 張牌 →`,
      runSecondBtn: '繼續第二輪 Charleston（左 → 對 → 右）→',
      stopSecondBtn: '停止第二輪，直接友情換牌 →',
      restartBtn: '再來一遍 Charleston 演練 ↻',
      quizScore: (right, answered) => `已答 ${answered} / 10 題 · 答對 ${right} 題`,
      shareQBtn: '複製這道題考好友 🔗',
      copiedQBtn: '✓ 單題連結已複製！',
      disclaimer: '原創教學聲明：本演練工具採用原創教學牌例與通用規則流程，專為新手練熟 Charleston 傳牌順序（R-A-L / L-A-R）與 Joker 交換規則而設計，絕不複製亦不替代受版權保護的 NMJL 年度官方牌型卡。'
    },
    en: {
      tabCharleston: 'Module 1 · Charleston Pass Simulator',
      tabJoker: 'Module 2 · 10 Joker Rule Scenarios',
      newHand: 'Deal New Practice Hand',
      handTitle: 'Your American Mah Jongg Hand (click tiles to pass)',
      selectedBadge: (sel, req, isBlind) => isBlind ? `${sel} selected (Blind Pass: 0–3 tiles OK)` : `${sel} / ${req} selected`,
      jokerGuard: '⛔ Never pass a Joker in the Charleston! Jokers are your most valuable wild tiles and are strictly forbidden in every Charleston, Blind Pass, and Courtesy Pass.',
      passBtn: 'Pass These 3 Tiles →',
      blindPassBtn: n => n === 3 ? 'Pass These 3 Tiles →' : `Pass ${n} from Hand + ${3 - n} Blind →`,
      courtesyBtn: n => n === 0 ? 'Skip Courtesy Pass (0 tiles) →' : `Courtesy Swap These ${n} Tile${n === 1 ? '' : 's'} →`,
      runSecondBtn: 'Run 2nd Charleston (Left → Across → Right) →',
      stopSecondBtn: 'Stop & Go to Courtesy Pass →',
      restartBtn: 'Run Another Charleston Drill ↻',
      quizScore: (right, answered) => `Answered ${answered} / 10 · Score ${right} / 10`,
      shareQBtn: 'Copy Link to Quiz a Friend 🔗',
      copiedQBtn: '✓ Question Link Copied!',
      disclaimer: 'Original Teaching Disclaimer: This interactive trainer uses original teaching drills to help beginners master the Charleston sequence (R-A-L / L-A-R) and Joker rules. It does NOT copy, display, or replace the copyrighted Official NMJL Card.'
    }
  };

  function sortTiles(list) {
    if (Utils && typeof Utils.sortHand === 'function') return Utils.sortHand(list.slice());
    return list.slice().sort();
  }

  function tileName(id, lang) {
    if (Utils && typeof Utils.tileName === 'function') return Utils.tileName(id, lang);
    return id;
  }

  function tileSvg(id, lang) {
    const art = Art && typeof Art.svg === 'function' ? Art.svg(id) : id;
    return `<span class="tile" role="img" aria-label="${tileName(id, lang)}">${art}</span>`;
  }

  function copyClipboard(text) {
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).catch(() => {});
      } else if (global.document && typeof global.document.createElement === 'function' && global.document.body) {
        const ta = global.document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        global.document.body.appendChild(ta);
        ta.select();
        try { global.document.execCommand('copy'); } catch (_) {}
        global.document.body.removeChild(ta);
      }
    } catch (_) {}
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = COPY[rootEl.dataset.lang] ? rootEl.dataset.lang : 'en';
    const search = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    const initTab = params.get('tab') === 'joker' || params.get('q') ? 'joker' : 'charleston';
    const focusQ = Number(params.get('q')) || null;

    const state = {
      lang,
      tab: initTab,
      handIdx: 0,
      hand: sortTiles(SAMPLE_HANDS[0]),
      stepIdx: 0,
      selected: [],
      jokerAlert: false,
      incomingCursor: 0,
      quizAnswers: Array(JOKER_QUIZZES.length).fill(null),
      copiedQId: null,
      focusQ
    };

    function dealHand(nextIdx) {
      state.handIdx = nextIdx % SAMPLE_HANDS.length;
      state.hand = sortTiles(SAMPLE_HANDS[state.handIdx]);
      state.stepIdx = 0;
      state.selected = [];
      state.jokerAlert = false;
    }

    function executePass(countFromHand) {
      const removed = new Set(state.selected.slice(0, countFromHand));
      const kept = state.hand.filter((_, i) => !removed.has(i));
      for (let i = 0; i < countFromHand; i++) {
        kept.push(INCOMING_POOL[state.incomingCursor % INCOMING_POOL.length]);
        state.incomingCursor++;
      }
      state.hand = sortTiles(kept);
      state.selected = [];
      state.jokerAlert = false;
      state.stepIdx++;
    }

    function shareQuestionUrl(qid) {
      const prefix = lang === 'zh' ? '' : `${lang}/`;
      const origin = (typeof global.location !== 'undefined' && global.location && /^https?:/.test(global.location.origin) && !/localhost|127\.0\.0\.1/.test(global.location.origin))
        ? global.location.origin
        : 'https://mahjongsteps.com';
      return `${origin}/${prefix}tools/american-charleston-trainer/?tab=joker&q=${qid}`;
    }

    function renderCharleston(c) {
      const cur = STEPS[state.stepIdx];
      const isCourtesy = cur.id === 'courtesy';
      const isDecide = cur.id === 'decide';
      const isDone = cur.id === 'done';
      const canSelect = !isDecide && !isDone;
      const maxPick = 3;

      let actionBar = '';
      if (isDecide) {
        actionBar = `<div class="sp-cta-row" style="margin-top:12px">
          <button type="button" class="btn" data-am-second="yes">${c.runSecondBtn}</button>
          <button type="button" class="btn alt" data-am-second="no">${c.stopSecondBtn}</button>
        </div>`;
      } else if (isDone) {
        const rootRel = rootEl.dataset.rootRel || '../../';
        const prefix = lang === 'zh' ? '' : `${lang}/`;
        const nightUrl = `${rootRel}${prefix}tools/weekend-table/?style=american&from=charleston`;
        const nightCta = lang === 'en'
          ? 'Would your friends pass the same tiles? Host a Mahjong Night →'
          : lang === 'tw'
            ? '看看牌友會傳哪三張？發起 Mahjong Night →'
            : '看看牌友会传哪三张？发起 Mahjong Night →';
        actionBar = `<div class="sp-cta-row" style="margin-top:12px">
          <a class="btn" href="${nightUrl}" style="text-decoration:none">${nightCta}</a>
          <button type="button" class="btn alt" data-am-restart>${c.restartBtn}</button>
        </div>`;
      } else if (isCourtesy) {
        actionBar = `<div class="sp-cta-row" style="margin-top:12px">
          <button type="button" class="btn" data-am-pass>${c.courtesyBtn(state.selected.length)}</button>
        </div>`;
      } else if (cur.blind) {
        actionBar = `<div class="sp-cta-row" style="margin-top:12px">
          <button type="button" class="btn" data-am-pass>${c.blindPassBtn(state.selected.length)}</button>
        </div>`;
      } else {
        actionBar = `<div class="sp-cta-row" style="margin-top:12px">
          <button type="button" class="btn" data-am-pass${state.selected.length === 3 ? '' : ' disabled'}>${c.passBtn}</button>
        </div>`;
      }

      const rootRel2 = rootEl.dataset.rootRel || '../../';
      const prefix2 = lang === 'zh' ? '' : `${lang}/`;
      const nightHref2 = `${rootRel2}${prefix2}tools/weekend-table/?style=american&from=charleston`;
      const nightChipLabel = lang === 'en'
        ? 'Would your friends pass the same tiles? Host a Mahjong Night →'
        : lang === 'tw'
          ? '看看牌友會傳哪三張？發起 Mahjong Night →'
          : '看看牌友会传哪三张？发起 Mahjong Night →';
      return `<div class="mj-tool-rack-box">
        <div class="mj-am-step-bar">
          ${STEPS.map((st, idx) => `<span class="mj-am-step-pill${idx === state.stepIdx ? ' is-cur' : idx < state.stepIdx ? ' is-done' : ''}">${st.label[lang]}</span>`).join('')}
        </div>
        <div class="mj-tool-rack-head">
          <strong>${c.handTitle}</strong>
          ${canSelect ? `<span class="mj-tool-rack-status${(state.selected.length === 3 || cur.blind || isCourtesy) ? ' is-ready' : ''}">${c.selectedBadge(state.selected.length, maxPick, cur.blind || isCourtesy)}</span>` : ''}
        </div>
        <div class="mj-tool-hand">
          ${state.hand.map((t, i) => {
            const isSel = state.selected.includes(i);
            return `<button type="button" class="mj-am-tile-btn${isSel ? ' selected' : ''}" data-am-tile="${i}"${canSelect ? '' : ' disabled'} aria-label="${tileName(t, lang)}">${tileSvg(t, lang)}</button>`;
          }).join('')}
        </div>
        <p class="mj-tool-rack-hint">${cur.desc[lang]}</p>
        ${state.jokerAlert ? `<div class="mj-am-alert" role="alert">${c.jokerGuard}</div>` : ''}
        ${actionBar}
      </div>
      <div class="sp-cta-row">
        <button type="button" class="mj-tool-chip" data-am-deal>${c.newHand}</button>
        ${!isDone ? `<a class="mj-tool-chip active" href="${nightHref2}" style="text-decoration:none">🀄 ${nightChipLabel}</a>` : ''}
      </div>`;
    }

    function renderJokerQuiz(c) {
      const answered = state.quizAnswers.filter(x => x !== null).length;
      const right = JOKER_QUIZZES.filter((q, i) => state.quizAnswers[i] === q.ok).length;
      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h2 class="mj-tool-res-title">${c.tabJoker}</h2>
          <span class="mj-tool-badge ${right >= 8 ? 'ok' : 'warn'}">${c.quizScore(right, answered)}</span>
        </div>
        <div class="mj-wk-quizzes">
          ${JOKER_QUIZZES.map((q, qi) => {
            const picked = state.quizAnswers[qi];
            const isRight = picked === q.ok;
            const isFocused = state.focusQ === q.id;
            return `<div class="mj-wk-quiz" id="joker-q-${q.id}"${isFocused ? ' style="border-color:#24502b;box-shadow:0 0 0 2px #8bc37f"' : ''}>
              <p><strong>Q${q.id}.</strong> ${q.q[lang]}</p>
              <div class="mj-wk-quiz-opts">
                ${q.opts[lang].map((opt, oi) => {
                  const cls = ['mj-tool-chip', picked === oi ? (oi === q.ok ? 'active' : 'danger') : ''].filter(Boolean).join(' ');
                  return `<button type="button" class="${cls}" data-am-q="${qi}" data-am-opt="${oi}">${opt}</button>`;
                }).join('')}
                <button type="button" class="mj-tool-chip" style="margin-left:auto" data-am-share-q="${q.id}">${state.copiedQId === q.id ? c.copiedQBtn : c.shareQBtn}</button>
              </div>
              ${picked !== null ? `<div class="mj-wk-exp ${isRight ? 'is-ok' : 'is-bad'}">${isRight ? '✅ ' : '💡 '}${q.exp[lang]}</div>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }

    function render() {
      const c = COPY[state.lang];
      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-am-tabs" role="tablist">
          <button type="button" class="mj-am-tab${state.tab === 'charleston' ? ' active' : ''}" data-am-tab="charleston" role="tab" aria-selected="${state.tab === 'charleston'}">${c.tabCharleston}</button>
          <button type="button" class="mj-am-tab${state.tab === 'joker' ? ' active' : ''}" data-am-tab="joker" role="tab" aria-selected="${state.tab === 'joker'}">${c.tabJoker}</button>
        </div>
        ${state.tab === 'charleston' ? renderCharleston(c) : renderJokerQuiz(c)}
        <div class="mj-am-disclaimer">${c.disclaimer}</div>
      </div>`;
    }

    rootEl.addEventListener('click', e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn) return;
      const d = btn.dataset || {};
      if (d.amTab === 'charleston' || d.amTab === 'joker') {
        state.tab = d.amTab;
        render();
        return;
      }
      if ('amDeal' in d || 'amRestart' in d) {
        dealHand(state.handIdx + 1);
        render();
        return;
      }
      if (d.amTile !== undefined) {
        const idx = Number(d.amTile);
        const tile = state.hand[idx];
        if (tile === 'j1') {
          state.jokerAlert = true;
          render();
          return;
        }
        state.jokerAlert = false;
        const pos = state.selected.indexOf(idx);
        if (pos >= 0) state.selected.splice(pos, 1);
        else if (state.selected.length < 3) state.selected.push(idx);
        render();
        return;
      }
      if ('amPass' in d) {
        const cur = STEPS[state.stepIdx];
        if (!cur) return;
        if (!cur.blind && cur.id !== 'courtesy' && state.selected.length !== 3) return;
        executePass(state.selected.length);
        render();
        return;
      }
      if (d.amSecond === 'yes') {
        state.stepIdx = 4; // 2nd Left
        state.selected = [];
        state.jokerAlert = false;
        render();
        return;
      }
      if (d.amSecond === 'no') {
        state.stepIdx = 7; // Courtesy Pass
        state.selected = [];
        state.jokerAlert = false;
        render();
        return;
      }
      if (d.amQ !== undefined && d.amOpt !== undefined) {
        const qi = Number(d.amQ);
        const oi = Number(d.amOpt);
        if (qi >= 0 && qi < JOKER_QUIZZES.length) {
          state.quizAnswers[qi] = oi;
          render();
        }
        return;
      }
      if (d.amShareQ !== undefined) {
        const qid = Number(d.amShareQ);
        copyClipboard(shareQuestionUrl(qid));
        state.copiedQId = qid;
        render();
      }
    });

    render();
    return { state, render };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="american"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = { STEPS, JOKER_QUIZZES, SAMPLE_HANDS, mount };
  global.MahjongAmericanTrainerTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
