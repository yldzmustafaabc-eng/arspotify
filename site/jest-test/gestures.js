// gestures.js — AR Spotify jest motoru
// MediaPipe Hand Landmarker çıktısından (21 nokta) 8 jesti tanır.
// Saf JS: tarayıcıya ve node testlerine bağımlılığı yok.

export const GESTURES = {
  KEY_TURN:   { id: 'KEY_TURN',   no: 1, ad: 'Anahtar çevirme',   islev: 'Sistemi aç',            ikon: '🔑' },
  SWIPE_RIGHT:{ id: 'SWIPE_RIGHT',no: 2, ad: 'Sağa kaydırma',     islev: 'Sonraki şarkıyı seç',   ikon: '👉' },
  SWIPE_LEFT: { id: 'SWIPE_LEFT', no: 2, ad: 'Sola kaydırma',     islev: 'Önceki şarkıyı seç',    ikon: '👈' },
  THROW:      { id: 'THROW',      no: 3, ad: 'Fırlatma',          islev: 'Çal / devam ettir',     ikon: '🚀' },
  GRAB_LIFT:  { id: 'GRAB_LIFT',  no: 4, ad: 'Yakala ve kaldır',  islev: 'Durdur',                ikon: '✊' },
  DOUBLE_TAP: { id: 'DOUBLE_TAP', no: 5, ad: 'Çift dokunma',      islev: 'Favorile',              ikon: '💚' },
  THUMB_DOWN: { id: 'THUMB_DOWN', no: 6, ad: 'Başparmak aşağı',   islev: 'Favoriden çıkar',       ikon: '👎' },
  VOL_UP:     { id: 'VOL_UP',     no: 7, ad: 'Avuç yukarı',       islev: 'Sesi aç (+%10)',        ikon: '🔊' },
  VOL_DOWN:   { id: 'VOL_DOWN',   no: 7, ad: 'Avuç aşağı',        islev: 'Sesi kıs (-%10)',       ikon: '🔉' },
  PULL_CLOSE: { id: 'PULL_CLOSE', no: 8, ad: 'Kapıyı kapatma',    islev: 'Deneyimi kapat',        ikon: '🚪' },
};

export const POSE_TR = {
  NONE: '—', OPEN: 'Açık el', FIST: 'Yumruk', POINT: 'İşaret', KEY: 'Anahtar tutuşu',
  THUMB_DOWN: 'Başparmak aşağı', OTHER: 'Belirsiz',
};

// Ayarlanabilir eşikler. sens (hassasiyet) > 1 ise jestler daha kolay tetiklenir.
export const DEFAULTS = {
  sens: 1.0,
  // parmak açık/kapalı (uç-bilek / kök-bilek oranı, 3D)
  extOpen: 1.55, extCurl: 1.35,
  // 1 anahtar
  keyPinch: 0.38, keyArmMs: 300, keyAngle: 60, keyWindowMs: 1300,
  // 2 kaydırma
  swipeFracW: 0.22, swipePalm: 1.3, swipeWindowMs: 380, swipeLockMs: 800,
  // 3 fırlatma
  throwFracH: 0.18, throwPalm: 1.1, throwWindowMs: 450, fistMinMs: 120,
  // 4 yakala-kaldır
  grabOpenMs: 450, grabLiftFracH: 0.10, grabLiftPalm: 0.7, grabMinMs: 450, grabStillMs: 500, grabStillPalm: 0.25, grabTimeoutMs: 3500,
  // 5 çift dokunma
  tapDown: 0.22, tapUp: 0.10, tapMaxMs: 400, doubleTapMs: 650,
  // 6 başparmak aşağı
  thumbHoldMs: 1000, thumbDownDot: 0.55,
  // 7 ses
  palmDot: 0.55, volHoldMs: 250, volStepFracH: 0.05, volStepPalm: 0.35,
  // 8 kapıyı kapatma
  pullRatio: 1.4, pullWindowMs: 650, pullMaxDyPalm: 0.6,
  // genel
  globalLockMs: 450, lostMs: 250,
};

