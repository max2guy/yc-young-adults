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
    mission("snack", "youth", "🍱", "시험 기간 응원 간식", "중고생들이 문제집에 묻혔어요. 당 충전이 시급해요!", {lead:2, serve:2, craft:1}, "간식 상자에 환호성이 터졌어요.")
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
    surprise("boxes", "serve", "📦", "짐이 늘었대요", "짐 폭탄 도착! 같이 날라요")
  ];
  const surpriseById = id => SURPRISES.find(x => x.id === id);

  const group = mbti => Math.floor(IDS.indexOf(mbti) / 4);

  // 인물의 실제 능력. 내 결이면 가장 높은 능력 +1
  function powers(mbti, mine){
    const out = Object.assign({}, POWERS[mbti]);
    if(mbti === mine) out[Object.keys(out).reduce((a, b) => out[b] > out[a] ? b : a)]++;
    return out;
  }
  const isCord = picks => picks.length === TEAM && new Set(picks.map(group)).size === TEAM;

  // 필요량(need)에 대해 고른 사람들이 채우는 양. 세 겹 줄이면 필요한 능력마다 +1
  function tally(picks, need, mine){
    const cord = isCord(picks), have = {};
    let short = 0;
    const list = picks.map(id => powers(id, mine));
    Object.keys(need).forEach(a => {
      have[a] = list.reduce((sum, p) => sum + (p[a] || 0), 0) + (cord ? 1 : 0);
      short += Math.max(0, need[a] - have[a]);
    });
    return {have, short, cord};
  }
  const starsFor = short => short === 0 ? 3 : short <= 2 ? 2 : short <= 4 ? 1 : 0;
  function withSurprise(need, id){
    const out = Object.assign({}, need), a = surpriseById(id).ability;
    out[a] = (out[a] || 0) + 2;
    return out;
  }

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

  function create(seed, mine){
    const s = {seed: Math.abs(Math.floor(seed || 0)) % 2147483646 + 1, mine: POWERS[mine] ? mine : null};
    for(let i = 0; i < 8; i++) rand(s); // 작은 seed도 고르게 섞이도록
    // 성경 장면과 청년부 생활을 2개씩, 나머지 하나는 아무 쪽
    const all = shuffle(s, MISSIONS);
    const chosen = ["bible","youth"].reduce((out, kind) => out.concat(all.filter(m => m.kind === kind).slice(0, 2)), []);
    chosen.push(all.find(m => !chosen.includes(m)));
    s.missions = shuffle(s, chosen).map((m, round) => {
      const rumors = shuffle(s, SURPRISES);
      const first = rumors[0], second = rumors.find(x => x.ability !== first.ability);
      return {id: m.id, icon: m.icon, title: m.title, text: m.text, win: m.win, need: split(m.ratio, TOTALS[round]),
        rumors: [first.id, second.id], surprise: rand(s) < .5 ? first.id : second.id};
    });
    s.hand = shuffle(s, IDS).slice(0, HAND);
    if(s.mine && !s.hand.includes(s.mine)) s.hand[0] = s.mine;
    Object.assign(s, {round: 0, picked: [], resting: [], sent: [], shuffled: false, phase: "pick", total: 0, met: []});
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
    if(isCord(s.picked)) out.push({type: "cord"});
    return out;
  }

  // 다시 모이기: 한 판에 한 번. 지금 손에 없던 사람을 먼저 데려옵니다.
  function reshuffle(s){
    if(s.phase !== "pick" || s.shuffled) return [];
    const keep = s.mine && !s.resting.includes(s.mine) ? [s.mine] : [];
    const pool = IDS.filter(id => !s.resting.includes(id) && !keep.includes(id));
    const fresh = shuffle(s, pool.filter(id => !s.hand.includes(id)));
    const old = shuffle(s, pool.filter(id => s.hand.includes(id)));
    s.hand = keep.concat(fresh, old).slice(0, HAND);
    s.picked = [];
    s.shuffled = true;
    return [{type: "redraw"}];
  }

  function depart(s){
    if(s.phase !== "pick" || s.picked.length !== TEAM) return [];
    const m = current(s), picks = s.picked.slice(), extra = surpriseById(m.surprise);
    const need = withSurprise(m.need, m.surprise);
    const before = tally(picks, m.need, s.mine), after = tally(picks, need, s.mine);
    const stars = starsFor(after.short);
    // 가장 빛난 사람과 능력(돌발 능력을 먼저 봄)
    let best = {id: picks[0], ability: extra.ability, value: 0};
    [extra.ability].concat(Object.keys(m.need)).forEach(a => picks.forEach(id => {
      const value = powers(id, s.mine)[a] || 0;
      if(value > best.value) best = {id, ability: a, value};
    }));
    const missing = Object.keys(need).map(a => [a, need[a] - after.have[a]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const out = picks.map(id => ({type: "add", id, powers: powers(id, s.mine)}));
    if(after.cord) out.push({type: "cord"});
    out.push({type: "surprise", id: extra.id, ability: extra.ability, need});
    out.push({type: "result", stars, short: after.short, before: before.have, have: after.have, need,
      hero: best.id, ability: best.ability, lack: missing.length ? missing[0][0] : null});
    s.total += stars;
    s.sent = picks;
    picks.forEach(id => { if(!s.met.includes(id)) s.met.push(id); });
    s.phase = "result";
    return out;
  }

  // 다음 미션: 보낸 세 사람은 한 번 쉬고, 손을 다시 6장으로
  function next(s){
    if(s.phase !== "result") return [];
    if(s.round >= ROUNDS - 1){
      s.phase = "done";
      return [{type: "end", total: s.total}];
    }
    s.round++;
    s.resting = s.sent;
    s.sent = [];
    s.picked = [];
    s.phase = "pick";
    const stay = s.hand.filter(id => !s.resting.includes(id));
    const come = [];
    if(s.mine && !s.resting.includes(s.mine) && !stay.includes(s.mine)) come.push(s.mine);
    const pool = shuffle(s, IDS.filter(id => !s.resting.includes(id) && !stay.includes(id) && !come.includes(id)));
    while(stay.length + come.length < HAND) come.push(pool.shift());
    // 남은 카드는 제자리, 빈자리만 새 카드
    let i = 0;
    s.hand = s.hand.map(id => s.resting.includes(id) ? come[i++] : id);
    return [{type: "mission", arrived: come}];
  }

  const TITLES = [[13, "환상의 드림팀"], [10, "든든한 동역 팀"], [7, "손발이 척척 맞아 가는 팀"], [0, "함께라서 따뜻한 새싹 팀"]];
  const title = total => TITLES.find(t => total >= t[0])[1];

  const api = {create, toggle, reshuffle, depart, next, current, powers, tally, starsFor, withSurprise, isCord, group, title, surpriseById,
    ABILITIES, IDS, POWERS, MISSIONS, SURPRISES, TOTALS, HAND, TEAM, ROUNDS};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TeamGame = api;
})(this);
