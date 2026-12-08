/* Standalone Mahjong Wait & Discard Efficiency (Shanten / Ukeire) Calculator.
   100% reuses playground/efficiency.js + tile-art.js + tile-utils.js.
   Dual-loaded: browser global `MahjongWaitCalculatorTool` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Eff = isNode ? require('../playground/efficiency.js') : global.MahjongEfficiency;
  const Art = isNode ? require('../tile-art.js') : global.MahjongTileArt;
  const Utils = isNode ? require('../tile-utils.js') : global.MahjongUtils;

  const SUIT_ROWS = [
    { key: 'm', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
    { key: 'p', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
    { key: 's', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
    { key: 'z', tiles: ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'] }
  ];

  const PRESETS = [
    {
      id: 'wwyd-tenpai',
      tiles: ['m2', 'm3', 'm4', 'p2', 'p3', 'p4', 'p5', 'p5', 'p6', 'p7', 's4', 's5', 's6', 'z5'],
      label: { zh: '示例 1：14 张经典何切', tw: '示例 1：14 張經典何切', en: 'Example 1: 14-Tile WWYD' }
    },
    {
      id: 'multi-wait',
      tiles: ['m2', 'm2', 'm2', 'm3', 'm4', 'm5', 'm6', 'p3', 'p4', 'p5', 's6', 's7', 's8'],
      label: { zh: '示例 2：13 张五面听牌', tw: '示例 2：13 張五面聽牌', en: 'Example 2: 13-Tile 5-Way Wait' }
    },
    {
      id: 'one-shanten',
      tiles: ['m2', 'm3', 'm4', 'm6', 'm7', 'p3', 'p4', 'p5', 'p8', 'p8', 's2', 's3', 's7', 'z6'],
      label: { zh: '示例 3：14 张 1 向听效率', tw: '示例 3：14 張 1 向聽效率', en: 'Example 3: 14-Tile 1-Shanten' }
    }
  ];

  const COPY = {
    zh: {
      presetsLbl: '经典示例：',
      clear: '清空手牌',
      sevenPairs: '计入七对子',
      orphans: '计入十三幺',
      suits: { m: '万子', p: '筒子', s: '条子', z: '风与箭' },
      handTitle: '当前手牌（点击任意牌移出）',
      emptyHand: '请点击下方牌面板加入手牌，或点上方示例一键体验',
      mode13: '13 张 · 听牌与进张模式',
      mode14: '14 张 · 何切推荐模式',
      modeNeed: n => `已选 ${n} 张（还差 ${13 - n} 张到听牌模式 / ${14 - n} 张到何切模式）`,
      hint: '支持 13 张（查所有听牌与进张）或 14 张（自动对比 Top 5 推荐切牌）；每种牌最多 4 张。',
      shantenWin: '已成胡牌型！',
      shantenTenpai: '0 向听 · 已听牌',
      shantenN: n => `${n} 向听`,
      res13Title: '13 张听牌与有效进张结果',
      res13Waits: (kinds, total) => `共 ${kinds} 种有效牌 · 理论余 ${total} 张`,
      res13Zero: '当前没有能推进向听的有效进张（可能已被手牌占满 4 张）。',
      res14Title: '14 张何切推荐（Top 5 牌效对比）',
      res14AlreadyWin: '这 14 张已经构成完整胡牌结构！下方仍列出继续换牌时的 Top 5 切牌参考：',
      cutPrefix: '切 ',
      bestTag: '最佳',
      drawsUnit: '张进张',
      remLabel: n => `余 ${n} 张`,
      moreDraws: n => `+${n} 种`,
      needTitle: '继续选牌即可自动计算',
      needDesc: n => `当前已选 ${n} 张牌。再选 ${13 - n} 张即可查看全部听牌与向听数，选满 14 张自动开启 Top 5 何切牌效对比。`,
      clickCutHint: '点击左侧切牌可直接模拟打出并切换为 13 张听牌视图。'
    },
    tw: {
      presetsLbl: '經典示例：',
      clear: '清空手牌',
      sevenPairs: '計入七對子',
      orphans: '計入十三么',
      suits: { m: '萬子', p: '筒子', s: '索子', z: '風與箭' },
      handTitle: '目前手牌（點擊任意牌移出）',
      emptyHand: '請點擊下方牌面板加入手牌，或點上方示例一鍵體驗',
      mode13: '13 張 · 聽牌與進張模式',
      mode14: '14 張 · 何切推薦模式',
      modeNeed: n => `已選 ${n} 張（還差 ${13 - n} 張到聽牌模式 / ${14 - n} 張到何切模式）`,
      hint: '支援 13 張（查所有聽牌與進張）或 14 張（自動對比 Top 5 推薦切牌）；每種牌最多 4 張。',
      shantenWin: '已成胡牌型！',
      shantenTenpai: '0 向聽 · 已聽牌',
      shantenN: n => `${n} 向聽`,
      res13Title: '13 張聽牌與有效進張結果',
      res13Waits: (kinds, total) => `共 ${kinds} 種有效牌 · 理論餘 ${total} 張`,
      res13Zero: '目前沒有能推進向聽的有效進張（可能已被手牌佔滿 4 張）。',
      res14Title: '14 張何切推薦（Top 5 牌效對比）',
      res14AlreadyWin: '這 14 張已經構成完整胡牌結構！下方仍列出繼續換牌時的 Top 5 切牌參考：',
      cutPrefix: '切 ',
      bestTag: '最佳',
      drawsUnit: '張進張',
      remLabel: n => `餘 ${n} 張`,
      moreDraws: n => `+${n} 種`,
      needTitle: '繼續選牌即可自動計算',
      needDesc: n => `目前已選 ${n} 張牌。再選 ${13 - n} 張即可查看全部聽牌與向聽數，選滿 14 張自動開啟 Top 5 何切牌效對比。`,
      clickCutHint: '點擊左側切牌可直接模擬打出並切換為 13 張聽牌視圖。'
    },
    en: {
      presetsLbl: 'Examples:',
      clear: 'Clear',
      sevenPairs: 'Include Seven Pairs',
      orphans: 'Include Thirteen Orphans',
      suits: { m: 'Craks (m)', p: 'Dots (p)', s: 'Bams (s)', z: 'Honours' },
      handTitle: 'Your Hand (click any tile to remove)',
      emptyHand: 'Click tiles below to build your hand, or load a preset example above',
      mode13: '13 Tiles · Wait & Tenpai Mode',
      mode14: '14 Tiles · WWYD Discard Mode',
      modeNeed: n => `${n} tiles selected (add ${13 - n} for Waits or ${14 - n} for WWYD)`,
      hint: 'Enter 13 tiles to see every wait & shanten, or 14 tiles to compare Top 5 optimal discards (max 4 copies per tile).',
      shantenWin: 'Complete Winning Hand!',
      shantenTenpai: '0-Shanten · Tenpai (Ready)',
      shantenN: n => `${n}-Shanten`,
      res13Title: '13-Tile Waits & Ukeire Analysis',
      res13Waits: (kinds, total) => `${kinds} tile types · ${total} live draws`,
      res13Zero: 'No improving draws remain (all copies may already be in hand).',
      res14Title: '14-Tile Best Discards (Top 5 Ukeire)',
      res14AlreadyWin: 'These 14 tiles already form a complete winning hand! Below are the Top 5 pivot discards if you continue:',
      cutPrefix: 'Cut ',
      bestTag: 'Best',
      drawsUnit: 'draws',
      remLabel: n => `${n} left`,
      moreDraws: n => `+${n} more`,
      needTitle: 'Select tiles to calculate',
      needDesc: n => `${n} tiles selected so far. Pick ${13 - n} more for 13-tile Wait/Tenpai analysis, or ${14 - n} more for 14-tile Top 5 WWYD comparison.`,
      clickCutHint: 'Tip: click any discard on the left to simulate cutting it into 13-tile wait view.'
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

  function evaluateHand(tiles, opts) {
    const clean = sortTiles((tiles || []).filter(t => Eff.TILE_TO_IDX[t] !== undefined));
    const effOpts = {
      allowSevenPairs: opts?.allowSevenPairs !== false,
      allowOrphans: opts?.allowOrphans !== false,
      allowHonors: true
    };
    const vis = new Int8Array(34);
    if (clean.length === 13) {
      const c34 = Eff.to34(clean);
      const uk = Eff.calculateUkeire(c34, 0, vis, effOpts);
      return { mode: '13', tiles: clean, shanten: uk.shanten, ukeire: uk.ukeire, waits: uk.tiles };
    }
    if (clean.length === 14) {
      const c34 = Eff.to34(clean);
      const currentShanten = Eff.calculateShanten(c34, 0, effOpts);
      const ranked = Eff.rankDiscards(clean, 0, vis, effOpts);
      return {
        mode: '14',
        tiles: clean,
        isComplete: currentShanten === -1,
        currentShanten,
        top5: ranked.slice(0, 5),
        allRanked: ranked
      };
    }
    return { mode: 'incomplete', tiles: clean, count: clean.length };
  }

  function mount(rootEl) {
    if (!rootEl) return null;
    const lang = COPY[rootEl.dataset.lang] ? rootEl.dataset.lang : 'zh';
    const state = {
      lang,
      tiles: sortTiles(PRESETS[0].tiles),
      activePreset: PRESETS[0].id,
      allowSevenPairs: true,
      allowOrphans: true
    };

    function countMap() {
      const m = Object.create(null);
      for (const t of state.tiles) m[t] = (m[t] || 0) + 1;
      return m;
    }

    function shantenLabel(c, sh) {
      if (sh <= -1) return c.shantenWin;
      if (sh === 0) return c.shantenTenpai;
      return c.shantenN(sh);
    }

    function renderResult(c, res) {
      if (res.mode === 'incomplete') {
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.needTitle}</h2>
            <span class="mj-tool-badge warn">${res.count} / 14</span>
          </div>
          <p style="margin:0;color:#4a5d48;font-size:14px;line-height:1.6">${c.needDesc(res.count)}</p>
        </div>`;
      }
      if (res.mode === '13') {
        const badgeCls = res.shanten === 0 ? 'ok' : 'warn';
        const waitsHtml = res.waits.length
          ? `<div class="mj-waits-grid">${res.waits.map(w => `<div class="mj-wait-pill">
              ${tileSvg(w.tile, lang)}
              <div><strong>${tileName(w.tile, lang)}</strong><small>${c.remLabel(w.remaining)}</small></div>
            </div>`).join('')}</div>`
          : `<p style="margin:8px 0 0;color:#7a4b14;font-size:13.5px">${c.res13Zero}</p>`;
        return `<div class="mj-tool-result">
          <div class="mj-tool-res-head">
            <h2 class="mj-tool-res-title">${c.res13Title}</h2>
            <span class="mj-tool-badge ${badgeCls}">${shantenLabel(c, res.shanten)} · ${c.res13Waits(res.waits.length, res.ukeire)}</span>
          </div>
          ${waitsHtml}
        </div>`;
      }
      // 14-tile WWYD mode
      const best = res.top5[0];
      const badgeCls = res.isComplete ? 'gold' : (best && best.shanten === 0 ? 'ok' : 'warn');
      const badgeText = res.isComplete
        ? c.shantenWin
        : (best ? `${c.bestTag}: ${c.cutPrefix}${tileName(best.tile, lang)} → ${shantenLabel(c, best.shanten)} (${best.ukeire} ${c.drawsUnit})` : '');
      const rowsHtml = res.top5.map((item, idx) => {
        const shown = item.ukeireTiles.slice(0, 8);
        const extra = item.ukeireTiles.length - shown.length;
        return `<div class="mj-wwyd-row${idx === 0 ? ' is-best' : ''}">
          <span class="mj-wwyd-rank">${idx + 1}</span>
          <button type="button" class="mj-wwyd-cut" data-tool-cut="${item.tile}" title="${c.cutPrefix}${tileName(item.tile, lang)}">
            ${tileSvg(item.tile, lang)}
            <span>${c.cutPrefix}${tileName(item.tile, lang)}</span>
          </button>
          <div class="mj-wwyd-sh">${shantenLabel(c, item.shanten)}</div>
          <div class="mj-wwyd-draws">
            ${shown.map(w => `<span class="mj-mini-draw" title="${tileName(w.tile, lang)} (${c.remLabel(w.remaining)})">${tileSvg(w.tile, lang)}<em>×${w.remaining}</em></span>`).join('')}
            ${extra > 0 ? `<span class="mj-mini-draw"><em>${c.moreDraws(extra)}</em></span>` : ''}
          </div>
          <div class="mj-wwyd-total">${item.ukeire}<small>${c.drawsUnit}</small></div>
        </div>`;
      }).join('');
      return `<div class="mj-tool-result">
        <div class="mj-tool-res-head">
          <h2 class="mj-tool-res-title">${c.res14Title}</h2>
          <span class="mj-tool-badge ${badgeCls}">${badgeText}</span>
        </div>
        ${res.isComplete ? `<p style="margin:0 0 12px;color:#1f5829;font-weight:700;font-size:13.5px">${c.res14AlreadyWin}</p>` : ''}
        <div class="mj-wwyd-list">${rowsHtml}</div>
        <p class="mj-hk-note">${c.clickCutHint}</p>
      </div>`;
    }

    function render() {
      const c = COPY[state.lang];
      const counts = countMap();
      const res = evaluateHand(state.tiles, {
        allowSevenPairs: state.allowSevenPairs,
        allowOrphans: state.allowOrphans
      });
      const n = state.tiles.length;
      const statusText = n === 13 ? c.mode13 : n === 14 ? c.mode14 : c.modeNeed(n);
      const isReady = n === 13 || n === 14;

      rootEl.innerHTML = `<div class="mj-tool-wrap">
        <div class="mj-tool-bar">
          <div class="mj-tool-presets">
            <span>${c.presetsLbl}</span>
            ${PRESETS.map(p => `<button type="button" class="mj-tool-chip${state.activePreset === p.id ? ' active' : ''}" data-tool-preset="${p.id}">${p.label[lang]}</button>`).join('')}
            <button type="button" class="mj-tool-chip danger" data-tool-clear>${c.clear}</button>
          </div>
          <div class="mj-tool-toggles">
            <label><input type="checkbox" data-tool-opt="allowSevenPairs"${state.allowSevenPairs ? ' checked' : ''}>${c.sevenPairs}</label>
            <label><input type="checkbox" data-tool-opt="allowOrphans"${state.allowOrphans ? ' checked' : ''}>${c.orphans}</label>
          </div>
        </div>

        <div class="mj-tool-rack-box">
          <div class="mj-tool-rack-head">
            <strong>${c.handTitle}</strong>
            <span class="mj-tool-rack-status${isReady ? ' is-ready' : ''}">${statusText}</span>
          </div>
          <div class="mj-tool-hand">
            ${n ? state.tiles.map((t, i) => `<button type="button" class="mj-tool-hand-tile" data-tool-remove="${i}" aria-label="${tileName(t, lang)}">${tileSvg(t, lang)}</button>`).join('') : `<div class="mj-tool-hand-empty">${c.emptyHand}</div>`}
          </div>
          <p class="mj-tool-rack-hint">${c.hint}</p>
        </div>

        ${renderResult(c, res)}

        <div class="mj-tool-picker" aria-label="Tile picker">
          ${SUIT_ROWS.map(row => `<div class="mj-tool-picker-row">
            <span class="mj-tool-suit-lbl">${c.suits[row.key]}</span>
            <div class="mj-tool-picker-tiles">
              ${row.tiles.map(id => {
                const used = counts[id] || 0;
                const disabled = used >= 4 || n >= 14;
                return `<button type="button" class="mj-pick-btn" data-tool-add="${id}"${disabled ? ' disabled' : ''} title="${tileName(id, lang)}">${tileSvg(id, lang)}${used ? `<span class="mj-pick-cnt">${used}</span>` : ''}</button>`;
              }).join('')}
            </div>
          </div>`).join('')}
        </div>
      </div>`;
    }

    rootEl.addEventListener('click', e => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
      if (!btn) return;
      if (btn.dataset.toolPreset) {
        const p = PRESETS.find(x => x.id === btn.dataset.toolPreset);
        if (p) {
          state.tiles = sortTiles(p.tiles);
          state.activePreset = p.id;
          render();
        }
        return;
      }
      if ('toolClear' in btn.dataset) {
        state.tiles = [];
        state.activePreset = null;
        render();
        return;
      }
      if (btn.dataset.toolAdd) {
        const id = btn.dataset.toolAdd;
        const used = state.tiles.filter(t => t === id).length;
        if (used < 4 && state.tiles.length < 14) {
          state.tiles = sortTiles(state.tiles.concat(id));
          state.activePreset = null;
          render();
        }
        return;
      }
      if (btn.dataset.toolRemove !== undefined) {
        const idx = Number(btn.dataset.toolRemove);
        if (idx >= 0 && idx < state.tiles.length) {
          state.tiles.splice(idx, 1);
          state.activePreset = null;
          render();
        }
        return;
      }
      if (btn.dataset.toolCut) {
        const pos = state.tiles.indexOf(btn.dataset.toolCut);
        if (pos >= 0) {
          state.tiles.splice(pos, 1);
          state.activePreset = null;
          render();
        }
      }
    });

    rootEl.addEventListener('change', e => {
      const opt = e.target && e.target.dataset ? e.target.dataset.toolOpt : null;
      if (opt === 'allowSevenPairs' || opt === 'allowOrphans') {
        state[opt] = !!e.target.checked;
        render();
      }
    });

    render();
    return { state, render, evaluate: () => evaluateHand(state.tiles, state) };
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const boot = () => {
      const el = document.querySelector('#toolRoot[data-tool="wait"]');
      if (el) mount(el);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  const api = { PRESETS, evaluateHand, mount };
  global.MahjongWaitCalculatorTool = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
