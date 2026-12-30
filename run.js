// 혈맹 런 — 게임 계산만 담당합니다(화면은 run-ui.js).
// 좌표: x는 화면 왼쪽부터, y는 땅에서 위로 올라간 높이입니다.
(function(root){
  const W = 360, H = 360, RUNNER_X = 58, RUNNER_W = 40, STAND = 46, SLIDE = 24;
  const GRAVITY = 1900, JUMP = 620, DOUBLE = 540;
  const BLOODS = ["A형", "B형", "O형", "AB형"];
  const MAX_HEARTS = 5;

  // 물건 종류별 크기
  const SIZE = {own:[24,28], other:[24,28], rock:[30,32], thorn:[28,66], bar:[40,300], bible:[30,34], armor:[34,34]};
  const item = (type, x, y) => ({type, x, y: y || 0, w: SIZE[type][0], h: SIZE[type][1]});
  const row = (type, x, y, n, gap) => Array.from({length:n}, (_, i) => item(type, x + i * (gap || 34), y));
  const arc = (type, x) => [[0,20],[32,66],[66,96],[100,66],[132,20]].map(([dx, y]) => item(type, x + dx, y));

  // 코스 조각. 모두 피할 수 있는 모양인지 test로 확인합니다.
  const PATTERNS = [
    () => row("own", 0, 8, 6),
    () => [...arc("own", 0), item("rock", 70)],
    () => [...arc("own", 0), item("rock", 70), ...row("own", 180, 8, 3)],
    () => [item("bar", 60, 32), ...row("own", 20, 0, 5, 32)],
    () => [...arc("own", 0), item("other", 70, 4)],
    () => [...row("own", 20, 92, 4), ...row("other", 30, 4, 2, 40)],       // 위가 내 피: 점프!
    () => [...row("own", 0, 4, 5), ...row("other", 10, 108, 3, 44)],        // 아래가 내 피: 뛰지 마!
    () => [item("thorn", 70), ...row("own", 42, 118, 3, 32)],               // 높은 가시: 두 번 점프
    () => [item("rock", 30), item("rock", 250), ...arc("own", 100)],
    () => [...row("own", 0, 8, 3), item("other", 120, 4), ...row("own", 180, 8, 3)],
    () => [item("bar", 40, 32), item("bar", 92, 32), ...row("own", 40, 0, 3, 40), item("rock", 280)],
    () => [...arc("own", 0), item("other", 72, 4), ...arc("own", 190), item("rock", 260)]
  ];

  function create(blood, rng){
    return {
      blood, rng: rng || Math.random, t: 0, dist: 0, speed: 190, y: 0, vy: 0, jumps: 0, sliding: false,
      hearts: 3, energy: 100, safe: 0, armor: 0, drops: 0, objects: [], nextX: 300, chunk: 0, over: false, reason: "", noSpawn: false
    };
  }
  const score = s => Math.floor(s.dist / 20) + s.drops * 5;

  function add(s, list, offset){
    const others = BLOODS.filter(b => b !== s.blood);
    list.forEach(o => {
      o.x += offset;
      if(o.type === "own") o.blood = s.blood;
      if(o.type === "other") o.blood = others[Math.floor(s.rng() * others.length)];
      s.objects.push(o);
    });
  }

  function spawn(s){
    while(!s.noSpawn && s.nextX < W + 260){
      s.chunk++;
      // 처음 두 조각은 연습: 내 피 줄, 그다음 바위
      const index = s.chunk === 1 ? 0 : s.chunk === 2 ? 1 : Math.floor(s.rng() * PATTERNS.length);
      const list = PATTERNS[index]();
      const width = Math.max(...list.map(o => o.x + o.w));
      add(s, list, s.nextX);
      s.nextX += width;
      const gap = 70 + s.speed * .5;
      // 가끔 조각 사이에 보너스
      if(s.chunk % 7 === 4) add(s, [item("bible", 0, 40 + Math.floor(s.rng() * 3) * 30)], s.nextX + gap / 2); // 높이는 셋 중 하나
      if(s.chunk % 13 === 8) add(s, [item("armor", 0, 80)], s.nextX + gap / 2);
      s.nextX += gap;
    }
  }

  const overlap = (a, b, pad) => a.x < b.x + b.w - pad && a.x + a.w - pad > b.x && a.y < b.y + b.h - pad && a.y + a.h - pad > b.y;

  // input: {jump: 이번에 눌렀는지, slide: 누르고 있는지}
  function step(s, dt, input){
    const out = [];
    if(s.over) return out;
    s.t += dt;
    s.speed = Math.min(360, 190 + s.t * 2.6);
    const move = s.speed * dt;
    s.dist += move;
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
    const left = [];
    for(const o of s.objects){
      o.x -= move;
      if(o.x + o.w < -20) continue;
      const harmful = o.type === "rock" || o.type === "thorn" || o.type === "bar" || o.type === "other";
      // 먹는 것은 넉넉하게, 부딪히는 것은 너그럽게
      if(!o.gone && overlap(me, o, harmful ? 7 : -4)){
        if(o.type === "own"){
          o.gone = true; s.drops++; s.energy = Math.min(100, s.energy + 4.5);
          out.push({type: "drop", x: o.x, y: o.y});
        } else if(o.type === "bible"){
          // 성경책: 생명 회복·추가(최대 5개)
          const full = s.hearts >= MAX_HEARTS;
          o.gone = true; s.hearts = Math.min(MAX_HEARTS, s.hearts + 1);
          out.push({type: "bible", x: o.x, y: o.y, full});
        } else if(o.type === "armor"){
          o.gone = true; s.armor = 6;
          out.push({type: "armor", x: o.x, y: o.y});
        } else if(s.armor > 0){
          o.gone = true;
          out.push({type: "smash", x: o.x, y: o.y});
        } else if(s.safe === 0){
          if(o.type === "other") o.gone = true;
          s.hearts--; s.safe = 1.3;
          out.push({type: o.type === "other" ? "wrong" : "hit", x: o.x, y: o.y, blood: o.blood});
        }
      }
      if(!o.gone) left.push(o);
    }
    s.objects = left;
    s.nextX -= move;
    spawn(s);

    s.energy = Math.max(0, s.energy - (7 + s.t / 20) * dt);
    if(s.hearts <= 0 || s.energy <= 0){
      s.over = true;
      s.reason = s.hearts <= 0 ? "life" : "energy";
      out.push({type: "over"});
    }
    return out;
  }

  const api = {create, step, score, PATTERNS, BLOODS, W, H, RUNNER_X, RUNNER_W, STAND, SLIDE};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BloodRun = api;
})(this);
