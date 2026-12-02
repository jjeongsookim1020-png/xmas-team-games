/* The 10 touch mini-games played on phones.
   Each factory receives ctx and returns { start(), stop() }.
   ctx: body (element), add(delta), setScore(n), score, done(), float(x,y,text,color), t(key,vars), lang, duration */
(function () {
  function onTap(el, fn) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); fn(e); }, { passive: false });
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function rand(n) { return Math.floor(Math.random() * n); }
  function range(n) { return Array.from({ length: n }, (_, i) => i); }
  function shakeEl(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  const G = {};

  /* 1. Reindeer Tap Race */
  G.tap = function (ctx) {
    ctx.body.innerHTML = `<div class="tap-wrap"><button class="tap-btn" id="tapBtn"><span class="tap-emoji">🦌</span><span class="tap-label">TAP!</span></button></div>`;
    const b = ctx.body.querySelector('#tapBtn');
    let on = false, lastSnd = 0;
    onTap(b, e => {
      if (!on) return;
      ctx.add(1);
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      const t = performance.now();
      if (t - lastSnd > 80) { SFX.play('tap'); lastSnd = t; }
      if (Math.random() < 0.25) ctx.float(e.clientX, e.clientY, '+1', '#ffd166');
    });
    return { start() { on = true; }, stop() { on = false; } };
  };

  /* 2. Stop at 10 seconds */
  G.stop10 = function (ctx) {
    ctx.body.innerHTML = `<div class="stop-wrap">
      <div class="stop-time" id="st">0.00</div>
      <div class="stop-hint" id="sh">${ctx.t('stopHint')}</div>
      <button class="stop-btn" id="sb">STOP</button></div>`;
    const st = ctx.body.querySelector('#st'), sh = ctx.body.querySelector('#sh'), sb = ctx.body.querySelector('#sb');
    let on = false, raf = 0, t0 = 0;
    function loop() {
      const el = (performance.now() - t0) / 1000;
      if (el < 3) st.textContent = el.toFixed(2);
      else { st.textContent = '?.??'; st.classList.add('hidden-time'); }
      raf = requestAnimationFrame(loop);
    }
    onTap(sb, () => {
      if (!on) return;
      on = false; cancelAnimationFrame(raf);
      const el = (performance.now() - t0) / 1000;
      const diff = Math.abs(el - 10);
      const score = Math.max(0, Math.round(100 - diff * 50));
      st.classList.remove('hidden-time');
      st.textContent = el.toFixed(2);
      sh.innerHTML = ctx.t('stopResult', { d: (el >= 10 ? '+' : '-') + diff.toFixed(2) });
      sb.disabled = true;
      ctx.setScore(score);
      SFX.play(score >= 90 ? 'bonus' : score > 0 ? 'good' : 'bad');
      ctx.done();
    });
    return {
      start() { on = true; t0 = performance.now(); loop(); },
      stop() { on = false; cancelAnimationFrame(raf); }
    };
  };

  /* 3. Quick Draw (reaction) */
  G.reaction = function (ctx) {
    ctx.body.innerHTML = `<div class="rx idle" id="rx"><div class="rx-big" id="rxBig">${ctx.t('rxReady')}</div><div class="rx-sub" id="rxSub"></div><div class="rx-tries" id="rxTries"></div></div>`;
    const rx = ctx.body.querySelector('#rx'), big = ctx.body.querySelector('#rxBig'), sub = ctx.body.querySelector('#rxSub'), tries = ctx.body.querySelector('#rxTries');
    let n = 0, state = 'idle', goAt = 0, tm = 0;
    const results = [];
    function renderTries() { tries.innerHTML = range(3).map(i => `<span class="${i < results.length ? 'done' : ''}">${i < results.length ? results[i] : '·'}</span>`).join(''); }
    function next() {
      if (n >= 3) { state = 'end'; rx.className = 'rx show'; big.textContent = ctx.t('rxTotal', { s: ctx.score }); sub.textContent = ''; ctx.done(); return; }
      state = 'wait'; rx.className = 'rx wait';
      big.textContent = ctx.t('rxWait'); sub.textContent = (n + 1) + ' / 3';
      tm = setTimeout(() => {
        state = 'go'; goAt = performance.now(); rx.className = 'rx go';
        big.textContent = ctx.t('rxNow'); SFX.play('go');
        tm = setTimeout(() => { if (state === 'go') record(null, 'late'); }, 1500);
      }, 1100 + Math.random() * 2300);
    }
    function record(ms, why) {
      clearTimeout(tm);
      state = 'show';
      const pts = ms == null ? 0 : Math.max(0, Math.min(100, Math.round(130 - ms / 5)));
      results.push(pts); ctx.add(pts); n++;
      rx.className = 'rx show';
      big.textContent = ms != null ? ms + ' ms' : (why === 'early' ? ctx.t('rxEarly') : ctx.t('rxLate'));
      sub.textContent = '+' + pts;
      renderTries();
      setTimeout(next, 1200);
    }
    onTap(rx, () => {
      if (state === 'wait') { SFX.play('bad'); record(null, 'early'); }
      else if (state === 'go') { const ms = Math.round(performance.now() - goAt); SFX.play(ms < 300 ? 'bonus' : 'good'); record(ms); }
    });
    renderTries();
    return { start() { next(); }, stop() { clearTimeout(tm); state = 'end'; } };
  };

  /* 4. Snowflake Number Hunt (1-16) */
  G.numbers = function (ctx) {
    ctx.body.innerHTML = `<div class="nh"><div class="nh-next">${ctx.t('nextNum')} <b id="nhN">1</b></div><div class="grid g4 veiled" id="nhG"></div></div>`;
    const grid = ctx.body.querySelector('#nhG'), nEl = ctx.body.querySelector('#nhN');
    let next = 1, lock = false, on = false;
    function deal() {
      grid.innerHTML = shuffle(range(16).map(i => i + 1)).map(n => `<button class="cell flake" data-n="${n}">${n}</button>`).join('');
      next = 1; nEl.textContent = '1';
    }
    onTap(grid, e => {
      const c = e.target.closest('.cell');
      if (!c || !on || lock || c.classList.contains('ok')) return;
      const n = +c.dataset.n;
      if (n === next) {
        c.classList.add('ok'); ctx.add(1); SFX.play('tap'); next++;
        if (next > 16) { SFX.play('bonus'); lock = true; setTimeout(() => { deal(); lock = false; }, 250); }
        else nEl.textContent = next;
      } else {
        lock = true; c.classList.add('bad'); shakeEl(c); SFX.play('bad');
        setTimeout(() => { lock = false; c.classList.remove('bad'); }, 600);
      }
    });
    deal();
    return { start() { on = true; grid.classList.remove('veiled'); }, stop() { on = false; } };
  };

  /* 5. Find the Odd Ornament */
  G.oddcolor = function (ctx) {
    ctx.body.innerHTML = `<div class="oc"><div class="oc-info" id="ocI"></div><div class="grid" id="ocG"></div></div>`;
    const grid = ctx.body.querySelector('#ocG'), info = ctx.body.querySelector('#ocI');
    const SIZES = [2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7];
    let level = 0, odd = 0, on = false, lock = false;
    function deal() {
      const n = SIZES[Math.min(level, SIZES.length - 1)];
      const delta = Math.max(5, 24 - level * 1.6);
      const hue = rand(360), L = 48;
      const sat = 70 + rand(20);
      odd = rand(n * n);
      const base = `hsl(${hue},${sat}%,${L}%)`;
      const oddc = `hsl(${hue},${sat}%,${L + (Math.random() < 0.5 ? delta : -delta * 0.8)}%)`;
      grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
      grid.innerHTML = range(n * n).map(i => `<button class="orn" data-i="${i}" style="--c:${i === odd ? oddc : base}"></button>`).join('');
      info.textContent = ctx.t('ocLevel', { n: level + 1 });
    }
    onTap(grid, e => {
      const c = e.target.closest('.orn');
      if (!c || !on || lock) return;
      if (+c.dataset.i === odd) {
        ctx.add(1); level++; SFX.play('good');
        ctx.float(e.clientX, e.clientY, '+1', '#06d6a0');
        deal();
      } else {
        lock = true; SFX.play('bad'); shakeEl(grid);
        const o = grid.querySelector(`[data-i="${odd}"]`); if (o) o.classList.add('hint');
        setTimeout(() => { lock = false; deal(); }, 800);
      }
    });
    deal();
    grid.classList.add('veiled');
    return { start() { on = true; grid.classList.remove('veiled'); }, stop() { on = false; } };
  };

  /* 6. Twinkle Memory */
  G.memory = function (ctx) {
    ctx.body.innerHTML = `<div class="mem"><div class="mem-info" id="mI"></div><div class="grid" id="mG"></div></div>`;
    const grid = ctx.body.querySelector('#mG'), info = ctx.body.querySelector('#mI');
    let level = 1, phase = 'idle', target = new Set(), found = 0, tm = 0, count = 0;
    function round() {
      count = Math.min(2 + level, 14);
      const n = count <= 6 ? 4 : 5;
      grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
      grid.innerHTML = range(n * n).map(i => `<button class="bulb" data-i="${i}"></button>`).join('');
      target = new Set(shuffle(range(n * n)).slice(0, count));
      found = 0;
      phase = 'show';
      info.textContent = ctx.t('memShow', { l: level, n: count });
      target.forEach(i => grid.children[i].classList.add('lit'));
      SFX.play('join');
      tm = setTimeout(() => {
        target.forEach(i => grid.children[i].classList.remove('lit'));
        phase = 'input';
        info.textContent = ctx.t('memInput', { n: count });
      }, 900 + count * 170);
    }
    onTap(grid, e => {
      const c = e.target.closest('.bulb');
      if (!c || phase !== 'input' || c.classList.contains('ok')) return;
      const i = +c.dataset.i;
      if (target.has(i)) {
        c.classList.add('ok'); found++; SFX.play('tap');
        if (found === count) {
          phase = 'wait'; ctx.add(count); level++; SFX.play('good');
          ctx.float(e.clientX, e.clientY, '+' + count, '#ffd166');
          tm = setTimeout(round, 550);
        }
      } else {
        phase = 'wait'; c.classList.add('bad'); SFX.play('bad'); shakeEl(grid);
        target.forEach(j => { if (!grid.children[j].classList.contains('ok')) grid.children[j].classList.add('miss'); });
        tm = setTimeout(round, 1100);
      }
    });
    return { start() { round(); }, stop() { clearTimeout(tm); phase = 'end'; } };
  };

  /* 7. Catch the Elves (whack-a-mole) */
  G.whack = function (ctx) {
    ctx.body.innerHTML = `<div class="wh"><div class="wh-grid" id="whG">${range(9).map(i => `<div class="hole" data-i="${i}"><div class="mole"></div><div class="mound"></div></div>`).join('')}</div></div>`;
    const holes = [...ctx.body.querySelectorAll('.hole')];
    let on = false, t0 = 0, spawnTm = 0;
    const TYPES = { elf: { e: '🧝', p: 1 }, santa: { e: '🎅', p: 3 }, bomb: { e: '💣', p: -2 } };
    function progress() { return Math.min(1, (performance.now() - t0) / ctx.duration); }
    function hide(h) { clearTimeout(h._tm); h.classList.remove('up', 'hit'); h.dataset.type = ''; }
    function spawnOne() {
      const empty = holes.filter(h => !h.classList.contains('up'));
      if (!empty.length) return;
      const h = empty[rand(empty.length)];
      const r = Math.random();
      const type = r < 0.1 ? 'santa' : r < 0.32 ? 'bomb' : 'elf';
      h.dataset.type = type;
      h.querySelector('.mole').textContent = TYPES[type].e;
      h.classList.remove('hit'); h.classList.add('up');
      const life = 1150 - 450 * progress();
      h._tm = setTimeout(() => hide(h), life);
    }
    function loop() {
      if (!on) return;
      spawnOne();
      if (progress() > 0.4 && Math.random() < 0.35) spawnOne();
      spawnTm = setTimeout(loop, 720 - 330 * progress());
    }
    holes.forEach(h => onTap(h, e => {
      if (!on || !h.classList.contains('up') || h.classList.contains('hit')) return;
      const ty = TYPES[h.dataset.type]; if (!ty) return;
      ctx.add(ty.p);
      h.classList.add('hit');
      SFX.play(ty.p > 1 ? 'bonus' : ty.p > 0 ? 'pop' : 'boom');
      if (ty.p < 0) shakeEl(ctx.body.querySelector('#whG'));
      ctx.float(e.clientX, e.clientY, (ty.p > 0 ? '+' : '') + ty.p, ty.p > 0 ? '#ffd166' : '#ff4d6d');
      clearTimeout(h._tm); h._tm = setTimeout(() => hide(h), 220);
    }));
    return {
      start() { on = true; t0 = performance.now(); loop(); },
      stop() { on = false; clearTimeout(spawnTm); holes.forEach(hide); }
    };
  };

  /* 8. Gift Tower (stacking) */
  G.tower = function (ctx) {
    ctx.body.innerHTML = `<div class="tw"><div class="tw-info">${ctx.t('twNow')} <b id="twH">0</b> · ${ctx.t('twBest')} <b id="twB">0</b></div><canvas id="twc"></canvas><div class="tw-tap">${ctx.t('twTap')}</div></div>`;
    const cv = ctx.body.querySelector('#twc'), hEl = ctx.body.querySelector('#twH'), bEl = ctx.body.querySelector('#twB');
    const g = cv.getContext('2d');
    const BOX = ['#e63946', '#2a9d8f', '#4895ef', '#9b5de5', '#f4a261', '#06d6a0', '#ff70a6'];
    let W = 300, H = 400, dpr = Math.min(2, window.devicePixelRatio || 1);
    let stack, cur, falling = [], best = 0, on = false, raf = 0, last = 0, cam = 0, resetting = false;
    const BH = 30;
    function size() {
      const r = cv.getBoundingClientRect();
      W = Math.max(200, r.width); H = Math.max(240, r.height);
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function reset() {
      const w = W * 0.62;
      stack = [{ x: (W - w) / 2, w, c: '#8d6e63' }];
      cam = 0; spawn(); hEl.textContent = '0';
    }
    function spawn() {
      const top = stack[stack.length - 1];
      const dir = stack.length % 2 ? 1 : -1;
      cur = { w: top.w, x: dir > 0 ? -top.w * 0.4 : W - top.w * 0.6, dir, speed: Math.min(520, 170 + stack.length * 16), c: BOX[stack.length % BOX.length] };
    }
    function yOf(i) { return H - 24 - (i + 1) * BH + cam; }
    function drawBox(x, y, w, c) {
      g.fillStyle = c; g.fillRect(x, y, w, BH - 2);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, 5);
      g.fillStyle = '#ffd166';
      if (w > 14) g.fillRect(x + w / 2 - 3, y, 6, BH - 2);
      g.fillRect(x, y + BH / 2 - 3, w, 5);
    }
    function draw() {
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, H - 24 + cam, W, 40);
      stack.forEach((b, i) => drawBox(b.x, yOf(i), b.w, b.c));
      if (cur && !resetting) drawBox(cur.x, yOf(stack.length), cur.w, cur.c);
      falling.forEach(f => { g.globalAlpha = Math.max(0, f.a); drawBox(f.x, f.y, f.w, f.c); g.globalAlpha = 1; });
    }
    function frame(ts) {
      const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
      if (cur && !resetting) {
        cur.x += cur.dir * cur.speed * dt;
        if (cur.x + cur.w * 0.6 > W) { cur.x = W - cur.w * 0.6; cur.dir = -1; }
        if (cur.x < -cur.w * 0.4) { cur.x = -cur.w * 0.4; cur.dir = 1; }
      }
      const targetCam = Math.max(0, (stack.length + 1) * BH - H * 0.55);
      cam += (targetCam - cam) * Math.min(1, dt * 8);
      falling.forEach(f => { f.vy += 900 * dt; f.y += f.vy * dt; f.a -= dt * 0.9; });
      falling = falling.filter(f => f.a > 0 && f.y < H + 50);
      draw();
      if (on || falling.length) raf = requestAnimationFrame(frame);
    }
    function drop(e) {
      if (!on || resetting || !cur) return;
      const top = stack[stack.length - 1];
      const L = Math.max(cur.x, top.x), R = Math.min(cur.x + cur.w, top.x + top.w);
      const ov = R - L;
      const y = yOf(stack.length);
      if (ov <= 0) {
        falling.push({ x: cur.x, y, w: cur.w, c: cur.c, vy: 0, a: 1 });
        SFX.play('bad'); resetting = true; shakeEl(cv);
        ctx.float(e.clientX, e.clientY, ctx.t('twFail'), '#ff4d6d');
        setTimeout(() => { resetting = false; reset(); }, 750);
        return;
      }
      if (Math.abs(cur.x - top.x) < 6) {
        stack.push({ x: top.x, w: top.w, c: cur.c });
        SFX.play('bonus'); ctx.float(e.clientX, e.clientY, 'PERFECT!', '#ffd166');
      } else {
        if (cur.x < top.x) falling.push({ x: cur.x, y, w: top.x - cur.x, c: cur.c, vy: 0, a: 1 });
        else falling.push({ x: top.x + top.w, y, w: cur.x + cur.w - (top.x + top.w), c: cur.c, vy: 0, a: 1 });
        stack.push({ x: L, w: ov, c: cur.c });
        SFX.play('pop');
      }
      const h = stack.length - 1;
      hEl.textContent = h;
      if (h > best) { best = h; bEl.textContent = best; ctx.setScore(best); }
      spawn();
    }
    onTap(ctx.body.querySelector('.tw'), drop);
    requestAnimationFrame(() => { size(); reset(); draw(); });
    return {
      start() { on = true; last = 0; raf = requestAnimationFrame(frame); },
      stop() { on = false; }
    };
  };

  /* 9. Defuse the Gift Bomb */
  G.bomb = function (ctx) {
    const COLS = [
      { id: 'red', c: '#ef233c', ko: '빨강', en: 'RED' },
      { id: 'blue', c: '#3a86ff', ko: '파랑', en: 'BLUE' },
      { id: 'green', c: '#2bb34a', ko: '초록', en: 'GREEN' },
      { id: 'yellow', c: '#ffd60a', ko: '노랑', en: 'YELLOW' },
      { id: 'purple', c: '#a259ff', ko: '보라', en: 'PURPLE' }
    ];
    const nm = c => c[ctx.lang] || c.ko;
    ctx.body.innerHTML = `<div class="bm"><div class="bm-order" id="bO"></div><div class="bm-box" id="bB"></div><div class="bm-boom hidden" id="bBoom">💥 BOOM!</div></div>`;
    const order = ctx.body.querySelector('#bO'), box = ctx.body.querySelector('#bB'), boom = ctx.body.querySelector('#bBoom');
    let on = false, lock = true, ans = -1, solved = 0;
    function puzzle() {
      const wires = shuffle(COLS.slice()).slice(0, 4);
      const kinds = solved < 2 ? ['color'] : ['color', 'pos', 'ink', 'ink'];
      const kind = kinds[rand(kinds.length)];
      if (kind === 'color') {
        ans = rand(4);
        order.innerHTML = `<div>${ctx.t('cutColor', { c: `<b>${nm(wires[ans])}</b>` })}</div>`;
      } else if (kind === 'pos') {
        ans = rand(4);
        order.innerHTML = `<div>${ctx.t('cutPos', { n: `<b>${ans + 1}</b>` })}</div>`;
      } else {
        ans = rand(4);
        const others = COLS.filter(c => c.id !== wires[ans].id);
        const word = others[rand(others.length)];
        order.innerHTML = `<div class="bm-word" style="color:${wires[ans].c}">${nm(word)}</div><div>${ctx.t('cutInk')}</div>`;
      }
      box.innerHTML = wires.map((w, i) => `<div class="wire" data-i="${i}" style="--c:${w.c}"><span class="wire-l"></span><span class="wire-r"></span></div>`).join('');
      lock = false;
    }
    onTap(box, e => {
      const w = e.target.closest('.wire');
      if (!w || !on || lock) return;
      lock = true;
      w.classList.add('cut');
      if (+w.dataset.i === ans) {
        SFX.play('cut'); SFX.play('good'); ctx.add(1); solved++;
        ctx.float(e.clientX, e.clientY, '+1', '#06d6a0');
        setTimeout(puzzle, 320);
      } else {
        SFX.play('boom'); boom.classList.remove('hidden'); shakeEl(ctx.body.querySelector('.bm'));
        setTimeout(() => { boom.classList.add('hidden'); puzzle(); }, 1200);
      }
    });
    puzzle(); lock = true;
    box.classList.add('veiled'); order.classList.add('veiled');
    return {
      start() { on = true; lock = false; box.classList.remove('veiled'); order.classList.remove('veiled'); },
      stop() { on = false; }
    };
  };

  /* 10. Santa's Rock-Paper-Scissors */
  G.rps = function (ctx) {
    const H = { rock: '✊', scissors: '✌️', paper: '✋' };
    const BEATER = { rock: 'paper', scissors: 'rock', paper: 'scissors' };
    const LOSER = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
    const KEYS = ['rock', 'scissors', 'paper'];
    ctx.body.innerHTML = `<div class="rp">
      <div class="rp-santa"><span class="rp-face">🎅</span><span class="rp-hand" id="rH">❔</span></div>
      <div class="rp-order" id="rO"></div>
      <div class="rp-btns">${KEYS.map(k => `<button class="rp-btn" data-k="${k}"><span>${H[k]}</span><small>${ctx.t('rps_' + k)}</small></button>`).join('')}</div></div>`;
    const hand = ctx.body.querySelector('#rH'), ord = ctx.body.querySelector('#rO');
    let on = false, lock = false, ans = null;
    function next() {
      const s = KEYS[rand(3)];
      const o = ['win', 'lose', 'draw'][rand(3)];
      ans = o === 'win' ? BEATER[s] : o === 'lose' ? LOSER[s] : s;
      hand.textContent = H[s];
      hand.classList.remove('pop'); void hand.offsetWidth; hand.classList.add('pop');
      ord.className = 'rp-order ' + o;
      ord.textContent = ctx.t('rps_' + o);
    }
    onTap(ctx.body.querySelector('.rp-btns'), e => {
      const b = e.target.closest('.rp-btn');
      if (!b || !on || lock) return;
      if (b.dataset.k === ans) {
        ctx.add(1); SFX.play('good'); ctx.float(e.clientX, e.clientY, '+1', '#06d6a0'); next();
      } else {
        ctx.add(-1); SFX.play('bad'); shakeEl(b); ctx.float(e.clientX, e.clientY, '-1', '#ff4d6d');
        lock = true; setTimeout(() => { lock = false; next(); }, 500);
      }
    });
    return { start() { on = true; next(); }, stop() { on = false; } };
  };

  window.PLAYER_GAMES = G;
})();
