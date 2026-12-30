// 열두 달 케이크: 게임 계산만 담당합니다(화면은 cake-ui.js).
// 좌표 폭은 W=360, 층의 위치는 가운데(cx)와 너비(w)로 씁니다.
// 같은 seed면 같은 움직임이 나와, 검사할 수 있습니다.
(function(root){
  const W = 360, MAX_WIDTH = 220, MIN_CARRY = 132, CANDLES = 12;
  const LOCK = .28, CANDLE_LOCK = .6, IDLE = 5;
  const PERFECT_RATE = .04, PERFECT_MIN = 5;
  const RECOVER_BASE = 3, RECOVER_STEP = 2; // 딱 맞음: 회복 = 기본 + 연속 수 × 단계
  const BIRTH_RECOVER = 20;                   // 생일 달 층(겹치기만 하면)
  const HEAD_START = {11: 10, 12: 28};        // 생일 층이 맨 끝이라 덕을 못 보는 달은 여유 크림을 갖고 시작
  const MIN_PERIOD = .92, YEAR_SPEED = .18;

  // 달별 움직임: T 한 번 오가는 시간(초), A 오가는 폭(한쪽)
  const MOVES = [
    {kind:"line",  T:1.60, A:112}, // 1월 천천히
    {kind:"line",  T:1.48, A:116}, // 2월
    {kind:"wind",  T:1.52, A:108}, // 3월 봄바람
    {kind:"soft",  T:1.64, A:116}, // 4월 부드러운 흔들림
    {kind:"line",  T:1.36, A:118}, // 5월
    {kind:"rain",  T:1.40, A:114}, // 6월
    {kind:"wave",  T:1.48, A:116}, // 7월 파도
    {kind:"line",  T:1.05, A:80},  // 8월 좁고 빠르게
    {kind:"soft",  T:1.48, A:116}, // 9월
    {kind:"pause", T:1.52, A:116}, // 10월 가운데서 머뭇
    {kind:"leaf",  T:1.44, A:114}, // 11월
    {kind:"line",  T:1.25, A:118}  // 12월
  ];
  // 곡선이 -1~1을 넘는 정도(화면 안에 가두는 데 씁니다)
  const REACH = {line:1, soft:1, pause:1, wind:1.14, rain:1.04, wave:1, leaf:1.05};

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function random(seed){
    let a = seed >>> 0;
    return function(){
      a = a + 0x6D2B79F5 >>> 0;
      let t = Math.imul(a ^ a >>> 15, a | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const triangle = p => { const f = p - Math.floor(p); return f < .5 ? -1 + 4 * f : 3 - 4 * f; };
  const TAU = Math.PI * 2;
  const CURVES = {
    line:  p => triangle(p),
    soft:  p => -Math.cos(TAU * p),
    pause: p => { const s = triangle(p); return s * (.45 + .55 * s * s); },
    wind:  (p, t, phi) => triangle(p) + .14 * Math.pow(Math.max(0, Math.sin(TAU * t / 1.7 + phi)), 6),
    rain:  p => triangle(p) + .04 * Math.sin(TAU * 3 * p),
    wave:  (p, t, phi) => triangle(p + .06 * Math.sin(TAU * 2 * p + phi)),
    leaf:  p => -Math.cos(TAU * p) + .05 * Math.sin(TAU * 2.5 * p)
  };

  // 움직이는 층의 가운데 위치: 시간의 이어지는 함수
  function xAt(motion, t){
    return motion.m + motion.dir * motion.A * CURVES[motion.kind](t / motion.T, t, motion.phi);
  }

  function makeMotion(s){
    const move = MOVES[s.month - 1], top = s.layers[s.layers.length - 1] || s.plate;
    const faster = 1 + YEAR_SPEED * (s.year - 1);
    const T = Math.max(MIN_PERIOD, move.T / faster);
    const m = clamp(top.cx, 140, W - 140);
    const limit = (Math.min(m, W - m) - 4) / REACH[move.kind];
    // 주기가 하한에 걸리면 남은 빠르기는 폭으로 냅니다.
    let A = move.A * faster * T / move.T;
    A = Math.min(limit, Math.max(A, Math.abs(top.cx - m) + 24));
    return {kind: move.kind, m, A, T, dir: s.month % 2 ? 1 : -1, phi: s.rand() * TAU};
  }

  function nextLayer(s){
    s.month = s.layers.length + 1;
    s.motion = makeMotion(s);
    s.t = 0;
    s.lock = LOCK;
    s.x = xAt(s.motion, 0);
  }

  // options: birth(0은 없음), year, width와 이어받는 score·perfects·cream·combo
  function create(seed, options){
    const o = options || {};
    const width = clamp(o.width === undefined ? MAX_WIDTH : o.width, MIN_CARRY, MAX_WIDTH);
    const s = {
      rand: random(seed), birth: o.birth || 0, year: o.year || 1,
      score: o.score || 0, perfects: o.perfects || 0, cream: o.cream === undefined ? HEAD_START[o.birth] || 0 : o.cream, combo: o.combo || 0,
      width, plate: {cx: W / 2, w: width}, layers: [],
      phase: "play", candles: 0, idle: 0, month: 1, t: 0, lock: 0, x: 0, motion: null
    };
    nextLayer(s);
    return s;
  }

  function step(s, dt){
    const events = [];
    if(s.phase === "play"){
      s.t += dt;
      s.lock = Math.max(0, s.lock - dt);
      s.x = xAt(s.motion, s.t);
    } else if(s.phase === "candles"){
      s.lock = Math.max(0, s.lock - dt);
      s.idle += dt;
      if(s.idle >= IDLE) blow(s, s.candles, events);
    }
    return events;
  }

  function blow(s, count, events){
    const n = Math.min(count, s.candles);
    s.candles -= n;
    s.idle = 0;
    events.push({type: "blow", count: n, left: s.candles});
    if(s.candles <= 0){
      s.phase = "done";
      events.push({type: "done"});
    }
  }

  // 화면을 톡: 놀이 중에는 층을 놓고, 촛불 때는 초를 붑니다.
  function drop(s){
    const events = [];
    if(s.lock > 0) return events;
    if(s.phase === "candles"){ blow(s, 2 + Math.floor(s.rand() * 2), events); return events; }
    if(s.phase !== "play") return events;

    const top = s.layers[s.layers.length - 1] || s.plate;
    const w = s.width, month = s.month, dx = s.x - top.cx, off = Math.abs(dx);
    const overlap = Math.min(s.x + w / 2, top.cx + top.w / 2) - Math.max(s.x - w / 2, top.cx - top.w / 2);
    const perfect = off <= Math.max(PERFECT_MIN, w * PERFECT_RATE);
    if(!perfect && overlap <= 0){
      s.phase = "over";
      s.combo = 0;
      events.push({type: "miss", cx: s.x, w, month});
      return events;
    }

    let width, cx, piece = null, saved = 0, recover = 0;
    if(perfect){
      s.combo++;
      s.perfects++;
      width = top.w;
      cx = top.cx;
      recover = RECOVER_BASE + RECOVER_STEP * Math.min(5, s.combo);
    } else {
      s.combo = 0;
      const side = dx > 0 ? 1 : -1;
      let left = Math.max(s.x - w / 2, top.cx - top.w / 2), right = Math.min(s.x + w / 2, top.cx + top.w / 2);
      const lost = w - (right - left);
      saved = Math.min(s.cream, lost); // 여유 크림만큼 덜 잘립니다.
      s.cream -= saved;
      if(side > 0) right += saved; else left -= saved;
      width = right - left;
      cx = (left + right) / 2;
      const cut = lost - saved;
      if(cut > .01) piece = {cx: side > 0 ? right + cut / 2 : left - cut / 2, w: cut, side, month};
    }

    const birth = month === s.birth;
    if(birth) recover = perfect ? MAX_WIDTH : BIRTH_RECOVER;
    let grown = width + recover;
    if(grown > MAX_WIDTH){
      // 생일 달에 남는 회복량은 여유 크림으로 둡니다(처음 너비를 넘는 만큼).
      if(birth) s.cream += perfect ? Math.max(0, BIRTH_RECOVER - (MAX_WIDTH - width)) : grown - MAX_WIDTH;
      grown = MAX_WIDTH;
    }
    const gained = grown - width;
    width = grown;
    cx = clamp(cx, width / 2, W - width / 2);

    let points = 10 + 10 * width / MAX_WIDTH + (perfect ? 20 * Math.min(5, s.combo) : 0);
    points = Math.round(points * (1 + .5 * (s.year - 1)) * (birth ? 3 : 1));
    s.score += points;
    s.width = width;
    const layer = {month, cx, w: width, perfect, birth};
    s.layers.push(layer);

    events.push({type: "place", layer, from: s.x, points});
    if(piece) events.push({type: "cut", piece});
    if(saved > 0) events.push({type: "cream", amount: saved});
    if(perfect) events.push({type: "perfect", combo: s.combo, gained});
    if(birth) events.push({type: "birth", gained, full: width >= MAX_WIDTH});

    if(s.layers.length === 12){
      s.phase = "candles";
      s.candles = CANDLES;
      s.idle = 0;
      s.lock = CANDLE_LOCK;
      events.push({type: "complete"});
    } else nextLayer(s);
    return events;
  }

  // 다음 해: 점수·딱 횟수·연속·여유 크림은 잇고, 너비는 최소 60%로 회복합니다.
  function nextYear(s, seed){
    return create(seed, {birth: s.birth, year: s.year + 1, width: s.width, score: s.score, perfects: s.perfects, cream: s.cream, combo: s.combo});
  }

  const api = {create, step, drop, nextYear, xAt, MOVES, W, MAX_WIDTH, MIN_CARRY, CANDLES, IDLE, LOCK};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CakeGame = api;
})(this);
