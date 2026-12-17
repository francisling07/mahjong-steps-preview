/* Zero-dependency pure-JS offline QR Code generator (Byte mode, ECC Level L, Versions 1-10).
   Supports URLs up to 271 UTF-8 bytes with zero external API calls or tracking.
   Dual-loaded: browser global `MahjongQRMini` + Node CommonJS `module.exports`. */
(function (global) {
  'use strict';

  // Version 1..10 (ECC Level L): [totalCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCenters]
  const VERSIONS = [
    null,
    [26, 7, 1, 19, 0, 0, []],
    [44, 10, 1, 34, 0, 0, [6, 18]],
    [70, 15, 1, 55, 0, 0, [6, 22]],
    [100, 20, 1, 80, 0, 0, [6, 26]],
    [134, 26, 1, 108, 0, 0, [6, 30]],
    [172, 18, 2, 68, 0, 0, [6, 34]],
    [196, 20, 2, 78, 0, 0, [6, 22, 38]],
    [242, 24, 2, 97, 0, 0, [6, 24, 42]],
    [292, 30, 2, 116, 0, 0, [6, 26, 46]],
    [346, 18, 2, 68, 2, 69, [6, 28, 50]]
  ];

  // GF(256) log/exp tables with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  }

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];
      res[ecLen - 1] = 0;
      for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
    }
    return res;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    const s = unescape(encodeURIComponent(str));
    const out = [];
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v < VERSIONS.length; v++) {
      const [, , b1, d1, b2, d2] = VERSIONS[v];
      const cap = b1 * d1 + b2 * d2;
      const headerBits = v >= 10 ? 20 : 12; // 4 mode + (16 or 8) count
      const maxBytes = Math.floor((cap * 8 - headerBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    return 10;
  }

  function encodeData(bytes, version) {
    const [, ecPer, b1, d1, b2, d2] = VERSIONS[version];
    const dataCap = b1 * d1 + b2 * d2;
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    const countBits = version >= 10 ? 16 : 8;
    const usable = bytes.slice(0, Math.floor((dataCap * 8 - 4 - countBits) / 8));
    pushBits(0b0100, 4); // Byte mode
    pushBits(usable.length, countBits);
    for (const b of usable) pushBits(b, 8);
    const totalBits = dataCap * 8;
    for (let i = 0; i < 4 && bits.length < totalBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const cw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      cw.push(byte);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (cw.length < dataCap) cw.push(pads[p++ & 1]);

    // Split into blocks + compute RS ECC + interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) {
      const blk = cw.slice(offset, offset + d1);
      offset += d1;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecPer));
    }
    for (let i = 0; i < b2; i++) {
      const blk = cw.slice(offset, offset + d2);
      offset += d2;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecPer));
    }
    const out = [];
    const maxD = Math.max(d1, d2);
    for (let i = 0; i < maxD; i++) {
      for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
    }
    for (let i = 0; i < ecPer; i++) {
      for (const blk of ecBlocks) out.push(blk[i]);
    }
    return out;
  }

  function bchFormat(mask) {
    // ECC Level L = 01
    const data = (0b01 << 3) | (mask & 7);
    let rem = data << 10;
    for (let i = 4; i >= 0; i--) {
      if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function bchVersion(version) {
    let rem = version << 12;
    for (let i = 5; i >= 0; i--) {
      if ((rem >>> (i + 12)) & 1) rem ^= 0x1f25 << i;
    }
    return (version << 12) | rem;
  }

  function makeMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    const version = pickVersion(bytes.length);
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => new Uint8Array(size));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      grid[r][c] = dark ? 1 : 0;
      fixed[r][c] = 1;
    };

    const drawFinder = (tr, tc) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = tr + r;
          const cc = tc + c;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          const on = (r >= 0 && r <= 6 && c >= 0 && c <= 6) && (
            r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)
          );
          setMod(rr, cc, on);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0);
      setMod(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const centers = VERSIONS[version][6];
    for (const cr of centers) {
      for (const cc of centers) {
        if (fixed[cr][cc]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = Math.max(Math.abs(r), Math.abs(c)) !== 1;
            setMod(cr + r, cc + c, on);
          }
        }
      }
    }

    // Reserve format areas + dark module
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { fixed[8][i] = 1; fixed[i][8] = 1; }
    }
    for (let i = size - 8; i < size; i++) {
      fixed[8][i] = 1;
      fixed[i][8] = 1;
    }
    setMod(size - 8, 8, 1);

    // Version info (>=7)
    if (version >= 7) {
      const vbits = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >>> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setMod(r, c, bit);
        setMod(c, r, bit);
      }
    }

    // Place data bits (mask 0: (r+c)%2 === 0 — clean & fast, let's test best of masks 0..3)
    const cw = encodeData(bytes, version);
    const dataBits = [];
    for (const b of cw) for (let i = 7; i >= 0; i--) dataBits.push((b >>> i) & 1);

    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0
    ];

    const placeWithMask = (maskIdx) => {
      const g = grid.map(row => row.slice());
      let bitIdx = 0;
      let up = true;
      for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const row = up ? size - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (fixed[row][c]) continue;
            let bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
            if (maskFns[maskIdx](row, c)) bit ^= 1;
            g[row][c] = bit;
          }
        }
        up = !up;
      }
      // Write format bits
      const fmt = bchFormat(maskIdx);
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >>> i) & 1;
        // Around top-left
        if (i < 6) g[i][8] = bit;
        else if (i === 6) g[7][8] = bit;
        else if (i === 7) g[8][8] = bit;
        else if (i === 8) g[8][7] = bit;
        else g[8][14 - i] = bit;
        // Split top-right & bottom-left
        if (i < 8) g[8][size - 1 - i] = bit;
        else g[size - 15 + i][8] = bit;
      }
      return g;
    };

    const scoreGrid = (g) => {
      let dark = 0;
      let pen = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 0; c < size; c++) {
          dark += g[r][c];
          if (c > 0 && g[r][c] === g[r][c - 1]) run++;
          else { if (run >= 5) pen += run - 2; run = 1; }
        }
        if (run >= 5) pen += run - 2;
      }
      const ratio = Math.abs((dark * 100) / (size * size) - 50);
      return pen + Math.floor(ratio / 5) * 10;
    };

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < maskFns.length; m++) {
      const candidate = placeWithMask(m);
      const sc = scoreGrid(candidate);
      if (sc < bestScore) { bestScore = sc; bestGrid = candidate; }
    }
    return { size, version, modules: bestGrid };
  }

  function toSvg(text, opts) {
    const { size, modules } = makeMatrix(text);
    const margin = (opts && typeof opts.margin === 'number') ? opts.margin : 3;
    const fg = (opts && opts.fg) || '#183721';
    const bg = (opts && opts.bg) || '#fffdf6';
    const total = size + margin * 2;
    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) rects.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
    const px = (opts && opts.px) || 220;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${rects.join('')}" fill="${fg}"/></svg>`;
  }

  function drawToCanvas(ctx, text, x, y, boxPx, fg, bg) {
    const { size, modules } = makeMatrix(text);
    const margin = 2;
    const total = size + margin * 2;
    const cell = boxPx / total;
    ctx.fillStyle = bg || '#fffdf6';
    ctx.fillRect(x, y, boxPx, boxPx);
    ctx.fillStyle = fg || '#183721';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          ctx.fillRect(
            Math.floor(x + (c + margin) * cell),
            Math.floor(y + (r + margin) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  }

  const api = { makeMatrix, toSvg, drawToCanvas };
  global.MahjongQRMini = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
