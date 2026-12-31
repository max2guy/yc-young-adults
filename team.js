// 결맹 드림팀: 게임 계산만 담당합니다(화면은 team-ui.js).
// 상태 안의 seed로 난수를 만들어, 같은 seed면 같은 판이 나옵니다.
(function(root){
  const ABILITIES = ["wise","lead","heart","craft","brave","serve"];
  // 인물별 능력. 순서는 roster.html의 MBTIS와 같고, 4개씩 한 결 그룹입니다.
  const POWERS = {
    INTJ:{wise:3, brave:2, lead:1}, INTP:{wise:3, lead:2, craft:1}, ENTJ:{lead:3, craft:2, brave:1}, ENTP:{brave:3, wise:2, heart:1},
    INFJ:{heart:3, brave:2, wise:1}, INFP:{heart:3, wise:2, serve:1}, ENFJ:{heart:3, serve:2, lead:1}, ENFP:{brave:3, heart:2, lead:1},
    ISTJ:{serve:3, craft:2, wise:1}, ISFJ:{serve:3, heart:2, brave:1}, ESTJ:{lead:3, wise:2, brave:1}, ESFJ:{serve:3, lead:2, craft:1},
    ISTP:{craft:3, wise:2, serve:1}, ISFP:{heart:3, serve:2, wise:1}, ESTP:{brave:3, craft:2, lead:1}, ESFP:{brave:3, lead:2, heart:1}
  };
  const IDS = Object.keys(POWERS);
  const HAND = 6, TEAM = 3, ROUNDS = 5;
  // 미션 순서별 필요량 합계(뒤로 갈수록 커짐)
  const TOTALS = [7, 8, 9, 9, 10];
  // 연속 도전 상수
  const LAMPS = 3, STREAK = 3, FULL_BONUS = 2, BIG_EVERY = 5, GOLD_RATE = .15, EARS = 3, MAX_BOOST = 2;
  const EARLY = [9, 10, 11, 11, 11, 11, 11, 12, 12]; // 앞쪽 미션의 필요량 합계(큰 미션 자리는 쓰지 않음)
  const SLOPE = .2;                // 그 뒤로 한 미션마다 늘어나는 양
  const BIG_BASE = 11, BIG_STEP = 1; // 큰 미션: 첫 번째 합계와 다음 큰 미션마다 더하는 양

  // ratio: 필요한 능력의 비율. 필요량 = 그 차례의 합계를 비율대로 나눈 값
  const mission = (id, kind, icon, title, text, ratio, win) => ({id, kind, icon, title, text, ratio, win});
  const MISSIONS = [
    mission("wall", "bible", "🧱", "무너진 성벽 다시 쌓기", "느헤미야네 공사장에 지원 갔어요. 벽돌이 산더미, 감독님 눈빛은 진심이에요.", {lead:2, craft:1, brave:1}, "성벽이 한 뼘 더 올라갔어요."),
    mission("tent", "bible", "⛺", "성막 기구 만들기", "설계도가 엄청 꼼꼼해요. “대충”은 오늘 출입 금지예요.", {wise:2, craft:2, serve:1}, "등잔대가 반짝반짝 빛나요."),
    mission("desert", "bible", "🏜️", "광야 길 함께 걷기", "짐은 무겁고 “아직 멀었어요?”가 백 번째 들려요.", {serve:3, heart:2}, "투덜거리던 발걸음이 가벼워졌어요."),
    mission("basket", "bible", "🧺", "열두 바구니 거두기", "오병이어 뒤 남은 조각을 모아요. 사람은 오천, 잔디밭은 끝이 없어요.", {serve:2, lead:2, heart:1}, "열두 바구니가 가득 찼어요."),
    mission("prison", "bible", "⛓️", "옥에 갇힌 친구 돌보기", "간식과 편지를 챙겨 옥으로 가요. 문지기 표정이 좀 무서워요.", {heart:3, brave:2}, "친구 얼굴에 웃음이 돌아왔어요."),
    mission("city", "bible", "🏛️", "낯선 도시에 복음 전하기", "길도 모르고 아는 사람도 없어요. 광장에서는 토론이 한창이에요.", {brave:3, wise:2}, "귀 기울이는 사람이 생겼어요."),
    mission("barley", "bible", "🌾", "보리 추수 일손 돕기", "베들레헴 들판은 지금 한창 바빠요. 허리는 미리 풀고 오세요.", {serve:2, lead:2, brave:1}, "곳간이 든든해졌어요."),
    mission("retreat", "youth", "🏕️", "청년부 수련회 준비", "장소, 조 편성, 프로그램까지. 회의는 벌써 세 시간째예요.", {lead:2, wise:2, serve:1}, "수련회 준비표가 착착 채워졌어요."),
    mission("welcome", "youth", "🎉", "새가족 환영회", "새가족이 문 앞에서 머뭇거려요. 어색함을 깨 줄 사람, 급구!", {heart:2, serve:2, brave:1}, "새가족이 다음 주에도 온대요."),
    mission("coal", "youth", "🛒", "이웃 어르신 댁 연탄 나르기", "연탄 삼백 장, 좁은 언덕길. 코끝은 곧 까매질 예정이에요.", {serve:2, brave:2, craft:1}, "어르신 방이 따끈해졌어요."),
    mission("quarrel", "youth", "🤝", "다툰 두 친구 사이", "단톡방이 조용해요. 너무 조용해서 더 무서워요.", {wise:3, heart:2}, "두 친구가 같이 떡볶이를 먹으러 갔어요."),
    mission("friend", "youth", "🚪", "낙심한 친구 찾아가기", "“나 괜찮아.” 괜찮지 않을 때 제일 자주 하는 말이에요.", {heart:3, brave:1, wise:1}, "친구가 방 밖으로 나왔어요."),
    mission("praise", "youth", "🎤", "찬양의 밤", "마이크, 조명, 악보 준비! 고음 담당은 벌써 목을 풀어요.", {brave:2, craft:2, lead:1}, "찬양 소리가 예배당을 가득 채웠어요."),
    mission("snack", "youth", "🍱", "시험 기간 응원 간식", "중고생들이 문제집에 묻혔어요. 당 충전이 시급해요!", {lead:2, serve:2, craft:1}, "간식 상자에 환호성이 터졌어요."),
    mission("ark", "bible", "🛶", "방주에 먹을 것 싣기", "동물 식구가 너무 많아요. 건초 더미가 산만큼 쌓였어요.", {serve:2, craft:2, lead:1}, "창고 칸마다 먹이가 가득해요."),
    mission("camels", "bible", "🐪", "낙타 열 마리 물 먹이기", "먼 길 온 낙타들이 목말라요. 우물과 구유 사이를 몇 번이나 뛸까요?", {serve:3, brave:1, heart:1}, "낙타들이 배를 통통 두드려요."),
    mission("grain", "bible", "🏺", "풍년 곡식 창고 정리", "애굽에 풍년이 들었어요. 곡식이 너무 많아 세다가 그만뒀대요.", {lead:2, wise:2, craft:1}, "흉년 준비가 든든해졌어요."),
    mission("jordan", "bible", "🪨", "요단강 돌 열두 개 나르기", "강 가운데서 돌을 하나씩 어깨에 메고 나와요. 기념으로 세울 돌이래요.", {brave:2, serve:2, lead:1}, "열두 돌이 나란히 섰어요."),
    mission("flock", "bible", "🐑", "양 떼 지키는 밤", "부스럭 소리에 양들이 귀를 쫑긋 세웠어요. 오늘 밤 불침번이에요.", {brave:3, heart:1, wise:1}, "양 한 마리도 잃지 않았어요."),
    mission("cedar", "bible", "🪵", "성전 지을 백향목 나르기", "레바논에서 벤 나무를 뗏목으로 엮어 바다에 띄워요.", {craft:2, lead:2, brave:1}, "백향목 향이 가득한 뗏목이 도착했어요."),
    mission("zarephath", "bible", "🔥", "사르밧 과부네 땔감 줍기", "가루 한 움큼 남은 집이에요. 나뭇가지라도 넉넉히 주워다 드려요.", {heart:2, serve:2, brave:1}, "아궁이가 따뜻해졌어요."),
    mission("esther", "bible", "👑", "에스더 곁에서 함께 기도하기", "왕에게 나아가기 전 사흘을 함께 금식해요. 꼬르륵 소리도 함께해요.", {heart:2, brave:2, wise:1}, "에스더의 발걸음에 힘이 실렸어요."),
    mission("scroll", "bible", "📜", "불탄 두루마리 다시 쓰기", "왕이 두루마리를 태워 버렸어요. 바룩 곁에서 처음부터 다시 써요.", {wise:2, craft:2, heart:1}, "두루마리가 전보다 더 길어졌어요."),
    mission("zacchaeus", "bible", "🌳", "삭개오네 손님맞이", "삭개오가 싱글벙글 문을 열었어요. 바깥에서는 수군수군하네요.", {serve:2, heart:2, wise:1}, "온 집에 웃음소리가 퍼져요."),
    mission("roof", "bible", "🛏️", "친구를 지붕으로 올리기", "사람이 많아 문으로는 못 들어가요. 들것을 들고 지붕까지 올라가요.", {brave:2, craft:2, heart:1}, "친구가 예수님 앞에 다다랐어요."),
    mission("upper", "bible", "🍽️", "큰 다락방 준비하기", "유월절 저녁 자리를 마련해요. 그릇이 모자라지 않을까요?", {serve:2, lead:2, craft:1}, "다락방에 자리가 다 놓였어요."),
    mission("storm", "bible", "⛵", "풍랑 만난 배 돕기", "배가 크게 흔들려요. 짐을 덜고 겁먹은 사람들을 다독여요.", {brave:2, heart:2, craft:1}, "모두 서로를 꼭 붙들었어요."),
    mission("letter", "bible", "✉️", "바울의 편지 배달", "로마까지 먼 길이에요. 비에 젖으면 큰일이에요!", {brave:2, wise:2, serve:1}, "편지가 보송보송하게 도착했어요."),
    mission("tentmaker", "bible", "🧵", "천막 만드는 집 일손 돕기", "브리스길라와 아굴라네 일감이 밀렸어요. 바늘이 손가락보다 굵어요.", {craft:2, heart:1, serve:2}, "튼튼한 천막이 완성됐어요."),
    mission("dorcas", "bible", "🧥", "도르가네 옷 짓기", "욥바의 이웃들에게 줄 옷이에요. 바늘귀가 너무 작아요.", {craft:2, heart:2, serve:1}, "새 옷 입은 이웃들이 활짝 웃어요."),
    mission("bus", "youth", "🚌", "수련회 버스 인원 점검", "한 명이 안 왔어요. 방금까지 여기 있었는데요?", {lead:2, wise:2, serve:1}, "모두 태우고 출발했어요."),
    mission("icebreak", "youth", "🎲", "레크리에이션 진행", "분위기가 꽁꽁 얼었어요. 첫 게임이 중요해요.", {brave:3, lead:2}, "다들 배꼽을 잡고 웃었어요."),
    mission("curry", "youth", "🍛", "수련회 밥 당번", "카레 오십 인분! 양파 담당은 이미 울고 있어요.", {serve:3, craft:1, lead:1}, "냄비 바닥이 보일 만큼 인기였어요."),
    mission("nursery", "youth", "🧸", "영아부 돌봄 봉사", "아기 다섯이 돌아가며 울어요. 하나가 그치면 하나가 시작해요.", {heart:3, serve:2, brave:1}, "다섯 아기가 나란히 잠들었어요."),
    mission("video", "youth", "🎬", "행사 영상 만들기", "마감은 오늘 밤, 파일 이름은 ‘진짜최종3’이에요.", {craft:2, wise:2, lead:1}, "영상 끝에 박수가 터졌어요."),
    mission("sound", "youth", "🔊", "주일 방송실 지원", "마이크가 삐이익! 모두가 뒤를 돌아봤어요.", {craft:2, wise:2, brave:1}, "소리가 맑게 울려 퍼져요."),
    mission("hike", "youth", "⛰️", "청년부 등산", "“정상이 코앞이야”라는 말만 네 번째예요.", {brave:2, heart:2, lead:1}, "정상에서 먹는 김밥이 꿀맛이에요."),
    mission("clean", "youth", "🧹", "예배당 대청소", "의자 밑에서 작년 주보가 나왔어요.", {serve:2, lead:2, craft:1}, "바닥에 얼굴이 비칠 정도예요."),
    mission("tree", "youth", "🎄", "성탄 장식 꾸미기", "전구 줄이 엉켰어요. 작년에 누가 이렇게 넣어 뒀을까요?", {craft:2, heart:2, lead:1}, "반짝반짝 불이 켜졌어요."),
    mission("quiz", "youth", "📖", "성경 퀴즈 대회", "하박국 문제에서 모두 조용해졌어요.", {wise:3, lead:2, brave:1}, "하박국을 찾아 읽는 사람이 늘었어요."),
    mission("job", "youth", "💼", "취업 준비 친구 응원", "자기소개서를 열 번째 고쳐 쓰는 중이래요.", {heart:2, wise:2, serve:1}, "친구 어깨가 쭉 펴졌어요."),
    mission("army", "youth", "🧢", "입대하는 친구 배웅", "머리를 짧게 자른 친구가 자꾸 모자를 만져요.", {heart:3, brave:1, serve:1}, "친구가 씩씩하게 손을 흔들었어요."),
    mission("cabbage", "youth", "🥬", "농촌 봉사 배추 뽑기", "배추밭이 끝이 안 보여요. 허리 펴는 순서는 가위바위보!", {serve:2, brave:2, craft:1}, "트럭에 배추가 산처럼 쌓였어요."),
    mission("snow", "youth", "❄️", "교회 앞 눈 치우기", "쓸고 돌아보니 또 쌓였어요. 연천의 겨울은 만만치 않아요.", {brave:2, lead:2, serve:1}, "교회 앞길이 말끔해졌어요."),
    mission("bread", "youth", "🐟", "바자회 붕어빵 가게", "팥이냐 슈크림이냐, 줄이 두 갈래로 갈라졌어요.", {craft:2, lead:2, serve:1}, "마지막 붕어빵까지 다 팔렸어요."),
    mission("dawn", "youth", "⏰", "새벽 기도회 깨우기", "알람 다섯 개를 모두 이긴 친구가 있어요.", {brave:2, lead:2, heart:1}, "졸린 눈으로도 다 모였어요.")
  ];

  // 큰 미션(연속 도전 전용)
  const BIGS = [
    mission("camp", "bible", "🏕️", "온 진영 이사하는 날", "구름이 떠올랐어요! 온 백성이 한꺼번에 짐을 싸요.", {lead:3, serve:2, craft:2, brave:1}, "온 진영이 줄지어 길을 나섰어요."),
    mission("wallsong", "bible", "🎺", "성벽 봉헌식 준비", "노래하는 두 무리가 성벽 위를 걸어요. 줄 간격이 생명이에요.", {lead:3, craft:2, heart:2, wise:1}, "즐거운 소리가 멀리까지 들렸어요."),
    mission("tables", "bible", "🍲", "예루살렘 교회 식탁 나누기", "음식을 못 받은 분들이 서운해하세요. 빠짐없이 살펴요.", {serve:3, wise:2, heart:2, lead:1}, "모두의 그릇이 고루 찼어요."),
    mission("relief", "bible", "🧳", "흉년 든 이웃에게 구제금 전하기", "안디옥에서 유대까지 먼 길이에요. 소중한 마음을 품에 안고 가요.", {brave:3, serve:2, wise:2, lead:1}, "어려운 형제들에게 도움이 닿았어요."),
    mission("lastnight", "youth", "🔥", "수련회 마지막 밤", "찬양, 나눔, 간식, 모닥불이 한꺼번에 몰렸어요.", {heart:3, lead:2, brave:2, craft:1}, "아무도 잊지 못할 밤이 됐어요."),
    mission("feast", "youth", "🍜", "교회 생일 잔치", "손님 이백 명, 국수 솥 세 개. 주방이 들썩들썩해요.", {serve:3, craft:2, lead:2, heart:1}, "국수 한 그릇에 다들 든든해졌어요."),
    mission("pageant", "youth", "🌟", "성탄 전야 발표회", "양 역할 아이가 목자를 안 따라가요. 천사 날개는 한쪽만 남았어요.", {craft:3, heart:2, lead:2, brave:1}, "객석이 웃음과 박수로 가득 찼어요."),
    mission("market", "youth", "🛍️", "달란트 잔치", "떡볶이 줄이 건물을 한 바퀴 돌았어요.", {lead:3, wise:2, serve:2, craft:1}, "달란트가 하나도 안 남았어요.")
  ];

  // 돌발 상황: ability의 필요량 +2(없던 능력이면 새로 2)
  const surprise = (id, ability, icon, rumor, reveal) => ({id, ability, icon, rumor, reveal});
  const SURPRISES = [
    surprise("rain", "craft", "🌧️", "비구름이 온대요", "소나기! 천막을 뚝딱 세워야 해요"),
    surprise("broken", "craft", "🔧", "삐걱 소리가 나요", "도구가 똑! 얼른 고쳐야 해요"),
    surprise("fight", "wise", "💢", "다투는 소리가 나요", "말다툼 발생! 슬기롭게 풀어요"),
    surprise("quiz", "wise", "❓", "질문왕이 온대요", "질문 폭탄! 차근차근 답해요"),
    surprise("cry", "heart", "😢", "훌쩍 소리가 나요", "누가 울어요. 곁에 앉아 줘요"),
    surprise("tired", "heart", "🥱", "다들 하품한대요", "모두 방전! 따뜻한 말이 필요해요"),
    surprise("dog", "brave", "🐕", "컹컹 소리가 나요", "큰 개 등장! 누가 앞장설까요?"),
    surprise("dark", "brave", "🌑", "해가 일찍 진대요", "깜깜해요! 씩씩하게 나아가요"),
    surprise("crowd", "lead", "👥", "손님이 몰린대요", "사람이 두 배! 줄부터 세워요"),
    surprise("mixed", "lead", "🌀", "일정이 꼬였대요", "순서가 뒤죽박죽! 정리해 줘요"),
    surprise("hungry", "serve", "🍙", "꼬르륵 소리가 나요", "간식이 동났어요! 더 차려요"),
    surprise("boxes", "serve", "📦", "짐이 늘었대요", "짐 폭탄 도착! 같이 날라요"),
    surprise("torn", "craft", "🪡", "실밥이 보인대요", "옷이 찢어졌어요! 얼른 꿰매요"),
    surprise("fork", "wise", "🗺️", "지도가 이상하대요", "길이 두 갈래! 잘 살펴봐요"),
    surprise("alone", "heart", "🍂", "한 명이 조용하대요", "혼자 있는 친구! 말을 걸어 줘요"),
    surprise("spider", "brave", "🕷️", "구석에 뭔가 있대요", "거미 출현! 누가 나설까요?"),
    surprise("hurry", "lead", "⌛", "시간이 모자란대요", "시간이 절반! 순서를 정해요"),
    surprise("spill", "serve", "💧", "물통이 흔들린대요", "물을 쏟았어요! 같이 닦아요")
  ];
  // 짝꿍: 두 사람이 함께 가면 그 능력 +2
  const pair = (a, b, ability, story, ref) => ({a, b, ability, story, ref});
  const PAIRS = [
    pair("INTJ", "ENFJ", "brave", "안디옥에서 함께 길을 떠난 선교 짝꿍", "행 13:2"),
    pair("INTJ", "ENTP", "serve", "한 사람은 심고 한 사람은 물을 주었어요", "고전 3:6"),
    pair("ESFP", "INFP", "heart", "기도하러 성전에 함께 올라간 사이", "행 3:1"),
    pair("ESFJ", "ISFP", "serve", "손님맞이로 바쁜 언니, 말씀 듣는 동생", "눅 10:39"),
    pair("ESTJ", "ISTP", "craft", "성막 일을 맡긴 사람과 만든 사람", "출 35:30"),
    pair("ENFP", "INTP", "lead", "성전 짓는 꿈을 이어받은 아버지와 아들", "대상 28:6"),
    pair("ISFJ", "ENFP", "heart", "증조할머니와 증손자", "룻 4:17"),
    pair("ISTJ", "ISFJ", "craft", "베들레헴 가는 길을 걸은 두 사람", "눅 2:4"),
    pair("ENTJ", "INFJ", "wise", "예루살렘을 생각하며 운 두 사람", "느 1:4"),
    pair("ESTP", "ENFP", "brave", "사자와 맞선 두 사람", "삼상 17:35")
  ];
  const surpriseById = id => SURPRISES.find(x => x.id === id);

  const group = mbti => Math.floor(IDS.indexOf(mbti) / 4);
  const top = p => Object.keys(p).reduce((a, b) => p[b] > p[a] ? b : a);

  // 인물의 실제 능력. 내 결이면 가장 높은 능력 +1, 함께 연습한 만큼 더 +
  function powers(mbti, mine, boost){
    const out = Object.assign({}, POWERS[mbti]);
    if(mbti === mine) out[top(out)]++;
    if(boost && boost[mbti]) out[top(out)] += boost[mbti];
    return out;
  }
  const isCord = picks => picks.length === TEAM && new Set(picks.map(group)).size === TEAM;
  const pairsIn = picks => PAIRS.filter(p => picks.includes(p.a) && picks.includes(p.b));

  // 필요량(need)에 대해 고른 사람들이 채우는 양. 세 겹 줄이면 필요한 능력마다 +1
  // opts(연속 도전): {boost: 연습으로 오른 양, pairs: 짝꿍 적용}
  function tally(picks, need, mine, opts){
    const cord = isCord(picks), have = {}, pairs = opts && opts.pairs ? pairsIn(picks) : [];
    let short = 0;
    const list = picks.map(id => powers(id, mine, opts && opts.boost));
    Object.keys(need).forEach(a => {
      have[a] = list.reduce((sum, p) => sum + (p[a] || 0), 0) + (cord ? 1 : 0) + 2 * pairs.filter(p => p.ability === a).length;
      short += Math.max(0, need[a] - have[a]);
    });
    return {have, short, cord, pairs};
  }
  const starsFor = short => short === 0 ? 3 : short <= 2 ? 2 : short <= 4 ? 1 : 0;
  function withSurprise(need, id){
    const out = Object.assign({}, need), a = surpriseById(id).ability;
    out[a] = (out[a] || 0) + 2;
    return out;
  }
  const optsOf = s => s.endless ? {boost: s.boost, pairs: true} : null;

  // 합계를 비율대로 나눔(남는 몫은 소수점이 큰 쪽부터)
  function split(ratio, total){
    const keys = Object.keys(ratio), sum = keys.reduce((n, k) => n + ratio[k], 0);
    const raw = keys.map(k => total * ratio[k] / sum), out = {};
    keys.forEach((k, i) => out[k] = Math.floor(raw[i]));
    let left = total - keys.reduce((n, k) => n + out[k], 0);
    keys.map((k, i) => [k, raw[i] - Math.floor(raw[i])]).sort((a, b) => b[1] - a[1]).forEach(([k]) => { if(left > 0){ out[k]++; left--; } });
    return out;
  }

  function rand(s){
    s.seed = (s.seed * 48271) % 2147483647;
    return (s.seed - 1) / 2147483646;
  }
  const roll = (s, n) => Math.floor(rand(s) * n);
  function shuffle(s, list){
    const out = list.slice();
    for(let i = out.length - 1; i > 0; i--){
      const j = roll(s, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // 미션 한 장: 소문 두 가지(서로 다른 능력), 그중 하나가 터짐. 큰 미션은 둘 다
  function deal(s, m, total, big){
    const rumors = shuffle(s, SURPRISES);
    const first = rumors[0], second = rumors.find(x => x.ability !== first.ability);
    const hit = rand(s) < .5 ? first.id : second.id;
    return {id: m.id, kind: m.kind, icon: m.icon, title: m.title, text: m.text, win: m.win, need: split(m.ratio, total),
      rumors: [first.id, second.id], surprise: hit, surprises: big ? [first.id, second.id] : [hit], big: !!big, gold: false, known: false};
  }

  // ── 연속 도전: 미션 뽑기 ──
  // 성경·청년부 주머니를 따로 둡니다. 둘 다 다 쓰면 다시 섞고, 한쪽이 4번 넘게 이어지지 않게
  function draw(s, list, bags){
    const KINDS = ["bible","youth"];
    const refill = kind => {
      const fresh = shuffle(s, list.filter(m => m.kind === kind));
      if(fresh[fresh.length - 1].id === s.lastId) fresh.unshift(fresh.pop());
      bags[kind] = fresh;
    };
    if(KINDS.every(k => !bags[k] || !bags[k].length)) KINDS.forEach(refill);
    const last4 = s.kinds.slice(-4);
    const diff = bags.bible.length - bags.youth.length;
    const kind = last4.length === 4 && last4.every(k => k === last4[0]) ? (last4[0] === "bible" ? "youth" : "bible")
      : diff !== 0 ? (diff > 0 ? "bible" : "youth")
      : rand(s) < .5 ? "bible" : "youth";
    if(!bags[kind].length) refill(kind);
    const m = bags[kind].pop();
    s.kinds.push(kind);
    s.lastId = m.id;
    return m;
  }

  const isBig = round => (round + 1) % BIG_EVERY === 0;
  // round(0부터)번째 연속 미션의 필요량 합계
  function endlessTotal(round){
    if(isBig(round)){
      const k = (round + 1) / BIG_EVERY - 1;
      return Math.round(BIG_BASE + BIG_STEP * k);
    }
    return round < EARLY.length ? EARLY[round] : Math.floor(EARLY[EARLY.length - 1] + (round - EARLY.length + 1) * SLOPE);
  }

  function endlessMission(s){
    const big = isBig(s.round);
    const m = deal(s, big ? draw(s, BIGS, s.bigBags) : draw(s, MISSIONS, s.bags), endlessTotal(s.round), big);
    if(!big){
      m.gold = s.round >= 2 && rand(s) < GOLD_RATE;
      if(s.ears > 0){ s.ears--; m.known = true; }
    }
    return m;
  }

  // opts.endless면 연속 미션 도전, 없으면 다섯 미션
  function create(seed, mine, opts){
    const s = {seed: Math.abs(Math.floor(seed || 0)) % 2147483646 + 1, mine: POWERS[mine] ? mine : null, endless: !!(opts && opts.endless)};
    for(let i = 0; i < 8; i++) rand(s); // 작은 seed도 고르게 섞이도록
    Object.assign(s, {round: 0, picked: [], resting: [], sent: [], redraws: 1, phase: "pick", total: 0, met: []});
    if(s.endless){
      Object.assign(s, {lamps: LAMPS, streak: 0, kinds: [], bags: {}, bigBags: {}, lastId: "", boost: {}, found: [], ears: 0, lunch: false, gifts: [], last: null});
      s.missions = [];
      s.missions.push(endlessMission(s));
    } else {
      // 성경 장면과 청년부 생활을 2개씩, 나머지 하나는 아무 쪽
      const all = shuffle(s, MISSIONS);
      const chosen = ["bible","youth"].reduce((out, kind) => out.concat(all.filter(m => m.kind === kind).slice(0, 2)), []);
      chosen.push(all.find(m => !chosen.includes(m)));
      s.missions = shuffle(s, chosen).map((m, round) => deal(s, m, TOTALS[round]));
    }
    s.hand = shuffle(s, IDS).slice(0, HAND);
    if(s.mine && !s.hand.includes(s.mine)) s.hand[0] = s.mine;
    return s;
  }
  const current = s => s.missions[s.round];

  // 카드 고르기 · 빼기
  function toggle(s, id){
    if(s.phase !== "pick" || !s.hand.includes(id)) return [];
    if(s.picked.includes(id)){
      s.picked = s.picked.filter(x => x !== id);
      return [{type: "unpick", id}];
    }
    if(s.picked.length >= TEAM) return [{type: "full", id}];
    s.picked.push(id);
    const out = [{type: "pick", id}];
    if(s.endless && pairsIn(s.picked).some(p => p.a === id || p.b === id)) out.push({type: "pair"});
    if(isCord(s.picked)) out.push({type: "cord"});
    return out;
  }

  // 다시 모이기: 처음 한 번(연속 도전은 선물로 더). 지금 손에 없던 사람을 먼저 데려옵니다.
  function reshuffle(s){
    if(s.phase !== "pick" || s.redraws < 1) return [];
    const keep = s.mine && !s.resting.includes(s.mine) ? [s.mine] : [];
    const pool = IDS.filter(id => !s.resting.includes(id) && !keep.includes(id));
    const fresh = shuffle(s, pool.filter(id => !s.hand.includes(id)));
    const old = shuffle(s, pool.filter(id => s.hand.includes(id)));
    s.hand = keep.concat(fresh, old).slice(0, HAND);
    s.picked = [];
    s.redraws--;
    return [{type: "redraw"}];
  }

  function depart(s){
    if(s.phase !== "pick" || s.picked.length !== TEAM) return [];
    const m = current(s), picks = s.picked.slice(), opts = optsOf(s), boost = opts && opts.boost;
    const need = m.surprises.reduce(withSurprise, m.need);
    const before = tally(picks, m.need, s.mine, opts), after = tally(picks, need, s.mine, opts);
    const stars = starsFor(after.short);
    // 가장 빛난 사람과 능력(돌발 능력을 먼저 봄)
    const extras = m.surprises.map(id => surpriseById(id).ability);
    let best = {id: picks[0], ability: extras[0], value: 0};
    extras.concat(Object.keys(m.need)).forEach(a => picks.forEach(id => {
      const value = powers(id, s.mine, boost)[a] || 0;
      if(value > best.value) best = {id, ability: a, value};
    }));
    const missing = Object.keys(need).map(a => [a, need[a] - after.have[a]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const out = picks.map(id => ({type: "add", id, powers: powers(id, s.mine, boost)}));
    let found = 0;
    after.pairs.forEach(p => {
      const index = PAIRS.indexOf(p), fresh = !s.found.includes(index);
      if(fresh){ s.found.push(index); found++; }
      out.push({type: "pair", index, ability: p.ability, fresh});
    });
    if(after.cord) out.push({type: "cord"});
    let grown = m.need;
    m.surprises.forEach(id => {
      grown = withSurprise(grown, id);
      out.push({type: "surprise", id, ability: surpriseById(id).ability, need: grown});
    });
    const result = {type: "result", stars, gain: stars, short: after.short, before: before.have, have: after.have, need,
      hero: best.id, ability: best.ability, lack: missing.length ? missing[0][0] : null};
    if(s.endless){
      // 등불과 연속 수는 황금 배수를 빼고 본 별로 셉니다
      Object.assign(result, {found, lamp: 0, full: false, gold: m.gold});
      result.gain = stars * (m.gold ? 2 : 1) + found;
      if(stars <= 1){ s.lamps--; result.lamp = -1; }
      s.streak = stars === 3 ? s.streak + 1 : 0;
      if(s.streak === STREAK){
        s.streak = 0;
        if(s.lamps < LAMPS){ s.lamps++; result.lamp = 1; }
        else { result.full = true; result.gain += FULL_BONUS; }
      }
      s.last = {stars, hero: best.id};
    }
    out.push(result);
    s.total += result.gain;
    s.sent = picks;
    picks.forEach(id => { if(!s.met.includes(id)) s.met.push(id); });
    s.phase = "result";
    return out;
  }

  // 지금 쓸모 있는 선물 가운데 무작위 3개
  function offer(s){
    const keys = ["lunch","ears"];
    if((s.boost[s.last.hero] || 0) < MAX_BOOST) keys.push("practice");
    keys.push("redraw");
    if(s.lamps < LAMPS) keys.push("lamp");
    return shuffle(s, keys).slice(0, 3);
  }

  // 다음 미션: 보낸 세 사람은 한 번 쉬고, 손을 다시 6장으로
  function advance(s){
    s.round++;
    s.resting = s.endless && s.lunch ? [] : s.sent;
    s.lunch = false;
    s.sent = [];
    s.picked = [];
    s.phase = "pick";
    if(s.endless) s.missions.push(endlessMission(s));
    const stay = s.hand.filter(id => !s.resting.includes(id));
    const come = [];
    if(s.mine && !s.resting.includes(s.mine) && !stay.includes(s.mine)) come.push(s.mine);
    const pool = shuffle(s, IDS.filter(id => !s.resting.includes(id) && !stay.includes(id) && !come.includes(id)));
    while(stay.length + come.length < HAND) come.push(pool.shift());
    // 남은 카드는 제자리, 빈자리만 새 카드
    let i = 0;
    s.hand = s.hand.map(id => s.resting.includes(id) ? come[i++] : id);
    // 아무도 안 쉬어 빈자리가 없을 때도 내 결은 손에
    if(s.mine && !s.resting.includes(s.mine) && !s.hand.includes(s.mine)) s.hand[0] = s.mine;
    return [{type: "mission", arrived: come}];
  }

  function next(s){
    if(s.phase !== "result") return [];
    if(s.endless ? s.lamps <= 0 : s.round >= ROUNDS - 1){
      s.phase = "done";
      return [{type: "end", total: s.total}];
    }
    if(s.endless && current(s).big && s.last.stars >= 2){
      s.gifts = offer(s);
      s.phase = "gift";
      return [{type: "gift", gifts: s.gifts.slice()}];
    }
    return advance(s);
  }

  // 선물 고르기. 고르면 바로 다음 미션
  function gift(s, key){
    if(s.phase !== "gift" || !s.gifts.includes(key)) return [];
    if(key === "lunch") s.lunch = true;
    else if(key === "ears") s.ears += EARS;
    else if(key === "practice") s.boost[s.last.hero] = (s.boost[s.last.hero] || 0) + 1;
    else if(key === "redraw") s.redraws++;
    else if(key === "lamp") s.lamps = Math.min(LAMPS, s.lamps + 1);
    s.gifts = [];
    return advance(s);
  }

  const TITLES = [[13, "환상의 드림팀"], [10, "든든한 동역 팀"], [7, "손발이 척척 맞아 가는 팀"], [0, "함께라서 따뜻한 새싹 팀"]];
  const title = total => TITLES.find(t => total >= t[0])[1];
  const ENDLESS_TITLES = [[55, "전설의 드림팀"], [35, "환상의 드림팀"], [20, "든든한 동역 팀"], [10, "손발이 척척 맞아 가는 팀"], [0, "함께라서 따뜻한 새싹 팀"]];
  const endlessTitle = total => ENDLESS_TITLES.find(t => total >= t[0])[1];

  const api = {create, toggle, reshuffle, depart, next, gift, current, powers, tally, starsFor, withSurprise, isCord, pairsIn, group, title, endlessTitle,
    endlessTotal, surpriseById, ABILITIES, IDS, POWERS, MISSIONS, BIGS, PAIRS, SURPRISES, TOTALS, ENDLESS_TITLES, HAND, TEAM, ROUNDS, LAMPS, BIG_EVERY};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TeamGame = api;
})(this);
