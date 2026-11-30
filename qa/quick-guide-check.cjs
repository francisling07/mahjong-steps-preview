'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

function bootApp(initialHash) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const store = new Map();
  const listeners = {};
  let appHtml = '';

  function mkElem(id) {
    return {
      id,
      value: 'zh',
      textContent: '',
      get innerHTML() { return id === 'app' ? appHtml : ''; },
      set innerHTML(v) { if (id === 'app') appHtml = v; },
      addEventListener(name, fn) { listeners[id + ':' + name] = fn; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      scrollIntoView() {}
    };
  }
  const nodes = {
    app: mkElem('app'),
    lang: mkElem('lang'),
    homeBtn: mkElem('homeBtn'),
    guideBtn: mkElem('guideBtn'),
    learnBtn: mkElem('learnBtn'),
    foot: mkElem('foot')
  };
  const document = {
    title: '',
    documentElement: { lang: 'zh-Hans' },
    querySelector(sel) {
      if (sel === '.brand') return mkElem('brand');
      if (sel.startsWith('#')) return nodes[sel.slice(1)] || null;
      return null;
    },
    getElementById() { return { scrollIntoView() {} }; }
  };
  const ctx = vm.createContext({
    window: null,
    document,
    location: { hash: initialHash || '' },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    console,
    Math,
    addEventListener() {},
    scrollTo() {}
  });
  ctx.window = ctx;
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(root, src), 'utf8'), ctx, { filename: src });
  }
  function click(dataset) {
    const el = {
      dataset,
      hasAttribute(k) { return k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset; },
      getAttribute() { return null; },
      focus() {}
    };
    listeners['app:click']({ target: { closest(sel) { return sel === 'button' ? el : null; } } });
    return appHtml;
  }
  return { ctx, nodes, listeners, click, getHtml: () => appHtml };
}

// 1. Homepage primary button enters 5-Minute Visual Guide; all 5 sections render
{
  const app = bootApp('#home');
  assert.ok(app.getHtml().includes('data-guide-enter'), 'Homepage hero must expose 5-minute guide primary CTA');
  let html = app.click({ guideEnter: '' });
  assert.ok(html.includes('id="qg-tiles"') && html.includes('id="qg-win"') && html.includes('id="qg-turn"') && html.includes('id="qg-moves"') && html.includes('id="qg-style"'),
    '5-minute guide must render all 5 visual sections');
  assert.ok(html.includes('data-guide-play="hk"'), 'Guide CTA must launch AI-coached first hand');

  // 2. Inline micro-interactions: tile inspector, winning hand puzzle, discard quiz, move simulator
  html = app.click({ guideTile: 'z5' });
  assert.ok(html.includes('红中') && html.includes('三元牌'), 'Clicking a tile updates the inline inspector');

  html = app.click({ guideWinpick: 'm2' });
  assert.ok(html.includes('qg-feedback warn'), 'Wrong tile in inline winning puzzle shows helpful hint');
  html = app.click({ guideWinpick: 'p5' });
  assert.ok(html.includes('qg-feedback ok') && html.includes('qg-slot filled'), 'Correct tile fills winning slot with celebration');

  html = app.click({ guideDiscard: 'z4:13' });
  assert.ok(html.includes('北风') && html.includes('qg-feedback ok'), 'Correct isolated discard triggers instant praise');

  html = app.click({ guideMove: 'pung' });
  assert.ok(html.includes('任意三家'), 'Move simulator switches to Pung explanation');

  // 3. Variant switching across all 4 rulesets
  for (const [v, marker] of [['sc', '定缺一门'], ['mcr', '8 分起和'], ['am', 'Charleston'], ['hk', '3 番起胡']]) {
    html = app.click({ guideVariant: v });
    assert.ok(html.includes(marker) && html.includes(`data-guide-play="${v}"`), `Variant ${v} must update section 05 & play CTA`);
  }

  // 4. English language audit: zero Chinese character leak
  app.nodes.lang.value = 'en';
  app.listeners['lang:change']();
  const enText = app.getHtml().replace(/<[^>]+>/g, ' ');
  assert.ok(enText.includes('Learn Mahjong in 5 minutes') && enText.includes('Play first hand with AI Coach'),
    'English 5-minute guide must render clean English headings and CTA');
  assert.ok(!/[\u4e00-\u9fff]/.test(enText.replace(/萬/g, '')),
    `English 5-minute guide must not leak Chinese text: ${enText.replace(/萬/g, '').match(/[\u4e00-\u9fff].{0,15}/)?.[0]}`);
  app.nodes.lang.value = 'zh';
  app.listeners['lang:change']();

  // 5. 1-click "Play first hand with AI Coach" launches live game in slow pace with AI Advice open
  html = app.click({ guidePlay: 'hk' });
  const fpState = app.ctx.MahjongFullPlayUI.getState();
  assert.ok(fpState && fpState.mode === 'hk' && fpState.phase === 'turn', 'AI-coached CTA must immediately start a live HK hand');
  assert.equal(app.ctx.MahjongFullPlayUI.getPace(), 'slow', 'AI-coached mode must use slow pace for beginners');
  assert.ok(html.includes('fp-advice') && html.includes('fp-eff-route'), 'AI-coached first hand must auto-open AI Advice panel with Target Route');

  // 6. Deep link #guide/sc opens Sichuan guide directly, and open-fans jumps straight to visual fan reference
  const scApp = bootApp('#guide/sc');
  assert.ok(scApp.getHtml().includes('定缺一门'), 'Deep link #guide/sc must preselect Sichuan');
  const scFansHtml = scApp.click({ guideFans: 'sc' });
  assert.ok(scFansHtml.includes('data-sc-reference-id='), 'Guide fan-reference button must open Sichuan visual pattern reference');
}

console.log('PASS 5-Minute Visual Guide: 5 sections, 4 rulesets, inline micro-interactions, zero English leaks & AI-coached first hand');
