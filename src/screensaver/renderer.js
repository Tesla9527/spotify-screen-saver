'use strict';

const canvas   = document.getElementById('canvas');
const ctx      = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resize() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

// ── Constants ─────────────────────────────────────────────────────────────────
const MIN_SIZE       = 150;
const MAX_SIZE       = 280;
const MAX_TILES      = 14;
const FADE_IN_MS     = 1200;   // fade-in duration
const FADE_OUT_MS    = 3500;   // fade-out duration (longer = lingers before vanishing)
const FLOAT_DUR_MIN  = 8000;
const FLOAT_DUR_MAX  = 18000;
const REFETCH_MS     = 5 * 60 * 1000;

// Easing: ease-out for appearing (quick start, soft finish)
const easeOut = t => 1 - (1 - t) ** 3;
// Easing: ease-in for disappearing (slow start, then melts away)
const easeIn  = t => t ** 3;

// ── Image pool ────────────────────────────────────────────────────────────────
let coverUrls     = [];
const MAX_CACHE   = 300;
let coverCache    = new Map();  // url → HTMLImageElement (LRU, capped at MAX_CACHE)
let placeholder   = null;
let fetching      = false;
let lastFetch     = 0;

function loadImg(url) {
  if (coverCache.has(url)) return Promise.resolve(coverCache.get(url));
  return new Promise(resolve => {
    const img = new Image();
    img.onload  = () => {
      if (coverCache.size >= MAX_CACHE) coverCache.delete(coverCache.keys().next().value);
      coverCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => resolve(placeholder);
    img.src = url;
  });
}

function loadPlaceholder() {
  return new Promise(resolve => {
    const img = new Image();
    img.onload  = () => { placeholder = img; resolve(); };
    img.onerror = () => resolve();
    img.src = '../assets/placeholder.png';
  });
}

async function fetchCovers() {
  if (fetching) return;
  fetching = true;
  try {
    const res = await window.screensaverAPI.getCovers();
    if (res.covers?.length) {
      coverUrls = res.covers;
      statusEl.textContent = '';
    } else if (res.error === 'no-credentials') {
      statusEl.textContent = 'Open screensaver settings to enter your Spotify credentials.';
    } else if (res.error) {
      statusEl.textContent = 'Could not load Spotify covers.';
    }
    lastFetch = Date.now();
  } catch { statusEl.textContent = 'Could not connect to Spotify.'; }
  finally   { fetching = false; }
}

function randomUrl() {
  return coverUrls.length ? coverUrls[Math.floor(Math.random() * coverUrls.length)] : null;
}

// ── Tile factory ──────────────────────────────────────────────────────────────
const rnd = (a, b) => a + Math.random() * (b - a);

async function makeTile() {
  const size = Math.round(rnd(MIN_SIZE, MAX_SIZE));
  const W = canvas.width, H = canvas.height;
  const edge = Math.floor(Math.random() * 4);
  let x, y;
  if      (edge === 0) { x = rnd(0, W);    y = -size; }
  else if (edge === 1) { x = W + size;     y = rnd(0, H); }
  else if (edge === 2) { x = rnd(0, W);    y = H + size; }
  else                 { x = -size;        y = rnd(0, H); }

  const tx  = rnd(size, W - size);
  const ty  = rnd(size, H - size);
  const dur = rnd(FLOAT_DUR_MIN, FLOAT_DUR_MAX);
  const spd = Math.hypot(tx - x, ty - y) / (dur / 16.67);
  const ang = Math.atan2(ty - y, tx - x);

  const url    = randomUrl();
  const source = url ? await loadImg(url) : placeholder;

  // Pre-render at exact tile size — eliminates per-frame downscale shimmer
  const offscreen    = document.createElement('canvas');
  offscreen.width    = size;
  offscreen.height   = size;
  const offCtx       = offscreen.getContext('2d');
  offCtx.imageSmoothingEnabled = true;
  offCtx.imageSmoothingQuality = 'high';
  if (source) offCtx.drawImage(source, 0, 0, size, size);

  return {
    img: offscreen,
    x, y,
    vx: Math.cos(ang) * spd * rnd(0.4, 0.7),
    vy: Math.sin(ang) * spd * rnd(0.4, 0.7),
    size,
    alpha:         0,
    state:         'fadein',
    fadeProgress:  0,   // 0→1 within current fade phase
    rotation:      rnd(-3, 3) * (Math.PI / 180),
    floatTimer:    0,
    floatDuration: dur,
  };
}

// ── Tile pool ─────────────────────────────────────────────────────────────────
let tiles   = [];
let pending = false;

async function spawnTile() {
  if (pending || tiles.length >= MAX_TILES) return;
  pending = true;
  tiles.push(await makeTile());
  pending = false;
}

// ── Draw one tile ─────────────────────────────────────────────────────────────
function drawTile(t) {
  if (!t.img) return;
  const { img, x, y, size, alpha, rotation } = t;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
}

// ── Update one tile ───────────────────────────────────────────────────────────
function updateTile(t, dt) {
  t.x += t.vx;
  t.y += t.vy;
  t.floatTimer += dt;

  if (t.state === 'fadein') {
    t.fadeProgress = Math.min(1, t.fadeProgress + dt / FADE_IN_MS);
    t.alpha = easeOut(t.fadeProgress);
    if (t.fadeProgress >= 1) { t.alpha = 1; t.state = 'float'; t.fadeProgress = 0; }
  } else if (t.state === 'float') {
    if (t.floatTimer >= t.floatDuration) t.state = 'fadeout';
  } else {                                              // fadeout
    t.fadeProgress = Math.min(1, t.fadeProgress + dt / FADE_OUT_MS);
    t.alpha = 1 - easeIn(t.fadeProgress);
  }
}

// ── Main loop ─────────────────────────────────────────────────────────────────
let lastTime = 0;

function animate(ts) {
  requestAnimationFrame(animate);
  const dt = lastTime ? ts - lastTime : 16;
  lastTime = ts;

  if (Date.now() - lastFetch > REFETCH_MS) fetchCovers();

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Smaller tiles drawn first (appear further back)
  tiles.sort((a, b) => a.size - b.size);

  for (let i = tiles.length - 1; i >= 0; i--) {
    updateTile(tiles[i], dt);
    drawTile(tiles[i]);
    if (tiles[i].state === 'fadeout' && tiles[i].fadeProgress >= 1) tiles.splice(i, 1);
  }

  if (tiles.length < MAX_TILES) spawnTile();
}

// ── Exit on input ─────────────────────────────────────────────────────────────
let initMouse = null;
document.addEventListener('mousemove', e => {
  if (!initMouse) { initMouse = { x: e.screenX, y: e.screenY }; return; }
  if (Math.hypot(e.screenX - initMouse.x, e.screenY - initMouse.y) > 5)
    window.screensaverAPI.exit();
});
document.addEventListener('keydown',   () => window.screensaverAPI.exit());
document.addEventListener('mousedown', () => window.screensaverAPI.exit());

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  await loadPlaceholder();
  await fetchCovers();

  // Pre-scatter a few tiles so screen isn't empty at start
  for (let i = 0; i < 4; i++) {
    await spawnTile();
    if (tiles.length) {
      const t = tiles[tiles.length - 1];
      t.x            = rnd(t.size, canvas.width  - t.size);
      t.y            = rnd(t.size, canvas.height - t.size);
      t.alpha        = Math.random() * 0.6;
      t.state        = 'float';
      t.fadeProgress = 0;
      t.floatTimer   = rnd(0, t.floatDuration * 0.5);
    }
  }

  requestAnimationFrame(animate);
}

init();
