'use strict';

/* Clean HTML5 itch.io ZIP builder for Mahjong Steps.
   Outputs: dist/itch/mahjong-steps-itch.zip with index.html directly at ZIP root.
   - Excludes qa/, deploy/, scripts/, .git/, *.cjs, static SEO pages, and build artifacts.
   - Defaults language to English ('en') inside itch.io iframe (still switchable to zh/tw/en).
   - Routes external guide links & Deal Seed share links cleanly back to https://mahjongsteps.com/. */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist', 'itch');
const STAGE_DIR = path.join(OUT_DIR, 'stage');
const ZIP_PATH = path.join(OUT_DIR, 'mahjong-steps-itch.zip');

const ROOT_FILES = [
  'index.html',
  'style.css',
  'app.js',
  'meld.js',
  'tile-art.js',
  'tile-utils.js'
];

const RUNTIME_DIRS = ['assets', 'course', 'playground'];
const ALLOWED_EXT = new Set(['.html', '.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2']);

function copyRuntimeDir(relDir) {
  const srcRoot = path.join(ROOT, relDir);
  let count = 0;
  function walk(curRel) {
    const abs = path.join(ROOT, curRel);
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const nextRel = path.join(curRel, entry.name);
      if (entry.isDirectory()) {
        walk(nextRel);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        const isAssetLicense = relDir === 'assets' && /^(license|attribution|readme)/i.test(entry.name);
        if (!ALLOWED_EXT.has(ext) && !isAssetLicense) continue;
        // Never ship test files or large external social OG covers inside the itch.io ZIP
        if (/^test-|\.cjs$/i.test(entry.name)) continue;
        if (relDir === 'assets' && /^og-cover/i.test(entry.name)) continue;
        const dst = path.join(STAGE_DIR, nextRel);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(ROOT, nextRel), dst);
        count++;
      }
    }
  }
  if (fs.existsSync(srcRoot)) walk(relDir);
  return count;
}

function transformEnHomeForItch(html) {
  let out = html;
  // 1. Convert subdirectory ../ asset/script/style paths from en/index.html to ZIP-root paths
  out = out.replace(/href="\.\.\/assets\/og-cover-en\.png"/g, 'href="https://mahjongsteps.com/assets/og-cover-en.png"');
  out = out.replace(/(href|src)="\.\.\/(style\.css|course\/|playground\/|assets\/|meld\.js|tile-art\.js|tile-utils\.js|app\.js)/g, '$1="$2');
  // 2. Point prerendered SEO guide links & language links to external mahjongsteps.com with target="_blank"
  out = out.replace(/<a href="\.\.\/en\/([^"]+)">/g, '<a href="https://mahjongsteps.com/en/$1" target="_blank" rel="noopener">');
  out = out.replace(/href="\.\.\/\?lang=zh"/g, 'href="https://mahjongsteps.com/?lang=zh"');
  out = out.replace(/href="\.\.\/(tw|en)\/"/g, 'href="https://mahjongsteps.com/$1/"');
  // 3. Replace subdirectory SPA boot config with itch.io root runtime config
  const subCfg = "<script>window.MAHJONG_ASSET_BASE='../';window.MAHJONG_SITE_ROOT='../';window.MAHJONG_PAGE_LANG='en';</script>";
  const itchCfg = "<script>window.MAHJONG_DEFAULT_LANG='en';window.MAHJONG_EXTERNAL_ORIGIN='https://mahjongsteps.com/';</script>";
  if (!out.includes(subCfg)) {
    throw new Error('Expected subdirectory SPA config anchor in en/index.html');
  }
  out = out.replace(subCfg, itchCfg);
  // 4. Audit: zero leaked Chinese characters outside language switcher options
  const cleaned = out
    .replace(/<label class="language"[\s\S]*?<\/label>/g, ' ')
    .replace(/<div class="seo-links-langs"[\s\S]*?<\/div>/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const leak = cleaned.match(/[\u4e00-\u9fff].{0,15}/);
  if (leak) {
    throw new Error(`itch.io index.html leaked Chinese text: ${leak[0]}`);
  }
  return out;
}

function build() {
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });
  if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

  let totalFiles = 0;
  for (const rel of ROOT_FILES) {
    const src = rel === 'index.html' ? path.join(ROOT, 'en', 'index.html') : path.join(ROOT, rel);
    const dst = path.join(STAGE_DIR, rel);
    if (rel === 'index.html') {
      const html = fs.readFileSync(src, 'utf8');
      fs.writeFileSync(dst, transformEnHomeForItch(html), 'utf8');
    } else {
      fs.copyFileSync(src, dst);
    }
    totalFiles++;
  }

  for (const dir of RUNTIME_DIRS) {
    totalFiles += copyRuntimeDir(dir);
  }

  // Create ZIP with index.html directly at root
  execFileSync('zip', ['-r', '-q', '-9', ZIP_PATH, '.'], { cwd: STAGE_DIR });

  // Audit ZIP entries
  const listing = execFileSync('unzip', ['-Z1', ZIP_PATH], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  if (!listing.includes('index.html')) {
    throw new Error('ZIP audit failed: index.html is not at ZIP root!');
  }
  const forbidden = listing.filter(f => /^(qa|deploy|scripts|\.git|dist)\/|\.cjs$/i.test(f));
  if (forbidden.length) {
    throw new Error(`ZIP audit failed: forbidden files included: ${forbidden.join(', ')}`);
  }

  const stat = fs.statSync(ZIP_PATH);
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`Built ${path.relative(ROOT, ZIP_PATH)} (${kb} KB, ${totalFiles} files, ${listing.length} ZIP entries, index.html at root).`);
}

if (require.main === module) {
  build();
}

module.exports = { build, ZIP_PATH, STAGE_DIR };
