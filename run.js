// 혈맹 런 — 게임 계산만 담당합니다(화면은 run-ui.js).
// 좌표: x는 화면 왼쪽부터, y는 땅에서 위로 올라간 높이입니다.
// 같은 seed면 코스·속도 변화가 똑같이 만들어져, 검사할 수 있습니다.
(function(root){
  const W = 360, H = 360, RUNNER_X = 58, RUNNER_W = 40, STAND = 46, SLIDE = 24;
  const GRAVITY = 1900, JUMP = 620, DOUBLE = 540;
  const BLOODS = ["A형", "B형", "O형", "AB형"];
  const MAX_HEARTS = 3, TOP_SPEED = 420;

  // 물건 종류별 크기
  const SIZE = {own:[24,28], other:[24,28], rock:[30,32], thorn:[28,66], bar:[40,300], bird:[34,24], roller:[34,34],
    fire:[50,24], pit:[62,8], cloud:[42,28], fall:[30,32], bible:[30,34], armor:[34,34]};
  const HARM = ["other","rock","thorn","bar","bird","roller","fire","pit","cloud","fall"];
  // rush: 스크롤보다 빨리 다가오는 배수. x에는 "내 앞에 도착하는 순서"를 적습니다.
  const item = (type, x, y, rush) => ({type, x, y: y || 0, w: SIZE[type][0], h: SIZE[type][1], rush: rush || 1});
  const row = (type, x, y, n, gap) => Array.from({length:n}, (_, i) => item(type, x + i * (gap || 34), y));
  const arc = (type, x) => [[0,20],[32,66],[66,96],[100,66],[132,20]].map(([dx, y]) => item(type, x + dx, y));
  const wave = x => Array.from({length:8}, (_, i) => item("own", x + i * 34, [8,44,78,44][i % 4]));

  // 코스 조각. 코스 전체를 피해 없이 지날 수 있는지 탐색으로 확인합니다.
  const PATTERNS = [
    () => row("own", 0, 8, 6),
    () => [...arc("own", 0), item("rock", 70)],
    () => [...arc("own", 0), item("rock", 70), ...row("own", 180, 8, 3)],
    () => [item("bar", 60, 32), ...row("own", 20, 0, 5, 32)],
    () => [...arc("own", 0), item("other", 70, 4)],
    () => [...row("own", 20, 92, 4), ...row("other", 30, 4, 2, 40)],       // 위가 내 피: 점프!
    () => [...row("own", 0, 4, 5), ...row("other", 10, 108, 3, 44)],        // 아래가 내 피: 뛰지 마!
    () => [item("thorn", 70), ...row("own", 42, 118, 3, 32)],               // 높은 가시: 두 번 점프
    () => [item("rock", 30), item("rock", 280), ...arc("own", 115)],
    () => [...row("own", 0, 8, 3), item("other", 120, 4), ...row("own", 180, 8, 3)],
    () => [item("bar", 40, 32), item("bar", 92, 32), ...row("own", 40, 0, 3, 40), item("rock", 300)],
    () => [...wave(0)],
    () => [item("bird", 90, 30, 1.35), ...row("own", 40, 0, 4)],            // 까마귀: 숙여!
    () => [item("bird", 100, 94, 1.35), ...row("own", 20, 4, 6)],           // 높은 까마귀: 뛰지 마!
    () => [...arc("own", 0), item("roller", 70, 0, 1.35)],                  // 굴러오는 바위
    () => [...arc("own", 0), item("fire", 60)],
    () => [...arc("own", 0), item("pit", 54)],
    () => [item("pit", 40), item("pit", 250), ...row("own", 135, 40, 3)],
    () => [item("cloud", 100, 60), ...row("own", 20, 4, 6)],
    () => [...arc("own", 40), item("fall", 110)],                           // 하늘에서 떨어지는 돌
    () => [item("fire", 40), item("bar", 260, 32), ...row("own", 250, 0, 3, 32)],
    () => [item("bird", 60, 30, 1.35), item("rock", 270), ...arc("own", 205)],
    () => [item("roller", 60, 0, 1.3), item("roller", 290, 0, 1.3), ...row("own", 150, 8, 3)],
    () => [item("fall", 60), item("fall", 270), ...arc("own", 110)]
  ];

  // 속도 구간: 보통 → 질주 → 보통 → 느림 → …
  const SECTIONS = [["normal",1], ["fast",1.42], ["normal",1], ["slow",.66]];

  // 상태 안의 seed로 만드는 난수(복사하면 같은 흐름)
  function rand(s){
    s.seed = (s.seed * 48271) % 2147483647;
    return (s.seed - 1) / 2147483646;
  }

  function create(blood, seed){
    return {
      blood, seed: Math.floor(seed || Math.random() * 2147483000) % 2147483646 + 1,
      t: 0, dist: 0, speed: 190, mult: 1, section: 0, sectionLeft: 9, y: 0, vy: 0, jumps: 0, sliding: false,
      hearts: 3, energy: 100, safe: 0, armor: 0, drops: 0, objects: [], nextX: 300, chunk: 0, recent: [],
      over: false, reason: "", noSpawn: false, fixed: 0
    };
  }
  const score = s => Math.floor(s.dist / 20) + s.drops * 5;
  const section = s => SECTIONS[s.section % SECTIONS.length][0];

  // 움직이는 것들의 높이는 화면 위치로만 정해집니다(속도가 달라도 같은 모양).
  function move(o){
    if(o.type === "cloud") o.y = 62 + 44 * Math.sin(o.x / 55);
    if(o.type === "fall") o.y = Math.max(0, Math.min(250, (o.x - 185) * 1.5));
  }

  function add(s, list, offset){
    const others = BLOODS.filter(b => b !== s.blood);
    list.forEach(o => {
      o.x = RUNNER_X + (o.x + offset - RUNNER_X) * o.rush;
      if(o.type === "own") o.blood = s.blood;
      if(o.type === "other") o.blood = others[Math.floor(rand(s) * others.length)];
      move(o);
      s.objects.push(o);
    });
  }

  function spawn(s){
    while(!s.noSpawn && s.nextX < W + 260){
      s.chunk++;
      let index = s.chunk === 1 ? 0 : s.chunk === 2 ? 1 : 0;
      if(s.chunk > 2){
        // 최근에 나온 조각은 다시 뽑지 않음
        do { index = Math.floor(rand(s) * PATTERNS.length); } while(s.recent.includes(index));
      }
      s.recent = s.recent.concat(index).slice(-5);
      const list = PATTERNS[index]();
      const width = Math.max(...list.map(o => o.x + o.w));
      add(s, list, s.nextX);
      s.nextX += width;
      // 조각 사이 간격은 가장 빠를 때도 내려설 수 있게
      const gap = 190 + Math.floor(rand(s) * 70);
      if(s.chunk % 20 === 12 && s.hearts < MAX_HEARTS) add(s, [item("bible", 0, 40 + Math.floor(rand(s) * 3) * 30)], s.nextX + gap / 2);
      if(s.chunk % 33 === 25) add(s, [item("armor", 0, 80)], s.nextX + gap / 2);
      s.nextX += gap;
    }
  }

  const overlap = (a, b, pad) => a.x < b.x + b.w - pad && a.x + a.w - pad > b.x && a.y < b.y + b.h - pad && a.y + a.h - pad > b.y;

  // input: {jump: 이번에 눌렀는지, slide: 누르고 있는지}
  function step(s, dt, input){
    const out = [];
    if(s.over) return out;
    s.t += dt;
    s.sectionLeft -= dt;
    if(s.sectionLeft <= 0){
      s.section++;
      const kind = section(s);
      s.sectionLeft = kind === "normal" ? 6 + rand(s) * 3 : 4.5 + rand(s) * 2;
      out.push({type: "section", kind});
    }
    s.mult += (SECTIONS[s.section % SECTIONS.length][1] - s.mult) * Math.min(1, dt * 1.6); // 서서히 바뀜
    s.speed = s.fixed || Math.min(TOP_SPEED, Math.min(320, 195 + s.t * 2.2) * s.mult);
    const dx = s.speed * dt;
    s.dist += dx;
    s.safe = Math.max(0, s.safe - dt);
    s.armor = Math.max(0, s.armor - dt);

    if(input.jump && s.jumps < 2){
      s.vy = s.jumps === 0 ? JUMP : DOUBLE;
      s.jumps++;
      out.push({type: "jump", double: s.jumps === 2});
    }
    if(s.y > 0 || s.vy > 0){
      s.vy -= GRAVITY * dt * (input.slide && s.vy <= 0 ? 2 : 1); // 공중에서 슬라이드를 누르면 빨리 내려옴
      s.y += s.vy * dt;
      if(s.y <= 0){ s.y = 0; s.vy = 0; s.jumps = 0; }
    }
    s.sliding = !!input.slide && s.y === 0;

    const me = {x: RUNNER_X, y: s.y, w: RUNNER_W, h: s.sliding ? SLIDE : STAND};
    const center = RUNNER_X + RUNNER_W / 2;
    const left = [];
    for(const o of s.objects){
      o.x -= dx * o.rush;
      move(o);
      if(o.x + o.w < -20) continue;
      const harmful = HARM.includes(o.type);
      // 먹는 것은 넉넉하게, 부딪히는 것은 너그럽게
      const touch = o.type === "pit" ? s.y <= 2 && center > o.x + 9 && center < o.x + o.w - 9
        : overlap(me, o, harmful ? 7 : -4);
      if(!o.gone && touch){
        if(o.type === "own"){
          o.gone = true; s.drops++; s.energy = Math.min(100, s.energy + 4.5);
          out.push({type: "drop", x: o.x, y: o.y});
        } else if(o.type === "bible"){
          // 성경책: 생명 회복(최대 3개)
          const full = s.hearts >= MAX_HEARTS;
          o.gone = true; s.hearts = Math.min(MAX_HEARTS, s.hearts + 1);
          out.push({type: "bible", x: o.x, y: o.y, full});
        } else if(o.type === "armor"){
          o.gone = true; s.armor = 6;
          out.push({type: "armor", x: o.x, y: o.y});
        } else if(s.armor > 0){
          if(o.type !== "pit"){ o.gone = true; out.push({type: "smash", x: o.x, y: o.y}); }
        } else if(s.safe === 0){
          if(o.type === "other") o.gone = true;
          s.hearts--; s.safe = 1.3;
          out.push({type: o.type === "other" ? "wrong" : "hit", what: o.type, x: o.x, y: o.y, blood: o.blood});
        }
      }
      if(!o.gone) left.push(o);
    }
    s.objects = left;
    s.nextX -= dx;
    spawn(s);

    s.energy = Math.max(0, s.energy - (7 + Math.min(s.t, 120) / 20) * dt);
    if(s.hearts <= 0 || s.energy <= 0){
      s.over = true;
      s.reason = s.hearts <= 0 ? "life" : "energy";
      out.push({type: "over"});
    }
    return out;
  }

  const api = {create, step, score, section, PATTERNS, BLOODS, HARM, W, H, RUNNER_X, RUNNER_W, STAND, SLIDE};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BloodRun = api;
})(this);
