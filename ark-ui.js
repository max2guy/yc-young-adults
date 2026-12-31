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
    "🗓️ 한 번 떨어뜨리면 하루! 40일째에 비가 그치고, 150일째에 아라랏산에 닿아요.",
    "📋 탑승 명단을 채우면 흔들기를 하나 받아요.",
    "🌊 파도, 💨 바람, ☀️ 햇살(점수 2배)이 찾아와요.",
    "💤 잠꾸러기는 옆에서 합치면 깨어나요."
  ];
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

  function stop(){ game = null; }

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
      });
      b.setAttribute("aria-pressed", "false");
      b.append(el("span", "ark-face", icon), el("span", "", name));
      grid.appendChild(b);
    });
    const how = el("div", "ark-how");
    HOW.forEach(t => how.appendChild(el("p", "", t)));
    mini.page("pick", art,
      el("p", "exp-story", "큰비가 시작됐어요! 동물을 방주에 태워 주세요. 같은 동물 둘이 닿으면 다음 띠 동물이 돼요."),
      how,
      chain,
      el("p", "exp-note", "누르고 좌우로 옮긴 뒤 떼면 떨어져요. 점선 위까지 쌓이면 끝나요."),
      el("h3", "", "내 띠를 골라 보세요"), grid, start,
      ...(window.Rank ? [Rank.viewButton("ark")] : []),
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

    const hud = el("div", "ark-hud");
    const score = el("strong", "", "0");
    const next = el("canvas", "ark-next");
    const best = el("span", "ark-best", "");
    const cell = (label, node) => { const c = el("div", "ark-cell"); c.append(el("small", "", label), node); return c; };
    const day = el("span", "ark-day"), bar = el("span", "ark-bar"), fill = el("i"), want = el("span", "ark-want");
    bar.append(fill);
    const voyage = el("div", "ark-voyage"), trip = el("div", "ark-trip");
    trip.append(day, bar);
    voyage.append(trip, want);
    hud.append(cell("점수", score), cell("다음", next), cell("최고", best), voyage);

    const stage = el("div", "ark-stage"), canvas = el("canvas", "ark-canvas"), layer = el("div", "ark-layer");
    canvas.setAttribute("aria-label", "방주. 좌우 화살표로 옮기고 스페이스로 떨어뜨려요.");
    stage.append(canvas, layer);

    const dove = el("button", "ark-dove"), meter = el("i"), label = el("span");
    dove.type = "button";
    dove.append(meter, label);
    dove.addEventListener("pointerdown", e => { e.preventDefault(); sendDove(); });
    dove.onclick = e => { if(!e.detail) sendDove(); }; // 키보드로 누른 경우
    const shake = el("button", "ark-shake");
    shake.type = "button";
    shake.addEventListener("pointerdown", e => { e.preventDefault(); doShake(); });
    shake.onclick = e => { if(!e.detail) doShake(); };
    const tools = el("div", "ark-tools");
    tools.append(dove, shake);
    mini.body.replaceChildren(hud, stage, tools);

    const state = G.create(Math.floor(Math.random() * 2147483000) + 1, mine);
    const g = game = {
      state, canvas, ctx: canvas.getContext("2d"), stage, layer, ui: {score, next, best, dove, meter, label, shake, day, bar, fill, want},
      aim: G.W / 2, pointer: null, spare: 0, time: 0, low: 0, sky: 0, rain: 1, land: 0, tilt: 0, sleepSeen: false,
      bits: [], texts: [], flying: [], pops: new Map(), sprites: new Map(), w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0,
      nextShown: null, biggest: Math.max(state.cur, state.next)
    };

    const aim = e => {
      const r = canvas.getBoundingClientRect();
      g.aim = Math.max(0, Math.min(G.W, (e.clientX - r.left - g.ox) / g.scale));
    };
    stage.addEventListener("pointerdown", e => {
      e.preventDefault();
      if(g.pointer !== null || e.button > 0) return;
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
  function sendDove(){
    if(game && !game.state.over) G.dove(game.state).forEach(react);
  }

  function doShake(){
    if(game && !game.state.over) G.shake(game.state).forEach(react);
  }

  function key(e){
    const g = game;
    if(!g || g.state.over || e.metaKey || e.ctrlKey || e.altKey) return;
    if(e.key === "ArrowLeft" || e.key === "ArrowRight"){
      e.preventDefault();
      const held = G.clampX(g.state.cur, g.aim);
      g.aim = G.clampX(g.state.cur, held + (e.key === "ArrowLeft" ? -12 : 12));
    } else if(e.key === " " || e.key === "ArrowDown"){
      e.preventDefault();
      if(!e.repeat) release();
    } else if(e.code === "KeyD"){ // 한글 자판에서도 되게
      e.preventDefault();
      if(!e.repeat) sendDove();
    } else if(e.code === "KeyS"){
      e.preventDefault();
      if(!e.repeat) doShake();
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
      say("💤 잠꾸러기예요!", G.W / 2, 150, 22, "#CFE3FF", 2.6);
      say("옆에서 합치면 깨어나요", G.W / 2, 180, 19, "#fff", 2.6);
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
    game.texts.push({text, x, y, size, color: color || "#fff", life: life || 1, full: life || 1});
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

  function react(e){
    const g = game;
    if(!g) return;
    if(e.type === "drop"){
      FX.sound("drop");
      g.biggest = Math.max(g.biggest, e.tier);
    } else if(e.type === "merge" || e.type === "boost"){
      g.biggest = Math.max(g.biggest, e.tier);
      g.pops.set(e.id, 0);
      sparks(e.x, e.y, PASTEL[e.tier], 10 + e.tier * 2, 90 + e.tier * 16);
      say("+" + e.points, e.x, e.y - e.r * .5, 17 + Math.min(e.tier, 8), e.mine ? "#FFE27A" : "#fff", .8);
      if(e.type === "boost"){
        FX.sound("power");
        say(g.state.mine < 0 ? "무지개 별이 도와줬어요!" : "내 띠 친구가 도와줬어요!", G.W / 2, 130, 23, "#FFE27A", 1.5);
      } else {
        const combo = e.combo >= G.COMBO_MAX ? "appear" : e.combo >= 3 ? "item" : e.combo === 2 ? "jump2" : "";
        FX.sound(combo || (e.tier < 4 ? "jump" : e.tier < 7 ? "item" : "heal"));
      }
      if(e.type === "merge" && e.combo >= 2){
        const top = e.combo === G.COMBO_MAX;
        say(top ? "5연속! 대단해요!" : e.combo + "연속!", e.x, e.y - e.r - 16, e.combo >= 3 ? 30 + Math.min(e.combo, 5) * 2 : 28, "#FF9F5A", top ? 1.5 : 1);
        if(top) sparks(e.x, e.y, "#FF9F5A", 44, 320);
      }
      if(e.mine){
        FX.sound("armor");
        sparks(e.x, e.y, "#FFC93C", 28, 260);
        say("✨ 내 띠 탄생! ✨", G.W / 2, 160, 30, "#FFE27A", 1.8);
      }
      if(e.tier >= 6){ buzz(35); if(!still && g.stage.animate) g.stage.animate([0, -5, 5, -3, 3, 0].map(x => ({transform: `translateX(${x}px)`})), {duration: 260}); }
    } else if(e.type === "special"){
      say(g.state.mine < 0 ? "곧 무지개 별 공이 와요 ⭐" : "곧 내 띠 공이 와요 ✨", G.W / 2, 112, 18, "#FFE27A", 1.3);
    } else if(e.type === "doveReady"){
      FX.sound("appear");
      say("🕊️ 비둘기가 왔어요!", G.W / 2, 190, 23, "#fff", 1.4);
    } else if(e.type === "dove"){
      FX.sound("praise");
      e.removed.forEach((b, i) => {
        g.flying.push({x: b.x, y: b.y, r: b.r, tier: b.tier, t: -i * .05});
        sparks(b.x, b.y, "#fff", 6, 70);
      });
      g.flying.push({x: G.W + 30, y: 200, r: 24, tier: null, t: 0});
      say(`${ZODIAC[e.tier][1]} 친구들은 선실로!`, G.W / 2, 140, 21, "#fff", 1.4);
    } else if(e.type === "rainbow"){
      FX.sound("win");
      buzz(120);
      sparks(e.x, e.y, "#FF7AA8", 36, 300);
      rainbow(e.pair);
    } else if(e.type === "stage"){
      stageCard(e);
    } else if(e.type === "weather"){
      weather(e);
    } else if(e.type === "boarded"){
      FX.sound("praise");
      const [name, icon] = ZODIAC[e.tier];
      say(`${icon} ${name} ${e.count > 1 ? "둘" : "하나"} 탑승 완료!`, G.W / 2, 215, 24, "#B8F5C4", 1.6);
      say(`+${e.points}${e.tool ? " · 흔들기 +1" : ""}`, G.W / 2, 245, 19, "#fff", 1.6);
      g.ui.want.animate?.([1, 1.25, .95, 1.1, 1].map(x => ({transform: `scale(${x})`})), {duration: 500});
    } else if(e.type === "shake"){
      FX.sound("lunge");
      buzz(60);
    } else if(e.type === "wake"){
      FX.sound("tap");
      sparks(e.x, e.y, "#CFE3FF", 8, 90);
      say("깼어요!", e.x, e.y - G.radius(e.tier) - 8, 17, "#CFE3FF", .9);
    }
  }

  function weather(e){
    const at = (text, color) => say(text, G.W / 2, 125, 23, color, 1.5);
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
    card.setAttribute("role", "status");
    card.append(el("b", "", title), el("p", "", verse(word)));
    card.style.top = Math.round(g.oy + (G.DECK + 4) * g.scale) + "px"; // 든 동물을 가리지 않게 갑판선 바로 아래
    g.layer.appendChild(card);
    FX.sound("win");
    const gift = e.stage === 1 ? (e.points === 500 ? " · 비둘기 +1" : "") : (e.points === 1500 ? " · 흔들기 +1" : "");
    say("+" + e.points + gift, G.W / 2, 230, 24, "#FFE27A", 1.6);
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
    g.texts.forEach(t => { t.y -= 22 * dt; t.life -= dt; });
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
    const ctx = c.getContext("2d"), m = r + 2, special = tier === G.SPECIAL;
    const gold = special && mine >= 0;
    const fill = ctx.createRadialGradient(m - r * .35, m - r * .4, r * .1, m, m, r);
    if(special && !gold){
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
    ctx.fillText(special ? (mine < 0 ? "⭐" : ZODIAC[mine][1]) : ZODIAC[tier][1], m, m + r * .07);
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

  // 방주 위쪽 하늘의 날씨 알약. 든 동물의 반대쪽에 그립니다.
  function pill(ctx, s){
    const w = s.weather;
    if(!w) return;
    const left = w.left > 0 ? ` ${w.left}번` : "";
    const arrow = w.dir < 0 ? "←" : "→";
    let text = w.kind === "wind" ? `💨 바람 ${arrow}${left}` : w.kind === "sun" ? `☀️ 점수 2배${left}` : "🌊 파도";
    if(w.kind === "wave" && still && w.on) text += Math.sin(Math.PI * 3 * (w.t - G.WAVE_WARN) / G.WAVE_TIME) * w.dir < 0 ? " ←" : " →";
    ctx.font = "400 17px 'Jua','Noto Sans KR',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const wide = ctx.measureText(text).width + 20;
    const x = G.clampX(s.cur, game.aim) + G.radius(s.cur) > G.W - wide - 6 ? 64 : G.W - wide - 2;
    ctx.fillStyle = "rgba(46,36,70,.82)";
    ctx.beginPath();
    ctx.arc(x + 13, 17, 13, Math.PI / 2, Math.PI * 1.5);
    ctx.arc(x + wide - 13, 17, 13, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x + wide / 2, 18);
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

    g.bits.forEach(b => {
      ctx.globalAlpha = Math.min(1, b.life * 3);
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.size / 2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.restore();

    // 든 동물과 떨어질 길(기울이지 않습니다)
    if(!s.over && s.cool <= 0){
      const r = G.radius(s.cur), x = G.clampX(s.cur, g.aim), y = Math.max(G.DROP_Y, r);
      const way = G.path(s, x), end = way[way.length - 1];
      ctx.strokeStyle = "rgba(94,55,24,.45)"; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.moveTo(x, y + r);
      way.forEach(([px, py]) => { if(py + r > y + r) ctx.lineTo(px, py + r); });
      ctx.lineTo(end[0], end[1] + r);
      ctx.stroke();
      ctx.setLineDash([]);
      const bob = still ? 0 : Math.sin(g.time * 5) * 1.6;
      ball(ctx, s.cur, x, y + bob, r, 0);
      if(s.curSleep) doze(ctx, x, y + bob, r, 0);
    }
    pill(ctx, s);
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
    put(ui.score, String(s.score));
    put(ui.best, ZODIAC[g.biggest][1]);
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
      ui.next.setAttribute("aria-label", s.next === G.SPECIAL ? (mine < 0 ? "무지개 별 공" : "내 띠 공") : ZODIAC[s.next][0] + (s.nextSleep ? " (잠꾸러기)" : ""));
    }
    const fill = s.dove ? 100 : Math.round(s.doveCount / G.DOVE_EVERY * 100);
    put(ui.label, s.dove ? "🕊️ 비둘기 보내기" : `🕊️ 비둘기 ${G.DOVE_EVERY - s.doveCount}번 뒤`);
    ui.meter.style.width = fill + "%";
    ui.dove.disabled = !s.dove;
    put(ui.shake, `↔️ 흔들기 ×${s.shakes}`);
    ui.shake.disabled = !G.canShake(s);
    put(ui.day, `${["🌧️", "⛵", "⛰️"][s.stage]} ${s.day}일`);
    ui.bar.hidden = s.stage === 2;
    const from = s.stage ? G.RAIN_DAYS : 0, to = s.stage ? G.ARARAT_DAY : G.RAIN_DAYS;
    ui.fill.style.width = Math.min(100, (s.day - from) / (to - from) * 100) + "%";
    const [name, icon] = ZODIAC[s.want.tier];
    put(ui.want, `📋 ${icon} ${name} ${s.want.got}/${s.want.need}`);
  }

  // ── 결과 ──
  function finish(){
    const g = game, s = g.state;
    mini.unloop();
    FX.music(null);
    FX.sound("lose");
    buzz(80);
    g.texts = [];
    g.layer.replaceChildren(el("div", "ark-full", "방주가 가득 찼어요!"));
    draw();
    mini.later(()=>{
      if(game !== g) return;
      const top = ZODIAC[g.biggest];
      mini.page("pick", el("h3", "", "방주가 가득 찼어요!"),
        el("div", "ark-result-face", top[1]),
        el("p", "ark-nick", `가장 큰 친구: ${top[2]}`),
        el("div", "run-score", s.score + "점"),
        el("p", "ark-days", `${s.day}일 동안 항해했어요`),
        ...(s.stage ? [el("p", "ark-title", s.stage === 2 ? "🏅 아라랏산까지" : "🏅 비가 그친 바다까지")] : []),
        el("p", "run-sum", `명단 ${s.boards}번 · 태운 동물 ${s.pairs}쌍 · 무지개 ${s.rainbows}번`),
        el("p", "exp-word", verse(ENDINGS[Math.floor(Math.random() * ENDINGS.length)])),
        button("bt-start", "🚢 다시 하기", ()=> play()),
        ...[window.Rank && Rank.submitButton("ark", s.score)].filter(Boolean),
        button("bt-back", "처음으로", mini.home));
    }, 900);
  }
})();
