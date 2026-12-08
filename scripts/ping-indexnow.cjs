'use strict';

/* Submit all sitemap.xml URLs to IndexNow (Bing, Yandex, Naver, Seznam, Yep).
   Zero external dependencies. Run after pushing updates to GitHub Pages. */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const HOST = 'mahjongsteps.com';
const KEY = 'c4a7e91b2f8d406e9b3c5a18d7e2f40a';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/IndexNow';

async function main() {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (!urlList.length) {
    throw new Error('No <loc> URLs found in sitemap.xml');
  }

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList
  };

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload)
  });

  const body = await res.text();
  console.log(`IndexNow POST ${ENDPOINT} -> HTTP ${res.status} (${urlList.length} URLs)${body ? ': ' + body : ''}`);
  if (res.status !== 200 && res.status !== 202) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
