/* Phone screens for the team kart race.
   Driver: pseudo-3D road view + hold-to-steer buttons.  Boosters: timing meter, team gauge, items, mini map. */
(function () {
  const T = window.KART_TRACK, D = window.KART_DRAW;
  const STEER_RATE = 1.7;
  const PERIOD = 1400, PERFECT = 0.07, GOOD = 0.18;
  const ITEM_EMOJI = { turbo: '🚀', banana: '🍌', snowball: '❄️', shield: '🛡' };

  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function mount(o) {
    // o: { main, game, pid, myTeam, team(id), t, L, esc, now, socket, meta, players() }
    const { t, L, esc } = o;
    const g0 = o.game, key = g0.key, laps = g0.laps || 2;
    const role = g0.drivers && g0.drivers[o.myTeam] === o.pid ? 'driver' : 'booster';
    const myTm = o.team(o.myTeam) || { color: '#e63946', emoji: '🎅', name: { ko: '', en: '' } };
    const driverName = (() => { const p = o.players().find(x => x.id === (g0.drivers || {})[o.myTeam]); return p ? p.name : ''; })();
    const buf = D.buffer();
    let alive = true, raf = 0, lastCount = null, msgTm = 0, finishedShown = false;

    const hudHtml = `<div class="kp-hud">
        <div class="kp-pos" id="kpPos">-</div>
        <div class="kp-mid"><div class="kp-team" style="--tc:${myTm.color}">${myTm.emoji} ${esc(L(myTm.name))}</div>
          <div class="kp-gauge"><div id="kpGauge"></div><span>${t('kGauge')}</span></div></div>
        <div class="kp-lap"><small>${t('kLap')}</small><b id="kpLap">1/${laps}</b></div>
      </div>`;

    if (role === 'driver') {
      o.main.innerHTML = `<div class="kp kp-driver" id="kpRoot">
        <canvas id="kpView"></canvas>
        ${hudHtml}
        <div class="kp-msg" id="kpMsg"></div>
        <div class="kp-count hidden" id="kpCount"></div>
        <div class="kp-steer"><button class="kp-btn" id="kpL" aria-label="left"><span>◀</span></button><button class="kp-btn" id="kpR" aria-label="right"><span>▶</span></button></div>
        <div class="kp-tip" id="kpTip">${t('kSteerTip')}</div>
      </div>`;
    } else {
      o.main.innerHTML = `<div class="kp kp-boost" id="kpRoot">
        ${hudHtml}
        <div class="kp-mapwrap"><canvas id="kpMap"></canvas><div class="kp-driver-tag">🏎 ${esc(driverName)}</div></div>
        <div class="kp-meter" id="kpMeter"><div class="kp-zone good"></div><div class="kp-zone perfect"></div><div class="kp-needle" id="kpNeedle"></div></div>
        <div class="kp-judge" id="kpJudge">${t('kTap')}</div>
        <button class="kp-tap" id="kpTap">TAP!</button>
        <div class="kp-itemrow">
          <div class="kp-charge"><small>${t('kCharge')}</small><div class="kp-pips" id="kpPips"></div></div>
          <button class="kp-item" id="kpItem" disabled><span class="kp-item-e">❔</span><span class="kp-item-t"></span></button>
        </div>
        <div class="kp-msg" id="kpMsg"></div>
        <div class="kp-count hidden" id="kpCount"></div>
      </div>`;
    }
    const $ = id => document.getElementById(id);
    const root = $('kpRoot');

    function msg(text, cls) {
      const el = $('kpMsg'); if (!el) return;
      el.className = 'kp-msg show ' + (cls || '');
      el.innerHTML = text;
      clearTimeout(msgTm); msgTm = setTimeout(() => { el.className = 'kp-msg'; }, 1400);
    }

    /* ---------- shared HUD ---------- */
    function hud() {
      const now = o.now();
      const cEl = $('kpCount'); if (!cEl) return;
      if (now < g0.startAt) {
        const c = Math.ceil((g0.startAt - now) / 1000);
        if (c !== lastCount) { lastCount = c; cEl.innerHTML = `<span class="pop">${c}</span>`; cEl.classList.remove('hidden'); SFX.play('count'); }
      } else if (lastCount !== 'go') {
        lastCount = 'go';
        if (now - g0.startAt < 1500) { cEl.innerHTML = `<span class="pop go">GO!</span>`; SFX.play('go'); setTimeout(() => cEl.classList.add('hidden'), 700); }
        else cEl.classList.add('hidden');
      }
      const smp = buf.sample(now - 120);
      const me = smp && smp.k[o.myTeam];
      if (!me) return;
      const ord = D.order(smp);
      const pos = ord.indexOf(me) + 1;
      $('kpPos').innerHTML = `${pos}<small>/${ord.length}</small>`;
      $('kpLap').textContent = me.finishMs ? '🏁' : `${Math.min(laps, Math.floor(Math.max(0, me.p) / T.L) + 1)}/${laps}`;
      const gEl = $('kpGauge');
      gEl.style.width = Math.max(0, Math.min(100, me.gauge)) + '%';
      gEl.parentElement.classList.toggle('on', !!(me.flags & 1));
      if (me.finishMs && !finishedShown) {
        finishedShown = true;
        msg(`${t('kFinish')} ${t('kPos', { n: pos })}<br><small>${D.fmtTime(me.finishMs)}</small>`, 'big');
        if (pos <= 3) FX.confetti(pos === 1 ? 160 : 80);
        SFX.play(pos === 1 ? 'fanfare' : 'bonus');
        root.classList.add('finished');
      }
      if (smp.ff && !me.finishMs) {
        const left = Math.ceil((smp.ff - now) / 1000);
        if (left >= 0 && left <= 20 && left % 5 === 0 && hud._ff !== left) { hud._ff = left; msg('⏳ ' + t('kLastCall', { s: left })); }
      }
    }
    const hudIv = setInterval(hud, 100);

    /* =========================================================
       DRIVER
       ========================================================= */
    let steerL = false, steerR = false, sentSteer = 0, lead = 0, lastFrame = 0, shakeUntil = 0;
    const stars = Array.from({ length: 60 }, (_, i) => [hash(i), hash(i + 99) * 0.9, hash(i + 7) * 1.5 + 0.5]);

    function steerVal() { return (steerR ? 1 : 0) - (steerL ? 1 : 0); }
    function sendSteer(force) {
      const d = steerVal();
      if (d !== sentSteer || force) { sentSteer = d; o.socket.emit('kart:steer', { key, d }); }
    }
    let steerIv = 0;
    if (role === 'driver') {
      const bind = (el, set) => {
        const ids = new Set();
        const upd = () => { set(ids.size > 0); el.classList.toggle('on', ids.size > 0); sendSteer(); };
        el.addEventListener('pointerdown', e => { e.preventDefault(); ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch (x) { } SFX.unlock(); upd(); });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => el.addEventListener(ev, e => { ids.delete(e.pointerId); upd(); }));
        el.addEventListener('contextmenu', e => e.preventDefault());
      };
      bind($('kpL'), v => { steerL = v; });
      bind($('kpR'), v => { steerR = v; });
      steerIv = setInterval(() => sendSteer(true), 1000);
    }
    const onKey = e => {
      if (role !== 'driver') return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const down = e.type === 'keydown';
        if (e.key === 'ArrowLeft') steerL = down; else steerR = down;
        sendSteer();
      }
    };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

    function drawDriver() {
      const cvs = $('kpView'); if (!cvs) return;
      const W = cvs.clientWidth, H = cvs.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cvs.width !== Math.round(W * dpr) || cvs.height !== Math.round(H * dpr)) { cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr); }
      const g = cvs.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const now = o.now();
      const tf = performance.now(), dt = Math.min(0.1, (tf - (lastFrame || tf)) / 1000); lastFrame = tf;
      const smp = buf.sample(now - 90);
      const me = smp && smp.k[o.myTeam];
      // local steering prediction to hide network lag
      if (me) {
        const srv = me.steer || 0;
        const local = now < g0.startAt || (me.flags & 4) || me.finishMs ? 0 : steerVal();
        lead += (local - srv) * STEER_RATE * dt;
        lead -= lead * Math.min(1, dt / 0.22);
        lead = Math.max(-0.5, Math.min(0.5, lead));
      }
      const hor = H * 0.36;
      const heading = me ? T.at(me.p).heading : 0;
      let sx0 = 0, sy0 = 0;
      if (me && (me.flags & 8)) shakeUntil = Math.max(shakeUntil, tf + 250);
      if (tf < shakeUntil) { sx0 = (Math.random() - 0.5) * 10; sy0 = (Math.random() - 0.5) * 6; }
      g.save(); g.translate(sx0, sy0);
      // sky
      const sky = g.createLinearGradient(0, 0, 0, hor);
      sky.addColorStop(0, '#07122a'); sky.addColorStop(1, '#2d5288');
      g.fillStyle = sky; g.fillRect(-10, -10, W + 20, hor + 12);
      g.fillStyle = '#fff';
      const pan = (heading / (Math.PI * 2)) * W * 2.5;
      stars.forEach(([a, b, r]) => { const x = ((a * W * 2 - pan * 0.3) % W + W) % W; g.globalAlpha = 0.5 + 0.5 * Math.sin(tf * 0.002 + a * 50); g.fillRect(x, b * hor * 0.8, r, r); });
      g.globalAlpha = 1;
      g.fillStyle = '#fff6d5'; g.beginPath(); g.arc(((W * 0.8 - pan * 0.5) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.2, hor * 0.3, Math.max(12, W * 0.05), 0, Math.PI * 2); g.fill();
      // mountains (parallax)
      [['#3a5d90', 0.55, 0.6], ['#5479ad', 0.8, 0.35]].forEach(([col, sp, hh]) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(-10, hor + 2);
        const off = pan * sp, seg = W / 5;
        for (let i = -1; i <= 7; i++) {
          const x = i * seg - ((off % seg) + seg) % seg;
          const idx = i + Math.floor(off / seg);
          g.lineTo(x, hor - (0.3 + hash(idx + hh * 10) * 0.7) * hor * hh * 0.5);
        }
        g.lineTo(W + 10, hor + 2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.5)';
      });
      // ground
      g.fillStyle = '#e7eff9'; g.fillRect(-10, hor, W + 20, H - hor + 10);
      if (!me) { g.restore(); return; }

      const x = Math.max(-1.15, Math.min(1.15, me.x + lead));
      const s0 = me.p, camX = x * T.HALF;
      const boosting = !!(me.flags & 1);
      const FOCAL = W * 0.16 * (boosting ? 0.9 : 1);
      const z0 = 10, CH = (H - hor) * z0 / FOCAL * 0.92;
      const N = 96, SEG = 7;
      const segs = [];
      let th = 0, X = 0;
      for (let n = 0; n <= N; n++) {
        const z = z0 + n * SEG, s = s0 + z, sc = FOCAL / z;
        segs.push({ z, s, sc, sx: W / 2 + (X - camX) * sc, sy: hor + CH * sc });
        th += T.curv(s) * SEG; X += Math.sin(th) * SEG;
      }
      const trap = (a, b, l0, l1, col) => {
        g.fillStyle = col; g.beginPath();
        g.moveTo(a.sx + l0 * T.HALF * a.sc, a.sy); g.lineTo(a.sx + l1 * T.HALF * a.sc, a.sy);
        g.lineTo(b.sx + l1 * T.HALF * b.sc, b.sy + 0.6); g.lineTo(b.sx + l0 * T.HALF * b.sc, b.sy + 0.6); g.closePath(); g.fill();
      };
      for (let n = N - 1; n >= 0; n--) {
        const a = segs[n + 1], b = segs[n];   // a = far edge, b = near edge
        const sm = T.mod(b.s);
        const alt = Math.floor(b.s / 26) % 2;
        g.fillStyle = alt ? '#eef4fb' : '#dde8f5';
        g.fillRect(-10, a.sy, W + 20, b.sy - a.sy + 1);
        trap(a, b, -1.25, -1, Math.floor(b.s / 18) % 2 ? '#e63946' : '#ffffff');
        trap(a, b, 1, 1.25, Math.floor(b.s / 18) % 2 ? '#e63946' : '#ffffff');
        trap(a, b, -1, 1, alt ? '#6b7484' : '#636c7b');
        if (Math.floor(b.s / 36) % 2 === 0) trap(a, b, -0.035, 0.035, 'rgba(255,255,255,.85)');
        if (sm < 20 || sm > T.L - 2) {
          for (let c = 0; c < 8; c++) trap(a, b, -1 + c * 0.25, -0.75 + c * 0.25, (c + Math.floor(b.s / 7)) % 2 ? '#111' : '#fff');
        }
        T.PADS.forEach(pd => {
          const d = T.ds(pd.s, sm);
          if (d > -13 && d < 13) {
            trap(a, b, pd.x - 0.3, pd.x + 0.3, Math.floor((d + 13) / 6) % 2 ? '#ffd166' : '#ff9f1c');
          }
        });
      }
      // fog near horizon
      const fog = g.createLinearGradient(0, hor, 0, hor + 30);
      fog.addColorStop(0, 'rgba(210,225,245,.9)'); fog.addColorStop(1, 'rgba(210,225,245,0)');
      g.fillStyle = fog; g.fillRect(0, hor, W, 30);

      // sprites
      const zMax = z0 + N * SEG;
      const where = d => {
        const u = (d - z0) / SEG; if (u < 0 || u >= N) return null;
        const i = Math.floor(u), f = u - i, A = segs[i], B = segs[i + 1];
        return { sx: A.sx + (B.sx - A.sx) * f, sy: A.sy + (B.sy - A.sy) * f, sc: A.sc + (B.sc - A.sc) * f };
      };
      const spr = [];
      const sm0 = T.mod(s0);
      const fwd = s => { let d = T.mod(s) - sm0; if (d < 0) d += T.L; return d; };
      // roadside trees & decorations
      const sp = 44;
      for (let j = Math.floor((s0 + z0) / sp); j * sp < s0 + zMax; j++) {
        const h1 = hash(j), h2 = hash(j + 1000), h3 = hash(j + 2000);
        const side = h1 < 0.5 ? -1 : 1;
        const d = j * sp + h3 * 20 - s0;
        spr.push({ d, lat: side * (1.55 + h2 * 1.4), ch: h3 < 0.75 ? '🎄' : h3 < 0.85 ? '⛄' : h3 < 0.93 ? '🎁' : '🦌', size: h3 < 0.75 ? 64 : 34 });
        if (hash(j + 3000) < 0.35) spr.push({ d: d + 18, lat: -side * (1.6 + hash(j + 4000) * 1.6), ch: '🎄', size: 58 });
      }
      T.OBSTACLES.forEach(ob => spr.push({ d: fwd(ob.s), lat: ob.x, ch: '⛄', size: 34 }));
      (smp.b || []).forEach(b => spr.push({ d: fwd(b[1]), lat: b[2], ch: '🍌', size: 20 }));
      Object.values(smp.k).forEach(k => {
        if (k.teamId === o.myTeam) return;
        const d = k.p - s0;
        if (d > 4 && d < zMax) spr.push({ d, lat: k.x, kart: k, size: 40 });
      });
      spr.filter(s => s.d > z0 && s.d < zMax).sort((a, b) => b.d - a.d).forEach(s => {
        const w = where(s.d); if (!w) return;
        const px = w.sx + s.lat * T.HALF * w.sc, size = s.size * w.sc;
        if (px < -size || px > W + size) return;
        if (s.kart) {
          const tm = o.team(s.kart.teamId);
          if (tm) D.rear(g, px, w.sy, size, tm.color, tm.emoji, { boost: s.kart.flags & 1, shield: s.kart.flags & 16, slow: s.kart.flags & 2, spin: s.kart.flags & 4 ? tf * 0.02 : 0, t: tf });
          if (tm && size > 18) {
            g.font = `${Math.max(10, size * 0.28)}px Jua, sans-serif`; g.textAlign = 'center'; g.fillStyle = tm.color;
            g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.strokeText(L(tm.name), px, w.sy - size * 1.05); g.fillText(L(tm.name), px, w.sy - size * 1.05);
          }
        } else D.emoji(g, s.ch, px, w.sy - size * 0.45, size);
      });

      // speed lines while boosting
      if (boosting) {
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const a = hash(i + Math.floor(tf / 60)) * Math.PI * 2, r0 = W * 0.35, r1 = W * (0.6 + hash(i + 5) * 0.4);
          g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, hor + 40 + Math.sin(a) * r0 * 0.6); g.lineTo(W / 2 + Math.cos(a) * r1, hor + 40 + Math.sin(a) * r1 * 0.6); g.stroke();
        }
      }
      // own kart
      const kw = Math.min(W * 0.36, 190);
      const bob = Math.sin(tf * 0.025) * (me.v > 20 ? 1.5 : 0);
      D.rear(g, W / 2, H - H * 0.17 + bob, kw, myTm.color, myTm.emoji, {
        tilt: steerVal(), boost: boosting, shield: me.flags & 16, slow: me.flags & 2, spin: me.flags & 4 ? tf * 0.015 : 0,
        brakeLights: !!(me.flags & 14), t: tf
      });
      g.restore();
      // speed readout
      const spd = $('kpTip');
      if (spd && now > g0.startAt + 3000) spd.textContent = `${t('kSpeed')} ${Math.round(me.v * 0.9)} km/h`;
    }

    /* =========================================================
       BOOSTER
       ========================================================= */
    let lastPass = null, charge = 0, item = null, busy = false;
    const t0 = performance.now();
    function setItemUi() {
      const pips = $('kpPips'), btn = $('kpItem'); if (!pips) return;
      pips.innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < charge || item ? 'on' : ''}"></i>`).join('');
      btn.disabled = !item;
      btn.classList.toggle('ready', !!item);
      btn.querySelector('.kp-item-e').textContent = item ? ITEM_EMOJI[item] : '❔';
      btn.querySelector('.kp-item-t').innerHTML = item ? `<b>${t('item_' + item)}</b><small>${t('itemd_' + item)}</small><em>${t('kUse')}</em>` : '';
    }
    function judge() {
      const el = performance.now() - t0;
      const ph = (el % PERIOD) / PERIOD;
      const u = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      const pass = Math.round((el / PERIOD - 0.25) * 2);
      return { d: Math.abs(u - 0.5), pass };
    }
    function tap() {
      const now = o.now();
      if (now < g0.startAt || finishedShown) return;
      const { d, pass } = judge();
      if (pass === lastPass) return;
      lastPass = pass;
      const q = d < PERFECT ? 2 : d < GOOD ? 1 : 0;
      const jEl = $('kpJudge');
      jEl.textContent = q === 2 ? t('kPerfect') : q === 1 ? t('kGood') : t('kMiss');
      jEl.className = 'kp-judge ' + (q === 2 ? 'perfect' : q === 1 ? 'good' : 'miss');
      void jEl.offsetWidth; jEl.classList.add('pop');
      SFX.play(q === 2 ? 'good' : q === 1 ? 'tap' : 'cut');
      if (q === 2 && navigator.vibrate) { try { navigator.vibrate(15); } catch (e) { } }
      const tb = $('kpTap'); tb.classList.remove('hit'); void tb.offsetWidth; tb.classList.add('hit');
      o.socket.emit('kart:hit', { key, q }, r => {
        if (!r || !r.ok) return;
        const had = item;
        charge = r.charge; item = r.item;
        if (item && !had) { SFX.play('bonus'); msg(`${ITEM_EMOJI[item]} ${t('item_' + item)}!`, 'item'); }
        setItemUi();
      });
    }
    function useItem() {
      if (!item || busy) return;
      busy = true;
      o.socket.emit('kart:item', { key }, r => {
        busy = false;
        if (r && r.ok) { SFX.play('whoosh'); msg(`${ITEM_EMOJI[item]} ${t('item_' + item)}!`, 'item'); item = null; charge = r.charge; setItemUi(); }
      });
    }
    let mapCache = null;
    function drawBooster() {
      const needle = $('kpNeedle'); if (!needle) return;
      const el = performance.now() - t0, ph = (el % PERIOD) / PERIOD, u = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      needle.style.left = (u * 100) + '%';
      const cvs = $('kpMap'); if (!cvs) return;
      const W = cvs.clientWidth, H = cvs.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cvs.width !== Math.round(W * dpr) || cvs.height !== Math.round(H * dpr)) { cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr); mapCache = null; }
      const g = cvs.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sc = Math.min((W - 24) / T.W, (H - 24) / T.H);
      const ox = (W - T.W * sc) / 2, oy = (H - T.H * sc) / 2;
      const P = (x, y) => [ox + x * sc, oy + y * sc];
      if (!mapCache) {
        mapCache = new Path2D();
        for (let i = 0; i <= T.M; i += 2) { const p = P(T.X[i % T.M], T.Y[i % T.M]); i ? mapCache.lineTo(p[0], p[1]) : mapCache.moveTo(p[0], p[1]); }
        mapCache.closePath();
      }
      g.clearRect(0, 0, W, H);
      g.lineJoin = 'round';
      g.strokeStyle = '#e63946'; g.lineWidth = Math.max(8, T.HALF * 2.5 * sc); g.stroke(mapCache);
      g.strokeStyle = '#5d6676'; g.lineWidth = Math.max(6, T.HALF * 2 * sc); g.stroke(mapCache);
      const st = P(T.X[0], T.Y[0]);
      g.fillStyle = '#fff'; g.fillRect(st[0] - 2, st[1] - T.HALF * sc, 4, T.HALF * 2 * sc);
      const smp = buf.sample(o.now() - 250);
      if (!smp) return;
      const list = Object.values(smp.k).sort((a, b) => (a.teamId === o.myTeam) - (b.teamId === o.myTeam));
      list.forEach(k => {
        const tm = o.team(k.teamId); if (!tm) return;
        const q = T.pos(k.p, k.x), p = P(q.x, q.y);
        const mine = k.teamId === o.myTeam;
        const r = mine ? 13 : 8;
        g.fillStyle = tm.color; g.strokeStyle = '#fff'; g.lineWidth = mine ? 3 : 2;
        g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fill(); g.stroke();
        D.emoji(g, tm.emoji, p[0], p[1] + 1, mine ? 15 : 10);
        if (mine && (k.flags & 1)) D.emoji(g, '🔥', p[0] - 14, p[1] - 12, 14);
      });
    }

    if (role === 'booster') {
      const tb = $('kpTap');
      tb.addEventListener('pointerdown', e => { e.preventDefault(); SFX.unlock(); tap(); });
      $('kpMeter').addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
      $('kpItem').addEventListener('click', useItem);
      setItemUi();
      o.socket.emit('kart:me', { key }, r => { if (r && r.role === 'booster') { charge = r.charge; item = r.item; setItemUi(); } });
    }

    function frame() {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (role === 'driver') drawDriver(); else drawBooster();
    }
    raf = requestAnimationFrame(frame);
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }

    return {
      onKart(s) { if (s.key === key) buf.push(s); },
      onFx(f) {
        if (f.key !== key) return;
        const mine = f.team === o.myTeam;
        if (f.type === 'boost' && mine) { msg(t('kBoost'), 'boost'); SFX.play('whoosh'); }
        else if (f.type === 'spin' && mine) { msg(t('kSpin')); SFX.play('bad'); }
        else if (f.type === 'wall' && mine && role === 'driver') { msg(t('kWall')); SFX.play('tap'); shakeUntil = performance.now() + 300; }
        else if (f.type === 'block' && mine) { msg(t('kBlocked')); SFX.play('ding'); }
        else if (f.type === 'item' && f.item === 'snowball' && f.target === o.myTeam) { msg(t('kSlow')); SFX.play('bad'); }
        else if (f.type === 'item' && mine && f.who) msg(`${esc(f.who)}: ${t('item_' + f.item)}`, 'item');
        else if (f.type === 'pad' && mine && role === 'driver') SFX.play('whoosh');
      },
      destroy() {
        alive = false; cancelAnimationFrame(raf); clearInterval(hudIv); clearInterval(steerIv); clearTimeout(msgTm);
        window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
        if (role === 'driver' && sentSteer !== 0) o.socket.emit('kart:steer', { key, d: 0 });
      }
    };
  }

  window.KART_PLAYER = { mount };
})();
