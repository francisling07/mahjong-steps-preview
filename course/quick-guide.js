/* 5-Minute Visual Mahjong Guide (inspired by face-to-face teaching & visual storytelling).
   Single-page, low-friction onboarding with inline micro-interactions, 4-ruleset switcher,
   and 1-click handoff into an AI-coached first table hand. */
(function (global) {
  'use strict';

  const Art = global.MahjongTileArt;
  const Utils = global.MahjongUtils || null;
  if (!Art) {
    global.MahjongQuickGuideUI = null;
    return;
  }

  let lang = 'zh';
  let variant = 'hk'; // 'hk' | 'sc' | 'mcr' | 'am'
  let activeTile = 'm3';
  let activeMove = 'chow'; // 'chow' | 'pung' | 'kong' | 'win'
  let winQuizPick = null;
  let discardQuizPick = null;

  const L = (zh, tw, en) => ({ zh, tw, en });
  const t = obj => (obj ? (obj[lang] || obj.zh || '') : '');
  const esc = Utils
    ? Utils.esc
    : s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const MODES = [
    { id: 'hk', label: L('香港麻将', '香港麻雀', 'Hong Kong'), tag: L('3 番起胡 · 最经典入门', '3 番起胡 · 最經典入門', '3-faan min · Classic') },
    { id: 'sc', label: L('四川血战到底', '四川血戰到底', 'Sichuan Blood Battle'), tag: L('无字牌 · 定缺血战', '無字牌 · 定缺血戰', 'No honours · Missing suit') },
    { id: 'mcr', label: L('中国国标 MCR', '中國國標 MCR', 'Chinese Official (MCR)'), tag: L('8 分起和 · 竞赛规则', '8 分起和 · 競賽規則', '8-pt min · Competition') },
    { id: 'am', label: L('美式麻将', '美式麻將', 'American'), tag: L('牌型卡 · Joker 换牌', '牌型卡 · Joker 換牌', 'Hand card · Jokers') }
  ];

  const UI_COPY = {
    backHome: L('← 返回首页', '← 返回首頁', '← Back to home'),
    eyebrow: L('5-MINUTE VISUAL GUIDE', '5-MINUTE VISUAL GUIDE', '5-MINUTE VISUAL GUIDE'),
    title: L('5 分钟看懂麻将，直接坐上牌桌', '5 分鐘看懂麻雀，直接坐上牌桌', 'Learn Mahjong in 5 minutes — then play your first hand'),
    subtitle: L('就像朋友坐对面给你讲牌：不背厚规则书，先看懂 5 个核心画面，再让 AI 教练陪你打第一局。', '就像朋友坐對面給你講牌：不背厚規則書，先看懂 5 個核心畫面，再讓 AI 教練陪你打第一局。', 'Just like a friend teaching you across the table: grasp five clear visual ideas, then jump straight into a real hand with live AI guidance.'),
    nav: [
      { id: 'qg-tiles', num: '01', label: L('认牌', '認牌', 'Tiles') },
      { id: 'qg-win', num: '02', label: L('怎么赢', '怎麼贏', 'How to win') },
      { id: 'qg-turn', num: '03', label: L('怎么摸打', '怎麼摸打', 'Turn flow') },
      { id: 'qg-moves', num: '04', label: L('吃碰杠胡', '吃碰槓胡', 'Calls & Win') },
      { id: 'qg-style', num: '05', label: L('玩法要点', '玩法要點', 'Ruleset twist') }
    ],
    s1Title: L('牌长什么样？', '牌長甚麼樣？', 'What are the tiles?'),
    s1Lead: L('麻将牌其实只有两大类：三门数字牌（1 到 9）和字牌。每种牌在牌局里都有 4 张，点任意一张牌试试看。', '麻雀牌其實只有兩大類：三門數字牌（1 到 9）和字牌。每種牌在牌局裡都有 4 張，點任意一張牌試試看。', 'There are only two families of tiles: three numbered suits (1–9) and honours. Every tile comes in 4 identical copies — tap any tile below to inspect it.'),
    s1Suits: [
      { id: 'm', name: L('万子 (1–9)', '萬子 (1–9)', 'Characters (1–9)'), note: L('中文数字 + 万', '中文數字 + 萬', 'Chinese numeral + 萬'), tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
      { id: 'p', name: L('筒子 (1–9)', '筒子 (1–9)', 'Dots / Circles (1–9)'), note: L('数圆圈个数', '數圓圈個數', 'Count the circles'), tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
      { id: 's', name: L('条子 (1–9)', '索子 (1–9)', 'Bamboo (1–9)'), note: L('1 条是一只小鸟', '1 索是一隻小鳥', '1 Bam is a bird'), tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
      { id: 'z', name: L('字牌（风牌 + 三元牌）', '字牌（風牌 + 三元牌）', 'Honours (Winds & Dragons)'), note: L('只能凑一样的三张/对子，不能连顺子', '只能湊一樣的三張/對子，不能連順子', 'Pairs & triplets only — never sequences'), tiles: ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'] }
    ],
    s1ScNote: L('四川血战到底只用「万、筒、条」三门共 108 张，不使用字牌。', '四川血戰到底只用「萬、筒、索」三門共 108 張，不使用字牌。', 'Sichuan Blood Battle uses only the three numbered suits (108 tiles) — no honour tiles.'),
    s1AmNote: L('美式麻将除了数牌和字牌，还会加入 8 张万能 Joker 与 8 张花牌。', '美式麻將除了數牌和字牌，還會加入 8 張萬能 Joker 與 8 張花牌。', 'American Mahjong adds 8 wild Jokers and 8 Flower tiles to the set.'),
    s2Title: L('怎么算赢？（核心公式）', '怎麼算贏？（核心公式）', 'How do you win?'),
    s2Formula: L('4 组（每组 3 张） + 1 对将（2 张） = 14 张', '4 組（每組 3 張） + 1 對將（2 張） = 14 張', '4 Sets (3 tiles each) + 1 Pair (2 tiles) = 14 tiles'),
    s2Lead: L('不管牌看起来多乱，绝大多数麻将的胡牌目标只有这一句话：把手里的 14 张牌凑成「4 组面子 + 1 对将牌」。', '不管牌看起來多亂，絕大多數麻雀的胡牌目標只有這一句話：把手裡的 14 張牌湊成「4 組面子 + 1 對將牌」。', 'No matter how chaotic a hand looks, the goal is simple: organize 14 tiles into four 3-tile sets plus one matching pair.'),
    s2AmLead: L('美式麻将是例外：它不固定按“4 组顺子/刻子 + 1 对”，而是照着年度牌型卡把 14 张牌拼成卡上列明的组合（通常由对子、三张、四张和 Joker 组成）。', '美式麻將是例外：它不固定按「4 組順子/刻子 + 1 對」，而是照著年度牌型卡把 14 張牌拼成卡上列明的組合（通常由對子、三張、四張和 Joker 組成）。', 'American Mahjong is unique: instead of standard 4 sets + 1 pair, you match one of the specific 14-tile patterns on the card using pairs, pungs, kongs, and Jokers.'),
    s2GroupLabels: {
      chow: L('顺子（同花色连着 3 张）', '順子（同花色連著 3 張）', 'Chow (3 in a row)'),
      pung: L('刻子（3 张完全一样）', '刻子（3 張完全一樣）', 'Pung (3 identical)'),
      pair: L('将牌（2 张一样）', '將牌（2 張一樣）', 'Pair (2 identical)')
    },
    s2TryTitle: L('动手试一下（10 秒）：下面 13 张差哪一张就能胡？', '動手試一下（10 秒）：下面 13 張差哪一張就能胡？', 'Try it now (10 sec): Which tile completes this 13-tile hand?'),
    s2QuizOk: L('答对了！补上「五筒」正好组成一对将：三组顺子 + 一组刻子 + 一对五筒 = 完整胡牌！', '答對了！補上「五筒」正好組成一對將：三組順子 + 一組刻子 + 一對五筒 = 完整胡牌！', 'Spot on! 5 Dots completes the pair: 3 sequences + 1 triplet + 1 pair = a winning hand!'),
    s2QuizWrong: L('再看一眼：123万、456筒、234条、红中刻子都已经齐了，只剩一张孤零零的「五筒」在等它的另一半。', '再看一眼：123萬、456筒、234索、紅中刻子都已經齊了，只剩一張孤零零的「五筒」在等它的另一半。', 'Look closely: 1-2-3 Craks, 4-5-6 Dots, 2-3-4 Bams, and three Red dragons are already done — only 5 Dots needs a partner!'),
    s3Title: L('一轮怎么摸打？', '一輪怎麼摸打？', 'How does a turn work?'),
    s3Lead: L('四个人围坐一桌，按逆时针（东 → 南 → 西 → 北）轮流行动。每轮就做一件事：摸 1 张，打 1 张。', '四個人圍坐一桌，按逆時針（東 → 南 → 西 → 北）輪流行動。每輪就做一件事：摸 1 張，打 1 張。', 'Four players take turns counter-clockwise (East → South → West → North). On your turn, you do one simple loop: draw 1 tile, discard 1 tile.'),
    s3Steps: [
      { num: '1', title: L('起手 13 张', '起手 13 張', 'Start with 13'), desc: L('发完牌每人 13 张（东家庄家多拿 1 张，共 14 张先出）。', '發完牌每人 13 張（東家莊家多拿 1 張，共 14 張先出）。', 'Everyone starts with 13 tiles (East dealer gets a 14th tile and discards first).') },
      { num: '2', title: L('摸 1 张 → 打 1 张', '摸 1 張 → 打 1 張', 'Draw 1 → Discard 1'), desc: L('轮到你时从牌墙摸进 1 张（变 14 张），挑一张最没用的打进牌河（回 13 张）。', '輪到你時從牌牆摸進 1 張（變 14 張），挑一張最沒用的打進牌河（回 13 張）。', 'Draw from the wall (14 tiles), then discard your least useful tile (back to 13).') },
      { num: '3', title: L('听牌 → 胡牌', '聽牌 → 胡牌', 'Tenpai → Win'), desc: L('当你只差 1 张就能凑齐 14 张成牌，就叫「听牌」。自己摸到叫自摸，别人打出叫点炮。', '當你只差 1 張就能湊齊 14 張成牌，就叫「聽牌」。自己摸到叫自摸，別人打出叫放銃。', 'One tile away from winning is called Tenpai (ready). Win on your own draw (self-draw) or a rival’s discard.') }
    ],
    s3TryTitle: L('动手试一下：轮到你出牌，下面 14 张最该先打掉哪张？', '動手試一下：輪到你出牌，下面 14 張最該先打掉哪張？', 'Quick instinct check: Which isolated tile should you discard first?'),
    s3QuizOk: L('漂亮！「北风」是全手唯一没有邻居也没有对子的孤张，先打孤张保留三组完整顺子和五筒对子潜力。', '漂亮！「北風」是全手唯一沒有鄰居也沒有對子的孤張，先打孤張保留三組完整順子和五筒對子潛力。', 'Nice discard! North wind has no neighbours or pair. Dropping isolated tiles first keeps your completed sequences intact.'),
    s3QuizWrong: L('再观察一下：万/筒/条里大多已经连成顺子或搭子，试着点那张孤零零的字牌。', '再觀察一下：萬/筒/索裡大多已經連成順子或搭子，試著點那張孤零零的字牌。', 'Check the honours on the right — look for the single tile that cannot connect to any sequence or pair.'),
    s4Title: L('什么时候能吃、碰、杠、胡？', '甚麼時候能吃、碰、槓、胡？', 'Calling tiles: Chow, Pung, Kong & Win'),
    s4Lead: L('平时按顺序摸打；但只要别人打出的牌刚好能帮你凑组，你就能“截胡/叫牌”直接拿过来！点下面 4 个按钮看区别：', '平時按順序摸打；但只要別人打出的牌剛好能幫你湊組，你就能「叫牌」直接拿過來！點下面 4 個按鈕看區別：', 'When another player discards a tile you need, you can claim it out of turn! Tap each move below to see how it works:'),
    s4Priority: L('抢牌优先级（同时有人要同一张牌时）：胡牌 > 碰 / 杠 > 吃牌', '搶牌優先級（同時有人要同一張牌時）：胡牌 > 碰 / 槓 > 吃牌', 'Claim priority when two players want the same discard: Win > Pung / Kong > Chow'),
    s4DiscardLabel: L('对手打出', '對手打出', 'Opponent discards'),
    s4HandLabel: L('你手里的牌', '你手裡的牌', 'From your hand'),
    s4ResultLabel: L('合成结果', '合成結果', 'Completed set'),
    s4Moves: {
      chow: {
        name: L('吃 (Chow)', '吃 (Chow)', 'Chow'),
        who: L('只能吃【上家（左手边）】打出的牌', '只能吃【上家（左手邊）】打出的牌', 'Only from the player to your LEFT'),
        desc: L('用手里同花色相邻的 2 张，吃进上家打出的第 3 张凑成顺子，然后自己打掉 1 张牌。（注意：四川血战到底和美式麻将不能吃牌！）', '用手裡同花色相鄰的 2 張，吃進上家打出的第 3 張湊成順子，然後自己打掉 1 張牌。（注意：四川血戰到底和美式麻將不能吃牌！）', 'Combine 2 sequential suited tiles in your hand with the left player’s discard to expose a sequence, then discard 1 tile. (Not allowed in Sichuan or American.)'),
        discard: 'm4', hand: ['m2', 'm3'], result: ['m2', 'm3', 'm4']
      },
      pung: {
        name: L('碰 (Pung)', '碰 (Pung)', 'Pung'),
        who: L('【任意三家】打出的牌都能碰', '【任意三家】打出的牌都能碰', 'From ANY other player'),
        desc: L('手里已有 2 张相同的牌，别人打出第 3 张时可喊「碰」组成刻子并公开摆出，随后自己打掉 1 张牌。', '手裡已有 2 張相同的牌，別人打出第 3 張時可喊「碰」組成刻子並公開擺出，隨後自己打掉 1 張牌。', 'With a matching pair in hand, claim a 3rd identical tile from anyone to expose a triplet, then discard 1 tile.'),
        discard: 'z5', hand: ['z5', 'z5'], result: ['z5', 'z5', 'z5']
      },
      kong: {
        name: L('杠 (Kong)', '槓 (Kong)', 'Kong'),
        who: L('手握 3 张可明杠任意家；手握 4 张可暗杠', '手握 3 張可明槓任意家；手握 4 張可暗槓', '4 identical tiles (melded or concealed)'),
        desc: L('凑齐 4 张完全一样的牌组成「杠」算作一组特殊面子；因为多用了 1 张牌，开杠后要从牌墙末尾补摸 1 张。', '湊齊 4 張完全一樣的牌組成「槓」算作一組特殊面子；因為多用了 1 張牌，開槓後要從牌牆末尾補摸 1 張。', 'Four identical tiles form a Kong (counts as one set). Draw a replacement tile from the tail of the wall afterwards.'),
        discard: 'p7', hand: ['p7', 'p7', 'p7'], result: ['p7', 'p7', 'p7', 'p7']
      },
      win: {
        name: L('胡 / 和牌 (Win)', '胡 / 和牌 (Win)', 'Mahjong (Win)'),
        who: L('【自摸】或【任意家点炮】均可', '【自摸】或【任意家放銃】均可', 'Self-draw or ANY discard'),
        desc: L('拿到第 14 张牌补齐胡牌结构且达到本桌起胡门槛，立刻宣布胡牌结算！胡牌的抢牌优先级最高。', '拿到第 14 張牌補齊胡牌結構且達到本桌起胡門檻，立刻宣佈胡牌結算！胡牌的搶牌優先級最高。', 'Complete your 14-tile winning hand and meet the table’s minimum score to win immediately. Winning beats all other calls.'),
        discard: 'p5', hand: ['p5'], result: ['p5', 'p5']
      }
    },
    s5Title: L('当前玩法最关键的 1 条规则', '當前玩法最關鍵的 1 條規則', 'The one key rule for this style'),
    ctaTitle: L('已经掌握 90% 了！最好的学习方式是直接打一局', '已經掌握 90% 了！最好的學習方式是直接打一局', 'You already know 90% of it — play your first real hand now'),
    ctaDesc: L('点击下方按钮直接进入实战牌桌，系统会自动开启「AI 建议」与慢节奏模式，实时告诉你当前目标路线、切哪张、以及吃碰杠该不该叫。', '點擊下方按鈕直接進入實戰牌桌，系統會自動開啟「AI 建議」與慢節奏模式，即時告訴你當前目標路線、切哪張、以及吃碰槓該不該叫。', 'Start a live table with AI Coach turned on and comfortable slow pacing — it will show your target scoring route, best discard, and call recommendations step by step.'),
    ctaPlay: L('带 AI 教练打第一局 →', '帶 AI 教練打第一局 →', 'Play first hand with AI Coach →'),
    ctaFans: L('查看完整番种图解速查', '查看完整番種圖解速查', 'Browse visual pattern reference'),
    ctaCourse: L('进入进阶题库课程', '進入進階題庫課程', 'Open full drill course')
  };

  const STYLE_CARDS = {
    hk: {
      headline: L('香港麻将：记住「3 番起胡，10 番封顶」', '香港麻雀：記住「3 番起胡，10 番封頂」', 'Hong Kong: remember the 3-faan minimum (10-faan cap)'),
      summary: L('光凑齐“4 组 + 1 对”还不够，手牌必须满足至少 3 番才能胡。新手先盯住下面 4 个最常用的 3 番套路就够打满全场：', '光湊齊「4 組 + 1 對」還不夠，手牌必須滿足至少 3 番才能胡。新手先盯住下面 4 個最常用的 3 番套路就夠打滿全場：', 'Four sets and a pair must also score at least 3 faan to win. Memorize these four bread-and-butter routes and you’re table-ready:'),
      tips: [
        { name: L('混一色（直接 3 番）', '混一色（直接 3 番）', 'Half Flush (3 faan)'), desc: L('只留一门数牌 + 字牌，最稳最常见。', '只留一門數牌 + 字牌，最穩最常見。', 'One numbered suit + honours — reliable and easy to build.'), tiles: ['m1', 'm2', 'm3', 'm5', 'm6', 'm7', 'm8', 'm8', 'm8', 'z5', 'z5', 'z5', 'z1', 'z1'] },
        { name: L('对对胡（直接 3 番）', '對對胡（直接 3 番）', 'All Triplets (3 faan)'), desc: L('全都是刻子 + 1 对将，可以放心碰牌。', '全都是刻子 + 1 對將，可以放心碰牌。', 'Four triplets and a pair — great when you start with lots of pairs.'), tiles: ['m2', 'm2', 'm2', 'p4', 'p4', 'p4', 's7', 's7', 's7', 'z6', 'z6', 'z6', 'm9', 'm9'] },
        { name: L('平胡 + 门清 + 自摸（1+1+1 = 3 番）', '平胡 + 門清 + 自摸（1+1+1 = 3 番）', 'All Chows + Concealed + Self-Draw (3 faan)'), desc: L('不吃不碰、全是顺子，自己摸到胡牌张。', '不吃不碰、全是順子，自己摸到胡牌張。', 'Stay concealed with four sequences and draw your winning tile.'), tiles: ['m1', 'm2', 'm3', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 's2', 's3', 's4', 'z2', 'z2'] },
        { name: L('可选桌规：七对子（4 番）', '可選桌規：七對子（4 番）', 'Optional house rule: Seven Pairs (4 faan)'), desc: L('正统清章不含七对，但牌桌开局可手动开启七对子开关。', '正統清章不含七對，但牌桌開局可手動開啟七對子開關。', 'Classic HKMA excludes Seven Pairs, or toggle our optional 4-faan house rule before dealing.'), tiles: ['m1', 'm1', 'm4', 'm4', 'p2', 'p2', 'p7', 'p7', 's3', 's3', 's9', 's9', 'z5', 'z5'] }
      ]
    },
    sc: {
      headline: L('四川血战到底：记住「定缺一门 + 血战到底」', '四川血戰到底：記住「定缺一門 + 血戰到底」', 'Sichuan Blood Battle: drop one suit & play until 3 win'),
      summary: L('没有字牌、不能吃牌，节奏极快！无最低番数门槛，但开局必须选定一门「定缺花色」先全部打光，胡牌时手里绝不能留这门牌。一家胡牌后退出，剩下三家继续打到三家胡牌或摸完为止。', '沒有字牌、不能吃牌，節奏極快！無最低番數門檻，但開局必須選定一門「定缺花色」先全部打光，胡牌時手裡絕不能留這門牌。一家胡牌後退出，剩下三家繼續打到三家胡牌或摸完為止。', 'No honours, no Chows, and no minimum score! Pick one void suit at the start, discard every tile of that suit first, and keep playing even after the first player wins.'),
      tips: [
        { name: L('定缺清一色（4 分）', '定缺清一色（4 分）', 'Full Flush (4 pts)'), desc: L('只用一门数牌成胡，大牌首选。', '只用一門數牌成胡，大牌首選。', 'All 14 tiles in a single numbered suit.'), tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p2', 'p2', 'p2', 'p5', 'p5'] },
        { name: L('七对（4 分，四张算带根加倍）', '七對（4 分，四張算帶根加倍）', 'Seven Pairs (4 pts)'), desc: L('不碰不杠凑 7 个对子，手里四张同牌作两对且带「根」。', '不碰不槓湊 7 個對子，手裡四張同牌作兩對且帶「根」。', 'Seven concealed pairs (four-of-a-kind counts as 2 pairs + 1 root).'), tiles: ['p1', 'p1', 'p3', 'p3', 'p6', 'p6', 'p8', 'p8', 's2', 's2', 's5', 's5', 's9', 's9'] }
      ]
    },
    mcr: {
      headline: L('中国国标 MCR：记住「8 分起和，花牌不计入起和」', '中國國標 MCR：記住「8 分起和，花牌不計入起和」', 'Chinese Official (MCR): 8 non-flower points minimum'),
      summary: L('国际竞技标准规则，共有 81 个官方番种。摸到花牌会自动补牌，但花牌（每张 1 分）只能在满足 8 分起和后再额外累加。新手先从这些好凑的 8+ 分路线起步：', '國際競技標準規則，共有 81 個官方番種。摸到花牌會自動補牌，但花牌（每張 1 分）只能在滿足 8 分起和後再額外累加。新手先從這些好湊的 8+ 分路線起步：', 'The international competition standard with 81 scoring patterns. Flowers auto-replace and add bonus points only after reaching 8 non-flower points:'),
      tips: [
        { name: L('清龙（16 分，直接起和）', '清龍（16 分，直接起和）', 'Pure Straight (16 pts)'), desc: L('同一门凑齐 123 + 456 + 789，轻松超过 8 分。', '同一門湊齊 123 + 456 + 789，輕鬆超過 8 分。', '1-2-3, 4-5-6, 7-8-9 in one suit — clears 8 points by itself.'), tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'p4', 'p5', 'p6', 's8', 's8'] },
        { name: L('七对（24 分，直接起和）', '七對（24 分，直接起和）', 'Seven Pairs (24 pts)'), desc: L('门前清凑 7 个对子，新手最容易上手的高分番种。', '門前清湊 7 個對子，新手最容易上手的高分番種。', 'Seven concealed pairs — one of the easiest high-scoring hands.'), tiles: ['m2', 'm2', 'm6', 'm6', 'p1', 'p1', 'p8', 'p8', 's3', 's3', 'z1', 'z1', 'z5', 'z5'] }
      ]
    },
    am: {
      headline: L('美式麻将：记住「牌型卡 + Charleston 换牌 + Joker」', '美式麻將：記住「牌型卡 + Charleston 換牌 + Joker」', 'American Mahjong: Hand Card + Charleston + Jokers'),
      summary: L('开局先进行「Charleston」互相传三张整理手牌；对局中对照牌型卡行（本练习场内置 4 套原创教学卡）组牌，Joker 可在 3 张及以上的牌组中充当任意牌（不能用于单张或对子）。', '開局先進行「Charleston」互相傳三張整理手牌；對局中對照牌型卡行（本練習場內置 4 套原創教學卡）組牌，Joker 可在 3 張及以上的牌組中充當任意牌（不能用於單張或對子）。', 'Start with the Charleston 3-tile pass, then match one of the target hand-card patterns. Jokers act as wildcards in sets of 3 or more (never in pairs).'),
      tips: [
        { name: L('原创卡 A：四组三张 + 一对（含 Joker 示例）', '原創卡 A：四組三張 + 一對（含 Joker 示例）', 'Card A: Four Pungs & a Pair (with Joker)'), desc: L('Joker 可以替代刻子/杠里的任意牌，让组牌更快。', 'Joker 可以替代刻子/槓裡的任意牌，讓組牌更快。', 'Use Jokers to finish 3-of-a-kind or 4-of-a-kind groups faster.'), tiles: ['m3', 'm3', 'j1', 'p6', 'p6', 'p6', 's8', 's8', 'j1', 'z5', 'z5', 'z5', 'm9', 'm9'] },
        { name: L('原创卡 D：七对自然牌（暗手、不可用 Joker）', '原創卡 D：七對自然牌（暗手、不可用 Joker）', 'Card D: Seven Natural Pairs (no Jokers)'), desc: L('纯自然牌 7 对，不可鸣牌也不使用 Joker。', '純自然牌 7 對，不可鳴牌也不使用 Joker。', 'Concealed hand of 7 natural pairs with zero Jokers.'), tiles: ['m1', 'm1', 'm5', 'm5', 'p2', 'p2', 'p9', 'p9', 's4', 's4', 'z1', 'z1', 'z7', 'z7'] }
      ]
    }
  };

  function tileName(id) {
    if (Utils) return Utils.tileName(id, lang, 'default');
    return id;
  }

  function tileTip(id) {
    if (!id) return '';
    const suit = id[0];
    if (suit === 'm') return t(L('万子数牌（共 4 张）· 可与相邻万子组成顺子，或三张成刻子。', '萬子數牌（共 4 張）· 可與相鄰萬子組成順子，或三張成刻子。', 'Characters suit (4 copies) — forms sequences with neighbouring numbers or triplets.'));
    if (suit === 'p') return t(L('筒子数牌（共 4 张）· 看圆圈数量认数字，可组顺子或刻子。', '筒子數牌（共 4 張）· 看圓圈數量認數字，可組順子或刻子。', 'Dots suit (4 copies) — count the circles; forms sequences or triplets.'));
    if (suit === 's') return t(L('条子数牌（共 4 张）· 一条常画成小鸟，可组顺子或刻子。', '索子數牌（共 4 張）· 一索常畫成小鳥，可組順子或刻子。', 'Bamboo suit (4 copies) — 1 Bamboo is drawn as a bird; forms sequences or triplets.'));
    if (suit === 'z') {
      const n = Number(id[1]);
      return n <= 4
        ? t(L('风牌（东南西北，各 4 张）· 只能凑刻子或对子，对应自己门风/圈风时可加番。', '風牌（東南西北，各 4 張）· 只能湊刻子或對子，對應自己門風/圈風時可加番。', 'Wind honour (4 copies) — triplets or pairs only; scores extra when matching your seat or round wind.'))
        : t(L('三元牌（中发白，各 4 张）· 凑成三张刻子在大多数玩法里直接加番！', '三元牌（中發白，各 4 張）· 湊成三張刻子在大多數玩法裡直接加番！', 'Dragon honour (4 copies) — any triplet scores bonus points in most rulesets!'));
    }
    if (suit === 'j') return t(L('万能 Joker（美式专属）· 可在 3 张及以上牌组中替代任意牌。', '萬能 Joker（美式專屬）· 可在 3 張及以上牌組中替代任意牌。', 'Wild Joker (American) — substitutes for any tile in sets of 3 or more.'));
    return '';
  }

  function tileHtml(id, extraClass) {
    return `<span class="tile${extraClass ? ' ' + extraClass : ''}" role="img" aria-label="${esc(tileName(id))}">${Art.svg(id)}</span>`;
  }

  function tileBtn(id, attr, val, isSel) {
    return `<button type="button" class="qg-tile-btn${isSel ? ' selected' : ''}" ${attr}="${esc(val)}" aria-pressed="${isSel ? 'true' : 'false'}" aria-label="${esc(tileName(id))}">${tileHtml(id)}</button>`;
  }

  function renderSection1() {
    const suits = UI_COPY.s1Suits.filter(s => !(variant === 'sc' && s.id === 'z'));
    const extraNote = variant === 'sc'
      ? `<p class="qg-callout">${esc(t(UI_COPY.s1ScNote))}</p>`
      : variant === 'am'
        ? `<p class="qg-callout">${esc(t(UI_COPY.s1AmNote))} <span class="qg-inline-mini">${tileHtml('j1')}${tileHtml('f1')}</span></p>`
        : '';
    return `<section class="qg-section" id="qg-tiles">
      <div class="qg-sec-head"><span class="qg-num">01</span><h2>${esc(t(UI_COPY.s1Title))}</h2></div>
      <p class="qg-lead">${esc(t(UI_COPY.s1Lead))}</p>
      ${extraNote}
      <div class="qg-suits">
        ${suits.map(s => `<div class="qg-suit-row">
          <div class="qg-suit-meta"><strong>${esc(t(s.name))}</strong><small>${esc(t(s.note))}</small></div>
          <div class="qg-suit-tiles">${s.tiles.map(id => tileBtn(id, 'data-guide-tile', id, activeTile === id)).join('')}</div>
        </div>`).join('')}
      </div>
      <div class="qg-inspector" role="status">
        ${tileHtml(activeTile)}
        <div>
          <strong>${esc(tileName(activeTile))}</strong>
          <p>${esc(tileTip(activeTile))}</p>
        </div>
      </div>
    </section>`;
  }

  function renderSection2() {
    const winGroups = [
      { kind: 'chow', tiles: ['m1', 'm2', 'm3'] },
      { kind: 'chow', tiles: ['p4', 'p5', 'p6'] },
      { kind: 'chow', tiles: ['s2', 's3', 's4'] },
      { kind: 'pung', tiles: ['z5', 'z5', 'z5'] },
      { kind: 'pair', tiles: ['p5', 'p5'] }
    ];
    const quizHand = ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's2', 's3', 's4', 'z5', 'z5', 'z5', 'p5'];
    const solved = winQuizPick === 'p5';
    return `<section class="qg-section" id="qg-win">
      <div class="qg-sec-head"><span class="qg-num">02</span><h2>${esc(t(UI_COPY.s2Title))}</h2></div>
      <div class="qg-formula">${esc(t(UI_COPY.s2Formula))}</div>
      <p class="qg-lead">${esc(t(variant === 'am' ? UI_COPY.s2AmLead : UI_COPY.s2Lead))}</p>
      <div class="qg-win-demo">
        ${winGroups.map(g => `<div class="qg-group qg-group-${g.kind}">
          <span class="qg-group-tag">${esc(t(UI_COPY.s2GroupLabels[g.kind]))}</span>
          <div class="qg-group-tiles">${g.tiles.map(id => tileHtml(id)).join('')}</div>
        </div>`).join('')}
      </div>
      <div class="qg-mini-lab">
        <h3>${esc(t(UI_COPY.s2TryTitle))}</h3>
        <div class="qg-lab-hand">${quizHand.map(id => tileHtml(id)).join('')}<span class="qg-slot${solved ? ' filled' : ''}">${solved ? tileHtml('p5') : '?'}</span></div>
        <div class="qg-lab-choices">
          ${['m2', 'p5', 's8'].map(id => tileBtn(id, 'data-guide-winpick', id, winQuizPick === id)).join('')}
        </div>
        ${winQuizPick ? `<div class="qg-feedback ${solved ? 'ok' : 'warn'}" role="status">${esc(t(solved ? UI_COPY.s2QuizOk : UI_COPY.s2QuizWrong))}</div>` : ''}
      </div>
    </section>`;
  }

  function renderSection3() {
    const hand14 = ['m2', 'm3', 'm4', 'p4', 'p5', 'p6', 's2', 's3', 's4', 'm7', 'm8', 'm9', 'p5', 'z4'];
    const solved = discardQuizPick === 'z4';
    return `<section class="qg-section" id="qg-turn">
      <div class="qg-sec-head"><span class="qg-num">03</span><h2>${esc(t(UI_COPY.s3Title))}</h2></div>
      <p class="qg-lead">${esc(t(UI_COPY.s3Lead))}</p>
      <div class="qg-turn-steps">
        ${UI_COPY.s3Steps.map(st => `<div class="qg-turn-card">
          <span class="qg-step-badge">${st.num}</span>
          <h3>${esc(t(st.title))}</h3>
          <p>${esc(t(st.desc))}</p>
        </div>`).join('')}
      </div>
      <div class="qg-mini-lab">
        <h3>${esc(t(UI_COPY.s3TryTitle))}</h3>
        <div class="qg-lab-hand qg-clickable-hand">
          ${hand14.map((id, idx) => tileBtn(id, 'data-guide-discard', id + ':' + idx, discardQuizPick === id && idx === 13 || (discardQuizPick === id && id !== 'p5'))).join('')}
        </div>
        ${discardQuizPick ? `<div class="qg-feedback ${solved ? 'ok' : 'warn'}" role="status">${esc(t(solved ? UI_COPY.s3QuizOk : UI_COPY.s3QuizWrong))}</div>` : ''}
      </div>
    </section>`;
  }

  function renderSection4() {
    const moveKeys = ['chow', 'pung', 'kong', 'win'];
    const cur = UI_COPY.s4Moves[activeMove] || UI_COPY.s4Moves.chow;
    return `<section class="qg-section" id="qg-moves">
      <div class="qg-sec-head"><span class="qg-num">04</span><h2>${esc(t(UI_COPY.s4Title))}</h2></div>
      <p class="qg-lead">${esc(t(UI_COPY.s4Lead))}</p>
      <div class="qg-move-tabs" role="tablist">
        ${moveKeys.map(k => `<button type="button" class="qg-move-tab${activeMove === k ? ' active' : ''}" data-guide-move="${k}" aria-pressed="${activeMove === k}">${esc(t(UI_COPY.s4Moves[k].name))}</button>`).join('')}
      </div>
      <div class="qg-move-stage">
        <div class="qg-move-who">${esc(t(cur.who))}</div>
        <div class="qg-move-visual">
          <div class="qg-move-box"><small>${esc(t(UI_COPY.s4DiscardLabel))}</small><div class="qg-move-tiles">${tileHtml(cur.discard, 'qg-highlight-tile')}</div></div>
          <span class="qg-arrow">+</span>
          <div class="qg-move-box"><small>${esc(t(UI_COPY.s4HandLabel))}</small><div class="qg-move-tiles">${cur.hand.map(id => tileHtml(id)).join('')}</div></div>
          <span class="qg-arrow">→</span>
          <div class="qg-move-box qg-move-result"><small>${esc(t(UI_COPY.s4ResultLabel))}</small><div class="qg-move-tiles">${cur.result.map(id => tileHtml(id)).join('')}</div></div>
        </div>
        <p class="qg-move-desc">${esc(t(cur.desc))}</p>
      </div>
      <div class="qg-priority">${esc(t(UI_COPY.s4Priority))}</div>
    </section>`;
  }

  function renderSection5() {
    const info = STYLE_CARDS[variant] || STYLE_CARDS.hk;
    return `<section class="qg-section" id="qg-style">
      <div class="qg-sec-head"><span class="qg-num">05</span><h2>${esc(t(UI_COPY.s5Title))}</h2></div>
      <div class="qg-style-head"><h3>${esc(t(info.headline))}</h3><p>${esc(t(info.summary))}</p></div>
      <div class="qg-tips-grid">
        ${info.tips.map(tip => `<article class="qg-tip-card">
          <h4>${esc(t(tip.name))}</h4>
          <p>${esc(t(tip.desc))}</p>
          <div class="qg-tip-tiles">${tip.tiles.map(id => tileHtml(id)).join('')}</div>
        </article>`).join('')}
      </div>
    </section>`;
  }

  function html() {
    return `<div class="workspace qg-page">
      <button type="button" class="back" data-home>${esc(t(UI_COPY.backHome))}</button>
      <div class="qg-hero">
        <div class="eyebrow">${esc(t(UI_COPY.eyebrow))}</div>
        <h1>${esc(t(UI_COPY.title))}</h1>
        <p class="sub">${esc(t(UI_COPY.subtitle))}</p>
        <div class="qg-mode-switcher" role="group" aria-label="Mahjong ruleset">
          ${MODES.map(m => `<button type="button" class="qg-mode-pill${variant === m.id ? ' active' : ''}" data-guide-variant="${m.id}" aria-pressed="${variant === m.id}"><strong>${esc(t(m.label))}</strong><small>${esc(t(m.tag))}</small></button>`).join('')}
        </div>
        <nav class="qg-toc" aria-label="Guide sections">
          ${UI_COPY.nav.map(n => `<a class="qg-toc-link" href="#${n.id}" data-guide-jump="${n.id}"><span>${n.num}</span>${esc(t(n.label))}</a>`).join('')}
        </nav>
      </div>
      ${renderSection1()}
      ${renderSection2()}
      ${renderSection3()}
      ${renderSection4()}
      ${renderSection5()}
      <section class="qg-cta-box">
        <h2>${esc(t(UI_COPY.ctaTitle))}</h2>
        <p>${esc(t(UI_COPY.ctaDesc))}</p>
        <div class="qg-cta-actions">
          <button type="button" class="btn qg-cta-primary" data-guide-play="${variant}">${esc(t(UI_COPY.ctaPlay))}</button>
          <button type="button" class="btn alt" data-guide-fans="${variant}">${esc(t(UI_COPY.ctaFans))}</button>
          <button type="button" class="btn alt" data-guide-course="${variant}">${esc(t(UI_COPY.ctaCourse))}</button>
        </div>
      </section>
    </div>`;
  }

  function dispatch(el) {
    const d = (el && el.dataset) || {};
    if (d.guideVariant && ['hk', 'sc', 'mcr', 'am'].includes(d.guideVariant)) {
      variant = d.guideVariant;
      if (variant === 'sc' && activeTile[0] === 'z') activeTile = 'm3';
      return 'local';
    }
    if (d.guideTile) {
      activeTile = d.guideTile;
      return 'local';
    }
    if (d.guideWinpick) {
      winQuizPick = d.guideWinpick;
      return 'local';
    }
    if (d.guideDiscard) {
      discardQuizPick = String(d.guideDiscard).split(':')[0];
      return 'local';
    }
    if (d.guideMove && UI_COPY.s4Moves[d.guideMove]) {
      activeMove = d.guideMove;
      return 'local';
    }
    if (d.guidePlay) return { action: 'play-coached', mode: d.guidePlay };
    if (d.guideFans) return { action: 'open-fans', mode: d.guideFans };
    if (d.guideCourse) return { action: 'open-course', mode: d.guideCourse };
    return false;
  }

  function enter(nextVariant) {
    if (['hk', 'sc', 'mcr', 'am'].includes(nextVariant)) variant = nextVariant;
    if (variant === 'sc' && activeTile[0] === 'z') activeTile = 'm3';
  }

  function setLang(next) {
    if (['zh', 'tw', 'en'].includes(next)) lang = next;
  }

  global.MahjongQuickGuideUI = {
    enter,
    setLang,
    html,
    dispatch,
    getVariant: () => variant
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.MahjongQuickGuideUI;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
