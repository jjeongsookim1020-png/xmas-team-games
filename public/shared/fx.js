/* Visual effects: falling snow background, confetti and fireworks overlay. */
(function () {
  const FX = {};

  /* ---------- Snow ---------- */
  FX.snow = function (canvas, count) {
    const ctx = canvas.getContext('2d');
    let w, h, flakes = [], running = true, dpr = Math.min(2, window.devicePixelRatio || 1);
    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make(initial) {
      return { x: Math.random() * w, y: initial ? Math.random() * h : -10, r: 1 + Math.random() * 3.2, s: 0.3 + Math.random() * 1.1, d: Math.random() * Math.PI * 2, o: 0.35 + Math.random() * 0.6 };
    }
    resize();
    for (let i = 0; i < count; i++) flakes.push(make(true));
    window.addEventListener('resize', resize);
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
        if (f.y > h + 5) Object.assign(f, make(false));
        ctx.globalAlpha = f.o;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return {
      stop() { running = false; ctx.clearRect(0, 0, w, h); },
      start() { if (!running) { running = true; requestAnimationFrame(frame); } }
    };
  };

  /* ---------- Overlay particles ---------- */
  let ov, octx, parts = [], rockets = [], animating = false, W, H;
  const COLORS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f8f9fa', '#c77dff', '#ff924c'];
  function ensure() {
    if (ov) return;
    ov = document.createElement('canvas');
    ov.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
    document.body.appendChild(ov);
    octx = ov.getContext('2d');
    const rs = () => { W = window.innerWidth; H = window.innerHeight; ov.width = W; ov.height = H; };
    rs(); window.addEventListener('resize', rs);
  }
  function loop() {
    octx.clearRect(0, 0, W, H);
    rockets = rockets.filter(r => {
      r.x += r.vx; r.y += r.vy; r.vy += 0.12;
      octx.fillStyle = '#fff'; octx.fillRect(r.x - 1.5, r.y - 1.5, 3, 3);
      if (r.vy >= -1) { burst(r.x, r.y, r.color); return false; }
      return true;
    });
    parts = parts.filter(p => {
      p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.life--; p.rot += p.vr;
      const a = Math.max(0, Math.min(1, p.life / 40));
      octx.globalAlpha = a; octx.fillStyle = p.color;
      if (p.type === 'conf') {
        octx.save(); octx.translate(p.x, p.y); octx.rotate(p.rot);
        octx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); octx.restore();
      } else {
        octx.beginPath(); octx.arc(p.x, p.y, p.size, 0, Math.PI * 2); octx.fill();
      }
      return p.life > 0 && p.y < H + 40;
    });
    octx.globalAlpha = 1;
    if (parts.length || rockets.length) requestAnimationFrame(loop);
    else { animating = false; octx.clearRect(0, 0, W, H); }
  }
  function kick() { if (!animating) { animating = true; requestAnimationFrame(loop); } }
  function burst(x, y, color) {
    const n = 70;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n, s = 2 + Math.random() * 4.5;
      parts.push({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.05, drag: 0.985, life: 60 + Math.random() * 40, size: 2.2, color: Math.random() < 0.7 ? color : '#fff', rot: 0, vr: 0 });
    }
  }

  FX.confetti = function (amount) {
    ensure();
    const n = amount || 160;
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0;
      parts.push({
        type: 'conf', x: fromLeft ? 0 : W, y: H * 0.75,
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9), vy: -(9 + Math.random() * 11),
        g: 0.28, drag: 0.985, life: 160 + Math.random() * 80, size: 8 + Math.random() * 8,
        color: COLORS[Math.floor(Math.random() * COLORS.length)], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4
      });
    }
    kick();
  };

  FX.fireworks = function (count) {
    ensure();
    const n = count || 5;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        rockets.push({ x: W * (0.15 + Math.random() * 0.7), y: H, vx: (Math.random() - 0.5) * 2, vy: -(H / 60 + Math.random() * 4), color: COLORS[Math.floor(Math.random() * COLORS.length)] });
        kick();
      }, i * 380);
    }
  };

  window.FX = FX;
})();
