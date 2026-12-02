'use strict';
/* Year-end team party game server: one event room, host big screen + player phones. */
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { GAMES, RANK_POINTS } = require('./public/shared/games-meta.js');
const { TOPICS, QUESTIONS: QUIZ } = require('./quiz-data.js');
const TOPIC_IDS = TOPICS.map(x => x.id);
const KART = require('./kart-server.js');

const PORT = process.env.PORT || 3000;
const HOST_KEY = String(process.env.HOST_KEY || '1225');
const COUNTDOWN = 3500;   // ms from "start" until play begins
const GRACE = 1500;       // ms after game end to collect final scores
const QUIZ_LEAD = 1500;   // ms between showing question and allowing answers
const QUIZ_TIME = 12000;  // ms to answer
const SPIN_MS = 6500;     // lottery spin animation length
const MAX_TEAMS = 12;
const MAX_CAP = 30;
const COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#4895ef', '#9b5de5', '#06d6a0', '#ff70a6', '#ffd166', '#8ac926', '#ff924c', '#00bbf9', '#c77dff'];
const DEFAULT_EMOJI = ['🦌', '⛄', '🎅', '🐧', '🍪', '🧝', '🧦', '🛷', '🍬', '🎄', '🔔', '⭐'];
const GAME_BY_ID = Object.fromEntries(GAMES.map(g => [g.id, g]));

/* ---------------- HTTP ---------------- */
const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('/host', (req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));
app.get('/ping', (req, res) => res.json({ ok: true, t: Date.now() }));
app.get('/qr.svg', async (req, res) => {
  const text = String(req.query.u || '').slice(0, 500);
  if (!/^https?:\/\//i.test(text)) return res.status(400).end();
  try {
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b1a33', light: '#ffffff' } });
    res.type('image/svg+xml').set('Cache-Control', 'public, max-age=3600').send(svg);
  } catch (e) { res.status(500).end(); }
});

const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 25000, maxHttpBufferSize: 2e6 });

/* ---------------- State ---------------- */
function fresh() {
  return {
    phase: 'setup', // setup | lobby | menu | intro | countdown | playing | result | leaderboard | quiz-intro | quiz-q | quiz-reveal | lottery | final
    teams: [], capacity: 4, lotteryEnabled: true,
    players: {}, intro: null, game: null, quiz: null,
    rounds: [], adjust: {}, askedQuiz: [],
    lottery: { winners: [], spin: null },
    finalReveal: 0, createdAt: Date.now()
  };
}
let S = fresh();
let RACE = null;             // live kart race simulation (kept out of S: not serializable)
const sockOf = {};           // pid -> socket.id
let timers = [];
let liveDirty = false;

function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function ack(cb, v) { if (typeof cb === 'function') cb(v); }
function cleanText(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max); }
function cleanTeamName(n, i) {
  const fallback = { ko: (i + 1) + '팀', en: 'Team ' + (i + 1) };
  if (!n) return fallback;
  if (typeof n === 'string') { const v = cleanText(n, 20); return v ? { ko: v, en: v } : fallback; }
  const ko = cleanText(n.ko, 20), en = cleanText(n.en, 20);
  if (!ko && !en) return fallback;
  return { ko: ko || en, en: en || ko };
}
function teamCount(tid, exceptPid) { return Object.values(S.players).filter(p => p.teamId === tid && p.id !== exceptPid).length; }
function canJoinTeam(tid, pid) { return !!S.teams.find(t => t.id === tid) && teamCount(tid, pid) < S.capacity; }
function clampScore(gameId, v) {
  const meta = GAME_BY_ID[gameId];
  let n = Number(v); if (!isFinite(n)) n = 0;
  n = Math.max(0, Math.min(meta ? meta.maxScore : 1e6, n));
  return Math.round(n * 10) / 10;
}

function totals() {
  const tot = {};
  S.teams.forEach(t => { tot[t.id] = S.adjust[t.id] || 0; });
  S.rounds.forEach(r => r.results.forEach(x => { if (tot[x.teamId] != null) tot[x.teamId] += x.points; }));
  return tot;
}

