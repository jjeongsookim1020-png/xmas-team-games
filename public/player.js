/* Player (phone) client */
(function () {
  const { GAMES, QUIZ_META } = window.GAME_META;
  const META = Object.fromEntries(GAMES.map(g => [g.id, g]));
  META.quiz = QUIZ_META;
  const t = I18N.t, L = I18N.L;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  function genId() { return 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  let pid = store.get('xg_pid'); if (!pid) { pid = genId(); store.set('xg_pid', pid); }
  let myName = store.get('xg_name') || '';
  let ST = null;
  let offset = 0;
  const now = () => Date.now() + offset;
  let joinPending = false, lastJoinTry = 0;
  let screenKey = null, lastHtml = '';
  let activeGame = null;
  let quizLocal = { key: null, i: -1, choice: null };
  let celebrated = {};

  const main = document.getElementById('main');
  const topEl = document.getElementById('top');
  const snow = FX.snow(document.getElementById('snow'), 45);

  SFX.setSfx(store.get('xg_sfx') !== '0');

  /* ---------------- Socket ---------------- */
  const socket = io({ transports: ['websocket', 'polling'] });

  async function syncClock() {
    let best = null;
    for (let i = 0; i < 5; i++) {
      const t0 = Date.now();
      const st = await new Promise(res => { socket.timeout(3000).emit('sync', (err, v) => res(err ? null : v)); });
      const t1 = Date.now();
      if (st == null) continue;
      const rtt = t1 - t0;
      if (!best || rtt < best.rtt) best = { rtt, off: st - (t0 + t1) / 2 };
    }
    if (best) offset = best.off;
  }

  function join() {
    if (!myName || joinPending || !socket.connected) return;
    joinPending = true; lastJoinTry = Date.now();
    socket.emit('join', { pid, name: myName, teamId: store.get('xg_team') }, res => {
      joinPending = false;
      if (res && res.ok && res.teamId) store.set('xg_team', res.teamId);
      render();
    });
  }

  socket.on('connect', () => { syncClock(); join(); });
  socket.on('disconnect', () => renderTop());
  socket.on('state', s => {
    ST = s;
    const m = me();
    if (myName && (!m || !m.connected) && !joinPending && Date.now() - lastJoinTry > 2500) join();
    if (m && m.teamId) store.set('xg_team', m.teamId);
    render();
  });
  socket.on('kart', d => { if (activeGame && activeGame.onKart) activeGame.onKart(d); });
  socket.on('kart:fx', d => { if (activeGame && activeGame.onFx) activeGame.onFx(d); });
  socket.on('kicked', () => { store.del('xg_team'); store.del('xg_name'); myName = ''; screenKey = null; render(); });
  socket.on('reset', () => { store.del('xg_team'); store.del('xg_pid'); pid = genId(); store.set('xg_pid', pid); screenKey = null; celebrated = {}; join(); });

  /* ---------------- Helpers ---------------- */
  function me() { return ST && ST.players.find(p => p.id === pid); }
  function team(id) { return ST && ST.teams.find(x => x.id === id); }
  function teamName(tm) { return tm ? L(tm.name) : ''; }
  function ranked() {
    const list = ST.teams.filter(x => x.count > 0 || x.total !== 0).slice().sort((a, b) => b.total - a.total);
    let rank = 0, prev = null;
    list.forEach((x, i) => { if (prev === null || x.total < prev) { rank = i + 1; prev = x.total; } x.rank = rank; });
    return list;
  }
  function fmt(n) { return Math.round(n * 10) / 10; }
  function badge(tm) { return tm ? `<span class="tbadge" style="--tc:${tm.color}">${tm.emoji} ${esc(teamName(tm))}</span>` : ''; }

  /* ---------------- Top bar ---------------- */
  function renderTop() {
    const m = me(), tm = m && team(m.teamId);
    topEl.innerHTML = `
      <div class="top-left">${tm ? badge(tm) : `<span class="brand">🎄 ${t('title')}</span>`}${m ? `<span class="pname">${esc(m.name)}</span>` : ''}</div>
      <div class="top-right">
        ${socket.connected ? '' : `<span class="offline">${t('offline')}</span>`}
        <button class="icon-btn" data-act="sfx">${SFX.sfxOn ? '🔊' : '🔇'}</button>
        <button class="lang-toggle" data-act="lang">${I18N.lang === 'ko' ? 'EN' : '한국어'}</button>
      </div>`;
  }

  /* ---------------- Screen selection ---------------- */
  function decide() {
    if (!ST) return { key: 'loading' };
    if (!myName) return { key: 'name', sticky: true };
    const m = me();
    if (!m) return { key: 'connecting' };
    if (ST.phase === 'setup' || !ST.teams.length) return { key: 'waitHost' };
    if (!m.teamId) return { key: 'team' };
    switch (ST.phase) {
      case 'lobby': return { key: 'lobby' };
      case 'intro': return { key: 'intro' };
      case 'countdown':
      case 'playing':
        if (ST.game && ST.game.drivers && ST.game.participants.includes(pid)) return { key: 'kart:' + ST.game.key, sticky: true };
        if (ST.game && ST.game.participants.includes(pid)) return { key: 'game:' + ST.game.key, sticky: true };
        return { key: 'spectate' };
      case 'quiz-intro': return { key: 'quizIntro' };
      case 'quiz-q': return { key: 'quizQ:' + ST.quiz.key + ':' + ST.quiz.i, sticky: true };
      case 'quiz-reveal': return { key: 'quizR' };
      case 'result': return { key: 'result' };
      case 'lottery': return { key: 'lottery' };
      case 'final': return { key: 'final' };
      default: return { key: 'wait' };
    }
  }

  function render() {
    renderTop();
    const d = decide();
    if (d.key !== screenKey) {
      if (activeGame) { activeGame.destroy(); activeGame = null; }
      screenKey = d.key; lastHtml = '';
      document.body.classList.toggle('in-game', d.key.startsWith('game:') || d.key.startsWith('kart:'));
      if (d.key.startsWith('game:')) { snow.stop(); mountGame(); return; }
      if (d.key.startsWith('kart:')) { snow.stop(); mountKart(); return; }
      snow.start();
      if (d.key.startsWith('quizQ:')) { mountQuizQ(); return; }
      if (d.sticky) { main.innerHTML = SCREENS[d.key](); afterRender(d.key); return; }
    } else if (d.sticky) {
      if (d.key.startsWith('quizQ:')) updateQuizQ();
      return;
    }
    const fn = SCREENS[d.key] || SCREENS.wait;
    const html = fn();
    if (html !== lastHtml) { main.innerHTML = html; lastHtml = html; afterRender(d.key); }
  }

  function afterRender(key) {
    if (key === 'name') {
      const inp = document.getElementById('nameInput');
      if (inp) { inp.value = store.get('xg_lastname') || ''; setTimeout(() => inp.focus(), 50); }
    }
    if (key === 'result') {
      const r = ST.rounds[ST.rounds.length - 1];
      const m = me();
      const mine = r && m && r.results.find(x => x.teamId === m.teamId);
      if (r && mine && mine.rank === 1 && !celebrated[r.key]) { celebrated[r.key] = 1; FX.confetti(90); SFX.play('bonus'); }
    }
    if (key === 'lottery') {
      const sp = ST.lottery.spin;
      if (sp && sp.done && sp.candidates[sp.winner].pid === pid && !celebrated[sp.id]) { celebrated[sp.id] = 1; FX.confetti(200); SFX.play('fanfare'); }
    }
    if (key === 'final') {
      const m = me(); const list = ranked();
      const my = list.find(x => x.id === m.teamId);
      if (my && isRevealed(my, list) && my.rank <= 3 && !celebrated['final' + my.rank]) { celebrated['final' + my.rank] = 1; FX.confetti(my.rank === 1 ? 250 : 120); if (my.rank === 1) FX.fireworks(4); SFX.play('fanfare'); }
    }
  }
  function isRevealed(tm, list) {
    if (!tm) return false;
    const idx = list.indexOf(tm); // 0 = first
    return idx >= list.length - ST.finalReveal;
  }

  /* ---------------- Screens ---------------- */
  const SCREENS = {
    loading: () => `<div class="screen center"><div class="big-emoji bob">🎄</div><p>${t('connecting')}</p></div>`,
    connecting: () => `<div class="screen center"><div class="big-emoji bob">🎄</div><p>${t('connecting')}</p></div>`,
    name: () => `
      <div class="screen center">
        <div class="big-emoji bob">🎅</div>
        <h1 class="title">${t('title')}</h1>
        <p class="muted">${t('enterName')}</p>
        <form id="nameForm" class="name-form" autocomplete="off">
          <input id="nameInput" type="text" maxlength="12" placeholder="${t('namePh')}" enterkeyhint="done">
          <button class="btn big green" type="submit">${t('join')}</button>
        </form>
        <p class="muted small">${t('nameTip')}</p>
      </div>`,
    waitHost: () => `<div class="screen center"><div class="big-emoji bob">🧝</div><h2>${t('waitHost')}</h2><p class="muted">${t('waitHostSub')}</p></div>`,
    team: () => {
      const m = me();
      const cards = ST.teams.map(tm => {
        const members = ST.players.filter(p => p.teamId === tm.id);
        const full = members.length >= ST.capacity;
        return `<button class="team-card ${full ? 'full' : ''}" data-act="pick" data-id="${tm.id}" ${full ? 'disabled' : ''} style="--tc:${tm.color}">
          <div class="tc-emoji">${tm.emoji}</div>
          <div class="tc-name">${esc(teamName(tm))}</div>
          <div class="tc-count">${full ? t('full') : `${members.length} / ${ST.capacity}`}</div>
          <div class="tc-members">${members.map(p => esc(p.name)).join(', ')}</div>
        </button>`;
      }).join('');
      return `<div class="screen"><h2 class="center">${t('pickTeam', { name: esc(m.name) })}</h2><div class="team-grid">${cards}</div></div>`;
    },
    lobby: () => {
      const m = me(), tm = team(m.teamId);
      const mates = ST.players.filter(p => p.teamId === tm.id);
      return `<div class="screen center">
        <div class="big-emoji pop">${tm.emoji}</div>
        <h2>${t('joinedTeam', { team: `<span style="color:${tm.color}">${esc(teamName(tm))}</span>` })}</h2>
        <div class="mates card">${mates.map(p => `<span class="mate ${p.id === pid ? 'me' : ''} ${p.connected ? '' : 'off'}">${esc(p.name)}</span>`).join('')}</div>
        <p class="muted">${t('lobbyWait')}</p>
        <button class="btn ghost small" data-act="leave">${t('changeTeam')}</button>
      </div>`;
    },
    wait: () => {
      const m = me(); const list = ranked();
      const my = list.find(x => x.id === m.teamId);
      const last = ST.rounds[ST.rounds.length - 1];
      const myLast = last && last.scores[pid] != null ? last.scores[pid] : null;
      return `<div class="screen center">
        <div class="rank-hero card">
          <div class="muted">${t('ourRank')}</div>
          <div class="rank-big">${my ? t('rankN', { n: my.rank }) : '-'}</div>
          <div class="rank-pts">${my ? my.total : 0} ${t('points')}</div>
        </div>
        ${last && myLast != null ? `<p class="muted">${t('lastMine', { game: esc(L(META[last.gameId].name)), s: fmt(myLast), u: L(META[last.gameId].unit) })}</p>` : ''}
        <div class="mini-board">${list.map(x => `<div class="mb-row ${x.id === m.teamId ? 'mine' : ''}"><span class="mb-rank">${x.rank}</span><span class="mb-name">${x.emoji} ${esc(teamName(x))}</span><span class="mb-pts">${x.total}</span></div>`).join('')}</div>
        <p class="muted">${t('lookScreen')}</p>
      </div>`;
    },
    intro: () => {
      const meta = META[ST.intro.id];
      let extra = '';
      if (ST.intro.id === 'kart') {
        const m = me();
        const dpid = (ST.intro.drivers || {})[m.teamId];
        const dp = dpid && ST.players.find(p => p.id === dpid);
        if (dpid === pid) extra = `<div class="kv card mine"><div class="kv-title">${t('kYouDrive')}</div><button class="btn ghost small" data-act="kvol" data-on="0">${t('kUndrive')}</button></div>`;
        else if (dp && dp.connected) extra = `<div class="kv card"><div class="kv-title">${t('kDriverIs', { name: esc(dp.name) })}</div><div class="muted small">${t('kBoosterRole')}</div></div>`;
        else extra = `<div class="kv card"><div class="muted small">${t('kNoDriver')}</div><button class="btn big gold" data-act="kvol" data-on="1">${t('kDrive')}</button><div class="muted small">${t('kBoosterRole')}</div></div>`;
      }
      const myTm = ST.intro.id === 'kart' && team(me().teamId);
      return `<div class="screen center">
        ${myTm ? `<img class="kart-pic pop" src="${KART_DRAW.icon(myTm.color, myTm.emoji)}" alt="">` : `<div class="big-emoji pop">${meta.emoji}</div>`}
        <h1 class="title">${esc(L(meta.name))}</h1>
        <div class="howto card">${L(meta.howto).map(s => `<div>• ${esc(s)}</div>`).join('')}</div>
        ${extra}
        <p class="ready-pulse">${t('getReady')}</p>
      </div>`;
    },
    spectate: () => `<div class="screen center"><div class="big-emoji bob">👀</div><h2>${t('spectate')}</h2><p class="muted">${t('spectateSub')}</p></div>`,
    quizIntro: () => `<div class="screen center">
        <div class="big-emoji pop">${QUIZ_META.emoji}</div>
        <h1 class="title">${esc(L(QUIZ_META.name))}</h1>
        <div class="howto card">${L(QUIZ_META.howto).map(s => `<div>• ${esc(s)}</div>`).join('')}</div>
        <p class="ready-pulse">${t('getReady')}</p></div>`,
    quizR: () => {
      const z = ST.quiz; if (!z || !z.reveal) return SCREENS.wait();
      const mineChoice = quizLocal.key === z.key && quizLocal.i === z.i ? quizLocal.choice : null;
      const pts = z.reveal.pts[pid];
      const correct = pts > 0;
      const total = z.scores[pid] || 0;
      return `<div class="screen center">
        <div class="big-emoji pop">${mineChoice == null ? '⌛' : correct ? '🎉' : '😢'}</div>
        <h1 class="title ${correct ? 'ok' : 'no'}">${mineChoice == null ? t('qNoAnswer') : correct ? t('qCorrect') : t('qWrong')}</h1>
        ${correct ? `<div class="pts-pop">+${pts}</div>` : ''}
        <div class="card answer-card"><div class="muted">${t('qAnswerIs')}</div><div class="qa"><span class="qopt-badge c${z.reveal.a}">${'ABCD'[z.reveal.a]}</span> ${esc(L(z.q.o[z.reveal.a]))}</div></div>
        <p class="muted">${t('qMyTotal', { s: total })}</p>
      </div>`;
    },
    result: () => {
      const r = ST.rounds[ST.rounds.length - 1]; if (!r) return SCREENS.wait();
      const m = me(); const meta = META[r.gameId];
      const mine = r.results.find(x => x.teamId === m.teamId);
      const myScore = r.scores[pid];
      if (r.gameId === 'kart') {
        const isDriver = r.drivers && r.drivers[m.teamId] === pid;
        return `<div class="screen center">
          <div class="muted">${esc(L(meta.name))}</div>
          <div class="big-emoji pop">${mine ? (mine.rank === 1 ? '🏆' : mine.rank === 2 ? '🥈' : mine.rank === 3 ? '🥉' : '🏁') : '🏁'}</div>
          <h1 class="title">${mine ? t('roundRank', { n: mine.rank }) : '-'}</h1>
          ${mine ? `<div class="pts-pop">+${mine.points} ${t('points')}</div>` : ''}
          <div class="card stat-card">
            ${mine ? `<div><span class="muted">${t('kTeamTime')}</span> <b>${mine.time ? KART_DRAW.fmtTime(mine.time) : t('kRan', { p: fmt(mine.avg) })}</b></div>` : ''}
            ${isDriver ? `<div><b>🏎 ${t('kDriver')}</b></div>` : myScore != null ? `<div><span class="muted">${t('kMyBoost')}</span> <b>${fmt(myScore)}</b></div>` : ''}
            ${r.top[0] ? `<div><span class="muted">${t('kBoostMvp')}</span> <b>👑 ${esc(r.top[0].name)} (${fmt(r.top[0].score)})</b></div>` : ''}
          </div>
        </div>`;
      }
      return `<div class="screen center">
        <div class="muted">${esc(L(meta.name))}</div>
        <div class="big-emoji pop">${mine ? (mine.rank === 1 ? '🏆' : mine.rank === 2 ? '🥈' : mine.rank === 3 ? '🥉' : '🎄') : '🎄'}</div>
        <h1 class="title">${mine ? t('roundRank', { n: mine.rank }) : '-'}</h1>
        ${mine ? `<div class="pts-pop">+${mine.points} ${t('points')}</div>` : ''}
        <div class="card stat-card">
          ${myScore != null ? `<div><span class="muted">${t('myScore')}</span> <b>${fmt(myScore)} ${esc(L(meta.unit))}</b></div>` : ''}
          ${mine ? `<div><span class="muted">${t('teamAvg')}</span> <b>${fmt(mine.avg)} ${esc(L(meta.unit))}</b></div>` : ''}
          ${r.top[0] ? `<div><span class="muted">MVP</span> <b>👑 ${esc(r.top[0].name)} (${fmt(r.top[0].score)})</b></div>` : ''}
        </div>
      </div>`;
    },
    lottery: () => {
      const sp = ST.lottery.spin;
      const w = ST.lottery.winners;
      if (sp && sp.done && sp.candidates[sp.winner].pid === pid) {
        return `<div class="screen center"><div class="big-emoji pop">🎁</div><h1 class="title ok">${t('youWon')}</h1>${sp.prize ? `<p class="prize">${esc(sp.prize)}</p>` : ''}<p class="muted">${t('youWonSub')}</p></div>`;
      }
      return `<div class="screen center">
        <div class="big-emoji ${sp && !sp.done ? 'spin' : 'bob'}">🎁</div>
        <h2>${sp && !sp.done ? t('drawing') : t('lotteryTime')}</h2>
        ${w.length ? `<div class="card winners"><div class="muted">${t('winners')}</div>${w.slice().reverse().map(x => `<div>🎉 ${esc(x.name)}${x.prize ? ` · ${esc(x.prize)}` : ''}</div>`).join('')}</div>` : ''}
      </div>`;
    },
    final: () => {
      const m = me(); const list = ranked();
      const my = list.find(x => x.id === m.teamId);
      const rev = isRevealed(my, list);
      if (!my) return SCREENS.wait();
      if (!rev) return `<div class="screen center"><div class="big-emoji drum">🥁</div><h2>${t('finalWait')}</h2><p class="muted">${t('lookScreen')}</p></div>`;
      return `<div class="screen center">
        <div class="big-emoji pop">${my.rank === 1 ? '👑' : my.rank === 2 ? '🥈' : my.rank === 3 ? '🥉' : '🎄'}</div>
        <h1 class="title">${t('finalRank', { n: my.rank })}</h1>
        <div class="pts-pop">${my.total} ${t('points')}</div>
        <p>${my.rank === 1 ? t('finalWin') : t('finalThanks')}</p>
      </div>`;
    }
  };

  /* ---------------- Game runner ---------------- */
  function mountGame() {
    const g = ST.game; const meta = META[g.id];
    main.innerHTML = `<div class="game" id="gameRoot">
      <div class="ghead"><div class="gname">${meta.emoji} ${esc(L(meta.name))}</div><div class="gscore"><b id="gScore">0</b> <small>${esc(L(meta.unit))}</small></div></div>
      <div class="gtimer"><div class="gbar" id="gBar"></div></div>
      <div class="gbody" id="gBody"></div>
      <div class="goverlay" id="gOver"></div>
    </div>`;
    const root = document.getElementById('gameRoot');
    const scoreEl = document.getElementById('gScore');
    const bar = document.getElementById('gBar');
    const over = document.getElementById('gOver');
    let lastSent = -1, sendTm = 0, finished = false, started = false, ended = false;
    const key = g.key, startAt = g.startAt, endAt = g.endAt, duration = endAt - startAt;

    function sendProgress() {
      sendTm = 0;
      if (finished || ctx.score === lastSent) return;
      lastSent = ctx.score;
      socket.emit('progress', { key, score: ctx.score });
    }
    function sendFinal() {
      if (finished) return;
      finished = true;
      socket.emit('final', { key, score: ctx.score });
    }
    const ctx = {
      body: document.getElementById('gBody'), score: 0, lang: I18N.lang, t, duration,
      setScore(n) {
        this.score = Math.max(0, Math.round(n * 10) / 10);
        scoreEl.textContent = this.score;
        scoreEl.parentElement.classList.remove('bump'); void scoreEl.offsetWidth; scoreEl.parentElement.classList.add('bump');
        if (!sendTm) sendTm = setTimeout(sendProgress, 250);
      },
      add(d) { this.setScore(this.score + d); },
      done() {
        if (ended) return;
        ended = true; impl.stop(); sendFinal();
        setTimeout(() => { over.innerHTML = `<div class="done-box pop"><div>${t('doneWait')}</div><b>${ctx.score} ${esc(L(meta.unit))}</b></div>`; over.className = 'goverlay show soft'; }, 900);
      },
      float(x, y, text, color) {
        const el = document.createElement('div');
        el.className = 'float-txt'; el.textContent = text; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#fff';
        root.appendChild(el); setTimeout(() => el.remove(), 800);
      }
    };
    const impl = PLAYER_GAMES[g.id](ctx);
    let lastCount = null;
    const iv = setInterval(() => {
      const n = now();
      if (n < startAt) {
        const c = Math.ceil((startAt - n) / 1000);
        if (c !== lastCount) { lastCount = c; over.innerHTML = `<div class="count pop">${c}</div>`; over.className = 'goverlay show'; SFX.play('count'); }
        bar.style.width = '100%';
        return;
      }
      if (!started) {
        started = true;
        if (n - startAt < 1500) { over.innerHTML = `<div class="count go pop">GO!</div>`; setTimeout(() => { if (!ended) over.className = 'goverlay'; }, 450); }
        else over.className = 'goverlay';
        SFX.play('go');
        impl.start();
      }
      const remain = Math.max(0, endAt - n);
      bar.style.width = (remain / duration * 100) + '%';
      bar.classList.toggle('hurry', remain < 4000);
      if (remain <= 0 && !ended) {
        ended = true; impl.stop(); sendFinal(); SFX.play('whistle');
        over.innerHTML = `<div class="done-box pop"><div>${t('timeUp')}</div><b>${ctx.score} ${esc(L(meta.unit))}</b></div>`;
        over.className = 'goverlay show soft';
      }
    }, 100);
    if (now() >= endAt) { ended = true; }
    // Ask for screen wake lock where supported
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }
    activeGame = {
      destroy() {
        clearInterval(iv); clearTimeout(sendTm);
        if (!ended) { ended = true; try { impl.stop(); } catch (e) { } }
        if (!finished && started) sendFinal();
      }
    };
  }

  /* ---------------- Kart race ---------------- */
  function mountKart() {
    const m = me();
    activeGame = KART_PLAYER.mount({
      main, game: ST.game, pid, myTeam: m && m.teamId, team, t, L, esc, now, socket, meta: META.kart,
      players: () => (ST ? ST.players : [])
    });
  }

  /* ---------------- Quiz question ---------------- */
  let quizTimer = 0;
  function mountQuizQ() {
    const z = ST.quiz;
    if (quizLocal.key !== z.key || quizLocal.i !== z.i) quizLocal = { key: z.key, i: z.i, choice: null };
    main.innerHTML = `<div class="screen quiz">
      <div class="q-head"><span>Q${z.i + 1} / ${z.len}</span><span id="qLeft"></span></div>
      <div class="gtimer"><div class="gbar" id="qBar"></div></div>
      <div class="q-text">${esc(L(z.q.q))}</div>
      <div class="q-opts" id="qOpts">${z.q.o.map((o, i) => `<button class="qopt c${i}" data-act="answer" data-c="${i}"><span class="qopt-badge c${i}">${'ABCD'[i]}</span><span class="qopt-txt">${esc(L(o))}</span></button>`).join('')}</div>
      <div class="q-status" id="qStatus"></div>
    </div>`;
    clearInterval(quizTimer);
    quizTimer = setInterval(updateQuizQ, 100);
    updateQuizQ();
  }
  function updateQuizQ() {
    const z = ST && ST.quiz;
    if (!z || !screenKey || !screenKey.startsWith('quizQ:')) { clearInterval(quizTimer); return; }
    const bar = document.getElementById('qBar'); if (!bar) return;
    const n = now();
    const total = z.endAt - z.startAt;
    const remain = Math.max(0, z.endAt - n);
    bar.style.width = (n < z.startAt ? 100 : remain / total * 100) + '%';
    document.getElementById('qLeft').textContent = n < z.startAt ? '' : Math.ceil(remain / 1000) + 's';
    const opts = document.querySelectorAll('.qopt');
    const locked = quizLocal.choice != null || n < z.startAt - 200 || remain <= 0;
    opts.forEach(b => {
      b.disabled = locked;
      b.classList.toggle('chosen', quizLocal.choice === +b.dataset.c);
      b.classList.toggle('dim', quizLocal.choice != null && quizLocal.choice !== +b.dataset.c);
    });
    const st = document.getElementById('qStatus');
    st.textContent = quizLocal.choice != null ? t('qSent') : n < z.startAt ? t('qRead') : remain <= 0 ? t('timeUp') : '';
  }

  /* ---------------- Events ---------------- */
  document.addEventListener('click', e => {
    SFX.unlock();
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'lang') {
      I18N.set(I18N.lang === 'ko' ? 'en' : 'ko');
      if (!(screenKey && (screenKey.startsWith('game:') || screenKey.startsWith('kart:')))) screenKey = null; // never restart a running game
      render();
    }
    else if (act === 'sfx') { SFX.setSfx(!SFX.sfxOn); store.set('xg_sfx', SFX.sfxOn ? '1' : '0'); renderTop(); }
    else if (act === 'pick') {
      socket.emit('pickTeam', { teamId: b.dataset.id }, res => {
        if (res && res.ok) { store.set('xg_team', b.dataset.id); SFX.play('join'); }
        else if (res && res.err === 'full') alert(t('teamFull'));
      });
    }
    else if (act === 'leave') socket.emit('leaveTeam', {}, () => { store.del('xg_team'); });
    else if (act === 'kvol') {
      socket.emit('kart:volunteer', { on: b.dataset.on === '1' }, res => {
        if (res && res.ok) SFX.play(b.dataset.on === '1' ? 'bonus' : 'pop');
        else if (res && res.err === 'taken') alert(t('kTaken'));
      });
    }
    else if (act === 'answer') {
      const z = ST.quiz; if (!z || quizLocal.choice != null) return;
      const c = +b.dataset.c;
      quizLocal = { key: z.key, i: z.i, choice: c };
      SFX.play('pop');
      updateQuizQ();
      socket.emit('quizAnswer', { key: z.key, i: z.i, c }, res => {
        if (!res || !res.ok) { if (!(res && res.err === 'already')) { quizLocal.choice = null; updateQuizQ(); } }
      });
    }
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'nameForm') return;
    e.preventDefault();
    SFX.unlock();
    const v = document.getElementById('nameInput').value.replace(/[<>]/g, '').trim().slice(0, 12);
    if (!v) { shake(document.getElementById('nameInput')); return; }
    myName = v; store.set('xg_name', v); store.set('xg_lastname', v);
    screenKey = null;
    join(); render();
  });
  document.addEventListener('pointerdown', () => SFX.unlock(), { once: false, passive: true });
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  render();
})();
