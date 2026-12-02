/* Canvas drawing helpers for the kart race (original Christmas-style karts). */
(function () {
  function shade(hex, amt) {
    // amt > 0 lighter, < 0 darker
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function emoji(g, ch, x, y, size) {
    g.font = `${Math.round(size)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#000'; // colour emoji inherit the fill alpha, so make it opaque
    g.fillText(ch, x, y);
  }
  function flames(g, x, y, len, wid, t, dir) {
    // dir: -1 = to the left, 1 = to the right, 2 = downward
    for (let i = 0; i < 3; i++) {
      const L = len * (0.6 + 0.4 * Math.abs(Math.sin(t * 0.03 + i * 2)));
      g.fillStyle = ['#ff5a1f', '#ffb703', '#fff3b0'][i];
      const w = wid * (1 - i * 0.28);
      g.beginPath();
      if (dir === 2) { g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x, y + L * (1 - i * 0.25)); }
      else { g.moveTo(x, y - w); g.lineTo(x, y + w); g.lineTo(x + dir * L * (1 - i * 0.25), y); }
      g.closePath(); g.fill();
    }
  }

  // Side view (big screen map). (x, y) = ground point under the kart center, w = kart length in px.
  function side(g, x, y, w, color, mascot, o) {
    o = o || {};
    const h = w * 0.42, t = o.t || 0;
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(10,20,40,.28)';
    g.beginPath(); g.ellipse(0, 0, w * 0.56, w * 0.13, 0, 0, Math.PI * 2); g.fill();
    if (o.spin) g.rotate(o.spin);
    g.save();
    if (o.flip) g.scale(-1, 1);
    if (o.boost) flames(g, -w * 0.5, -h * 0.42, w * 0.55, h * 0.22, t, -1);
    // spoiler
    g.fillStyle = shade(color, -0.35);
    g.fillRect(-w * 0.52, -h * 1.05, w * 0.08, h * 0.55);
    rr(g, -w * 0.6, -h * 1.12, w * 0.26, h * 0.16, 3); g.fill();
    // body
    const grd = g.createLinearGradient(0, -h, 0, 0);
    grd.addColorStop(0, shade(color, 0.25)); grd.addColorStop(1, shade(color, -0.25));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(-w * 0.5, -h * 0.25); g.lineTo(-w * 0.48, -h * 0.72); g.lineTo(w * 0.05, -h * 0.78);
    g.quadraticCurveTo(w * 0.42, -h * 0.7, w * 0.56, -h * 0.32); g.lineTo(w * 0.5, -h * 0.12); g.lineTo(-w * 0.45, -h * 0.12); g.closePath();
    g.fill();
    g.lineWidth = Math.max(1, w * 0.03); g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
    // stripe
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(-w * 0.2, -h * 0.55, w * 0.5, h * 0.09);
    // wheels
    [-0.3, 0.32].forEach(px => {
      g.fillStyle = '#1b1e27'; g.beginPath(); g.arc(w * px, -h * 0.16, h * 0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c9d3e3'; g.beginPath(); g.arc(w * px, -h * 0.16, h * 0.12, 0, Math.PI * 2); g.fill();
    });
    g.restore();
    // driver (never mirrored)
    emoji(g, mascot, (o.flip ? 1 : -1) * w * 0.08, -h * 1.02, h * 1.15);
    if (o.shield) {
      g.fillStyle = 'rgba(120,220,255,.22)'; g.strokeStyle = 'rgba(160,235,255,.95)'; g.lineWidth = Math.max(2, w * 0.04);
      g.beginPath(); g.ellipse(0, -h * 0.55, w * 0.72, h * 1.25, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (o.slow) emoji(g, '❄️', w * 0.45, -h * 1.5, h * 0.8);
    if (o.wall) emoji(g, '💥', w * 0.5, -h * 0.6, h * 0.9);
    g.restore();
  }

  // Rear view (driver phone). (x, y) = ground point, w = kart width in px.
  function rear(g, x, y, w, color, mascot, o) {
    o = o || {};
    const h = w * 0.62, t = o.t || 0;
    g.save();
    g.translate(x, y);
    g.rotate((o.tilt || 0) * 0.12 + (o.spin || 0));
    g.fillStyle = 'rgba(10,20,40,.3)';
    g.beginPath(); g.ellipse(0, 0, w * 0.62, w * 0.1, 0, 0, Math.PI * 2); g.fill();
    // wheels
    g.fillStyle = '#1b1e27';
    rr(g, -w * 0.56, -h * 0.5, w * 0.24, h * 0.5, w * 0.05); g.fill();
    rr(g, w * 0.32, -h * 0.5, w * 0.24, h * 0.5, w * 0.05); g.fill();
    g.fillStyle = '#3a4152';
    g.fillRect(-w * 0.53, -h * 0.4, w * 0.18, h * 0.05); g.fillRect(w * 0.35, -h * 0.4, w * 0.18, h * 0.05);
    g.fillRect(-w * 0.53, -h * 0.22, w * 0.18, h * 0.05); g.fillRect(w * 0.35, -h * 0.22, w * 0.18, h * 0.05);
    // body
    const grd = g.createLinearGradient(0, -h * 0.75, 0, 0);
    grd.addColorStop(0, shade(color, 0.3)); grd.addColorStop(1, shade(color, -0.3));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(-w * 0.34, -h * 0.08); g.lineTo(-w * 0.4, -h * 0.55); g.quadraticCurveTo(0, -h * 0.8, w * 0.4, -h * 0.55); g.lineTo(w * 0.34, -h * 0.08); g.closePath(); g.fill();
    // exhaust + flames
    g.fillStyle = '#9aa3b5';
    g.beginPath(); g.arc(-w * 0.14, -h * 0.14, w * 0.05, 0, Math.PI * 2); g.arc(w * 0.14, -h * 0.14, w * 0.05, 0, Math.PI * 2); g.fill();
    if (o.boost) { flames(g, -w * 0.14, -h * 0.1, h * 0.55, w * 0.06, t, 2); flames(g, w * 0.14, -h * 0.1, h * 0.55, w * 0.06, t + 40, 2); }
    // driver
    emoji(g, mascot, 0, -h * 0.92, h * 0.72);
    // spoiler
    g.fillStyle = shade(color, -0.4);
    rr(g, -w * 0.5, -h * 0.74, w, h * 0.13, w * 0.04); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(-w * 0.5, -h * 0.7, w, h * 0.03);
    if (o.brakeLights) { g.fillStyle = '#ff3b3b'; g.fillRect(-w * 0.3, -h * 0.3, w * 0.12, h * 0.07); g.fillRect(w * 0.18, -h * 0.3, w * 0.12, h * 0.07); }
    if (o.shield) {
      g.fillStyle = 'rgba(120,220,255,.2)'; g.strokeStyle = 'rgba(160,235,255,.9)'; g.lineWidth = Math.max(2, w * 0.03);
      g.beginPath(); g.ellipse(0, -h * 0.5, w * 0.75, h * 0.85, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (o.slow) emoji(g, '❄️', w * 0.5, -h * 1.1, h * 0.5);
    g.restore();
  }

  // Snapshot buffer with time interpolation (server timestamps)
  function buffer() {
    const list = [];
    function unpack(s) {
      const k = {};
      s.k.forEach(a => { k[a[0]] = { teamId: a[0], p: a[1], x: a[2], v: a[3], flags: a[4], gauge: a[5], finishMs: a[6], steer: a[7] }; });
      return { t: s.t, k, b: s.b, ff: s.ff, fin: s.fin };
    }
    return {
      push(s) {
        const u = unpack(s);
        if (list.length && u.t <= list[list.length - 1].t) return;
        list.push(u); if (list.length > 40) list.shift();
      },
      latest() { return list[list.length - 1] || null; },
      sample(t) {
        if (!list.length) return null;
        if (t <= list[0].t) return list[0];
        const last = list[list.length - 1];
        if (t >= last.t) {
          // short extrapolation using speed
          const dt = Math.min(0.25, (t - last.t) / 1000);
          const k = {};
          Object.values(last.k).forEach(a => { k[a.teamId] = { ...a, p: a.p + (a.finishMs ? 0 : a.v * dt) }; });
          return { ...last, k, t };
        }
        let i = list.length - 2;
        while (i > 0 && list[i].t > t) i--;
        const A = list[i], B = list[i + 1], f = (t - A.t) / (B.t - A.t || 1);
        const k = {};
        Object.values(B.k).forEach(b => {
          const a = A.k[b.teamId] || b;
          k[b.teamId] = { ...b, p: a.p + (b.p - a.p) * f, x: a.x + (b.x - a.x) * f, v: a.v + (b.v - a.v) * f, gauge: f < 0.5 ? a.gauge : b.gauge, flags: f < 0.5 ? a.flags : b.flags, steer: a.steer + (b.steer - a.steer) * f };
        });
        return { t, k, b: B.b, ff: B.ff, fin: B.fin };
      }
    };
  }
  function order(sample) {
    return Object.values(sample.k).sort((a, b) => {
      if (a.finishMs && b.finishMs) return a.finishMs - b.finishMs;
      if (a.finishMs) return -1; if (b.finishMs) return 1;
      return b.p - a.p;
    });
  }
  function fmtTime(ms) {
    const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60);
    return m + ':' + (s - m * 60).toFixed(1).padStart(4, '0');
  }

  // Kart picture (data URL) for menus / intro screens
  const iconCache = {};
  function icon(color, mascot) {
    const k = (color || '#e63946') + (mascot || '🎅');
    if (iconCache[k]) return iconCache[k];
    const c = document.createElement('canvas');
    c.width = 320; c.height = 220;
    const g = c.getContext('2d');
    side(g, 175, 196, 230, color || '#e63946', mascot || '🎅', { boost: true, t: 700 });
    return (iconCache[k] = c.toDataURL());
  }

  window.KART_DRAW = { side, rear, rr, emoji, shade, flames, buffer, order, fmtTime, icon };
})();
