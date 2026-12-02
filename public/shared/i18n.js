/* Korean / English strings + cute random team names */
(function () {
  const D = {
    ko: {
      title: '송년회 팀 대항전', offline: '연결 끊김', people: '명', sec: '초', points: '점', pointsShort: '점',
      connecting: '연결 중...', enterName: '이름(닉네임)을 입력하세요', namePh: '예: 김산타', join: '입장하기',
      nameTip: '화면 위의 EN 버튼으로 영어로 바꿀 수 있어요', waitHost: '진행자가 팀을 준비하고 있어요', waitHostSub: '잠시만 기다려 주세요 🎄',
      full: '마감', pickTeam: '{name}님, 팀을 골라주세요!', teamFull: '이 팀은 자리가 다 찼어요. 다른 팀을 골라주세요.',
      joinedTeam: '{team} 팀에 입장했어요!', lobbyWait: '진행자가 곧 게임을 시작합니다. 큰 화면을 봐주세요!', changeTeam: '팀 바꾸기',
      ourRank: '우리 팀 현재 순위', rankN: '{n}위', lastMine: '지난 게임({game}) 내 기록: {s}{u}', lookScreen: '👀 큰 화면을 봐주세요',
      getReady: '준비하세요!', spectate: '이번 게임은 이미 시작됐어요', spectateSub: '다음 게임부터 함께해요!',
      qNoAnswer: '시간 초과!', qCorrect: '정답!', qWrong: '아쉬워요!', qAnswerIs: '정답은', qMyTotal: '이번 퀴즈 내 점수: {s}점',
      qSent: '✅ 제출 완료! 결과를 기다려요', qRead: '문제를 읽어주세요...',
      roundRank: '이번 게임 {n}위!', myScore: '내 기록', teamAvg: '팀 평균',
      youWon: '당첨!! 축하해요!', youWonSub: '진행자에게 경품을 받아가세요 🎁', drawing: '두근두근 추첨 중...', lotteryTime: '경품 추첨 시간!', winners: '당첨자',
      finalWait: '최종 순위 발표 중... 두구두구', finalRank: '최종 {n}위!', finalWin: '🎉 우승을 축하합니다! 🎉', finalThanks: '함께해서 즐거웠어요! 메리 크리스마스 🎄',
      doneWait: '완료! 다른 사람을 기다리는 중', timeUp: '시간 종료!',
      // games
      stopHint: '3초 후 숫자가 사라져요. 10초에 STOP!', stopResult: '10초와 {d}초 차이',
      rxReady: '준비...', rxWait: '기다리세요...', rxNow: '지금!', rxEarly: '너무 빨라요!', rxLate: '늦었어요!', rxTotal: '총 {s}점',
      nextNum: '다음 숫자:', ocLevel: '레벨 {n}', memShow: '레벨 {l} · 전구 {n}개를 기억하세요!', memInput: '어디였을까요? ({n}개)',
      twNow: '현재', twBest: '최고', twTap: '화면 아무 곳이나 터치!', twFail: '와르르!',
      cutColor: '{c} 선을 자르세요!', cutPos: '위에서 {n}번째 선을 자르세요!', cutInk: '👆 글자의 <b>색깔</b>과 같은 선을 자르세요!',
      rps_rock: '바위', rps_scissors: '가위', rps_paper: '보', rps_win: '이겨라!', rps_lose: '져라!', rps_draw: '비겨라!',
      // host
      hostTitle: '진행자 화면', hostKeyPh: '진행자 비밀번호', hostKeyBad: '비밀번호가 맞지 않아요', hostStart: '진행 시작',
      hostGateTip: '노트북을 큰 화면에 연결하고, 소리를 켠 상태로 시작하세요.',
      restoreTitle: '이전 진행 기록이 있어요', restoreBody: '팀 {teams}개, 참가자 {players}명, 진행한 게임 {rounds}개 ({time} 저장). 서버가 재시작된 경우 이어서 진행할 수 있어요.',
      restoreYes: '이어서 진행', restoreNo: '새로 시작',
      pStartGames: '게임 메뉴로', pNextGame: '다음: {g}', pFinal: '최종 시상식', pStart: '게임 시작!', pLeaderboard: '전체 순위 보기', pMenu: '게임 메뉴로',
      pFirstQ: '첫 문제', pRevealAns: '정답 공개', pQuizResult: '퀴즈 결과', pNextQ: '다음 문제', pSpin: '추첨 시작', pRevealNext: '다음 순위 공개',
      menu: '메뉴', endNow: '지금 종료', finalUndo: '한 단계 되돌리기',
      lobbyTitle: '📱 QR을 찍고 입장하세요!', lobbyHow: '휴대폰 카메라로 QR을 찍거나 주소를 입력하세요', menuTitle: '게임을 골라주세요',
      qUnit: '문제', startQuiz: '퀴즈 시작', lotTitle: '경품 추첨', leaderboard: '전체 순위', finalCeremony: '최종 시상식', standings: '현재 순위',
      lateJoin: '늦게 온 분은 여기로!', readyPlayers: '참가자 {n}명', noPlayers: '팀에 들어온 참가자가 없어요. 폰으로 먼저 입장해 주세요.',
      roundResult: '라운드 결과', avg: '평균', noResults: '참가 기록이 없어요', afterRounds: '({n}게임 진행)',
      correctCount: '정답자 {n} / {m}명', answeredCount: '응답 {n} / {m}명', finalCongrats: '🎉 모두 수고하셨습니다! 메리 크리스마스 & 해피 뉴이어! 🎉',
      setupTitle: '팀 설정', teamCount: '팀 수', perTeam: '팀당 인원', totalSeats: '전체 자리', alreadyJoined: '이미 {n}명이 입장해 있어요',
      randomAll: '팀 이름 모두 랜덤', useLottery: '경품 추첨 사용', emojiTip: '눌러서 캐릭터 바꾸기', teamNamePh: '팀 이름', random: '랜덤',
      cancel: '취소', openLobby: '저장하고 입장 열기', save: '저장',
      tallying: '집계 중', doneCount: '완료 {n} / {m}명',
      lotPlayers: '참가자 전체', lotCustom: '직접 입력', lotCustomPh: '한 줄에 한 명씩 (또는 쉼표로 구분)', lotPrizePh: '경품 이름 (선택)',
      lotExclude: '이미 당첨된 사람 제외', lotClear: '당첨 기록 지우기', lotCount: '추첨 대상 {n}명', lotCongrats: '축하합니다!', lotNone: '추첨할 대상이 없어요',
      admin: '관리', teamScores: '팀 점수 조정', undoRound: '마지막 라운드 취소', screens: '화면 이동', editTeams: '팀 설정 수정', toLobby: 'QR 입장 화면',
      danger: '초기화', resetAll: '전체 초기화', playersList: '참가자',
      confirmRemoveTeams: '줄어든 팀에 있던 {n}명은 팀 선택을 다시 해야 해요. 계속할까요?', confirmLotClear: '당첨 기록을 모두 지울까요?',
      confirmUndo: '마지막 라운드 점수를 취소할까요?', confirmKick: '이 참가자를 내보낼까요?',
      confirmReset1: '모든 팀, 참가자, 점수를 초기화할까요?', confirmReset2: '정말요? 되돌릴 수 없어요.', restored: '이전 진행 상태를 복구했어요',
      // quiz topics
      topics: '주제', topicsAll: '전체 주제', topicPick: '퀴즈 주제 고르기', topicHint: '고른 주제에서만 문제가 나와요. 아무것도 안 고르면 전체에서 나와요.',
      selectAll: '모두 선택', selectNone: '모두 해제', done: '완료', topicQs: '{n}문제',
      // kart
      kDrive: '🏎 내가 운전할게요!', kUndrive: '운전 양보하기', kDriverIs: '🏎 운전자: {name}', kYouDrive: '🏎 내가 우리 팀 운전자!', kNoDriver: '아직 운전자가 없어요 (없으면 랜덤)',
      kTaken: '다른 팀원이 이미 운전을 맡았어요', kDriversTitle: '팀별 운전자', kRandom: '🎲 랜덤', kBoosterRole: '나는 부스터 담당! 시작하면 타이밍 맞춰 터치하세요',
      kLap: '랩', kPos: '{n}위', kTap: '초록 구간에서 터치!', kPerfect: 'PERFECT!', kGood: 'GOOD!', kMiss: 'MISS', kGauge: '팀 부스터', kCharge: '아이템 충전',
      kUse: '터치해서 사용!', kBoost: '🔥 부스터 발동!', kFinish: '🏁 골인!', kSteerTip: '◀ ▶ 버튼을 꾹 눌러 조종!', kWall: '쾅! 벽 충돌', kSpin: '빙글빙글~', kSlow: '❄️ 눈덩이 맞음!',
      kBlocked: '🛡 방패로 막았어요!', kWaitOthers: '다른 팀을 기다리는 중...', kLastCall: '종료까지 {s}초', kDriving: '운전 중', kSpeed: '속도',
      item_turbo: '🚀 터보', item_banana: '🍌 바나나', item_snowball: '❄️ 눈덩이', item_shield: '🛡 방패',
      itemd_turbo: '우리 카트 순간 가속', itemd_banana: '뒤에 바나나 설치', itemd_snowball: '바로 앞 팀 감속', itemd_shield: '공격 1회 방어',
      kfBoost: '{team} 부스터 발동!', kfItem: '{who} ({team}) {item}!', kfSnow: '{team} ❄️ → {target}', kfSpin: '{team} 빙글!', kfFinish: '{team} {n}위 골인!', kfLap: '{team} 마지막 바퀴!', kfBlock: '{team} 방패 방어!',
      kTime: '기록', kRan: '{p}% 주행', kDriver: '운전자', kBoostMvp: '부스터 MVP', kMyBoost: '내 부스트 점수', kTeamTime: '팀 기록'
    },
    en: {
      title: 'Year-End Team Games', offline: 'Offline', people: '', sec: 's', points: 'pts', pointsShort: ' pts',
      connecting: 'Connecting...', enterName: 'Enter your name (nickname)', namePh: 'e.g. Santa Kim', join: 'Join',
      nameTip: 'Tap 한국어 at the top to switch to Korean', waitHost: 'The host is setting up teams', waitHostSub: 'Hang tight 🎄',
      full: 'FULL', pickTeam: '{name}, pick your team!', teamFull: 'This team is full. Please pick another one.',
      joinedTeam: 'You joined {team}!', lobbyWait: 'The host will start soon. Watch the big screen!', changeTeam: 'Change team',
      ourRank: "Our team's rank", rankN: '#{n}', lastMine: 'Last game ({game}) you scored: {s} {u}', lookScreen: '👀 Watch the big screen',
      getReady: 'Get ready!', spectate: 'This game already started', spectateSub: "You'll join from the next game!",
      qNoAnswer: "Time's up!", qCorrect: 'Correct!', qWrong: 'So close!', qAnswerIs: 'The answer is', qMyTotal: 'Your quiz score: {s}',
      qSent: '✅ Sent! Waiting for results', qRead: 'Read the question...',
      roundRank: 'Your team is #{n}!', myScore: 'My score', teamAvg: 'Team avg',
      youWon: 'YOU WON!!', youWonSub: 'Collect your prize from the host 🎁', drawing: 'Drawing...', lotteryTime: 'Prize draw time!', winners: 'Winners',
      finalWait: 'Announcing final ranks... drumroll', finalRank: 'Final rank #{n}!', finalWin: '🎉 Congratulations, champions! 🎉', finalThanks: 'Thanks for playing! Merry Christmas 🎄',
      doneWait: 'Done! Waiting for others', timeUp: "Time's up!",
      stopHint: 'The numbers vanish after 3s. STOP at 10!', stopResult: '{d}s from 10 seconds',
      rxReady: 'Ready...', rxWait: 'Wait for it...', rxNow: 'NOW!', rxEarly: 'Too early!', rxLate: 'Too late!', rxTotal: 'Total {s}',
      nextNum: 'Next:', ocLevel: 'Level {n}', memShow: 'Level {l} · remember {n} bulbs!', memInput: 'Where were they? ({n})',
      twNow: 'Now', twBest: 'Best', twTap: 'Tap anywhere!', twFail: 'Crash!',
      cutColor: 'Cut the {c} wire!', cutPos: 'Cut wire #{n} from the top!', cutInk: '👆 Cut the wire matching the <b>INK color</b>!',
      rps_rock: 'Rock', rps_scissors: 'Scissors', rps_paper: 'Paper', rps_win: 'WIN!', rps_lose: 'LOSE!', rps_draw: 'DRAW!',
      hostTitle: 'Host Screen', hostKeyPh: 'Host password', hostKeyBad: 'Wrong password', hostStart: 'Start hosting',
      hostGateTip: 'Connect your laptop to the big screen and turn the sound on.',
      restoreTitle: 'Previous session found', restoreBody: '{teams} teams, {players} players, {rounds} games played (saved {time}). If the server restarted, you can continue.',
      restoreYes: 'Continue', restoreNo: 'Start fresh',
      pStartGames: 'Go to games', pNextGame: 'Next: {g}', pFinal: 'Final ceremony', pStart: 'Start game!', pLeaderboard: 'Show standings', pMenu: 'Game menu',
      pFirstQ: 'First question', pRevealAns: 'Reveal answer', pQuizResult: 'Quiz results', pNextQ: 'Next question', pSpin: 'Spin', pRevealNext: 'Reveal next',
      menu: 'Menu', endNow: 'End now', finalUndo: 'Step back',
      lobbyTitle: '📱 Scan the QR to join!', lobbyHow: 'Scan with your phone camera or type the address', menuTitle: 'Pick a game',
      qUnit: ' Qs', startQuiz: 'Start quiz', lotTitle: 'Prize Draw', leaderboard: 'Standings', finalCeremony: 'Final Ceremony', standings: 'Standings',
      lateJoin: 'Late? Join here!', readyPlayers: '{n} players', noPlayers: 'No players in teams yet. Join from a phone first.',
      roundResult: 'Round results', avg: 'avg', noResults: 'No scores recorded', afterRounds: '({n} games played)',
      correctCount: 'Correct {n} / {m}', answeredCount: 'Answered {n} / {m}', finalCongrats: '🎉 Great job everyone! Merry Christmas & Happy New Year! 🎉',
      setupTitle: 'Team setup', teamCount: 'Teams', perTeam: 'Per team', totalSeats: 'Total seats', alreadyJoined: '{n} people have already joined',
      randomAll: 'Randomize all names', useLottery: 'Enable prize draw', emojiTip: 'Click to change mascot', teamNamePh: 'Team name', random: 'Random',
      cancel: 'Cancel', openLobby: 'Save & open lobby', save: 'Save',
      tallying: 'Tallying', doneCount: 'Done {n} / {m}',
      lotPlayers: 'All players', lotCustom: 'Custom list', lotCustomPh: 'One name per line (or comma separated)', lotPrizePh: 'Prize name (optional)',
      lotExclude: 'Exclude previous winners', lotClear: 'Clear winners', lotCount: '{n} in the draw', lotCongrats: 'Congratulations!', lotNone: 'Nobody to draw from',
      admin: 'Admin', teamScores: 'Adjust team scores', undoRound: 'Undo last round', screens: 'Go to screen', editTeams: 'Edit teams', toLobby: 'QR join screen',
      danger: 'Reset', resetAll: 'Reset everything', playersList: 'Players',
      confirmRemoveTeams: '{n} players were in removed teams and must pick again. Continue?', confirmLotClear: 'Clear all winners?',
      confirmUndo: 'Undo the last round scores?', confirmKick: 'Remove this player?',
      confirmReset1: 'Reset all teams, players and scores?', confirmReset2: 'Are you sure? This cannot be undone.', restored: 'Previous session restored',
      topics: 'Topics', topicsAll: 'All topics', topicPick: 'Pick quiz topics', topicHint: 'Questions come only from the picked topics. Pick none for all topics.',
      selectAll: 'Select all', selectNone: 'Clear', done: 'Done', topicQs: '{n} Qs',
      kDrive: "🏎 I'll drive!", kUndrive: 'Let someone else drive', kDriverIs: '🏎 Driver: {name}', kYouDrive: "🏎 You're the team driver!", kNoDriver: 'No driver yet (random if none)',
      kTaken: 'A teammate is already driving', kDriversTitle: 'Team drivers', kRandom: '🎲 Random', kBoosterRole: "You're a booster! Tap on the beat once it starts",
      kLap: 'Lap', kPos: '#{n}', kTap: 'Tap in the green zone!', kPerfect: 'PERFECT!', kGood: 'GOOD!', kMiss: 'MISS', kGauge: 'Team booster', kCharge: 'Item charge',
      kUse: 'Tap to use!', kBoost: '🔥 BOOST!', kFinish: '🏁 Finished!', kSteerTip: 'Hold ◀ ▶ to steer!', kWall: 'Bonk! Hit the wall', kSpin: 'Spinning~', kSlow: '❄️ Hit by a snowball!',
      kBlocked: '🛡 Shield blocked it!', kWaitOthers: 'Waiting for other teams...', kLastCall: '{s}s left', kDriving: 'Driving', kSpeed: 'Speed',
      item_turbo: '🚀 Turbo', item_banana: '🍌 Banana', item_snowball: '❄️ Snowball', item_shield: '🛡 Shield',
      itemd_turbo: 'Speed burst for your kart', itemd_banana: 'Drop a banana behind', itemd_snowball: 'Slow the team just ahead', itemd_shield: 'Blocks one attack',
      kfBoost: '{team} BOOST!', kfItem: '{who} ({team}) {item}!', kfSnow: '{team} ❄️ → {target}', kfSpin: '{team} spun out!', kfFinish: '{team} finished #{n}!', kfLap: '{team} final lap!', kfBlock: '{team} blocked!',
      kTime: 'Time', kRan: '{p}% done', kDriver: 'Driver', kBoostMvp: 'Booster MVP', kMyBoost: 'My boost points', kTeamTime: 'Team time'
    }
  };

  // Cute random team names: adjective + noun (with matching mascot)
  const ADJ = [
    { ko: '반짝이는', en: 'Sparkly' }, { ko: '춤추는', en: 'Dancing' }, { ko: '졸린', en: 'Sleepy' }, { ko: '용감한', en: 'Brave' },
    { ko: '말랑말랑', en: 'Squishy' }, { ko: '신나는', en: 'Jolly' }, { ko: '배고픈', en: 'Hungry' }, { ko: '수줍은', en: 'Shy' },
    { ko: '폭신폭신', en: 'Fluffy' }, { ko: '꼬마', en: 'Little' }, { ko: '전설의', en: 'Legendary' }, { ko: '노래하는', en: 'Singing' },
    { ko: '달리는', en: 'Speedy' }, { ko: '따끈따끈', en: 'Toasty' }, { ko: '행복한', en: 'Happy' }, { ko: '엉뚱한', en: 'Silly' }
  ];
  const NOUN = [
    { ko: '루돌프', en: 'Rudolphs', e: '🦌' }, { ko: '눈사람', en: 'Snowmen', e: '⛄' }, { ko: '산타', en: 'Santas', e: '🎅' },
    { ko: '진저쿠키', en: 'Gingerbreads', e: '🍪' }, { ko: '펭귄', en: 'Penguins', e: '🐧' }, { ko: '엘프', en: 'Elves', e: '🧝' },
    { ko: '양말', en: 'Stockings', e: '🧦' }, { ko: '썰매', en: 'Sleighs', e: '🛷' }, { ko: '사탕지팡이', en: 'Candy Canes', e: '🍬' },
    { ko: '붕어빵', en: 'Fish Buns', e: '🐟' }, { ko: '군고구마', en: 'Sweet Potatoes', e: '🍠' }, { ko: '트리', en: 'Trees', e: '🎄' },
    { ko: '눈꽃', en: 'Snowflakes', e: '❄️' }, { ko: '종소리', en: 'Jingle Bells', e: '🔔' }, { ko: '별님', en: 'Stars', e: '⭐' },
    { ko: '선물상자', en: 'Gift Boxes', e: '🎁' }, { ko: '북극곰', en: 'Polar Bears', e: '🐻' }, { ko: '호빵', en: 'Steamed Buns', e: '🥟' }
  ];
  const TEAM_EMOJIS = ['🦌', '⛄', '🎅', '🐧', '🍪', '🧝', '🧦', '🛷', '🍬', '🎄', '🔔', '⭐', '🎁', '❄️', '🐻', '🦊', '🐰', '🍠', '🐟', '🥟'];

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  const I18N = {
    lang: 'ko',
    t(key, vars) {
      let s = (D[this.lang] && D[this.lang][key]);
      if (s == null) s = D.ko[key];
      if (s == null) return key;
      if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
      return s;
    },
    L(obj) { if (obj == null) return ''; if (typeof obj === 'string') return obj; return obj[this.lang] || obj.ko || obj.en || ''; },
    set(lang) { this.lang = lang === 'en' ? 'en' : 'ko'; try { localStorage.setItem('xg_lang', this.lang); } catch (e) { } document.documentElement.lang = this.lang; },
    randomTeam(existing) {
      const usedNouns = new Set((existing || []).map(x => x.name && x.name.en));
      for (let tries = 0; tries < 60; tries++) {
        const a = pick(ADJ), n = pick(NOUN);
        const en = a.en + ' ' + n.en;
        if ([...usedNouns].some(u => u && u.endsWith(n.en))) continue;
        return { name: { ko: a.ko + ' ' + n.ko, en }, emoji: n.e };
      }
      const a = pick(ADJ), n = pick(NOUN);
      return { name: { ko: a.ko + ' ' + n.ko, en: a.en + ' ' + n.en }, emoji: n.e };
    },
    TEAM_EMOJIS
  };
  let saved = null;
  try { saved = localStorage.getItem('xg_lang'); } catch (e) { }
  I18N.set(saved || ((navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en'));
  I18N.t = I18N.t.bind(I18N);
  I18N.L = I18N.L.bind(I18N);
  window.I18N = I18N;
})();
