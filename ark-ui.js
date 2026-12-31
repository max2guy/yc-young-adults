// 노아의 방주 화면. 계산은 ark.js, 틀은 mini.js, roster.html의 el · ZODIAC과 battle-fx.js의 MonFx를 씁니다.
// 청년 정보는 쓰지 않고, 아무것도 저장하지 않습니다.
(function(){
  const G = ArkGame, FX = MonFx;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const PASTEL = ["#E4E0F2","#FFF0C9","#FFD9B0","#FFE0EA","#CDEFD6","#DDF0AE","#F6D9BF","#E6F2FF","#F9E1A8","#FFD3CC","#D6E4FF","#FFC3D6"];
  // 말씀(개역개정)
  const BOARD = "“하나님이 노아에게 명하신 대로 암수 둘씩 노아에게 나아와 방주로 들어갔으며” (창 7:9)";
  const BOW = "“내가 내 무지개를 구름 속에 두었나니 이것이 나와 세상 사이의 언약의 증거니라” (창 9:13)";
  // 구간이 바뀔 때의 알림 [제목, 말씀]
  const STAGES = [null,
    ["☀️ 40일째, 비가 그쳤어요!", "“깊음의 샘과 하늘의 창문이 닫히고 하늘에서 비가 그치매” (창 8:2)"],
    ["⛰️ 150일째, 아라랏산에 닿았어요!", "“일곱째 달 곧 그 달 열이렛날에 방주가 아라랏 산에 머물렀으며” (창 8:4)"]
  ];
  const HOW = [
    `⏱️ ${G.TIME_START}초 안에 달려요! ${G.MARKS.map(m => m[0] + "일").join(", ")}에 닿으면 시간이 늘어요.`,
    `🔥 빨리 이어 합치면 콤보! 최대 ${G.COMBO_MAX}배까지 올라요.`,
    "🌈 게이지가 차면 무지개 타임! 시간이 멈추고 점수가 2배예요.",
    "🎁 날아가는 선물을 눌러 잡으면 아이템을 받아요.",
    "🔁 다음 칸을 누르면 지금 동물과 바꿀 수 있어요."
  ];
  // 아이템 [그림, 이름, 설명]
  const ITEMS = {
    bomb: ["💣", "폭탄", "둘레의 친구들이 선실로"],
    magnet: ["🧲", "자석", "같은 동물끼리 끌려와요"],
    carrot: ["🥕", "당근", "작은 친구들이 쑥 자라요"],
    dove: ["🕊️", "비둘기", "가장 작은 친구들이 선실로"],
    shake: ["↔️", "흔들기", "끼인 친구들이 만나요"],
    clock: ["⏰", "시간", `바로 ${G.CLOCK_TIME}초가 늘어요`]
  };
  // 큰 말풍선이 뜨는 줄(겹치지 않게 최대 3개)
  const LANES = [214, 248, 282];
  // 구절 표시가 줄 중간에서 끊기지 않게
  const verse = text => text.replace(/ (\d+:\d+\))$/, "\u00a0$1");
  const TILT = 5.5 * Math.PI / 180;
  const ENDINGS = [
    "“저녁때에 비둘기가 그에게로 돌아왔는데 그 입에 감람나무 새 잎사귀가 있는지라” (창 8:11)",
    "“하나님이 노아와 그와 함께 방주에 있는 모든 들짐승과 가축을 기억하사” (창 8:1)",
    "“하나님이 바람을 땅 위에 불게 하시매 물이 줄어들었고” (창 8:1)"
  ];
  // 방주 둘레 여백(게임 좌표)
  const SIDE = 14, FOOT = 30;
  const VIEW_W = G.W + SIDE * 2, VIEW_H = G.H + FOOT;

  let game = null, mine = -1;
  const mini = MiniGame.create({id: "ark", title: "🚢 노아의 방주", opener: "ark-open", home, stop, key});
  const button = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };

  function stop(){ game = null; FX.tempo(1); }

  // ── 처음 화면 ──
  function home(){
    FX.music("ready");
    mine = -1;
    const art = el("div", "ark-art");
    art.setAttribute("aria-hidden", "true");
    art.append(el("span", "ark-art-bow"), el("span", "ark-art-crew", "🐭🐮🐯🐰"), el("span", "ark-art-hull"), el("span", "ark-art-sea", "🌊🌊🌊🌊🌊"));
    const chain = el("p", "ark-chain", ZODIAC.map(z => z[1]).join("›"));
    chain.setAttribute("aria-label", "합쳐지는 순서: " + ZODIAC.map(z => z[0]).join(", "));
    const grid = el("div", "bt-grid ark-grid");
    const start = button("bt-start", "그냥 시작", ()=> play());
    ZODIAC.forEach(([name, icon], i) => {
      const b = button("bt-pick", "", ()=>{
        mine = mine === i ? -1 : i;
        [...grid.children].forEach((c, j) => { c.classList.toggle("on", j === mine); c.setAttribute("aria-pressed", j === mine); });
        start.textContent = mine < 0 ? "그냥 시작" : `${icon} ${name}띠로 출발!`;
        FX.sound("tap");
        if(mine >= 0) start.scrollIntoView?.({behavior: still ? "auto" : "smooth", block: "center"});
      });
      b.setAttribute("aria-pressed", "false");
      b.append(el("span", "ark-face", icon), el("span", "", name));
      grid.appendChild(b);
    });
    const how = el("div", "ark-how");
    HOW.forEach(t => how.appendChild(el("p", "", t)));
    const items = el("div", "ark-items");
    Object.values(ITEMS).forEach(([icon, name, text]) => {
      const card = el("div", "ark-item"), words = el("div");
      words.append(el("b", "", name), el("small", "", text));
      card.append(el("span", "", icon), words);
      items.appendChild(card);
    });
    mini.page("pick", art,
      el("p", "exp-story", "큰비가 시작됐어요! 동물을 방주에 태워 주세요. 같은 동물 둘이 닿으면 다음 띠 동물이 돼요."),
      start,
      ...(window.Rank ? [Rank.viewButton("ark")] : []),
      how,
      items,
      el("h3", "", "내 띠를 골라 보세요"), grid,
      chain,
      el("p", "exp-note", "누르고 좌우로 옮긴 뒤 떼면 떨어져요. 점선 위까지 쌓이거나 시간이 다 되면 끝나요."),
      el("p", "exp-word", verse(BOARD)),
      el("p", "exp-note", "띠는 재미로 나눈 편일 뿐, 운세나 성격과는 상관없어요."));
  }

  // ── 게임 화면 ──
  function play(){
    mini.stop();
    FX.unlock();
    FX.sound("start");
    FX.music("ark");
    mini.body.className = "bt-body ark-play";

    const tap = (b, fn) => {
      b.type = "button";
      b.addEventListener("pointerdown", e => { e.preventDefault(); fn(); });
      b.onclick = e => { if(!e.detail) fn(); }; // 키보드로 누른 경우
    };
    const hud = el("div", "ark-hud");
    const clock = el("div", "ark-cell ark-time"), time = el("strong", "", String(G.TIME_START)), plus = el("span", "ark-plus");
    clock.append(el("small", "", "⏱️"), time, plus);
    const total = el("div", "ark-cell ark-total"), score = el("strong", "", "0");
    total.append(el("small", "", "점수"), score);
    const swapper = el("button", "ark-cell ark-swap"), next = el("canvas", "ark-next");
    tap(swapper, doSwap);
    swapper.append(el("small", "", "다음"), next, el("span", "ark-turn", "🔁"));
    const day = el("span", "ark-day"), bar = el("span", "ark-bar"), fill = el("i"), goal = el("span", "ark-goal"), want = el("span", "ark-want");
    bar.append(fill);
    const voyage = el("div", "ark-voyage"), trip = el("div", "ark-trip");
    trip.append(day, bar, goal);
    voyage.append(trip, want);
    const gauge = el("div", "ark-gauge"), power = el("i");
    gauge.setAttribute("aria-label", "무지개 게이지");
    gauge.append(power);
    hud.append(clock, total, swapper, voyage, gauge);

    const stage = el("div", "ark-stage"), canvas = el("canvas", "ark-canvas"), layer = el("div", "ark-layer");
    canvas.setAttribute("aria-label", "방주. 좌우 화살표로 옮기고 스페이스로 떨어뜨려요. 1·2·3은 아이템, C는 바꾸기, G는 선물 잡기예요.");
    stage.append(canvas, layer);

    const tools = el("div", "ark-tools");
    const slots = Array.from({length: G.ITEM_MAX}, (_, i) => {
      const b = el("button", "ark-slot"), icon = el("span", "ark-icon"), name = el("span", "ark-name");
      tap(b, () => useItem(i));
      b.append(icon, name);
      tools.appendChild(b);
      return {b, icon, name, shown: null};
    });
    mini.body.replaceChildren(hud, stage, tools);

    const state = G.create(Math.floor(Math.random() * 2147483000) + 1, mine);
    const g = game = {
      state, canvas, ctx: canvas.getContext("2d"), stage, layer, ui: {clock, time, plus, score, swapper, next, day, bar, fill, goal, want, gauge, power, slots},
      aim: G.W / 2, pointer: null, spare: 0, time: 0, low: 0, sky: 0, rain: 1, land: 0, tilt: 0, sleepSeen: false,
      bits: [], texts: [], flying: [], rings: [], pops: new Map(), sprites: new Map(), w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0,
      nextShown: null, biggest: Math.max(state.cur, state.next),
      secs: G.TIME_START, tempo: 1, card: 0, plusCount: 0, giftSeen: false, leftover: null
    };

    const point = e => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left - g.ox) / g.scale, (e.clientY - r.top - g.oy) / g.scale];
    };
    const aim = e => { g.aim = Math.max(0, Math.min(G.W, point(e)[0])); };
    stage.addEventListener("pointerdown", e => {
      e.preventDefault();
      if(e.button > 0) return;
      // 선물을 잡은 손가락은 떨어뜨리기로 이어지지 않습니다. 겨냥 중인 두 번째 손가락도 됩니다.
      const [x, y] = point(e), gift = state.gift;
      if(gift && Math.hypot(x - gift.x, y - gift.y) <= Math.max(40, 34 / g.scale)){ takeGift(); return; }
      if(g.pointer !== null) return;
      g.pointer = e.pointerId;
      try{ stage.setPointerCapture(e.pointerId); }catch(err){}
      aim(e);
    });
    stage.addEventListener("pointermove", e => {
      if(g.pointer === e.pointerId || (g.pointer === null && e.pointerType === "mouse")) aim(e);
    });
    stage.addEventListener("pointerup", e => {
      if(g.pointer !== e.pointerId) return;
      g.pointer = null;
      aim(e);
      release();
    });
    stage.addEventListener("pointercancel", e => { if(g.pointer === e.pointerId) g.pointer = null; });

    layout();
    draw();
    mini.loop(frame);
  }

  function release(){
    if(game && !game.state.over) G.drop(game.state, game.aim).forEach(react);
  }
  const act = fn => { if(game && !game.state.over) fn(game.state).forEach(react); };
  function useItem(i){ act(s => G.use(s, i)); }
  function doSwap(){ act(G.swap); }
  function takeGift(){ act(G.catchGift); }

  function key(e){
    const g = game;
    if(!g || g.state.over || e.metaKey || e.ctrlKey || e.altKey) return;
    const slot = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    // 글자 키는 e.code로 봐야 한글 자판에서도 됩니다.
    const action = slot ? () => useItem(slot[1] - 1) : e.code === "KeyC" ? doSwap : e.code === "KeyG" ? takeGift : null;
    if(e.key === "ArrowLeft" || e.key === "ArrowRight"){
      e.preventDefault();
      const tier = G.held(g.state), held = G.clampX(tier, g.aim);
      g.aim = G.clampX(tier, held + (e.key === "ArrowLeft" ? -12 : 12));
    } else if(e.key === " " || e.key === "ArrowDown"){
      e.preventDefault();
      if(!e.repeat) release();
    } else if(action){
      e.preventDefault();
      if(!e.repeat) action();
    }
  }

  function frame(passed){
    const g = game;
    if(!g) return;
    g.time += passed;
    g.spare += passed;
    while(g.spare >= G.DT){
      g.spare -= G.DT;
      G.step(g.state).forEach(react);
      if(g.state.over) break;
    }
    // 잠꾸러기가 처음 보이면 한 번만 알려 줍니다.
    if(!g.sleepSeen && (g.state.curSleep || g.state.nextSleep)){
      g.sleepSeen = true;
      big("💤 잠꾸러기예요!", "#CFE3FF", 22, 1.8);
      big("옆에서 합치면 깨어나요", "#fff", 19, 1.8);
    }
    effects(passed);
    // 1초 넘게 선을 넘으면 경고음
    g.low -= passed;
    if(g.state.danger >= 1 && g.low <= 0 && !g.state.over){ FX.sound("low"); g.low = .6; }
    if(g.canvas.clientWidth !== g.w || g.canvas.clientHeight !== g.h) layout();
    draw();
    if(g.state.over) finish();
  }

  // ── 일어난 일에 맞춘 소리와 연출 ──
  function say(text, x, y, size, color, life){
    game.texts.push({text, x, y, size, color: color || "#fff", life: life || .8, full: life || .8});
  }
  // 가운데 큰 말풍선: 빈 줄에 놓고, 세 줄이 다 차면 가장 오래된 것을 지웁니다.
  function big(text, color, size, life){
    const g = game, bigs = g.texts.filter(t => t.lane !== undefined);
    if(bigs.length >= LANES.length) g.texts.splice(g.texts.indexOf(bigs.shift()), 1);
    const lane = LANES.findIndex((_, i) => !bigs.some(t => t.lane === i));
    say(text, G.W / 2, LANES[lane], size || 21, color, life || 1);
    g.texts[g.texts.length - 1].lane = lane;
  }
  function sparks(x, y, color, count, power){
    if(still) count = Math.ceil(count / 3);
    for(let i = 0; i < count; i++){
      const angle = Math.PI * 2 * i / count + Math.random() * .7, speed = power * (.45 + Math.random() * .75);
      game.bits.push({x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40, life: .4 + Math.random() * .35,
        size: 2.5 + Math.random() * 4, color: i % 3 === 0 ? "#fff" : i % 3 === 1 ? "#FFD45C" : color});
    }
  }
  function buzz(ms){ try{ navigator.vibrate?.(ms); }catch(e){} }
  const pop = (node, delay) => node.animate?.([1, 1.25, .95, 1.1, 1].map(x => ({transform: `scale(${x})`})), {duration: 450, delay: delay || 0});

  // 선실로 뛰어 들어가는 동물들
  function flee(removed){
    removed.forEach((b, i) => {
      game.flying.push({x: b.x, y: b.y, r: b.r, tier: b.tier, t: -i * .03});
      sparks(b.x, b.y, "#fff", 6, 70);
    });
  }

  // 아이템 그림이 (x, y)에서 칸으로 날아갑니다.
  function fly(icon, x, y, target){
    const g = game, from = g.canvas.getBoundingClientRect(), to = target.getBoundingClientRect();
    const sx = from.left + g.ox + x * g.scale, sy = from.top + g.oy + y * g.scale;
    pop(target, still ? 0 : 420);
    if(still) return;
    const n = el("span", "ark-fly", icon);
    n.setAttribute("aria-hidden", "true");
    n.style.left = sx + "px";
    n.style.top = sy + "px";
    mini.body.appendChild(n);
    if(!n.animate){ n.remove(); return; }
    n.animate([{transform: "translate(-50%,-50%) scale(1.5)"},
      {transform: `translate(-50%,-50%) translate(${to.left + to.width / 2 - sx}px,${to.top + to.height / 2 - sy}px) scale(.8)`}],
      {duration: 460, easing: "ease-in", fill: "forwards"});
    mini.later(() => n.remove(), 470);
  }

  function addedTime(e){
    const g = game, {clock, plus} = g.ui, mark = ++g.plusCount;
    plus.textContent = `+${e.add}초`;
    clock.classList.add("up");
    pop(clock);
    mini.later(() => { if(g.plusCount === mark){ plus.textContent = ""; clock.classList.toggle("up", false); } }, 1100);
    if(e.why === "clock") big(`⏰ 시간 +${e.add}초`, "#B8F5C4");
  }

  function react(e){
    const g = game;
    if(!g) return;
    const s = g.state;
    if(e.type === "drop"){
      FX.sound("drop");
      g.biggest = Math.max(g.biggest, e.tier);
    } else if(e.type === "merge" || e.type === "boost" || e.type === "carrot"){
      g.biggest = Math.max(g.biggest, e.tier);
      g.pops.set(e.id, 0);
      sparks(e.x, e.y, PASTEL[e.tier], 10 + e.tier * 2, 90 + e.tier * 16);
      say("+" + e.points, e.x, e.y - e.r * .5, 17 + Math.min(e.tier, 8), e.mine ? "#FFE27A" : "#fff", .7);
      if(e.type === "boost"){
        FX.sound("power");
        big(s.mine < 0 ? "무지개 별이 도와줬어요!" : "내 띠 친구가 도와줬어요!", "#FFE27A", 22);
      } else if(e.type === "merge"){
        const combo = e.combo >= 5 ? "appear" : e.combo >= 3 ? "item" : e.combo === 2 ? "jump2" : "";
        FX.sound(combo || (e.tier < 4 ? "jump" : e.tier < 7 ? "item" : "heal"));
        shout(e);
      }
      if(e.mine){
        FX.sound("armor");
        sparks(e.x, e.y, "#FFC93C", 28, 260);
        big("✨ 내 띠 탄생! ✨", "#FFE27A", 28, 1.1);
      }
      if(e.tier >= 6){ buzz(35); if(!still && g.stage.animate) g.stage.animate([0, -5, 5, -3, 3, 0].map(x => ({transform: `translateX(${x}px)`})), {duration: 260}); }
    } else if(e.type === "special"){
      big(s.mine < 0 ? "곧 무지개 별 공이 와요 ⭐" : "곧 내 띠 공이 와요 ✨", "#FFE27A", 18);
    } else if(e.type === "use"){
      if(e.key === "carrot"){ FX.sound("heal"); big("🥕 작은 친구들이 쑥!", "#FFD9A0"); }
      else if(e.key === "magnet"){ FX.sound("power"); big("🧲 같은 친구끼리 모여요!", "#CDEBFF"); }
    } else if(e.type === "arm"){
      FX.sound("tap");
      if(e.on) big("💣 떨어뜨리면 펑!", "#FFC2B8");
    } else if(e.type === "boom"){
      FX.sound("crit");
      buzz(90);
      g.rings.push({x: e.x, y: e.y, t: 0});
      sparks(e.x, e.y, "#FF9F45", 36, 320);
      flee(e.removed);
      if(e.removed.length){
        big("펑! 놀란 친구들이 선실로 뛰어갔어요", "#fff", 18, 1.1);
        say("+" + e.points, e.x, e.y - 20, 24, "#FFE27A");
      } else big("펑!", "#fff", 26, .8);
    } else if(e.type === "dove"){
      FX.sound("praise");
      flee(e.removed);
      g.flying.push({x: G.W + 30, y: 200, r: 24, tier: null, t: 0});
      big(`${ZODIAC[e.tier][1]} 친구들은 선실로!`);
    } else if(e.type === "rainbow"){
      FX.sound("win");
      buzz(120);
      sparks(e.x, e.y, "#FF7AA8", 36, 300);
      rainbow(e.pair);
      if(e.pair) shout(e);
    } else if(e.type === "stage"){
      stageCard(e);
    } else if(e.type === "mark"){
      FX.sound("praise");
      big(`⛵ ${e.day}일! +${e.add}초`, "#B8F5C4", 24);
    } else if(e.type === "time"){
      addedTime(e);
    } else if(e.type === "item"){
      FX.sound("item");
      const [icon, name] = ITEMS[e.key];
      if(e.full){ if(e.why !== "stage") big(`가방이 가득! +${G.ITEM_FULL}`, "#FFE27A"); } // 40·150일은 알림 카드에 적습니다.
      else {
        const gift = e.why === "gift" && g.caught;
        const [x, y] = gift ? g.caught : [G.W / 2, 200];
        fly(icon, x, y, e.key === "clock" ? g.ui.clock : g.ui.slots[s.items.lastIndexOf(e.key)].b);
        if(gift && e.key !== "clock") big(`🎁 ${icon} ${name}!`, "#FFE27A");
      }
    } else if(e.type === "giftUp"){
      if(!g.giftSeen){
        g.giftSeen = true;
        FX.sound("appear");
        big("🎁 눌러서 잡아요!", "#FFE27A", 22, 1.1);
      }
    } else if(e.type === "gift"){
      if(e.caught){
        g.caught = [e.x, e.y];
        FX.sound("praise");
        sparks(e.x, e.y, "#FF7AA8", 24, 200);
      }
    } else if(e.type === "fever"){
      if(e.phase === "start"){
        FX.sound("armor");
        buzz(80);
        big("무지개 타임! 시간이 멈췄어요", "#FFE27A", 22, 1.4);
      }
    } else if(e.type === "swap"){
      FX.sound("jump2");
      pop(g.ui.swapper);
    } else if(e.type === "weather"){
      weather(e);
    } else if(e.type === "boarded"){
      FX.sound("praise");
      const [name, icon] = ZODIAC[e.tier];
      big(`${icon} ${name} ${e.count > 1 ? "둘" : "하나"} 탑승 완료!`, "#B8F5C4", 22);
      say(`+${e.points} · +${e.add}초`, G.W / 2, 180, 18, "#fff");
      pop(g.ui.want);
    } else if(e.type === "shake"){
      FX.sound("lunge");
      buzz(60);
    } else if(e.type === "wake"){
      FX.sound("tap");
      sparks(e.x, e.y, "#CFE3FF", 8, 90);
      say("깼어요!", e.x, e.y - G.radius(e.tier) - 8, 17, "#CFE3FF", .7);
    } else if(e.type === "leftover"){
      g.leftover = e;
    }
  }

  function shout(e){
    const n = e.combo;
    const text = n === 5 ? "좋아요!" : n === 8 ? "대단해요!" : n > 8 && (n - 8) % 5 === 0 ? "멈출 수 없어요!" : "";
    if(!text) return;
    big(text, "#FF9F5A", n === 5 ? 26 : 30, .9);
    sparks(e.x, e.y, "#FF9F5A", n === 5 ? 20 : 40, 300);
  }

  function weather(e){
    const at = (text, color) => big(text, color, 22, 1.1);
    if(e.kind === "wave"){
      if(e.phase === "warn"){ FX.sound("low"); at("🌊 파도가 와요!", "#CDEBFF"); }
      else if(e.phase === "end") at("잔잔해졌어요", "#fff");
    } else if(e.phase === "start"){
      if(e.kind === "wind"){ FX.sound("lunge"); at(`💨 바람이 ${e.dir < 0 ? "왼쪽" : "오른쪽"}으로 불어요!`, "#E4FFF4"); }
      else { FX.sound("heal"); at("☀️ 햇살! 점수 2배", "#FFE27A"); }
    }
  }

  // 갑판선 아래에 얇게 뜨는 알림. 게임은 멈추지 않습니다.
  function stageCard(e){
    const g = game, card = el("div", "ark-stage-card"), [title, word] = STAGES[e.stage];
    const [icon, name] = ITEMS[e.key];
    const gift = e.full ? `가방이 가득! +${G.ITEM_FULL}` : e.key === "clock" ? `${icon} +${G.CLOCK_TIME}초` : `${icon} ${name} 받기`;
    card.setAttribute("role", "status");
    card.append(el("b", "", title), el("p", "", verse(word)), el("strong", "", `+${e.points}점 · +${e.add}초 · ${gift}`));
    card.style.top = Math.round(g.oy + (G.DECK + 4) * g.scale) + "px"; // 든 동물을 가리지 않게 갑판선 바로 아래
    g.layer.appendChild(card);
    g.card = 3.5;
    FX.sound("win");
    mini.later(()=> card.remove(), 3500);
  }

  function rainbow(pair){
    const g = game, box = el("div", "ark-rainbow"), card = el("div", "ark-rainbow-card");
    box.setAttribute("role", "status");
    card.append(el("b", "", pair ? "🌈 돼지 두 마리도 탑승!" : "🌈 열두 동물 모두 탑승!"), el("p", "", verse(BOW)));
    box.append(el("i"), card);
    g.bow?.remove();
    g.bow = box;
    g.layer.appendChild(box);
    mini.later(()=> box.remove(), 4200);
  }

  function effects(dt){
    const g = game;
    g.bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 380 * dt; b.life -= dt; });
    g.bits = g.bits.filter(b => b.life > 0);
    g.texts.forEach(t => { if(t.lane === undefined) t.y -= 22 * dt; t.life -= dt; });
    g.rings.forEach(r => r.t += dt);
    g.rings = g.rings.filter(r => r.t < .35);
    g.card = Math.max(0, g.card - dt);
    g.texts = g.texts.filter(t => t.life > 0);
    g.flying.forEach(f => f.t += dt);
    g.flying = g.flying.filter(f => f.t < (f.tier === null ? 1.3 : .7));
    g.pops.forEach((t, id) => t > .34 ? g.pops.delete(id) : g.pops.set(id, t + dt));
    // 하늘과 땅은 날짜를 따라 1~2초에 걸쳐 바뀝니다.
    const s = g.state, part = Math.min(1, s.day / G.RAIN_DAYS), ease = Math.min(1, dt * 2);
    g.sky += ((s.stage ? 1 : part * .25) - g.sky) * ease;
    g.rain += ((s.stage ? 0 : 1 - part * .5) - g.rain) * ease;
    g.land += ((s.stage === 2 ? 1 : 0) - g.land) * ease;
    const w = s.weather, waving = w && w.kind === "wave" && w.on && !still;
    const lean = waving ? w.dir * Math.sin(Math.PI * 3 * (w.t - G.WAVE_WARN) / G.WAVE_TIME) * TILT : 0;
    g.tilt += (lean - g.tilt) * Math.min(1, dt * 10);
  }

  // ── 그림 ──
  function layout(){
    const g = game, c = g.canvas;
    g.w = c.clientWidth;
    g.h = c.clientHeight;
    const w = g.w || VIEW_W, h = g.h || VIEW_H;
    g.dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * g.dpr);
    c.height = Math.round(h * g.dpr);
    g.scale = Math.min(w / VIEW_W, h / VIEW_H);
    g.ox = (w - VIEW_W * g.scale) / 2 + SIDE * g.scale;
    g.oy = Math.max(0, (h - VIEW_H * g.scale) * .75);
    g.sprites.clear();
    g.zzz = stamp("💤", Math.round(26 * g.scale * g.dpr));
    g.hull = hull(g.scale * g.dpr);
    g.nextShown = null;
  }

  function stamp(text, size){
    const c = el("canvas");
    c.width = c.height = Math.max(8, Math.ceil(size * 1.3));
    const ctx = c.getContext("2d");
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000";
    ctx.font = `${size}px ${EMOJI}`;
    ctx.fillText(text, c.width / 2, c.height / 2);
    return c;
  }
  // 잠꾸러기: 조금 어둡게 하고 💤가 천천히 떠오릅니다.
  function doze(ctx, x, y, r, seed){
    const g = game, rise = still ? .3 : (g.time * .5 + seed * .37) % 1;
    ctx.fillStyle = "rgba(35,35,80,.34)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1 - rise * .7;
    ctx.drawImage(g.zzz, x, y - r - 12 - rise * 14, 32, 32);
    ctx.globalAlpha = 1;
  }

  // 동물 공은 미리 그려 두고 다시 씁니다. size: 화면에 그릴 반지름(픽셀)
  function sprite(tier, size){
    const c = el("canvas"), r = Math.max(4, Math.ceil(size));
    c.width = c.height = r * 2 + 4;
    const ctx = c.getContext("2d"), m = r + 2, special = tier === G.SPECIAL, bomb = tier === G.BOMB;
    const gold = special && mine >= 0;
    const fill = ctx.createRadialGradient(m - r * .35, m - r * .4, r * .1, m, m, r);
    if(bomb){
      fill.addColorStop(0, "#C9C4D8");
      fill.addColorStop(1, "#4A4460");
    } else if(special && !gold){
      ["#fff","#FFD1DC","#FFE9A8","#CDF2C8","#C4E4FF","#D9C8FF"].forEach((color, i) => fill.addColorStop(i / 5, color));
    } else {
      fill.addColorStop(0, "#fff");
      fill.addColorStop(.55, gold ? "#FFE07A" : PASTEL[tier]);
      fill.addColorStop(1, gold ? "#E8A91C" : PASTEL[tier]);
    }
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(m, m, r, 0, Math.PI * 2); ctx.fill();
    const ring = gold || tier === mine;
    ctx.lineWidth = Math.max(1.5, r * (ring ? .13 : .07));
    ctx.strokeStyle = ring ? "#D9A011" : "rgba(90,60,40,.5)";
    ctx.beginPath(); ctx.arc(m, m, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#000";
    ctx.font = `${Math.round(r * 1.32)}px ${EMOJI}`;
    ctx.fillText(bomb ? "💣" : special ? (mine < 0 ? "⭐" : ZODIAC[mine][1]) : ZODIAC[tier][1], m, m + r * .07);
    return c;
  }
  function ball(ctx, tier, x, y, r, angle, alpha){
    const g = game, unit = g.scale * g.dpr, full = G.radius(tier);
    let art = g.sprites.get(tier);
    if(!art) g.sprites.set(tier, art = sprite(tier, full * unit));
    const size = art.width * r / (Math.max(4, Math.ceil(full * unit)));
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.translate(x, y);
    if(angle) ctx.rotate(angle);
    ctx.drawImage(art, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // 나무 배 단면(한 번만 그립니다)
  function hull(unit){
    const c = el("canvas");
    c.width = Math.ceil(VIEW_W * unit);
    c.height = Math.ceil(VIEW_H * unit);
    const ctx = c.getContext("2d"), W = G.W, H = G.H, top = G.DECK - 10;
    ctx.scale(unit, unit);
    ctx.translate(SIDE, 0);
    // 안쪽 벽
    ctx.fillStyle = "rgba(255,238,205,.82)";
    ctx.fillRect(0, G.DECK, W, H - G.DECK);
    ctx.strokeStyle = "rgba(160,110,60,.18)";
    ctx.lineWidth = 2;
    for(let y = G.DECK + 38; y < H; y += 38){ ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // 바깥 선체
    ctx.fillStyle = "#9A5F33";
    ctx.beginPath();
    ctx.moveTo(-SIDE, top);
    ctx.lineTo(0, top); ctx.lineTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, top); ctx.lineTo(W + SIDE, top);
    ctx.lineTo(W + SIDE, H - 10);
    ctx.quadraticCurveTo(W - 6, H + FOOT - 2, W - 46, H + FOOT - 2);
    ctx.lineTo(46, H + FOOT - 2);
    ctx.quadraticCurveTo(6, H + FOOT - 2, -SIDE, H - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#5E3718"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = "rgba(60,30,10,.35)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, H + 11); ctx.lineTo(W - 4, H + 11);
    for(let y = top + 30; y < H; y += 46){ ctx.moveTo(-SIDE, y); ctx.lineTo(0, y + 6); ctx.moveTo(W, y + 6); ctx.lineTo(W + SIDE, y); }
    ctx.stroke();
    ctx.fillStyle = "#5E3718";
    for(let x = 24; x < W; x += 52){ ctx.beginPath(); ctx.arc(x, H + 20, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#C58A52";
    ctx.fillRect(-SIDE, top - 5, SIDE + 2, 8);
    ctx.fillRect(W - 2, top - 5, SIDE + 2, 8);
    return c;
  }

  const mix = (a, b, p) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(",")})`;
  function background(ctx, w, h){
    const g = game, p = g.sky, t = still ? 0 : g.time, u = g.scale;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, mix([72,82,104], [110,190,245], p));
    sky.addColorStop(1, mix([150,160,176], [226,246,255], p));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    if(g.state.feverLeft > 0){ // 무지개빛으로 흐르는 하늘
      const shift = (t * .35) % 1, rainbowSky = ctx.createLinearGradient(0, 0, w, h);
      for(let i = 0; i <= 6; i++) rainbowSky.addColorStop(i / 6, `hsla(${Math.round((i + shift * 6) * 60) % 360},95%,68%,.55)`);
      ctx.fillStyle = rainbowSky;
      ctx.fillRect(0, 0, w, h);
    }
    if(p > .45){ // 갠 하늘의 해
      ctx.globalAlpha = (p - .45) / .55;
      ctx.fillStyle = "#FFF1A8";
      ctx.beginPath(); ctx.arc(w * .84, 34, 20, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = mix([108,118,138], [255,255,255], p);
    for(let i = 0; i < 4; i++){
      const x = (i * 133 + t * (7 + i * 2)) % (w + 120) - 60, y = 24 + (i % 2) * 34;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.arc(x + 22, y - 8, 23, 0, Math.PI * 2); ctx.arc(x + 46, y, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    const rain = Math.round((still ? 14 : 46) * g.rain);
    if(rain){
      ctx.strokeStyle = "rgba(220,235,255,.45)"; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for(let i = 0; i < rain; i++){
        const y = (i * 97 + t * 420) % h, x = (i * 61 + 13 - y * .18 + w) % w;
        ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 13);
      }
      ctx.stroke();
    }
    // 바다(배 뒤)
    const base = g.oy + (G.H - 40) * u;
    [["#3F7DB0", 0, 9, .9], ["#56A0CF", 26, 7, -1.3]].forEach(([color, drop, high, speed]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for(let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, base + drop + Math.sin(x / 34 + t * speed * 1.6) * high);
      ctx.lineTo(w, h);
      ctx.fill();
    });
    if(g.land > .01) ararat(ctx, w, h, base, g.land);
  }

  // 아라랏산: 눈 덮인 봉우리와 풀빛 땅
  function ararat(ctx, w, h, base, alpha){
    const g = game, u = g.scale, top = g.oy;
    ctx.globalAlpha = Math.min(1, alpha);
    [[.2, 34, "#8C86A8"], [.86, 8, "#6F6A90"]].forEach(([at, peak, color]) => {
      const x = w * at, y = top + peak * u, half = w * .46, foot = base + 30;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x - half, foot); ctx.lineTo(x, y); ctx.lineTo(x + half, foot); ctx.fill();
      const k = .08; // 갑판선 위로 보이는 부분에 산빛도 드러나게
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + half * k, y + (foot - y) * k); ctx.lineTo(x + half * k * .4, y + (foot - y) * k * .75);
      ctx.lineTo(x - half * k * .2, y + (foot - y) * k * 1.1); ctx.lineTo(x - half * k, y + (foot - y) * k);
      ctx.fill();
    });
    ctx.fillStyle = "#7DBB5C";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for(let x = 0; x <= w + 24; x += 24) ctx.lineTo(x, base + 8 + Math.sin(x / 47) * 7);
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 방주 위쪽 하늘의 알약(날씨, 자석, 무지개 타임). 든 동물의 반대쪽에 그립니다.
  function pills(ctx, s){
    const w = s.weather, list = [];
    if(w){
      const left = w.left > 0 ? ` ${w.left}번` : "";
      let text = w.kind === "wind" ? `💨 바람 ${w.dir < 0 ? "←" : "→"}${left}` : w.kind === "sun" ? `☀️ 점수 2배${left}` : "🌊 파도";
      if(w.kind === "wave" && still && w.on) text += Math.sin(Math.PI * 3 * (w.t - G.WAVE_WARN) / G.WAVE_TIME) * w.dir < 0 ? " ←" : " →";
      list.push(text);
    }
    if(s.magnet > 0) list.push(`🧲 자석 ${Math.ceil(s.magnet)}초`);
    if(s.feverLeft > 0) list.push("🌈 시간 멈춤");
    ctx.font = "400 17px 'Jua','Noto Sans KR',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const tier = G.held(s), edge = G.clampX(tier, game.aim) + G.radius(tier);
    list.forEach((text, i) => {
      const wide = ctx.measureText(text).width + 20, y = 17 + i * 28;
      const x = edge > G.W - wide - 6 ? 64 : G.W - wide - 2;
      ctx.fillStyle = "rgba(46,36,70,.82)";
      ctx.beginPath();
      ctx.arc(x + 13, y, 13, Math.PI / 2, Math.PI * 1.5);
      ctx.arc(x + wide - 13, y, 13, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x + wide / 2, y + 1);
    });
  }

  // 콤보 큰 숫자와 남은 이어짐 시간 막대
  function comboMark(ctx, s){
    if(s.combo < 2 || s.over) return;
    // 40·150일 카드가 떠 있으면 카드와 말풍선 줄 아래로 옮깁니다.
    const n = s.combo, y = game.card > 0 ? 322 : 116, size = Math.min(42, 22 + n * 2.5);
    ctx.font = `400 ${size}px 'Jua','Noto Sans KR',sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = 6; ctx.strokeStyle = "#4A2E18"; ctx.strokeText(`${n} 콤보`, G.W / 2, y);
    ctx.fillStyle = n >= 8 ? "#FF5A5A" : n >= 5 ? "#FF9F45" : n >= 3 ? "#FFE27A" : "#fff";
    ctx.fillText(`${n} 콤보`, G.W / 2, y);
    const under = y + size * .6 + 3, part = Math.max(0, s.comboLeft / G.COMBO_TIME);
    ctx.fillStyle = "rgba(74,46,24,.55)"; ctx.fillRect(G.W / 2 - 42, under, 84, 5);
    ctx.fillStyle = "#FFE27A"; ctx.fillRect(G.W / 2 - 42, under, 84 * part, 5);
  }

  // 선물을 문 새
  function present(ctx, gift){
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000";
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.arc(gift.x, gift.y, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000";
    ctx.font = `32px ${EMOJI}`;
    ctx.fillText("🎁", gift.x, gift.y + 2);
    ctx.font = `28px ${EMOJI}`;
    ctx.save();
    ctx.translate(gift.x + gift.dir * 27, gift.y - 12);
    if(gift.dir > 0) ctx.scale(-1, 1); // 새 그림은 왼쪽을 봅니다.
    ctx.fillText("🐦", 0, 0);
    ctx.restore();
  }

  function draw(){
    const g = game, s = g.state, ctx = g.ctx, u = g.scale;
    const w = g.w || VIEW_W, h = g.h || VIEW_H;
    ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    background(ctx, w, h);
    ctx.translate(g.ox, g.oy);
    ctx.scale(u, u);
    // 방주와 동물은 함께 기울고, 흔들 때는 좌우로 떱니다.
    ctx.save();
    ctx.translate(G.W / 2, G.H * .65);
    ctx.rotate(g.tilt);
    ctx.translate(-G.W / 2 + (s.shaking > 0 && !still ? Math.sin(g.time * 40) * 5 : 0), -G.H * .65);
    ctx.drawImage(g.hull, -SIDE, 0, VIEW_W, VIEW_H);
    cabin(ctx);
    if(s.weather && s.weather.kind === "sun"){
      ctx.fillStyle = `rgba(255,196,40,${still ? .2 : .2 + Math.sin(g.time * 2.5) * .06})`;
      ctx.fillRect(0, G.DECK, G.W, G.H - G.DECK);
    }
    if(s.feverLeft > 0){ // 무지개 테두리
      ctx.lineWidth = 8;
      ctx.strokeStyle = `hsl(${still ? 45 : Math.round(g.time * 150) % 360},95%,62%)`;
      ctx.strokeRect(-4, G.DECK, G.W + 8, G.H - G.DECK + 4);
    }

    // 갑판선
    const danger = s.danger >= 1 && (still || Math.floor(g.time * 6) % 2 === 0);
    if(s.danger >= 1){
      ctx.fillStyle = danger ? "rgba(235,60,50,.22)" : "rgba(235,60,50,.1)";
      ctx.fillRect(0, G.DECK - 24, G.W, 24);
    }
    ctx.strokeStyle = s.danger >= 1 ? (danger ? "#FF2D20" : "#FFB0A8") : "rgba(255,255,255,.85)";
    ctx.lineWidth = s.danger >= 1 ? 4 : 2;
    ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(0, G.DECK); ctx.lineTo(G.W, G.DECK); ctx.stroke();

    ctx.setLineDash([]);
    s.balls.forEach(b => {
      const pop = g.pops.get(b.id), grow = pop === undefined || still ? 1 : 1 + .22 * Math.sin(Math.min(1, pop / .34) * Math.PI);
      ball(ctx, b.tier, b.x, b.y, b.r * grow, Math.sin(b.a) * .43);
      if(b.asleep) doze(ctx, b.x, b.y, b.r * grow, b.id);
      if(b.pulled){ // 끌리는 중
        ctx.strokeStyle = "rgba(60,170,255,.85)"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, Math.PI * 2); ctx.stroke();
      }
      if(pop !== undefined && !still){ // 퍼지는 고리
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - pop / .34)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + pop * 90, 0, Math.PI * 2); ctx.stroke();
      }
    });

    g.flying.forEach(f => {
      if(f.tier === null){ // 비둘기
        ctx.font = `34px ${EMOJI}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000";
        ctx.fillText("🕊️", G.W + 30 - f.t * (G.W + 80) / 1.3, 190 - Math.sin(f.t / 1.3 * Math.PI) * 120);
        return;
      }
      const p = Math.max(0, Math.min(1, f.t / .7)), k = p * p;
      ball(ctx, f.tier, f.x + (30 - f.x) * k, f.y + (44 - f.y) * k - Math.sin(p * Math.PI) * 50, f.r * (1 - k * .85), p * 4, 1 - k * .6);
    });

    g.rings.forEach(r => { // 폭탄이 터진 자리
      ctx.strokeStyle = `rgba(255,170,70,${1 - r.t / .35})`; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(r.x, r.y, 20 + (G.BOMB_RANGE - 20) * Math.min(1, r.t / .2), 0, Math.PI * 2); ctx.stroke();
    });
    g.bits.forEach(b => {
      ctx.globalAlpha = Math.min(1, b.life * 3);
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.size / 2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.restore();

    // 든 동물과 떨어질 길(기울이지 않습니다)
    if(!s.over && s.cool <= 0){
      const tier = G.held(s), r = G.radius(tier), x = G.clampX(tier, g.aim), y = Math.max(G.DROP_Y, r);
      const way = G.path(s, x), end = way[way.length - 1];
      if(tier === G.BOMB){ // 터지는 범위
        ctx.fillStyle = "rgba(235,60,50,.18)"; ctx.strokeStyle = "rgba(200,40,30,.6)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(end[0], end[1], G.BOMB_RANGE, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(94,55,24,.45)"; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.moveTo(x, y + r);
      way.forEach(([px, py]) => { if(py + r > y + r) ctx.lineTo(px, py + r); });
      ctx.lineTo(end[0], end[1] + r);
      ctx.stroke();
      ctx.setLineDash([]);
      const bob = still ? 0 : Math.sin(g.time * 5) * 1.6;
      ball(ctx, tier, x, y + bob, r, 0);
      if(tier !== G.BOMB && s.curSleep) doze(ctx, x, y + bob, r, 0);
    }
    pills(ctx, s);
    comboMark(ctx, s);
    if(s.gift && !s.over) present(ctx, s.gift);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";

    g.texts.forEach(t => {
      ctx.globalAlpha = Math.min(1, t.life * 3);
      const age = t.full - t.life, size = t.size * (still ? 1 : 1 + Math.max(0, .12 - age) * 3);
      ctx.font = `400 ${size}px 'Jua','Noto Sans KR',sans-serif`;
      const half = ctx.measureText(t.text).width / 2 + 4, tx = Math.max(half, Math.min(G.W - half, t.x)), ty = Math.max(16, t.y);
      ctx.lineWidth = 5; ctx.strokeStyle = "#4A2E18"; ctx.strokeText(t.text, tx, ty);
      ctx.fillStyle = t.color; ctx.fillText(t.text, tx, ty);
    });
    ctx.globalAlpha = 1;
    hud();
  }

  // 비둘기가 데려간 동물이 들어가는 선실
  function cabin(ctx){
    ctx.fillStyle = "#B97A45"; ctx.fillRect(8, 34, 44, 30);
    ctx.fillStyle = "#7A3E26";
    ctx.beginPath(); ctx.moveTo(2, 36); ctx.lineTo(30, 16); ctx.lineTo(58, 36); ctx.fill();
    ctx.fillStyle = "#FFE7A8"; ctx.fillRect(23, 44, 14, 20);
    ctx.fillStyle = "#9A5F33"; ctx.fillRect(8, 64, 44, 4);
  }

  function hud(){
    const g = game, s = g.state, ui = g.ui;
    const put = (node, text) => { if(node.textContent !== text) node.textContent = text; };
    // 시간은 초가 바뀔 때만 손댑니다.
    const secs = Math.ceil(s.time), low = s.started && !s.over && secs <= 10;
    if(secs !== g.secs){
      if(low && secs < g.secs && secs > 0) FX.sound("tap");
      g.secs = secs;
      ui.time.textContent = String(secs);
      ui.clock.classList.toggle("low", low);
    }
    const tempo = s.over ? 1 : s.feverLeft > 0 ? 1.12 : low ? 1.25 : 1;
    if(tempo !== g.tempo) FX.tempo(g.tempo = tempo);
    put(ui.score, String(s.score));
    const shown = s.next + (s.nextSleep ? " zzz" : "");
    if(g.nextShown !== shown){
      g.nextShown = shown;
      const size = Math.round(34 * g.dpr);
      ui.next.width = ui.next.height = size;
      const art = sprite(s.next, size / 2 - 2);
      const ctx = ui.next.getContext("2d");
      ctx.drawImage(art, 0, 0, size, size);
      if(s.nextSleep){
        ctx.fillStyle = "rgba(35,35,80,.4)";
        ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(g.zzz, size * .4, 0, size * .6, size * .6);
      }
      ui.swapper.setAttribute("aria-label", "바꾸기. 다음: " + (s.next === G.SPECIAL ? (mine < 0 ? "무지개 별 공" : "내 띠 공") : ZODIAC[s.next][0] + (s.nextSleep ? " (잠꾸러기)" : "")));
    }
    const stuck = s.swapped || s.armed >= 0;
    if(ui.swapper.disabled !== stuck) ui.swapper.disabled = stuck;
    put(ui.day, `${["🌧️", "⛵", "⛰️"][s.stage]} ${s.day}일`);
    const mark = G.nextMark(s.day);
    put(ui.goal, `${mark.day}일 +${mark.add}초`);
    const width = Math.round((s.day - mark.from) / (mark.day - mark.from) * 100) + "%";
    if(ui.fill.style.width !== width) ui.fill.style.width = width;
    const [name, icon] = ZODIAC[s.want.tier];
    put(ui.want, `📋 ${icon} ${name} ${s.want.got}/${s.want.need}`);
    const full = Math.round(s.feverLeft > 0 ? s.feverLeft / G.FEVER_TIME * 100 : s.fever / G.FEVER_FULL * 100) + "%";
    if(ui.power.style.width !== full) ui.power.style.width = full;
    ui.slots.forEach((slot, i) => {
      const k = s.items[i], armed = !!k && s.armed === i, off = !G.canUse(s, i);
      const state = `${k || ""} ${armed} ${off}`;
      if(slot.shown === state) return;
      slot.shown = state;
      slot.icon.textContent = k ? ITEMS[k][0] : "";
      slot.name.textContent = armed ? "취소" : k ? ITEMS[k][1] : "";
      slot.b.className = "ark-slot" + (k ? "" : " empty") + (armed ? " armed" : "");
      slot.b.disabled = off;
      slot.b.setAttribute("aria-label", k ? `${i + 1}번 ${ITEMS[k][1]}${armed ? " 취소" : ""}` : `${i + 1}번 빈 칸`);
    });
  }

  // ── 결과 ──
  function finish(){
    const g = game, s = g.state, byTime = s.why === "time";
    const reason = byTime ? "시간 끝!" : "방주가 가득 찼어요!";
    mini.unloop();
    FX.tempo(1);
    FX.music(null);
    FX.sound("lose");
    buzz(80);
    g.texts = [];
    const box = el("div", "ark-full", reason);
    if(g.leftover) box.append(el("small", "", `남은 아이템 ${g.leftover.count}개 +${g.leftover.points}점`));
    g.layer.replaceChildren(box);
    draw();
    mini.later(()=>{
      if(game !== g) return;
      const top = ZODIAC[g.biggest];
      mini.page("pick", el("h3", "", reason),
        el("div", "ark-result-face", top[1]),
        el("p", "ark-nick", `가장 큰 친구: ${top[2]}`),
        el("div", "run-score", s.score + "점"),
        el("p", "ark-days", `${s.day}일 동안 항해했어요`),
        ...(s.stage ? [el("p", "ark-title", s.stage === 2 ? "🏅 아라랏산까지" : "🏅 비가 그친 바다까지")] : []),
        el("p", "run-sum", `최고\u00a0콤보\u00a0${s.best} · 명단\u00a0${s.boards}번 · 무지개\u00a0타임\u00a0${s.fevers}번 · 태운\u00a0동물\u00a0${s.pairs}쌍`),
        el("p", "exp-word", verse(ENDINGS[Math.floor(Math.random() * ENDINGS.length)])),
        button("bt-start", "🚢 다시 하기", ()=> play()),
        ...[window.Rank && Rank.submitButton("ark", s.score)].filter(Boolean),
        button("bt-back", "처음으로", mini.home));
    }, byTime ? 1000 : 900);
  }
})();
