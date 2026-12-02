/* Shared game metadata (used by server, host screen and phones) */
(function (root) {
  const GAMES = [
    {
      id: 'tap', emoji: '🦌', duration: 10000, maxScore: 300,
      name: { ko: '루돌프 연타 레이스', en: 'Reindeer Tap Race' },
      howto: {
        ko: ['화면의 루돌프를 최대한 빠르게 연타!', '팀원 평균 탭 수로 썰매가 달려요', '두 손가락을 써도 OK'],
        en: ['Tap the reindeer as fast as you can!', 'Your team sleigh runs on the average taps', 'Two fingers are allowed']
      },
      unit: { ko: '회', en: 'taps' }
    },
    {
      id: 'stop10', emoji: '⏱️', duration: 16000, maxScore: 100, endWhenAllDone: true,
      name: { ko: '10초를 멈춰라', en: 'Stop at 10 Seconds' },
      howto: {
        ko: ['타이머가 시작되고 3초 뒤 숫자가 사라져요', '마음속으로 세다가 정확히 10초에 STOP!', '10초에 가까울수록 높은 점수 (100점 만점)'],
        en: ['The timer hides after 3 seconds', 'Count in your head and hit STOP at exactly 10s', 'Closer to 10s = more points (max 100)']
      },
      unit: { ko: '점', en: 'pts' }
    },
    {
      id: 'reaction', emoji: '⚡', duration: 22000, maxScore: 300, endWhenAllDone: true,
      name: { ko: '순간포착', en: 'Quick Draw' },
      howto: {
        ko: ['빨간 화면에서 기다리다가', '초록색으로 바뀌는 순간 터치!', '총 3번, 너무 빨리 누르면 0점'],
        en: ['Wait on the red screen...', 'Tap the instant it turns GREEN!', '3 tries. Tapping too early = 0']
      },
      unit: { ko: '점', en: 'pts' }
    },
    {
      id: 'numbers', emoji: '❄️', duration: 30000, maxScore: 400,
      name: { ko: '눈송이 숫자 사냥', en: 'Snowflake Number Hunt' },
      howto: {
        ko: ['1부터 16까지 순서대로 터치!', '다 찾으면 새 판이 나와요', '틀리면 잠깐 멈춰요'],
        en: ['Tap 1 to 16 in order!', 'Clear the board to get a new one', 'Wrong taps freeze you briefly']
      },
      unit: { ko: '개', en: 'hits' }
    },
    {
      id: 'oddcolor', emoji: '🔴', duration: 30000, maxScore: 200,
      name: { ko: '다른 오너먼트 찾기', en: 'Find the Odd Ornament' },
      howto: {
        ko: ['색이 살짝 다른 오너먼트 하나를 찾아 터치!', '갈수록 개수는 많아지고 색 차이는 작아져요', '틀리면 잠깐 멈춰요'],
        en: ['Tap the one ornament with a different shade!', 'More ornaments, smaller differences as you go', 'Wrong taps freeze you briefly']
      },
      unit: { ko: '개', en: 'found' }
    },
    {
      id: 'memory', emoji: '💡', duration: 45000, maxScore: 600,
      name: { ko: '반짝 전구 기억', en: 'Twinkle Memory' },
      howto: {
        ko: ['잠깐 반짝인 전구 위치를 기억하세요', '같은 칸을 모두 터치하면 성공!', '성공할수록 전구가 늘어나요'],
        en: ['Remember which bulbs light up', 'Tap all the same spots to clear the level', 'Each level adds more bulbs']
      },
      unit: { ko: '점', en: 'pts' }
    },
    {
      id: 'whack', emoji: '🧝', duration: 30000, maxScore: 400,
      name: { ko: '장난꾸러기 엘프 잡기', en: 'Catch the Elves' },
      howto: {
        ko: ['튀어나오는 엘프 🧝 를 터치! (+1)', '황금 산타 🎅 는 +3 보너스', '석탄 폭탄 💣 은 -2 조심!'],
        en: ['Tap the popping elves 🧝 (+1)', 'Golden Santa 🎅 is a +3 bonus', 'Avoid the coal bombs 💣 (-2)!']
      },
      unit: { ko: '점', en: 'pts' }
    },
    {
      id: 'tower', emoji: '🎁', duration: 40000, maxScore: 200,
      name: { ko: '선물 상자 쌓기', en: 'Gift Tower' },
      howto: {
        ko: ['움직이는 선물 상자를 터치해서 떨어뜨려요', '삐져나온 부분은 잘려나가요', '가장 높이 쌓은 기록이 점수!'],
        en: ['Tap to drop the moving gift box', 'Overhanging parts get cut off', 'Your highest tower is your score!']
      },
      unit: { ko: '층', en: 'floors' }
    },
    {
      id: 'bomb', emoji: '💣', duration: 30000, maxScore: 150,
      name: { ko: '선물 폭탄 해체', en: 'Defuse the Gift Bomb' },
      howto: {
        ko: ['지시를 잘 읽고 맞는 전선을 터치!', '"글자 색"을 묻는 함정 문제도 있어요', '틀리면 펑! 잠깐 멈춰요'],
        en: ['Read the order and cut the right wire!', 'Watch out for "ink color" trick questions', 'Wrong wire = BOOM, short freeze']
      },
      unit: { ko: '개', en: 'defused' }
    },
    {
      id: 'rps', emoji: '✌️', duration: 30000, maxScore: 300,
      name: { ko: '산타 지시 가위바위보', en: "Santa's Rock-Paper-Scissors" },
      howto: {
        ko: ['산타가 낸 손과 지시를 보세요', '"이겨라 / 져라 / 비겨라" 대로 내기!', '맞으면 +1, 틀리면 -1'],
        en: ["Look at Santa's hand and the order", 'Play to WIN / LOSE / DRAW as told!', 'Correct +1, wrong -1']
      },
      unit: { ko: '점', en: 'pts' }
    },
    {
      // Team kart race: one driver per team steers, everyone else times taps to charge boosters and items
      id: 'kart', emoji: '🏎️', duration: 150000, maxScore: 100000, special: 'kart', laps: 2,
      name: { ko: '산타 카트 그랑프리', en: 'Santa Kart Grand Prix' },
      howto: {
        ko: ['팀마다 운전자 1명! 폰의 ◀ ▶ 를 눌러 커브를 돌아요', '나머지 팀원은 타이밍 맞춰 터치 → 팀 부스터 충전!', '잘 누르면 아이템 획득 🚀🍌❄️🛡 · 2바퀴 먼저 도는 팀 승리'],
        en: ['One driver per team steers with ◀ ▶ on the phone', 'Teammates tap on the beat to charge the team booster!', 'Great taps earn items 🚀🍌❄️🛡 · First to finish 2 laps wins']
      },
      unit: { ko: '부스트', en: 'boost' }
    }
  ];

  const QUIZ_TOPICS = [
    { id: 'food', emoji: '🍕', ko: '음식', en: 'Food' },
    { id: 'movies', emoji: '🎬', ko: '영화', en: 'Movies' },
    { id: 'people', emoji: '👤', ko: '인물', en: 'Famous People' },
    { id: 'korea', emoji: '🇰🇷', ko: '한국', en: 'Korea' },
    { id: 'xmas', emoji: '🎄', ko: '크리스마스·겨울', en: 'Christmas & Winter' },
    { id: 'science', emoji: '🔬', ko: '과학', en: 'Science' },
    { id: 'animals', emoji: '🐾', ko: '동물', en: 'Animals' },
    { id: 'sports', emoji: '⚽', ko: '스포츠', en: 'Sports' },
    { id: 'music', emoji: '🎵', ko: '음악', en: 'Music' },
    { id: 'world', emoji: '🗺️', ko: '세계·지리', en: 'World & Geography' }
  ];

  const QUIZ_META = {
    id: 'quiz', emoji: '❓',
    name: { ko: '연말 상식 퀴즈', en: 'Year-End Quiz' },
    howto: {
      ko: ['큰 화면의 문제를 보고 폰에서 정답 선택!', '빨리 맞힐수록 점수가 높아요', '팀원 평균 점수로 순위를 매겨요'],
      en: ['Read the question on the big screen and answer on your phone!', 'Faster correct answers score more', 'Teams are ranked by average score']
    },
    unit: { ko: '점', en: 'pts' }
  };

  // Round points by rank (1st, 2nd, ...)
  const RANK_POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 1, 1, 1, 1];

  const api = { GAMES, QUIZ_META, QUIZ_TOPICS, RANK_POINTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GAME_META = api;
})(typeof window !== 'undefined' ? window : globalThis);
