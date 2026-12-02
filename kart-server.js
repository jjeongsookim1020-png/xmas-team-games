'use strict';
/* Server-authoritative team kart race.
   One driver per team steers (-1/0/1); the other teammates send timed taps that fill the team booster gauge
   and their own item charge. Everything is simulated here at 20 Hz and broadcast as compact arrays. */
const T = require('./public/shared/kart-track.js');

const TICK = 50;
const BASE_V = 130;           // world px / s
const BOOST_MUL = 1.65, SLOW_MUL = 0.55, WALL_MUL = 0.55, SPIN_MUL = 0.22;
const STEER_RATE = 1.7;       // lateral units / s at full steer (keep in sync with kart-player.js)
const DRIFT = 0.6;            // how hard curves push karts outward
const BOOST_MS = 2500, TURBO_MS = 2200, PAD_MS = 900, SLOW_MS = 1700, SPIN_MS = 950, SHIELD_MS = 7000;
const GAUGE_GAIN = 11;        // per tap quality point, divided by team booster count
const CHARGE_FOR_ITEM = 6;
const AFTER_FIRST_MS = 20000; // others get this long after the winner crosses the line
const ITEMS = ['turbo', 'banana', 'snowball', 'shield'];

function createRace(o) {
  // o: { io, key, startAt, maxEnd, laps, teams: [{ teamId, driver, boosters: [pid] }], connected(pid), name(pid), onDone() }
  const FIN = T.L * (o.laps || 2);
  const karts = o.teams.map((tm, i) => {
    const g = T.grid(i);
    return {
      teamId: tm.teamId, driver: tm.driver, boosters: tm.boosters.slice(), p: g.p, x: g.x, v: 0, steer: 0, auto: 0,
      boostUntil: 0, slowUntil: 0, spinUntil: 0, wallUntil: 0, shieldUntil: 0, padUntil: 0,
      gauge: 0, finishMs: 0, order: 0, lap: 0
    };
  });
  const byTeam = Object.fromEntries(karts.map(k => [k.teamId, k]));
  const people = {};
  karts.forEach(k => k.boosters.forEach(pid => { people[pid] = { teamId: k.teamId, charge: 0, item: null, pts: 0, lastHit: 0, hits: 0 }; }));
  let bananas = [], nextBid = 1, finished = 0, firstFinishAt = 0, done = false, tickN = 0, doneTimer = null;

  const fx = d => o.io.emit('kart:fx', { key: o.key, ...d });

  function standings() {
    return karts.slice().sort((a, b) => {
      if (a.finishMs && b.finishMs) return a.finishMs - b.finishMs;
      if (a.finishMs) return -1;
      if (b.finishMs) return 1;
      return b.p - a.p;
    });
  }

  function blocked(k, now) {
    if (now < k.shieldUntil) { k.shieldUntil = 0; fx({ type: 'block', team: k.teamId }); return true; }
    return false;
  }
  function spin(k, now, why) {
    if (now < k.spinUntil || k.finishMs) return;
    if (blocked(k, now)) return;
    k.spinUntil = now + SPIN_MS;
    fx({ type: 'spin', team: k.teamId, why });
  }

  function autopilot(k, now) {
    // used when the driver's phone is disconnected: counter the curve and drift back to the racing line
    const look = T.curv(k.p + 40);
    let want = (look * k.v * DRIFT) / STEER_RATE + (0 - k.x) * 1.4;
    T.OBSTACLES.forEach(ob => { const d = T.ds(ob.s, k.p); if (d > 0 && d < 90 && Math.abs(ob.x - k.x) < 0.45) want += (k.x >= ob.x ? 1 : -1) * 0.9; });
    k.auto += (Math.max(-1, Math.min(1, want)) - k.auto) * 0.35;
    return k.auto;
  }

  function step(k, now, dt) {
    if (k.finishMs) { k.v *= 0.92; k.p += k.v * dt; return; }
    const nb = k.boosters.filter(pid => o.connected(pid)).length;
    k.gauge += (nb ? 2.5 : 8) * dt;
    if (k.gauge >= 100) { k.gauge = 0; k.boostUntil = Math.max(now, k.boostUntil) + BOOST_MS; fx({ type: 'boost', team: k.teamId }); }

    let mul = 1;
    if (now < k.boostUntil) mul *= BOOST_MUL;
    if (now < k.slowUntil) mul *= SLOW_MUL;
    if (now < k.wallUntil) mul *= WALL_MUL;
    if (now < k.spinUntil) mul = Math.min(mul, SPIN_MUL);
    const target = BASE_V * mul;
    k.v += (target - k.v) * Math.min(1, (target > k.v ? 1.5 : 4) * dt);

    const steer = now < k.spinUntil ? 0 : (o.connected(k.driver) ? k.steer : autopilot(k, now));
    k.x += (steer * STEER_RATE - T.curv(k.p) * k.v * DRIFT) * dt;
    if (Math.abs(k.x) > 1) {
      k.x = Math.sign(k.x) * 0.9;
      if (now >= k.wallUntil) { k.wallUntil = now + 650; fx({ type: 'wall', team: k.teamId }); }
    }
    const before = k.p;
    k.p += k.v * dt;

    // lap & finish
    const lap = Math.max(0, Math.floor(k.p / T.L));
    if (lap > k.lap && k.p < FIN) { k.lap = lap; fx({ type: 'lap', team: k.teamId, lap: lap + 1 }); }
    if (k.p >= FIN) {
      k.finishMs = now - o.startAt; k.order = ++finished;
      if (!firstFinishAt) firstFinishAt = now;
      fx({ type: 'finish', team: k.teamId, order: k.order, ms: k.finishMs });
      return;
    }
    if (before < 0) return; // still behind the start line
    // snowmen
    T.OBSTACLES.forEach(ob => {
      if (Math.abs(T.ds(k.p, ob.s)) < 14 && Math.abs(k.x - ob.x) < 0.3) spin(k, now, 'snowman');
    });
    // boost pads
    T.PADS.forEach(pd => {
      if (now >= k.padUntil && Math.abs(T.ds(k.p, pd.s)) < 12 && Math.abs(k.x - pd.x) < 0.32) {
        k.padUntil = now + 800; k.boostUntil = Math.max(now, k.boostUntil) + PAD_MS; fx({ type: 'pad', team: k.teamId });
      }
    });
    // bananas
    bananas = bananas.filter(b => {
      if (now - b.born < 700) return true;
      if (Math.abs(T.ds(k.p, b.s)) < 12 && Math.abs(k.x - b.x) < 0.3) { spin(k, now, 'banana'); return false; }
      return true;
    });
  }

  function tick() {
    if (done) return;
    const now = Date.now();
    tickN++;
    if (now >= o.startAt) {
      const dt = TICK / 1000;
      karts.forEach(k => step(k, now, dt));
      bananas = bananas.filter(b => now - b.born < 45000);
      const allIn = karts.every(k => k.finishMs);
      if ((allIn || (firstFinishAt && now - firstFinishAt > AFTER_FIRST_MS) || now > o.maxEnd) && !doneTimer) {
        doneTimer = setTimeout(() => { if (!done) { done = true; o.onDone(); } }, allIn ? 1500 : 200);
      }
    }
    broadcast(now);
  }

  function snapshot(now) {
    return {
      key: o.key, t: now, fin: FIN, ff: firstFinishAt ? firstFinishAt + AFTER_FIRST_MS : 0,
      k: karts.map(k => {
        const flags = (now < k.boostUntil ? 1 : 0) | (now < k.slowUntil ? 2 : 0) | (now < k.spinUntil ? 4 : 0) | (now < k.wallUntil ? 8 : 0) | (now < k.shieldUntil ? 16 : 0);
        return [k.teamId, Math.round(k.p * 10) / 10, Math.round(k.x * 1000) / 1000, Math.round(k.v), flags, Math.round(k.gauge), k.finishMs, Math.round((o.connected(k.driver) ? k.steer : k.auto) * 100) / 100];
      }),
      b: bananas.map(b => [b.id, Math.round(b.s), Math.round(b.x * 100) / 100])
    };
  }
  function broadcast(now) {
    const snap = snapshot(now);
    o.io.to('hosts').to('kdrv').emit('kart', snap);
    if (tickN % 4 === 0) o.io.to('players').except('kdrv').emit('kart', snap);
  }

  const iv = setInterval(tick, TICK);

  function pickItem(k) {
    const order = standings();
    const n = order.length, r = order.indexOf(k);
    let w;
    if (n <= 1) w = [30, 20, 20, 30];
    else if (r === 0) w = [10, 40, 15, 35];          // leader: defensive items
    else if (r >= n / 2) w = [42, 8, 35, 15];        // back half: catch-up items
    else w = [28, 22, 30, 20];
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < 4; i++) { x -= w[i]; if (x < 0) return ITEMS[i]; }
    return 'turbo';
  }

  const api = {
    steer(pid, d) {
      const k = karts.find(x => x.driver === pid);
      if (!k) return false;
      k.steer = Math.max(-1, Math.min(1, Number(d) || 0));
      return true;
    },
    hit(pid, q) {
      const me = people[pid];
      if (!me || done) return { ok: false };
      const k = byTeam[me.teamId];
      const now = Date.now();
      if (now < o.startAt || k.finishMs) return { ok: false, err: 'time' };
      if (now - me.lastHit < 280) return { ok: false, err: 'fast' };
      me.lastHit = now;
      q = Math.max(0, Math.min(2, parseInt(q, 10) || 0));
      if (q > 0) {
        const nb = Math.max(1, k.boosters.filter(x => o.connected(x)).length);
        k.gauge += q * GAUGE_GAIN / nb;
        me.pts += q; me.hits++;
        if (!me.item) {
          me.charge += q;
          if (me.charge >= CHARGE_FOR_ITEM) { me.charge = 0; me.item = pickItem(k); }
        }
      }
      return { ok: true, charge: me.charge, item: me.item, pts: me.pts, gauge: Math.round(k.gauge) };
    },
    useItem(pid) {
      const me = people[pid];
      if (!me || !me.item || done) return { ok: false };
      const k = byTeam[me.teamId];
      const now = Date.now();
      if (now < o.startAt || k.finishMs) return { ok: false, err: 'time' };
      const item = me.item; me.item = null;
      const who = o.name(pid);
      if (item === 'turbo') { k.boostUntil = Math.max(now, k.boostUntil) + TURBO_MS; fx({ type: 'item', item, team: k.teamId, who }); }
      else if (item === 'shield') { k.shieldUntil = now + SHIELD_MS; fx({ type: 'item', item, team: k.teamId, who }); }
      else if (item === 'banana') {
        bananas.push({ id: nextBid++, s: T.mod(k.p - 34), x: k.x, born: now, owner: k.teamId });
        fx({ type: 'item', item, team: k.teamId, who });
      } else if (item === 'snowball') {
        const order = standings().filter(x => !x.finishMs);
        const i = order.indexOf(k);
        const target = i > 0 ? order[i - 1] : order[1];
        if (target) {
          if (!blocked(target, now)) target.slowUntil = Math.max(now, target.slowUntil) + SLOW_MS;
          fx({ type: 'item', item, team: k.teamId, target: target.teamId, who });
        } else fx({ type: 'item', item, team: k.teamId, who });
      }
      return { ok: true, charge: me.charge, item: null, pts: me.pts };
    },
    me(pid) {
      const d = karts.find(k => k.driver === pid);
      if (d) return { role: 'driver', teamId: d.teamId };
      const p = people[pid];
      if (p) return { role: 'booster', teamId: p.teamId, charge: p.charge, item: p.item, pts: p.pts };
      return null;
    },
    isDriver(pid) { return karts.some(k => k.driver === pid); },
    results() {
      return standings().map(k => ({ teamId: k.teamId, finishMs: k.finishMs, pct: Math.round(Math.min(100, Math.max(0, k.p) / FIN * 100) * 10) / 10 }));
    },
    scores() {
      const s = {};
      Object.entries(people).forEach(([pid, p]) => { s[pid] = p.pts; });
      return s;
    },
    stop() { done = true; clearInterval(iv); clearTimeout(doneTimer); }
  };
  return api;
}

module.exports = { createRace };