const FINGERS = [ // [mcp, pip, dip, tip]
  [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20],
];

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const len = (v) => Math.hypot(v.x, v.y, v.z || 0);
const dist = (a, b) => len(sub(a, b));
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (v) => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Tek kareden el özellikleri: poz, avuç yönü, konum, boyut. */
export function analyzeHand(lm, wl, handLabel, W, H, cfg = DEFAULTS, palmFlip = false) {
  // lm: görüntü noktaları (0..1), wl: dünya noktaları (metre). wl yoksa lm kullanılır.
  const w = wl && wl.length === 21 ? wl : lm.map(p => ({ x: p.x * W / H, y: p.y, z: p.z || 0 }));
  const px = lm.map(p => ({ x: p.x * W, y: p.y * H }));          // piksel
  const palm3 = dist(w[0], w[9]) || 1e-6;                          // avuç boyu (3D)
  const palmPx = dist2(px[0], px[9]) || 1e-6;                      // avuç boyu (piksel)

  const ratio = FINGERS.map(([mcp, , , tip]) => dist(w[tip], w[0]) / (dist(w[mcp], w[0]) || 1e-6));
  const ext = ratio.map(r => r > cfg.extOpen);
  const curl = ratio.map(r => r < cfg.extCurl);
  const thumbFar = dist(w[4], w[5]) / palm3;                       // başparmak açıklığı
  const thumbExt = thumbFar > 0.55;
  const pinch = Math.min(dist(w[4], w[7]), dist(w[4], w[8])) / palm3;

  // başparmak yönü (görüntüde, y aşağı +)
  const tv = sub(px[4], px[2]); const tl = Math.hypot(tv.x, tv.y) || 1;
  const thumbDownDot = tv.y / tl;

  // avuç normali (3D). İşaret el sağ/sol olmasına göre çevrilir; palmFlip kalibrasyon içindir.
  let n = norm(cross(sub(w[5], w[0]), sub(w[17], w[0])));
  let sgn = handLabel === 'Left' ? -1 : 1;
  if (palmFlip) sgn = -sgn;
  n = { x: n.x * sgn, y: n.y * sgn, z: n.z * sgn };
  const palmUpDot = -n.y; // y aşağı olduğundan "yukarı" = -y
  let palmDir = 'yan';
  if (palmUpDot > cfg.palmDot) palmDir = 'yukarı';
  else if (palmUpDot < -cfg.palmDot) palmDir = 'aşağı';
  else if (Math.abs(n.z) > 0.6) palmDir = n.z < 0 ? 'kameraya' : 'karşıya';

  // poz sınıflandırma (öncelik sırası önemli)
  const others3Curl = curl[1] && curl[2] && curl[3];
  const others3NotExt = !ext[1] && !ext[2] && !ext[3];
  let pose = 'OTHER';
  if (curl[0] && others3Curl && thumbExt && thumbDownDot > cfg.thumbDownDot) pose = 'THUMB_DOWN';
  else if (ext[0] && ext[1] && ext[2] && ext[3]) pose = 'OPEN';
  else if (ratio[0] < cfg.extCurl && others3Curl) pose = 'FIST';
  else if (pinch < cfg.keyPinch && others3NotExt) pose = 'KEY';
  else if (ext[0] && others3Curl) pose = 'POINT';
  else if (ext[0] && ext[1] && ext[2]) pose = 'OPEN'; // serçe yarı kapalı olsa da açık say

  const center = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + px[i].x / 5, y: a.y + px[i].y / 5 }), { x: 0, y: 0 });
  const roll = Math.atan2(px[17].y - px[5].y, px[17].x - px[5].x) * 180 / Math.PI;
  // hand size in image for "pull" (bbox diagonal)
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const p of px) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
  const size = Math.hypot(maxx - minx, maxy - miny);
  const tapM = (px[8].y - px[5].y) / palmPx; // parmak ucu kökün ne kadar altında

  return {
    pose, ratio, thumbFar, pinch, thumbDownDot, palmUpDot, palmDir, normal: n,
    center, roll, size, palmPx: Math.max(palmPx, 0.4 * size), tapM, tip: { x: lm[8].x, y: lm[8].y }, handLabel,
  };
}