function teamAverages(participants, scores) {
  const groups = {};
  participants.forEach(pid => {
    const p = S.players[pid]; if (!p || !p.teamId) return;
    (groups[p.teamId] = groups[p.teamId] || []).push(scores[pid] || 0);
  });
  return S.teams.filter(t => groups[t.id]).map(t => {
    const arr = groups[t.id];
    return { teamId: t.id, avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 10) / 10, n: arr.length };
  });
}

function computeRound(gameId, key, scores, participants) {
  const res = teamAverages(participants, scores).sort((a, b) => b.avg - a.avg);
  let rank = 0, prev = null;
  res.forEach((r, i) => {
    if (prev === null || r.avg < prev) { rank = i + 1; prev = r.avg; }
    r.rank = rank;
    r.points = r.avg > 0 ? (RANK_POINTS[rank - 1] || 1) : 0;
  });
  const top = participants.filter(pid => S.players[pid])
    .map(pid => ({ pid, name: S.players[pid].name, teamId: S.players[pid].teamId, score: Math.round((scores[pid] || 0) * 10) / 10 }))
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const sc = {};
  participants.forEach(pid => { sc[pid] = Math.round((scores[pid] || 0) * 10) / 10; });
  const round = { key, gameId, results: res, top, scores: sc, at: Date.now() };
  S.rounds.push(round);
  S.phase = 'result';
  return round;
}

/* ---------------- Public state ---------------- */
function pub() {
  const tot = totals();
  const teams = S.teams.map(t => ({ ...t, total: tot[t.id] || 0, count: teamCount(t.id) }));
  const players = Object.values(S.players).map(p => ({ id: p.id, name: p.name, teamId: p.teamId, connected: p.connected }));
  let game = null;
  if (S.game) {
    const g = S.game;
    game = { id: g.id, key: g.key, startAt: g.startAt, endAt: g.endAt, participants: g.participants, doneCount: Object.keys(g.done).length };
    if (g.drivers) { game.drivers = g.drivers; game.laps = g.laps; }
  }
  let quiz = null;
  if (S.quiz) {
    const z = S.quiz;
    const qd = z.i >= 0 && z.i < z.qs.length ? QUIZ[z.qs[z.i]] : null;
    quiz = {
      key: z.key, i: z.i, len: z.qs.length, startAt: z.startAt, endAt: z.endAt, topics: z.topics,
      q: qd ? { q: qd.q, o: qd.o, t: qd.t } : null,
      answered: Object.keys(z.answers).length, participants: z.participants,
      reveal: S.phase === 'quiz-reveal' && qd ? { a: qd.a, counts: z.counts, pts: z.lastPts } : null,
      scores: z.scores
    };
  }
  return {
    phase: S.phase, teams, capacity: S.capacity, lotteryEnabled: S.lotteryEnabled, players,
    intro: S.intro, game, quiz, rounds: S.rounds, adjust: S.adjust,
    lottery: S.lottery, finalReveal: S.finalReveal, serverNow: Date.now()
  };
}

let bt = null;
function bc() {
  if (bt) return;
  bt = setTimeout(() => {
    bt = null;
    const p = pub();
    io.to('players').emit('state', p);
    io.to('hosts').emit('state', { ...p, snapshot: S });
  }, 40);
}

// live team averages to host screens during a game
setInterval(() => {
  if (!liveDirty || !S.game) return;
  liveDirty = false;
  const g = S.game;
  io.to('hosts').emit('live', { key: g.key, teams: teamAverages(g.participants, g.scores), done: Object.keys(g.done).length, total: g.participants.length });
}, 250);

/* ---------------- Game flow ---------------- */
function stopRace() {
  if (RACE) { RACE.stop(); RACE = null; }
  io.in('kdrv').socketsLeave('kdrv');
}

function cancelActivity() {
  clearTimers();
  stopRace();
  S.game = null; S.quiz = null; S.intro = null;
  if (S.lottery.spin && !S.lottery.spin.done) S.lottery.spin = null;
}

