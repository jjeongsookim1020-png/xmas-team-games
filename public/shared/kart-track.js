/* Shared kart circuit geometry (server simulation, driver 3D view, big-screen map).
   World is 1600 x 900, y grows downward. Lateral position x is in [-1, 1] (x > 0 = right of travel). */
(function (root) {
  const W = 1600, H = 900;
  const HALF = 46; // road half width in world px
  const PTS = [[300, 130], [800, 100], [1300, 130], [1490, 280], [1480, 520], [1330, 700], [1100, 770], [900, 660], [700, 770], [450, 780], [200, 680], [120, 450], [170, 230]];

  function cr(a, b, c, d, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }
  // dense spline
  const N = PTS.length, SUB = 60, dense = [];
  for (let i = 0; i < N; i++) {
    const p0 = PTS[(i - 1 + N) % N], p1 = PTS[i], p2 = PTS[(i + 1) % N], p3 = PTS[(i + 2) % N];
    for (let j = 0; j < SUB; j++) {
      const t = j / SUB;
      dense.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = cum[dense.length];
  // uniform resample
  const STEP = 4;
  const M = Math.round(L / STEP), DS = L / M;
  const X = new Float64Array(M), Y = new Float64Array(M), HD = new Float64Array(M), K = new Float64Array(M);
  let j = 0;
  for (let i = 0; i < M; i++) {
    const s = i * DS;
    while (j < dense.length - 1 && cum[j + 1] < s) j++;
    const seg = cum[j + 1] - cum[j] || 1, f = (s - cum[j]) / seg;
    const a = dense[j], b = dense[(j + 1) % dense.length];
    X[i] = a[0] + (b[0] - a[0]) * f; Y[i] = a[1] + (b[1] - a[1]) * f;
  }
  for (let i = 0; i < M; i++) {
    const a = (i - 1 + M) % M, b = (i + 1) % M;
    HD[i] = Math.atan2(Y[b] - Y[a], X[b] - X[a]);
  }
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const rawK = new Float64Array(M);
  for (let i = 0; i < M; i++) rawK[i] = wrap(HD[(i + 1) % M] - HD[(i - 1 + M) % M]) / (2 * DS);
  const SM = 8;
  for (let i = 0; i < M; i++) {
    let s = 0;
    for (let d = -SM; d <= SM; d++) s += rawK[(i + d + M) % M];
    K[i] = s / (2 * SM + 1);
  }

  function mod(s) { s %= L; return s < 0 ? s + L : s; }
  function at(s) {
    s = mod(s);
    const u = s / DS, i = Math.floor(u) % M, f = u - Math.floor(u), n = (i + 1) % M;
    return {
      x: X[i] + (X[n] - X[i]) * f, y: Y[i] + (Y[n] - Y[i]) * f,
      heading: HD[i] + wrap(HD[n] - HD[i]) * f, k: K[i] + (K[n] - K[i]) * f
    };
  }
  function curv(s) { s = mod(s); const u = s / DS, i = Math.floor(u) % M, f = u - Math.floor(u); return K[i] + (K[(i + 1) % M] - K[i]) * f; }
  // world position for progress s and lateral x
  function pos(s, x) {
    const a = at(s);
    const nx = -Math.sin(a.heading), ny = Math.cos(a.heading);
    return { x: a.x + nx * x * HALF, y: a.y + ny * x * HALF, heading: a.heading };
  }
  // signed distance along track from b to a, in [-L/2, L/2]
  function ds(a, b) { let d = mod(a) - mod(b); if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }

  // find the straightest spot near a fraction of the lap (deterministic)
  function calmSpot(frac, span) {
    let best = frac * L, bk = 1e9;
    for (let s = (frac - span) * L; s <= (frac + span) * L; s += DS) { const k = Math.abs(curv(s)); if (k < bk) { bk = k; best = mod(s); } }
    return best;
  }
  const OBSTACLES = [
    { s: calmSpot(0.14, 0.04), x: 0.42 }, { s: calmSpot(0.30, 0.04), x: -0.45 },
    { s: calmSpot(0.47, 0.04), x: 0.4 }, { s: calmSpot(0.63, 0.04), x: -0.4 },
    { s: calmSpot(0.80, 0.04), x: 0.45 }, { s: calmSpot(0.93, 0.03), x: -0.35 }
  ];
  const PADS = [
    { s: calmSpot(0.07, 0.03), x: -0.4 }, { s: calmSpot(0.38, 0.04), x: 0.45 }, { s: calmSpot(0.70, 0.04), x: 0 }
  ];

  let treeCache = null;
  // decorative trees around the circuit (host map): kept clear of the road
  function trees() {
    if (treeCache) return treeCache;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const out = [];
    const clear = (x, y, r) => { for (let i = 0; i < M; i += 3) { if (Math.hypot(X[i] - x, Y[i] - y) < r) return false; } return true; };
    for (let n = 0; n < 900 && out.length < 120; n++) {
      const x = 30 + rnd() * (W - 60), y = 30 + rnd() * (H - 60);
      if (!clear(x, y, HALF + 34)) continue;
      if (out.some(t => Math.hypot(t.x - x, t.y - y) < 46)) continue;
      out.push({ x, y, kind: rnd() < 0.8 ? 'tree' : rnd() < 0.5 ? 'snowman' : 'gift', sz: 0.8 + rnd() * 0.5 });
    }
    treeCache = out;
    return out;
  }

  // starting grid: up to 12 karts, 3 per row behind the line
  function grid(i) { return { p: -16 - Math.floor(i / 3) * 34, x: [-0.55, 0, 0.55][i % 3] }; }

  const api = { W, H, HALF, L, DS, M, X, Y, HD, K, PTS, at, curv, pos, ds, mod, OBSTACLES, PADS, trees, grid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KART_TRACK = api;
})(typeof window !== 'undefined' ? window : globalThis);
