/* Rehearsal / load-test bots.
   Usage:  node tools/bots.js <server-url> <count>
   e.g.    node tools/bots.js http://localhost:3000 40
   Bots join, pick teams with free seats, play every game with random scores and answer quizzes. Ctrl+C to stop. */
const { io } = require('socket.io-client');
const { GAMES } = require('../public/shared/games-meta.js');
const TRACK = require('../public/shared/kart-track.js');
const META = Object.fromEntries(GAMES.map(g => [g.id, g]));

const url = process.argv[2] || 'http://localhost:3000';
const count = Math.max(1, Math.min(200, parseInt(process.argv[3], 10) || 20));
const NAMES = ['루돌프', '눈사람', '산타', '엘프', '펭귄', '쿠키', '양말', '썰매', '별님', '호빵'];

let connected = 0, finals = 0, answers = 0;

function startBot(i) {
  const pid = 'bot' + i + '_' + Math.random().toString(36).slice(2, 7);
  const name = NAMES[i % NAMES.length] + (i + 1);
  const s = io(url, { transports: ['websocket'], reconnection: true });
  let offset = 0, st = null, playingKey = null, quizKey = null, picking = false, volunteered = null;
  let kartTimers = [], myKart = null;
  const skill = 0.5 + Math.random() * 0.8;
  s.on('kart', d => {
    if (!myKart || d.key !== myKart.key) return;
    const me = d.k.find(a => a[0] === myKart.teamId); if (!me) return;
    // simple driving: counter the curve, stay near the centre, a bit sloppy
    const p = me[1], x = me[2], v = me[3];
    let want = TRACK.curv(p + 30) * v * 0.6 / 1.7 + (0 - x) * 1.2 + (Math.random() - 0.5) * (1.4 - skill);
    const d2 = want > 0.35 ? 1 : want < -0.35 ? -1 : 0;
    if (d2 !== myKart.steer) { myKart.steer = d2; s.emit('kart:steer', { key: d.key, d: d2 }); }
  });

  s.on('connect', () => {
    connected++;
    const t0 = Date.now();
    s.emit('sync', v => { offset = v - (t0 + Date.now()) / 2; });
    s.emit('join', { pid, name });
  });
  s.on('disconnect', () => { connected--; });
  s.on('state', state => {
    st = state;
    const me = st.players.find(p => p.id === pid);
    if (me && !me.teamId && st.teams.length && !picking) {
      const free = st.teams.filter(t => st.players.filter(p => p.teamId === t.id).length < st.capacity);
      if (free.length) {
        picking = true;
        const tm = free[Math.floor(Math.random() * free.length)];
        setTimeout(() => s.emit('pickTeam', { teamId: tm.id }, () => { picking = false; }), Math.random() * 1500);
      }
    }
    if (st.phase === 'intro' && st.intro && st.intro.id === 'kart' && me && me.teamId && volunteered !== st.intro && Math.random() < 0.25) {
      volunteered = st.intro;
      if (!(st.intro.drivers || {})[me.teamId]) setTimeout(() => s.emit('kart:volunteer', { on: true }, () => { }), 300 + Math.random() * 2000);
    }
    if ((st.phase === 'countdown' || st.phase === 'playing') && st.game && st.game.key !== playingKey && st.game.participants.includes(pid)) {
      playingKey = st.game.key;
      if (st.game.drivers) playKart(st.game, me.teamId); else play(st.game);
    }
    if (st.phase !== 'countdown' && st.phase !== 'playing' && kartTimers.length) { kartTimers.forEach(clearInterval); kartTimers = []; myKart = null; }
    if (st.phase === 'quiz-q' && st.quiz && (st.quiz.key + st.quiz.i) !== quizKey) {
      quizKey = st.quiz.key + st.quiz.i;
      const z = st.quiz;
      const wait = Math.max(0, z.startAt - (Date.now() + offset)) + 800 + Math.random() * 8000;
      setTimeout(() => s.emit('quizAnswer', { key: z.key, i: z.i, c: Math.floor(Math.random() * 4) }, () => { answers++; }), wait);
    }
  });
  s.on('reset', () => { playingKey = null; s.emit('join', { pid, name }); });

  function playKart(g, teamId) {
    const key = g.key;
    if (g.drivers[teamId] === pid) { myKart = { key, teamId, steer: 0 }; return; }
    // booster: tap roughly once per meter pass with skill-based accuracy, use items when they arrive
    let item = null;
    const iv = setInterval(() => {
      if (Date.now() + offset < g.startAt) return;
      const r = Math.random() * skill;
      const q = r > 0.75 ? 2 : r > 0.35 ? 1 : 0;
      s.emit('kart:hit', { key, q }, res => {
        if (res && res.ok && res.item && !item) {
          item = res.item;
          setTimeout(() => s.emit('kart:item', { key }, () => { item = null; }), 1000 + Math.random() * 4000);
        }
      });
    }, 700 + Math.random() * 300);
    kartTimers.push(iv);
  }

  function play(g) {
    const meta = META[g.id];
    const startIn = g.startAt - (Date.now() + offset);
    const dur = g.endAt - g.startAt;
    let score = 0;
    setTimeout(() => {
      if (meta.endWhenAllDone) {
        const fin = g.id === 'stop10' ? Math.round(Math.max(0, 100 - Math.abs((Math.random() - 0.5) * 3) * 50)) : Math.round(160 + Math.random() * 120);
        setTimeout(() => { s.emit('final', { key: g.key, score: fin }); finals++; }, Math.min(dur - 500, 9000 + Math.random() * 3000));
        return;
      }
      const rate = (meta.maxScore / (dur / 1000)) * 0.25 * skill;
      const iv = setInterval(() => {
        score += rate * 0.3 * (0.5 + Math.random());
        s.emit('progress', { key: g.key, score: Math.round(score) });
      }, 300);
      setTimeout(() => { clearInterval(iv); s.emit('final', { key: g.key, score: Math.round(score) }); finals++; }, dur);
    }, Math.max(0, startIn));
  }
}

for (let i = 0; i < count; i++) setTimeout(() => startBot(i), i * 60);
setInterval(() => console.log(`[bots] connected ${connected}/${count} | finals sent ${finals} | quiz answers ${answers}`), 5000);