function activeParticipants() {
  return Object.values(S.players).filter(p => p.teamId && p.connected).map(p => p.id);
}

function startGame(id) {
  const meta = GAME_BY_ID[id];
  const now = Date.now();
  const key = 'g' + now;
  const intro = S.intro || {};
  S.game = { id, key, startAt: now + COUNTDOWN, endAt: now + COUNTDOWN + meta.duration, participants: activeParticipants(), scores: {}, done: {}, ended: false };
  if (meta.special === 'kart') setupKart(S.game, intro.drivers || {}, meta);
  S.phase = 'countdown';
  S.intro = null;
  later(() => { if (S.game && S.game.key === key && S.phase === 'countdown') { S.phase = 'playing'; bc(); } }, COUNTDOWN);
  later(() => endGame(key), COUNTDOWN + meta.duration + GRACE);
}

/* ---------------- Kart race ---------------- */
function setupKart(g, wanted, meta) {
  stopRace();
  const teams = [];
  g.drivers = {};
  g.laps = meta.laps || 2;
  S.teams.forEach(tm => {
    const members = g.participants.filter(pid => S.players[pid] && S.players[pid].teamId === tm.id);
    if (!members.length) return;
    let driver = wanted[tm.id];
    if (!members.includes(driver)) driver = members[Math.floor(Math.random() * members.length)];
    g.drivers[tm.id] = driver;
    teams.push({ teamId: tm.id, driver, boosters: members.filter(pid => pid !== driver) });
  });
  const key = g.key;
  RACE = KART.createRace({
    io, key: g.key, startAt: g.startAt, maxEnd: g.endAt, laps: g.laps, teams,
    connected: pid => !!(S.players[pid] && S.players[pid].connected),
    name: pid => (S.players[pid] ? S.players[pid].name : ''),
    onDone: () => endGame(key)
  });
  Object.values(g.drivers).forEach(pid => { const s = sockOf[pid] && io.sockets.sockets.get(sockOf[pid]); if (s) s.join('kdrv'); });
}

function computeKartRound(g) {
  const res = RACE ? RACE.results() : [];
  const scores = RACE ? RACE.scores() : {};
  const results = res.map((r, i) => ({
    teamId: r.teamId, avg: r.pct, time: r.finishMs || 0, rank: i + 1,
    n: g.participants.filter(pid => S.players[pid] && S.players[pid].teamId === r.teamId).length,
    points: RANK_POINTS[i] || 1
  }));
  const top = Object.entries(scores).filter(([pid]) => S.players[pid])
    .map(([pid, score]) => ({ pid, name: S.players[pid].name, teamId: S.players[pid].teamId, score }))
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const round = { key: g.key, gameId: g.id, results, top, scores, drivers: g.drivers, at: Date.now() };
  S.rounds.push(round);
  S.phase = 'result';
  stopRace();
}

function endGame(key) {
  const g = S.game;
  if (!g || g.key !== key || g.ended) return;
  g.ended = true;
  if (g.drivers) computeKartRound(g);
  else computeRound(g.id, g.key, g.scores, g.participants);
  S.game = null;
  bc();
}

function checkAllDone() {
  const g = S.game; if (!g || g.ended) return;
  if (g.participants.length && g.participants.every(pid => g.done[pid] || !S.players[pid])) {
    const key = g.key;
    later(() => endGame(key), 700);
  }
}

function cleanTopics(list) {
  const arr = Array.isArray(list) ? list.filter(x => TOPIC_IDS.includes(x)) : [];
  return [...new Set(arr)];
}

