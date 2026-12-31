// 노아의 방주 — 게임 계산만 담당합니다(화면은 ark-ui.js).
// 좌표: 방주 안쪽 왼쪽 위가 (0,0), y는 아래로 갈수록 커집니다. 동물은 0(쥐)~11(돼지) 숫자로만 다룹니다.
// 같은 seed와 같은 입력이면 같은 결과가 나옵니다.
(function(root){
  const W = 360, H = 470, DECK = 90, DROP_Y = 48, DT = 1 / 120;
  const TOP = 11, SPECIAL = -1, SPECIAL_R = 18;
  // 15에서 95까지. 고른 간격과 비율 간격을 6:4로 섞었습니다.
  const RADII = Array.from({length: 12}, (_, i) => Math.round((6 * (15 + 80 * i / 11) + 4 * 15 * Math.pow(95 / 15, i / 11))) / 10);
  const GRAVITY = 900, BOUNCE = .1, FRICTION = .35, ITERATIONS = 8, FIXES = 6, SLOP = .3;
  const COOL = .45, COMBO_TIME = 1.1, COMBO_MAX = 5, GROW = .16;
  const SPECIAL_EVERY = 15, DOVE_EVERY = 20;
  const PIG_BONUS = 500, PAIR_BONUS = 1000;
  const OVER_LIMIT = 2;
  // 40일의 항해: 하루 = 한 번 떨어뜨리기
  const RAIN_DAYS = 40, ARARAT_DAY = 150, STAGE_POINTS = [0, 500, 1500], DOVE_FULL = 200, SHAKE_FULL = 300;
  // 날씨
  const FIRST_WEATHER = [11, 3], GAP_WEATHER = [11, 5]; // [가장 이른 날, 폭]
  const POOLS = [["wave", "sun"], ["wave", "wind", "sun"], ["wind", "sun"]];
  const WAVE_WARN = 1.5, WAVE_TIME = 5, WAVE_FORCE = .28;
  const WIND_DROPS = 5, WIND_FORCE = 200, SUN_DROPS = 6;
  // 흔들기와 탑승 명단, 잠꾸러기
  const SHAKE_TIME = 1.2, SHAKE_FORCE = .8, SHAKE_RATE = 3.5, SHAKE_HOP = 150, SHAKE_START = 1, SHAKE_MAX = 2;
  const CALM_AFTER = 1;
  const WANT_POINTS = 60, WANT_FULL = 200, WANT_TOP = 10;
  const SLEEP_RATE = [0, .07, .12], WAKE_GAP = 24;

  // 떨어지는 범위 [가장 작은 단계, 가장 큰 단계]: 지금까지 만든 최고 단계를 따라 올라갑니다.
  // 판 길이를 맞추는 주된 조절 수단입니다.
  const DROPS = [
    [0,3], [0,3], [0,3],                       // 최고 0~2
    [0,4], [0,4], [0,4], [0,4], [0,4], [0,4],  // 3~8
    [0,4], [0,4], [1,4]                        // 9~11
  ];


  const radius = tier => tier === SPECIAL ? SPECIAL_R : RADII[tier];
  const points = tier => (tier + 1) * (tier + 2) / 2;

  function rand(s){
    s.seed = (s.seed * 48271) % 2147483647;
    return (s.seed - 1) / 2147483646;
  }
  // 범위 안에서 작은 것이 조금 더 자주 나옵니다.
  function roll(s){
    const [lo, hi] = DROPS[s.maxTier];
    let total = 0;
    for(let t = lo; t <= hi; t++) total += hi - t + 2;
    let n = rand(s) * total;
    for(let t = lo; t < hi; t++){
      n -= hi - t + 2;
      if(n < 0) return t;
    }
    return hi;
  }

  // mine: 내 띠(0~11), 고르지 않으면 -1
  function create(seed, mine){
    const s = {
      seed: Math.floor(Math.abs(seed || 1)) % 2147483646 + 1,
      mine: mine >= 0 && mine <= TOP ? mine : -1,
      t: 0, balls: [], ids: 0, cur: 0, next: 0, cool: 0, score: 0, maxTier: 0, pairs: 0, rainbows: 0,
      merges: 0, owed: 0, dove: 0, doveCount: 0, combo: 0, comboLeft: 0, danger: 0, over: false,
      day: 0, stage: 0, weather: null, due: 0, past: [], shakes: SHAKE_START, shaking: 0, shakeDir: 1, calm: 0,
      want: null, boards: 0, curSleep: false, nextSleep: false,
      memory: new Map()
    };
    rand(s); rand(s); // 작은 seed끼리 첫 값이 비슷해지지 않게
    s.cur = roll(s);
    s.next = roll(s);
    s.due = pick(s, FIRST_WEATHER);
    s.want = wanted(s, -1);
    return s;
  }
  const pick = (s, [from, span]) => from + Math.floor(rand(s) * span);

  // 탑승 명단: 지금까지의 최고 단계 근처에서, 바로 앞 것과 다르게
  function wanted(s, before){
    const lo = Math.max(2, s.maxTier - 2, DROPS[s.maxTier][0] + 1), hi = Math.min(WANT_TOP, Math.max(3, s.maxTier));
    const list = [];
    for(let t = lo; t <= hi; t++) if(t !== before) list.push(t);
    const tier = list.length ? list[Math.floor(rand(s) * list.length)] : hi;
    return {tier, need: tier <= 5 ? 2 : 1, got: 0};
  }

  // 햇살이 비치는 동안은 얻는 점수가 2배
  function award(s, gain){
    if(s.weather && s.weather.kind === "sun") gain *= 2;
    s.score += gain;
    return gain;
  }

  function makeBall(s, tier, x, y){
    const r = radius(tier);
    const b = {id: ++s.ids, tier, x, y, vx: 0, vy: 0, a: 0, w: 0, r, full: r, grow: 0, age: 0, touched: false, over: 0, dead: false, asleep: false, wind: 0};
    weigh(b);
    s.balls.push(b);
    return b;
  }
  // 큰 동물이 작은 동물을 짓누르지 않게 무게 차이를 반지름^1.3 정도로 완만하게 둡니다.
  function weigh(b){
    b.im = 1 / Math.pow(b.full, 1.3);
    b.ii = 2 * b.im / (b.full * b.full);
  }

  const clampX = (tier, x) => Math.max(radius(tier), Math.min(W - radius(tier), x));

  const sky = (s, kind, phase, dir) => ({type: "weather", kind, phase, dir});
  function endWeather(s, out){
    const w = s.weather;
    if(!w) return;
    s.weather = null;
    s.due = s.day + pick(s, GAP_WEATHER);
    if(w.kind === "wave") s.calm = CALM_AFTER;
    out.push(sky(s, w.kind, "end", w.dir));
  }
  function startWeather(s, out){
    const [a, b] = s.past;
    // 같은 사건은 연달아 나오지 않습니다. 비 구간의 파도만 두 번까지.
    const list = POOLS[s.stage].filter(k => k !== a || (s.stage === 0 && k === "wave" && b !== "wave"));
    const kind = list[Math.floor(rand(s) * list.length)], dir = rand(s) < .5 ? -1 : 1;
    s.past = [kind, a];
    s.weather = {kind, dir, t: 0, on: kind !== "wave", left: kind === "wind" ? WIND_DROPS : kind === "sun" ? SUN_DROPS : 0};
    out.push(sky(s, kind, kind === "wave" ? "warn" : "start", dir));
  }

  // 구간이 바뀌면 선물
  function voyage(s, out){
    const stage = s.day >= ARARAT_DAY ? 2 : s.day >= RAIN_DAYS ? 1 : 0;
    if(stage === s.stage) return;
    s.stage = stage;
    let gain = STAGE_POINTS[stage];
    if(stage === 1){
      if(s.dove < 1){ s.dove = 1; s.doveCount = 0; }
      else gain += DOVE_FULL;
    } else {
      if(s.shakes < SHAKE_MAX) s.shakes++;
      else gain += SHAKE_FULL;
      if(s.weather && s.weather.kind === "wave") endWeather(s, out); // 배가 땅에 닿으면 파도는 끝
    }
    s.score += gain;
    out.push({type: "stage", stage, points: gain});
  }

  function drop(s, x){
    if(s.over || s.cool > 0) return [];
    const out = [], tier = s.cur, at = clampX(tier, Number.isFinite(x) ? x : W / 2);
    const b = makeBall(s, tier, at, Math.max(DROP_Y, radius(tier)));
    b.vy = 60;
    b.asleep = s.curSleep;
    out.push({type: "drop", tier, x: at, asleep: b.asleep});
    s.day++;
    // 햇살은 여섯 번째 동물까지 다 비춘 뒤, 다음 떨어뜨리기에서 끝납니다.
    if(s.weather && s.weather.kind === "sun" && s.weather.left === 0) endWeather(s, out);
    voyage(s, out);
    const w = s.weather;
    if(w && w.left > 0){
      w.left--;
      if(w.kind === "wind"){ b.wind = w.dir; if(w.left === 0) endWeather(s, out); }
    } else if(!w && s.day >= s.due) startWeather(s, out);
    s.cur = s.next;
    s.curSleep = s.nextSleep;
    if(s.owed > 0){ s.owed--; s.next = SPECIAL; }
    else s.next = roll(s);
    s.nextSleep = s.next !== SPECIAL && !s.curSleep && s.stage > 0 && rand(s) < SLEEP_RATE[s.stage];
    s.cool = COOL;
    return out;
  }

  const waving = s => !!s.weather && s.weather.kind === "wave";
  const canShake = s => !s.over && s.shakes > 0 && s.shaking <= 0 && !waving(s);

  function wake(b, out){
    if(!b.asleep) return;
    b.asleep = false;
    out.push({type: "wake", x: b.x, y: b.y, tier: b.tier});
  }

  // 흔들기: 살짝 튀어 오른 뒤 좌우로 빠르게 흔듭니다.
  function shake(s){
    if(!canShake(s)) return [];
    s.shakes--;
    s.shaking = SHAKE_TIME;
    s.shakeDir = rand(s) < .5 ? -1 : 1;
    const out = [{type: "shake"}];
    for(const b of s.balls){
      if(b.touched) b.vy -= SHAKE_HOP;
      wake(b, out);
    }
    return out;
  }

  // 가장 작은 단계의 동물이 모두 선실로 들어갑니다.
  function dove(s){
    if(s.over || s.dove < 1) return [];
    let low = TOP + 1;
    s.balls.forEach(b => { if(b.tier !== SPECIAL && b.tier < low) low = b.tier; });
    if(low > TOP) return [];
    const removed = [];
    s.balls = s.balls.filter(b => {
      if(b.tier !== low){ b.over = 0; return true; }
      removed.push({x: b.x, y: b.y, r: b.r, tier: b.tier});
      return false;
    });
    s.dove--;
    s.danger = 0;
    return [{type: "dove", tier: low, removed}];
  }

  // 새로 태어나는 곳은 모두 여기를 지납니다(점수·내 띠·최고 단계·무지개).
  function born(s, b, tier, out, type){
    const mine = s.mine >= 0 && (s.mine === 0 ? tier === 1 && type === "merge" : tier === s.mine);
    const multi = Math.max(1, Math.min(COMBO_MAX, s.combo));
    let gain = points(tier) * multi * (mine ? 3 : 1);
    if(tier === TOP) gain += PIG_BONUS;
    gain = award(s, gain);
    s.maxTier = Math.max(s.maxTier, tier);
    out.push({type, tier, x: b.x, y: b.y, r: radius(tier), points: gain, combo: s.combo, mine, id: b.id});
    if(tier === TOP){
      s.rainbows++;
      out.push({type: "rainbow", x: b.x, y: b.y, pair: false});
    }
    boarding(s, tier, out);
  }

  // 명단의 동물이 태어나면 세고, 다 채우면 흔들기를 하나 줍니다.
  function boarding(s, tier, out){
    const want = s.want;
    if(tier !== want.tier || ++want.got < want.need) return;
    let gain = award(s, WANT_POINTS * (tier + 1) * want.need);
    const tool = s.shakes < SHAKE_MAX;
    if(tool) s.shakes++;
    else { s.score += WANT_FULL; gain += WANT_FULL; }
    s.boards++;
    out.push({type: "boarded", tier, points: gain, tool, count: want.need});
    s.want = wanted(s, tier);
  }

  function counted(s, out){
    s.pairs++;
    s.merges++;
    if(s.merges % SPECIAL_EVERY === 0){
      if(s.next === SPECIAL) s.owed++;
      else { s.next = SPECIAL; s.nextSleep = false; }
      out.push({type: "special"});
    }
    if(s.dove < 1 && ++s.doveCount >= DOVE_EVERY){
      s.doveCount = 0;
      s.dove = 1;
      out.push({type: "doveReady"});
    }
  }

  function merge(s, a, b, out){
    a.dead = b.dead = true;
    // 가까이에서 합치면 잠꾸러기가 깨어납니다.
    for(const c of s.balls){
      if(c.asleep && [a, b].some(m => Math.hypot(c.x - m.x, c.y - m.y) - c.r - m.r <= WAKE_GAP)) wake(c, out);
    }
    s.combo = s.comboLeft > 0 ? s.combo + 1 : 1;
    s.comboLeft = COMBO_TIME;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    if(a.tier === TOP){
      // 돼지 둘이 만나면 둘 다 방주에 타고 또 무지개
      const gain = award(s, PAIR_BONUS * Math.min(COMBO_MAX, s.combo));
      s.rainbows++;
      out.push({type: "rainbow", x, y, pair: true, points: gain});
    } else {
      const tier = a.tier + 1, r = radius(tier);
      const n = makeBall(s, tier, Math.max(r, Math.min(W - r, x)), Math.min(H - r, y));
      n.vx = (a.vx + b.vx) / 2;
      n.vy = (a.vy + b.vy) / 2;
      n.r = Math.max(a.r, b.r); // 천천히 부풀어야 옆 동물이 튀지 않습니다.
      n.grow = (n.full - n.r) / GROW;
      n.touched = true;
      n.over = Math.max(a.over, b.over);
      born(s, n, tier, out, "merge");
    }
    counted(s, out);
  }

  // 내 띠 공: 처음 닿은 동물 하나를 한 단계 올리고 사라집니다.
  function boost(s, gold, b, out){
    gold.dead = true;
    wake(b, out);
    if(b.tier === TOP){
      const gain = award(s, points(TOP));
      out.push({type: "boost", tier: TOP, x: b.x, y: b.y, r: b.r, points: gain, combo: 0, mine: false, id: b.id, from: gold.id});
      return;
    }
    const old = b.r;
    b.tier++;
    b.full = radius(b.tier);
    b.grow = (b.full - old) / GROW;
    weigh(b);
    born(s, b, b.tier, out, "boost");
  }

  // ── 물리 ──
  function contacts(s){
    const list = [], balls = s.balls, n = balls.length;
    const add = (a, b, nx, ny, key) => list.push({a, b, nx, ny, key, jn: 0, jt: 0, bounce: 0});
    for(let i = 0; i < n; i++){
      const a = balls[i];
      if(a.y + a.r >= H - .5){ add(a, null, 0, 1, a.id * 4 + 1); a.touched = true; }
      if(a.x - a.r <= .5) add(a, null, -1, 0, a.id * 4 + 2);
      if(a.x + a.r >= W - .5) add(a, null, 1, 0, a.id * 4 + 3);
      for(let j = i + 1; j < n; j++){
        const b = balls[j], dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r + .6, d2 = dx * dx + dy * dy;
        if(d2 > reach * reach) continue;
        const d = Math.sqrt(d2) || .001;
        add(a, b, d2 ? dx / d : 0, d2 ? dy / d : 1, a.id * 1048576 + b.id * 4);
        a.touched = b.touched = true;
      }
    }
    return list;
  }

  // 접촉면에서의 상대 속도 → 임펄스
  function impulse(c, px, py){
    const a = c.a, b = c.b;
    a.vx -= px * a.im; a.vy -= py * a.im;
    if(b){ b.vx += px * b.im; b.vy += py * b.im; }
  }
  function spin(c, jt){
    const a = c.a, b = c.b;
    a.w -= jt * a.r * a.ii;
    if(b) b.w -= jt * b.r * b.ii;
  }

  function solve(s, list){
    const memory = s.memory;
    for(const c of list){
      const a = c.a, b = c.b, vn = ((b ? b.vx : 0) - a.vx) * c.nx + ((b ? b.vy : 0) - a.vy) * c.ny;
      if(vn < -60) c.bounce = -BOUNCE * vn;
      // 지난 걸음의 힘을 이어받으면 쌓인 더미가 떨리지 않습니다.
      const past = memory.get(c.key);
      if(past){
        c.jn = past.jn;
        c.jt = past.jt;
        impulse(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
        spin(c, c.jt);
      }
    }
    for(let k = 0; k < ITERATIONS; k++){
      for(const c of list){
        const a = c.a, b = c.b, nx = c.nx, ny = c.ny, tx = -ny, ty = nx;
        const im = a.im + (b ? b.im : 0);
        let rx = (b ? b.vx : 0) - a.vx, ry = (b ? b.vy : 0) - a.vy;
        const jn = Math.max(0, c.jn + (c.bounce - (rx * nx + ry * ny)) / im);
        impulse(c, nx * (jn - c.jn), ny * (jn - c.jn));
        c.jn = jn;
        rx = (b ? b.vx : 0) - a.vx;
        ry = (b ? b.vy : 0) - a.vy;
        const vt = rx * tx + ry * ty - a.w * a.r - (b ? b.w * b.r : 0);
        const kt = im + a.r * a.r * a.ii + (b ? b.r * b.r * b.ii : 0);
        const max = FRICTION * c.jn;
        const jt = Math.max(-max, Math.min(max, c.jt - vt / kt));
        impulse(c, tx * (jt - c.jt), ty * (jt - c.jt));
        spin(c, jt - c.jt);
        c.jt = jt;
      }
    }
    memory.clear();
    for(const c of list) memory.set(c.key, c);
  }

  function walls(b){
    if(b.x < b.r){ b.x = b.r; if(b.vx < 0) b.vx = 0; }
    if(b.x > W - b.r){ b.x = W - b.r; if(b.vx > 0) b.vx = 0; }
    if(b.y > H - b.r){ b.y = H - b.r; if(b.vy > 0) b.vy = 0; }
  }

  // 겹친 만큼 자리만 살짝 밀어냅니다(속도에는 더하지 않음).
  function separate(s){
    const balls = s.balls, n = balls.length, near = [];
    for(let i = 0; i < n; i++){
      const a = balls[i];
      for(let j = i + 1; j < n; j++){
        const b = balls[j];
        if(Math.abs(b.x - a.x) < a.r + b.r + 4 && Math.abs(b.y - a.y) < a.r + b.r + 4) near.push(a, b);
      }
    }
    for(let k = 0; k < FIXES; k++){
      for(let i = 0; i < near.length; i += 2){
        const a = near[i], b = near[i + 1], dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r, d2 = dx * dx + dy * dy;
        if(d2 >= reach * reach) continue;
        const d = Math.sqrt(d2) || .001, over = reach - d - SLOP;
        if(over <= 0) continue;
        const push = Math.min(over * .35, 2) / (a.im + b.im), nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1;
        a.x -= nx * push * a.im; a.y -= ny * push * a.im;
        b.x += nx * push * b.im; b.y += ny * push * b.im;
      }
      for(const b of balls) walls(b);
    }
  }

  // 같은 동물끼리(또는 내 띠 공과) 닿았는지 확인합니다. 한 걸음에 한 공은 한 번만.
  function touch(s, out){
    const balls = s.balls, n = balls.length;
    for(let i = 0; i < n; i++){
      const a = balls[i];
      for(let j = i + 1; j < n && !a.dead; j++){
        const b = balls[j];
        if(b.dead || (a.tier !== b.tier && a.tier !== SPECIAL && b.tier !== SPECIAL)) continue;
        if(a.tier === SPECIAL && b.tier === SPECIAL) continue;
        if(a.tier === b.tier && (a.asleep || b.asleep)) continue; // 자는 동안은 안 합쳐집니다.
        const dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r + .6;
        if(dx * dx + dy * dy > reach * reach) continue;
        if(a.tier === SPECIAL) boost(s, a, b, out);
        else if(b.tier === SPECIAL) boost(s, b, a, out);
        else merge(s, a, b, out);
      }
    }
    if(s.balls.some(b => b.dead)) s.balls = s.balls.filter(b => !b.dead);
  }

  // 떨어지는 공 한 걸음의 속도(step과 path가 같이 씁니다)
  function fall(b, ax){
    if(b.wind && !b.touched) ax += b.wind * WIND_FORCE;
    b.vx += ax * DT;
    b.vy += GRAVITY * DT;
    b.vx *= .998;
    b.vy *= .999;
  }

  // 지금 든 동물을 x에서 떨어뜨리면 처음 닿기까지 가는 길. [[x, y], ...]
  function path(s, x){
    const r = radius(s.cur), w = s.weather;
    const b = {x: clampX(s.cur, x), y: Math.max(DROP_Y, r), vx: 0, vy: 60, r, wind: w && w.kind === "wind" && w.left > 0 ? w.dir : 0, touched: false};
    const list = [[b.x, b.y]];
    let t = w && w.kind === "wave" ? w.t : null; // 파도 중에는 길도 같이 밀립니다.
    const hits = () => b.y + r >= H - .5 || s.balls.some(o => {
      const dx = o.x - b.x, dy = o.y - b.y, reach = o.r + r + .6;
      return dx * dx + dy * dy <= reach * reach;
    });
    for(let i = 1; i < 600 && !hits(); i++){
      fall(b, t === null ? 0 : swell(w.dir, t += DT));
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      walls(b);
      if(i % 6 === 0) list.push([b.x, b.y]);
    }
    // 겹친 마지막 자리는 실제(separate)처럼 상대의 바깥으로 밀어냅니다.
    const im = 1 / Math.pow(r, 1.3);
    for(const o of s.balls){
      const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || .001, over = o.r + r - d - SLOP;
      if(over <= 0) continue;
      const push = over * im / (im + o.im);
      b.x += dx / d * push; b.y += dy / d * push;
    }
    walls(b);
    list.push([b.x, b.y]);
    return list;
  }

  // 파도의 가로 가속도(왼 → 오른 → 왼). t는 사건이 시작된 뒤의 초
  const swell = (dir, t) => t < WAVE_WARN || t >= WAVE_WARN + WAVE_TIME ? 0 : dir * WAVE_FORCE * GRAVITY * Math.sin(Math.PI * 3 * (t - WAVE_WARN) / WAVE_TIME);

  // 파도·흔들기의 시간이 흐르고 가로 가속도를 돌려줍니다.
  function tides(s, out){
    let ax = 0;
    s.calm = Math.max(0, s.calm - DT);
    const w = s.weather;
    if(w && w.kind === "wave"){
      w.t += DT;
      if(!w.on && w.t >= WAVE_WARN){ w.on = true; out.push(sky(s, "wave", "start", w.dir)); }
      ax += swell(w.dir, w.t);
      if(w.t >= WAVE_WARN + WAVE_TIME) endWeather(s, out);
    }
    if(s.shaking > 0){
      ax += s.shakeDir * SHAKE_FORCE * GRAVITY * Math.sin(Math.PI * 2 * SHAKE_RATE * (SHAKE_TIME - s.shaking));
      s.shaking -= DT;
      if(s.shaking <= 0){ s.shaking = 0; s.calm = CALM_AFTER; }
    }
    return ax;
  }

  // 시간은 DT(1/120초)씩만 흐릅니다.
  function step(s){
    const out = [];
    if(s.over) return out;
    s.t += DT;
    s.cool = Math.max(0, s.cool - DT);
    s.comboLeft = Math.max(0, s.comboLeft - DT);
    if(s.comboLeft === 0) s.combo = 0;
    const ax = tides(s, out);
    const rough = s.shaking > 0 || (waving(s) && s.weather.on);

    for(const b of s.balls){
      b.age += DT;
      if(b.r < b.full) b.r = Math.min(b.full, b.r + b.grow * DT);
      else if(b.r > b.full) b.r = b.full;
      fall(b, ax);
      b.w *= .98;
    }
    solve(s, contacts(s));
    for(const b of s.balls){
      const v2 = b.vx * b.vx + b.vy * b.vy;
      if(b.touched && v2 < 400 && !rough){ b.vx *= .85; b.vy *= .85; b.w *= .8; } // 거의 멈춘 것은 재웁니다.
      else if(v2 > 1440000){ const k = 1200 / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.a += b.w * DT;
      walls(b);
    }
    separate(s);
    touch(s, out);

    // 갑판선 위에 걸친 채 2초가 이어지면 끝. 막 떨어뜨려 지나가는 것은 세지 않습니다.
    // 파도·흔들기 동안과 그 뒤 1초는 늘지 않습니다.
    const safe = s.shaking > 0 || waving(s) || s.calm > 0; // 파도 예고도 포함
    let danger = 0;
    for(const b of s.balls){
      if(!safe && b.tier !== SPECIAL && b.touched && b.age > .5 && b.y - b.r < DECK){
        if(b.vx * b.vx + b.vy * b.vy < 3600) b.over += DT;
      } else b.over = Math.max(0, b.over - DT * 4);
      if(b.over > danger) danger = b.over;
    }
    s.danger = danger;
    if(danger >= OVER_LIMIT){
      s.over = true;
      out.push({type: "over"});
    }
    return out;
  }

  const api = {W, H, DECK, DROP_Y, DT, TOP, SPECIAL, RADII, COOL, DOVE_EVERY, SPECIAL_EVERY, OVER_LIMIT, DROPS,
    RAIN_DAYS, ARARAT_DAY, COMBO_MAX, WAVE_WARN, WAVE_TIME, SHAKE_TIME, SHAKE_MAX,
    create, step, drop, dove, shake, canShake, path, radius, clampX, points};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArkGame = api;
})(this);