export class GestureEngine {
  constructor(opts = {}) {
    this.cfg = { ...DEFAULTS, ...(opts.cfg || {}) };
    this.mirrored = !!opts.mirrored;   // ön kamera
    this.palmFlip = !!opts.palmFlip;
    this.onGesture = opts.onGesture || (() => {});
    this.reset();
  }
  set(k, v) { this.cfg[k] = v; }
  reset() {
    this.hist = [];          // {t, pose, x, y, size, palm, roll}
    this.lastSeen = -1e9;
    this.lastFire = -1e9;
    this.swipeLockUntil = -1e9;
    this.poseSince = { pose: 'NONE', t: 0 };
    this.lastOpenT = -1e9;
    this.key = null;         // {t0, roll0, prevRoll, acc}
    this.grab = null;        // {t0, y0, palm}
    this.tap = { base: null, down: false, tDown: 0, lastTap: -1e9, lastPointT: -1e9 };
    this.vol = { mode: null, since: 0, refY: 0 };
    this.thumbStart = null;
    this.progress = { key: 0, thumb: 0, grab: 0 };
    this.last = null;
  }

  _fire(id, t, extra = {}) {
    this.lastFire = t;
    const ev = { ...GESTURES[id], t, ...extra };
    this.onGesture(ev);
    return ev;
  }

  // dt'de pozun sürekli olduğu süre
  _held(pose, t) { return this.poseSince.pose === pose ? t - this.poseSince.t : 0; }