function startQuiz(count, topics) {
  const n = Math.max(3, Math.min(15, parseInt(count, 10) || 5));
  const tp = cleanTopics(topics);
  const inTopic = i => !tp.length || tp.includes(QUIZ[i].t);
  const all = QUIZ.map((_, i) => i).filter(inTopic);
  let pool = all.filter(i => !S.askedQuiz.includes(i));
  if (pool.length < n) {
    // not enough fresh questions in these topics: reuse already-asked ones from the same topics
    const fresh = pool.slice();
    const old = all.filter(i => !fresh.includes(i));
    for (let i = old.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [old[i], old[j]] = [old[j], old[i]]; }
    pool = fresh.concat(old.slice(0, n - fresh.length));
    S.askedQuiz = S.askedQuiz.filter(i => !all.includes(i));
  }
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const qs = pool.slice(0, n);
  S.askedQuiz.push(...qs);
  S.quiz = { key: 'q' + Date.now(), qs, topics: tp, i: -1, scores: {}, answers: {}, counts: [0, 0, 0, 0], lastPts: {}, participants: activeParticipants(), startAt: 0, endAt: 0 };
  S.intro = null;
  S.phase = 'quiz-intro';
}

function quizNext() {
  const z = S.quiz; if (!z) throw new Error('no quiz');
  if (S.phase !== 'quiz-intro' && S.phase !== 'quiz-reveal') throw new Error('bad phase');
  z.i++;
  if (z.i >= z.qs.length) { finishQuiz(); return; }
  const now = Date.now();
  z.answers = {}; z.counts = [0, 0, 0, 0]; z.lastPts = {};
  z.startAt = now + QUIZ_LEAD; z.endAt = z.startAt + QUIZ_TIME;
  S.phase = 'quiz-q';
  const key = z.key, i = z.i;
  later(() => quizReveal(key, i), QUIZ_LEAD + QUIZ_TIME + 400);
}

function quizReveal(key, i) {
  const z = S.quiz;
  if (!z || z.key !== key || z.i !== i || S.phase !== 'quiz-q') return;
  const qd = QUIZ[z.qs[z.i]];
  z.counts = [0, 0, 0, 0]; z.lastPts = {};
  Object.entries(z.answers).forEach(([pid, a]) => {
    z.counts[a.c] = (z.counts[a.c] || 0) + 1;
    const pts = a.c === qd.a ? a.pts : 0;
    z.lastPts[pid] = pts;
    z.scores[pid] = (z.scores[pid] || 0) + pts;
  });
  S.phase = 'quiz-reveal';
  bc();
}

function finishQuiz() {
  const z = S.quiz;
  computeRound('quiz', z.key, z.scores, z.participants);
  S.quiz = null;
}

/* ---------------- Snapshot restore ---------------- */
function restore(snap) {
  if (!snap || !Array.isArray(snap.teams) || !snap.teams.length) throw new Error('bad snapshot');
  const s = fresh();
  s.teams = snap.teams.slice(0, MAX_TEAMS).map((t, i) => ({ id: String(t.id || ('t' + (i + 1))), name: cleanTeamName(t.name, i), emoji: cleanText(t.emoji, 8) || DEFAULT_EMOJI[i], color: COLORS[i % COLORS.length] }));
  s.capacity = Math.max(1, Math.min(MAX_CAP, parseInt(snap.capacity, 10) || 4));
  s.lotteryEnabled = snap.lotteryEnabled !== false;
  Object.values(snap.players || {}).forEach(p => {
    if (!p || !p.id) return;
    const id = cleanText(p.id, 40);
    s.players[id] = { id, name: cleanText(p.name, 12) || 'Player', teamId: s.teams.find(t => t.id === p.teamId) ? p.teamId : null, connected: !!sockOf[id], joinedAt: p.joinedAt || Date.now() };
  });
  s.rounds = Array.isArray(snap.rounds) ? snap.rounds.slice(0, 100) : [];
  s.adjust = snap.adjust && typeof snap.adjust === 'object' ? snap.adjust : {};
  s.askedQuiz = Array.isArray(snap.askedQuiz) ? snap.askedQuiz.filter(n => Number.isInteger(n)) : [];
  s.lottery = { winners: snap.lottery && Array.isArray(snap.lottery.winners) ? snap.lottery.winners.slice(0, 200) : [], spin: null };
  s.phase = ['lobby', 'menu', 'leaderboard', 'final'].includes(snap.phase) ? snap.phase : 'menu';
  s.finalReveal = parseInt(snap.finalReveal, 10) || 0;
  clearTimers();
  stopRace();
  S = s;
}

