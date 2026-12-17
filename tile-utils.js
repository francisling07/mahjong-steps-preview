/* Shared trilingual tile utilities, escaping, sorting and safe storage helpers.
   Dual-loaded: browser global `MahjongUtils` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  const SUIT_NAMES = {
    default: {
      m: ['万', '萬', 'characters'],
      p: ['筒', '筒', 'dots'],
      s: ['条', '條', 'bamboo']
    },
    short: {
      m: ['万', '萬', 'Craks'],
      p: ['筒', '筒', 'Dots'],
      s: ['条', '索', 'Bams']
    }
  };

  const HONOR_NAMES = {
    default: {
      zh: ['东风', '南风', '西风', '北风', '红中', '发财', '白板'],
      tw: ['東風', '南風', '西風', '北風', '紅中', '發財', '白板'],
      en: ['East', 'South', 'West', 'North', 'Red dragon', 'Green dragon', 'White dragon']
    },
    short: {
      zh: ['东', '南', '西', '北', '中', '发', '白'],
      tw: ['東', '南', '西', '北', '中', '發', '白'],
      en: ['East', 'South', 'West', 'North', 'Red', 'Green', 'White']
    }
  };

  const FLOWER_NAMES = {
    zh: ['春', '夏', '秋', '冬', '梅', '兰', '菊', '竹'],
    tw: ['春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹'],
    en: ['Spring', 'Summer', 'Autumn', 'Winter', 'Plum', 'Orchid', 'Chrysanthemum', 'Bamboo']
  };

  const SUIT_ORDER = { m: 0, p: 1, s: 2, z: 3, f: 4, j: 5 };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function local(value, lang) {
    if (value && typeof value === 'object') {
      return value[lang] || value.zh || value.en || '';
    }
    return value ?? '';
  }

  function langIndex(lang) {
    return lang === 'en' ? 2 : lang === 'tw' ? 1 : 0;
  }

  function tileName(id, lang, style) {
    if (typeof id !== 'string' || !id) return '';
    const l = lang === 'en' || lang === 'tw' ? lang : 'zh';
    const variant = style === 'short' ? 'short' : 'default';
    if (id === 'j1' || id[0] === 'j') return 'Joker';
    const num = Number(id.slice(1));
    if (id[0] === 'f') {
      return FLOWER_NAMES[l][num - 1] || id;
    }
    if (id[0] === 'z') {
      return HONOR_NAMES[variant][l][num - 1] || id;
    }
    const suitTable = SUIT_NAMES[variant][id[0]];
    if (suitTable) {
      return `${id.slice(1)} ${suitTable[langIndex(l)]}`;
    }
    return id;
  }

  function tileHtml(id, lang, style, art) {
    const renderer = art || global.MahjongTileArt;
    const svg = renderer && typeof renderer.svg === 'function' ? renderer.svg(id) : '';
    return `<span class="tile" role="img" aria-label="${esc(tileName(id, lang, style))}">${svg}</span>`;
  }

  function totalCopies(tile) {
    if (typeof tile !== 'string' || !tile) return 0;
    if (tile[0] === 'f') return 1;
    if (tile === 'j1') return 8;
    return 4;
  }

  function tileOrder(tile) {
    const base = SUIT_ORDER[tile[0]];
    return (base === undefined ? 9 : base) * 10 + Number(tile.slice(1));
  }

  function sortHand(hand) {
    return hand.sort((a, b) => tileOrder(a) - tileOrder(b));
  }

  function countTiles(tiles) {
    const map = Object.create(null);
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      map[t] = (map[t] || 0) + 1;
    }
    return map;
  }

  const storage = {
    get(key) {
      try { return global.localStorage.getItem(key); } catch (_) { return null; }
    },
    set(key, value) {
      try { global.localStorage.setItem(key, String(value)); return true; } catch (_) { return false; }
    },
    remove(key) {
      try { global.localStorage.removeItem(key); return true; } catch (_) { return false; }
    },
    readJson(key) {
      const raw = storage.get(key);
      if (raw === null) return null;
      try { return JSON.parse(raw); } catch (_) { return null; }
    },
    writeJson(key, value) {
      return storage.set(key, JSON.stringify(value));
    }
  };

  function sanitizeUserText(raw, maxLen) {
    const limit = typeof maxLen === 'number' && maxLen > 0 ? maxLen : 18;
    const cleaned = String(raw ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/https?:\/\/\S*/gi, '')
      .replace(/www\.\S*/gi, '')
      .replace(/[<>"'`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.slice(0, limit);
  }

  const MN_ALLOWED_EVENTS = new Set([
    'mn_entry_exposed',
    'mn_host_opened',
    'mn_invite_created',
    'mn_share_action',
    'mn_guest_opened',
    'mn_guest_rsvp',
    'mn_challenge_submitted',
    'mn_warmup_completed',
    'mn_guest_flipped_host'
  ]);

  const MN_ALLOWED_PROPS = new Set([
    'tid', 'parent_tid', 'reuse_from_tid', 'style', 'lang',
    'from', 'cid', 'is_reuse', 'method', 'success',
    'is_first_visit', 'status', 'role', 'duration_sec'
  ]);

  function randomHex(bytesLen) {
    try {
      if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
        const buf = new Uint8Array(bytesLen);
        global.crypto.getRandomValues(buf);
        return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    let out = '';
    for (let i = 0; i < bytesLen; i++) {
      out += Math.floor(Math.random() * 256).toString(16).padStart(2, '0');
    }
    return out;
  }

  function getAnonId() {
    const key = 'mj-anon-id-v1';
    let id = storage.get(key);
    if (id && /^[a-z0-9_-]{12,48}$/i.test(id)) return id;
    id = 'a' + randomHex(12);
    storage.set(key, id);
    return id;
  }

  function pickSafeMnProps(props) {
    const clean = {};
    if (!props || typeof props !== 'object') return clean;
    for (const k of Object.keys(props)) {
      if (!MN_ALLOWED_PROPS.has(k)) continue;
      const v = props[k];
      if (typeof v === 'boolean') {
        clean[k] = v;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = Math.max(0, Math.min(86400, Math.round(v)));
      } else if (typeof v === 'string') {
        const s = v.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32);
        if (s) clean[k] = s;
      }
    }
    return clean;
  }

  function sendMnBeacon(record) {
    try {
      if (!MN_ALLOWED_EVENTS.has(record.event)) return false;
      const explicit = typeof global.MAHJONG_BEACON_ENDPOINT === 'string' ? global.MAHJONG_BEACON_ENDPOINT : '';
      let endpoint = explicit;
      if (!endpoint) {
        const host = global.location && typeof global.location.hostname === 'string' ? global.location.hostname.toLowerCase() : '';
        if (host === 'mahjongsteps.com' || host === 'www.mahjongsteps.com') {
          endpoint = '/api/mn-ev';
        }
      }
      if (!endpoint) return false;
      const payload = JSON.stringify({
        event: record.event,
        ts: record.ts,
        anon_id: record.anon_id,
        props: pickSafeMnProps(record.props)
      });
      if (global.navigator && typeof global.navigator.sendBeacon === 'function') {
        const blob = typeof Blob !== 'undefined'
          ? new Blob([payload], { type: 'application/json' })
          : payload;
        return !!global.navigator.sendBeacon(endpoint, blob);
      }
      if (typeof global.fetch === 'function') {
        global.fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true
        }).catch(() => {});
        return true;
      }
    } catch (_) {}
    return false;
  }

  function msTrack(eventName, props) {
    try {
      const name = String(eventName || '').trim();
      if (!name) return false;
      if (props && props.isPreview) return false;
      const rawProps = props && typeof props === 'object' ? props : {};
      const storedProps = MN_ALLOWED_EVENTS.has(name) ? pickSafeMnProps(rawProps) : rawProps;
      const record = {
        ts: Date.now(),
        event: name,
        anon_id: getAnonId(),
        props: storedProps
      };
      const key = 'mahjong-steps-funnel-v1';
      const list = storage.readJson(key);
      const arr = Array.isArray(list) ? list : [];
      arr.push(record);
      if (arr.length > 200) arr.splice(0, arr.length - 200);
      storage.writeJson(key, arr);
      if (MN_ALLOWED_EVENTS.has(name)) {
        sendMnBeacon(record);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function msExportFunnel() {
    return storage.readJson('mahjong-steps-funnel-v1') || [];
  }

  const api = {
    esc,
    local,
    tileName,
    tileHtml,
    totalCopies,
    tileOrder,
    sortHand,
    countTiles,
    storage,
    sanitizeUserText,
    getAnonId,
    pickSafeMnProps,
    track: msTrack,
    exportFunnel: msExportFunnel
  };

  global.MahjongUtils = api;
  if (typeof global.msTrack !== 'function') {
    global.msTrack = msTrack;
  }
  if (typeof global.msExportFunnel !== 'function') {
    global.msExportFunnel = msExportFunnel;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
