/* Host (big screen) client */
(function () {
  const { GAMES, QUIZ_META, QUIZ_TOPICS } = window.GAME_META;
  const META = Object.fromEntries(GAMES.map(g => [g.id, g]));
  META.quiz = QUIZ_META;
  const ORDER = ['tap', 'numbers', 'rps', 'stop10', 'oddcolor', 'whack', 'bomb', 'reaction', 'memory', 'tower'];
  const NEXT_ORDER = ORDER.concat(['kart']);
  const TOPIC_BY_ID = Object.fromEntries(QUIZ_TOPICS.map(x => [x.id, x]));
  const COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#4895ef', '#9b5de5', '#06d6a0', '#ff70a6', '#ffd166', '#8ac926', '#ff924c', '#00bbf9', '#c77dff'];
  const t = I18N.t, L = I18N.L;
  const other = o => (o && (I18N.lang === 'ko' ? o.en : o.ko)) || '';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const $ = s => document.querySelector(s);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function fmt(n) { return Math.round(n * 10) / 10; }

  let ST = null, live = null, offset = 0, socket = null;
  const now = () => Date.now() + offset;
  let showSetup = false, draft = null, stageKey = null, lastHtml = '';
  let quizCount = 5;
  let quizTopics = (() => { try { return (JSON.parse(store.get('xg_quiz_topics') || '[]') || []).filter(id => TOPIC_BY_ID[id]); } catch (e) { return []; } })();
  let topicsOpen = false;
  let kartView = null;
  let restoreChecked = false;
  let prevPlayerCount = -1;
  let stageTimers = [];
  let adminOpen = false;
  let finalBusy = false, lastFinalReveal = 0;
  const lot = { source: 'players', custom: '', prize: '', exclude: true, angle: 0, lastSpinId: null, animDone: true, shownId: null };
  const joinUrl = location.origin + '/';

  const stage = $('#stage'), foot = $('#hfoot'), hbar = $('#hbar'), gate = $('#gate'), modal = $('#modal');
  FX.snow($('#snow'), 110);

  SFX.setSfx(store.get('xg_host_sfx') !== '0');
  SFX.setBgm(store.get('xg_host_bgm') !== '0');

  /* ---------------- Gate / connect ---------------- */
  function showGate(err) {
    gate.classList.remove('hidden');
    gate.innerHTML = `<div class="gate-box card">
      <div class="gate-emoji">🎄</div>
      <h1>${t('hostTitle')}</h1>
      <input id="keyInput" type="password" placeholder="${t('hostKeyPh')}" value="${esc(store.get('xg_hostkey') || '')}">
      ${err ? `<div class="err">${t('hostKeyBad')}</div>` : ''}
      <button class="btn big green" id="gateBtn">▶ ${t('hostStart')}</button>
      <p class="muted">${t('hostGateTip')}</p>
      <button class="lang-toggle" data-act="lang">${I18N.lang === 'ko' ? 'English' : '한국어'}</button>
    </div>`;
    const go = () => {
      const key = $('#keyInput').value.trim();
      if (!key) return;
      store.set('xg_hostkey', key);
      SFX.unlock();
      gate.classList.add('hidden');
      connect(key);
    };
    $('#gateBtn').onclick = go;
    $('#keyInput').onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  function connect(key) {
    if (socket) socket.disconnect();
    socket = io({ auth: { role: 'host', hostKey: key }, transports: ['websocket', 'polling'] });
    socket.on('auth', r => { if (!r.ok) { socket.disconnect(); showGate(true); } });
    socket.on('connect', () => { syncClock(); renderBar(); });
    socket.on('disconnect', () => renderBar());
    socket.on('state', onState);
    socket.on('live', d => { if (ST && ST.game && d.key === ST.game.key) { live = d; updateRaceLive(); } });
    socket.on('kart', d => { if (kartView) kartView.onKart(d); });
    socket.on('kart:fx', d => { if (kartView) kartView.onFx(d); });
  }

  async function syncClock() {
    let best = null;
    for (let i = 0; i < 5; i++) {
      const t0 = Date.now();
      const st = await new Promise(res => socket.timeout(3000).emit('sync', (err, v) => res(err ? null : v)));
      const t1 = Date.now();
      if (st == null) continue;
      if (!best || t1 - t0 < best.rtt) best = { rtt: t1 - t0, off: st - (t0 + t1) / 2 };
    }
    if (best) offset = best.off;
  }

  function H(ev, d) {
    return new Promise(res => {
      if (!socket) return res(null);
      socket.emit(ev, d || {}, r => { if (r && !r.ok && r.err) toast('⚠️ ' + r.err); res(r); });
    });
  }

  // keep free cloud instance awake while the host screen is open
  setInterval(() => { fetch('/ping', { cache: 'no-store' }).catch(() => { }); }, 4 * 60 * 1000);

  /* ---------------- Snapshot (recover after server restart) ---------------- */
  let snapTm = 0;
  function saveSnapshot(snap) {
    if (snapTm) return;
    snapTm = setTimeout(() => { snapTm = 0; store.set('xg_host_snapshot', JSON.stringify({ savedAt: Date.now(), snap: ST && ST.snapshot })); }, 800);
  }
  function loadSnapshot() {
    try {
      const v = JSON.parse(store.get('xg_host_snapshot') || 'null');
      if (v && v.snap && v.snap.teams && v.snap.teams.length && Date.now() - v.savedAt < 3 * 24 * 3600 * 1000) return v;
    } catch (e) { }
    return null;
  }
  function showRestore(v) {
    const s = v.snap;
    openModal(`<div class="modal-box card">
      <h2>♻️ ${t('restoreTitle')}</h2>
      <p>${t('restoreBody', { teams: s.teams.length, players: Object.keys(s.players || {}).length, rounds: (s.rounds || []).length, time: new Date(v.savedAt).toLocaleString() })}</p>
      <div class="row right"><button class="btn ghost" data-act="restoreNo">${t('restoreNo')}</button><button class="btn green" data-act="restoreYes">${t('restoreYes')}</button></div>
    </div>`);
  }

  /* ---------------- State ---------------- */
  function onState(s) {
    const prev = ST;
    ST = s;
    if (s.teams.length && s.snapshot) saveSnapshot();
    if (!restoreChecked) {
      restoreChecked = true;
      if (s.phase === 'setup' && !s.teams.length) { const v = loadSnapshot(); if (v) showRestore(v); }
    }
    const cnt = s.players.length;
    if (prevPlayerCount >= 0 && cnt > prevPlayerCount && ['lobby', 'menu', 'setup'].includes(s.phase)) SFX.play('join');
    prevPlayerCount = cnt;
    if (!prev || prev.phase !== s.phase) onPhaseChange(prev && prev.phase, s.phase);
    if (!s.game) live = null;
    render();
    if (adminOpen && !(document.activeElement && document.activeElement.tagName === 'SELECT')) renderAdmin();
  }

  function onPhaseChange(from, to) {
    switch (to) {
      case 'setup': case 'lobby': case 'menu': case 'leaderboard': BGM.play('wish', 112); break;
      case 'intro': case 'quiz-intro': BGM.play('deck', 120); break;
      case 'countdown': BGM.stop(); break;
      case 'playing': BGM.play('jingle', 176); break;
      case 'result': BGM.stop(); SFX.play('fanfare'); setTimeout(() => { if (ST && ST.phase === 'result') BGM.play('wish', 112); }, 2600); break;
      case 'quiz-q': BGM.play('jingle', 118); break;
      case 'quiz-reveal': BGM.stop(); SFX.play('ding'); break;
      case 'lottery': BGM.play('deck', 108); break;
      case 'final': BGM.stop(); lastFinalReveal = 0; break;
    }
  }

  /* ---------------- Rank helpers ---------------- */
  function team(id) { return ST.teams.find(x => x.id === id); }
  function ranked(useTotals) {
    const tot = useTotals || (x => x.total);
    const list = ST.teams.filter(x => x.count > 0 || x.total !== 0).map(x => ({ ...x, total: tot(x) })).sort((a, b) => b.total - a.total);
    let rank = 0, prev = null;
    list.forEach((x, i) => { if (prev === null || x.total < prev) { rank = i + 1; prev = x.total; } x.rank = rank; });
    return list;
  }
  function playedCount(id) { return ST.rounds.filter(r => r.gameId === id).length; }
  function nextGame() { return NEXT_ORDER.find(id => !playedCount(id)) || null; }
  function topicChips(list) {
    if (!list || !list.length) return `<span class="tchip all">🌐 ${t('topicsAll')}</span>`;
    return list.map(id => TOPIC_BY_ID[id]).filter(Boolean).map(x => `<span class="tchip">${x.emoji} ${esc(L(x))}</span>`).join('');
  }
  function topicsLabel() {
    if (!quizTopics.length) return t('topicsAll');
    const names = quizTopics.map(id => TOPIC_BY_ID[id]).filter(Boolean);
    return names.length <= 2 ? names.map(x => x.emoji + ' ' + L(x)).join(', ') : names.map(x => x.emoji).join(' ');
  }
  function renderTopics() {
    openModal(`<div class="modal-box topics card">
      <div class="row"><h2 class="grow">🏷 ${t('topicPick')}</h2><button class="btn ghost small" data-act="closeModal">✕</button></div>
      <p class="muted">${t('topicHint')}</p>
      <div class="topic-grid">${QUIZ_TOPICS.map(x => `<button class="topic ${quizTopics.includes(x.id) ? 'on' : ''}" data-act="topic" data-id="${x.id}"><span class="te">${x.emoji}</span><span>${esc(L(x))}</span></button>`).join('')}</div>
      <div class="row right"><button class="btn ghost small" data-act="topicAll">${t('selectAll')}</button><button class="btn ghost small" data-act="topicNone">${t('selectNone')}</button><button class="btn green" data-act="closeModal">✓ ${t('done')}</button></div>
    </div>`);
    topicsOpen = true;
  }
  function saveTopics() { store.set('xg_quiz_topics', JSON.stringify(quizTopics)); }
  function medal(r) { return r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r; }

  /* ---------------- Top bar & footer ---------------- */
  function renderBar() {
    const connected = socket && socket.connected;
    const players = ST ? ST.players.filter(p => p.connected).length : 0;
    hbar.innerHTML = `
      <div class="hb-left"><span class="hb-brand">🎄 ${t('title')}</span>${ST && ST.teams.length ? `<span class="hb-pill">👥 ${players}${t('people')}</span>` : ''}${connected ? '' : `<span class="hb-pill bad">${t('offline')}</span>`}</div>
      <div class="hb-right">
        <button class="hb-btn" data-act="qr" title="QR">📱 QR</button>
        <button class="hb-btn" data-act="bgm" title="BGM">${SFX.bgmOn ? '🎵' : '🔕'}</button>
        <button class="hb-btn" data-act="sfx" title="SFX">${SFX.sfxOn ? '🔊' : '🔇'}</button>
        <button class="hb-btn" data-act="fs" title="Fullscreen">⛶</button>
        <button class="hb-btn" data-act="admin" title="Admin">⚙️</button>
        <button class="lang-toggle" data-act="lang">${I18N.lang === 'ko' ? 'EN' : '한국어'}</button>
      </div>`;
  }

  function primaryInfo() {
    if (!ST || showSetup || ST.phase === 'setup') return null;
    switch (ST.phase) {
      case 'lobby': return { label: t('pStartGames'), run: () => H('host:goto', { phase: 'menu' }) };
      case 'menu': {
        const g = nextGame();
        return g ? { label: t('pNextGame', { g: L(META[g].name) }), run: () => selectGame(g) } : { label: t('pFinal'), run: () => H('host:goto', { phase: 'final' }) };
      }
      case 'intro': return { label: t('pStart'), run: () => H('host:start') };
      case 'result': return { label: t('pLeaderboard'), run: () => H('host:goto', { phase: 'leaderboard' }) };
      case 'leaderboard': return { label: t('pMenu'), run: () => H('host:goto', { phase: 'menu' }) };
      case 'quiz-intro': return { label: t('pFirstQ'), run: () => H('host:quizNext') };
      case 'quiz-q': return { label: t('pRevealAns'), run: () => H('host:quizReveal') };
      case 'quiz-reveal': return ST.quiz && ST.quiz.i + 1 >= ST.quiz.len ? { label: t('pQuizResult'), run: () => H('host:quizNext') } : { label: t('pNextQ'), run: () => H('host:quizNext') };
      case 'lottery': return { label: t('pSpin'), run: spin };
      case 'final': return finalRemaining() > 0 ? { label: t('pRevealNext'), run: finalNext } : null;
    }
    return null;
  }

  function renderFoot() {
    if (!ST) { foot.innerHTML = ''; return; }
    const p = primaryInfo();
    const sec = [];
    const ph = ST.phase;
    if (!showSetup && ph !== 'setup') {
      if (['intro', 'result', 'leaderboard', 'quiz-intro', 'quiz-q', 'quiz-reveal', 'lottery', 'final', 'lobby'].includes(ph)) sec.push(`<button class="btn ghost" data-act="goto" data-p="menu">☰ ${t('menu')}</button>`);
      if (ph === 'countdown' || ph === 'playing') sec.push(`<button class="btn ghost" data-act="endNow">⏹ ${t('endNow')}</button>`);
      if (ph === 'final') sec.push(`<button class="btn ghost" data-act="finalPrev">↺ ${t('finalUndo')}</button>`);
    }
    foot.innerHTML = `<div class="hf-left">${sec.join('')}</div>
      <div class="hf-right">${p ? `<button class="btn big green primary" data-act="primary">▶ ${esc(p.label)} <span class="kbd">Space</span></button>` : ''}</div>`;
  }

  /* ---------------- Render dispatcher ---------------- */
  function render() {
    renderBar();
    if (!ST) return;
    let key, sticky = false;
    if (showSetup || ST.phase === 'setup') { key = 'setup'; sticky = true; }
    else switch (ST.phase) {
      case 'countdown': case 'playing': key = (ST.game && ST.game.drivers ? 'kart:' : 'race:') + (ST.game && ST.game.key); sticky = true; break;
      case 'quiz-q': key = 'qq:' + ST.quiz.key + ':' + ST.quiz.i; sticky = true; break;
      case 'lottery': key = 'lottery'; sticky = true; break;
      default: key = ST.phase;
    }
    const base = key.split(':')[0];
    if (key !== stageKey) {
      stageTimers.forEach(clearInterval); stageTimers = [];
      if (kartView) { kartView.destroy(); kartView = null; }
      stageKey = key; lastHtml = '';
      if (sticky) { MOUNT[base](); renderFoot(); return; }
    } else if (sticky) {
      if (UPDATE[base]) UPDATE[base]();
      renderFoot(); return;
    }
    const html = (VIEWS[ST.phase] || VIEWS.menu)();
    if (html !== lastHtml) { stage.innerHTML = html; lastHtml = html; AFTER[ST.phase] && AFTER[ST.phase](); }
    renderFoot();
  }

  /* ---------------- Views (stateless HTML) ---------------- */
  const VIEWS = {};

  VIEWS.lobby = () => {
    const total = ST.players.length;
    return `<div class="lobby">
      <div class="lobby-left card">
        <h1 class="lobby-title">${t('lobbyTitle')}</h1>
        <img class="qr" src="/qr.svg?u=${encodeURIComponent(joinUrl)}" alt="QR">
        <div class="join-url">${esc(joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</div>
        <p class="muted">${t('lobbyHow')}</p>
        <div class="joined-count">👥 ${total} / ${ST.teams.length * ST.capacity}</div>
      </div>
      <div class="lobby-teams">${ST.teams.map(tm => {
        const mem = ST.players.filter(p => p.teamId === tm.id);
        return `<div class="lt-card ${mem.length >= ST.capacity ? 'full' : ''}" style="--tc:${tm.color}">
          <div class="lt-head"><span class="lt-emoji">${tm.emoji}</span><span class="lt-name">${esc(L(tm.name))}</span><span class="lt-count">${mem.length}/${ST.capacity}</span></div>
          <div class="lt-members">${mem.map(p => `<span class="chip ${p.connected ? '' : 'off'}">${esc(p.name)}</span>`).join('')}</div>
        </div>`;
      }).join('')}</div>
    </div>`;
  };

  VIEWS.menu = () => {
    const list = ranked();
    const gameCards = ORDER.map((id, i) => {
      const m = META[id], n = playedCount(id);
      return `<button class="g-card ${n ? 'played' : ''}" data-act="select" data-id="${id}">
        <span class="g-num">${i + 1}</span>${n ? `<span class="g-done">✓${n > 1 ? '×' + n : ''}</span>` : ''}
        <span class="g-emoji">${m.emoji}</span><span class="g-name">${esc(L(m.name))}</span><span class="g-dur">⏱ ${Math.round(m.duration / 1000)}${t('sec')}</span>
      </button>`;
    }).join('');
    const qn = playedCount('quiz');
    const kn = playedCount('kart'), km = META.kart;
    return `<div class="menu">
      <div class="menu-main">
        <h1 class="stage-title">🎮 ${t('menuTitle')}</h1>
        <div class="g-grid">${gameCards}</div>
        <div class="special-row">
          <div class="g-card quiz-card ${qn ? 'played' : ''}">
            ${qn ? `<span class="g-done">✓${qn > 1 ? '×' + qn : ''}</span>` : ''}
            <span class="g-name qz-name"><span class="qz-e">❓</span> ${esc(L(QUIZ_META.name))}</span>
            <button class="qtopic" data-act="topics" title="${t('topicPick')}">🏷 ${t('topics')}: ${esc(topicsLabel())}</button>
            <span class="qc-row">${[5, 7, 10].map(n => `<button class="qc ${quizCount === n ? 'on' : ''}" data-act="qcount" data-n="${n}">${n}</button>`).join('')}<button class="btn small gold" data-act="select" data-id="quiz">▶ ${t('startQuiz')}</button></span>
          </div>
          <button class="g-card kart-card ${kn ? 'played' : ''}" data-act="select" data-id="kart">
            <span class="g-num">11</span>${kn ? `<span class="g-done">✓${kn > 1 ? '×' + kn : ''}</span>` : ''}
            <img class="kart-icon" src="${KART_DRAW.icon()}" alt=""><span class="g-name">${esc(L(km.name))}</span><span class="g-dur">🏁 ${km.laps} ${t('kLap')}</span>
          </button>
          ${ST.lotteryEnabled ? `<button class="g-card lot-card" data-act="goto" data-p="lottery"><span class="g-emoji">🎁</span><span class="g-name">${t('lotTitle')}</span></button>` : ''}
          <button class="g-card" data-act="goto" data-p="leaderboard"><span class="g-emoji">📊</span><span class="g-name">${t('leaderboard')}</span></button>
          <button class="g-card final-card" data-act="goto" data-p="final"><span class="g-emoji">👑</span><span class="g-name">${t('finalCeremony')}</span></button>
        </div>
      </div>
      <div class="menu-side card">
        <h3>🏆 ${t('standings')}</h3>
        <div class="side-board">${list.map(x => `<div class="sb-row"><span>${medal(x.rank)}</span><span class="sb-name">${x.emoji} ${esc(L(x.name))}</span><b>${x.total}</b></div>`).join('') || `<div class="muted">-</div>`}</div>
        <div class="side-qr"><img src="/qr.svg?u=${encodeURIComponent(joinUrl)}" alt="QR"><div class="muted small">${t('lateJoin')}</div></div>
      </div>
    </div>`;
  };

  function introHtml(meta, extra, after) {
    const ready = ST.players.filter(p => p.teamId && p.connected).length;
    return `<div class="intro">
      <div class="intro-emoji pop">${meta.emoji}</div>
      <h1 class="intro-title">${esc(L(meta.name))}</h1>
      <div class="intro-sub">${esc(other(meta.name))}</div>
      <div class="intro-how card">${L(meta.howto).map(s => `<div>• ${esc(s)}</div>`).join('')}</div>
      <div class="intro-meta">${extra || ''}<span>👥 ${t('readyPlayers', { n: ready })}</span></div>
      ${after || ''}
      ${ready ? '' : `<div class="warn">${t('noPlayers')}</div>`}
    </div>`;
  }
  VIEWS.intro = () => {
    const id = ST.intro && ST.intro.id;
    if (!id) return VIEWS.menu();
    const meta = META[id];
    if (id === 'kart') return kartIntroHtml(meta);
    const extra = id === 'quiz' ? `<span>❓ ${ST.intro.count}${t('qUnit')}</span>` : `<span>⏱ ${Math.round(meta.duration / 1000)}${t('sec')}</span>`;
    return introHtml(meta, extra, id === 'quiz' ? `<div class="intro-topics">${topicChips(ST.intro.topics)}</div>` : '');
  };
  VIEWS['quiz-intro'] = () => introHtml(QUIZ_META, `<span>❓ ${ST.quiz ? ST.quiz.len : ''}${t('qUnit')}</span>`, `<div class="intro-topics">${topicChips(ST.quiz && ST.quiz.topics)}</div>`);
  function kartIntroHtml(meta) {
    const dr = ST.intro.drivers || {};
    const teams = ST.teams.filter(x => ST.players.some(p => p.teamId === x.id && p.connected));
    const ready = ST.players.filter(p => p.teamId && p.connected).length;
    return `<div class="intro kart-intro">
      <div class="ki-top"><img class="ki-icon pop" src="${KART_DRAW.icon()}" alt=""><div><h1 class="intro-title">${esc(L(meta.name))}</h1><div class="intro-sub">${esc(other(meta.name))}</div></div></div>
      <div class="intro-how card">${L(meta.howto).map(s => `<div>• ${esc(s)}</div>`).join('')}</div>
      <div class="ki-drivers">${teams.map(x => {
        const p = dr[x.id] && ST.players.find(q => q.id === dr[x.id]);
        return `<div class="ki-d ${p ? 'set' : ''}" style="--tc:${x.color}"><span class="ki-e">${x.emoji}</span><span class="ki-n">${esc(L(x.name))}</span><b>${p ? '🏎 ' + esc(p.name) : t('kRandom')}</b></div>`;
      }).join('')}</div>
      <div class="intro-meta"><span>🏁 ${meta.laps} ${t('kLap')}</span><span>👥 ${t('readyPlayers', { n: ready })}</span></div>
      ${ready ? '' : `<div class="warn">${t('noPlayers')}</div>`}
    </div>`;
  }

  VIEWS.result = () => {
    const r = ST.rounds[ST.rounds.length - 1];
    if (!r) return VIEWS.menu();
    const meta = META[r.gameId];
    const isKart = r.gameId === 'kart';
    const pn = pid => { const p = ST.players.find(q => q.id === pid); return p ? p.name : ''; };
    return `<div class="result">
      <h1 class="stage-title">${meta.emoji} ${esc(L(meta.name))} · ${t('roundResult')}</h1>
      <div class="res-wrap">
        <div class="res-table">${r.results.map((x, i) => {
          const tm = team(x.teamId); if (!tm) return '';
          const mid = isKart
            ? `<span class="res-avg">${x.time ? `🏁 <b>${KART_DRAW.fmtTime(x.time)}</b>` : `<b>${t('kRan', { p: fmt(x.avg) })}</b>`}</span>`
            : `<span class="res-avg">${t('avg')} <b>${fmt(x.avg)}</b> ${esc(L(meta.unit))}</span>`;
          const drv = isKart && r.drivers && r.drivers[x.teamId] ? `<small class="res-drv">🏎 ${esc(pn(r.drivers[x.teamId]))}</small>` : '';
          return `<div class="res-row pop ${x.rank === 1 ? 'first' : ''}" style="--tc:${tm.color};animation-delay:${(r.results.length - 1 - i) * 0.18}s">
            <span class="res-rank">${medal(x.rank)}</span><span class="res-name">${tm.emoji} ${esc(L(tm.name))} ${drv}</span>
            ${mid}<span class="res-pts">+${x.points}</span></div>`;
        }).join('') || `<div class="muted">${t('noResults')}</div>`}</div>
        <div class="mvp card"><h3>👑 ${isKart ? t('kBoostMvp') : 'MVP'}</h3>${r.top.map((p, i) => {
          const tm = team(p.teamId);
          return `<div class="mvp-row ${i === 0 ? 'first' : ''}"><span>${['🥇', '🥈', '🥉'][i]}</span><span class="mvp-name">${esc(p.name)}</span><span class="muted">${tm ? tm.emoji : ''}</span><b>${fmt(p.score)}</b></div>`;
        }).join('')}</div>
      </div>
    </div>`;
  };
  const AFTER = {};
  AFTER.result = () => {
    const r = ST.rounds[ST.rounds.length - 1];
    if (r && r.results.length) setTimeout(() => FX.confetti(140), r.results.length * 180);
  };

  VIEWS.leaderboard = () => {
    const last = ST.rounds[ST.rounds.length - 1];
    const gain = {}; if (last) last.results.forEach(x => { gain[x.teamId] = x.points; });
    const list = ranked();
    const prevRank = {}; ranked(x => x.total - (gain[x.id] || 0)).forEach(x => { prevRank[x.id] = x.rank; });
    const max = Math.max(1, ...list.map(x => x.total));
    return `<div class="board">
      <h1 class="stage-title">📊 ${t('leaderboard')} <span class="muted small">${t('afterRounds', { n: ST.rounds.length })}</span></h1>
      <div class="bars">${list.map((x, i) => {
        const d = (prevRank[x.id] || x.rank) - x.rank;
        return `<div class="bar-row" style="--tc:${x.color}">
          <span class="bar-rank">${medal(x.rank)}</span>
          <span class="bar-name">${x.emoji} ${esc(L(x.name))}</span>
          <div class="bar-track"><div class="bar-fill" style="--w:${Math.max(2, x.total / max * 100)}%;animation-delay:${i * 0.08}s"></div></div>
          <span class="bar-total">${x.total}</span>
          <span class="bar-gain">${gain[x.id] ? '+' + gain[x.id] : ''}</span>
          <span class="bar-move ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : ''}</span>
        </div>`;
      }).join('')}</div>
    </div>`;
  };

  function quizHtml(reveal) {
    const z = ST.quiz; const q = z.q;
    const total = reveal ? reveal.counts.reduce((a, b) => a + b, 0) : 0;
    return `<div class="qz ${reveal ? 'reveal' : ''}">
      <div class="qz-top"><span class="qz-num">Q${z.i + 1} / ${z.len}${q.t && TOPIC_BY_ID[q.t] ? ` <span class="tchip">${TOPIC_BY_ID[q.t].emoji} ${esc(L(TOPIC_BY_ID[q.t]))}</span>` : ''}</span><span class="qz-ans" id="qzAns">${reveal ? t('correctCount', { n: reveal.counts[reveal.a] || 0, m: total }) : ''}</span><span class="qz-timer" id="qzT"></span></div>
      <div class="qz-q">${esc(L(q.q))}<div class="qz-sub">${esc(other(q.q))}</div></div>
      <div class="qz-opts">${q.o.map((o, k) => {
        const cls = reveal ? (k === reveal.a ? 'correct' : 'wrong') : '';
        const cnt = reveal ? (reveal.counts[k] || 0) : 0;
        return `<div class="qz-opt c${k} ${cls}">
          <span class="qopt-badge">${reveal && k === reveal.a ? '✓' : 'ABCD'[k]}</span>
          <div class="qz-otxt"><div>${esc(L(o))}</div>${other(o) && !L(o).includes(other(o)) ?`<div class="qz-sub">${esc(other(o))}</div>` : ''}</div>
          ${reveal ? `<div class="qz-cnt">${cnt}${t('people')}</div><div class="qz-cbar" style="width:${total ? cnt / total * 100 : 0}%"></div>` : ''}
        </div>`;
      }).join('')}</div>
      ${reveal ? '' : `<div class="gtimer big"><div class="gbar" id="qzBar"></div></div>`}
    </div>`;
  }
  VIEWS['quiz-reveal'] = () => (ST.quiz && ST.quiz.reveal ? quizHtml(ST.quiz.reveal) : VIEWS.menu());

  function finalRemaining() { const n = ranked().length; return Math.max(0, n - ST.finalReveal); }
  VIEWS.final = () => {
    const list = ranked(); const n = list.length; const r = ST.finalReveal;
    const isRev = idx => idx >= n - r;
    const newest = n - r;
    const pillar = (idx, cls) => {
      const x = list[idx]; if (!x) return `<div class="pod ${cls} empty"></div>`;
      const rev = isRev(idx);
      return `<div class="pod ${cls} ${rev ? 'rev' : ''}">
        <div class="pod-top ${rev && idx === newest ? 'pop' : ''}">${rev ? `${idx === 0 ? '<div class="crown">👑</div>' : ''}<div class="pod-emoji">${x.emoji}</div><div class="pod-name">${esc(L(x.name))}</div><div class="pod-pts">${x.total}${t('pointsShort')}</div>` : `<div class="pod-q">?</div>`}</div>
        <div class="pod-base" style="--tc:${rev ? x.color : '#3a4a6b'}"><span>${medal(idx + 1 === x.rank ? x.rank : idx + 1)}</span></div>
      </div>`;
    };
    const rest = list.slice(3).map((x, j) => {
      const idx = j + 3; const rev = isRev(idx);
      return `<div class="rest-row ${rev ? 'rev' : ''} ${rev && idx === newest ? 'pop' : ''}" style="--tc:${x.color}">${rev ? `<span class="rest-rank">${x.rank}</span><span>${x.emoji} ${esc(L(x.name))}</span><b>${x.total}</b>` : `<span class="rest-rank">${idx + 1}</span><span>?</span>`}</div>`;
    }).join('');
    return `<div class="final">
      <h1 class="stage-title center">👑 ${t('finalCeremony')}</h1>
      <div class="final-wrap">
        <div class="podium">${pillar(1, 'p2')}${pillar(0, 'p1')}${pillar(2, 'p3')}</div>
        ${rest ? `<div class="rest card">${rest}</div>` : ''}
      </div>
      ${n && r >= n ? `<div class="final-msg pop">${t('finalCongrats')}</div>` : ''}
    </div>`;
  };
  AFTER.final = () => {
    const list = ranked(); const n = list.length;
    if (ST.finalReveal !== lastFinalReveal) {
      const idx = n - ST.finalReveal;
      if (ST.finalReveal > lastFinalReveal) {
        if (idx === 0) { SFX.play('fanfare'); SFX.play('cheer'); FX.fireworks(8); setTimeout(() => FX.confetti(260), 400); BGM.play('wish', 112); }
        else if (idx <= 2) { SFX.play('fanfare'); FX.confetti(140); }
        else SFX.play('ding');
      }
      lastFinalReveal = ST.finalReveal;
    }
  };
  function finalNext() {
    if (finalBusy) return;
    const n = ranked().length;
    const idx = n - ST.finalReveal - 1;
    if (idx < 0) return;
    if (idx <= 2) {
      finalBusy = true;
      SFX.play('drumroll', idx === 0 ? 2.6 : 1.8);
      setTimeout(() => { finalBusy = false; H('host:finalNext'); }, idx === 0 ? 2600 : 1800);
    } else H('host:finalNext');
  }

  /* ---------------- Sticky screens ---------------- */
  const MOUNT = {}, UPDATE = {};

  /* Setup */
  function randomTeams(n, keep) {
    const list = keep ? keep.slice() : [];
    while (list.length < n) list.push(I18N.randomTeam(list));
    return list;
  }
  function makeDraft() {
    if (ST.teams.length) return { capacity: ST.capacity, lotteryEnabled: ST.lotteryEnabled, teams: ST.teams.map(x => ({ name: { ...x.name }, emoji: x.emoji })) };
    return { capacity: 5, lotteryEnabled: true, teams: randomTeams(6) };
  }
  MOUNT.setup = () => { if (!draft) draft = makeDraft(); renderSetup(); };
  UPDATE.setup = () => { };
  function renderSetup() {
    const d = draft;
    const joined = ST.players.length;
    stage.innerHTML = `<div class="setup card">
      <h1>⚙️ ${t('setupTitle')}</h1>
      <div class="setup-nums">
        <div class="num-box"><div class="muted">${t('teamCount')}</div><div class="stepper"><button data-act="tc" data-d="-1">−</button><b>${d.teams.length}</b><button data-act="tc" data-d="1">+</button></div></div>
        <div class="num-box"><div class="muted">${t('perTeam')}</div><div class="stepper"><button data-act="cap" data-d="-1">−</button><b>${d.capacity}</b><button data-act="cap" data-d="1">+</button></div></div>
        <div class="num-box"><div class="muted">${t('totalSeats')}</div><div class="seats">${d.teams.length * d.capacity}${t('people')}</div></div>
      </div>
      ${joined ? `<div class="muted center">${t('alreadyJoined', { n: joined })}</div>` : ''}
      <div class="setup-tools">
        <button class="btn gold" data-act="allRandom">🎲 ${t('randomAll')}</button>
        <label class="chk"><input type="checkbox" id="lotOn" ${d.lotteryEnabled ? 'checked' : ''}> 🎁 ${t('useLottery')}</label>
      </div>
      <div class="setup-teams">${d.teams.map((tm, i) => `<div class="st-row" style="--tc:${COLORS[i]}">
        <button class="st-emoji" data-act="emoji" data-i="${i}" title="${t('emojiTip')}">${tm.emoji}</button>
        <input type="text" maxlength="20" data-i="${i}" class="st-name" value="${esc(L(tm.name))}" placeholder="${t('teamNamePh')}">
        <button class="btn small ghost" data-act="rnd" data-i="${i}" title="${t('random')}">🎲</button></div>`).join('')}</div>
      <div class="setup-actions">${ST.teams.length ? `<button class="btn ghost" data-act="setupCancel">${t('cancel')}</button>` : ''}
        <button class="btn big green" data-act="setupSave">${ST.phase === 'setup' ? '🚪 ' + t('openLobby') : '💾 ' + t('save')}</button></div>
    </div>`;
  }

  /* Race (game in progress) */
  let lastCountShown = null;
  MOUNT.race = () => {
    const g = ST.game; const meta = META[g.id];
    const inGame = new Set(g.participants.map(pid => (ST.players.find(p => p.id === pid) || {}).teamId));
    const teams = ST.teams.filter(x => inGame.has(x.id));
    stage.innerHTML = `<div class="race">
      <div class="race-head"><div class="race-title">${meta.emoji} ${esc(L(meta.name))}</div><div class="race-timer" id="rTimer"></div></div>
      <div class="race-sub" id="rSub"></div>
      <div class="lanes" style="--n:${Math.max(1, teams.length)}">${teams.map(x => `<div class="lane" style="--tc:${x.color}">
        <div class="lane-name">${x.emoji} ${esc(L(x.name))}</div>
        <div class="lane-track"><div class="lane-runner" id="run-${x.id}"><span class="runner-emoji">${x.emoji}</span><span class="runner-sled">🛷</span></div><div class="lane-finish">🎄</div></div>
        <div class="lane-score" id="sc-${x.id}">0</div></div>`).join('') || `<div class="warn">${t('noPlayers')}</div>`}</div>
      <div class="race-count hidden" id="rCount"></div>
    </div>`;
    lastCountShown = null;
    stageTimers.push(setInterval(tickRace, 100));
    tickRace(); updateRaceLive();
  };
  UPDATE.race = () => { };
  function tickRace() {
    const g = ST && ST.game; if (!g) return;
    const n = now();
    const cEl = $('#rCount'), tEl = $('#rTimer'), sEl = $('#rSub');
    if (!cEl) return;
    if (n < g.startAt) {
      const c = Math.ceil((g.startAt - n) / 1000);
      if (c !== lastCountShown) { lastCountShown = c; cEl.innerHTML = `<span class="pop">${c}</span>`; cEl.classList.remove('hidden'); SFX.play('count'); }
      tEl.textContent = Math.round((g.endAt - g.startAt) / 1000) + 's';
    } else {
      if (lastCountShown !== 'go') {
        lastCountShown = 'go';
        if (n - g.startAt < 1500) { cEl.innerHTML = `<span class="pop go">GO!</span>`; SFX.play('go'); setTimeout(() => cEl && cEl.classList.add('hidden'), 700); }
        else cEl.classList.add('hidden');
      }
      const remain = Math.max(0, g.endAt - n);
      tEl.textContent = remain > 0 ? Math.ceil(remain / 1000) + 's' : t('tallying');
      tEl.classList.toggle('hurry', remain > 0 && remain < 4000);
      if (remain > 0 && remain < 3500) {
        const s = Math.ceil(remain / 1000);
        if (tickRace._last !== s) { tickRace._last = s; SFX.play('tick'); }
      }
    }
    const done = live ? live.done : g.doneCount, total = live ? live.total : g.participants.length;
    sEl.textContent = META[g.id].endWhenAllDone ? t('doneCount', { n: done, m: total }) : '';
  }
  function updateRaceLive() {
    if (!live || !stageKey || !stageKey.startsWith('race:')) return;
    const max = Math.max(0.0001, ...live.teams.map(x => x.avg));
    const leader = live.teams.reduce((a, b) => (!a || b.avg > a.avg ? b : a), null);
    live.teams.forEach(x => {
      const r = document.getElementById('run-' + x.teamId), s = document.getElementById('sc-' + x.teamId);
      if (r) { r.style.left = `calc(${(x.avg / max) * 86}% )`; r.classList.toggle('lead', leader && leader.teamId === x.teamId && x.avg > 0); }
      if (s) s.textContent = fmt(x.avg);
    });
  }

  /* Kart race */
  MOUNT.kart = () => {
    kartView = KART_HOST.mount({
      stage, game: ST.game, team, t, L, esc, now, meta: META.kart, players: () => (ST ? ST.players : [])
    });
  };
  UPDATE.kart = () => { };

  /* Quiz question */
  let qqLastSec = null;
  MOUNT.qq = () => {
    stage.innerHTML = quizHtml(null);
    qqLastSec = null;
    stageTimers.push(setInterval(tickQQ, 100));
    tickQQ();
  };
  UPDATE.qq = () => tickQQ();
  function tickQQ() {
    const z = ST && ST.quiz; if (!z) return;
    const bar = $('#qzBar'), tEl = $('#qzT'), aEl = $('#qzAns'); if (!bar) return;
    const n = now(), total = z.endAt - z.startAt, remain = Math.max(0, z.endAt - n);
    bar.style.width = (n < z.startAt ? 100 : remain / total * 100) + '%';
    bar.classList.toggle('hurry', remain < 4000);
    const sec = Math.ceil(remain / 1000);
    tEl.textContent = n < z.startAt ? '' : sec + 's';
    if (n >= z.startAt && remain > 0 && sec <= 3 && qqLastSec !== sec) { qqLastSec = sec; SFX.play('tick'); }
    aEl.textContent = t('answeredCount', { n: z.answered, m: z.participants.length });
  }

  /* Lottery */
  function candidates() {
    const winners = ST.lottery.winners;
    let list;
    if (lot.source === 'custom') list = lot.custom.split(/\n|,/).map(s => s.trim()).filter(Boolean).slice(0, 300).map(name => ({ name, pid: null }));
    else list = ST.players.map(p => ({ name: p.name, pid: p.id }));
    if (lot.exclude) list = list.filter(c => !winners.some(w => (c.pid && w.pid === c.pid) || (!c.pid && !w.pid && w.name === c.name)));
    return list;
  }
  MOUNT.lottery = () => {
    stage.innerHTML = `<div class="lot">
      <div class="lot-left">
        <div class="wheel-wrap"><canvas id="wheel"></canvas><div class="wheel-pointer">▼</div><div class="wheel-hub">🎁</div></div>
        <div class="lot-current" id="lotCur"></div>
      </div>
      <div class="lot-right card">
        <h2>🎁 ${t('lotTitle')}</h2>
        <div class="seg">
          <button data-act="lotSrc" data-v="players" class="${lot.source === 'players' ? 'on' : ''}">👥 ${t('lotPlayers')}</button>
          <button data-act="lotSrc" data-v="custom" class="${lot.source === 'custom' ? 'on' : ''}">✍️ ${t('lotCustom')}</button>
        </div>
        <textarea id="lotCustom" rows="5" class="${lot.source === 'custom' ? '' : 'hidden'}" placeholder="${t('lotCustomPh')}">${esc(lot.custom)}</textarea>
        <input id="lotPrize" type="text" maxlength="30" placeholder="${t('lotPrizePh')}" value="${esc(lot.prize)}">
        <label class="chk"><input type="checkbox" id="lotEx" ${lot.exclude ? 'checked' : ''}> ${t('lotExclude')}</label>
        <div class="lot-count" id="lotCount"></div>
        <button class="btn big gold" data-act="spin">🎰 ${t('pSpin')}</button>
        <div class="lot-winners" id="lotWin"></div>
        <button class="btn ghost small" data-act="lotClear">${t('lotClear')}</button>
      </div>
      <div class="lot-banner hidden" id="lotBanner" data-act="closeBanner"></div>
    </div>`;
    lot.shownId = ST.lottery.spin && ST.lottery.spin.done ? ST.lottery.spin.id : null;
    lot.lastSpinId = ST.lottery.spin ? ST.lottery.spin.id : null;
    lot.frozen = !!(ST.lottery.spin && ST.lottery.spin.done);
    if (lot.frozen) wheelCands = ST.lottery.spin.candidates;
    $('#lotCustom').addEventListener('input', e => { lot.custom = e.target.value; lot.frozen = false; updateLottery(); });
    $('#lotPrize').addEventListener('input', e => { lot.prize = e.target.value; });
    $('#lotEx').addEventListener('change', e => { lot.exclude = e.target.checked; lot.frozen = false; updateLottery(); });
    sizeWheel();
    updateLottery();
  };
  UPDATE.lottery = () => updateLottery();
  let wheelCands = [];
  function sizeWheel() {
    const c = $('#wheel'); if (!c) return;
    const s = Math.min(c.parentElement.clientWidth, c.parentElement.clientHeight || 9999, 620);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = s * dpr; c.height = s * dpr; c.style.width = s + 'px'; c.style.height = s + 'px';
    c._s = s; c._dpr = dpr;
  }
  function drawWheel() {
    const c = $('#wheel'); if (!c) return;
    const g = c.getContext('2d'), s = c._s, dpr = c._dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, s, s);
    const N = wheelCands.length, R = s / 2 - 6, cx = s / 2, cy = s / 2;
    const PAL = ['#e63946', '#1f9e5a', '#ffd166', '#2f7de1', '#f4a261', '#9b5de5', '#06d6a0', '#ff70a6'];
    if (!N) { g.fillStyle = '#25385c'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill(); return; }
    const seg = Math.PI * 2 / N;
    for (let i = 0; i < N; i++) {
      const a0 = lot.angle + i * seg;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a0 + seg); g.closePath();
      g.fillStyle = PAL[i % PAL.length]; if (N % PAL.length === 1 && i === N - 1) g.fillStyle = PAL[3];
      g.fill();
      if (N <= 40) {
        g.save(); g.translate(cx, cy); g.rotate(a0 + seg / 2);
        g.fillStyle = PAL[i % PAL.length] === '#ffd166' ? '#3a2a00' : '#fff';
        g.font = `${Math.max(12, Math.min(26, 360 / N + 8))}px Jua, sans-serif`;
        g.textAlign = 'right'; g.textBaseline = 'middle';
        const name = wheelCands[i].name;
        g.fillText(name.length > 10 ? name.slice(0, 9) + '…' : name, R - 14, 0);
        g.restore();
      }
    }
    g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  }
  function pointerIndex() {
    const N = wheelCands.length; if (!N) return -1;
    const seg = Math.PI * 2 / N;
    let a = (-Math.PI / 2 - lot.angle) % (Math.PI * 2); if (a < 0) a += Math.PI * 2;
    return Math.floor(a / seg) % N;
  }
  function updateLottery() {
    if (!$('#lotCount')) return;
    const sp = ST.lottery.spin;
    const spinning = sp && !sp.done;
    if (sp && sp.id !== lot.lastSpinId && !sp.done) startSpinAnim(sp);
    // keep showing the wheel exactly as it was spun until the host changes the draw settings
    if (!spinning && lot.animDone && !lot.frozen) wheelCands = candidates();
    $('#lotCount').textContent = t('lotCount', { n: candidates().length });
    $('#lotWin').innerHTML = ST.lottery.winners.length ? `<div class="muted">${t('winners')}</div>` + ST.lottery.winners.slice().reverse().map(w => `<div class="lw">🎉 ${esc(w.name)}${w.prize ? ` <span class="muted">· ${esc(w.prize)}</span>` : ''}</div>`).join('') : '';
    if (sp && sp.done && lot.animDone && lot.shownId !== sp.id) {
      lot.shownId = sp.id;
      const w = sp.candidates[sp.winner];
      const b = $('#lotBanner');
      b.innerHTML = `<div class="lb-box pop"><div class="lb-emoji">🎉</div><div class="lb-name">${esc(w.name)}</div>${sp.prize ? `<div class="lb-prize">🎁 ${esc(sp.prize)}</div>` : ''}<div class="muted">${t('lotCongrats')}</div></div>`;
      b.classList.remove('hidden');
      SFX.play('fanfare'); SFX.play('cheer'); FX.confetti(220); FX.fireworks(3);
    }
    if (lot.animDone) { drawWheel(); const i = pointerIndex(); $('#lotCur').textContent = i >= 0 && wheelCands[i] ? '▶ ' + wheelCands[i].name : ''; }
  }
  function startSpinAnim(sp) {
    lot.lastSpinId = sp.id; lot.animDone = false; lot.frozen = true;
    $('#lotBanner').classList.add('hidden');
    wheelCands = sp.candidates;
    const N = wheelCands.length, seg = Math.PI * 2 / N;
    const jitter = (Math.random() * 0.6 + 0.2) * seg;
    const target = -Math.PI / 2 - (sp.winner * seg + jitter);
    const a0 = lot.angle;
    let delta = (target - a0) % (Math.PI * 2); if (delta < 0) delta += Math.PI * 2;
    const total = delta + Math.PI * 2 * 7;
    let lastIdx = -1;
    SFX.play('whoosh');
    const step = () => {
      const p = Math.min(1, Math.max(0, (now() - sp.startAt) / sp.dur));
      const e = 1 - Math.pow(1 - p, 4);
      lot.angle = a0 + total * e;
      drawWheel();
      const i = pointerIndex();
      if (i !== lastIdx) { lastIdx = i; SFX.play('spin'); const el = $('#lotCur'); if (el && wheelCands[i]) el.textContent = '▶ ' + wheelCands[i].name; }
      if (p < 1 && $('#wheel')) requestAnimationFrame(step);
      else { lot.angle = lot.angle % (Math.PI * 2); lot.animDone = true; updateLottery(); }
    };
    requestAnimationFrame(step);
  }
  function spin() {
    if (!lot.animDone || (ST.lottery.spin && !ST.lottery.spin.done)) return;
    const c = candidates();
    if (!c.length) { toast(t('lotNone')); return; }
    H('host:lotterySpin', { candidates: c, prize: lot.prize });
  }

  /* ---------------- Admin modal ---------------- */
  function openModal(html) { modal.innerHTML = html; modal.classList.remove('hidden'); }
  function closeModal() {
    modal.classList.add('hidden'); modal.innerHTML = ''; adminOpen = false;
    if (topicsOpen) { topicsOpen = false; if (ST && ST.phase === 'menu') { lastHtml = ''; render(); } }
  }
  function renderAdmin() {
    const last = ST.rounds[ST.rounds.length - 1];
    openModal(`<div class="modal-box admin card">
      <div class="row"><h2 class="grow">⚙️ ${t('admin')}</h2><button class="btn ghost small" data-act="closeModal">✕</button></div>
      <div class="admin-grid">
        <section>
          <h3>${t('teamScores')}</h3>
          ${ST.teams.map(x => `<div class="adm-row" style="--tc:${x.color}"><span class="grow">${x.emoji} ${esc(L(x.name))}</span><b>${x.total}</b>
            ${[-5, -1, 1, 5].map(d => `<button class="btn small ghost" data-act="adj" data-id="${x.id}" data-d="${d}">${d > 0 ? '+' + d : d}</button>`).join('')}</div>`).join('')}
          <div class="row wrap">
            <button class="btn small ghost" data-act="undoRound" ${last ? '' : 'disabled'}>↩ ${t('undoRound')}${last ? ` (${esc(L(META[last.gameId].name))})` : ''}</button>
          </div>
          <h3>${t('screens')}</h3>
          <div class="row wrap">
            <button class="btn small ghost" data-act="openSetup">🛠 ${t('editTeams')}</button>
            <button class="btn small ghost" data-act="goto" data-p="lobby">📱 ${t('toLobby')}</button>
            <button class="btn small ghost" data-act="goto" data-p="menu">☰ ${t('menu')}</button>
          </div>
          <h3>${t('danger')}</h3>
          <button class="btn small" data-act="resetAll">🗑 ${t('resetAll')}</button>
        </section>
        <section>
          <h3>${t('playersList')} (${ST.players.length})</h3>
          <div class="adm-players">${ST.players.map(p => `<div class="adm-p ${p.connected ? '' : 'off'}">
            <span class="grow">${p.connected ? '🟢' : '⚪'} ${esc(p.name)}</span>
            <select data-act="move" data-pid="${p.id}"><option value="">-</option>${ST.teams.map(x => `<option value="${x.id}" ${p.teamId === x.id ? 'selected' : ''}>${x.emoji} ${esc(L(x.name))}</option>`).join('')}</select>
            <button class="btn small ghost" data-act="kick" data-pid="${p.id}">✕</button></div>`).join('') || `<div class="muted">-</div>`}</div>
        </section>
      </div>
    </div>`);
    adminOpen = true;
  }
  function showQR() {
    openModal(`<div class="modal-box qr-box card" data-act="closeModal">
      <img src="/qr.svg?u=${encodeURIComponent(joinUrl)}" alt="QR"><div class="join-url">${esc(joinUrl)}</div><div class="muted">${t('lobbyHow')}</div></div>`);
  }

  /* ---------------- Toast ---------------- */
  let toastTm = 0;
  function toast(msg) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTm); toastTm = setTimeout(() => el.classList.remove('show'), 2500);
  }

  /* ---------------- Actions ---------------- */
  function selectGame(id) { return H('host:select', { id, count: id === 'quiz' ? quizCount : 0, topics: id === 'quiz' ? quizTopics : undefined }); }

  document.addEventListener('click', async e => {
    SFX.unlock(); BGM.resumeIfNeeded();
    const b = e.target.closest('[data-act]');
    if (!b) { if (e.target === modal && !adminOpen) closeModal(); else if (e.target === modal) closeModal(); return; }
    const act = b.dataset.act;
    switch (act) {
      case 'lang': I18N.set(I18N.lang === 'ko' ? 'en' : 'ko'); stageKey = null; if (!ST) showGate(); render(); if (adminOpen) renderAdmin(); break;
      case 'sfx': SFX.setSfx(!SFX.sfxOn); store.set('xg_host_sfx', SFX.sfxOn ? '1' : '0'); renderBar(); break;
      case 'bgm': {
        SFX.setBgm(!SFX.bgmOn); store.set('xg_host_bgm', SFX.bgmOn ? '1' : '0');
        if (SFX.bgmOn && ST) { BGM.stop(); onPhaseChange(null, ST.phase); }
        renderBar(); break;
      }
      case 'fs': if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { }); else document.exitFullscreen(); break;
      case 'qr': showQR(); break;
      case 'admin': if (ST) renderAdmin(); break;
      case 'closeModal': closeModal(); break;
      case 'primary': { const p = primaryInfo(); if (p) p.run(); break; }
      case 'goto': if (adminOpen) closeModal(); H('host:goto', { phase: b.dataset.p }); break;
      case 'select': selectGame(b.dataset.id); break;
      case 'qcount': e.stopPropagation(); quizCount = +b.dataset.n; render(); break;
      case 'topics': renderTopics(); break;
      case 'topic': {
        const id = b.dataset.id;
        quizTopics = quizTopics.includes(id) ? quizTopics.filter(x => x !== id) : quizTopics.concat([id]);
        saveTopics(); b.classList.toggle('on', quizTopics.includes(id)); SFX.play('tap'); break;
      }
      case 'topicAll': quizTopics = QUIZ_TOPICS.map(x => x.id); saveTopics(); renderTopics(); break;
      case 'topicNone': quizTopics = []; saveTopics(); renderTopics(); break;
      case 'endNow': H('host:endNow'); break;
      case 'finalPrev': H('host:finalPrev').then(() => { lastFinalReveal = ST.finalReveal; }); break;
      // setup
      case 'tc': {
        const n = Math.max(2, Math.min(12, draft.teams.length + +b.dataset.d));
        if (n > draft.teams.length) draft.teams = randomTeams(n, draft.teams); else draft.teams = draft.teams.slice(0, n);
        renderSetup(); break;
      }
      case 'cap': draft.capacity = Math.max(1, Math.min(30, draft.capacity + +b.dataset.d)); renderSetup(); break;
      case 'allRandom': draft.teams = randomTeams(draft.teams.length); SFX.play('pop'); renderSetup(); break;
      case 'rnd': { const i = +b.dataset.i; const others = draft.teams.filter((_, j) => j !== i); draft.teams[i] = I18N.randomTeam(others); SFX.play('pop'); renderSetup(); break; }
      case 'emoji': { const i = +b.dataset.i; const list = I18N.TEAM_EMOJIS; const cur = list.indexOf(draft.teams[i].emoji); draft.teams[i].emoji = list[(cur + 1) % list.length]; renderSetup(); break; }
      case 'setupCancel': showSetup = false; draft = null; stageKey = null; render(); break;
      case 'setupSave': {
        const removed = ST.players.filter(p => p.teamId && +p.teamId.slice(1) > draft.teams.length).length;
        if (removed && !confirm(t('confirmRemoveTeams', { n: removed }))) break;
        const r = await H('host:setup', { teams: draft.teams, capacity: draft.capacity, lotteryEnabled: draft.lotteryEnabled });
        if (r && r.ok) { showSetup = false; draft = null; stageKey = null; render(); }
        break;
      }
      case 'openSetup': closeModal(); showSetup = true; draft = null; stageKey = null; render(); break;
      // lottery
      case 'lotSrc': lot.source = b.dataset.v; stageKey = null; render(); lot.frozen = false; updateLottery(); break;
      case 'spin': spin(); break;
      case 'closeBanner': b.classList.add('hidden'); break;
      case 'lotClear': if (confirm(t('confirmLotClear'))) H('host:lotteryClear'); break;
      // admin
      case 'adj': H('host:adjust', { teamId: b.dataset.id, delta: +b.dataset.d }); break;
      case 'undoRound': if (confirm(t('confirmUndo'))) H('host:undoRound'); break;
      case 'kick': if (confirm(t('confirmKick'))) H('host:kick', { pid: b.dataset.pid }); break;
      case 'resetAll':
        if (confirm(t('confirmReset1')) && confirm(t('confirmReset2'))) {
          await H('host:reset'); store.del('xg_host_snapshot'); closeModal(); showSetup = false; draft = null; stageKey = null; render();
        }
        break;
      case 'restoreYes': {
        const v = loadSnapshot(); closeModal();
        if (v) { const r = await H('host:restore', { snapshot: v.snap }); if (r && r.ok) toast('♻️ ' + t('restored')); }
        break;
      }
      case 'restoreNo': store.del('xg_host_snapshot'); closeModal(); break;
    }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'lotOn' && draft) draft.lotteryEnabled = el.checked;
    if (el.dataset && el.dataset.act === 'move') H('host:movePlayer', { pid: el.dataset.pid, teamId: el.value || null });
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.classList.contains('st-name') && draft) {
      const v = el.value.replace(/[<>]/g, '').slice(0, 20);
      draft.teams[+el.dataset.i].name = { ko: v, en: v };
    }
  });
  document.addEventListener('keydown', e => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowRight' || e.key === 'Enter') {
      e.preventDefault();
      SFX.unlock();
      if (!modal.classList.contains('hidden')) { if (!adminOpen) closeModal(); return; }
      const p = primaryInfo(); if (p) p.run();
    } else if (e.key === 'Escape') closeModal();
  });
  window.addEventListener('resize', () => { if (stageKey === 'lottery') { sizeWheel(); drawWheel(); } });

  showGate(false);
})();