/* ---------------- Sockets ---------------- */
io.on('connection', socket => {
  const auth = socket.handshake.auth || {};
  socket.on('sync', cb => ack(cb, Date.now()));

  if (auth.role === 'host') {
    if (String(auth.hostKey || '') !== HOST_KEY) {
      socket.emit('auth', { ok: false });
      setTimeout(() => socket.disconnect(true), 300);
      return;
    }
    socket.join('hosts');
    socket.emit('auth', { ok: true });
    socket.emit('state', { ...pub(), snapshot: S });
    registerHost(socket);
    return;
  }

  socket.join('players');
  socket.emit('state', pub());
  registerPlayer(socket);
});

function registerPlayer(socket) {
  const me = () => S.players[socket.data.pid];

  socket.on('join', (d, cb) => {
    d = d || {};
    const pid = cleanText(d.pid, 40);
    const name = cleanText(d.name, 12);
    if (!pid || !name) return ack(cb, { ok: false, err: 'name' });
    let p = S.players[pid];
    if (!p) {
      p = { id: pid, name, teamId: null, connected: true, joinedAt: Date.now() };
      S.players[pid] = p;
      if (d.teamId && canJoinTeam(d.teamId, pid)) p.teamId = d.teamId;
    } else {
      p.name = name;
    }
    // drop a stale socket mapping for the same player
    if (sockOf[pid] && sockOf[pid] !== socket.id) {
      const old = io.sockets.sockets.get(sockOf[pid]);
      if (old) old.data.pid = null;
    }
    p.connected = true;
    socket.data.pid = pid;
    sockOf[pid] = socket.id;
    if (RACE && RACE.isDriver(pid)) socket.join('kdrv');
    ack(cb, { ok: true, teamId: p.teamId });
    bc();
  });

  /* kart race */
  socket.on('kart:volunteer', (d, cb) => {
    const p = me();
    if (!p || !p.teamId || S.phase !== 'intro' || !S.intro || S.intro.id !== 'kart') return ack(cb, { ok: false });
    const dr = S.intro.drivers;
    if (d && d.on) {
      const cur = dr[p.teamId];
      if (cur && cur !== p.id && S.players[cur] && S.players[cur].connected) return ack(cb, { ok: false, err: 'taken' });
      dr[p.teamId] = p.id;
    } else if (dr[p.teamId] === p.id) delete dr[p.teamId];
    ack(cb, { ok: true }); bc();
  });
  socket.on('kart:steer', d => {
    const p = me();
    if (RACE && p && d && S.game && d.key === S.game.key) RACE.steer(p.id, d.d);
  });
  socket.on('kart:hit', (d, cb) => {
    const p = me();
    if (!RACE || !p || !d || !S.game || d.key !== S.game.key) return ack(cb, { ok: false });
    ack(cb, RACE.hit(p.id, d.q));
  });
  socket.on('kart:item', (d, cb) => {
    const p = me();
    if (!RACE || !p || !d || !S.game || d.key !== S.game.key) return ack(cb, { ok: false });
    ack(cb, RACE.useItem(p.id));
  });
  socket.on('kart:me', (d, cb) => {
    const p = me();
    if (!RACE || !p || !d || !S.game || d.key !== S.game.key) return ack(cb, null);
    ack(cb, RACE.me(p.id));
  });

  socket.on('pickTeam', (d, cb) => {
    const p = me(); if (!p) return ack(cb, { ok: false, err: 'nojoin' });
    const tid = d && d.teamId;
    if (p.teamId && !['lobby', 'setup'].includes(S.phase)) return ack(cb, { ok: false, err: 'locked' });
    if (!S.teams.find(t => t.id === tid)) return ack(cb, { ok: false, err: 'noteam' });
    if (!canJoinTeam(tid, p.id)) return ack(cb, { ok: false, err: 'full' });
    p.teamId = tid;
    ack(cb, { ok: true }); bc();
  });

  socket.on('leaveTeam', (d, cb) => {
    const p = me(); if (!p) return ack(cb, { ok: false });
    if (!['lobby', 'setup'].includes(S.phase)) return ack(cb, { ok: false, err: 'locked' });
    p.teamId = null; ack(cb, { ok: true }); bc();
  });

  socket.on('progress', d => {
    const g = S.game, p = me();
    if (!g || !p || !d || d.key !== g.key || g.ended || g.done[p.id]) return;
    if (!g.participants.includes(p.id)) return;
    g.scores[p.id] = clampScore(g.id, d.score);
    liveDirty = true;
  });

  socket.on('final', d => {
    const g = S.game, p = me();
    if (!g || !p || !d || d.key !== g.key || g.ended || g.done[p.id]) return;
    if (!g.participants.includes(p.id)) return;
    g.scores[p.id] = clampScore(g.id, d.score);
    g.done[p.id] = true;
    liveDirty = true;
    checkAllDone();
  });

  socket.on('quizAnswer', (d, cb) => {
    const z = S.quiz, p = me();
    if (!z || !p || !p.teamId || !d || S.phase !== 'quiz-q' || d.key !== z.key || d.i !== z.i) return ack(cb, { ok: false });
    if (z.answers[p.id]) return ack(cb, { ok: false, err: 'already' });
    const c = parseInt(d.c, 10);
    if (!(c >= 0 && c < 4)) return ack(cb, { ok: false });
    const now = Date.now();
    if (now < z.startAt - 300 || now > z.endAt + 600) return ack(cb, { ok: false, err: 'time' });
    const remain = Math.max(0, Math.min(QUIZ_TIME, z.endAt - now));
    z.answers[p.id] = { c, pts: 500 + Math.round(500 * remain / QUIZ_TIME) };
    if (!z.participants.includes(p.id)) z.participants.push(p.id);
    ack(cb, { ok: true });
    const active = z.participants.filter(pid => S.players[pid] && S.players[pid].connected);
    if (active.length && active.every(pid => z.answers[pid])) {
      const key = z.key, i = z.i;
      later(() => quizReveal(key, i), 500);
    }
    bc();
  });

  socket.on('disconnect', () => {
    const pid = socket.data.pid;
    if (pid && sockOf[pid] === socket.id) {
      delete sockOf[pid];
      const p = S.players[pid];
      if (p) { p.connected = false; bc(); }
    }
  });
}

