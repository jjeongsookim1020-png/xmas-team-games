/* Easy quiz questions anyone (Korean or American) can enjoy.
   t = topic id (see TOPICS), a = index of the correct option. */
const TOPICS = require('./public/shared/games-meta.js').QUIZ_TOPICS;

const o = (ko, en) => ({ ko, en: en == null ? ko : en });
const Q = (t, ko, en, opts, a) => ({ t, q: { ko, en }, o: opts.map(x => Array.isArray(x) ? o(x[0], x[1]) : o(x)), a });

const QUESTIONS = [
  /* ---------- Food ---------- */
  Q('food', '초밥(스시)은 어느 나라에서 유래했을까요?', 'Sushi comes from which country?', [['중국', 'China'], ['일본', 'Japan'], ['태국', 'Thailand'], ['베트남', 'Vietnam']], 1),
  Q('food', '과카몰리의 주재료는?', 'What is the main ingredient of guacamole?', [['아보카도', 'Avocado'], ['오이', 'Cucumber'], ['완두콩', 'Peas'], ['라임', 'Lime']], 0),
  Q('food', '피자는 원래 어느 나라 음식일까요?', 'Pizza originally comes from which country?', [['프랑스', 'France'], ['미국', 'USA'], ['이탈리아', 'Italy'], ['그리스', 'Greece']], 2),
  Q('food', '후무스(hummus)의 주재료는?', 'What is hummus mainly made from?', [['렌틸콩', 'Lentils'], ['병아리콩', 'Chickpeas'], ['감자', 'Potatoes'], ['쌀', 'Rice']], 1),
  Q('food', '두부는 무엇으로 만들까요?', 'What is tofu made from?', [['쌀', 'Rice'], ['밀', 'Wheat'], ['콩', 'Soybeans'], ['옥수수', 'Corn']], 2),
  Q('food', '씨가 열매 겉에 붙어 있는 과일은?', 'Which fruit has its seeds on the outside?', [['딸기', 'Strawberry'], ['블루베리', 'Blueberry'], ['바나나', 'Banana'], ['포도', 'Grape']], 0),
  Q('food', '크루아상으로 가장 유명한 나라는?', 'Croissants are most associated with which country?', [['프랑스', 'France'], ['독일', 'Germany'], ['스페인', 'Spain'], ['영국', 'UK']], 0),
  Q('food', '카레를 노랗게 만드는 향신료는?', 'Which spice gives curry its yellow color?', [['계피', 'Cinnamon'], ['강황', 'Turmeric'], ['파프리카', 'Paprika'], ['후추', 'Pepper']], 1),
  Q('food', '팝콘은 어떤 곡물로 만들까요?', 'Popcorn is made from which grain?', [['쌀', 'Rice'], ['밀', 'Wheat'], ['옥수수', 'Corn'], ['귀리', 'Oats']], 2),
  Q('food', '김치에 가장 많이 쓰는 채소는?', 'Which vegetable is most commonly used for kimchi?', [['배추', 'Napa cabbage'], ['상추', 'Lettuce'], ['시금치', 'Spinach'], ['브로콜리', 'Broccoli']], 0),
  Q('food', '포도를 발효시켜 만드는 술은?', 'Which drink is made from fermented grapes?', [['맥주', 'Beer'], ['와인', 'Wine'], ['사케', 'Sake'], ['사이다(애플 사이더)', 'Cider']], 1),
  Q('food', '마시멜로를 불에 구워 크래커와 초콜릿 사이에 끼운 미국 간식은?', 'What is the campfire treat of toasted marshmallow and chocolate between crackers?', [["스모어", "S'more"], ['도넛', 'Donut'], ['머핀', 'Muffin'], ['프레첼', 'Pretzel']], 0),

  /* ---------- Movies ---------- */
  Q('movies', '영화 "겨울왕국"에 나오는 눈사람의 이름은?', 'What is the snowman\'s name in "Frozen"?', [['올라프', 'Olaf'], ['스벤', 'Sven'], ['크리스토프', 'Kristoff'], ['한스', 'Hans']], 0),
  Q('movies', '2020년 아카데미 작품상을 받은 영화는?', 'Which film won Best Picture at the 2020 Oscars?', [['1917', '1917'], ['조커', 'Joker'], ['기생충', 'Parasite'], ['원스 어폰 어 타임 인 할리우드', 'Once Upon a Time in Hollywood']], 2),
  Q('movies', '"토이 스토리"의 카우보이 인형 이름은?', 'What is the cowboy\'s name in "Toy Story"?', [['버즈', 'Buzz'], ['우디', 'Woody'], ['렉스', 'Rex'], ['앤디', 'Andy']], 1),
  Q('movies', '영화 "타이타닉"(1997)의 감독은?', 'Who directed "Titanic" (1997)?', [['스티븐 스필버그', 'Steven Spielberg'], ['제임스 카메론', 'James Cameron'], ['크리스토퍼 놀란', 'Christopher Nolan'], ['조지 루카스', 'George Lucas']], 1),
  Q('movies', '"해리 포터"에서 해리가 속한 기숙사는?', 'Which Hogwarts house is Harry Potter in?', [['슬리데린', 'Slytherin'], ['후플푸프', 'Hufflepuff'], ['래번클로', 'Ravenclaw'], ['그리핀도르', 'Gryffindor']], 3),
  Q('movies', '"나 홀로 집에"(1편)에서 가족이 여행 간 도시는?', 'In "Home Alone", where does the family fly for vacation?', [['런던', 'London'], ['파리', 'Paris'], ['로마', 'Rome'], ['마이애미', 'Miami']], 1),
  Q('movies', '"다크 나이트"라고 불리는 슈퍼히어로는?', 'Which superhero is known as "The Dark Knight"?', [['슈퍼맨', 'Superman'], ['배트맨', 'Batman'], ['아이언맨', 'Iron Man'], ['스파이더맨', 'Spider-Man']], 1),
  Q('movies', '"라이온 킹"에서 심바의 아빠 이름은?', 'In "The Lion King", what is Simba\'s father\'s name?', [['스카', 'Scar'], ['무파사', 'Mufasa'], ['라피키', 'Rafiki'], ['티몬', 'Timon']], 1),
  Q('movies', '슈렉의 피부색은?', 'What color is Shrek?', [['파란색', 'Blue'], ['초록색', 'Green'], ['노란색', 'Yellow'], ['보라색', 'Purple']], 1),
  Q('movies', '"포스가 함께하기를(May the Force be with you)"은 어떤 영화의 대사일까요?', '"May the Force be with you" is from which film series?', [['스타 트렉', 'Star Trek'], ['스타워즈', 'Star Wars'], ['아바타', 'Avatar'], ['매트릭스', 'The Matrix']], 1),
  Q('movies', '요리사가 꿈인 생쥐가 주인공인 픽사 영화는?', 'Which Pixar movie stars a rat who wants to be a chef?', [['라따뚜이', 'Ratatouille'], ['업', 'Up'], ['카', 'Cars'], ['코코', 'Coco']], 0),
  Q('movies', '"니모를 찾아서"의 니모는 어떤 물고기일까요?', 'What kind of fish is Nemo?', [['금붕어', 'Goldfish'], ['흰동가리(클라운피시)', 'Clownfish'], ['상어', 'Shark'], ['참치', 'Tuna']], 1),

  /* ---------- Famous people ---------- */
  Q('people', '"모나리자"를 그린 화가는?', 'Who painted the Mona Lisa?', [['미켈란젤로', 'Michelangelo'], ['레오나르도 다빈치', 'Leonardo da Vinci'], ['피카소', 'Picasso'], ['반 고흐', 'Van Gogh']], 1),
  Q('people', '상대성 이론을 발표한 과학자는?', 'Who developed the theory of relativity?', [['뉴턴', 'Newton'], ['아인슈타인', 'Einstein'], ['에디슨', 'Edison'], ['다윈', 'Darwin']], 1),
  Q('people', '인류 최초로 달에 발을 디딘 사람은?', 'Who was the first person to walk on the Moon?', [['버즈 올드린', 'Buzz Aldrin'], ['닐 암스트롱', 'Neil Armstrong'], ['유리 가가린', 'Yuri Gagarin'], ['존 글렌', 'John Glenn']], 1),
  Q('people', '스티브 워즈니악과 함께 애플을 세운 사람은?', 'Who co-founded Apple with Steve Wozniak?', [['빌 게이츠', 'Bill Gates'], ['스티브 잡스', 'Steve Jobs'], ['일론 머스크', 'Elon Musk'], ['제프 베이조스', 'Jeff Bezos']], 1),
  Q('people', '"로미오와 줄리엣"을 쓴 작가는?', 'Who wrote "Romeo and Juliet"?', [['찰스 디킨스', 'Charles Dickens'], ['셰익스피어', 'William Shakespeare'], ['마크 트웨인', 'Mark Twain'], ['제인 오스틴', 'Jane Austen']], 1),
  Q('people', '청력을 잃고도 작곡을 계속한 작곡가는?', 'Which composer kept composing after losing his hearing?', [['모차르트', 'Mozart'], ['바흐', 'Bach'], ['베토벤', 'Beethoven'], ['쇼팽', 'Chopin']], 2),
  Q('people', '미국의 초대 대통령은?', 'Who was the first President of the United States?', [['에이브러햄 링컨', 'Abraham Lincoln'], ['조지 워싱턴', 'George Washington'], ['토머스 제퍼슨', 'Thomas Jefferson'], ['존 애덤스', 'John Adams']], 1),
  Q('people', '"별이 빛나는 밤"을 그린 화가는?', 'Who painted "The Starry Night"?', [['모네', 'Monet'], ['반 고흐', 'Van Gogh'], ['달리', 'Dalí'], ['렘브란트', 'Rembrandt']], 1),
  Q('people', '폴 앨런과 함께 마이크로소프트를 세운 사람은?', 'Who co-founded Microsoft with Paul Allen?', [['빌 게이츠', 'Bill Gates'], ['마크 저커버그', 'Mark Zuckerberg'], ['래리 페이지', 'Larry Page'], ['스티브 잡스', 'Steve Jobs']], 0),
  Q('people', '전화기 특허를 처음 받은 발명가는?', 'Who received the first patent for the telephone?', [['토머스 에디슨', 'Thomas Edison'], ['알렉산더 그레이엄 벨', 'Alexander Graham Bell'], ['니콜라 테슬라', 'Nikola Tesla'], ['라이트 형제', 'The Wright brothers']], 1),
  Q('people', '떨어지는 사과로 유명한, 만유인력의 과학자는?', 'Which scientist is famous for the falling apple and gravity?', [['갈릴레이', 'Galileo'], ['아이작 뉴턴', 'Isaac Newton'], ['마리 퀴리', 'Marie Curie'], ['아인슈타인', 'Einstein']], 1),
  Q('people', '여성 최초로 노벨상을 받은 사람은?', 'Who was the first woman to win a Nobel Prize?', [['마리 퀴리', 'Marie Curie'], ['테레사 수녀', 'Mother Teresa'], ['나이팅게일', 'Florence Nightingale'], ['로절린드 프랭클린', 'Rosalind Franklin']], 0),

  /* ---------- Korea ---------- */
  Q('korea', '대한민국의 수도는?', 'What is the capital of South Korea?', [['부산', 'Busan'], ['서울', 'Seoul'], ['인천', 'Incheon'], ['대구', 'Daegu']], 1),
  Q('korea', '한국의 고유 문자 이름은?', 'What is the Korean alphabet called?', [['간지', 'Kanji'], ['한글', 'Hangul'], ['히라가나', 'Hiragana'], ['병음', 'Pinyin']], 1),
  Q('korea', '한글을 만든 왕은?', 'Which king created Hangul?', [['세종대왕', 'King Sejong'], ['이순신', 'Admiral Yi Sun-sin'], ['광개토대왕', 'King Gwanggaeto'], ['단군', 'Dangun']], 0),
  Q('korea', '한국의 화폐 단위는?', 'What is the currency of South Korea?', [['엔', 'Yen'], ['위안', 'Yuan'], ['원', 'Won'], ['달러', 'Dollar']], 2),
  Q('korea', '2020년 히트곡 "Dynamite"를 부른 K-팝 그룹은?', 'Which K-pop group sang the 2020 hit "Dynamite"?', [['블랙핑크', 'BLACKPINK'], ['BTS', 'BTS'], ['EXO', 'EXO'], ['트와이스', 'TWICE']], 1),
  Q('korea', '2018년 동계올림픽이 열린 한국의 도시는?', 'Which Korean city hosted the 2018 Winter Olympics?', [['서울', 'Seoul'], ['부산', 'Busan'], ['평창', 'PyeongChang'], ['제주', 'Jeju']], 2),
  Q('korea', '서울 하계올림픽이 열린 해는?', 'In which year did Seoul host the Summer Olympics?', [['1984', '1984'], ['1988', '1988'], ['1992', '1992'], ['2002', '2002']], 1),
  Q('korea', '한국의 전통 의상은?', 'What is the traditional Korean clothing called?', [['기모노', 'Kimono'], ['한복', 'Hanbok'], ['사리', 'Sari'], ['치파오', 'Qipao']], 1),
  Q('korea', '밥 위에 여러 나물과 고추장을 올려 비벼 먹는 음식은?', 'Which Korean dish is rice mixed with vegetables and chili paste?', [['불고기', 'Bulgogi'], ['비빔밥', 'Bibimbap'], ['잡채', 'Japchae'], ['떡볶이', 'Tteokbokki']], 1),
  Q('korea', '한국에서 가장 큰 섬은?', 'What is the largest island in South Korea?', [['제주도', 'Jeju'], ['울릉도', 'Ulleungdo'], ['거제도', 'Geojedo'], ['강화도', 'Ganghwado']], 0),
  Q('korea', '2002 FIFA 월드컵을 한국과 함께 개최한 나라는?', 'Which country co-hosted the 2002 FIFA World Cup with Korea?', [['중국', 'China'], ['일본', 'Japan'], ['미국', 'USA'], ['독일', 'Germany']], 1),
  Q('korea', '2021년 전 세계적으로 히트한 넷플릭스 한국 드라마는?', 'Which Korean Netflix series became a global hit in 2021?', [['오징어 게임', 'Squid Game'], ['킹덤', 'Kingdom'], ['스위트홈', 'Sweet Home'], ['지금 우리 학교는', 'All of Us Are Dead']], 0),

  /* ---------- Christmas & winter ---------- */
  Q('xmas', '크리스마스는 몇 월 며칠일까요?', 'What is the date of Christmas Day?', [['12월 24일', 'Dec 24'], ['12월 25일', 'Dec 25'], ['12월 31일', 'Dec 31'], ['1월 1일', 'Jan 1']], 1),
  Q('xmas', '산타클로스의 썰매를 끄는 동물은?', "Which animals pull Santa's sleigh?", [['말', 'Horses'], ['순록', 'Reindeer'], ['북극곰', 'Polar bears'], ['늑대', 'Wolves']], 1),
  Q('xmas', '루돌프의 코는 무슨 색일까요?', "What color is Rudolph's nose?", [['파란색', 'Blue'], ['노란색', 'Yellow'], ['빨간색', 'Red'], ['초록색', 'Green']], 2),
  Q('xmas', '눈사람의 코로 흔히 쓰는 채소는?', "Which vegetable is often used for a snowman's nose?", [['오이', 'Cucumber'], ['당근', 'Carrot'], ['감자', 'Potato'], ['양파', 'Onion']], 1),
  Q('xmas', '크리스마스 트리 꼭대기에 주로 다는 장식은?', 'What is usually placed on top of a Christmas tree?', [['별', 'A star'], ['양말', 'A stocking'], ['종', 'A bell'], ['사탕', 'A candy']], 0),
  Q('xmas', '눈 결정은 기본적으로 몇 각형일까요?', 'Snowflakes basically have how many sides?', [['4', '4'], ['5', '5'], ['6', '6'], ['8', '8']], 2),
  Q('xmas', '"Xmas"의 X는 어디에서 왔을까요?', 'Where does the "X" in "Xmas" come from?', [['로마 숫자 10', 'Roman numeral 10'], ['그리스 문자 키(Χ)', 'The Greek letter Chi (Χ)'], ['곱하기 기호', 'The multiplication sign'], ['수학의 미지수 x', 'The unknown "x" in math']], 1),
  Q('xmas', '루돌프를 포함한 산타의 순록은 모두 몇 마리?', "Including Rudolph, how many reindeer pull Santa's sleigh?", [['6', '6'], ['8', '8'], ['9', '9'], ['12', '12']], 2),
  Q('xmas', '발레 "호두까기 인형"의 작곡가는?', 'Who composed the ballet "The Nutcracker"?', [['모차르트', 'Mozart'], ['베토벤', 'Beethoven'], ['차이콥스키', 'Tchaikovsky'], ['쇼팽', 'Chopin']], 2),
  Q('xmas', '영국 등에서 12월 26일을 부르는 이름은?', 'In the UK and elsewhere, what is December 26 called?', [['박싱 데이', 'Boxing Day'], ['블랙 프라이데이', 'Black Friday'], ['사이버 먼데이', 'Cyber Monday'], ['그라운드호그 데이', 'Groundhog Day']], 0),
  Q('xmas', '산타클로스의 유래가 된 성인은?', 'Santa Claus is based on which saint?', [['성 니콜라스', 'Saint Nicholas'], ['성 발렌타인', 'Saint Valentine'], ['성 패트릭', 'Saint Patrick'], ['성 조지', 'Saint George']], 0),
  Q('xmas', '진저브레드 맨 쿠키의 대표 향신료는?', 'Which spice gives the gingerbread man its name?', [['계피', 'Cinnamon'], ['생강', 'Ginger'], ['후추', 'Pepper'], ['바닐라', 'Vanilla']], 1),

  /* ---------- Science ---------- */
  Q('science', '물의 화학식은?', 'What is the chemical formula for water?', [['CO₂', 'CO₂'], ['H₂O', 'H₂O'], ['O₂', 'O₂'], ['NaCl', 'NaCl']], 1),
  Q('science', '태양에 가장 가까운 행성은?', 'Which planet is closest to the Sun?', [['금성', 'Venus'], ['수성', 'Mercury'], ['화성', 'Mars'], ['지구', 'Earth']], 1),
  Q('science', '태양계에서 가장 큰 행성은?', 'What is the largest planet in our solar system?', [['토성', 'Saturn'], ['목성', 'Jupiter'], ['해왕성', 'Neptune'], ['지구', 'Earth']], 1),
  Q('science', '물이 어는 온도는 섭씨 몇 도?', 'At what temperature (°C) does water freeze?', [['-10°C', '-10°C'], ['0°C', '0°C'], ['4°C', '4°C'], ['100°C', '100°C']], 1),
  Q('science', '성인의 뼈는 약 몇 개일까요?', 'About how many bones does an adult human have?', [['106', '106'], ['206', '206'], ['306', '306'], ['406', '406']], 1),
  Q('science', '식물이 공기 중에서 흡수하는 기체는?', 'Which gas do plants absorb from the air?', [['산소', 'Oxygen'], ['이산화탄소', 'Carbon dioxide'], ['질소', 'Nitrogen'], ['수소', 'Hydrogen']], 1),
  Q('science', '"붉은 행성"이라고 불리는 행성은?', 'Which planet is called the Red Planet?', [['금성', 'Venus'], ['화성', 'Mars'], ['목성', 'Jupiter'], ['수성', 'Mercury']], 1),
  Q('science', '지구가 태양을 한 바퀴 도는 데 걸리는 시간은?', 'How long does Earth take to orbit the Sun once?', [['약 1일', 'About a day'], ['약 1달', 'About a month'], ['약 1년', 'About a year'], ['약 10년', 'About 10 years']], 2),
  Q('science', '자연에서 가장 단단한 물질은?', 'What is the hardest natural substance?', [['금', 'Gold'], ['철', 'Iron'], ['다이아몬드', 'Diamond'], ['석영', 'Quartz']], 2),
  Q('science', '식물에서 광합성이 주로 일어나는 곳은?', 'Where does photosynthesis mainly happen in a plant?', [['뿌리', 'Roots'], ['줄기', 'Stem'], ['잎', 'Leaves'], ['꽃', 'Flowers']], 2),
  Q('science', '빛과 소리 중 더 빠른 것은?', 'Which is faster, light or sound?', [['빛', 'Light'], ['소리', 'Sound'], ['똑같다', 'They are the same'], ['날씨에 따라 다르다', 'Depends on the weather']], 0),
  Q('science', '원자의 중심에 있는 것은?', 'What is at the center of an atom?', [['전자', 'Electron'], ['원자핵', 'Nucleus'], ['분자', 'Molecule'], ['세포', 'Cell']], 1),

  /* ---------- Animals ---------- */
  Q('animals', '세상에서 가장 큰 동물은?', 'What is the largest animal on Earth?', [['코끼리', 'Elephant'], ['흰긴수염고래', 'Blue whale'], ['기린', 'Giraffe'], ['하마', 'Hippo']], 1),
  Q('animals', '육지에서 가장 빠른 동물은?', 'What is the fastest land animal?', [['사자', 'Lion'], ['치타', 'Cheetah'], ['말', 'Horse'], ['그레이하운드', 'Greyhound']], 1),
  Q('animals', '문어의 심장은 몇 개일까요?', 'How many hearts does an octopus have?', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], 2),
  Q('animals', '판다가 주로 먹는 것은?', 'What do pandas mainly eat?', [['물고기', 'Fish'], ['대나무', 'Bamboo'], ['과일', 'Fruit'], ['곤충', 'Insects']], 1),
  Q('animals', '다음 중 날지 못하는 새는?', 'Which of these birds cannot fly?', [['독수리', 'Eagle'], ['펭귄', 'Penguin'], ['앵무새', 'Parrot'], ['참새', 'Sparrow']], 1),
  Q('animals', '거미의 다리는 몇 개일까요?', 'How many legs does a spider have?', [['6', '6'], ['8', '8'], ['10', '10'], ['12', '12']], 1),
  Q('animals', '"정글의 왕"이라고 불리는 동물은?', 'Which animal is called the "king of the jungle"?', [['호랑이', 'Tiger'], ['사자', 'Lion'], ['고릴라', 'Gorilla'], ['코끼리', 'Elephant']], 1),
  Q('animals', '아기 캥거루를 부르는 말은?', 'What is a baby kangaroo called?', [['컵', 'Cub'], ['키드', 'Kid'], ['조이', 'Joey'], ['퍼피', 'Pup']], 2),
  Q('animals', '진짜로 날 수 있는 포유류는?', 'Which mammal can truly fly?', [['날다람쥐', 'Flying squirrel'], ['박쥐', 'Bat'], ['슈가글라이더', 'Sugar glider'], ['날치', 'Flying fish']], 1),
  Q('animals', '북극곰이 사는 곳은?', 'Where do polar bears live?', [['남극', 'Antarctica'], ['북극', 'The Arctic'], ['아프리카', 'Africa'], ['호주', 'Australia']], 1),
  Q('animals', '다음 중 겨울잠을 자지 않는 동물은?', 'Which of these animals does NOT hibernate?', [['곰', 'Bear'], ['개구리', 'Frog'], ['참새', 'Sparrow'], ['뱀', 'Snake']], 2),
  Q('animals', '세상에서 키가 가장 큰 동물은?', 'What is the tallest animal?', [['코끼리', 'Elephant'], ['기린', 'Giraffe'], ['낙타', 'Camel'], ['타조', 'Ostrich']], 1),

  /* ---------- Sports ---------- */
  Q('sports', '축구 경기에서 한 팀은 몇 명이 뛸까요?', 'How many players per team are on a soccer field?', [['9', '9'], ['10', '10'], ['11', '11'], ['12', '12']], 2),
  Q('sports', '하계올림픽은 몇 년마다 열릴까요?', 'How often are the Summer Olympics held?', [['2년', 'Every 2 years'], ['3년', 'Every 3 years'], ['4년', 'Every 4 years'], ['5년', 'Every 5 years']], 2),
  Q('sports', '"슬램덩크"는 어떤 스포츠의 기술일까요?', 'A "slam dunk" belongs to which sport?', [['배구', 'Volleyball'], ['농구', 'Basketball'], ['핸드볼', 'Handball'], ['테니스', 'Tennis']], 1),
  Q('sports', '테니스에서 0점을 부르는 말은?', 'In tennis, what is a score of zero called?', [['닐', 'Nil'], ['러브', 'Love'], ['제로', 'Zero'], ['덕', 'Duck']], 1),
  Q('sports', '올림픽 오륜기의 고리는 몇 개?', 'How many rings are on the Olympic flag?', [['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']], 1),
  Q('sports', '볼링에서 첫 공으로 핀을 모두 쓰러뜨리면?', 'In bowling, knocking down all pins with the first ball is a...', [['스페어', 'Spare'], ['스트라이크', 'Strike'], ['스플릿', 'Split'], ['거터', 'Gutter']], 1),
  Q('sports', '2022 FIFA 월드컵 우승국은?', 'Which country won the 2022 FIFA World Cup?', [['프랑스', 'France'], ['브라질', 'Brazil'], ['아르헨티나', 'Argentina'], ['독일', 'Germany']], 2),
  Q('sports', '골프 한 라운드는 보통 몇 홀일까요?', 'How many holes are in a standard round of golf?', [['9', '9'], ['12', '12'], ['18', '18'], ['24', '24']], 2),
  Q('sports', '마라톤 풀코스는 약 몇 km?', 'About how long is a full marathon?', [['21 km', '21 km'], ['42 km', '42 km'], ['50 km', '50 km'], ['100 km', '100 km']], 1),
  Q('sports', '셔틀콕을 쓰는 스포츠는?', 'Which sport uses a shuttlecock?', [['테니스', 'Tennis'], ['배드민턴', 'Badminton'], ['스쿼시', 'Squash'], ['탁구', 'Table tennis']], 1),
  Q('sports', '야구에서 스트라이크 몇 개면 삼진 아웃?', 'In baseball, how many strikes make a strikeout?', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], 1),
  Q('sports', '1896년 첫 근대 올림픽이 열린 도시는?', 'Where were the first modern Olympics held in 1896?', [['파리', 'Paris'], ['아테네', 'Athens'], ['런던', 'London'], ['로마', 'Rome']], 1),

  /* ---------- Music ---------- */
  Q('music', '일반 피아노의 건반은 몇 개?', 'How many keys does a standard piano have?', [['66', '66'], ['76', '76'], ['88', '88'], ['100', '100']], 2),
  Q('music', '일반 기타의 줄은 몇 개?', 'How many strings does a standard guitar have?', [['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']], 2),
  Q('music', '"팝의 황제"라고 불리는 가수는?', 'Who is known as the "King of Pop"?', [['엘비스 프레슬리', 'Elvis Presley'], ['마이클 잭슨', 'Michael Jackson'], ['프린스', 'Prince'], ['프레디 머큐리', 'Freddie Mercury']], 1),
  Q('music', '"로큰롤의 황제"라고 불리는 가수는?', 'Who is known as the "King of Rock and Roll"?', [['엘비스 프레슬리', 'Elvis Presley'], ['척 베리', 'Chuck Berry'], ['존 레논', 'John Lennon'], ['믹 재거', 'Mick Jagger']], 0),
  Q('music', '"보헤미안 랩소디"를 부른 밴드는?', 'Which band sang "Bohemian Rhapsody"?', [['비틀스', 'The Beatles'], ['퀸', 'Queen'], ['아바', 'ABBA'], ['콜드플레이', 'Coldplay']], 1),
  Q('music', '비틀스의 고향 도시는?', 'Which city are The Beatles from?', [['런던', 'London'], ['리버풀', 'Liverpool'], ['맨체스터', 'Manchester'], ['더블린', 'Dublin']], 1),
  Q('music', '캐럴 "All I Want for Christmas Is You"(1994)를 부른 가수는?', 'Who sang "All I Want for Christmas Is You" (1994)?', [['휘트니 휴스턴', 'Whitney Houston'], ['머라이어 캐리', 'Mariah Carey'], ['셀린 디온', 'Celine Dion'], ['테일러 스위프트', 'Taylor Swift']], 1),
  Q('music', '다음 현악기 중 가장 작은 것은?', 'Which of these string instruments is the smallest?', [['바이올린', 'Violin'], ['첼로', 'Cello'], ['콘트라베이스', 'Double bass'], ['하프', 'Harp']], 0),
  Q('music', '"사계"를 작곡한 사람은?', 'Who composed "The Four Seasons"?', [['바흐', 'Bach'], ['비발디', 'Vivaldi'], ['모차르트', 'Mozart'], ['헨델', 'Handel']], 1),
  Q('music', '"강남스타일"을 부른 가수는?', 'Who sang "Gangnam Style"?', [['싸이', 'PSY'], ['BTS', 'BTS'], ['빅뱅', 'BIGBANG'], ['비', 'Rain']], 0),
  Q('music', '악보의 오선은 몇 줄일까요?', 'How many lines are in a musical staff?', [['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']], 1),
  Q('music', '송년 노래 "올드 랭 사인(Auld Lang Syne)"은 어느 나라 민요?', '"Auld Lang Syne" is a folk song from which country?', [['아일랜드', 'Ireland'], ['스코틀랜드', 'Scotland'], ['독일', 'Germany'], ['미국', 'USA']], 1),

  /* ---------- World & geography ---------- */
  Q('world', '세계에서 가장 넓은 바다는?', 'What is the largest ocean?', [['대서양', 'Atlantic'], ['인도양', 'Indian'], ['태평양', 'Pacific'], ['북극해', 'Arctic']], 2),
  Q('world', '지구의 대륙은 몇 개일까요? (일반적인 구분)', 'How many continents are there (common count)?', [['5', '5'], ['6', '6'], ['7', '7'], ['8', '8']], 2),
  Q('world', '호주의 수도는?', 'What is the capital of Australia?', [['시드니', 'Sydney'], ['멜버른', 'Melbourne'], ['캔버라', 'Canberra'], ['퍼스', 'Perth']], 2),
  Q('world', '에펠탑이 있는 도시는?', 'In which city is the Eiffel Tower?', [['런던', 'London'], ['파리', 'Paris'], ['로마', 'Rome'], ['베를린', 'Berlin']], 1),
  Q('world', '세계에서 가장 높은 산은?', 'What is the tallest mountain on Earth?', [['K2', 'K2'], ['에베레스트', 'Everest'], ['킬리만자로', 'Kilimanjaro'], ['몽블랑', 'Mont Blanc']], 1),
  Q('world', '면적이 가장 넓은 나라는?', 'Which country is the largest by area?', [['캐나다', 'Canada'], ['중국', 'China'], ['미국', 'USA'], ['러시아', 'Russia']], 3),
  Q('world', '뉴욕 "자유의 여신상"을 선물한 나라는?', 'Which country gave the Statue of Liberty to the USA?', [['영국', 'UK'], ['프랑스', 'France'], ['스페인', 'Spain'], ['이탈리아', 'Italy']], 1),
  Q('world', '지구에서 가장 추운 대륙은?', 'What is the coldest continent?', [['아시아', 'Asia'], ['유럽', 'Europe'], ['남극', 'Antarctica'], ['북아메리카', 'North America']], 2),
  Q('world', '빅벤(Big Ben)이 있는 도시는?', 'In which city is Big Ben?', [['런던', 'London'], ['파리', 'Paris'], ['뉴욕', 'New York'], ['시드니', 'Sydney']], 0),
  Q('world', '세계에서 가장 큰 더운 사막은?', 'What is the largest hot desert in the world?', [['고비 사막', 'Gobi'], ['사하라 사막', 'Sahara'], ['칼라하리 사막', 'Kalahari'], ['모하비 사막', 'Mojave']], 1),
  Q('world', '잉카 유적 "마추픽추"가 있는 나라는?', 'Machu Picchu is in which country?', [['멕시코', 'Mexico'], ['페루', 'Peru'], ['칠레', 'Chile'], ['브라질', 'Brazil']], 1),
  Q('world', '피라미드와 스핑크스로 유명한 나라는?', 'Which country is famous for the Pyramids of Giza?', [['이집트', 'Egypt'], ['그리스', 'Greece'], ['튀르키예', 'Türkiye'], ['모로코', 'Morocco']], 0)
];

module.exports = { TOPICS, QUESTIONS };
