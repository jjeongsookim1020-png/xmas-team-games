/* All sounds are synthesized live with the Web Audio API.
   Background music uses public-domain melodies (Jingle Bells – 1857,
   We Wish You a Merry Christmas – traditional, Deck the Halls – traditional). */
(function () {
  const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function freq(n) {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    const midi = (+m[2] + 1) * 12 + SEMI[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  const A = {
    ctx: null, master: null, sfxGain: null, bgmGain: null, noiseBuf: null,
    sfxOn: true, bgmOn: true, volume: 0.9,

    init() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.sfxOn ? 1 : 0;
      this.bgmGain = this.ctx.createGain(); this.bgmGain.gain.value = this.bgmOn ? 0.55 : 0;
      this.sfxGain.connect(this.master); this.bgmGain.connect(this.master);
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    },
    unlock() {
      if (!this.init()) return;
      if (this.ctx.state !== 'running') this.ctx.resume();
    },
    get ready() { return this.ctx && this.ctx.state === 'running'; },
    setSfx(on) { this.sfxOn = on; if (this.sfxGain) this.sfxGain.gain.value = on ? 1 : 0; },
    setBgm(on) { this.bgmOn = on; if (this.bgmGain) this.bgmGain.gain.value = on ? 0.55 : 0; },

    tone(f, t, dur, o) {
      o = o || {};
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(f, t);
      if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur);
      const vol = o.vol == null ? 0.3 : o.vol;
      const atk = o.attack || 0.005;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(o.dest || this.sfxGain);
      osc.start(t); osc.stop(t + dur + 0.05);
    },
    bell(f, t, dur, vol, dest) {
      this.tone(f, t, dur, { vol, dest, attack: 0.004 });
      this.tone(f * 2.0, t, dur * 0.6, { vol: vol * 0.28, dest, attack: 0.004 });
      this.tone(f * 3.01, t, dur * 0.35, { vol: vol * 0.12, dest, attack: 0.003 });
    },
    noise(t, dur, o) {
      o = o || {};
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const filt = ctx.createBiquadFilter(); filt.type = o.filter || 'highpass';
      filt.frequency.setValueAtTime(o.freq || 6000, t);
      if (o.freqTo) filt.frequency.exponentialRampToValueAtTime(o.freqTo, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(o.vol || 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt); filt.connect(g); g.connect(o.dest || this.sfxGain);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    },

    play(name, arg) {
      if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.01;
      switch (name) {
        case 'tap': this.tone(880 + Math.random() * 200, t, 0.06, { type: 'triangle', vol: 0.12 }); break;
        case 'pop': this.tone(500, t, 0.09, { type: 'sine', vol: 0.25, slideTo: 1200 }); break;
        case 'good': this.bell(freq('E6'), t, 0.25, 0.22); this.bell(freq('B6'), t + 0.07, 0.35, 0.2); break;
        case 'bonus': ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => this.bell(freq(n), t + i * 0.05, 0.3, 0.18)); break;
        case 'bad': this.tone(180, t, 0.25, { type: 'sawtooth', vol: 0.18, slideTo: 90 }); break;
        case 'boom':
          this.noise(t, 0.7, { filter: 'lowpass', freq: 1800, freqTo: 80, vol: 0.6 });
          this.tone(120, t, 0.5, { type: 'sine', vol: 0.5, slideTo: 35 }); break;
        case 'cut': this.noise(t, 0.08, { filter: 'highpass', freq: 3000, vol: 0.25 }); this.tone(1400, t, 0.05, { type: 'square', vol: 0.05 }); break;
        case 'tick': this.tone(1000, t, 0.08, { type: 'square', vol: 0.09 }); break;
        case 'go': this.tone(1568, t, 0.35, { type: 'square', vol: 0.12 }); this.bell(freq('G6'), t, 0.5, 0.2); break;
        case 'count': this.bell(freq('C6'), t, 0.3, 0.25); break;
        case 'whistle': this.tone(2200, t, 0.5, { type: 'sine', vol: 0.18, slideTo: 2600 }); break;
        case 'join': this.bell(freq('G6'), t, 0.4, 0.14); this.bell(freq('D7'), t + 0.08, 0.5, 0.1); break;
        case 'spin': this.tone(1200 + Math.random() * 300, t, 0.03, { type: 'square', vol: 0.05 }); break;
        case 'ding': this.bell(freq('A5'), t, 0.8, 0.3); this.bell(freq('E6'), t + 0.1, 0.9, 0.22); break;
        case 'fanfare': {
          const seq = [['G5', 0, 0.18], ['G5', 0.18, 0.12], ['G5', 0.3, 0.12], ['C6', 0.42, 0.55], ['E6', 0.97, 0.18], ['G6', 1.15, 0.9]];
          seq.forEach(([n, d, l]) => { this.tone(freq(n), t + d, l + 0.1, { type: 'sawtooth', vol: 0.09 }); this.bell(freq(n), t + d, l + 0.3, 0.15); });
          this.noise(t + 1.15, 1.2, { filter: 'highpass', freq: 7000, vol: 0.08 });
          break;
        }
        case 'drumroll': {
          const dur = arg || 2.4;
          for (let x = 0; x < dur; x += 0.045) this.noise(t + x, 0.05, { filter: 'bandpass', freq: 900, vol: 0.05 + 0.22 * (x / dur) });
          this.noise(t + dur, 0.6, { filter: 'lowpass', freq: 3000, freqTo: 200, vol: 0.5 });
          this.tone(90, t + dur, 0.4, { vol: 0.5, slideTo: 50 });
          break;
        }
        case 'cheer': for (let i = 0; i < 6; i++) this.noise(t + i * 0.12, 0.5, { filter: 'bandpass', freq: 1200 + i * 200, vol: 0.06 }); break;
        case 'whoosh': this.noise(t, 0.4, { filter: 'bandpass', freq: 400, freqTo: 3000, vol: 0.2 }); break;
      }
    }
  };

  /* ---------- Background music sequencer ---------- */
  const SONGS = {
    jingle: {
      meter: 4,
      bars: [
        [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]], [['E5', 4]],
        [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5]], [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]], [['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1]], [['D5', 2], ['G5', 2]],
        [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]], [['E5', 4]],
        [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5]], [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]], [['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1]], [['C5', 4]]
      ],
      chords: [['C', 4], ['C', 4], ['C', 4], ['C', 4], ['F', 4], ['C', 4], ['D', 4], ['G', 4], ['C', 4], ['C', 4], ['C', 4], ['C', 4], ['F', 4], ['C', 4], ['G', 4], ['C', 4]],
      sleigh: true
    },
    wish: {
      meter: 3,
      bars: [
        [['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5]], [['A4', 1], ['A4', 1], ['A4', 1]],
        [['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5]], [['B4', 1], ['G4', 1], ['G4', 1]],
        [['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5]], [['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5]],
        [['A4', 1], ['D5', 1], ['B4', 1]], [['C5', 2], ['G4', 1]]
      ],
      chords: [['C', 3], ['F', 3], ['D', 3], ['G', 3], ['E', 3], ['A', 3], ['F', 2], ['G', 1], ['C', 3]],
      sleigh: false
    },
    deck: {
      meter: 4,
      bars: [
        [['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1]], [['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1]],
        [['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5]], [['C5', 1], ['B4', 1], ['C5', 2]],
        [['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1]], [['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1]],
        [['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5]], [['C5', 1], ['B4', 1], ['C5', 2]],
        [['D5', 1.5], ['E5', 0.5], ['F5', 1], ['D5', 1]], [['E5', 1.5], ['F5', 0.5], ['G5', 1], ['D5', 1]],
        [['E5', 0.5], ['F#5', 0.5], ['G5', 1], ['A5', 0.5], ['B5', 0.5], ['C6', 1]], [['B5', 1], ['A5', 1], ['G5', 2]],
        [['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1]], [['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1]],
        [['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['G5', 1.5], ['F5', 0.5]], [['E5', 1], ['D5', 1], ['C5', 2]]
      ],
      chords: [['C', 4], ['C', 4], ['G', 2], ['C', 2], ['C', 4], ['C', 4], ['C', 4], ['G', 2], ['C', 2], ['C', 4],
        ['G', 4], ['C', 2], ['G', 2], ['D', 4], ['G', 4], ['C', 4], ['C', 4], ['F', 2], ['C', 2], ['G', 2], ['C', 2]],
      sleigh: true
    }
  };

  function compile(song) {
    const events = [];
    let beat = 0;
    song.bars.forEach(bar => bar.forEach(([n, d]) => { events.push({ b: beat, kind: 'mel', n, d }); beat += d; }));
    const total = beat;
    let cb = 0;
    song.chords.forEach(([root, len]) => {
      for (let j = 0; j < len; j++) {
        const absBeat = cb + j;
        const inBar = absBeat % song.meter;
        if (song.meter === 3) events.push({ b: absBeat, kind: 'bass', n: root, fifth: inBar !== 0, soft: inBar !== 0 });
        else if (inBar === 0 || inBar === 2) events.push({ b: absBeat, kind: 'bass', n: root, fifth: inBar === 2 });
      }
      cb += len;
    });
    if (song.sleigh) for (let b = 0; b < total; b += 0.5) events.push({ b, kind: 'sleigh', strong: b % 1 === 0 });
    events.sort((a, b) => a.b - b.b);
    return { events, total };
  }
  const COMPILED = {};
  Object.keys(SONGS).forEach(k => { COMPILED[k] = compile(SONGS[k]); });

  const BGM = {
    name: null, bpm: 120, timer: null, idx: 0, loopStart: 0,
    play(name, bpm) {
      if (this.name === name && this.bpm === bpm) return;
      this.stop();
      this.name = name; this.bpm = bpm || 120;
      if (!A.ctx) return;
      this.idx = 0;
      this.loopStart = A.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 60);
      this.tick();
    },
    resumeIfNeeded() { if (this.name && !this.timer && A.ctx) { const n = this.name, b = this.bpm; this.name = null; this.play(n, b); } },
    stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.name = null; },
    tick() {
      if (!A.ctx || A.ctx.state !== 'running') return;
      const song = COMPILED[this.name]; if (!song) return;
      const spb = 60 / this.bpm;
      const horizon = A.ctx.currentTime + 0.3;
      if (this.loopStart < A.ctx.currentTime - 1) { // fell behind (tab hidden) – resync
        this.loopStart = A.ctx.currentTime + 0.05; this.idx = 0;
      }
      let guard = 0;
      while (guard++ < 200) {
        if (this.idx >= song.events.length) { this.idx = 0; this.loopStart += song.total * spb; }
        const ev = song.events[this.idx];
        const t = this.loopStart + ev.b * spb;
        if (t > horizon) break;
        this.idx++;
        if (t < A.ctx.currentTime - 0.02) continue;
        const dest = A.bgmGain;
        if (ev.kind === 'mel') A.bell(freq(ev.n), t, Math.max(0.25, ev.d * spb * 1.1), 0.2, dest);
        else if (ev.kind === 'bass') {
          let f = freq(ev.n + '3');
          if (f > 200) f /= 2;
          if (ev.fifth) f *= 1.4983;
          A.tone(f, t, spb * 0.9, { type: 'triangle', vol: ev.soft ? 0.12 : 0.2, dest });
        } else if (ev.kind === 'sleigh') A.noise(t, 0.07, { filter: 'highpass', freq: 8000, vol: ev.strong ? 0.07 : 0.035, dest });
      }
    }
  };

  window.SFX = A;
  window.BGM = BGM;
})();