function registerHost(socket) {
  const on = (ev, fn) => socket.on(ev, (d, cb) => {
    try { const r = fn(d || {}); ack(cb, r || { ok: true }); bc(); }
    catch (e) { ack(cb, { ok: false, err: String(e && e.message || e) }); }
  });

  on('host:setup', d => {
    const list = Array.isArray(d.teams) ? d.teams : [];
    const n = Math.max(2, Math.min(MAX_TEAMS, list.length));
    const teams = [];
    for (let i = 0; i < n; i++) {
      const t = list[i] || {};
      teams.push({ id: 't' + (i + 1), name: cleanTeamName(t.name, i), emoji: cleanText(t.emoji, 8) || DEFAULT_EMOJI[i], color: COLORS[i] });
    }
    S.teams = teams;
    S.capacity = Math.max(1, Math.min(MAX_CAP, parseInt(d.capacity, 10) || 4));
    S.lotteryEnabled = d.lotteryEnabled !== false;
    Object.values(S.players).forEach(p => { if (p.teamId && !S.teams.find(t => t.id === p.teamId)) p.teamId = null; });
    if (S.phase === 'setup') S.phase = 'lobby';
  });

  on('host:goto', d => {
    const allowed = ['lobby', 'menu', 'leaderboard', 'final', 'lottery'];
    if (!allowed.includes(d.phase)) throw new Error('bad phase');
    if (!S.teams.length) throw new Error('no teams');
    cancelActivity();
    if (d.phase === 'final') S.finalReveal = 0;
    S.phase = d.phase;
  });

  on('host:select', d => {
    if (!S.teams.length) throw new Error('no teams');
    if (d.id !== 'quiz' && !GAME_BY_ID[d.id]) throw new Error('bad game');
    cancelActivity();
    S.intro = { id: d.id, count: d.id === 'quiz' ? Math.max(3, Math.min(15, parseInt(d.count, 10) || 5)) : 0 };
    if (d.id === 'quiz') S.intro.topics = cleanTopics(d.topics);
    if (d.id === 'kart') S.intro.drivers = {};
    S.phase = 'intro';
  });

  on('host:start', () => {
    if (S.phase !== 'intro' || !S.intro) throw new Error('bad phase');
    if (S.intro.id === 'quiz') startQuiz(S.intro.count, S.intro.topics);
    else startGame(S.intro.id);
  });

  on('host:endNow', () => {
    if (S.game) {
      const key = S.game.key;
      clearTimers();
      endGame(key);
    }
  });

  on('host:quizNext', () => quizNext());
  on('host:quizReveal', () => { if (S.quiz && S.phase === 'quiz-q') quizReveal(S.quiz.key, S.quiz.i); });

  on('host:lotterySpin', d => {
    if (S.phase !== 'lottery') throw new Error('bad phase');
    if (S.lottery.spin && !S.lottery.spin.done) throw new Error('spinning');
    const cands = (Array.isArray(d.candidates) ? d.candidates : []).slice(0, 300)
      .map(c => ({ name: cleanText(c && c.name, 20), pid: c && c.pid ? cleanText(c.pid, 40) : null }))
      .filter(c => c.name);
    if (!cands.length) throw new Error('no candidates');
    const winner = Math.floor(Math.random() * cands.length);
    const spin = { id: 's' + Date.now(), candidates: cands, winner, prize: cleanText(d.prize, 30), startAt: Date.now() + 300, dur: SPIN_MS, done: false };
    S.lottery.spin = spin;
    later(() => {
      if (S.lottery.spin !== spin) return;
      spin.done = true;
      S.lottery.winners.push({ name: cands[winner].name, pid: cands[winner].pid, prize: spin.prize, at: Date.now() });
      bc();
    }, 300 + SPIN_MS);
  });
  on('host:lotteryClear', () => { S.lottery = { winners: [], spin: null }; });

  on('host:finalNext', () => { if (S.phase === 'final') S.finalReveal++; });
  on('host:finalPrev', () => { if (S.phase === 'final') S.finalReveal = Math.max(0, S.finalReveal - 1); });

  on('host:adjust', d => {
    if (!S.teams.find(t => t.id === d.teamId)) throw new Error('bad team');
    const delta = Math.max(-100, Math.min(100, parseInt(d.delta, 10) || 0));
    S.adjust[d.teamId] = (S.adjust[d.teamId] || 0) + delta;
  });
  on('host:undoRound', () => { S.rounds.pop(); });
  on('host:kick', d => {
    const p = S.players[d.pid]; if (!p) return;
    delete S.players[d.pid];
    const sid = sockOf[d.pid];
    if (sid) { const s = io.sockets.sockets.get(sid); if (s) { s.emit('kicked'); s.data.pid = null; } delete sockOf[d.pid]; }
  });
  on('host:movePlayer', d => {
    const p = S.players[d.pid]; if (!p) throw new Error('no player');
    if (d.teamId && !S.teams.find(t => t.id === d.teamId)) throw new Error('bad team');
    p.teamId = d.teamId || null;
  });
  on('host:reset', () => {
    cancelActivity();
    S = fresh();
    Object.keys(sockOf).forEach(k => delete sockOf[k]);
    io.to('players').emit('reset');
  });
  on('host:restore', d => {
    if (S.teams.length) throw new Error('already running');
    restore(d.snapshot);
  });
}

server.listen(PORT, () => {
  console.log(`Xmas team games running on http://localhost:${PORT}  (host: /host, key: ${process.env.HOST_KEY ? '(from HOST_KEY env)' : HOST_KEY})`);
});