  /** Her kare çağrılır. f = analyzeHand() sonucu ya da null (el yok). t = ms. */
  update(f, t, W, H) {
    const c = this.cfg, s = c.sens;
    const fired = [];
    if (!f) {
      if (t - this.lastSeen > c.lostMs) {
        this.key = null; this.grab = null; this.thumbStart = null; this.vol.mode = null;
        this.poseSince = { pose: 'NONE', t };
        this.progress = { key: 0, thumb: 0, grab: 0 };
        this.hist = [];
      }
      this.last = null;
      return fired;
    }
    this.lastSeen = t;
    this.last = f;
    if (f.pose !== this.poseSince.pose) {
      // kısa titreşimleri yut: önceki poz 1-2 kare kaybolduysa sayaç sıfırlanmasın
      this.poseSince = { pose: f.pose, t };
    }
    if (f.pose === 'OPEN') this.lastOpenT = t;
    this.hist.push({ t, pose: f.pose, x: f.center.x, y: f.center.y, size: f.size, palm: f.palmPx, roll: f.roll });
    while (this.hist.length && t - this.hist[0].t > 1500) this.hist.shift();

    const unlocked = t - this.lastFire > c.globalLockMs;
    const thrH = (frac, palmMult) => Math.min(frac * H, palmMult * f.palmPx) / s;
    const thrW = (frac, palmMult) => Math.min(frac * W, palmMult * f.palmPx) / s;

    // ---------- 1. ANAHTAR ----------
    if (f.pose === 'KEY') {
      if (!this.key && this._held('KEY', t) >= c.keyArmMs) {
        this.key = { t0: t, roll0: f.roll, prev: f.roll, acc: 0 };
      } else if (this.key) {
        let d = f.roll - this.key.prev; if (d > 180) d -= 360; if (d < -180) d += 360;
        this.key.acc += d; this.key.prev = f.roll;
        this.progress.key = clamp01(Math.abs(this.key.acc) / (c.keyAngle / s));
        if (Math.abs(this.key.acc) >= c.keyAngle / s && unlocked) {
          fired.push(this._fire('KEY_TURN', t, { angle: this.key.acc }));
          this.key = null; this.progress.key = 0;
        } else if (t - this.key.t0 > c.keyWindowMs) {
          this.key = null; this.progress.key = 0;
        }
      } else {
        this.progress.key = clamp01(this._held('KEY', t) / c.keyArmMs) * 0.15;
      }
    } else if (this.key && t - this.poseSince.t > c.lostMs) {
      this.key = null; this.progress.key = 0;
    } else if (!this.key) this.progress.key = 0;

    // ---------- 2. KAYDIRMA ----------
    if (unlocked && t > this.swipeLockUntil && (f.pose === 'OPEN')) {
      const tw = thrW(c.swipeFracW, c.swipePalm);
      for (const h of this.hist) {
        if (t - h.t > c.swipeWindowMs || h.pose !== 'OPEN') continue;
        const dx = f.center.x - h.x, dy = f.center.y - h.y;
        if (Math.abs(dx) >= tw && Math.abs(dy) < 0.5 * Math.abs(dx)) {
          let right = dx > 0; if (this.mirrored) right = !right;
          fired.push(this._fire(right ? 'SWIPE_RIGHT' : 'SWIPE_LEFT', t, { dx }));
          this.swipeLockUntil = t + c.swipeLockMs;
          this.vol.mode = null;
          break;
        }
        break; // yalnızca penceredeki en eski açık-el örneğine bak
      }
    }

    // ---------- 3. FIRLATMA ----------
    if (unlocked && !fired.length) {
      const tv = thrH(c.throwFracH, c.throwPalm);
      let fistStart = null;
      for (const h of this.hist) {
        if (t - h.t > c.throwWindowMs) { if (h.pose === 'FIST') fistStart = fistStart ?? h.t; else fistStart = null; continue; }
        if (h.pose === 'FIST') {
          fistStart = fistStart ?? h.t;
          const fistHeld = h.t - fistStart;
          const dy = f.center.y - h.y, dx = f.center.x - h.x;
          if (fistHeld >= c.fistMinMs && -dy >= tv && Math.abs(dx) < 0.6 * -dy && t - h.t >= 60) {
            fired.push(this._fire('THROW', t, { dy }));
            this.grab = null; this.progress.grab = 0;
            break;
          }
        } else fistStart = null;
      }
    }

    // ---------- 4. YAKALA VE KALDIR ----------
    if (f.pose === 'FIST' && !this.grab && this.poseSince.t === t && t - this.lastOpenT < c.grabOpenMs) {
      this.grab = { t0: t, y0: f.center.y, palm: f.palmPx };
    }
    if (this.grab) {
      const g = this.grab;
      const lift = g.y0 - f.center.y;
      const need = Math.min(c.grabLiftFracH * H, c.grabLiftPalm * g.palm) / s;
      this.progress.grab = clamp01(lift / need) * 0.7;
      if (f.pose !== 'FIST' && t - this.poseSince.t > c.lostMs) { this.grab = null; this.progress.grab = 0; }
      else if (t - g.t0 > c.grabTimeoutMs) { this.grab = null; this.progress.grab = 0; }
      else if (lift >= need && t - g.t0 >= c.grabMinMs) {
        // sabit tutma: son grabStillMs içinde hareket küçük mü?
        const recent = this.hist.filter(h => t - h.t <= c.grabStillMs);
        const span = recent.length ? recent[recent.length - 1].t - recent[0].t : 0;
        let mx = 0; for (const h of recent) mx = Math.max(mx, Math.hypot(h.x - f.center.x, h.y - f.center.y));
        const still = mx < c.grabStillPalm * g.palm * s;
        if (still) this.progress.grab = 0.7 + 0.3 * clamp01(span / c.grabStillMs);
        if (still && span >= c.grabStillMs * 0.9 && recent.every(h => h.pose === 'FIST') && unlocked) {
          fired.push(this._fire('GRAB_LIFT', t, { lift }));
          this.grab = null; this.progress.grab = 0;
        }
      }
    }

    // ---------- 5. ÇİFT DOKUNMA ----------
    const tp = this.tap;
    const tapCapable = f.ratio[1] < c.extCurl && f.ratio[2] < c.extCurl && f.ratio[3] < c.extCurl && f.ratio[0] > 1.1;
    if (f.pose === 'POINT') tp.lastPointT = t;
    if (tapCapable && t - tp.lastPointT < 500) {
      if (tp.base === null) tp.base = f.tapM;
      const d = f.tapM - tp.base;
      if (!tp.down) {
        if (d > c.tapDown / s) { tp.down = true; tp.tDown = t; }
        else tp.base = tp.base * 0.85 + f.tapM * 0.15; // sabitken taban değeri izle
      } else {
        if (d < c.tapUp / s) {
          tp.down = false;
          if (t - tp.tDown <= c.tapMaxMs) {
            if (t - tp.lastTap <= c.doubleTapMs) {
              fired.push(this._fire('DOUBLE_TAP', t, { x: f.tip.x, y: f.tip.y }));
              tp.lastTap = -1e9;
            } else tp.lastTap = t;
          }
        } else if (t - tp.tDown > c.tapMaxMs) { tp.down = false; tp.base = f.tapM; }
      }
    } else { tp.base = null; tp.down = false; }

    // ---------- 6. BAŞPARMAK AŞAĞI ----------
    if (f.pose === 'THUMB_DOWN') {
      if (this.thumbStart === null) this.thumbStart = t;
      this.progress.thumb = clamp01((t - this.thumbStart) / c.thumbHoldMs);
      if (t - this.thumbStart >= c.thumbHoldMs && unlocked) {
        fired.push(this._fire('THUMB_DOWN', t, { x: f.tip.x, y: f.tip.y }));
        this.thumbStart = null; this.progress.thumb = 0;
      }
    } else if (this.thumbStart !== null && t - this.poseSince.t > c.lostMs) {
      this.thumbStart = null; this.progress.thumb = 0;
    }

    // ---------- 7. SES ----------
    const openish = f.pose === 'OPEN';
    const want = openish ? (f.palmDir === 'yukarı' ? 'up' : f.palmDir === 'aşağı' ? 'down' : null) : null;
    const v = this.vol;
    if (want !== v.mode) { v.mode = want; v.since = t; v.refY = f.center.y; v.armed = false; }
    if (v.mode && t - v.since >= c.volHoldMs) {
      if (!v.armed) { v.armed = true; v.refY = f.center.y; }
      const step = c.volStepFracH * H / s; // avuç yukarıyken el kısaldığı için yalnızca kare yüksekliğine göre
      const dy = f.center.y - v.refY;
      if (v.mode === 'up' && -dy >= step) { fired.push(this._fire('VOL_UP', t)); v.refY = f.center.y; this.lastFire = -1e9; }
      if (v.mode === 'down' && dy >= step) { fired.push(this._fire('VOL_DOWN', t)); v.refY = f.center.y; this.lastFire = -1e9; }
    }

    // ---------- 8. KAPIYI KAPATMA ----------
    if (unlocked && !fired.length && f.pose === 'FIST') {
      for (const h of this.hist) {
        if (t - h.t > c.pullWindowMs) continue;
        if (h.pose !== 'FIST') continue;
        const ratio = f.size / (h.size || 1);
        const dy = Math.abs(f.center.y - h.y);
        if (ratio >= 1 + (c.pullRatio - 1) / s && dy < c.pullMaxDyPalm * h.palm * s) {
          fired.push(this._fire('PULL_CLOSE', t, { ratio }));
          this.grab = null; this.progress.grab = 0;
        }
        break;
      }
    }
    return fired;
  }
}
