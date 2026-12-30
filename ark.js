// 노아의 방주 — 게임 계산만 담당합니다(화면은 ark-ui.js).
// 좌표: 방주 안쪽 왼쪽 위가 (0,0), y는 아래로 갈수록 커집니다. 동물은 0(쥐)~11(돼지) 숫자로만 다룹니다.
// 같은 seed와 같은 입력이면 같은 결과가 나옵니다.
(function(root){
  const W = 360, H = 470, DECK = 90, DROP_Y = 48, DT = 1 / 120;
  const TOP = 11, SPECIAL = -1, SPECIAL_R = 18;
  // 15에서 95까지. 고른 간격과 비율 간격을 6:4로 섞었습니다.
  const RADII = Array.from({length: 12}, (_, i) => Math.round((6 * (15 + 80 * i / 11) + 4 * 15 * Math.pow(95 / 15, i / 11))) / 10);
  const GRAVITY = 900, BOUNCE = .1, FRICTION = .35, ITERATIONS = 8, FIXES = 6, SLOP = .3;
  const COOL = .45, COMBO_TIME = .9, GROW = .16;
  const SPECIAL_EVERY = 15, DOVE_EVERY = 20;
  const PIG_BONUS = 500, PAIR_BONUS = 1000;
  const OVER_LIMIT = 2;

  // 떨어지는 범위 [가장 작은 단계, 가장 큰 단계]: 지금까지 만든 최고 단계를 따라 올라갑니다.
  // 판 길이를 맞추는 주된 조절 수단입니다.
  const DROPS = [
    [0,3], [0,3], [0,3],                       // 최고 0~2
    [0,4], [0,4], [0,4], [0,4], [0,4], [0,4],  // 3~8
    [1,4], [1,4], [1,4]                        // 9~11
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
      memory: new Map()
    };
    rand(s); rand(s); // 작은 seed끼리 첫 값이 비슷해지지 않게
    s.cur = roll(s);
    s.next = roll(s);
    return s;
  }

  function makeBall(s, tier, x, y){
    const r = radius(tier);
    const b = {id: ++s.ids, tier, x, y, vx: 0, vy: 0, a: 0, w: 0, r, full: r, grow: 0, age: 0, touched: false, over: 0, dead: false};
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

  function drop(s, x){
    if(s.over || s.cool > 0) return [];
    const tier = s.cur, at = clampX(tier, Number.isFinite(x) ? x : W / 2);
    const b = makeBall(s, tier, at, Math.max(DROP_Y, radius(tier)));
    b.vy = 60;
    s.cur = s.next;
    if(s.owed > 0){ s.owed--; s.next = SPECIAL; }
    else s.next = roll(s);
    s.cool = COOL;
    return [{type: "drop", tier, x: at}];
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
    const multi = Math.max(1, Math.min(3, s.combo));
    let gain = points(tier) * multi * (mine ? 3 : 1);
    if(tier === TOP) gain += PIG_BONUS;
    s.score += gain;
    s.maxTier = Math.max(s.maxTier, tier);
    out.push({type, tier, x: b.x, y: b.y, r: radius(tier), points: gain, combo: s.combo, mine, id: b.id});
    if(tier === TOP){
      s.rainbows++;
      out.push({type: "rainbow", x: b.x, y: b.y, pair: false});
    }
  }

  function counted(s, out){
    s.pairs++;
    s.merges++;
    if(s.merges % SPECIAL_EVERY === 0){
      if(s.next === SPECIAL) s.owed++;
      else s.next = SPECIAL;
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
    s.combo = s.comboLeft > 0 ? s.combo + 1 : 1;
    s.comboLeft = COMBO_TIME;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    if(a.tier === TOP){
      // 돼지 둘이 만나면 둘 다 방주에 타고 또 무지개
      const gain = PAIR_BONUS * Math.min(3, s.combo);
      s.score += gain;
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
    if(b.tier === TOP){
      const gain = points(TOP);
      s.score += gain;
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
        const dx = b.x - a.x, dy = b.y - a.y, reach = a.r + b.r + .6;
        if(dx * dx + dy * dy > reach * reach) continue;
        if(a.tier === SPECIAL) boost(s, a, b, out);
        else if(b.tier === SPECIAL) boost(s, b, a, out);
        else merge(s, a, b, out);
      }
    }
    if(s.balls.some(b => b.dead)) s.balls = s.balls.filter(b => !b.dead);
  }

  // 시간은 DT(1/120초)씩만 흐릅니다.
  function step(s){
    const out = [];
    if(s.over) return out;
    s.t += DT;
    s.cool = Math.max(0, s.cool - DT);
    s.comboLeft = Math.max(0, s.comboLeft - DT);
    if(s.comboLeft === 0) s.combo = 0;

    for(const b of s.balls){
      b.age += DT;
      if(b.r < b.full) b.r = Math.min(b.full, b.r + b.grow * DT);
      else if(b.r > b.full) b.r = b.full;
      b.vy += GRAVITY * DT;
      b.vx *= .998;
      b.vy *= .999;
      b.w *= .98;
    }
    solve(s, contacts(s));
    for(const b of s.balls){
      const v2 = b.vx * b.vx + b.vy * b.vy;
      if(b.touched && v2 < 400){ b.vx *= .85; b.vy *= .85; b.w *= .8; } // 거의 멈춘 것은 재웁니다.
      else if(v2 > 1440000){ const k = 1200 / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.a += b.w * DT;
      walls(b);
    }
    separate(s);
    touch(s, out);

    // 갑판선 위에 걸친 채 2초가 이어지면 끝. 막 떨어뜨려 지나가는 것은 세지 않습니다.
    let danger = 0;
    for(const b of s.balls){
      if(b.tier !== SPECIAL && b.touched && b.age > .5 && b.y - b.r < DECK){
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
    create, step, drop, dove, radius, clampX, points};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArkGame = api;
})(this);
