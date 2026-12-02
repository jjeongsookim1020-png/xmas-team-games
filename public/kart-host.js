/* Big-screen view of the team kart race: tilted 3D-style circuit + live standings. */
(function () {
  const T = window.KART_TRACK, D = window.KART_DRAW;

  function mount(o) {
    // o: { stage, game, team(id), t, L, esc, now, meta, players }
    const { t, L, esc } = o;
    const g0 = o.game;
    const laps = g0.laps || 2;
    const drivers = g0.drivers || {};
    const teamIds = Object.keys(drivers);
    const pname = pid => { const p = o.players().find(x => x.id === pid); return p ? p.name : ''; };

    o.stage.innerHTML = `<div class="kr">
      <div class="kr-main" id="krMain">
        <canvas id="krCanvas"></canvas>
        <div class="kr-head"><div class="kr-title">${o.meta.emoji} ${esc(L(o.meta.name))}</div><div class="race-timer" id="rTimer"></div></div>
        <div class="kr-call hidden" id="krCall"></div>
        <div class="race-count hidden" id="rCount"></div>
      </div>
      <div class="kr-side card">
        <div class="kr-side-title">🏁 ${t('standings')} <span class="muted">${laps} ${t('kLap')}</span></div>
        <div class="kr-rank ${teamIds.length > 6 ? 'dense' : ''}" id="krRank"></div>
        <div class="kr-feed" id="krFeed"></div>
      </div>
    </div>`;

    const cvs = document.getElementById('krCanvas'), main = document.getElementById('krMain');
    const g = cvs.getContext('2d');
    const buf = D.buffer();
    let W = 0, H = 0, dpr = 1, proj = null, stat = null, raf = 0, alive = true;
    let lastCount = null, lastRankHtml = '', rankTm = 0;
    const shots = [], pops = [];
    const feed = [];

    /* ---------- projection (tilted plane) ---------- */
    // fit the camera to the circuit itself (not the whole snow field) so karts are as big as possible
    let bb = null;
    function bounds() {
      if (bb) return bb;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < T.M; i++) { x0 = Math.min(x0, T.X[i]); x1 = Math.max(x1, T.X[i]); y0 = Math.min(y0, T.Y[i]); y1 = Math.max(y1, T.Y[i]); }
      const m = T.HALF * 1.4 + 30;
      return (bb = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2 + m, hh: (y1 - y0) / 2 + m + 30 });
    }
    function makeProj() {
      const b = bounds();
      const th = 0.56, sn = Math.sin(th), cs = Math.cos(th), Dz = 1500;
      const sNear = Dz / (Dz - b.hh * sn), sFar = Dz / (Dz + b.hh * sn);
      const F = Math.min(W * 0.98 / (2 * b.hw * sNear), H * 0.84 / (b.hh * cs * (sNear + sFar)));
      const cx = W / 2, cy = H * 0.985 - b.hh * cs * sNear * F;
      const P = (x, y) => { const yc = y - b.cy, s = Dz / (Dz - yc * sn); return [cx + (x - b.cx) * s * F, cy + yc * cs * s * F, s * F]; };
      P.farY = cy - b.hh * cs * sFar * F;
      P.F = F;
      return P;
    }
    function resize() {
      const r = main.getBoundingClientRect();
      W = Math.max(300, r.width); H = Math.max(200, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cvs.width = W * dpr; cvs.height = H * dpr; cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
      proj = makeProj();
      stat = buildStatic();
    }

    /* ---------- static layer ---------- */
    function edge(s, x) { const q = T.pos(s, x); return proj(q.x, q.y); }
    function quad(c, a, b, cc, d) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(cc[0], cc[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill(); }
    function buildStatic() {
      const off = document.createElement('canvas');
      off.width = W * dpr; off.height = H * dpr;
      const c = off.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // sky
      const sky = c.createLinearGradient(0, 0, 0, proj.farY + 20);
      sky.addColorStop(0, '#0b1a33'); sky.addColorStop(1, '#27497a');
      c.fillStyle = sky; c.fillRect(0, 0, W, proj.farY + 30);
      // moon + mountains
      c.fillStyle = '#fff6d5'; c.beginPath(); c.arc(W * 0.86, Math.max(26, proj.farY * 0.35), Math.max(14, proj.farY * 0.18), 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3c5f91';
      c.beginPath(); c.moveTo(0, proj.farY + 10);
      for (let i = 0; i <= 12; i++) c.lineTo(W * i / 12, proj.farY - (i % 2 ? 0.55 : 0.2) * Math.max(30, proj.farY * 0.55));
      c.lineTo(W, proj.farY + 10); c.closePath(); c.fill();
      c.fillStyle = '#e9f2fc';
      // ground (snow field)
      const gA = proj(-500, -40), gB = proj(2100, -40), gC = proj(2100, 960), gD = proj(-500, 960);
      const grd = c.createLinearGradient(0, gA[1], 0, H);
      grd.addColorStop(0, '#cfdff2'); grd.addColorStop(1, '#f4f8fd');
      c.fillStyle = grd; quad(c, gA, gB, gC, gD);
      c.fillRect(0, gA[1], W, H - gA[1]);
      // snow sparkles
      let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      c.fillStyle = 'rgba(160,190,225,.45)';
      for (let i = 0; i < 260; i++) { const p = proj(rnd() * 1700 - 50, rnd() * 940 - 20); c.fillRect(p[0], p[1], 2 * p[2] * 2, 1.2 * p[2] * 2); }
      // curbs (alternating red / white) then road
      const step = 3;
      for (let i = 0, n = 0; i < T.M; i += step, n++) {
        const s0 = i * T.DS, s1 = (i + step) * T.DS;
        c.fillStyle = Math.floor(s0 / 28) % 2 ? '#e63946' : '#ffffff';
        quad(c, edge(s0, 1.22), edge(s1, 1.22), edge(s1, 0.98), edge(s0, 0.98));
        quad(c, edge(s0, -1.22), edge(s1, -1.22), edge(s1, -0.98), edge(s0, -0.98));
      }
      c.fillStyle = '#5d6676';
      c.beginPath();
      for (let i = 0; i <= T.M; i++) { const p = edge(i * T.DS, 1); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
      c.closePath();
      for (let i = 0; i <= T.M; i++) { const p = edge(i * T.DS, -1); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
      c.closePath();
      c.fill('evenodd');
      // asphalt texture: darker inner lane
      c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
      // center dashes
      c.fillStyle = 'rgba(255,255,255,.75)';
      for (let s = 0; s < T.L; s += 46) quad(c, edge(s, -0.04), edge(s + 20, -0.04), edge(s + 20, 0.04), edge(s, 0.04));
      // start / finish checkers
      for (let r = 0; r < 2; r++) for (let col = 0; col < 8; col++) {
        c.fillStyle = (r + col) % 2 ? '#111' : '#fff';
        const x0 = -1 + col * 0.25, s0 = -10 + r * 10;
        quad(c, edge(s0, x0), edge(s0 + 10, x0), edge(s0 + 10, x0 + 0.25), edge(s0, x0 + 0.25));
      }
      // boost pads
      T.PADS.forEach(pd => {
        c.fillStyle = 'rgba(255,209,102,.9)';
        quad(c, edge(pd.s - 13, pd.x - 0.3), edge(pd.s + 13, pd.x - 0.3), edge(pd.s + 13, pd.x + 0.3), edge(pd.s - 13, pd.x + 0.3));
        c.fillStyle = '#e85d04';
        [-7, 4].forEach(o2 => {
          const a = edge(pd.s + o2, pd.x - 0.22), b = edge(pd.s + o2 + 8, pd.x), d = edge(pd.s + o2, pd.x + 0.22), e = edge(pd.s + o2 + 4, pd.x);
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
        });
      });
      // decorations, sorted back to front
      const deco = T.trees().map(tr => ({ ...tr, p: proj(tr.x, tr.y) }));
      T.OBSTACLES.forEach(ob => { const q = T.pos(ob.s, ob.x); deco.push({ kind: 'obstacle', p: proj(q.x, q.y), sz: 1 }); });
      // start arch poles
      deco.sort((a, b) => a.p[1] - b.p[1]).forEach(d => {
        const [x, y, sc] = d.p;
        if (d.kind === 'obstacle') { D.emoji(c, '⛄', x, y - 15 * sc * 2.0, 34 * sc * 2.0); return; }
        const ch = d.kind === 'tree' ? '🎄' : d.kind === 'snowman' ? '⛄' : '🎁';
        const size = (d.kind === 'tree' ? 44 : 30) * d.sz * sc * 2;
        c.fillStyle = 'rgba(40,60,100,.18)'; c.beginPath(); c.ellipse(x, y, size * 0.32, size * 0.09, 0, 0, Math.PI * 2); c.fill();
        D.emoji(c, ch, x, y - size * 0.42, size);
      });
      // start / finish arch
      const L1 = edge(0, -1.35), R1 = edge(0, 1.35);
      const ph = 64 * L1[2] * 1.6;
      c.strokeStyle = '#d9e2f0'; c.lineWidth = Math.max(3, 5 * L1[2] * 1.6);
      c.beginPath(); c.moveTo(L1[0], L1[1]); c.lineTo(L1[0], L1[1] - ph); c.moveTo(R1[0], R1[1]); c.lineTo(R1[0], R1[1] - ph); c.stroke();
      c.fillStyle = '#c1121f';
      const bh = ph * 0.32;
      c.beginPath(); c.moveTo(L1[0], L1[1] - ph); c.lineTo(R1[0], R1[1] - ph); c.lineTo(R1[0], R1[1] - ph + bh); c.lineTo(L1[0], L1[1] - ph + bh); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.font = `${Math.max(10, bh * 0.62)}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('START · FINISH', (L1[0] + R1[0]) / 2, (L1[1] + R1[1]) / 2 - ph + bh / 2);
      return off;
    }

    /* ---------- frame ---------- */
    function draw() {
      if (!alive) return;
      raf = requestAnimationFrame(draw);
      if (!stat) return;
      const now = o.now();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.drawImage(stat, 0, 0, W, H);
      const smp = buf.sample(now - 110);
      if (!smp) return;
      // bananas
      (smp.b || []).forEach(b => { const q = T.pos(b[1], b[2]); const p = proj(q.x, q.y); D.emoji(g, '🍌', p[0], p[1] - 9 * p[2] * 2, 24 * p[2] * 2); });
      // karts back to front
      const list = Object.values(smp.k).map(k => {
        const q = T.pos(k.p, k.x), q2 = T.pos(k.p + 6, k.x);
        const p = proj(q.x, q.y), p2 = proj(q2.x, q2.y);
        return { k, p, flip: p2[0] < p[0] - 0.01 };
      }).sort((a, b) => a.p[1] - b.p[1]);
      const ord = D.order(smp);
      list.forEach(({ k, p, flip }) => {
        const tm = o.team(k.teamId); if (!tm) return;
        const w = Math.max(38, 92 * p[2]);
        const f = k.flags;
        D.side(g, p[0], p[1], w, tm.color, tm.emoji, { flip, boost: f & 1, slow: f & 2, spin: f & 4 ? now * 0.02 : 0, wall: f & 8, shield: f & 16, t: now });
        // name tag
        const pos = ord.indexOf(k) + 1;
        const label = `${pos}. ${L(tm.name)}`;
        g.font = `${Math.max(12, w * 0.3)}px Jua, sans-serif`;
        const tw = g.measureText(label).width + 12, th = Math.max(16, w * 0.38), ty = p[1] - w * 0.98 - th;
        g.fillStyle = tm.color; D.rr(g, p[0] - tw / 2, ty, tw, th, th / 2); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, p[0], ty + th / 2 + 1);
        if (k.finishMs) D.emoji(g, '🏁', p[0] + tw / 2 + 8, ty + th / 2, th);
      });
      // snowball shots
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i], a = smp.k[s.from], b = smp.k[s.to];
        const u = (now - s.at) / 650;
        if (u >= 1 || !a || !b) { shots.splice(i, 1); continue; }
        const qa = T.pos(a.p, a.x), qb = T.pos(b.p, b.x);
        const pa = proj(qa.x, qa.y), pb = proj(qb.x, qb.y);
        const x = pa[0] + (pb[0] - pa[0]) * u, y = pa[1] + (pb[1] - pa[1]) * u - Math.sin(u * Math.PI) * 60 - 20;
        D.emoji(g, '❄️', x, y, 30);
      }
      // floating texts
      for (let i = pops.length - 1; i >= 0; i--) {
        const s = pops[i], k = smp.k[s.team], u = (now - s.at) / 1100;
        if (u >= 1 || !k) { pops.splice(i, 1); continue; }
        const q = T.pos(k.p, k.x), p = proj(q.x, q.y);
        g.globalAlpha = 1 - u;
        g.font = `${Math.max(18, 60 * p[2])}px Jua, sans-serif`; g.textAlign = 'center';
        g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(s.text, p[0], p[1] - 90 * p[2] - u * 40);
        g.fillStyle = s.color || '#ffd166'; g.fillText(s.text, p[0], p[1] - 90 * p[2] - u * 40);
        g.globalAlpha = 1;
      }
    }

    /* ---------- HUD (timer, countdown, standings) ---------- */
    function hud() {
      const now = o.now();
      const cEl = document.getElementById('rCount'), tEl = document.getElementById('rTimer'), call = document.getElementById('krCall');
      if (!cEl) return;
      if (now < g0.startAt) {
        const c = Math.ceil((g0.startAt - now) / 1000);
        if (c !== lastCount) { lastCount = c; cEl.innerHTML = `<span class="pop">${c}</span>`; cEl.classList.remove('hidden'); SFX.play('count'); }
        tEl.textContent = '0:00.0';
      } else {
        if (lastCount !== 'go') {
          lastCount = 'go';
          if (now - g0.startAt < 1500) { cEl.innerHTML = `<span class="pop go">GO!</span>`; SFX.play('go'); setTimeout(() => cEl.classList.add('hidden'), 800); }
          else cEl.classList.add('hidden');
        }
        tEl.textContent = D.fmtTime(now - g0.startAt);
      }
      const last = buf.latest();
      if (last && last.ff) {
        const left = Math.ceil((last.ff - now) / 1000);
        call.textContent = left > 0 ? '⏳ ' + t('kLastCall', { s: left }) : t('tallying');
        call.classList.remove('hidden');
        tEl.classList.toggle('hurry', left <= 5);
      }
    }
    function renderRank() {
      const smp = buf.sample(o.now() - 110);
      const el = document.getElementById('krRank'); if (!el) return;
      let html;
      if (!smp) html = teamIds.map(id => { const tm = o.team(id); return tm ? `<div class="krr" style="--tc:${tm.color}"><span class="krr-pos">-</span><span class="krr-name">${tm.emoji} ${esc(L(tm.name))}</span></div>` : ''; }).join('');
      else html = D.order(smp).map((k, i) => {
        const tm = o.team(k.teamId); if (!tm) return '';
        const lap = Math.min(laps, Math.floor(Math.max(0, k.p) / T.L) + 1);
        const pct = Math.max(0, Math.min(100, k.gauge));
        const icons = (k.flags & 1 ? '🔥' : '') + (k.flags & 16 ? '🛡' : '') + (k.flags & 4 ? '💫' : '') + (k.flags & 2 ? '❄️' : '');
        return `<div class="krr ${i === 0 ? 'lead' : ''}" style="--tc:${tm.color}">
          <span class="krr-pos">${i + 1}</span>
          <div class="krr-mid"><div class="krr-name">${tm.emoji} ${esc(L(tm.name))} <span class="krr-ic">${icons}</span></div>
          <div class="krr-sub">🏎 ${esc(pname(drivers[k.teamId]))}</div>
          <div class="krr-gauge"><div style="width:${pct}%"></div></div></div>
          <span class="krr-lap">${k.finishMs ? '🏁 ' + D.fmtTime(k.finishMs) : `${lap}/${laps}`}</span>
        </div>`;
      }).join('');
      if (html !== lastRankHtml) { el.innerHTML = html; lastRankHtml = html; }
    }
    function addFeed(text) {
      feed.unshift({ text, at: Date.now() });
      if (feed.length > 6) feed.pop();
      const el = document.getElementById('krFeed'); if (!el) return;
      el.innerHTML = feed.map((f, i) => `<div class="krf" style="opacity:${1 - i * 0.13}">${f.text}</div>`).join('');
    }

    resize();
    raf = requestAnimationFrame(draw);
    const hudIv = setInterval(hud, 100);
    rankTm = setInterval(renderRank, 250);
    hud(); renderRank();
    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    const tn = id => { const tm = o.team(id); return tm ? `<b style="color:${tm.color}">${tm.emoji} ${esc(L(tm.name))}</b>` : ''; };
    return {
      onKart(s) { if (s.key === g0.key) buf.push(s); },
      onFx(f) {
        if (f.key !== g0.key) return;
        const tm = o.team(f.team);
        switch (f.type) {
          case 'boost': SFX.play('whoosh'); pops.push({ team: f.team, text: 'BOOST!', at: o.now(), color: '#ffb703' }); addFeed('🔥 ' + t('kfBoost', { team: tn(f.team) })); break;
          case 'pad': pops.push({ team: f.team, text: '⚡', at: o.now() }); break;
          case 'spin': SFX.play('bad'); pops.push({ team: f.team, text: '💫', at: o.now() }); addFeed('💫 ' + t('kfSpin', { team: tn(f.team) })); break;
          case 'wall': SFX.play('tap'); break;
          case 'block': SFX.play('ding'); pops.push({ team: f.team, text: '🛡', at: o.now() }); addFeed(t('kfBlock', { team: tn(f.team) })); break;
          case 'lap': if (f.lap === laps) { SFX.play('ding'); addFeed('🔔 ' + t('kfLap', { team: tn(f.team) })); } break;
          case 'finish':
            SFX.play(f.order === 1 ? 'fanfare' : 'ding');
            if (f.order === 1) FX.confetti(120);
            addFeed('🏁 ' + t('kfFinish', { team: tn(f.team), n: f.order }));
            break;
          case 'item':
            SFX.play('pop');
            if (f.item === 'snowball' && f.target) { shots.push({ from: f.team, to: f.target, at: o.now() }); addFeed(t('kfSnow', { team: tn(f.team), target: tn(f.target) })); }
            else addFeed(t('kfItem', { who: esc(f.who || ''), team: tn(f.team), item: t('item_' + f.item) }));
            if (f.item === 'turbo') pops.push({ team: f.team, text: '🚀', at: o.now() });
            break;
        }
        void tm;
      },
      destroy() {
        alive = false; cancelAnimationFrame(raf); clearInterval(hudIv); clearInterval(rankTm);
        window.removeEventListener('resize', onResize);
      }
    };
  }

  window.KART_HOST = { mount };
})();
