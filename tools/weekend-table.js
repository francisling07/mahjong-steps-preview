/* Mahjong Night — Editorial V3.1 UI matching Mahjong-Night-HD.zip mockups.
   Invite friends. Warm up together. Play better.
   - 4 dedicated views: Host (desktop 2-col / mobile banner), Guest Invite, Immersive 60s Challenge (wide/portrait felt), Editorial Reveal.
   - Bespoke Shanghai night-garden emerald felt artwork (felt-square / felt-wide / felt-portrait) with #06493e instant CSS fallback.
   - Honest static mode (zero fabricated guest names/counts), NightStoreAdapter (Phase 2 ready), offline QR, real Canvas PNG art cards, & 9 anonymous mn_* events.
   Dual-loaded: browser global `MahjongWeekendTableTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;
  const Challenges = isNode ? require('./night-challenges.js') : global.MahjongNightChallenges;
  const QRMini = isNode ? require('./qr-mini.js') : global.MahjongQRMini;

  const STYLES = {
    american: {
      mode: 'am',
      name: { zh: '美式麻将（Charleston & Joker）', tw: '美式麻將（Charleston & Joker）', en: 'American Mah Jongg' },
      short: { zh: '美式麻将', tw: '美式麻將', en: 'American Mah Jongg' },
      fanTiles: ['s1', 'z5', 'p5'],
      sampleTiles: ['p1', 's1', 'm1', 'z5', 'f1', 'j1'],
      challengeTag: { zh: 'Charleston · 选 3 张向右传', tw: 'Charleston · 選 3 張向右傳', en: 'Charleston · Pick 3 tiles to pass' },
      tipTitle: { zh: '留好你的 Joker', tw: '留好你的 Joker', en: 'Keep your Joker' },
      tipBody: { zh: 'Charleston 换牌全程严禁传出 Joker。', tw: 'Charleston 換牌全程嚴禁傳出 Joker。', en: 'Jokers stay on your rack during the Charleston.' },
      tipCta: { zh: '练习 Charleston 换牌 →', tw: '練習 Charleston 換牌 →', en: 'Practice the Charleston →' },
      tipSlug: 'tools/american-charleston-trainer/',
      summary: {
        zh: '152 张牌（含 8 张花牌与 8 张万能 Joker）；开局先做 Charleston 三张换牌（绝不能传 Joker），对照牌型卡拼组目标行。',
        tw: '152 張牌（含 8 張花牌與 8 張萬能 Joker）；開局先做 Charleston 三張換牌（絕不能傳 Joker），對照牌型卡拼組目標行。',
        en: '152 tiles including 8 Flowers & 8 wild Jokers. Begin with the Charleston 3-tile pass (never pass a Joker!), then build a winning line.'
      },
      quizzes: [
        {
          q: { zh: '开局 Charleston 换牌时，可以把 Joker 传给别人吗？', tw: '開局 Charleston 換牌時，可以把 Joker 傳給別人嗎？', en: 'Can you pass a Joker during the Charleston?' },
          opts: { zh: ['可以，随便传', '绝对禁止传 Joker'], tw: ['可以，隨便傳', '絕對禁止傳 Joker'], en: ['Yes, any tile is fine', 'No — never pass a Joker'] },
          ok: 1,
          exp: { zh: '铁律：Charleston 与友情换牌全程严禁传递 Joker。', tw: '鐵律：Charleston 與友情換牌全程嚴禁傳遞 Joker。', en: 'Rule #1: Jokers can NEVER be passed in the Charleston or Courtesy Pass.' }
        },
        {
          q: { zh: '手牌里的「对子（Pair）」能用 Joker 代替吗？', tw: '手牌裡的「對子（Pair）」能用 Joker 代替嗎？', en: 'Can a Joker substitute inside a Pair (2 tiles)?' },
          opts: { zh: ['不能，仅限 3 张及以上牌组', '可以代替任何牌'], tw: ['不能，僅限 3 張及以上牌組', '可以代替任何牌'], en: ['No — only Pungs (3), Kongs (4), Quints (5)+', 'Yes, even in pairs or singles'] },
          ok: 0,
          exp: { zh: 'Joker 只能用在 3 张及以上相同牌组（碰/杠/五张），绝不能用于单张或对子。', tw: 'Joker 只能用在 3 張及以上相同牌組，絕不能用於單張或對子。', en: 'Jokers are legal only in sets of 3 or more identical tiles — never singles or pairs.' }
        },
        {
          q: { zh: '什么时候能用真牌换回对手桌上亮出的 Joker？', tw: '什麼時候能用真牌換回對手桌上亮出的 Joker？', en: 'When can you redeem an exposed Joker from another player’s rack?' },
          opts: { zh: ['随时抢换', '轮到自己回合（摸牌/鸣牌后、打牌前）'], tw: ['隨時搶換', '輪到自己回合（摸牌／鳴牌後、打牌前）'], en: ['Any time out of turn', 'Only during your own turn before discarding'] },
          ok: 1,
          exp: { zh: '必须在自己回合内（摸牌或鸣牌之后、打牌之前），用对应的自然牌交换。', tw: '必須在自己回合內（摸牌或鳴牌之後、打牌之前），用對應的自然牌交換。', en: 'You may swap a matching natural tile for an exposed Joker only on your own turn.' }
        }
      ]
    },
    hk: {
      mode: 'hk',
      name: { zh: '香港麻将（3 番起胡 · 10 番封顶）', tw: '香港麻雀（3 番起胡 · 10 番封頂）', en: 'Hong Kong Mahjong' },
      short: { zh: '香港麻将', tw: '香港麻雀', en: 'Hong Kong Mahjong' },
      fanTiles: ['m1', 'z5', 'p5'],
      sampleTiles: ['m1', 'm2', 'm3', 'p5', 's8', 'z5'],
      challengeTag: { zh: '港麻 3 番起胡 · 规则判定', tw: '港麻 3 番起胡 · 規則判定', en: '3-Faan Minimum · Table Ruling' },
      tipTitle: { zh: '记住两条 3 番快车道', tw: '記住兩條 3 番快車道', en: 'Remember the 3-Faan Baseline' },
      tipBody: { zh: '混一色（3 番）与对对胡（3 番）单靠一项即可安全起胡。', tw: '混一色（3 番）與對對胡（3 番）單靠一項即可安全起胡。', en: 'Half Flush (3 faan) and All Triplets (3 faan) clear the minimum on their own.' },
      tipCta: { zh: '打开香港麻将算番器 →', tw: '打開香港麻雀計番器 →', en: 'Open HK Faan Calculator →' },
      tipSlug: 'tools/hk-faan-calculator/',
      summary: {
        zh: '136 张无花经典规则：凑齐「4 组面子（顺子/刻子）+ 1 对将」并满足 3 番起胡即可胡牌，新手最稳路线是混一色（3 番）或对对胡（3 番）。',
        tw: '136 張無花經典規則：湊齊「4 組面子（順子／刻子）+ 1 對眼」並達 3 番起胡即可食胡，新手最穩路線係混一色（3 番）或對對胡（3 番）。',
        en: '136 tiles: build 4 sets + 1 pair with at least 3 faan (capped at 10). Easiest paths: Half Flush (3 faan) or All Triplets (3 faan).'
      },
      quizzes: [
        {
          q: { zh: '标准香港麻将至少需要几番才能宣告胡牌？', tw: '標準香港麻雀至少需要幾番才能宣告食胡？', en: 'What is the classic minimum faan required to win in Hong Kong Mahjong?' },
          opts: { zh: ['1 番', '3 番', '8 番'], tw: ['1 番', '3 番', '8 番'], en: ['1 faan', '3 faan', '8 faan'] },
          ok: 1,
          exp: { zh: '经典清章港麻实行「三番起胡、十番封顶」。', tw: '經典清章港麻實行「三番起胡、十番封頂」。', en: 'Classic HK Mahjong requires a 3-faan minimum with a 10-faan limit cap.' }
        },
        {
          q: { zh: '「吃（上）」牌只能吃哪一家打出的牌？', tw: '「上（吃）」牌只能取哪一家打出的牌？', en: 'Which player’s discard can you Chow (sequence)?' },
          opts: { zh: ['仅限上家（左手边）', '任意三家'], tw: ['僅限上家（左手邊）', '任意三家'], en: ['Only the player to your left', 'Any of the 3 opponents'] },
          ok: 0,
          exp: { zh: '吃牌只能取上家（左手边）的弃牌；碰和胡则可以接任意三家。', tw: '上牌只能取上家棄牌；碰與食胡可接任意三家。', en: 'Chows are allowed only from the player to your left; Pungs and wins work from anyone.' }
        },
        {
          q: { zh: '以下哪一组最稳妥能直接满足 3 番起胡？', tw: '以下哪一組最穩妥能直接達標 3 番起胡？', en: 'Which pattern hits the 3-faan minimum all by itself?' },
          opts: { zh: ['混一色（一门数牌 + 字牌）', '单靠平胡（全顺子）'], tw: ['混一色（一門數牌 + 字牌）', '單靠平胡（全順子）'], en: ['Half Flush (1 suit + Honours = 3 faan)', 'All Sequences alone (1 faan)'] },
          ok: 0,
          exp: { zh: '混一色与对对胡各自值 3 番，单凭一项就能安全起胡！', tw: '混一色與對對胡各自值 3 番，單憑一項即可安全起胡！', en: 'Half Flush and All Triplets each score 3 faan on their own.' }
        }
      ]
    },
    sc: {
      mode: 'sc',
      name: { zh: '四川血战到底（108 张 · 定缺）', tw: '四川血戰到底（108 張 · 定缺）', en: 'Sichuan Blood Battle' },
      short: { zh: '四川血战', tw: '四川血戰', en: 'Sichuan Blood Battle' },
      fanTiles: ['m5', 'p5', 's5'],
      sampleTiles: ['m1', 'm5', 'p2', 'p8', 's3', 's9'],
      challengeTag: { zh: '开局 13 张 · 定缺哪一门？', tw: '開局 13 張 · 定缺哪一門？', en: 'Opening 13 · Choose Missing Suit' },
      tipTitle: { zh: '切忌留花猪', tw: '切忌留花豬', en: 'Clear Your Missing Suit First' },
      tipBody: { zh: '四川血战只用 108 张万筒条且禁吃牌，必须打光定缺花色才能胡牌。', tw: '四川血戰只用 108 張萬筒索且禁吃牌，必須打光定缺花色才能胡牌。', en: '108 suited tiles only, no Chows — void every tile of your missing suit before winning.' },
      tipCta: { zh: '打开四川麻将算番器 →', tw: '打開四川麻將算番器 →', en: 'Open Sichuan Fan Calculator →' },
      tipSlug: 'tools/sichuan-fan-calculator/',
      summary: {
        zh: '只用万/筒/条三门共 108 张（无字无花）：开局定缺一门且必须打光、不能吃牌、一家胡后三家继续血战到底！',
        tw: '只用萬／筒／索三門共 108 張（無字無花）：開局定缺一門且必須打光、不能吃牌、一家胡後三家繼續血戰到底！',
        en: '108 suited tiles only (no Winds/Dragons). Pick a missing suit to void, Pungs/Kongs only (no Chows), and play continues after the first win!'
      },
      quizzes: [
        {
          q: { zh: '四川血战到底开局「定缺」后，胡牌时手里能留缺门牌吗？', tw: '四川血戰到底開局「定缺」後，胡牌時手裡能留缺門牌嗎？', en: 'Can you win in Sichuan Blood Battle while still holding a tile of your missing suit?' },
          opts: { zh: ['绝对不能（会变花猪）', '只要凑齐 4 组 1 对就行'], tw: ['絕對不能（會變花豬）', '只要湊齊 4 組 1 對就行'], en: ['Never (illegal Piggy hand)', 'Yes, if you have 4 sets + 1 pair'] },
          ok: 0,
          exp: { zh: '手里或副露留有缺门牌一律算「花猪」，无法胡牌且流局要赔分。', tw: '手裡或副露留有缺門牌即為「花豬」，不可胡牌。', en: 'Keeping any missing-suit tile makes your hand an illegal Piggy.' }
        },
        {
          q: { zh: '四川血战到底允许「吃牌」吗？', tw: '四川血戰到底允許「吃牌」嗎？', en: 'Are Chows (calling sequences) allowed in Sichuan Blood Battle?' },
          opts: { zh: ['允许', '不允许，只能碰和杠'], tw: ['允許', '不允許，只能碰和槓'], en: ['Yes', 'No — Pungs and Kongs only'] },
          ok: 1,
          exp: { zh: '四川血战禁吃牌，只能碰、明杠、暗杠和自摸/接炮胡。', tw: '四川血戰禁止吃牌，只能碰與槓。', en: 'Chows are disabled in Sichuan Blood Battle — only Pungs and Kongs.' }
        },
        {
          q: { zh: '第一家胡牌后，这盘四川血战结束吗？', tw: '第一家胡牌後，這盤四川血戰結束嗎？', en: 'Does the hand end when the first player wins?' },
          opts: { zh: ['不结束，其余三家继续血战', '立刻结束洗牌'], tw: ['不結束，其餘三家繼續血戰', '立刻結束洗牌'], en: ['No — the other 3 players keep playing!', 'Yes, deal ends immediately'] },
          ok: 0,
          exp: { zh: '直到三家胡牌或摸完牌墙才结束，这就是「血战到底」！', tw: '直到三家胡牌或摸完牌牆才結束，這就是「血戰到底」！', en: 'Play continues until 3 players win or the wall runs out!' }
        }
      ]
    },
    mcr: {
      mode: 'mcr',
      name: { zh: '中国国标麻将 MCR（8 分起和）', tw: '中國國標麻將 MCR（8 分起和）', en: 'Chinese Official (MCR)' },
      short: { zh: '国标 MCR', tw: '國標 MCR', en: 'Chinese Official (MCR)' },
      fanTiles: ['s1', 'z6', 'f1'],
      sampleTiles: ['m1', 'p5', 's9', 'z1', 'z6', 'f1'],
      challengeTag: { zh: '国标 8 分起和 · 规则判定', tw: '國標 8 分起和 · 規則判定', en: '8-Point Minimum · MCR Ruling' },
      tipTitle: { zh: '花牌不计入 8 分起和', tw: '花牌不計入 8 分起和', en: 'Flowers Don’t Count Toward 8 Pts' },
      tipBody: { zh: '花牌每张 +1 分，但仅在已满足 8 分基础番之后才额外计入。', tw: '花牌每張 +1 分，但僅在已滿足 8 分基礎番之後才額外計入。', en: 'Bonus flowers add +1 pt each only after your hand already reaches 8 base points.' },
      tipCta: { zh: '查阅国标 81 番图解 →', tw: '查閱國標 81 番圖解 →', en: 'Browse All 81 MCR Patterns →' },
      tipSlug: 'mcr-mahjong-81-fans/',
      summary: {
        zh: '144 张含 8 张花牌：81 个官方番种组合满 8 分起和（注意：花牌每张 +1 分，但不计入 8 分起和门槛！）。',
        tw: '144 張含 8 張花牌：81 個官方番種組合滿 8 分起和（注意：花牌每張 +1 分，但不計入 8 分起和門檻！）。',
        en: '144 tiles with 8 Flowers. Combine any of the 81 official patterns to reach 8+ base points (Flowers add +1 pt AFTER you hit 8 pts).'
      },
      quizzes: [
        {
          q: { zh: '中国国标 MCR 的起和门槛是多少分？', tw: '中國國標 MCR 的起和門檻是多少分？', en: 'What is the minimum base score to win in Chinese Official (MCR)?' },
          opts: { zh: ['3 分', '8 分', '16 分'], tw: ['3 分', '8 分', '16 分'], en: ['3 points', '8 points', '16 points'] },
          ok: 1,
          exp: { zh: '国标 MCR 统一实行 8 分起和（不含花牌）。', tw: '國標 MCR 統一實行 8 分起和（不含花牌）。', en: 'MCR requires at least 8 base points before bonus flowers.' }
        },
        {
          q: { zh: '已有 6 分基础番 + 2 张花牌，能达到国标 8 分起和吗？', tw: '已有 6 分基礎番 + 2 張花牌，能達到國標 8 分起和嗎？', en: 'Do 6 base points + 2 Flower tiles satisfy the 8-point MCR minimum?' },
          opts: { zh: ['可以，6+2=8 分', '不可以，花牌不计入 8 分门槛'], tw: ['可以，6+2=8 分', '不可以，花牌不計入 8 分門檻'], en: ['Yes (6 + 2 = 8)', 'No — Flowers never count toward the 8-pt minimum'] },
          ok: 1,
          exp: { zh: '花牌只在满足 8 分起和后额外加分，绝不计入起和门槛！', tw: '花牌只在滿足 8 分起和後額外加分，絕不計入起和門檻！', en: 'Flowers only add bonus points once your hand already scores 8+ base points.' }
        },
        {
          q: { zh: '以下哪项单靠自己就能直接突破 8 分起和？', tw: '以下哪項單靠自己就能直接突破 8 分起和？', en: 'Which single pattern clears the 8-point MCR minimum on its own?' },
          opts: { zh: ['清龙（同花色 1-9，16 分）', '碰碰和（6 分）'], tw: ['清龍（同花色 1-9，16 分）', '碰碰和（6 分）'], en: ['Pure Straight (1-9 of one suit, 16 pts)', 'All Pungs alone (6 pts)'] },
          ok: 0,
          exp: { zh: '清龙高达 16 分（且允许吃牌），碰碰和仅 6 分还需再配 2 分小番。', tw: '清龍高達 16 分，碰碰和僅 6 分還需搭配其他小番。', en: 'Pure Straight is worth 16 points all by itself!' }
        }
      ]
    }
  };

  const DEFAULT_STYLE = { zh: 'hk', tw: 'hk', en: 'american' };

  const COPY = {
    zh: {
      hostEyebrow: 'HOST A TABLE · 发起牌局',
      hostTitlePre: 'Mahjong ',
      hostTitleEm: 'Night',
      hostSub: '10 秒生成一份温暖邀请函，约齐整桌好友一起热身。',
      trustLine: '免费 · 免下载 App · 免注册账号',
      reuseBanner: (host, style) => `下周再约？一键复用 ${host} 上次的「${style}」设置 →`,
      reuseApplied: '已生成全新牌局编号与新挑战题，调整时间即可发出！',
      nameLbl: '你的称呼',
      namePh: '如：小陈 / Sarah',
      styleLbl: '麻将玩法',
      whenLbl: '开局时间',
      whenPills: ['今晚', '本周末', '自定义'],
      whenCustomPh: '如：周六晚 7:00',
      whenNextDefault: '下周末',
      addChallengeTitle: '附带一道 60 秒同桌挑战',
      shuffleBtn: '换一题',
      hostLockBtn: '房主先锁答案',
      hostLockedTag: '✓ 房主已锁定答案（对牌友保密）',
      createBtn: '约 3 位牌友',
      updateBtn: '更新邀请函',
      previewBtn: '预览牌友画面',
      sharePrimaryWeb: '一键发给好友',
      shareCopyBtn: '复制邀请文案与链接',
      shareCopiedBtn: '✓ 已复制！直接粘贴发群',
      shareSaveImg: '保存邀请图 PNG',
      shareSavedImg: '✓ 已保存邀请图',
      shareQrBtn: '现场二维码',
      cleanModeLbl: '纯净无网址模式（小红书/朋友圈防限流）',
      copyFailHint: '浏览器拦截了自动复制，请全选下方内容手动复制：',
      tableHeadlineSuffix: '的牌桌',
      hostSeatSuffix: '房主',
      openSeat: '空位',
      openSeatsSummary: (n) => `空余 ${n} 席`,
      yourSeatLabel: '你的席位',
      seatConfirmed: '已确认',
      seatMaybe: '待定',
      seatModalHint: '保存在本机，方便记录群聊里已确认赴约的牌友：',
      seatNamePh: '朋友昵称',
      seatSaveBtn: '保存',
      seatClearBtn: '清空',
      staticHonestNote: '免注册静态邀请 · 牌友会把出席回复发回群聊',
      previewBarTxt: '预览模式 — 这是牌友点开邀请看到的画面（不计入统计）',
      previewBackBtn: '← 返回编辑邀请',
      guestEyebrow: 'MAHJONG NIGHT',
      guestInvitedPre: '诚邀',
      guestInvitedEm: '入座！',
      guestSavedSeat: (host) => `${host} 为你留好了一个位置，新手也欢迎！`,
      rsvpTitle: '能来赴约吗？',
      rsvpIn: '我来！',
      rsvpMaybe: '待定',
      rsvpOut: '这次来不了',
      rsvpChangeHint: '随时可以更改你的回复。',
      rsvpReplyHint: '一键复制回复发回你们的群聊：',
      rsvpCopyBtn: '复制群聊回复',
      rsvpCopiedBtn: '✓ 已复制！发回群聊吧',
      rsvpMsgIn: (host, style, when, url, didChallenge) => didChallenge
        ? `我参加 ${host} 的${style}局（${when}）！🀄️❤️ 我刚锁下 60 秒同桌挑战的答案，看看你们会不会选一样的（绝不剧透）：${url}`
        : `我参加 ${host} 的${style}局（${when}）！🀄️❤️ 一起点开试下 60 秒同桌小挑战吧：${url}`,
      rsvpMsgMaybe: (host, style, when, url) => `${host} 的${style}局（${when}）我先报个待定 🀄️ 顺手先试了这道 60 秒挑战：${url}`,
      rsvpMsgOut: (host, style, when) => `这次 ${host} 的${style}局（${when}）遗憾缺席，下周算我一个！🀄️`,
      inviteMsg: (host, style, when, url) => `🀄 ${when}，来 ${host} 的${style}局吧！新手也欢迎 ❤️\n有空来吗？我还选了一道 60 秒小挑战，看看我们会不会做出一样的选择：\n${url}`,
      challengeKicker: '60-SECOND CHALLENGE · 60 秒同桌挑战',
      challengeBannerEyebrow: 'TABLE CHALLENGE',
      challengeBackTable: (host) => `← 返回 ${host} 的牌桌`,
      challengeReset: '重选',
      challengeSelectedCount: (n) => `已选 ${n} / 3 张`,
      challengeRevealBtn: '锁定我的选择',
      challengeJokerGuard: '⛔ Charleston 换牌严禁传出 Joker！请改选其他自然牌。',
      challengeMissingOpts: { m: '定缺万子', p: '定缺筒子', s: '定缺条子' },
      revealEyebrow: 'TABLE CHALLENGE',
      revealHeadPre: '同桌',
      revealHeadEm: '拆解',
      revealCardOk: '判定完全正确！',
      revealCardNo: '规则解析揭晓',
      revealCardStrategy: '你的选牌已锁定！',
      revealYourPass: '你的选择',
      revealYouRow: '你',
      revealYoursTag: '你的选择',
      revealSyncTeaser: (host) => `想知道 ${host} 和同桌其他牌友选了什么？去群聊里聊聊吧——先别剧透答案！`,
      challengeMyGroupBtn: '把这题甩给我的另一个牌友群',
      challengeFriendsFirst: '朋友点开后会先盲答，绝不剧透你的选择。',
      challengeFlipCreateBtn: '用这道题发起我的 Mahjong Night →',
      challengeCopyNoSpoilerBtn: '复制无剧透挑战文案',
      challengeCopiedNoSpoilerBtn: '✓ 已复制无剧透文案！',
      challengeSaveCardBtn: '保存无剧透挑战图 PNG',
      challengeSavedCardBtn: '✓ 已保存挑战图',
      challengeNoSpoilerMsg: (style, url) => `🀄️ 我刚做完一道 60 秒${style}同桌挑战并锁下了答案！不剧透我的选牌，敢不敢点开看看你会不会和我选得一样？\n${url}`,
      hostYourOwnLink: '发起你自己的 Mahjong Night →',
      warmupToggleShow: '想多练练？展开可选 10 分钟热身 →',
      warmupToggleHide: '收起 10 分钟热身',
      warmupTitle: '可选 10 分钟热身（新手友好）',
      warmupStep1: '1. 认清本玩法核心牌面与流程',
      warmupStep1Btn: '看懂牌面与流程 ✓',
      warmupStep2: '2. 3 题核心规则快测',
      warmupStep3: '3. 在同牌序 AI 牌桌免费试打 1 局',
      warmupStep3Desc: '已为本桌绑定统一牌序 Seed，打完回来点确认即可记录完成：',
      warmupOpenTableBtn: '打开本桌 AI 练习牌桌 ↗',
      warmupStep3ConfirmBtn: '我已完成 1 局练习 ✓',
      warmupDoneBadge: '✓ 10 分钟热身完成',
      qrTitle: '现场扫码加入本桌',
      qrSub: '纯本地离线生成二维码，聚会现场或课堂投屏直接扫码',
      qrClose: '关闭',
      defaultHost: '牌友',
      defaultWhen: '本周末',
      canvasInviteTag: 'MAHJONG NIGHT · 邀约卡',
      canvasChallengeTag: '60-SEC TABLE CHALLENGE',
      canvasChallengePrompt: '我已锁定选牌 · 不剧透答案，你会选一样的吗？'
    },
    tw: {
      hostEyebrow: 'HOST A TABLE · 發起牌局',
      hostTitlePre: 'Mahjong ',
      hostTitleEm: 'Night',
      hostSub: '10 秒生成一份溫暖邀請函，約齊整桌好友一起熱身。',
      trustLine: '免費 · 免下載 App · 免註冊帳號',
      reuseBanner: (host, style) => `下週再約？一鍵復用 ${host} 上次的「${style}」設定 →`,
      reuseApplied: '已生成全新牌局編號與新挑戰題，調整時間即可發出！',
      nameLbl: '你的稱呼',
      namePh: '如：阿明 / Sarah',
      styleLbl: '麻雀玩法',
      whenLbl: '開桌時間',
      whenPills: ['今晚', '本週末', '自訂'],
      whenCustomPh: '如：週六晚 7:00',
      whenNextDefault: '下週末',
      addChallengeTitle: '附帶一道 60 秒同桌挑戰',
      shuffleBtn: '換一題',
      hostLockBtn: '莊主先鎖答案',
      hostLockedTag: '✓ 莊主已鎖定答案（對牌友保密）',
      createBtn: '約 3 位牌友',
      updateBtn: '更新邀請函',
      previewBtn: '預覽牌友畫面',
      sharePrimaryWeb: '一鍵發給好友',
      shareCopyBtn: '複製邀請文案與連結',
      shareCopiedBtn: '✓ 已複製！直接貼上群組',
      shareSaveImg: '保存邀請圖 PNG',
      shareSavedImg: '✓ 已保存邀請圖',
      shareQrBtn: '現場二維碼',
      cleanModeLbl: '純淨無網址模式（社群防限流）',
      copyFailHint: '瀏覽器攔截了自動複製，請全選下方文字手動複製：',
      tableHeadlineSuffix: '的牌桌',
      hostSeatSuffix: '莊主',
      openSeat: '空位',
      openSeatsSummary: (n) => `空餘 ${n} 席`,
      yourSeatLabel: '你的席位',
      seatConfirmed: '已確認',
      seatMaybe: '待定',
      seatModalHint: '保存在本機，方便記錄群組裡已確認赴約的牌友：',
      seatNamePh: '朋友暱稱',
      seatSaveBtn: '保存',
      seatClearBtn: '清空',
      staticHonestNote: '免註冊靜態邀請 · 牌友會把出席回覆發回群組',
      previewBarTxt: '預覽模式 — 這是牌友點開邀請看到的畫面（不計入統計）',
      previewBackBtn: '← 返回編輯邀請',
      guestEyebrow: 'MAHJONG NIGHT',
      guestInvitedPre: '誠邀',
      guestInvitedEm: '入座！',
      guestSavedSeat: (host) => `${host} 為你留好了一個位置，新手也歡迎！`,
      rsvpTitle: '能來赴約嗎？',
      rsvpIn: '我來！',
      rsvpMaybe: '待定',
      rsvpOut: '這次來不了',
      rsvpChangeHint: '隨時可以更改你的回覆。',
      rsvpReplyHint: '一鍵複製回覆發回你們的群組：',
      rsvpCopyBtn: '複製群組回覆',
      rsvpCopiedBtn: '✓ 已複製！發回群組吧',
      rsvpMsgIn: (host, style, when, url, didChallenge) => didChallenge
        ? `我參加 ${host} 的${style}局（${when}）！🀄️❤️ 我剛鎖下 60 秒同桌挑戰的答案，看看你們會不會選一樣的（絕不劇透）：${url}`
        : `我參加 ${host} 的${style}局（${when}）！🀄️❤️ 一起點開試下 60 秒同桌小挑戰吧：${url}`,
      rsvpMsgMaybe: (host, style, when, url) => `${host} 的${style}局（${when}）我先報個待定 🀄️ 順手先試了這道 60 秒挑戰：${url}`,
      rsvpMsgOut: (host, style, when) => `這次 ${host} 的${style}局（${when}）遺憾缺席，下週算我一個！🀄️`,
      inviteMsg: (host, style, when, url) => `🀄 ${when}，來 ${host} 的${style}局吧！新手也歡迎 ❤️\n有空來嗎？我還選了一道 60 秒小挑戰，看看我們會不會做出一樣的選擇：\n${url}`,
      challengeKicker: '60-SECOND CHALLENGE · 60 秒同桌挑戰',
      challengeBannerEyebrow: 'TABLE CHALLENGE',
      challengeBackTable: (host) => `← 返回 ${host} 的牌桌`,
      challengeReset: '重選',
      challengeSelectedCount: (n) => `已選 ${n} / 3 張`,
      challengeRevealBtn: '鎖定我的選擇',
      challengeJokerGuard: '⛔ Charleston 換牌嚴禁傳出 Joker！請改選其他自然牌。',
      challengeMissingOpts: { m: '定缺萬子', p: '定缺筒子', s: '定缺索子' },
      revealEyebrow: 'TABLE CHALLENGE',
      revealHeadPre: '同桌',
      revealHeadEm: '拆解',
      revealCardOk: '判定完全正確！',
      revealCardNo: '規則解析揭曉',
      revealCardStrategy: '你的選牌已鎖定！',
      revealYourPass: '你的選擇',
      revealYouRow: '你',
      revealYoursTag: '你的選擇',
      revealSyncTeaser: (host) => `想知道 ${host} 和同桌其他牌友選了什麼？去群組聊聊吧——先別劇透答案！`,
      challengeMyGroupBtn: '把這題甩給我的另一個牌友群',
      challengeFriendsFirst: '朋友點開後會先盲答，絕不劇透你的選擇。',
      challengeFlipCreateBtn: '用這道題發起我的 Mahjong Night →',
      challengeCopyNoSpoilerBtn: '複製無劇透挑戰文案',
      challengeCopiedNoSpoilerBtn: '✓ 已複製無劇透文案！',
      challengeSaveCardBtn: '保存無劇透挑戰圖 PNG',
      challengeSavedCardBtn: '✓ 已保存挑戰圖',
      challengeNoSpoilerMsg: (style, url) => `🀄️ 我剛做完一道 60 秒${style}同桌挑戰並鎖下了答案！不劇透我的選牌，敢不敢點開看看你會不會和我選得一樣？\n${url}`,
      hostYourOwnLink: '發起你自己的 Mahjong Night →',
      warmupToggleShow: '想多練練？展開可選 10 分鐘熱身 →',
      warmupToggleHide: '收起 10 分鐘熱身',
      warmupTitle: '可選 10 分鐘熱身（新手友善）',
      warmupStep1: '1. 認清本玩法核心牌面與流程',
      warmupStep1Btn: '看懂牌面與流程 ✓',
      warmupStep2: '2. 3 題核心規則快測',
      warmupStep3: '3. 在同牌序 AI 牌桌免費試打 1 局',
      warmupStep3Desc: '已為本桌綁定統一牌序 Seed，打完回來點確認即可記錄完成：',
      warmupOpenTableBtn: '打開本桌 AI 練習牌桌 ↗',
      warmupStep3ConfirmBtn: '我已完成 1 局練習 ✓',
      warmupDoneBadge: '✓ 10 分鐘熱身完成',
      qrTitle: '現場掃碼加入本桌',
      qrSub: '純本地離線生成二維碼，聚會現場或課堂投屏直接掃碼',
      qrClose: '關閉',
      defaultHost: '牌友',
      defaultWhen: '本週末',
      canvasInviteTag: 'MAHJONG NIGHT · 邀約卡',
      canvasChallengeTag: '60-SEC TABLE CHALLENGE',
      canvasChallengePrompt: '我已鎖定選牌 · 不劇透答案，你會選一樣的嗎？'
    },
    en: {
      hostEyebrow: 'HOST A TABLE',
      hostTitlePre: 'Mahjong ',
      hostTitleEm: 'Night',
      hostSub: 'Create one invitation for your whole table.',
      trustLine: 'Free for everyone · No sign-up needed',
      reuseBanner: (host, style) => `Playing again? Reuse ${host}’s ${style} setup →`,
      reuseApplied: 'Fresh invite link & brand-new 60-sec challenge ready — adjust the time and send!',
      nameLbl: 'Your name',
      namePh: 'e.g. Sarah',
      styleLbl: 'Mahjong style',
      whenLbl: 'Date & time',
      whenPills: ['Tonight', 'Weekend', 'Custom'],
      whenCustomPh: 'e.g. Saturday, Dec 19 · 7:00 PM',
      whenNextDefault: 'Next Weekend',
      addChallengeTitle: 'Add a 60-second challenge',
      shuffleBtn: 'Shuffle',
      hostLockBtn: 'Lock my own pick',
      hostLockedTag: '✓ Host pick locked (hidden from guests)',
      createBtn: 'Invite 3 friends',
      updateBtn: 'Update invite',
      previewBtn: 'Preview invite',
      sharePrimaryWeb: 'Share with friends',
      shareCopyBtn: 'Copy invite text & link',
      shareCopiedBtn: '✓ Copied! Paste in WhatsApp / iMessage',
      shareSaveImg: 'Save Invite PNG',
      shareSavedImg: '✓ Invite PNG saved',
      shareQrBtn: 'Show QR Code',
      cleanModeLbl: 'Clean No-URL Mode (for social feeds)',
      copyFailHint: 'Clipboard access was blocked — select & copy the text below:',
      tableHeadlineSuffix: '’s ',
      hostSeatSuffix: 'Host',
      openSeat: 'Open',
      openSeatsSummary: (n) => `${n} open seat${n === 1 ? '' : 's'}`,
      yourSeatLabel: 'Your seat',
      seatConfirmed: 'Going',
      seatMaybe: 'Maybe',
      seatModalHint: 'Saved privately on this device to track who confirmed in your group chat:',
      seatNamePh: 'Friend’s name',
      seatSaveBtn: 'Save',
      seatClearBtn: 'Clear',
      staticHonestNote: 'Static invite · Guests send replies back in your group chat',
      previewBarTxt: 'Preview Mode — This is what your friends see.',
      previewBackBtn: '← Back to Edit Invite',
      guestEyebrow: 'MAHJONG NIGHT',
      guestInvitedPre: 'You’re ',
      guestInvitedEm: 'invited!',
      guestSavedSeat: (host) => `${host} saved you a seat. Beginners welcome!`,
      rsvpTitle: 'Can you make it?',
      rsvpIn: 'I’m in!',
      rsvpMaybe: 'Maybe',
      rsvpOut: 'Can’t make it',
      rsvpChangeHint: 'You can change your reply anytime.',
      rsvpReplyHint: 'Send your reply straight back to your group chat:',
      rsvpCopyBtn: 'Copy reply for group chat',
      rsvpCopiedBtn: '✓ Reply copied! Paste in group chat',
      rsvpMsgIn: (host, style, when, url, didChallenge) => didChallenge
        ? `I'm in for ${host}'s ${style} Night (${when}) — and I just locked in my move on the 60-sec challenge! Think you'll pick the same? 🀄️ ${url}`
        : `I'm in for ${host}'s ${style} Night (${when})! 🀄️❤️ Join our table & try the 60-sec challenge: ${url}`,
      rsvpMsgMaybe: (host, style, when, url) => `Putting myself down as a Maybe for ${host}'s ${style} Night (${when}) 🀄️ Here's the 60-sec challenge link too: ${url}`,
      rsvpMsgOut: (host, style, when) => `Sorry I can't make ${host}'s ${style} Night (${when}) — count me in next week! 🀄️`,
      inviteMsg: (host, style, when, url) => `🀄 Mahjong Night at ${host}'s!\n${when} · ${style}\nBeginners welcome! ❤️\n\nI've picked a fun 60-second challenge for us. Think you'll make the same move as me?\n${url}`,
      challengeKicker: '60-SECOND CHALLENGE',
      challengeBannerEyebrow: 'TABLE CHALLENGE',
      challengeBackTable: (host) => `← ${host}’s table`,
      challengeReset: 'Reset',
      challengeSelectedCount: (n) => `${n} of 3 selected`,
      challengeRevealBtn: 'Lock in my picks',
      challengeJokerGuard: '⛔ Never pass a Joker in the Charleston! Pick a natural tile instead.',
      challengeMissingOpts: { m: 'Void Characters', p: 'Void Dots', s: 'Void Bamboos' },
      revealEyebrow: 'TABLE CHALLENGE',
      revealHeadPre: 'Around the ',
      revealHeadEm: 'table',
      revealCardOk: 'Spot on!',
      revealCardNo: 'Table ruling revealed',
      revealCardStrategy: 'Move locked in!',
      revealYourPass: 'Your pass',
      revealYouRow: 'You',
      revealYoursTag: 'Yours',
      revealSyncTeaser: (host) => `Want to see what ${host} & your table picked? Drop your reaction in the group chat — no spoilers!`,
      challengeMyGroupBtn: 'Challenge my group',
      challengeFriendsFirst: 'Your friends will see the puzzle first.',
      challengeFlipCreateBtn: 'Host my own Mahjong Night with this hand →',
      challengeCopyNoSpoilerBtn: 'Copy no-spoiler challenge text',
      challengeCopiedNoSpoilerBtn: '✓ No-spoiler text copied!',
      challengeSaveCardBtn: 'Save No-Spoiler Challenge PNG',
      challengeSavedCardBtn: '✓ Challenge PNG saved!',
      challengeNoSpoilerMsg: (style, url) => `🀄️ I just locked in my move on a 60-sec ${style} Table Challenge — zero spoilers! Think you'd make the same call?\n${url}`,
      hostYourOwnLink: 'Host your own Mahjong Night →',
      warmupToggleShow: 'Need a fuller refresher? Optional 10-Min Warmup →',
      warmupToggleHide: 'Hide 10-Min Warmup',
      warmupTitle: 'Optional 10-Minute Warmup',
      warmupStep1: '1. Know the Tiles & Core Flow',
      warmupStep1Btn: 'Got the Tiles & Flow ✓',
      warmupStep2: '2. 3-Question Ruleset Quick Drill',
      warmupStep3: '3. Play 1 Hand at the Shared-Seed AI Table',
      warmupStep3Desc: 'Everyone at this table shares the same practice deal seed. Check off after playing 1 hand:',
      warmupOpenTableBtn: 'Open Shared-Seed AI Table ↗',
      warmupStep3ConfirmBtn: 'I Played My Practice Hand ✓',
      warmupDoneBadge: '✓ 10-Min Warmup Complete',
      qrTitle: 'Scan to Join This Table',
      qrSub: 'Offline QR code — great for living-room tables or teaching workshops',
      qrClose: 'Close',
      defaultHost: 'Your Host',
      defaultWhen: 'This Weekend',
      canvasInviteTag: 'MAHJONG NIGHT · TABLE INVITE',
      canvasChallengeTag: '60-SEC TABLE CHALLENGE',
      canvasChallengePrompt: 'I just locked in my move — would you pick the same?'
    }
  };

  let cachedFeltImage = null;
  function preloadFeltArt(rootRel) {
    try {
      if (cachedFeltImage || typeof global.Image !== 'function') return;
      const img = new global.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { cachedFeltImage = img; };
      img.src = `${rootRel}assets/mahjong-night/felt-square.jpg`;
    } catch (_) {}
  }

  function sanitize(raw, maxLen) {
    if (Utils && typeof Utils.sanitizeUserText === 'function') return Utils.sanitizeUserText(raw, maxLen);
    return String(raw ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/https?:\/\/\S*/gi, '')
      .replace(/www\.\S*/gi, '')
      .replace(/[<>"'`\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 18);
  }

  function esc(v) {
    if (Utils && typeof Utils.esc === 'function') return Utils.esc(v);
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function initialOf(name, fallback) {
    const clean = sanitize(name, 18);
    if (!clean) return fallback || 'M';
    return Array.from(clean)[0].toUpperCase();
  }

  function generateTid() {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    let out = '';
    try {
      if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
        const buf = new Uint8Array(8);
        global.crypto.getRandomValues(buf);
        for (let i = 0; i < 8; i++) out += alphabet[buf[i] % alphabet.length];
        return out;
      }
    } catch (_) {}
    for (let i = 0; i < 8; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return out;
  }

  function sanitizeTid(raw) {
    const clean = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return clean.length >= 4 && clean.length <= 24 ? clean : '';
  }

  function seedFromTid(tid) {
    const s = String(tid || 'mn2026');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 899999999) + 100000000;
  }

  function track(eventName, props) {
    if (props && props.isPreview) return false;
    if (typeof global.msTrack === 'function') return global.msTrack(eventName, props);
    if (Utils && typeof Utils.track === 'function') return Utils.track(eventName, props);
    return false;
  }

  function resolveBaseUrl(lang, customLocation) {
    const loc = customLocation || (typeof global.location !== 'undefined' ? global.location : null);
    if (loc && typeof loc.origin === 'string' && /^https?:/.test(loc.origin) && typeof loc.pathname === 'string') {
      let p = loc.pathname.replace(/\/index\.html$/i, '/');
      if (!p.endsWith('/')) p += '/';
      return `${loc.origin}${p}`;
    }
    const prefix = lang === 'zh' ? '' : `${lang}/`;
    return `https://mahjongsteps.com/${prefix}tools/weekend-table/`;
  }

  function buildInviteUrl(opts, lang, customLocation) {
    const data = typeof opts === 'object' && opts !== null
      ? opts
      : { host: opts, style: lang, when: customLocation };
    const useLang = (typeof opts === 'object' && opts !== null) ? (lang || 'en') : 'en';
    const c = COPY[useLang] || COPY.en;
    const base = resolveBaseUrl(useLang, typeof opts === 'object' ? customLocation : null);
    const tid = sanitizeTid(data.tid) || generateTid();
    const cleanHost = sanitize(data.host, 18) || c.defaultHost;
    const cleanStyle = STYLES[data.style] ? data.style : (DEFAULT_STYLE[useLang] || 'american');
    const cleanWhen = sanitize(data.when, 24) || c.defaultWhen;
    const cid = data.cid && Challenges ? Challenges.findById(data.cid, cleanStyle).challenge.id : '';
    const q = new URLSearchParams();
    q.set('tid', tid);
    q.set('host', cleanHost);
    q.set('style', cleanStyle);
    q.set('when', cleanWhen);
    if (cid) q.set('cid', cid);
    q.set('ref', 'mn');
    return `${base}?${q.toString()}`;
  }

  const STYLE_ALIASES = {
    sichuan: 'sc',
    sichuanese: 'sc',
    bloodbattle: 'sc',
    hongkong: 'hk',
    'hong-kong': 'hk',
    hkma: 'hk',
    cantonese: 'hk',
    am: 'american',
    us: 'american',
    usa: 'american',
    nmjl: 'american',
    americanmahjong: 'american',
    chinese: 'mcr',
    guobiao: 'mcr',
    official: 'mcr',
    wmo: 'mcr'
  };

  function normalizeStyle(raw) {
    const key = String(raw || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    const compact = key.replace(/-/g, '');
    if (STYLES[key]) return key;
    if (STYLE_ALIASES[key]) return STYLE_ALIASES[key];
    if (STYLE_ALIASES[compact]) return STYLE_ALIASES[compact];
    return '';
  }

  function parseInviteQuery(searchStr, lang) {
    const c = COPY[lang] || COPY.en;
    const raw = String(searchStr || '').replace(/^\?/, '');
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const rawFrom = sanitize(params.get('from') || '', 24).replace(/[^a-zA-Z0-9_-]/g, '');
    const validStyle = normalizeStyle(params.get('style') || '');
    const rawHost = params.get('host');
    const rawTid = sanitizeTid(params.get('tid'));
    const rawCid = sanitize(params.get('cid') || '', 16).replace(/[^a-zA-Z0-9_-]/g, '');
    const rawParent = sanitizeTid(params.get('parent_tid'));

    if (!rawHost && !rawTid) {
      return {
        isGuest: false,
        preselectStyle: validStyle || null,
        from: rawFrom || '',
        cid: rawCid || '',
        parentTid: rawParent || ''
      };
    }

    const host = sanitize(rawHost || '', 18) || c.defaultHost;
    const style = validStyle || DEFAULT_STYLE[lang] || 'american';
    const when = sanitize(params.get('when') || '', 24) || c.defaultWhen;
    const tid = rawTid || ('legacy-' + style + '-' + host.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10));
    const resolvedChallenge = Challenges ? Challenges.findById(rawCid, style) : null;
    return {
      isGuest: true,
      tid,
      host,
      style,
      when,
      cid: resolvedChallenge ? resolvedChallenge.challenge.id : rawCid,
      from: rawFrom || ''
    };
  }

  async function copyClipboard(text) {
    const str = String(text ?? '');
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        await global.navigator.clipboard.writeText(str);
        return true;
      }
    } catch (_) {}
    try {
      if (global.document && typeof global.document.createElement === 'function' && global.document.body && typeof global.document.execCommand === 'function') {
        const ta = global.document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        global.document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = !!global.document.execCommand('copy');
        global.document.body.removeChild(ta);
        return ok;
      }
    } catch (_) {}
    return false;
  }

  function createLocalStaticAdapter() {
    const read = (k) => (Utils && Utils.storage ? Utils.storage.readJson(k) : null);
    const write = (k, v) => (Utils && Utils.storage ? Utils.storage.writeJson(k, v) : false);
    return {
      mode: 'static',
      loadGuestState(tid) {
        const saved = read(`mj-night-v2-${tid}`);
        return saved && typeof saved === 'object' ? saved : null;
      },
      saveGuestState(tid, data) {
        return write(`mj-night-v2-${tid}`, data);
      },
      loadHostTable(tid) {
        const saved = read(`mj-night-host-${tid}`);
        return saved && typeof saved === 'object' ? saved : null;
      },
      saveHostTable(tid, data) {
        return write(`mj-night-host-${tid}`, data);
      },
      loadLastHostSetup() {
        const saved = read('mj-night-last-host-v2');
        return saved && typeof saved === 'object' ? saved : null;
      },
      saveLastHostSetup(data) {
        return write('mj-night-last-host-v2', data);
      },
      markTidSeen(tid) {
        const everKey = 'mj-night-ever-visited-v2';
        const seenKey = 'mj-night-seen-tids-v2';
        const isFirstVisit = !read(everKey);
        write(everKey, 1);
        const list = Array.isArray(read(seenKey)) ? read(seenKey) : [];
        const isNewForTid = !list.includes(tid);
        if (isNewForTid) {
          list.push(tid);
          if (list.length > 60) list.splice(0, list.length - 60);
          write(seenKey, list);
        }
        return { isNewForTid, isFirstVisit };
      }
    };
  }

  function tileSvg(id, lang) {
    if (!Art || typeof Art.svg !== 'function') return `<span class="tile">${esc(id)}</span>`;
    return `<span class="tile" title="${esc(Utils ? Utils.tileName(id, lang) : id)}">${Art.svg(id)}</span>`;
  }

  function shortTileLabel(id, lang) {
    return Utils ? Utils.tileName(id, lang, 'default') : id;
  }

  function hydrateSafeText(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const nodes = root.querySelectorAll('[data-safe-text]');
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].textContent = nodes[i].dataset.safeText || '';
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTileToken(ctx, id, x, y, w, h) {
    drawRoundedRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = '#fffcf1';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d3c9aa';
    ctx.stroke();
    ctx.fillStyle = '#06493e';
    ctx.fillRect(x + 3, y + h - 7, w - 6, 5);

    const s = id[0];
    const n = id[1];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (s === 'j') {
      ctx.fillStyle = '#b43528';
      ctx.font = '900 22px "Avenir Next", Inter, sans-serif';
      ctx.fillText('JOKER', x + w / 2, y + h / 2 - 2);
      return;
    }
    if (s === 'f') {
      ctx.fillStyle = '#1b6d48';
      ctx.font = '800 26px "Avenir Next", Inter, sans-serif';
      ctx.fillText('✿' + n, x + w / 2, y + h / 2 - 2);
      return;
    }
    const honorMap = { '1': 'E', '2': 'S', '3': 'W', '4': 'N', '5': '中', '6': '發', '7': '白' };
    if (s === 'z') {
      ctx.fillStyle = n === '5' ? '#b82e25' : n === '6' ? '#1c6d3f' : '#264673';
      ctx.font = '900 32px Georgia, serif';
      ctx.fillText(honorMap[n] || 'Z', x + w / 2, y + h / 2 - 2);
      return;
    }
    const suitSym = s === 'm' ? '萬' : s === 'p' ? '●' : '竹';
    ctx.fillStyle = s === 'm' ? '#a62626' : s === 'p' ? '#244d8a' : '#1f6f41';
    ctx.font = '900 28px "Avenir Next", Inter, sans-serif';
    ctx.fillText(n, x + w / 2, y + h * 0.37);
    ctx.font = '800 22px Georgia, serif';
    ctx.fillText(suitSym, x + w / 2, y + h * 0.68);
  }

  function renderCardCanvas({ mode, host, style, when, challenge, url, lang, cleanNoUrl }) {
    if (typeof global.document === 'undefined' || typeof global.document.createElement !== 'function') return null;
    const canvas = global.document.createElement('canvas');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;

    const c = COPY[lang] || COPY.en;
    const st = STYLES[style] || STYLES.american;

    // Draw bespoke Shanghai-garden emerald artwork when available, else deep peacock radial fallback
    if (cachedFeltImage && cachedFeltImage.complete && cachedFeltImage.naturalWidth > 0) {
      const iw = cachedFeltImage.naturalWidth;
      const ih = cachedFeltImage.naturalHeight;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(cachedFeltImage, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(4, 38, 32, 0.24)';
      ctx.fillRect(0, 0, W, H);
    } else {
      const grad = ctx.createRadialGradient(W / 2, H * 0.36, 80, W / 2, H * 0.5, 920);
      grad.addColorStop(0, '#0f6152');
      grad.addColorStop(0.62, '#06493e');
      grad.addColorStop(1, '#042d26');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle fine antique gold frame
    ctx.strokeStyle = 'rgba(232, 200, 126, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2d488';
    ctx.font = '700 26px "Avenir Next", Inter, sans-serif';
    ctx.fillText(mode === 'challenge' ? c.canvasChallengeTag : c.canvasInviteTag, W / 2, 134);

    ctx.fillStyle = '#faf8f2';
    ctx.font = '700 66px Baskerville, Georgia, serif';
    const cleanHost = sanitize(host, 18) || c.defaultHost;
    const titleTxt = mode === 'challenge'
      ? (st.short[lang] || 'Mahjong Night')
      : (lang === 'en' ? `${cleanHost}’s table` : `${cleanHost} 的牌桌`);
    ctx.fillText(titleTxt.slice(0, 26), W / 2, 224);

    ctx.fillStyle = '#e1efe8';
    ctx.font = '600 32px "Avenir Next", Inter, sans-serif';
    const subTxt = mode === 'challenge'
      ? (challenge ? challenge.title[lang] : '')
      : `${sanitize(when, 24) || c.defaultWhen} · ${st.short[lang]}`;
    ctx.fillText(subTxt.slice(0, 44), W / 2, 290);

    // Center cream card holding the 60-sec hand preview (strictly NO SPOILERS)
    drawRoundedRect(ctx, 88, 378, W - 176, 480, 28);
    ctx.fillStyle = 'rgba(250, 248, 242, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 200, 126, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#9a7332';
    ctx.font = '800 24px "Avenir Next", Inter, sans-serif';
    ctx.fillText(c.challengeKicker, W / 2, 438);

    ctx.fillStyle = '#0c2b24';
    ctx.font = '700 34px Baskerville, Georgia, serif';
    const qTitle = challenge ? challenge.title[lang] : '';
    ctx.fillText(qTitle.slice(0, 38), W / 2, 496);

    const handTiles = challenge && Array.isArray(challenge.hand) ? challenge.hand.slice(0, 14) : st.sampleTiles;
    const perRow = handTiles.length > 7 ? Math.ceil(handTiles.length / 2) : handTiles.length;
    const tileW = 92;
    const tileH = 124;
    const gap = 14;
    for (let idx = 0; idx < handTiles.length; idx++) {
      const row = idx < perRow ? 0 : 1;
      const col = row === 0 ? idx : idx - perRow;
      const rowCount = row === 0 ? Math.min(perRow, handTiles.length) : handTiles.length - perRow;
      const rowW = rowCount * tileW + (rowCount - 1) * gap;
      const startX = (W - rowW) / 2;
      const startY = handTiles.length > 7 ? (544 + row * 142) : 604;
      drawTileToken(ctx, handTiles[idx], startX + col * (tileW + gap), startY, tileW, tileH);
    }

    ctx.fillStyle = '#f9ebb9';
    ctx.font = '700 30px "Avenir Next", Inter, sans-serif';
    ctx.fillText(mode === 'challenge' ? c.canvasChallengePrompt : c.trustLine, W / 2, 944);

    if (!cleanNoUrl && url && QRMini && typeof QRMini.drawToCanvas === 'function') {
      const qrSize = 204;
      drawRoundedRect(ctx, W / 2 - qrSize / 2 - 14, 990, qrSize + 28, qrSize + 28, 18);
      ctx.fillStyle = '#faf8f2';
      ctx.fill();
      QRMini.drawToCanvas(ctx, url, W / 2 - qrSize / 2, 1004, qrSize, '#06493e', '#faf8f2');
      ctx.fillStyle = '#d3e5dd';
      ctx.font = '600 22px "Avenir Next", Inter, sans-serif';
      ctx.fillText('mahjongsteps.com · Mahjong Night', W / 2, 1264);
    } else {
      ctx.fillStyle = '#faf8f2';
      ctx.font = '700 34px Baskerville, Georgia, serif';
      ctx.fillText(lang === 'en' ? 'Mahjong Steps · Mahjong Night' : '雀步 · Mahjong Night', W / 2, 1104);
      ctx.fillStyle = '#cfe4db';
      ctx.font = '600 24px "Avenir Next", Inter, sans-serif';
      ctx.fillText(c.trustLine, W / 2, 1160);
    }

    return canvas;
  }

  function downloadCanvasPng(canvas, filename) {
    try {
      if (!canvas || typeof canvas.toDataURL !== 'function' || typeof global.document === 'undefined') return false;
      const a = global.document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = filename;
      global.document.body.appendChild(a);
      a.click();
      global.document.body.removeChild(a);
      return true;
    } catch (_) {
      return false;
    }
  }

  function mount(rootEl, customAdapter) {
    if (!rootEl) return null;
    const lang = ['zh', 'tw', 'en'].includes(rootEl.dataset.lang) ? rootEl.dataset.lang : 'en';
    const rootRel = rootEl.dataset.rootRel || '../../';
    const adapter = customAdapter || createLocalStaticAdapter();
    preloadFeltArt(rootRel);

    const search = typeof global.location !== 'undefined' && global.location ? global.location.search : '';
    const parsed = parseInviteQuery(search, lang);
    const lastHost = adapter.loadLastHostSetup();

    const defaultStyle = (parsed && parsed.style)
      || (parsed && parsed.preselectStyle)
      || (lastHost && STYLES[lastHost.style] ? lastHost.style : null)
      || DEFAULT_STYLE[lang]
      || 'american';

    const initialChallenge = Challenges
      ? Challenges.findById(parsed && parsed.cid ? parsed.cid : '', defaultStyle).challenge
      : null;

    const state = {
      lang,
      view: parsed && parsed.isGuest ? 'guest' : 'host', // 'host' | 'guest' | 'challenge' | 'reveal'
      isPreview: false,
      challengeRole: 'guest', // 'guest' | 'host'
      tid: parsed && parsed.isGuest ? parsed.tid : generateTid(),
      parentTid: parsed && parsed.parentTid ? parsed.parentTid : '',
      reuseFromTid: '',
      fromSource: parsed && parsed.from ? parsed.from : '',
      hostName: parsed && parsed.isGuest ? parsed.host : (lastHost ? sanitize(lastHost.hostName, 18) : ''),
      style: defaultStyle,
      whenPreset: 1,
      when: parsed && parsed.isGuest ? parsed.when : COPY[lang].whenPills[1],
      cid: initialChallenge ? initialChallenge.id : '',
      includeChallenge: true,
      created: false,
      hostSeats: [
        { name: '', status: 'open' },
        { name: '', status: 'open' },
        { name: '', status: 'open' }
      ],
      editingSeatIdx: null,
      hostLockedChoice: null,
      rsvpStatus: 'none',
      selectedTiles: [],
      jokerAlert: false,
      challengeSubmitted: false,
      challengeChoice: null,
      challengeStartedAt: Date.now(),
      challengeGroupOpen: false,
      warmupOpen: false,
      warmup: { tilesRead: false, quizAnswers: [null, null, null], tablePlayed: false },
      warmupTracked: false,
      cleanNoUrl: lang === 'zh',
      shareFeedback: '',
      fallbackCopy: null,
      qrOpen: false,
      reuseBannerDismissed: false,
      reuseNotice: false
    };

    if (state.view === 'guest') {
      const saved = adapter.loadGuestState(state.tid);
      if (saved) {
        state.rsvpStatus = saved.rsvpStatus || 'none';
        state.challengeSubmitted = !!saved.challengeSubmitted;
        state.challengeChoice = saved.challengeChoice !== undefined ? saved.challengeChoice : null;
        if (saved.warmup && typeof saved.warmup === 'object') {
          state.warmup.tilesRead = !!saved.warmup.tilesRead;
          state.warmup.tablePlayed = !!saved.warmup.tablePlayed;
          if (Array.isArray(saved.warmup.quizAnswers) && saved.warmup.quizAnswers.length === 3) {
            state.warmup.quizAnswers = saved.warmup.quizAnswers.slice();
          }
          state.warmupTracked = !!saved.warmupTracked;
        }
      }
      const seen = adapter.markTidSeen(state.tid);
      if (seen.isNewForTid) {
        track('mn_guest_opened', {
          tid: state.tid,
          style: state.style,
          lang,
          cid: state.cid,
          is_first_visit: seen.isFirstVisit
        });
      }
    } else {
      if (state.fromSource) {
        track('mn_entry_exposed', { from: state.fromSource, style: state.style, lang });
      }
      track('mn_host_opened', { style: state.style, lang, from: state.fromSource || 'direct' });
    }

    function currentChallenge() {
      if (!Challenges) return null;
      return Challenges.findById(state.cid, state.style).challenge;
    }

    function saveGuest() {
      if (state.isPreview) return;
      adapter.saveGuestState(state.tid, {
        rsvpStatus: state.rsvpStatus,
        challengeSubmitted: state.challengeSubmitted,
        challengeChoice: state.challengeChoice,
        warmup: state.warmup,
        warmupTracked: state.warmupTracked
      });
    }

    function saveHost() {
      adapter.saveHostTable(state.tid, {
        tid: state.tid,
        hostName: sanitize(state.hostName, 18),
        style: state.style,
        when: sanitize(state.when, 24),
        cid: state.cid,
        hostLockedChoice: state.hostLockedChoice,
        seats: state.hostSeats
      });
    }

    function currentInviteUrl() {
      return buildInviteUrl({
        tid: state.tid,
        host: state.hostName,
        style: state.style,
        when: state.when,
        cid: state.includeChallenge ? state.cid : ''
      }, lang);
    }

    function sharedTableHref() {
      const mode = STYLES[state.style].mode;
      const seed = seedFromTid(state.tid);
      if (lang === 'en') return `${rootRel}en/#play/${mode}?seed=${seed}`;
      if (lang === 'tw') return `${rootRel}tw/#play/${mode}?seed=${seed}`;
      return `${rootRel}?lang=zh#play/${mode}?seed=${seed}`;
    }

    function tipToolHref(slug) {
      const prefix = lang === 'zh' ? '' : `${lang}/`;
      return `${rootRel}${prefix}${slug}`;
    }

    function warmupQuizAllRight() {
      const qs = STYLES[state.style].quizzes;
      return qs.every((q, i) => state.warmup.quizAnswers[i] === q.ok);
    }

    function checkWarmupComplete() {
      const allDone = state.warmup.tilesRead && warmupQuizAllRight() && state.warmup.tablePlayed;
      if (allDone && !state.warmupTracked) {
        state.warmupTracked = true;
        track('mn_warmup_completed', { tid: state.tid, style: state.style, lang, isPreview: state.isPreview });
      }
      return allDone;
    }

    function syncBodyMode() {
      try {
        rootEl.dataset.nightMode = state.view;
        if (global.document && global.document.body && global.document.body.dataset) {
          global.document.body.dataset.nightMode = state.view;
        }
      } catch (_) {}
    }

    function renderFanTiles(ids, sizeCls) {
      return `<div class="mj-mn-fan ${sizeCls || ''}" aria-hidden="true">${ids.slice(0, 3).map((id, i) => `<span class="mj-mn-fan-t is-t${i}">${tileSvg(id, lang)}</span>`).join('')}</div>`;
    }

    function renderFallbackBox(scope, c) {
      if (!state.fallbackCopy || state.fallbackCopy.scope !== scope) return '';
      return `<div class="mj-mn-fallback" role="region" aria-live="polite">
        <p>${esc(c.copyFailHint)}</p>
        <textarea readonly rows="3" data-mn-fallback-ta>${esc(state.fallbackCopy.text)}</textarea>
      </div>`;
    }

    function renderQrModal(url, c) {
      if (!state.qrOpen || !QRMini) return '';
      return `<div class="mj-mn-qr-box" role="dialog" aria-label="${esc(c.qrTitle)}">
        <div class="mj-mn-qr-head">
          <strong>${esc(c.qrTitle)}</strong>
          <button type="button" class="mj-tool-chip" data-mn-qr-close>${esc(c.qrClose)}</button>
        </div>
        <div class="mj-mn-qr-svg">${QRMini.toSvg(url, { px: 204, fg: '#06493e', bg: '#faf8f2' })}</div>
        <p>${esc(c.qrSub)}</p>
      </div>`;
    }

    function renderPreviewBanner(c) {
      if (!state.isPreview) return '';
      return `<div class="mj-mn-preview-bar" role="status">
        <span>👀 ${esc(c.previewBarTxt)}</span>
        <button type="button" class="mj-mn-btn-outline" data-mn-exit-preview>${esc(c.previewBackBtn)}</button>
      </div>`;
    }

    function renderArtCompassCard(mode, c) {
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
      const hostInit = initialOf(hostDisp, 'H');
      const st = STYLES[state.style];
      const openCount = mode === 'host'
        ? state.hostSeats.filter(s => s.status !== 'confirmed').length
        : 3;

      const renderCircleSeat = (idx, posCls, isGuestRight) => {
        if (mode === 'guest') {
          if (isGuestRight) {
            return `<div class="mj-mn-cseat ${posCls} is-yours">
              <div class="mj-mn-avatar is-gold-ring" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 19c1.2-3.2 4-4.8 6.5-4.8s5.3 1.6 6.5 4.8"/></svg>
              </div>
              <span class="mj-mn-seat-pill is-gold">${esc(c.yourSeatLabel)}</span>
            </div>`;
          }
          return `<div class="mj-mn-cseat ${posCls}">
            <div class="mj-mn-avatar is-open">+</div>
            <span class="mj-mn-seat-lbl">${esc(c.openSeat)}</span>
          </div>`;
        }
        const s = state.hostSeats[idx] || { name: '', status: 'open' };
        const cleanName = sanitize(s.name, 14);
        const filled = s.status === 'confirmed' || s.status === 'maybe';
        const tag = s.status === 'confirmed' ? (cleanName || c.seatConfirmed) : s.status === 'maybe' ? (cleanName || c.seatMaybe) : c.openSeat;
        const avatarInner = filled ? esc(initialOf(cleanName || tag, 'G')) : '+';
        const avatarCls = s.status === 'confirmed' ? 'is-filled' : s.status === 'maybe' ? 'is-maybe' : 'is-open';
        const elemTag = state.created ? 'button' : 'div';
        const extraAttr = state.created ? ` type="button" data-mn-edit-seat="${idx}"` : '';
        return `<${elemTag} class="mj-mn-cseat ${posCls}"${extraAttr}>
          <div class="mj-mn-avatar ${avatarCls}">${avatarInner}</div>
          <span class="mj-mn-seat-lbl"${cleanName ? ` data-safe-text="${esc(cleanName)}"` : ''}>${esc(tag)}</span>
        </${elemTag}>`;
      };

      const titleHtml = lang === 'en'
        ? `<span data-safe-text="${esc(hostDisp)}">${esc(hostDisp)}</span>’s <em>table</em>`
        : `<span data-safe-text="${esc(hostDisp)}">${esc(hostDisp)}</span> <em>${esc(c.tableHeadlineSuffix)}</em>`;

      const seatEditor = (mode === 'host' && state.created && state.editingSeatIdx !== null)
        ? (() => {
            const s = state.hostSeats[state.editingSeatIdx] || { name: '', status: 'open' };
            return `<div class="mj-mn-seat-editor">
              <p>${esc(c.seatModalHint)}</p>
              <div class="mj-mn-seat-editor-row">
                <input type="text" id="mnSeatName" name="mnSeatName" maxlength="14" value="${esc(s.name)}" placeholder="${esc(c.seatNamePh)}" data-mn-seat-input>
                <select id="mnSeatStatus" name="mnSeatStatus" data-mn-seat-status>
                  <option value="confirmed"${s.status === 'confirmed' ? ' selected' : ''}>${esc(c.seatConfirmed)}</option>
                  <option value="maybe"${s.status === 'maybe' ? ' selected' : ''}>${esc(c.seatMaybe)}</option>
                  <option value="open"${s.status === 'open' ? ' selected' : ''}>${esc(c.openSeat)}</option>
                </select>
                <button type="button" class="mj-mn-btn-emerald is-sm" data-mn-seat-save>${esc(c.seatSaveBtn)}</button>
                <button type="button" class="mj-mn-btn-outline is-sm" data-mn-seat-clear>${esc(c.seatClearBtn)}</button>
              </div>
            </div>`;
          })()
        : '';

      // Desktop square compass card + compact mobile banner inside the same semantic component
      return `<div class="mj-mn-art-card is-square">
        <div class="mj-mn-art-desktop">
          <div class="mj-mn-art-head">
            <h2 class="mj-mn-serif-white">${titleHtml}</h2>
            <p class="mj-mn-art-when" data-safe-text="${esc(whenDisp)}">${esc(whenDisp)}</p>
          </div>
          <div class="mj-mn-compass">
            <div class="mj-mn-compass-ring" aria-hidden="true"></div>
            ${renderFanTiles(st.fanTiles, 'is-center')}
            ${renderCircleSeat(1, 'is-top', false)}
            ${renderCircleSeat(2, 'is-left', false)}
            ${renderCircleSeat(0, 'is-right', mode === 'guest')}
            <div class="mj-mn-cseat is-bot">
              <div class="mj-mn-avatar is-host">${esc(hostInit)}</div>
              <span class="mj-mn-seat-pill"><span data-safe-text="${esc(hostDisp)}">${esc(hostDisp)}</span> · ${esc(c.hostSeatSuffix)}</span>
            </div>
          </div>
          ${seatEditor}
        </div>
        <div class="mj-mn-art-mobile">
          <div class="mj-mn-art-kicker">✦ ${esc(mode === 'host' ? c.hostEyebrow : c.guestEyebrow)} ✦</div>
          <h2 class="mj-mn-serif-white">${mode === 'host' ? `${esc(c.hostTitlePre)}<em>${esc(c.hostTitleEm)}</em>` : titleHtml}</h2>
          ${mode === 'guest' ? `<div class="mj-mn-art-style">${esc(st.short[lang])}</div>` : ''}
          <div class="mj-mn-mobile-avatars">
            <span class="mj-mn-avatar is-host is-sm">${esc(hostInit)}</span>
            ${mode === 'guest'
              ? `<span class="mj-mn-avatar is-open is-sm">+</span><span class="mj-mn-avatar is-open is-sm">+</span><span class="mj-mn-avatar is-gold-ring is-sm">?</span>`
              : state.hostSeats.map((s, idx) => {
                  const filled = s.status === 'confirmed' || s.status === 'maybe';
                  const cls = s.status === 'confirmed' ? 'is-filled' : s.status === 'maybe' ? 'is-maybe' : 'is-open';
                  const txt = filled ? esc(initialOf(s.name || 'G', 'G')) : '+';
                  return state.created
                    ? `<button type="button" class="mj-mn-avatar ${cls} is-sm" data-mn-edit-seat="${idx}">${txt}</button>`
                    : `<span class="mj-mn-avatar ${cls} is-sm">${txt}</span>`;
                }).join('')}
          </div>
          ${mode === 'host' ? `<div class="mj-mn-art-cap"><span data-safe-text="${esc(hostDisp)}">${esc(hostDisp)}</span> · ${esc(c.openSeatsSummary(openCount))}</div>` : ''}
          ${seatEditor}
        </div>
      </div>`;
    }

    function renderHostView(c) {
      const ch = currentChallenge();
      const st = STYLES[state.style];
      const url = currentInviteUrl();
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      const hostInit = initialOf(hostDisp, 'S');
      const canWebShare = typeof global.navigator !== 'undefined' && typeof global.navigator.share === 'function';
      const showReuse = !state.created && !state.reuseBannerDismissed && lastHost && lastHost.tid && lastHost.tid !== state.tid && STYLES[lastHost.style];

      const reuseHtml = showReuse
        ? `<button type="button" class="mj-mn-reuse-bar" data-mn-reuse>
            <span>🔁</span>
            <span data-safe-text="${esc(c.reuseBanner(sanitize(lastHost.hostName, 18) || c.defaultHost, STYLES[lastHost.style].short[lang]))}">${esc(c.reuseBanner(sanitize(lastHost.hostName, 18) || c.defaultHost, STYLES[lastHost.style].short[lang]))}</span>
          </button>`
        : '';

      const shareKit = state.created
        ? `<div class="mj-mn-share-kit" id="mnShareKit">
            <div class="mj-mn-share-primary">
              ${canWebShare ? `<button type="button" class="mj-mn-btn-emerald" data-mn-web-share>${esc(c.sharePrimaryWeb)}</button>` : ''}
              <button type="button" class="${canWebShare ? 'mj-mn-btn-outline' : 'mj-mn-btn-emerald'}" data-mn-copy-invite>${esc(state.shareFeedback === 'copied-invite' ? c.shareCopiedBtn : c.shareCopyBtn)}</button>
            </div>
            ${renderFallbackBox('invite', c)}
            <div class="mj-mn-share-secondary">
              <button type="button" class="mj-mn-chip" data-mn-save-invite-img>${esc(state.shareFeedback === 'saved-invite' ? c.shareSavedImg : c.shareSaveImg)}</button>
              <button type="button" class="mj-mn-chip" data-mn-qr-open>${esc(c.shareQrBtn)}</button>
              <button type="button" class="mj-mn-chip" data-mn-preview>${esc(c.previewBtn)}</button>
            </div>
            <label class="mj-mn-clean-toggle">
              <input type="checkbox" id="mnCleanToggle" name="mnCleanToggle" data-mn-clean${state.cleanNoUrl ? ' checked' : ''}>
              <span>${esc(c.cleanModeLbl)}</span>
            </label>
            ${renderQrModal(url, c)}
            <div class="mj-mn-url-box" data-safe-text="${esc(url)}">${esc(url)}</div>
          </div>`
        : '';

      return `<div class="mj-mn-stage is-split is-host-stage">
        <div class="mj-mn-col-art">${renderArtCompassCard('host', c)}</div>
        <div class="mj-mn-col-panel">
          <div class="mj-mn-panel-head">
            <div class="mj-mn-gold-kicker">✦ ${esc(c.hostEyebrow)}</div>
            <h1 class="mj-mn-display">${esc(c.hostTitlePre)}<em>${esc(c.hostTitleEm)}</em></h1>
            <p class="mj-mn-panel-sub">${esc(c.hostSub)}</p>
          </div>
          ${reuseHtml}
          ${state.reuseNotice ? `<div class="mj-mn-notice">${esc(c.reuseApplied)}</div>` : ''}
          <div class="mj-mn-form">
            <div class="mj-mn-field">
              <label for="mnHostName">${esc(c.nameLbl)}</label>
              <div class="mj-mn-input-with-avatar">
                <span class="mj-mn-input-avatar">${esc(hostInit)}</span>
                <input id="mnHostName" name="mnHostName" type="text" maxlength="18" value="${esc(state.hostName)}" placeholder="${esc(c.namePh)}" data-mn-input="hostName">
              </div>
            </div>
            <div class="mj-mn-field">
              <label for="mnStyleSelect">${esc(c.styleLbl)}</label>
              <select id="mnStyleSelect" name="mnStyleSelect" data-mn-select="style">
                ${Object.keys(STYLES).map(key => `<option value="${key}"${state.style === key ? ' selected' : ''}>${esc(STYLES[key].name[lang])}</option>`).join('')}
              </select>
            </div>
            <div class="mj-mn-field">
              <span>${esc(c.whenLbl)}</span>
              <div class="mj-mn-when-row">
                <div class="mj-mn-when-pills">
                  ${c.whenPills.map((lbl, idx) => `<button type="button" class="mj-mn-chip${state.whenPreset === idx ? ' is-active' : ''}" data-mn-when-pill="${idx}">${esc(lbl)}</button>`).join('')}
                </div>
                ${state.whenPreset === 2
                  ? `<input id="mnWhenCustom" name="mnWhenCustom" type="text" maxlength="24" value="${esc(state.when)}" placeholder="${esc(c.whenCustomPh)}" data-mn-input="when">`
                  : ''}
              </div>
            </div>

            ${ch ? `<div class="mj-mn-challenge-toggle-card">
              ${renderFanTiles(st.fanTiles, 'is-mini')}
              <div class="mj-mn-ct-copy">
                <strong>${esc(c.addChallengeTitle)}</strong>
                <span>${esc(st.challengeTag[lang])}</span>
                ${state.includeChallenge ? `<div class="mj-mn-ct-links">
                  <button type="button" class="mj-mn-inline-act" data-mn-shuffle-ch>🎲 ${esc(c.shuffleBtn)}</button>
                  <span>·</span>
                  ${state.hostLockedChoice !== null
                    ? `<span class="mj-mn-locked-inline">${esc(c.hostLockedTag)}</span>`
                    : `<button type="button" class="mj-mn-inline-act" data-mn-open-host-lock>${esc(c.hostLockBtn)} →</button>`}
                </div>` : ''}
              </div>
              <label class="mj-mn-switch" aria-label="${esc(c.addChallengeTitle)}">
                <input type="checkbox" id="mnIncludeChallenge" name="mnIncludeChallenge" data-mn-toggle-ch${state.includeChallenge ? ' checked' : ''}>
                <span class="mj-mn-slider"></span>
              </label>
            </div>` : ''}

            <button type="button" class="mj-mn-btn-emerald" data-mn-create>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
              <span>${esc(state.created ? c.updateBtn : c.createBtn)}</span>
            </button>
            ${!state.created ? `<button type="button" class="mj-mn-ghost-link" data-mn-preview>👁 ${esc(c.previewBtn)}</button>` : ''}
            <div class="mj-mn-trust">${esc(c.trustLine)}</div>
          </div>
          ${shareKit}
        </div>
      </div>`;
    }

    function renderWarmupDrawer(c) {
      if (!state.warmupOpen) return '';
      const st = STYLES[state.style];
      const warmupDone = checkWarmupComplete();
      return `<div class="mj-mn-warmup-drawer">
        <div class="mj-mn-card-head">
          <strong>${esc(c.warmupTitle)}</strong>
          ${warmupDone ? `<span class="mj-tool-badge ok">${esc(c.warmupDoneBadge)}</span>` : ''}
        </div>
        <div class="mj-mn-warmup-step">
          <h3>${esc(c.warmupStep1)}</h3>
          <p>${esc(st.summary[lang])}</p>
          <div class="mj-wk-sample-tiles">${st.sampleTiles.map(id => tileSvg(id, lang)).join('')}</div>
          ${state.warmup.tilesRead
            ? `<span class="mj-tool-badge ok" style="margin-top:8px;display:inline-flex">✓</span>`
            : `<button type="button" class="mj-mn-btn-outline is-sm" style="margin-top:10px" data-mn-w-step1>${esc(c.warmupStep1Btn)}</button>`}
        </div>
        <div class="mj-mn-warmup-step">
          <h3>${esc(c.warmupStep2)}</h3>
          <div class="mj-wk-quizzes">
            ${st.quizzes.map((q, qi) => {
              const picked = state.warmup.quizAnswers[qi];
              const isRight = picked === q.ok;
              return `<div class="mj-wk-quiz">
                <p><strong>Q${qi + 1}.</strong> ${esc(q.q[lang])}</p>
                <div class="mj-wk-quiz-opts">
                  ${q.opts[lang].map((opt, oi) => {
                    const cls = ['mj-tool-chip', picked === oi ? (oi === q.ok ? 'active' : 'danger') : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-mn-w-q="${qi}" data-mn-w-opt="${oi}">${esc(opt)}</button>`;
                  }).join('')}
                </div>
                ${picked !== null ? `<div class="mj-wk-exp ${isRight ? 'is-ok' : 'is-bad'}">${isRight ? '✅ ' : '💡 '}${esc(q.exp[lang])}</div>` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>
        <div class="mj-mn-warmup-step">
          <h3>${esc(c.warmupStep3)}</h3>
          <p>${esc(c.warmupStep3Desc)}</p>
          <div class="sp-cta-row">
            <a class="mj-mn-btn-emerald is-sm" href="${sharedTableHref()}" target="_blank" rel="noopener" style="text-decoration:none">${esc(c.warmupOpenTableBtn)}</a>
            ${state.warmup.tablePlayed
              ? `<span class="mj-tool-badge ok">✓</span>`
              : `<button type="button" class="mj-mn-btn-outline is-sm" data-mn-w-step3>${esc(c.warmupStep3ConfirmBtn)}</button>`}
          </div>
        </div>
      </div>`;
    }

    function renderGuestView(c) {
      const st = STYLES[state.style];
      const ch = currentChallenge();
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      const whenDisp = sanitize(state.when, 24) || c.defaultWhen;

      const rsvpReplyBox = state.rsvpStatus !== 'none'
        ? `<div class="mj-mn-inline-reply" role="status">
            <p>${esc(c.rsvpReplyHint)}</p>
            <button type="button" class="mj-mn-btn-emerald is-sm" data-mn-copy-rsvp>${esc(state.shareFeedback === 'copied-rsvp' ? c.rsvpCopiedBtn : c.rsvpCopyBtn)}</button>
            ${renderFallbackBox('rsvp', c)}
          </div>`
        : '';

      const challengeLaunch = ch
        ? `<button type="button" class="mj-mn-challenge-launch" data-mn-ch-expand>
            ${renderFanTiles(st.fanTiles, 'is-mini')}
            <div class="mj-mn-cl-copy">
              <small>${esc(c.challengeKicker)}</small>
              <strong>${esc(ch.title[lang])}</strong>
            </div>
            <span class="mj-mn-cl-arrow" aria-hidden="true">→</span>
          </button>`
        : '';

      return `<div class="mj-mn-guest-wrap">
        ${renderPreviewBanner(c)}
        <div class="mj-mn-stage is-split is-guest-stage">
          <div class="mj-mn-col-art">${renderArtCompassCard('guest', c)}</div>
          <div class="mj-mn-col-panel">
            <div class="mj-mn-panel-head is-desktop-only">
              <div class="mj-mn-gold-kicker">✦ ${esc(c.guestEyebrow)}</div>
              <h1 class="mj-mn-display">${esc(c.guestInvitedPre)}<em>${esc(c.guestInvitedEm)}</em></h1>
              <p class="mj-mn-panel-sub" data-safe-text="${esc(c.guestSavedSeat(hostDisp))}">${esc(c.guestSavedSeat(hostDisp))}</p>
            </div>
            <div class="mj-mn-info-list">
              <div class="mj-mn-info-item">
                <span class="mj-mn-ic" aria-hidden="true">📅</span>
                <strong data-safe-text="${esc(whenDisp)}">${esc(whenDisp)}</strong>
              </div>
              <div class="mj-mn-info-item">
                <span class="mj-mn-ic" aria-hidden="true">🀄</span>
                <span>${esc(st.short[lang])}</span>
              </div>
              <div class="mj-mn-info-item is-muted">
                <span class="mj-mn-ic" aria-hidden="true">👥</span>
                <span>${esc(c.staticHonestNote)}</span>
              </div>
            </div>
            <div class="mj-mn-rsvp-sec">
              <h2 class="mj-mn-serif-h2">${esc(c.rsvpTitle)}</h2>
              <p class="mj-mn-mobile-welcome" data-safe-text="${esc(c.guestSavedSeat(hostDisp))}">${esc(c.guestSavedSeat(hostDisp))}</p>
              <div class="mj-mn-rsvp-grid">
                <button type="button" class="mj-mn-btn-emerald${state.rsvpStatus === 'in' ? ' is-active-pick' : ''}" data-mn-rsvp="in">✓ ${esc(c.rsvpIn)}</button>
                <button type="button" class="mj-mn-btn-outline${state.rsvpStatus === 'maybe' ? ' is-active-pick' : ''}" data-mn-rsvp="maybe">${esc(c.rsvpMaybe)}</button>
                <button type="button" class="mj-mn-btn-outline${state.rsvpStatus === 'out' ? ' is-active-pick' : ''}" data-mn-rsvp="out">${esc(c.rsvpOut)}</button>
              </div>
              <div class="mj-mn-rsvp-hint">${esc(c.rsvpChangeHint)}</div>
              ${rsvpReplyBox}
            </div>
            ${challengeLaunch}
            <div class="mj-mn-bottom-links">
              <button type="button" class="mj-mn-text-link" data-mn-flip-host>${esc(c.hostYourOwnLink)}</button>
              <button type="button" class="mj-mn-text-link is-muted" data-mn-warmup-toggle>${esc(state.warmupOpen ? c.warmupToggleHide : c.warmupToggleShow)}</button>
            </div>
            ${renderWarmupDrawer(c)}
          </div>
        </div>
      </div>`;
    }

    function renderChallengeView(c) {
      const ch = currentChallenge();
      const st = STYLES[state.style];
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      if (!ch) return renderGuestView(c);

      let interactiveBody = '';
      if (ch.kind === 'charleston') {
        const tilesHtml = ch.hand.map((id, i) => {
          const isSel = state.selectedTiles.includes(i);
          const isJoker = id === 'j1';
          const badge = isJoker
            ? `<span class="mj-mn-tile-lock" aria-hidden="true">🔒</span>`
            : isSel
              ? `<span class="mj-mn-tile-check" aria-hidden="true">✓</span>`
              : '';
          return `<button type="button" class="mj-mn-big-tile${isSel ? ' is-sel' : ''}${isJoker ? ' is-joker' : ''}" data-mn-ch-tile="${i}" aria-label="${esc(shortTileLabel(id, lang))}" aria-pressed="${isSel}">
            ${tileSvg(id, lang)}${badge}
          </button>`;
        }).join('');

        const dots = [0, 1, 2].map(i => `<span class="mj-mn-dot${i < state.selectedTiles.length ? ' is-on' : ''}"></span>`).join('');
        interactiveBody = `<div class="mj-mn-big-hand">${tilesHtml}</div>
          ${state.jokerAlert ? `<div class="mj-mn-joker-alert" role="alert">${esc(c.challengeJokerGuard)}</div>` : ''}
          <div class="mj-mn-sel-bar">
            <span class="mj-mn-dots">${dots}</span>
            <span>${esc(c.challengeSelectedCount(state.selectedTiles.length))}</span>
            <span class="mj-mn-sep">|</span>
            <button type="button" class="mj-mn-reset-btn" data-mn-ch-reset>↺ ${esc(c.challengeReset)}</button>
          </div>
          <div class="mj-mn-reveal-cta-wrap">
            <button type="button" class="mj-mn-btn-gold" data-mn-ch-submit="${state.challengeRole}"${state.selectedTiles.length === 3 ? '' : ' disabled'}>👁 ${esc(c.challengeRevealBtn)}</button>
          </div>`;
      } else {
        const tilesHtml = ch.hand.map(id => `<span class="mj-mn-big-tile is-static">${tileSvg(id, lang)}</span>`).join('');
        const optsHtml = ch.kind === 'missing'
          ? ['m', 'p', 's'].map(s => `<button type="button" class="mj-mn-choice-pill" data-mn-ch-opt="${s}" data-mn-ch-role="${state.challengeRole}">${esc(c.challengeMissingOpts[s])}</button>`).join('')
          : ch.options[lang].map((opt, oi) => `<button type="button" class="mj-mn-choice-pill" data-mn-ch-opt="${oi}" data-mn-ch-role="${state.challengeRole}">${esc(opt)}</button>`).join('');
        interactiveBody = `<div class="mj-mn-big-hand is-compact">${tilesHtml}</div>
          <div class="mj-mn-choice-row">${optsHtml}</div>`;
      }

      return `<div class="mj-mn-immersive-wrap">
        ${renderPreviewBanner(c)}
        <div class="mj-mn-sub-topbar">
          <button type="button" class="mj-mn-back-link" data-mn-back-from-ch data-safe-text="${esc(c.challengeBackTable(hostDisp))}">${esc(c.challengeBackTable(hostDisp))}</button>
          <span class="mj-mn-sub-badge">${esc(st.short[lang])}</span>
        </div>

        <section class="mj-mn-challenge-canvas">
          <div class="mj-mn-art-kicker">✦ ${esc(c.challengeBannerEyebrow)} ✦</div>
          <h1 class="mj-mn-ch-serif-h1">${esc(ch.title[lang])}</h1>
          <p class="mj-mn-ch-serif-sub">${esc(ch.prompt[lang])}</p>
          ${interactiveBody}
        </section>

        <div class="mj-mn-tip-bar">
          <div class="mj-mn-tip-left">
            <span class="mj-mn-tip-tile">${tileSvg(st.mode === 'am' ? 'j1' : st.fanTiles[1], lang)}</span>
            <div>
              <strong>${esc(st.tipTitle[lang])}</strong>
              <p>${esc(st.tipBody[lang])}</p>
            </div>
          </div>
          <a class="mj-mn-tip-link" href="${tipToolHref(st.tipSlug)}">${esc(st.tipCta[lang])}</a>
        </div>
      </div>`;
    }

    function formatChoiceSummary(ch, choice, c) {
      if (!ch || choice === null || choice === undefined) return '';
      if (ch.kind === 'charleston' && Array.isArray(choice)) {
        return choice.map(idx => shortTileLabel(ch.hand[idx], lang)).join(' · ');
      }
      if (ch.kind === 'missing') return c.challengeMissingOpts[choice] || String(choice);
      const idx = Number(choice);
      return (ch.options && ch.options[lang] && ch.options[lang][idx]) ? ch.options[lang][idx] : String(choice);
    }

    function renderRevealView(c) {
      const ch = currentChallenge();
      const st = STYLES[state.style];
      const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
      if (!ch) return renderGuestView(c);

      const isRule = ch.kind === 'rule';
      const isRight = isRule && Number(state.challengeChoice) === ch.correct;
      const cardHeadline = isRule
        ? (isRight ? c.revealCardOk : c.revealCardNo)
        : c.revealCardStrategy;
      const pickedTiles = (ch.kind === 'charleston' && Array.isArray(state.challengeChoice))
        ? state.challengeChoice.map(idx => ch.hand[idx]).filter(Boolean)
        : st.fanTiles;
      const pickSummary = formatChoiceSummary(ch, state.challengeChoice, c);

      const groupDrawer = state.challengeGroupOpen
        ? `<div class="mj-mn-group-drawer">
            <div class="mj-mn-share-secondary">
              <button type="button" class="mj-mn-btn-emerald is-sm" data-mn-flip-host>${esc(c.challengeFlipCreateBtn)}</button>
              <button type="button" class="mj-mn-btn-outline is-sm" data-mn-copy-group>${esc(state.shareFeedback === 'copied-group' ? c.challengeCopiedNoSpoilerBtn : c.challengeCopyNoSpoilerBtn)}</button>
              <button type="button" class="mj-mn-chip" data-mn-save-group-img>${esc(state.shareFeedback === 'saved-group' ? c.challengeSavedCardBtn : c.challengeSaveCardBtn)}</button>
            </div>
            <label class="mj-mn-clean-toggle">
              <input type="checkbox" id="mnCleanToggleGuest" name="mnCleanToggleGuest" data-mn-clean${state.cleanNoUrl ? ' checked' : ''}>
              <span>${esc(c.cleanModeLbl)}</span>
            </label>
            ${renderFallbackBox('group', c)}
          </div>`
        : '';

      return `<div class="mj-mn-immersive-wrap">
        ${renderPreviewBanner(c)}
        <div class="mj-mn-sub-topbar">
          <button type="button" class="mj-mn-back-link" data-mn-back-from-ch data-safe-text="${esc(c.challengeBackTable(hostDisp))}">${esc(c.challengeBackTable(hostDisp))}</button>
          <span class="mj-mn-sub-badge">${esc(st.short[lang])}</span>
        </div>

        <div class="mj-mn-stage is-split is-reveal-stage">
          <div class="mj-mn-col-art">
            <div class="mj-mn-art-card is-square is-reveal-art">
              <div class="mj-mn-art-kicker">✦ ${esc(c.revealEyebrow)} ✦</div>
              <h2 class="mj-mn-serif-white is-lg">${esc(cardHeadline)}</h2>
              <div class="mj-mn-reveal-tiles">${pickedTiles.map(id => tileSvg(id, lang)).join('')}</div>
              <div class="mj-mn-art-cap">✦ ${esc(c.revealYourPass)} ✦</div>
            </div>
          </div>
          <div class="mj-mn-col-panel">
            <div class="mj-mn-gold-kicker">✦ ${esc(st.short[lang])}</div>
            <h1 class="mj-mn-display">${esc(c.revealHeadPre)}<em>${esc(c.revealHeadEm)}</em></h1>

            <div class="mj-mn-reveal-row is-you">
              <span class="mj-mn-avatar is-host is-sm">${esc(lang === 'en' ? 'Y' : '你')}</span>
              <strong class="mj-mn-rrow-name">${esc(c.revealYouRow)}</strong>
              <div class="mj-mn-rrow-pick">
                ${ch.kind === 'charleston'
                  ? `<span class="mj-mn-rrow-tiles">${pickedTiles.map(id => tileSvg(id, lang)).join('')}</span>`
                  : `<span class="mj-mn-rrow-txt">${esc(pickSummary)}</span>`}
              </div>
              <span class="mj-mn-rrow-tag">✓ ${esc(c.revealYoursTag)}</span>
            </div>

            <div class="mj-mn-analysis-box">
              <p>${esc(ch.analysis[lang])}</p>
            </div>
            <p class="mj-mn-sync-note" data-safe-text="${esc(c.revealSyncTeaser(hostDisp))}">${esc(c.revealSyncTeaser(hostDisp))}</p>

            <button type="button" class="mj-mn-btn-emerald" data-mn-group-toggle>
              <span>⚔️ ${esc(c.challengeMyGroupBtn)}</span>
            </button>
            <div class="mj-mn-trust">${esc(c.challengeFriendsFirst)}</div>
            ${groupDrawer}

            <div class="mj-mn-bottom-links" style="margin-top:12px">
              <button type="button" class="mj-mn-text-link" data-mn-warmup-toggle>${esc(state.warmupOpen ? c.warmupToggleHide : c.warmupToggleShow)}</button>
            </div>
            ${renderWarmupDrawer(c)}
          </div>
        </div>
      </div>`;
    }

    function render() {
      const c = COPY[lang];
      syncBodyMode();
      rootEl.innerHTML = state.view === 'guest'
        ? renderGuestView(c)
        : state.view === 'challenge'
          ? renderChallengeView(c)
          : state.view === 'reveal'
            ? renderRevealView(c)
            : renderHostView(c);
      hydrateSafeText(rootEl);
      try {
        const ta = rootEl.querySelector('[data-mn-fallback-ta]');
        if (ta && typeof ta.select === 'function') ta.select();
      } catch (_) {}
    }

    // Live input listeners
    rootEl.addEventListener('input', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.mnInput === 'hostName') {
        state.hostName = t.value;
        state.shareFeedback = '';
        // Live update the left art card title without losing input focus!
        const c = COPY[lang];
        const disp = sanitize(state.hostName, 18) || c.defaultHost;
        const init = initialOf(disp, 'S');
        const avatarEl = rootEl.querySelector('.mj-mn-input-avatar');
        if (avatarEl) avatarEl.textContent = init;
        const artNames = rootEl.querySelectorAll('.mj-mn-art-card [data-safe-text]');
        for (let i = 0; i < artNames.length; i++) {
          if (artNames[i].classList.contains('mj-mn-art-when')) continue;
          artNames[i].textContent = disp;
          artNames[i].dataset.safeText = disp;
        }
        const hostAvs = rootEl.querySelectorAll('.mj-mn-art-card .mj-mn-avatar.is-host');
        for (let i = 0; i < hostAvs.length; i++) hostAvs[i].textContent = init;
      } else if (t.dataset.mnInput === 'when') {
        state.when = t.value;
        state.shareFeedback = '';
        const disp = sanitize(state.when, 24) || COPY[lang].defaultWhen;
        const whenEl = rootEl.querySelector('.mj-mn-art-when');
        if (whenEl) { whenEl.textContent = disp; whenEl.dataset.safeText = disp; }
      }
    });

    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.mnSelect === 'style' && STYLES[t.value]) {
        state.style = t.value;
        state.cid = Challenges ? Challenges.listForStyle(state.style)[0].id : '';
        state.hostLockedChoice = null;
        state.selectedTiles = [];
        state.jokerAlert = false;
        state.shareFeedback = '';
        render();
        return;
      }
      if ('mnToggleCh' in t.dataset) {
        state.includeChallenge = !!t.checked;
        render();
        return;
      }
      if ('mnClean' in t.dataset) {
        state.cleanNoUrl = !!t.checked;
        render();
      }
    });

    rootEl.addEventListener('click', async e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn || !btn.dataset) return;
      const d = btn.dataset;
      const c = COPY[lang];

      if ('mnReuse' in d && lastHost && STYLES[lastHost.style]) {
        state.hostName = sanitize(lastHost.hostName, 18);
        state.style = lastHost.style;
        state.tid = generateTid();
        state.reuseFromTid = lastHost.tid;
        state.whenPreset = 2;
        state.when = c.whenNextDefault;
        state.cid = Challenges ? Challenges.nextForStyle(state.style, lastHost.cid).id : '';
        state.includeChallenge = true;
        state.hostLockedChoice = null;
        state.hostSeats = [
          { name: '', status: 'open' },
          { name: '', status: 'open' },
          { name: '', status: 'open' }
        ];
        state.reuseBannerDismissed = true;
        state.reuseNotice = true;
        state.created = false;
        render();
        return;
      }

      if (d.mnWhenPill !== undefined) {
        const idx = Number(d.mnWhenPill);
        state.whenPreset = idx;
        if (idx === 0 || idx === 1) state.when = c.whenPills[idx];
        else if (state.when === c.whenPills[0] || state.when === c.whenPills[1]) state.when = '';
        state.shareFeedback = '';
        render();
        return;
      }

      if ('mnCreate' in d) {
        state.hostName = sanitize(state.hostName, 18) || c.defaultHost;
        state.when = sanitize(state.when, 24) || c.defaultWhen;
        if (!state.tid) state.tid = generateTid();
        state.created = true;
        state.shareFeedback = '';
        state.fallbackCopy = null;
        saveHost();
        adapter.saveLastHostSetup({ tid: state.tid, hostName: state.hostName, style: state.style, cid: state.cid });
        track('mn_invite_created', {
          tid: state.tid,
          style: state.style,
          lang,
          cid: state.includeChallenge ? state.cid : '',
          is_reuse: !!state.reuseFromTid,
          reuse_from_tid: state.reuseFromTid || undefined,
          parent_tid: state.parentTid || undefined,
          from: state.fromSource || undefined
        });
        if (state.parentTid) {
          track('mn_guest_flipped_host', { tid: state.tid, parent_tid: state.parentTid, style: state.style, lang, cid: state.cid });
          state.parentTid = '';
        }
        render();
        return;
      }

      if ('mnShuffleCh' in d && Challenges) {
        state.cid = Challenges.nextForStyle(state.style, state.cid).id;
        state.hostLockedChoice = null;
        state.selectedTiles = [];
        state.jokerAlert = false;
        state.shareFeedback = '';
        if (state.created) saveHost();
        render();
        return;
      }

      if ('mnOpenHostLock' in d) {
        state.challengeRole = 'host';
        state.selectedTiles = [];
        state.jokerAlert = false;
        state.challengeStartedAt = Date.now();
        state.view = 'challenge';
        render();
        return;
      }

      if (d.mnEditSeat !== undefined) {
        const idx = Number(d.mnEditSeat);
        state.editingSeatIdx = state.editingSeatIdx === idx ? null : idx;
        render();
        return;
      }
      if ('mnSeatSave' in d && state.editingSeatIdx !== null) {
        const nameEl = rootEl.querySelector('[data-mn-seat-input]');
        const stEl = rootEl.querySelector('[data-mn-seat-status]');
        state.hostSeats[state.editingSeatIdx] = {
          name: sanitize(nameEl ? nameEl.value : '', 14),
          status: stEl ? stEl.value : 'open'
        };
        state.editingSeatIdx = null;
        saveHost();
        render();
        return;
      }
      if ('mnSeatClear' in d && state.editingSeatIdx !== null) {
        state.hostSeats[state.editingSeatIdx] = { name: '', status: 'open' };
        state.editingSeatIdx = null;
        saveHost();
        render();
        return;
      }

      if ('mnWebShare' in d) {
        const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
        const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
        const url = currentInviteUrl();
        const text = c.inviteMsg(hostDisp, STYLES[state.style].short[lang], whenDisp, url);
        try {
          await global.navigator.share({
            title: lang === 'en' ? `${hostDisp}'s Mahjong Night` : `${hostDisp} 的 Mahjong Night`,
            text: text.replace(url, '').trim(),
            url
          });
          track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'web_share', success: true });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          const ok = await copyClipboard(text);
          track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'web_share', success: false });
          track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'copy_text', success: ok });
          if (ok) { state.shareFeedback = 'copied-invite'; state.fallbackCopy = null; }
          else { state.shareFeedback = ''; state.fallbackCopy = { scope: 'invite', text }; }
          render();
          return;
        }
      }

      if ('mnCopyInvite' in d) {
        const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
        const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
        const url = currentInviteUrl();
        const text = c.inviteMsg(hostDisp, STYLES[state.style].short[lang], whenDisp, url);
        const ok = await copyClipboard(text);
        track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'copy_text', success: ok });
        if (ok) { state.shareFeedback = 'copied-invite'; state.fallbackCopy = null; }
        else { state.shareFeedback = ''; state.fallbackCopy = { scope: 'invite', text }; }
        render();
        return;
      }

      if ('mnSaveInviteImg' in d) {
        const canvas = renderCardCanvas({
          mode: 'invite',
          host: state.hostName,
          style: state.style,
          when: state.when,
          challenge: currentChallenge(),
          url: currentInviteUrl(),
          lang,
          cleanNoUrl: state.cleanNoUrl
        });
        const ok = downloadCanvasPng(canvas, `mahjong-night-${state.tid}.png`);
        track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'save_image', success: ok });
        if (ok) state.shareFeedback = 'saved-invite';
        render();
        return;
      }

      if ('mnQrOpen' in d) {
        state.qrOpen = !state.qrOpen;
        if (state.qrOpen) track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'qr_open', success: true });
        render();
        return;
      }
      if ('mnQrClose' in d) { state.qrOpen = false; render(); return; }

      if ('mnPreview' in d) {
        state.view = 'guest';
        state.isPreview = true;
        state.challengeRole = 'guest';
        state.rsvpStatus = 'none';
        state.challengeSubmitted = false;
        state.challengeChoice = null;
        state.selectedTiles = [];
        state.jokerAlert = false;
        state.challengeGroupOpen = false;
        state.warmupOpen = false;
        state.fallbackCopy = null;
        render();
        return;
      }

      if ('mnExitPreview' in d) {
        state.view = 'host';
        state.isPreview = false;
        state.fallbackCopy = null;
        render();
        return;
      }

      // === GUEST & CHALLENGE ACTIONS ===
      if (d.mnRsvp !== undefined) {
        const status = ['in', 'maybe', 'out'].includes(d.mnRsvp) ? d.mnRsvp : 'in';
        state.rsvpStatus = status;
        state.shareFeedback = '';
        state.fallbackCopy = null;
        saveGuest();
        track('mn_guest_rsvp', { tid: state.tid, style: state.style, lang, status, isPreview: state.isPreview });
        render();
        return;
      }

      if ('mnCopyRsvp' in d) {
        const hostDisp = sanitize(state.hostName, 18) || c.defaultHost;
        const whenDisp = sanitize(state.when, 24) || c.defaultWhen;
        const styleDisp = STYLES[state.style].short[lang];
        const url = currentInviteUrl();
        const text = state.rsvpStatus === 'out'
          ? c.rsvpMsgOut(hostDisp, styleDisp, whenDisp)
          : state.rsvpStatus === 'maybe'
            ? c.rsvpMsgMaybe(hostDisp, styleDisp, whenDisp, url)
            : c.rsvpMsgIn(hostDisp, styleDisp, whenDisp, url, state.challengeSubmitted);
        const ok = await copyClipboard(text);
        if (ok) { state.shareFeedback = 'copied-rsvp'; state.fallbackCopy = null; }
        else { state.shareFeedback = ''; state.fallbackCopy = { scope: 'rsvp', text }; }
        render();
        return;
      }

      if ('mnChExpand' in d) {
        state.challengeRole = 'guest';
        state.challengeStartedAt = Date.now();
        state.view = state.challengeSubmitted ? 'reveal' : 'challenge';
        render();
        return;
      }

      if ('mnBackFromCh' in d) {
        state.view = state.challengeRole === 'host' ? 'host' : 'guest';
        render();
        return;
      }

      if ('mnChReset' in d) {
        state.selectedTiles = [];
        state.jokerAlert = false;
        render();
        return;
      }

      if (d.mnChTile !== undefined) {
        const ch = currentChallenge();
        const idx = Number(d.mnChTile);
        if (!ch || !ch.hand[idx]) return;
        if (ch.hand[idx] === 'j1') {
          state.jokerAlert = true;
          render();
          return;
        }
        state.jokerAlert = false;
        if (state.selectedTiles.includes(idx)) {
          state.selectedTiles = state.selectedTiles.filter(x => x !== idx);
        } else if (state.selectedTiles.length < 3) {
          state.selectedTiles.push(idx);
        }
        render();
        return;
      }

      if (d.mnChSubmit !== undefined) {
        const role = d.mnChSubmit === 'host' ? 'host' : 'guest';
        if (state.selectedTiles.length !== 3) return;
        const dur = Math.max(1, Math.round((Date.now() - state.challengeStartedAt) / 1000));
        if (role === 'host') {
          state.hostLockedChoice = state.selectedTiles.slice();
          if (state.created) saveHost();
          track('mn_challenge_submitted', { tid: state.tid, style: state.style, lang, cid: state.cid, role: 'host', duration_sec: dur });
          state.view = 'host';
        } else {
          state.challengeChoice = state.selectedTiles.slice();
          state.challengeSubmitted = true;
          saveGuest();
          track('mn_challenge_submitted', { tid: state.tid, style: state.style, lang, cid: state.cid, role: 'guest', duration_sec: dur, isPreview: state.isPreview });
          state.view = 'reveal';
        }
        render();
        return;
      }

      if (d.mnChOpt !== undefined) {
        const role = d.mnChRole === 'host' ? 'host' : 'guest';
        const val = d.mnChOpt;
        const dur = Math.max(1, Math.round((Date.now() - state.challengeStartedAt) / 1000));
        if (role === 'host') {
          state.hostLockedChoice = val;
          if (state.created) saveHost();
          track('mn_challenge_submitted', { tid: state.tid, style: state.style, lang, cid: state.cid, role: 'host', duration_sec: dur });
          state.view = 'host';
        } else {
          state.challengeChoice = val;
          state.challengeSubmitted = true;
          saveGuest();
          track('mn_challenge_submitted', { tid: state.tid, style: state.style, lang, cid: state.cid, role: 'guest', duration_sec: dur, isPreview: state.isPreview });
          state.view = 'reveal';
        }
        render();
        return;
      }

      if ('mnGroupToggle' in d) {
        state.challengeGroupOpen = !state.challengeGroupOpen;
        render();
        return;
      }

      if ('mnCopyGroup' in d) {
        const url = currentInviteUrl();
        const text = c.challengeNoSpoilerMsg(STYLES[state.style].short[lang], url);
        const ok = await copyClipboard(text);
        track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'copy_text', success: ok, isPreview: state.isPreview });
        if (ok) { state.shareFeedback = 'copied-group'; state.fallbackCopy = null; }
        else { state.shareFeedback = ''; state.fallbackCopy = { scope: 'group', text }; }
        render();
        return;
      }

      if ('mnSaveGroupImg' in d) {
        const canvas = renderCardCanvas({
          mode: 'challenge',
          host: state.hostName,
          style: state.style,
          when: state.when,
          challenge: currentChallenge(),
          url: currentInviteUrl(),
          lang,
          cleanNoUrl: state.cleanNoUrl
        });
        const ok = downloadCanvasPng(canvas, `mahjong-challenge-${state.cid || state.tid}.png`);
        track('mn_share_action', { tid: state.tid, style: state.style, lang, method: 'save_image', success: ok, isPreview: state.isPreview });
        if (ok) state.shareFeedback = 'saved-group';
        render();
        return;
      }

      if ('mnFlipHost' in d) {
        const oldTid = state.tid;
        state.view = 'host';
        state.isPreview = false;
        state.parentTid = oldTid;
        state.tid = generateTid();
        state.hostName = '';
        state.whenPreset = 1;
        state.when = c.whenPills[1];
        state.created = false;
        state.hostLockedChoice = null;
        state.shareFeedback = '';
        state.fallbackCopy = null;
        render();
        return;
      }

      if ('mnWarmupToggle' in d) { state.warmupOpen = !state.warmupOpen; render(); return; }
      if ('mnWStep1' in d) { state.warmup.tilesRead = true; checkWarmupComplete(); saveGuest(); render(); return; }
      if (d.mnWQ !== undefined && d.mnWOpt !== undefined) {
        const qi = Number(d.mnWQ);
        const oi = Number(d.mnWOpt);
        if (qi >= 0 && qi < 3) { state.warmup.quizAnswers[qi] = oi; checkWarmupComplete(); saveGuest(); render(); }
        return;
      }
      if ('mnWStep3' in d) { state.warmup.tablePlayed = true; checkWarmupComplete(); saveGuest(); render(); }
    });

    render();
    return { state, render, adapter };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="weekend"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = {
    STYLES,
    generateTid,
    seedFromTid,
    resolveBaseUrl,
    buildInviteUrl,
    parseInviteQuery,
    copyClipboard,
    createLocalStaticAdapter,
    renderCardCanvas,
    mount
  };
  global.MahjongWeekendTableTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
