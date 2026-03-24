const { net } = require('electron');
const { createHash } = require('crypto');
const { pathToFileURL } = require('url');
const fs   = require('fs');
const path = require('path');
const { clientId, clientSecret, playlists = [], offlineMode = false, getCacheDir } = require('./config');

// net.fetch 走 Chromium 网络栈，自动使用 session.setProxy 配置的代理
const apiFetch = (url, opts) => net.fetch(url, opts);

// 从 arr 中随机无放回抽取 n 个元素（Fisher-Yates 局部洗牌，O(n) 时间）
function fisherYatesSample(arr, n) {
  const copy = arr.slice();
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (copy.length - i));
    const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
  }
  return copy.slice(0, n);
}

let cachedToken = null;
let tokenExpiry = 0;


async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await apiFetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });

  if (!res.ok) throw new Error(`Token request failed: ${res.status}`);

  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

async function downloadToCache(url, destPath) {
  const res = await apiFetch(url);
  if (!res.ok) return false;
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buffer);
  return true;
}

async function fetchCovers() {
  const cacheDir = getCacheDir();

  // ── Try Spotify API（离线模式下跳过）────────────────────────────────────────
  let apiUrls = [];
  if (!offlineMode) {
    try {
      const token = await getToken();
      const headers = { 'Authorization': `Bearer ${token}` };

      if (playlists.length > 0) {
        const seen = new Set();
        for (const { id, maxOffset = 1000 } of playlists) {
          const steps = Math.floor(maxOffset / 100) + 1;
          const offset = Math.floor(Math.random() * steps) * 100;
          const res = await apiFetch(
            `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100&offset=${offset}&fields=items(track(album(images)))`,
            { headers }
          );
          if (!res.ok) continue;
          const data = await res.json();
          for (const item of (data.items || [])) {
            const url = item.track?.album?.images?.[0]?.url;
            if (url) seen.add(url);
          }
        }
        if (seen.size > 0) apiUrls = [...seen];
      }
    } catch {
      // API unavailable — fall through to cache
    }
  }

  // ── Download new images to local cache ──────────────────────────────────────
  if (apiUrls.length > 0) {
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

    const localPaths = (await Promise.all(
      apiUrls.map(async url => {
        const hash = createHash('md5').update(url).digest('hex');
        const destPath = path.join(cacheDir, `${hash}.jpg`);
        if (!fs.existsSync(destPath)) {
          try { await downloadToCache(url, destPath); } catch {}
        }
        return fs.existsSync(destPath) ? pathToFileURL(destPath).href : null;
      })
    )).filter(Boolean);

    if (localPaths.length > 0) return localPaths;
  }

  // ── Fallback: use previously cached images ───────────────────────────────────
  if (fs.existsSync(cacheDir)) {
    const files = (await fs.promises.readdir(cacheDir)).filter(f => f.endsWith('.jpg'));
    if (files.length > 0) {
      const SAMPLE = 500;
      const pool = files.length > SAMPLE ? fisherYatesSample(files, SAMPLE) : files;
      return pool.map(f => pathToFileURL(path.join(cacheDir, f)).href);
    }
  }

  throw new Error('No covers available (API unreachable and no local cache)');
}

module.exports = { fetchCovers };
