/* P1-B: Weekend 4-Player Mahjong Table — 10-Minute Warmup Invite (V1 Zero-Backend).
   Dual-loaded: browser global `MahjongWeekendTableTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const STYLES = {
    american: {
      mode: 'am',
      name: { zh: '美式麻将（Charleston 换牌 & Joker）', tw: '美式麻將（Charleston 換牌 & Joker）', en: 'American Mah Jongg (Charleston & Jokers)' },
      short: { zh: '美式麻将', tw: '美式麻將', en: 'American Mah Jongg' },
      sampleTiles: ['p1', 's1', 'm1', 'z5', 'f1', 'j1'],
      summary: {
        zh: '152 张牌（含 8 张花牌与 8 张万能 Joker）；开局先做 Charleston 三张换牌（绝不能传 Joker），按牌型卡凑齐整副牌即赢。',
        tw: '152 張牌（含 8 張花牌與 8 張萬能 Joker）；開局先做 Charleston 三張換牌（絕不能傳 Joker），按牌型卡湊齊即贏。',
        en: '152 tiles including 8 Flowers & 8 Jokers. Start with the Charleston 3-tile pass (never pass a Joker!), then match a line on your card.'
      },
      quizzes: [
        {
          q: { zh: '开局 Charleston 换牌时，可以把 Joker 传给别人吗？', tw: '開局 Charleston 換牌時，可以把 Joker 傳給別人嗎？', en: 'Can you pass a Joker during the Charleston?' },
          opts: { zh: ['可以，随便传', '绝对禁止传 Joker'], tw: ['可以，隨便傳', '絕對禁止傳 Joker'], en: ['Yes, any tile is fine', 'No — never pass a Joker'] },
          ok: 1,
          exp: { zh: '铁律：Charleston 与盲传全程严禁传递 Joker。', tw: '鐵律：Charleston 與盲傳全程嚴禁傳遞 Joker。', en: 'Rule #1: Jokers can NEVER be passed in the Charleston or Courtesy Pass.' }
        },
        {
          q: { zh: '手牌里的「对子（Pair）」能用 Joker 代替吗？', tw: '手牌裡的「對子（Pair）」能用 Joker 代替嗎？', en: 'Can a Joker substitute inside a Pair (2 tiles)?' },
          opts: { zh: ['不能，仅限 3 张及以上牌组', '可以代替任何牌'], tw: ['不能，僅限 3 張及以上牌組', '可以代替任何牌'], en: ['No — only Pungs (3), Kongs (4), Quints (5)+', 'Yes, even in pairs or singles'] },
          ok: 0,
          exp: { zh: 'Joker 只能用在 3 张及以上相同牌组（碰/杠/五张），绝不能用于单张或对子。', tw: 'Joker 只能用在 3 張及以上相同牌組，絕不能用於單張或對子。', en: 'Jokers are only legal in sets of 3 or more identical tiles — never singles or pairs.' }
        },
        {
          q: { zh: '什么时候能用自己的真牌换回对手桌上亮出的 Joker？', tw: '什麼時候能用自己的真牌換回對手桌上亮出的 Joker？', en: 'When can you redeem an exposed Joker from another player’s rack?' },
          opts: { zh: ['随时抢换', '轮到自己摸牌（或鸣牌）后的回合内'], tw: ['隨時搶換', '輪到自己摸牌（或鳴牌）後的回合內'], en: ['At any time out of turn', 'Only during your own turn (after drawing or calling)'] },
          ok: 1,
          exp: { zh: '必须在自己回合内（摸牌或鸣牌之后、打牌之前），用对应的真牌交换。', tw: '必須在自己回合內（摸牌或鳴牌之後、打牌之前），用對應的真牌交換。', en: 'You may swap for an exposed Joker only on your own turn before discarding.' }
        }
      ]
    },
    hk: {
      mode: 'hk',
      name: { zh: '香港麻将（三番起胡 · 十番封顶）', tw: '香港麻雀（三番起胡 · 十番封頂）', en: 'Hong Kong Mahjong (3-Faan Min)' },
      short: { zh: '香港麻将', tw: '香港麻雀', en: 'Hong Kong Mahjong' },
      sampleTiles: ['m1', 'm9', 'p5', 's2', 'z1', 'z5'],
      summary: {
        zh: '136 张牌（万/筒/条 + 风/箭），凑齐「4 组面子 + 1 对将」且合计至少 3 番即可胡牌（如混一色 3 番、对对胡 3 番、番牌+平胡+自摸）。',
        tw: '136 張牌（萬/筒/索 + 風/箭），湊齊「4 組面子 + 1 對眼」且合計至少 3 番即可食胡（如混一色 3 番、對對胡 3 番）。',
        en: '136 tiles (Craks, Dots, Bams + Winds & Dragons). Form 4 sets + 1 pair totaling at least 3 faan (e.g. Half Flush 3, All Triplets 3).'
      },
      quizzes: [
        {
          q: { zh: '经典无花香港麻将最少需要几番才能胡牌？', tw: '經典無花香港麻雀最少需要幾番才能食胡？', en: 'What is the minimum faan required to win in classic Hong Kong Mahjong?' },
          opts: { zh: ['1 番', '3 番起胡'], tw: ['1 番', '3 番起胡'], en: ['1 faan', '3 faan minimum'] },
          ok: 1,
          exp: { zh: '经典香港麻将采用 3 番起胡、10 番封顶满贯。', tw: '經典香港麻雀採用 3 番起胡、10 番封頂滿貫。', en: 'Classic Hong Kong Mahjong requires 3 faan minimum and caps at 10 faan.' }
        },
        {
          q: { zh: '「吃（上）」牌只能吃哪一家打出的牌？', tw: '「上（吃）」牌只能吃哪一家打出的牌？', en: 'Whose discard can you claim for a Chow (sequence)?' },
          opts: { zh: ['只能吃上家（左手边）', '任意三家都能吃'], tw: ['只能吃上家（左手邊）', '任意三家都能吃'], en: ['Only the player to your left', 'Any of the 3 opponents'] },
          ok: 0,
          exp: { zh: '吃牌只能吃上家，碰和胡则可以接任意三家弃牌。', tw: '上牌只能取上家，碰與胡則可接任意三家棄牌。', en: 'Chows come strictly from the player on your left; Pungs and Wins can come from anyone.' }
        },
        {
          q: { zh: '新手凑 3 番最快最稳的路线是哪条？', tw: '新手湊 3 番最快最穩的路線是哪條？', en: 'Which single pattern immediately satisfies the 3-faan minimum by itself?' },
          opts: { zh: ['混一色（1 门数牌 + 字牌）或对对胡', '单靠平胡（1 番）'], tw: ['混一色（1 門數牌 + 字牌）或對對胡', '單靠平胡（1 番）'], en: ['Half Flush (1 suit + honours) or All Triplets', 'All Sequences alone (1 faan)'] },
          ok: 0,
          exp: { zh: '混一色与对对胡单靠一项就值 3 番，碰牌后依然达标！', tw: '混一色與對對胡單靠一項就值 3 番，碰牌後依然達標！', en: 'Half Flush (3 faan) and All Triplets (3 faan) each clear the 3-faan bar on their own.' }
        }
      ]
    },
    sc: {
      mode: 'sc',
      name: { zh: '四川血战到底（定缺 · 血战）', tw: '四川血戰到底（定缺 · 血戰）', en: 'Sichuan Blood Battle (Missing Suit)' },
      short: { zh: '四川血战到底', tw: '四川血戰到底', en: 'Sichuan Blood Battle' },
      sampleTiles: ['m2', 'm5', 'p3', 'p8', 's4', 's7'],
      summary: {
        zh: '只用 108 张万筒条（无字牌、无花牌）；开局先定缺一门花色打光，不可吃牌，一家胡牌后其余三家继续血战到底！',
        tw: '只用 108 張萬筒索（無字牌、無花牌）；開局先定缺一門花色打光，不可上牌，一家胡牌後其餘三家繼續血戰到底！',
        en: '108 suited tiles only (no Winds/Dragons). Pick 1 missing suit to discard completely, no Chows allowed, and play continues after the first win!'
      },
      quizzes: [
        {
          q: { zh: '四川血战到底里，手牌还留着定缺花色能胡牌吗？', tw: '四川血戰到底裡，手牌還留著定缺花色能胡牌嗎？', en: 'Can you win in Sichuan Blood Battle while still holding a tile of your Missing Suit?' },
          opts: { zh: ['绝对不能（会成花猪）', '只要凑齐 4 组 1 对就能胡'], tw: ['絕對不能（會成花豬）', '只要湊齊 4 組 1 對就能胡'], en: ['No — you must discard every tile of your Missing Suit first', 'Yes, as long as you have 4 sets + 1 pair'] },
          ok: 0,
          exp: { zh: '必须打光所有定缺花色才可胡牌，否则流局还要赔花猪。', tw: '必須打光所有定缺花色才可胡牌，否則流局還要賠花豬。', en: 'Every tile of your chosen Missing Suit must be cleared before you can legally win.' }
        },
        {
          q: { zh: '四川血战到底可以「吃牌」吗？', tw: '四川血戰到底可以「上（吃）牌」嗎？', en: 'Are Chows (claiming a sequence) allowed in Sichuan Mahjong?' },
          opts: { zh: ['不可以，只能碰、杠、胡', '可以吃上家'], tw: ['不可以，只能碰、槓、胡', '可以吃上家'], en: ['No — only Pung, Kong, and Win', 'Yes, from the player on your left'] },
          ok: 0,
          exp: { zh: '四川麻将全程禁吃，因此节奏极快、对子与大对子极容易成型。', tw: '四川麻將全程禁吃，因此節奏極快。', en: 'Chows are disabled in Sichuan, making turns blazing fast.' }
        },
        {
          q: { zh: '一家先胡牌之后，这局就立刻结束吗？', tw: '一家先胡牌之後，這局就立刻結束嗎？', en: 'Does the hand end immediately when the first player wins?' },
          opts: { zh: ['不结束，其余三家继续打到 3 家胡牌或摸完牌墙', '立刻结束重新洗牌'], tw: ['不結束，其餘三家繼續打到 3 家胡牌或摸完牌牆', '立刻結束重新洗牌'], en: ['No — the remaining players keep playing ("Blood Battle")!', 'Yes, the hand ends immediately'] },
          ok: 0,
          exp: { zh: '这正是「血战到底」的精髓：先胡的人离桌观战，剩下的人继续抢胡！', tw: '這正是「血戰到底」的精髓！', en: 'That is why it is called Blood Battle: up to 3 players can win in one deal.' }
        }
      ]
    },
    mcr: {
      mode: 'mcr',
      name: { zh: '中国国标麻将 MCR（8 分起和 · 81 番）', tw: '中國國標麻將 MCR（8 分起和 · 81 番）', en: 'Chinese Official MCR (8-Pt Min · 81 Patterns)' },
      short: { zh: '国标麻将 MCR', tw: '國標麻將 MCR', en: 'Chinese Official MCR' },
      sampleTiles: ['m1', 'p5', 's9', 'z1', 'z6', 'f1'],
      summary: {
        zh: '144 张牌（含 8 张花牌，花牌只加分不计入 8 分起和）；采用国际官方 81 番种体系，必须凑满 8 分才可宣告和牌。',
        tw: '144 張牌（含 8 張花牌，花牌只加分不計入 8 分起和）；採用官方 81 番種體系，必須湊滿 8 分才可宣告和牌。',
        en: '144 tiles (with 8 bonus Flowers that do not count toward the 8-point minimum). Reach at least 8 points across 81 official patterns to win.'
      },
      quizzes: [
        {
          q: { zh: '国标麻将 MCR 最低需要多少分才能和牌？', tw: '國標麻將 MCR 最低需要多少分才能和牌？', en: 'What is the minimum score to win in Chinese Official (MCR)?' },
          opts: { zh: ['3 分', '8 分起和（不含花牌）'], tw: ['3 分', '8 分起和（不含花牌）'], en: ['3 points', '8 points minimum (excluding flowers)'] },
          ok: 1,
          exp: { zh: '国标 MCR 要求不含花牌合计至少 8 分才可和牌。', tw: '國標 MCR 要求不含花牌合計至少 8 分才可和牌。', en: 'MCR requires 8+ points from actual hand patterns (Flower bonuses add on top).' }
        },
        {
          q: { zh: '摸到花牌（春夏秋冬/梅兰竹菊）后怎么处理？', tw: '摸到花牌（春夏秋冬／梅蘭竹菊）後怎麼處理？', en: 'What do you do immediately after drawing a Flower tile?' },
          opts: { zh: ['亮出放一旁并立刻补摸 1 张', '直接打进牌河'], tw: ['亮出放一旁並立刻補摸 1 張', '直接打進牌河'], en: ['Expose it aside and draw a replacement tile', 'Discard it into your river'] },
          ok: 0,
          exp: { zh: '花牌不能留在手牌里，亮出补花即可，和牌后每张花 +1 分。', tw: '花牌亮出補花即可，和牌後每張花 +1 分。', en: 'Always expose Flowers and draw a replacement tile immediately.' }
        },
        {
          q: { zh: '吃、碰、杠同一张弃牌时谁的优先级最高？', tw: '吃、碰、槓同一張棄牌時誰的優先級最高？', en: 'What is the claim priority when multiple players want the same discard?' },
          opts: { zh: ['和牌 > 碰/杠 > 吃牌', '吃牌 > 碰/杠 > 和牌'], tw: ['和牌 > 碰／槓 > 吃牌', '吃牌 > 碰／槓 > 和牌'], en: ['Win > Pung/Kong > Chow', 'Chow > Pung/Kong > Win'] },
          ok: 0,
          exp: { zh: '所有主流麻将共通：和牌最大，碰杠次之，吃牌最低。', tw: '所有主流麻將共通：和牌最大，碰槓次之，吃牌最低。', en: 'Universal table priority: Win always beats Pung/Kong, which always beats Chow.' }
        }
      ]
    }
  };

  const DEFAULT_STYLE = { zh: 'sc', tw: 'hk', en: 'american' };

  const COPY = {
    zh: {
      hostModeTitle: '10 秒创建 4 人牌桌热身邀请函',
      hostModeSub: '组局前把专属链接甩进微信/群聊，牌友花 10 分钟提前认牌热身，上桌直接开打不用从头讲规则！',
      nameLbl: '你的称呼 / 房主昵称（限 18 字）',
      namePh: '如：小陈 / 东家',
      styleLbl: '这局打哪种规则？',
      whenLbl: '聚会时间标签（可选，限 24 字）',
      whenPh: '如：本周六晚 7 点',
      whenPresets: ['今晚', '本周末', '下场麻将局'],
      createBtn: '生成 4 人牌桌热身链接 🀄️',
      seatEast: '东家 · 房主',
      seatOpen: ['南家 · 空位等待热身', '西家 · 空位等待热身', '北家 · 空位等待热身'],
      seatReadyTag: '✅ 已就位 (房主)',
      seatWaitTag: '待牌友点开热身',
      copyInviteBtn: '一键复制群聊邀请话术 + 专属链接',
      copiedInviteBtn: '✓ 邀请话术与链接已复制！',
      previewGuestBtn: '预览牌友打开效果 →',
      inviteMsg: '周末约麻将啦！🀄️ 怕现场从头教规则耽误开局，大家先点这个免费 10 分钟热身链接认认牌和流程（免下载免注册）：\n{url}',
      guestTitle: '🀄️ {host} 邀请你参加「{when}」的 {style} 牌桌',
      guestSub: '3 个轻量步骤（约 10 分钟），免下载免注册，让你自信上桌直接开打！',
      progressLbl: '热身进度：{done} / 3 步',
      step1Title: 'Step 1（3 分钟）· 认清牌面与核心规则',
      step1DoneBtn: '我看懂基本牌面与规则了 ✓',
      step1Completed: '✓ 已完成 Step 1',
      step2Title: 'Step 2（4 分钟）· 3 道本规则必考快测',
      step2Completed: '✓ 3 题全部答通！',
      step3Title: 'Step 3（3 分钟）· 实战模拟桌试打 1 手',
      step3PlayBtn: '打开免费实战牌桌试打 1 手（新窗口）→',
      step3MarkBtn: '我已试打 / 直接标记完成 ✓',
      step3Completed: '✓ 已完成 Step 3',
      readyStamp: '✅ 席位已确认！准备好参加 {host} 的牌桌啦',
      copyReadyBtn: '复制「我已热身完毕！」回执发回群聊',
      copiedReadyBtn: '✓ 回执已复制！快发群里催另外两位牌友吧',
      readyMsg: '我做完 {host} 发的 10 分钟麻将热身啦，{when}开打随时就位！🀄️✅',
      flipHostBtn: '自己也要组麻将局？10 秒生成你的专属热身桌 →',
      defaultHost: '房主',
      defaultWhen: '本周末'
    },
    tw: {
      hostModeTitle: '10 秒建立 4 人牌桌熱身邀請函',
      hostModeSub: '組局前將專屬連結甩進群組，雀友花 10 分鐘提前認牌熱身，上桌直接開打不用現場從頭教規則！',
      nameLbl: '你的稱呼 / 房主暱稱（限 18 字）',
      namePh: '如：阿明 / 東家',
      styleLbl: '這局打哪種規則？',
      whenLbl: '聚會時間標籤（可選，限 24 字）',
      whenPh: '如：本週六晚 7 點',
      whenPresets: ['今晚', '本週末', '下場麻雀局'],
      createBtn: '生成 4 人牌桌熱身連結 🀄️',
      seatEast: '東家 · 房主',
      seatOpen: ['南家 · 空位等待熱身', '西家 · 空位等待熱身', '北家 · 空位等待熱身'],
      seatReadyTag: '✅ 已就位 (房主)',
      seatWaitTag: '待雀友點開熱身',
      copyInviteBtn: '一鍵複製群組邀請話術 + 專屬連結',
      copiedInviteBtn: '✓ 邀請話術與連結已複製！',
      previewGuestBtn: '預覽雀友打開效果 →',
      inviteMsg: '週末約麻雀啦！🀄️ 怕現場從頭教規則耽誤開局，大家先點這個免費 10 分鐘熱身連結認認牌和流程（免下載免註冊）：\n{url}',
      guestTitle: '🀄️ {host} 邀請你參加「{when}」的 {style} 牌桌',
      guestSub: '3 個輕量步驟（約 10 分鐘），免下載免註冊，讓你自信上桌直接開打！',
      progressLbl: '熱身進度：{done} / 3 步',
      step1Title: 'Step 1（3 分鐘）· 認清牌面與核心規則',
      step1DoneBtn: '我看懂基本牌面與規則了 ✓',
      step1Completed: '✓ 已完成 Step 1',
      step2Title: 'Step 2（4 分鐘）· 3 道本規則必考快測',
      step2Completed: '✓ 3 題全部答通！',
      step3Title: 'Step 3（3 分鐘）· 實戰模擬桌試打 1 手',
      step3PlayBtn: '打開免費實戰牌桌試打 1 手（新視窗）→',
      step3MarkBtn: '我已試打 / 直接標記完成 ✓',
      step3Completed: '✓ 已完成 Step 3',
      readyStamp: '✅ 席位已確認！準備好參加 {host} 的牌桌啦',
      copyReadyBtn: '複製「我已熱身完畢！」回執發回群組',
      copiedReadyBtn: '✓ 回執已複製！快發群裡催另外兩位雀友吧',
      readyMsg: '我做完 {host} 發的 10 分鐘麻雀熱身啦，{when}開打隨時就位！🀄️✅',
      flipHostBtn: '自己也要組麻雀局？10 秒建立你的專屬熱身桌 →',
      defaultHost: '房主',
      defaultWhen: '本週末'
    },
    en: {
      hostModeTitle: 'Create a 4-Player Table Warmup Invite in 10s',
      hostModeSub: 'Hosting Mahjong Night? Drop this free 10-minute prep link in your group chat so beginners arrive knowing the tiles & flow — no app, no sign-up.',
      nameLbl: 'Host Name (max 18 chars)',
      namePh: 'e.g. Sarah',
      styleLbl: 'Which ruleset are you playing?',
      whenLbl: 'Game Night Time (optional, max 24 chars)',
      whenPh: 'e.g. This Saturday 7pm',
      whenPresets: ['Tonight', 'This Weekend', 'Next Game Night'],
      createBtn: 'Create 4-Seat Prep Link 🀄️',
      seatEast: 'East · Host',
      seatOpen: ['South · Open Seat', 'West · Open Seat', 'North · Open Seat'],
      seatReadyTag: '✅ Ready (Host)',
      seatWaitTag: 'Waiting for friend to warm up',
      copyInviteBtn: 'Copy Group-Chat Message + Prep Link',
      copiedInviteBtn: '✓ Message & Prep Link Copied!',
      previewGuestBtn: 'Preview Guest Warmup View →',
      inviteMsg: "We're playing {style} {when}! 🀄️ So we don't spend the first hour explaining rules, tap my free 10-min warmup table (no app, no sign-up):\n{url}",
      guestTitle: "🀄️ {host} invited you to {when}'s {style} Table",
      guestSub: '3 quick steps (~10 min) so you walk up to the table with confidence — zero app, zero sign-up.',
      progressLbl: 'Warmup Progress: {done} / 3 steps',
      step1Title: 'Step 1 (3 min) · Know the Tiles & Core Flow',
      step1DoneBtn: 'Got the Tiles & Basics ✓',
      step1Completed: '✓ Step 1 Complete',
      step2Title: 'Step 2 (4 min) · 3-Question Rules Warmup',
      step2Completed: '✓ All 3 Questions Cleared!',
      step3Title: 'Step 3 (3 min) · Play 1 Quick Hand at the AI Table',
      step3PlayBtn: 'Open Free AI Practice Table (New Tab) →',
      step3MarkBtn: 'I Practised / Mark Step 3 Done ✓',
      step3Completed: '✓ Step 3 Complete',
      readyStamp: "✅ Seat Confirmed! Ready for {host}'s Table",
      copyReadyBtn: 'Copy "I\'m Ready!" Reply for Group Chat',
      copiedReadyBtn: '✓ Reply Copied — Paste it in your group chat!',
      readyMsg: "Done with {host}'s 10-min Mahjong warmup — I'm ready for {when}! 🀄️✅",
      flipHostBtn: 'Hosting your own Mahjong night? Create your table in 10s →',
      defaultHost: 'Your Host',
      defaultWhen: 'This Weekend'
    }
  };

  function sanitize(raw, maxLen) {
    if (Utils && typeof Utils.sanitizeUserText === 'function') return Utils.sanitizeUserText(raw, maxLen);
    return String(raw ?? '').replace(/https?:\/\/\S*/gi, '').replace(/www\.\S*/gi, '').replace(/[<>"'`\\]/g, '').trim().slice(0, maxLen || 18);
  }

  function esc(v) {
    if (Utils && typeof Utils.esc === 'function') return Utils.esc(v);
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function track(eventName, props) {
    if (typeof global.msTrack === 'function') global.msTrack(eventName, props);
    else if (Utils && typeof Utils.track === 'function') Utils.track(eventName, props);
  }

  function parseInviteQuery(searchStr, lang) {
    const c = COPY[lang] || COPY.en;
    const raw = String(searchStr || '').replace(/^\?/, '');
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const rawHost = params.get('host');
    if (!rawHost) return null;
    const host = sanitize(rawHost, 18) || c.defaultHost;
    const rawStyle = (params.get('style') || '').toLowerCase();
    const style = STYLES[rawStyle] ? rawStyle : DEFAULT_STYLE[lang] || 'american';
    const when = sanitize(params.get('when') || '', 24) || c.defaultWhen;
    return { host, style, when };
  }

  function buildInviteUrl(host, style, when, lang) {
    const prefix = lang === 'zh' ? '' : `${lang}/`;
    const origin = (typeof global.location !== 'undefined' && global.location && /^https?:/.test(global.location.origin) && !/localhost|127\.0\.0\.1/.test(global.location.origin))
      ? global.location.origin
      : 'https://mahjongsteps.com';
    const cleanHost = sanitize(host, 18) || (COPY[lang] || COPY.en).defaultHost;
    const cleanStyle = STYLES[style] ? style : (DEFAULT_STYLE[lang] || 'american');
    const cleanWhen = sanitize(when, 24);
    const q = new URLSearchParams();
    q.set('host', cleanHost);
    q.set('style', cleanStyle);
    if (cleanWhen) q.set('when', cleanWhen);
    q.set('ref', 'table');
    return `${origin}/${prefix}tools/weekend-table/?${q.toString()}`;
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

  function tileSvg(id, lang) {
    const art = Art && typeof Art.svg === 'function' ? Art.svg(id) : id;
    const name = Utils && typeof Utils.tileName === 'function' ? Utils.tileName(id, lang) : id;
    return `<span class="tile" role="img" aria-label="${esc(name)}">${art}</span>`;
  }

  function hydrateSafeText(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const nodes = root.querySelectorAll('[data-safe-text]');
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].textContent = nodes[i].dataset.safeText || '';
    }
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = COPY[rootEl.dataset.lang] ? rootEl.dataset.lang : 'en';
    const rootRel = rootEl.dataset.rootRel || (lang === 'zh' ? '../../' : '../../../');
    const search = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const parsed = parseInviteQuery(search, lang);

    const state = {
      lang,
      view: parsed ? 'guest' : 'host',
      hostName: parsed ? parsed.host : '',
      style: parsed ? parsed.style : (DEFAULT_STYLE[lang] || 'american'),
      when: parsed ? parsed.when : COPY[lang].whenPresets[1],
      created: false,
      copiedInvite: false,
      copiedReady: false,
      step1Done: false,
      quizAnswers: [null, null, null],
      step3Done: false
    };

    function storageKey() {
      return `mj-weekend-v1-${state.style}-${sanitize(state.hostName, 18)}`;
    }

    function loadGuestProgress() {
      if (!Utils) return;
      const saved = Utils.storage.readJson(storageKey());
      if (saved && typeof saved === 'object') {
        state.step1Done = !!saved.step1Done;
        state.step3Done = !!saved.step3Done;
        if (Array.isArray(saved.quizAnswers) && saved.quizAnswers.length === 3) {
          state.quizAnswers = saved.quizAnswers.slice();
        }
      }
    }

    function saveGuestProgress() {
      if (!Utils) return;
      Utils.storage.writeJson(storageKey(), {
        step1Done: state.step1Done,
        quizAnswers: state.quizAnswers,
        step3Done: state.step3Done
      });
    }

    if (parsed) loadGuestProgress();

    function step2Done() {
      const qs = STYLES[state.style].quizzes;
      return qs.every((q, i) => state.quizAnswers[i] === q.ok);
    }

    function coachHref() {
      const mode = STYLES[state.style].mode;
      if (lang === 'en') return `${rootRel}en/#coach/${mode}`;
      if (lang === 'tw') return `${rootRel}tw/#coach/${mode}`;
      return `${rootRel}?lang=zh#coach/${mode}`;
    }

    function renderHostView(c) {
      const cleanHost = sanitize(state.hostName, 18) || c.defaultHost;
      const url = buildInviteUrl(cleanHost, state.style, state.when, lang);
      const seatCard = state.created
        ? `<div class="mj-wk-seats-card">
            <div class="mj-wk-seats-grid">
              <div class="mj-wk-seat is-ready">
                <small>${esc(c.seatEast)}</small>
                <strong data-safe-text="${esc(cleanHost)}">${esc(cleanHost)}</strong>
                <span>${esc(c.seatReadyTag)}</span>
              </div>
              ${c.seatOpen.map(lbl => `<div class="mj-wk-seat">
                <small>${esc(lbl)}</small>
                <strong>—</strong>
                <span>${esc(c.seatWaitTag)}</span>
              </div>`).join('')}
            </div>
            <div class="dp-pk-link-preview" data-safe-text="${esc(url)}">${esc(url)}</div>
            <div class="sp-cta-row" style="margin-top:12px">
              <button type="button" class="btn" data-wk-copy-invite>${esc(state.copiedInvite ? c.copiedInviteBtn : c.copyInviteBtn)}</button>
              <button type="button" class="btn alt" data-wk-preview>${esc(c.previewGuestBtn)}</button>
            </div>
          </div>`
        : '';

      return `<div class="mj-tool-wrap">
        <div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.hostModeTitle)}</h2>
          </div>
          <p style="margin:0 0 14px;color:#4a5e48;font-size:14px;line-height:1.6">${esc(c.hostModeSub)}</p>
          <div class="mj-wk-form">
            <label class="mj-wk-field">
              <span>${esc(c.nameLbl)}</span>
              <input type="text" maxlength="18" value="${esc(state.hostName)}" placeholder="${esc(c.namePh)}" data-wk-input="hostName">
            </label>
            <div class="mj-wk-field">
              <span>${esc(c.styleLbl)}</span>
              <div class="mj-wk-style-grid">
                ${Object.keys(STYLES).map(key => `<button type="button" class="mj-wk-style-btn${state.style === key ? ' active' : ''}" data-wk-style="${key}">${esc(STYLES[key].name[lang])}</button>`).join('')}
              </div>
            </div>
            <div class="mj-wk-field">
              <span>${esc(c.whenLbl)}</span>
              <input type="text" maxlength="24" value="${esc(state.when)}" placeholder="${esc(c.whenPh)}" data-wk-input="when">
              <div class="mj-tool-presets" style="margin-top:6px">
                ${c.whenPresets.map(w => `<button type="button" class="mj-tool-chip${state.when === w ? ' active' : ''}" data-wk-when="${esc(w)}">${esc(w)}</button>`).join('')}
              </div>
            </div>
            <div>
              <button type="button" class="btn" data-wk-create>${esc(c.createBtn)}</button>
            </div>
          </div>
          ${seatCard}
        </div>
      </div>`;
    }

    function renderGuestView(c) {
      const st = STYLES[state.style];
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
      const s2 = step2Done();
      const doneCount = (state.step1Done ? 1 : 0) + (s2 ? 1 : 0) + (state.step3Done ? 1 : 0);
      const pct = Math.round((doneCount / 3) * 100);
      const heroTitle = c.guestTitle
        .replace('{host}', hostDisp)
        .replace('{when}', whenDisp)
        .replace('{style}', st.short[lang]);
      const stampText = c.readyStamp.replace('{host}', hostDisp);

      const celebrateHtml = doneCount === 3
        ? `<div class="mj-wk-ready-box" role="status">
            <div class="mj-wk-stamp" data-safe-text="${esc(stampText)}">${esc(stampText)}</div>
            <div class="sp-cta-row" style="justify-content:center;margin-top:12px">
              <button type="button" class="btn" data-wk-copy-ready>${esc(state.copiedReady ? c.copiedReadyBtn : c.copyReadyBtn)}</button>
              <button type="button" class="btn alt" data-wk-flip-host>${esc(c.flipHostBtn)}</button>
            </div>
          </div>`
        : '';

      return `<div class="mj-tool-wrap">
        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong data-safe-text="${esc(heroTitle)}">${esc(heroTitle)}</strong>
            <span class="mj-tool-rack-status${doneCount === 3 ? ' is-ready' : ''}">${esc(c.progressLbl.replace('{done}', String(doneCount)))}</span>
          </div>
          <p class="mj-tool-rack-hint" style="margin-top:0">${esc(c.guestSub)}</p>
          <div class="mj-wk-bar"><i style="width:${pct}%"></i></div>
        </div>

        ${celebrateHtml}

        <div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.step1Title)}</h2>
            ${state.step1Done ? `<span class="mj-tool-badge ok">${esc(c.step1Completed)}</span>` : ''}
          </div>
          <p style="margin:0 0 12px;color:#3d533c;font-size:14px;line-height:1.65">${esc(st.summary[lang])}</p>
          <div class="mj-wk-sample-tiles">${st.sampleTiles.map(id => tileSvg(id, lang)).join('')}</div>
          ${state.step1Done ? '' : `<button type="button" class="btn" style="margin-top:12px" data-wk-step1>${esc(c.step1DoneBtn)}</button>`}
        </div>

        <div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.step2Title)}</h2>
            ${s2 ? `<span class="mj-tool-badge ok">${esc(c.step2Completed)}</span>` : ''}
          </div>
          <div class="mj-wk-quizzes">
            ${st.quizzes.map((q, qi) => {
              const picked = state.quizAnswers[qi];
              const isRight = picked === q.ok;
              return `<div class="mj-wk-quiz">
                <p><strong>Q${qi + 1}.</strong> ${esc(q.q[lang])}</p>
                <div class="mj-wk-quiz-opts">
                  ${q.opts[lang].map((opt, oi) => {
                    const cls = ['mj-tool-chip', picked === oi ? (oi === q.ok ? 'active' : 'danger') : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-wk-quiz="${qi}" data-wk-opt="${oi}">${esc(opt)}</button>`;
                  }).join('')}
                </div>
                ${picked !== null ? `<div class="mj-wk-exp ${isRight ? 'is-ok' : 'is-bad'}">${isRight ? '✅ ' : '💡 '}${esc(q.exp[lang])}</div>` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${esc(c.step3Title)}</h2>
            ${state.step3Done ? `<span class="mj-tool-badge ok">${esc(c.step3Completed)}</span>` : ''}
          </div>
          <div class="sp-cta-row">
            <a class="btn" href="${coachHref()}" target="_blank" rel="noopener" data-wk-open-table>${esc(c.step3PlayBtn)}</a>
            ${state.step3Done ? '' : `<button type="button" class="btn alt" data-wk-step3>${esc(c.step3MarkBtn)}</button>`}
          </div>
        </div>
      </div>`;
    }

    function render() {
      const c = COPY[state.lang];
      rootEl.innerHTML = state.view === 'guest' ? renderGuestView(c) : renderHostView(c);
      hydrateSafeText(rootEl);
    }

    rootEl.addEventListener('input', e => {
      const field = e.target && e.target.dataset ? e.target.dataset.wkInput : null;
      if (field === 'hostName') {
        state.hostName = sanitize(e.target.value, 18);
        state.copiedInvite = false;
      } else if (field === 'when') {
        state.when = sanitize(e.target.value, 24);
        state.copiedInvite = false;
      }
    });

    rootEl.addEventListener('click', e => {
      const target = e.target && typeof e.target.closest === 'function' ? e.target.closest('button, a') : null;
      if (!target) return;
      const d = target.dataset || {};
      const c = COPY[state.lang];
      if (d.wkStyle && STYLES[d.wkStyle]) {
        state.style = d.wkStyle;
        state.copiedInvite = false;
        render();
        return;
      }
      if (d.wkWhen) {
        state.when = sanitize(d.wkWhen, 24);
        state.copiedInvite = false;
        render();
        return;
      }
      if ('wkCreate' in d) {
        state.created = true;
        state.copiedInvite = false;
        track('table_created', { style: state.style, lang });
        render();
        return;
      }
      if ('wkCopyInvite' in d) {
        const cleanHost = sanitize(state.hostName, 18) || c.defaultHost;
        const cleanWhen = sanitize(state.when, 24) || c.defaultWhen;
        const url = buildInviteUrl(cleanHost, state.style, cleanWhen, lang);
        const msg = c.inviteMsg
          .replace('{style}', STYLES[state.style].short[lang])
          .replace('{when}', cleanWhen)
          .replace('{url}', url);
        copyClipboard(msg);
        state.copiedInvite = true;
        track('table_invite_copied', { style: state.style, lang });
        render();
        return;
      }
      if ('wkPreview' in d) {
        state.view = 'guest';
        state.step1Done = false;
        state.quizAnswers = [null, null, null];
        state.step3Done = false;
        render();
        return;
      }
      if ('wkStep1' in d) {
        state.step1Done = true;
        saveGuestProgress();
        render();
        return;
      }
      if (d.wkQuiz !== undefined && d.wkOpt !== undefined) {
        const qi = Number(d.wkQuiz);
        const oi = Number(d.wkOpt);
        if (qi >= 0 && qi < 3) {
          state.quizAnswers[qi] = oi;
          saveGuestProgress();
          render();
        }
        return;
      }
      if ('wkStep3' in d || 'wkOpenTable' in d) {
        state.step3Done = true;
        saveGuestProgress();
        render();
        return;
      }
      if ('wkCopyReady' in d) {
        const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
        const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
        const msg = c.readyMsg.replace('{host}', hostDisp).replace('{when}', whenDisp);
        copyClipboard(msg);
        state.copiedReady = true;
        track('table_guest_completed', { style: state.style, lang });
        render();
        return;
      }
      if ('wkFlipHost' in d) {
        state.view = 'host';
        state.hostName = '';
        state.created = false;
        state.copiedInvite = false;
        render();
      }
    });

    render();
    return { state, render };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="weekend"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = { STYLES, parseInviteQuery, buildInviteUrl, mount };
  global.MahjongWeekendTableTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
