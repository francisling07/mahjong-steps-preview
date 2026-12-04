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
        // Never ship test files
        if (/^test-|\.cjs$/i.test(entry.name)) continue;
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

function transformIndexForItch(html) {
  let out = html;
  // 1. Default html lang & English title for itch.io iframe
  out = out.replace('<html lang="zh-Hans">', '<html lang="en">');
  out = out.replace(
    /<title>[^<]*<\/title>/,
    '<title>Mahjong Steps — 4-Player Authentic Mahjong (Not Solitaire)</title>'
  );
  // 2. Replace Chinese brand/nav labels in initial paint so zero Chinese flash occurs on itch.io
  out = out.replace(
    /<button id="homeBtn" class="navbtn">[^<]*<\/button>/,
    '<button id="homeBtn" class="navbtn">Home</button>'
  );
  out = out.replace(
    /<button id="guideBtn" class="navbtn">[^<]*<\/button>/,
    '<button id="guideBtn" class="navbtn">5-Min Guide</button>'
  );
  out = out.replace(
    /<button id="dailyBtn" class="navbtn">[^<]*<\/button>/,
    '<button id="dailyBtn" class="navbtn">Daily 5</button>'
  );
  out = out.replace(
    /<button id="vaultBtn" class="navbtn">[^<]*<\/button>/,
    '<button id="vaultBtn" class="navbtn">Vault &amp; Box</button>'
  );
  out = out.replace(
    /<button id="learnBtn" class="navbtn">[^<]*<\/button>/,
    '<button id="learnBtn" class="navbtn">Explore styles</button>'
  );
  out = out.replace('<option value="en">English</option>', '<option value="en" selected>English</option>');
  out = out.replace(
    /<span id="foot">[^<]*<\/span>/,
    '<span id="foot">Authentic 4-player Mahjong practice (Not Solitaire)</span>'
  );
  // 3. Remove Chinese prerendered body so app.js renders English immediately on first frame
  out = out.replace(
    /<main id="app" data-prerendered="zh">[\s\S]*?<\/main>/,
    '<main id="app"><section class="hero"><div><div class="eyebrow">AUTHENTIC 4-PLAYER MAHJONG (NOT SOLITAIRE)</div><h1>Mahjong Steps</h1><p>Loading 4-player table &amp; Daily 5 puzzles…</p></div></section></main>'
  );
  // 4. Inject itch.io runtime config (English default + mahjongsteps.com external origin for share/guide links)
  const bootConfig = "  <script>window.MAHJONG_DEFAULT_LANG='en';window.MAHJONG_EXTERNAL_ORIGIN='https://mahjongsteps.com/';</script>\n";
  if (!out.includes('<script src="meld.js" defer></script>')) {
    throw new Error('Expected <script src="meld.js" defer></script> anchor in index.html');
  }
  out = out.replace('  <script src="meld.js" defer></script>', bootConfig + '  <script src="meld.js" defer></script>');
  return out;
}

function build() {
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });
  if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

  let totalFiles = 0;
  for (const rel of ROOT_FILES) {
    const src = path.join(ROOT, rel);
    const dst = path.join(STAGE_DIR, rel);
    if (rel === 'index.html') {
      const html = fs.readFileSync(src, 'utf8');
      fs.writeFileSync(dst, transformIndexForItch(html), 'utf8');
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
