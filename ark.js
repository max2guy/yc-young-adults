// 노아의 방주 — 게임 계산만 담당합니다(화면은 ark-ui.js).
// 좌표: 방주 안쪽 왼쪽 위가 (0,0), y는 아래로 갈수록 커집니다. 동물은 0(쥐)~11(돼지) 숫자로만 다룹니다.
// 같은 seed와 같은 입력이면 같은 결과가 나옵니다.
(function(root){
  const W = 360, H = 470, DECK = 90, DROP_Y = 48, DT = 1 / 120;
  const TOP = 11, SPECIAL = -1, BOMB = -2, SPECIAL_R = 18; // 0 미만은 동물이 아닙니다(내 띠 공, 폭탄).
  // 15에서 95까지. 고른 간격과 비율 간격을 6:4로 섞었습니다.
  const RADII = Array.from({length: 12}, (_, i) => Math.round((6 * (15 + 80 * i / 11) + 4 * 15 * Math.pow(95 / 15, i / 11))) / 10);
  const GRAVITY = 900, BOUNCE = .1, FRICTION = .35, ITERATIONS = 8, FIXES = 6, SLOP = .3;
  const COOL = .28, FALL = 420, GROW = .11, CARROT_GROW = .25;
  const COMBO_TIME = 1.6, COMBO_MAX = 8;
  const SPECIAL_EVERY = 15;
  const PIG_BONUS = 500, PAIR_BONUS = 1000;
  const OVER_LIMIT = 2;
  // 제한 시간(초). 항해 지점 [날짜, 늘어나는 초], 마지막 지점 뒤로는 MARK_EVERY일마다
  const TIME_START = 60, TIME_MAX = 99, MARKS = [[20, 10], [40, 15], [80, 15], [120, 25], [150, 30]], MARK_EVERY = 40, MARK_ADD = 15;
  const WANT_TIME = 1, CLOCK_TIME = 8, LEFTOVER = 100;
  // 40일의 항해: 하루 = 한 번 떨어뜨리기
  const RAIN_DAYS = 40, ARARAT_DAY = 150, STAGE_POINTS = [0, 300, 1000];
  // 날씨
  const FIRST_WEATHER = [11, 3], GAP_WEATHER = [12, 7]; // [가장 이른 날, 폭]
  const POOLS = [["wave", "sun"], ["wave", "wind", "sun"], ["wind", "sun"]];
  const WAVE_WARN = 1, WAVE_TIME = 4, WAVE_FORCE = .28;
  const WIND_DROPS = 5, WIND_FORCE = 430, SUN_DROPS = 6;
  // 무지개 타임과 아이템
  const FEVER_FULL = 100, FEVER_TIME = 7, FEVER_BASE = 3, FEVER_RATE = .35; // 합치기마다 (3 + 콤보) × 비율
  const ITEM_MAX = 3, ITEM_FULL = 50, COMBO_ITEM = 5;
  const ITEMS = {bomb: 26, magnet: 20, carrot: 16, dove: 14, shake: 12, clock: 6}; // 받는 무게
  const BOMB_RANGE = 70, BOMB_PUSH = 140, CARROT_MAX = 8;
  const MAGNET_TIME = 4, PULL = 700, PULL_UP = 420, PULL_SPEED = 220;
  // 날아가는 선물 [가장 이른 초, 폭]
  const FIRST_GIFT = [10, 4], GAP_GIFT = [13, 6], GIFT_TIME = 4, GIFT_Y = [138, 44];
  // 흔들기와 탑승 명단, 잠꾸러기
  const SHAKE_TIME = 1.2, SHAKE_FORCE = .8, SHAKE_RATE = 3.5, SHAKE_HOP = 150;
  const CALM_AFTER = 1;
  const WANT_POINTS = 25, WANT_TOP = 10;
  const SLEEP_RATE = [0, .07, .12], WAKE_GAP = 24;

  // 떨어지는 범위 [가장 작은 단계, 가장 큰 단계]: 지금까지 만든 최고 단계를 따라 올라갑니다.
  // 판 길이를 맞추는 주된 조절 수단입니다.
  const DROPS = [
    [0,3], [0,3], [0,3], // 최고 0~2
    [0,4], [0,4], [0,4], // 3~5
    [1,4], [1,4], [1,4], // 6~8
    [1,5], [1,5], [1,5]  // 9~11
  ];


  const radius = tier => tier < 0 ? SPECIAL_R : RADII[tier];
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
      merges: 0, owed: 0, combo: 0, comboLeft: 0, best: 0, danger: 0, over: false, why: null,
      day: 0, stage: 0, weather: null, due: 0, past: [], shaking: 0, shakeDir: 1, calm: 0,
      want: null, boards: 0, curSleep: false, nextSleep: false,
      time: TIME_START, started: false, fever: 0, feverLeft: 0, fevers: 0, magnet: 0,
      items: ["bomb"], armed: -1, lastItem: null, swapped: false, gift: null, giftIn: 0,
      memory: new Map()
    };
    rand(s); rand(s); // 작은 seed끼리 첫 값이 비슷해지지 않게
    s.cur = roll(s);
    s.next = roll(s);
    s.due = pick(s, FIRST_WEATHER);
    s.want = wanted(s, -1);
    s.giftIn = between(s, FIRST_GIFT);
    return s;
  }
  const pick = (s, [from, span]) => from + Math.floor(rand(s) * span);
  const between = (s, [from, span]) => from + rand(s) * span;

  // 탑승 명단: 지금까지의 최고 단계 근처에서, 바로 앞 것과 다르게
  function wanted(s, before){
    const lo = Math.max(2, s.maxTier - 2, DROPS[s.maxTier][0] + 1), hi = Math.min(WANT_TOP, Math.max(3, s.maxTier));
    const list = [];
    for(let t = lo; t <= hi; t++) if(t !== before) list.push(t);
    const tier = list.length ? list[Math.floor(rand(s) * list.length)] : hi;
    return {tier, need: tier <= 5 ? 2 : 1, got: 0};
  }

  // 햇살과 무지개 타임은 점수를 각각 2배로(겹치면 4배)
  function award(s, gain){
    if(s.weather && s.weather.kind === "sun") gain *= 2;
    if(s.feverLeft > 0) gain *= 2;
    s.score += gain;
    return gain;
  }

  function addTime(s, add, why, out){
    s.time = Math.min(TIME_MAX, s.time + add);
    out.push({type: "time", add, why});
  }

  // 아이템 하나 받기. 방금 받은 것과 같은 것은 나오지 않습니다. 시간은 칸에 넣지 않고 바로 늘립니다.
  function give(s, why, out){
    const keys = Object.keys(ITEMS).filter(k => k !== s.lastItem);
    let n = rand(s) * keys.reduce((sum, k) => sum + ITEMS[k], 0), key = keys[keys.length - 1];
    for(const k of keys){
      n -= ITEMS[k];
      if(n < 0){ key = k; break; }
    }
    s.lastItem = key;
    let full = false;
    if(key !== "clock"){
      if(s.items.length < ITEM_MAX) s.items.push(key);
      else { full = true; s.score += ITEM_FULL; }
    }
    out.push({type: "item", key, why, full});
    if(key === "clock") addTime(s, CLOCK_TIME, "clock", out);
    return {key, full};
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

  // after일 다음에 만나는 항해 지점
  function nextMark(after){
    let from = 0;
    for(const [day, add] of MARKS){
      if(after < day) return {day, add, from};
      from = day;
    }
    const day = from + MARK_EVERY * (Math.floor((after - from) / MARK_EVERY) + 1);
    return {day, add: MARK_ADD, from: day - MARK_EVERY};
  }

  // 항해 지점: 시간이 늘고, 40일·150일은 구간이 바뀌며 보너스도 줍니다.
  function voyage(s, out){
    const mark = nextMark(s.day - 1);
    if(mark.day !== s.day) return;
    const stage = s.day >= ARARAT_DAY ? 2 : s.day >= RAIN_DAYS ? 1 : 0;
    if(stage === s.stage){
      out.push({type: "mark", day: s.day, add: mark.add});
      addTime(s, mark.add, "mark", out);
      return;
    }
    s.stage = stage;
    if(stage === 2 && s.weather && s.weather.kind === "wave") endWeather(s, out); // 배가 땅에 닿으면 파도는 끝
    const e = {type: "stage", stage, points: STAGE_POINTS[stage], add: mark.add, key: null, full: false};
    s.score += e.points;
    out.push(e);
    addTime(s, mark.add, "stage", out);
    Object.assign(e, give(s, "stage", out));
  }

  // 지금 손에 든 것: 폭탄을 골랐으면 폭탄, 아니면 다음 차례의 동물
  const held = s => s.armed >= 0 ? BOMB : s.cur;

  function drop(s, x){
    if(s.over || s.cool > 0) return [];
    const out = [], tier = held(s), bomb = tier === BOMB, at = clampX(tier, Number.isFinite(x) ? x : W / 2);
    const b = makeBall(s, tier, at, Math.max(DROP_Y, radius(tier)));
    b.vy = FALL;
    b.asleep = !bomb && s.curSleep;
    out.push({type: "drop", tier, x: at, asleep: b.asleep});
    s.started = true;
    s.swapped = false;
    s.day++;
    // 햇살은 여섯 번째 동물까지 다 비춘 뒤, 다음 떨어뜨리기에서 끝납니다.
    if(s.weather && s.weather.kind === "sun" && s.weather.left === 0) endWeather(s, out);
    voyage(s, out);
    const w = s.weather;
    if(w && w.left > 0){
      w.left--;
      if(w.kind === "wind"){ b.wind = w.dir; if(w.left === 0) endWeather(s, out); }
    } else if(!w && s.day >= s.due && s.feverLeft <= 0) startWeather(s, out);
    s.cool = COOL;
    // 폭탄을 떨어뜨리면 들고 있던 동물은 그대로 다음 차례입니다.
    if(bomb){
      s.items.splice(s.armed, 1);
      s.armed = -1;
      return out;
    }
    s.cur = s.next;
    s.curSleep = s.nextSleep;
    if(s.owed > 0){ s.owed--; s.next = SPECIAL; }
    else s.next = roll(s);
    const sleepy = s.next !== SPECIAL && !s.curSleep && s.stage > 0 && rand(s) < SLEEP_RATE[s.stage];
    s.nextSleep = sleepy && s.feverLeft <= 0;
    return out;
  }

  // 지금 든 것과 다음 것 바꾸기(한 번 떨어뜨릴 때마다 한 번)
  function swap(s){
    if(s.over || s.swapped || s.armed >= 0) return [];
    [s.cur, s.next] = [s.next, s.cur];
    [s.curSleep, s.nextSleep] = [s.nextSleep, s.curSleep];
    s.swapped = true;
    return [{type: "swap"}];
  }

  const waving = s => !!s.weather && s.weather.kind === "wave";
  const animals = s => s.balls.filter(b => b.tier >= 0);

  function canUse(s, i){
    const key = s.items[i];
    if(s.over || !key) return false;
    if(key === "magnet") return s.magnet <= 0 && s.feverLeft <= 0;
    if(key === "carrot") return animals(s).some(b => b.tier < TOP);
    if(key === "dove") return animals(s).length > 0;
    if(key === "shake") return s.shaking <= 0 && !waving(s);
    return true;
  }

  // 아이템 칸 i를 씁니다. 폭탄은 '고르기'만 하고, 떨어뜨릴 때 칸에서 빠집니다.
  function use(s, i){
    if(!canUse(s, i)) return [];
    const key = s.items[i];
    if(key === "bomb"){
      s.armed = s.armed === i ? -1 : i;
      return [{type: "arm", on: s.armed >= 0}];
    }
    s.items.splice(i, 1);
    if(s.armed > i) s.armed--;
    const out = [{type: "use", key, slot: i}];
    if(key === "magnet") s.magnet = MAGNET_TIME;
    else if(key === "carrot") carrot(s, out);
    else if(key === "dove") dove(s, out);
    else if(key === "shake") shake(s, out);
    return out;
  }

  function wake(b, out){
    if(!b.asleep) return;
    b.asleep = false;
    out.push({type: "wake", x: b.x, y: b.y, tier: b.tier});
  }

  // 흔들기: 살짝 튀어 오른 뒤 좌우로 빠르게 흔듭니다.
  function shake(s, out){
    s.shaking = SHAKE_TIME;
    s.shakeDir = rand(s) < .5 ? -1 : 1;
    out.push({type: "shake"});
    for(const b of s.balls){
      if(b.touched) b.vy -= SHAKE_HOP;
      wake(b, out);
    }
  }

  // 가장 작은 단계의 동물이 모두 선실로 들어갑니다.
  function dove(s, out){
    const low = Math.min(...animals(s).map(b => b.tier));
    const removed = [];
    s.balls = s.balls.filter(b => {
      if(b.tier !== low){ b.over = 0; return true; }
      removed.push({x: b.x, y: b.y, r: b.r, tier: b.tier});
      return false;
    });
    s.danger = 0;
    out.push({type: "dove", tier: low, removed});
  }

  // 한 단계 키웁니다(내 띠 공, 당근).
  function upgrade(b, seconds){
    const old = b.r;
    b.tier++;
    b.full = radius(b.tier);
    b.grow = (b.full - old) / seconds;
    weigh(b);
  }

  // 당근: 가장 작은 동물들이 한 단계 자랍니다(돼지 제외). 콤보에는 넣지 않습니다.
  function carrot(s, out){
    const list = animals(s).filter(b => b.tier < TOP), low = Math.min(...list.map(b => b.tier));
    for(const b of list.filter(b => b.tier === low).slice(0, CARROT_MAX)){
      upgrade(b, CARROT_GROW);
      born(s, b, b.tier, out, "carrot");
    }
    s.calm = Math.max(s.calm, CALM_AFTER);
  }

  // 폭탄: 둘레의 동물이 선실로 피합니다(돼지는 남음). 바깥 동물은 살짝 밀립니다.
  function explode(s, bomb, out){
    bomb.dead = true;
    const removed = [];
    let gain = 0;
    for(const b of s.balls){
      if(b.dead || b.tier === BOMB) continue;
      const dx = b.x - bomb.x, dy = b.y - bomb.y, d = Math.hypot(dx, dy) || .001, gap = d - b.r;
      b.over = 0;
      if(b.tier >= 0 && b.tier < TOP && gap <= BOMB_RANGE){
        b.dead = true;
        removed.push({x: b.x, y: b.y, r: b.r, tier: b.tier});
        gain += points(b.tier);
      } else if(gap <= BOMB_RANGE * 2){
        const push = BOMB_PUSH * (1 - Math.max(0, gap - BOMB_RANGE) / BOMB_RANGE);
        b.vx += dx / d * push;
        b.vy += Math.max(-push * .5, dy / d * push);
      }
    }
    s.danger = 0;
    out.push({type: "boom", x: bomb.x, y: bomb.y, removed, points: award(s, gain)});
  }

  // 선물 잡기
  function catchGift(s){
    const g = s.gift;
    if(s.over || !g) return [];
    s.gift = null;
    const out = [{type: "gift", caught: true, x: g.x, y: g.y}];
    give(s, "gift", out);
    return out;
  }

  // 선물은 첫 떨어뜨리기부터 셉니다. 무지개 타임 중에는 새 선물을 미룹니다.
  function gifts(s, out){
    s.giftIn -= DT;
    const g = s.gift;
    if(g){
      g.t += DT;
      const part = g.t / GIFT_TIME;
      g.x = g.dir > 0 ? -20 + (W + 40) * part : W + 20 - (W + 40) * part;
      g.y = g.base + Math.sin(g.t * 4) * 8;
      if(part >= 1){ s.gift = null; out.push({type: "gift", caught: false}); }
    } else if(s.giftIn <= 0 && s.feverLeft <= 0){
      const dir = rand(s) < .5 ? -1 : 1, base = between(s, GIFT_Y);
      s.gift = {x: dir > 0 ? -20 : W + 20, y: base, base, dir, t: 0};
      s.giftIn = between(s, GAP_GIFT);
      out.push({type: "giftUp"});
    }
  }

  function startFever(s, out){
    s.feverLeft = FEVER_TIME;
    s.fever = FEVER_FULL;
    s.fevers++;
    out.push({type: "fever", phase: "start"});
    if(waving(s)) endWeather(s, out);
    s.curSleep = s.nextSleep = false;
    for(const b of s.balls) wake(b, out);
  }

  // 새로 태어나는 곳은 모두 여기를 지납니다(점수·내 띠·최고 단계·무지개).
  function born(s, b, tier, out, type){
    const mine = s.mine >= 0 && (s.mine === 0 ? tier === 1 && type === "merge" : tier === s.mine);
    const multi = type === "carrot" ? 1 : Math.max(1, Math.min(COMBO_MAX, s.combo));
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

  // 명단의 동물이 태어나면 세고, 다 채우면 시간과 아이템을 줍니다.
  function boarding(s, tier, out){
    const want = s.want;
    if(tier !== want.tier || ++want.got < want.need) return;
    const gain = award(s, WANT_POINTS * (tier + 1) * want.need);
    s.boards++;
    out.push({type: "boarded", tier, points: gain, count: want.need, add: WANT_TIME});
    addTime(s, WANT_TIME, "want", out);
    give(s, "want", out);
    s.want = wanted(s, tier);
  }

  function counted(s, out){
    s.pairs++;
    s.merges++;
    s.best = Math.max(s.best, s.combo);
    if(s.merges % SPECIAL_EVERY === 0){
      if(s.next === SPECIAL) s.owed++;
      else { s.next = SPECIAL; s.nextSleep = false; }
      out.push({type: "special"});
    }
    if(s.combo % COMBO_ITEM === 0) give(s, "combo", out);
    if(s.feverLeft <= 0){
      s.fever = Math.min(FEVER_FULL, s.fever + (FEVER_BASE + Math.min(s.combo, COMBO_MAX)) * FEVER_RATE);
      if(s.fever >= FEVER_FULL) startFever(s, out);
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
      out.push({type: "rainbow", x, y, pair: true, points: gain, combo: s.combo});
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
    upgrade(b, GROW);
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
        if(b.dead || a.tier === BOMB || b.tier === BOMB || (a.tier !== b.tier && a.tier !== SPECIAL && b.tier !== SPECIAL)) continue;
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
    const tier = held(s), r = radius(tier), w = s.weather;
    const b = {x: clampX(tier, x), y: Math.max(DROP_Y, r), vx: 0, vy: FALL, r, wind: w && w.kind === "wind" && w.left > 0 ? w.dir : 0, touched: false};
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
    if(s.magnet > 0){
      s.magnet -= DT;
      if(s.magnet <= 0){ s.magnet = 0; s.calm = CALM_AFTER; }
    }
    if(s.feverLeft > 0){
      s.feverLeft -= DT;
      if(s.feverLeft <= 0){ s.feverLeft = 0; s.fever = 0; s.calm = CALM_AFTER; out.push({type: "fever", phase: "end"}); }
    }
    return ax;
  }

  // 자석·무지개 타임: 바닥이나 더미에 닿은 깨어 있는 같은 동물끼리 가장 가까운 짝에게 끌립니다.
  // 위로 당기는 힘은 중력보다 훨씬 약해서 갑판선 위로 뜨지 않습니다.
  function pull(s){
    for(const b of s.balls) b.pulled = false;
    if(s.magnet <= 0 && s.feverLeft <= 0) return;
    const list = s.balls.filter(b => b.tier >= 0 && b.touched && !b.asleep);
    for(const a of list){
      let near = null, best = Infinity;
      for(const b of list){
        if(b === a || b.tier !== a.tier) continue;
        const d = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
        if(d < best){ best = d; near = b; }
      }
      if(!near) continue;
      const d = Math.sqrt(best) || .001, nx = (near.x - a.x) / d, ny = (near.y - a.y) / d;
      a.pulled = true;
      if(a.vx * nx + a.vy * ny < PULL_SPEED){
        a.vx += nx * PULL * DT;
        a.vy += Math.max(-PULL_UP, ny * PULL) * DT;
      }
    }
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
    pull(s);
    solve(s, contacts(s));
    for(const b of s.balls){
      const v2 = b.vx * b.vx + b.vy * b.vy;
      if(b.touched && v2 < 400 && !rough && !b.pulled){ b.vx *= .85; b.vy *= .85; b.w *= .8; } // 거의 멈춘 것은 재웁니다.
      else if(v2 > 1440000){ const k = 1200 / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.a += b.w * DT;
      walls(b);
    }
    separate(s);
    for(const b of s.balls) if(b.tier === BOMB && b.touched && !b.dead) explode(s, b, out);
    touch(s, out);
    if(s.started) gifts(s, out);

    // 갑판선 위에 걸친 채 2초가 이어지면 끝. 막 떨어뜨려 지나가는 것은 세지 않습니다.
    // 파도·흔들기·자석·무지개 타임 동안과 그 뒤 1초는 늘지 않습니다.
    const safe = s.shaking > 0 || waving(s) || s.calm > 0 || s.magnet > 0 || s.feverLeft > 0; // 파도 예고도 포함
    let danger = 0;
    for(const b of s.balls){
      if(!safe && b.tier >= 0 && b.touched && b.age > .5 && b.y - b.r < DECK){
        if(b.vx * b.vx + b.vy * b.vy < 3600) b.over += DT;
      } else b.over = Math.max(0, b.over - DT * 4);
      if(b.over > danger) danger = b.over;
    }
    s.danger = danger;
    if(danger >= OVER_LIMIT){
      s.over = true;
      s.why = "full";
      out.push({type: "over", why: "full"});
      return out;
    }
    // 제한 시간: 첫 동물을 떨어뜨린 뒤부터, 무지개 타임에는 멈춥니다.
    if(s.started && s.feverLeft <= 0){
      s.time -= DT;
      if(s.time <= 1e-9){
        s.time = 0;
        s.over = true;
        s.why = "time";
        const count = s.items.length;
        if(count){
          s.score += count * LEFTOVER;
          out.push({type: "leftover", count, points: count * LEFTOVER});
        }
        out.push({type: "over", why: "time"});
      }
    }
    return out;
  }

  const api = {W, H, DECK, DROP_Y, DT, TOP, SPECIAL, BOMB, RADII, COOL, SPECIAL_EVERY, OVER_LIMIT, DROPS,
    RAIN_DAYS, ARARAT_DAY, COMBO_MAX, COMBO_TIME, WAVE_WARN, WAVE_TIME, SHAKE_TIME,
    TIME_START, TIME_MAX, MARKS, WANT_TIME, CLOCK_TIME, FEVER_FULL, FEVER_TIME, ITEM_MAX, ITEM_FULL, ITEMS, BOMB_RANGE, MAGNET_TIME, CARROT_MAX, GIFT_TIME, LEFTOVER,
    create, step, drop, swap, use, canUse, catchGift, held, nextMark, path, radius, clampX, points};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArkGame = api;
})(this);
