/* Mahjong Steps Vault UI: Free Blind-Box Theme Gacha + R/SR/SSR Pattern Flashcard Album. */
(function (global) {
  'use strict';

  const Vault = global.MahjongVault;
  const Art = global.MahjongTileArt;
  const Sound = global.MahjongSound || null;
  const Utils = global.MahjongUtils || null;
  if (!Vault || !Art) {
    global.MahjongVaultUI = null;
    return;
  }

  let lang = 'zh';
  let tab = 'box'; // 'box' | 'cards'
  let cardFilter = 'all'; // 'all' | 'SSR' | 'SR' | 'R' | 'owned'
  let lastPull = null;

  const L = (zh, tw, en) => ({ zh, tw, en });
  const t = obj => (obj ? (obj[lang] || obj.zh || '') : '');
  const esc = Utils
    ? Utils.esc
    : s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const COPY = {
    backHome: L('← 返回首页', '← 返回首頁', '← Back to home'),
    eyebrow: L('MAHJONG VAULT · COLLECTION & BLIND BOX', 'MAHJONG VAULT · COLLECTION & BLIND BOX', 'MAHJONG VAULT · COLLECTION & BLIND BOX'),
    title: L('雀步藏宝阁 · 盲盒与闪卡', '雀步藏寶閣 · 盲盒與閃卡', 'Mahjong Vault · Blind Box & Cards'),
    sub: L('纯免费玩牌解锁：打牌胡出稀有番种点亮 SSR 闪卡，攒星火抽牌桌桌布与牌背盲盒。', '純免費玩牌解鎖：打牌胡出稀有番種點亮 SSR 閃卡，攢星火抽牌桌桌布與牌背盲盒。', '100% free play-to-earn: unlock holographic SSR winning-hand cards at the table and open blind boxes for custom table felts and tile backs.'),
    tickets: L('盲盒券', '盲盒券', 'Tickets'),
    stars: L('星火进度', '星火進度', 'Stars'),
    starsHint: L('满 100 星自动换 +1 券', '滿 100 星自動換 +1 券', '100 stars = +1 ticket'),
    pityHint: L('再抽 {n} 次必出未拥有 SR/SSR', '再抽 {n} 次必出未擁有 SR/SSR', '{n} pull(s) to guaranteed SR/SSR'),
    pityReady: L('下一抽必出未拥有 SR / SSR！', '下一抽必出未擁有 SR / SSR！', 'Next pull guarantees an unowned SR / SSR!'),
    allHighOwned: L('全部 SR / SSR 主题已集齐！', '全部 SR / SSR 主題已集齊！', 'All SR / SSR themes collected!'),
    tabBox: L('免费桌布盲盒机', '免費桌布盲盒機', 'Theme Blind Box'),
    tabCards: L('番种闪卡图鉴', '番種閃卡圖鑑', 'SSR Pattern Cards'),
    boxTitle: L('牌桌皮肤神秘盲盒', '牌桌皮膚神秘盲盒', 'Mystery Table-Theme Blind Box'),
    boxRates: L('概率公开：R 52% · SR 34% · SSR 14% · 每 5 抽保底出未拥有 SR/SSR · 重复自动返还 50–80 星', '概率公開：R 52% · SR 34% · SSR 14% · 每 5 抽保底出未擁有 SR/SSR · 重複自動返還 50–80 星', 'Drop rates: R 52% · SR 34% · SSR 14% · Guaranteed unowned SR/SSR within 5 pulls · Duplicates refund 50–80 stars'),
    openOne: L('拆开 1 个盲盒（消耗 1 券）', '拆開 1 個盲盒（消耗 1 券）', 'Open 1 Blind Box (1 Ticket)'),
    noTicketCta: L('盲盒券不足 · 去打一局赚星火 →', '盲盒券不足 · 去打一局賺星火 →', 'No tickets left · Play a hand to earn →'),
    newBadge: L('NEW · 新解锁并已装备！', 'NEW · 新解鎖並已裝備！', 'NEW · Unlocked & Equipped!'),
    pityBadge: L('保底触发', '保底觸發', 'Pity Hit'),
    dupNote: L('已拥有该皮肤 · 自动返还 +{s} 星火', '已擁有該皮膚 · 自動返還 +{s} 星火', 'Duplicate theme · Refunded +{s} stars'),
    dupConvert: L('（已满 100 星自动兑换 +{t} 盲盒券！）', '（已滿 100 星自動兌換 +{t} 盲盒券！）', ' (auto-converted +{t} ticket!)'),
    tryNow: L('带着新桌布去打牌 →', '帶著新桌布去打牌 →', 'Play with this table →'),
    themesTitle: L('我的牌桌主题皮肤', '我的牌桌主題皮膚', 'Table Felt & Tile-Back Themes'),
    equipped: L('当前装备 ✓', '當前裝備 ✓', 'Equipped ✓'),
    equipBtn: L('换上此皮肤', '換上此皮膚', 'Equip theme'),
    lockedTheme: L('盲盒限定 · 待抽取', '盲盒限定 · 待抽取', 'Blind-box exclusive'),
    earnTitle: L('怎么免费获得盲盒券？', '怎麼免費獲得盲盒券？', 'How to earn free tickets'),
    earnItems: [
      L('新玩家进站即赠 1 张体验券；完成 5 分钟入门开局再赠 1 张', '新玩家進站即贈 1 張體驗券；完成 5 分鐘入門開局再贈 1 張', '1 free welcome ticket + 1 bonus ticket when launching from the 5-Min Guide'),
      L('每日首局完赛即送 +60 星火（无论输赢）', '每日首局完賽即送 +60 星火（無論輸贏）', 'Daily first completed hand awards +60 stars (win or draw)'),
      L('牌桌每次胡牌 +60~90 星火，首次点亮新闪卡额外 +30 星火', '牌桌每次胡牌 +60~90 星火，首次點亮新閃卡額外 +30 星火', 'Every table win grants +60–90 stars; new card unlocks add +30 stars'),
      L('胡出 SSR 级传奇牌型（清一色 / 十番 / 十三幺等）直接爆 +1 盲盒券！', '胡出 SSR 級傳奇牌型（清一色 / 十番 / 十三么等）直接爆 +1 盲盒券！', 'Winning an SSR hand (Full Flush, 10-Faan, Thirteen Orphans, etc.) drops +1 instant ticket!')
    ],
    filters: [
      { id: 'all', label: L('全部', '全部', 'All') },
      { id: 'SSR', label: L('SSR 金卡', 'SSR 金卡', 'SSR Gold') },
      { id: 'SR', label: L('SR 紫卡', 'SR 紫卡', 'SR Holo') },
      { id: 'R', label: L('R 蓝卡', 'R 藍卡', 'R Rare') },
      { id: 'owned', label: L('已点亮', '已點亮', 'Unlocked') }
    ],
    unlockedTimes: L('已达成 ×{n}', '已達成 ×{n}', 'Won ×{n}'),
    lockedCard: L('未解锁 · 待牌桌胡出', '未解鎖 · 待牌桌胡出', 'Locked · Win at the table'),
    emptyOwned: L('还没有点亮闪卡，去牌桌胡出第一局就能立刻点亮你的首批藏卡！', '還沒有點亮閃卡，去牌桌胡出第一局就能立刻點亮你的首批藏卡！', 'No flashcards unlocked yet — win your first hand at the table to light up your collection!'),
    goPlay: L('去牌桌打牌点亮闪卡 →', '去牌桌打牌點亮閃卡 →', 'Play a hand to unlock cards →')
  };

  function tileHtml(id) {
    return `<span class="tile" aria-hidden="true">${Art.svg(id)}</span>`;
  }

  function renderBlindBoxTab(snap) {
    const unownedHighCount = Vault.THEMES.filter(x => (x.rarity === 'SR' || x.rarity === 'SSR') && !snap.ownedThemes.includes(x.id)).length;
    const pullsLeft = Math.max(0, snap.pityThreshold - snap.pity);
    const pityLine = unownedHighCount === 0
      ? t(COPY.allHighOwned)
      : pullsLeft === 0
        ? t(COPY.pityReady)
        : t(COPY.pityHint).replace('{n}', String(pullsLeft + 1));

    let revealHtml = '';
    if (lastPull && lastPull.ok) {
      const th = lastPull.theme;
      const dupLine = !lastPull.isNew
        ? t(COPY.dupNote).replace('{s}', String(lastPull.duplicateStars))
          + (lastPull.convertedTickets ? t(COPY.dupConvert).replace('{t}', String(lastPull.convertedTickets)) : '')
        : '';
      revealHtml = `<div class="vt-reveal vt-rarity-${th.rarity.toLowerCase()}" role="status">
        <div class="vt-reveal-head">
          <span class="vt-rarity-pill vt-r-${th.rarity.toLowerCase()}">${th.rarity}</span>
          ${lastPull.isNew ? `<span class="vt-new-pill">${esc(t(COPY.newBadge))}</span>` : ''}
          ${lastPull.pityTriggered ? `<span class="vt-pity-pill">${esc(t(COPY.pityBadge))}</span>` : ''}
        </div>
        <div class="vt-reveal-body">
          <div class="vt-theme-preview" style="background:radial-gradient(circle at 30% 25%,${th.swatch[0]},${th.swatch[1]});border-color:${th.swatch[2]}">
            <span class="vt-preview-back" style="background:${th.swatch[2]}"></span>
            <span class="vt-preview-back" style="background:${th.swatch[2]}"></span>
          </div>
          <div>
            <h3>${esc(t(th.name))}</h3>
            <p>${esc(t(th.desc))}</p>
            ${dupLine ? `<small class="vt-dup-note">${esc(dupLine)}</small>` : ''}
            <button type="button" class="btn vt-try-btn" data-vault-play>${esc(t(COPY.tryNow))}</button>
          </div>
        </div>
      </div>`;
    }

    return `<section class="vt-box-stage">
      <div class="vt-box-card">
        <div class="vt-crate" aria-hidden="true">
          <span class="vt-crate-ribbon"></span>
          <span class="vt-crate-seal">雀</span>
        </div>
        <div class="vt-box-info">
          <h2>${esc(t(COPY.boxTitle))}</h2>
          <p class="vt-rates">${esc(t(COPY.boxRates))}</p>
          <p class="vt-pity-line">${esc(pityLine)}</p>
          <div class="vt-box-actions">
            ${snap.tickets > 0
              ? `<button type="button" class="btn vt-open-btn" data-vault-open>${esc(t(COPY.openOne))}</button>`
              : `<button type="button" class="btn alt" data-vault-play>${esc(t(COPY.noTicketCta))}</button>`}
          </div>
        </div>
      </div>
      ${revealHtml}
    </section>

    <section class="vt-themes-sec">
      <h3>${esc(t(COPY.themesTitle))} (${snap.ownedThemes.length} / ${snap.totalThemeCount})</h3>
      <div class="vt-theme-grid">
        ${Vault.THEMES.map(th => {
          const owned = snap.ownedThemes.includes(th.id);
          const equipped = snap.equippedTheme === th.id;
          return `<article class="vt-theme-card vt-rarity-${th.rarity.toLowerCase()}${owned ? ' owned' : ' locked'}${equipped ? ' equipped' : ''}">
            <div class="vt-theme-swatch" style="background:radial-gradient(circle at 30% 25%,${th.swatch[0]},${th.swatch[1]});border-color:${th.swatch[2]}">
              <span class="vt-rarity-pill vt-r-${th.rarity.toLowerCase()}">${th.rarity}</span>
              <span class="vt-swatch-tiles"><i style="background:${th.swatch[2]}"></i><i style="background:${th.swatch[2]}"></i></span>
            </div>
            <div class="vt-theme-meta">
              <h4>${esc(t(th.name))}</h4>
              <p>${esc(t(th.desc))}</p>
              ${equipped
                ? `<span class="vt-equipped-tag">${esc(t(COPY.equipped))}</span>`
                : owned
                  ? `<button type="button" class="btn alt vt-equip-btn" data-vault-equip="${th.id}">${esc(t(COPY.equipBtn))}</button>`
                  : `<span class="vt-locked-tag">${esc(t(COPY.lockedTheme))}</span>`}
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>

    <section class="vt-earn-sec">
      <h3>${esc(t(COPY.earnTitle))}</h3>
      <ul>${COPY.earnItems.map(item => `<li>${esc(t(item))}</li>`).join('')}</ul>
    </section>`;
  }

  function renderCardsTab(snap) {
    const filtered = Vault.CARDS.filter(card => {
      if (cardFilter === 'owned') return !!snap.cards[card.id];
      if (cardFilter === 'SSR' || cardFilter === 'SR' || cardFilter === 'R') return card.rarity === cardFilter;
      return true;
    });

    return `<section class="vt-cards-sec">
      <div class="vt-filters" role="group">
        ${COPY.filters.map(f => `<button type="button" class="vt-filter${cardFilter === f.id ? ' active' : ''}" data-vault-filter="${f.id}" aria-pressed="${cardFilter === f.id}">${esc(t(f.label))}</button>`).join('')}
      </div>
      ${filtered.length === 0
        ? `<div class="vt-empty"><p>${esc(t(COPY.emptyOwned))}</p><button type="button" class="btn" data-vault-play>${esc(t(COPY.goPlay))}</button></div>`
        : `<div class="vt-card-grid">
            ${filtered.map(card => {
              const rec = snap.cards[card.id];
              const unlocked = !!rec;
              return `<article class="vt-foil-card vt-rarity-${card.rarity.toLowerCase()}${unlocked ? ' unlocked' : ' locked'}" data-vault-card="${card.id}">
                <div class="vt-card-top">
                  <span class="vt-rarity-pill vt-r-${card.rarity.toLowerCase()}">${card.rarity}</span>
                  <span class="vt-card-status">${esc(unlocked ? t(COPY.unlockedTimes).replace('{n}', String(rec.count)) : t(COPY.lockedCard))}</span>
                </div>
                <h4>${esc(t(card.title))}</h4>
                <p>${esc(t(card.hint))}</p>
                <div class="vt-card-tiles${unlocked ? '' : ' veiled'}">
                  ${card.tiles.map(tileHtml).join('')}
                </div>
              </article>`;
            }).join('')}
          </div>`}
    </section>`;
  }

  function html() {
    const snap = Vault.getSnapshot();
    const starPct = Math.min(100, Math.round((snap.stars / snap.starsPerTicket) * 100));
    return `<div class="workspace vt-page">
      <button type="button" class="back" data-home>${esc(t(COPY.backHome))}</button>
      <div class="vt-head">
        <div class="eyebrow">${esc(t(COPY.eyebrow))}</div>
        <h1>${esc(t(COPY.title))}</h1>
        <p class="sub">${esc(t(COPY.sub))}</p>
      </div>
      <div class="vt-stats-bar">
        <div class="vt-stat-pill vt-stat-tickets"><span>${esc(t(COPY.tickets))}</span><strong>${snap.tickets}</strong></div>
        <div class="vt-stat-pill vt-stat-stars">
          <div class="vt-star-row"><span>${esc(t(COPY.stars))}</span><b>${snap.stars} / ${snap.starsPerTicket}</b></div>
          <div class="vt-star-bar"><i style="width:${starPct}%"></i></div>
          <small>${esc(t(COPY.starsHint))}</small>
        </div>
        <div class="vt-stat-pill"><span>${esc(t(COPY.tabCards))}</span><strong>${snap.unlockedCardCount} / ${snap.totalCardCount}</strong></div>
        <div class="vt-stat-pill"><span>${esc(t(COPY.themesTitle))}</span><strong>${snap.ownedThemes.length} / ${snap.totalThemeCount}</strong></div>
      </div>
      <div class="vt-tabs" role="tablist">
        <button type="button" class="vt-tab${tab === 'box' ? ' active' : ''}" data-vault-tab="box" aria-pressed="${tab === 'box'}">${esc(t(COPY.tabBox))}</button>
        <button type="button" class="vt-tab${tab === 'cards' ? ' active' : ''}" data-vault-tab="cards" aria-pressed="${tab === 'cards'}">${esc(t(COPY.tabCards))} (${snap.unlockedCardCount}/${snap.totalCardCount})</button>
      </div>
      ${tab === 'box' ? renderBlindBoxTab(snap) : renderCardsTab(snap)}
    </div>`;
  }

  function dispatch(el) {
    const d = (el && el.dataset) || {};
    if (d.vaultTab === 'box' || d.vaultTab === 'cards') {
      tab = d.vaultTab;
      return 'local';
    }
    if (d.vaultFilter) {
      cardFilter = d.vaultFilter;
      return 'local';
    }
    if (d.vaultOpen !== undefined) {
      lastPull = Vault.openBlindBox();
      if (lastPull.ok && Sound) {
        Sound.play(lastPull.theme.rarity === 'SSR' ? 'ssr' : 'unbox');
      }
      return 'local';
    }
    if (d.vaultEquip) {
      if (Vault.equipTheme(d.vaultEquip) && Sound) Sound.play('select');
      return 'local';
    }
    if (d.vaultPlay !== undefined) return 'play';
    return false;
  }

  function enter(initialTab) {
    if (initialTab === 'box' || initialTab === 'cards') tab = initialTab;
  }

  function setLang(next) {
    if (['zh', 'tw', 'en'].includes(next)) lang = next;
  }

  global.MahjongVaultUI = {
    enter,
    setLang,
    html,
    dispatch
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
