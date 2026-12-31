// 열두 달 케이크 화면. 계산은 cake.js, 틀은 mini.js, 소리는 battle-fx.js의 MonFx를 씁니다.
// roster.html의 el · MONTHS · cakeSvg만 쓰고, 청년 정보와 저장소는 건드리지 않습니다.
(function(){
  const G = CakeGame, FX = MonFx;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLORS = ["#BFE3F7","#B98A6A","#CBE8A8","#FFC3D5","#A9DDBF","#BFD3F2","#9FDCE8","#FF9EA0","#F6DC8A","#FFB37A","#D9B08C","#9FD3A8"];
  const INK = "#3A332E", LH = 30, GAP = 44, FALL = .12;
  const FONT = size => `${size}px 'Jua','Noto Sans KR',sans-serif`;
  // 계절: 0 겨울, 1 봄, 2 여름, 3 가을, 4 겨울밤
  const SEASON = [0,0,1,1,1,2,2,2,3,3,3,4];
  const SKY = [["#BFDDF5","#F1F8FF"], ["#BFE6F7","#FFF0F4"], ["#83CCF2","#E4F9F0"], ["#F5C48A","#FFF1D8"], ["#1B2250","#55549A"]]
    .map(pair => pair.map(hex => [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16))));
  const HILL = ["#E4EFF8", "#C9E6AE", "#A6D99A", "#E3B56C", "#3A3F6E"];
  const V = {
    time: "“범사에 기한이 있고 천하 만사가 다 때가 있나니” (전 3:1)",
    done: "“주의 은택으로 한 해를 관 씌우시니 주의 길에는 기름 방울이 떨어지며” (시 65:11)",
    bless: "“여호와는 네게 복을 주시고 너를 지키시기를 원하며” (민 6:24)",
    cheer: ["“이것들이 아침마다 새로우니 주의 성실하심이 크시도소이다” (애 3:23)",
      "“하나님이 모든 것을 지으시되 때를 따라 아름답게 하셨고” (전 3:11)"]
  };

  // 구절 표시가 줄 끝에서 갈라지지 않게 붙여 줍니다.
  const verse = text => el("p", "exp-word", text.replace(/ (\d+:\d+\))$/, "\u00a0$1"));

  let game = null, birth = 0, sprites = null;
  const mini = MiniGame.create({id: "cake", title: "🎂 열두 달 케이크", opener: "cake-open", home, stop: ()=>{ game = null; }, key});
  const newSeed = () => Math.floor(Math.random() * 4294967296);
  const art = (month, cls) => { const d = el("div", cls); d.innerHTML = cakeSvg(month); return d; }; // 고정 그림만

  // ── 처음 화면 ──
  function home(){
    game = null;
    birth = 0;
    FX.music("ready");
    const start = mini.button("bt-start", "", ()=> play(G.create(newSeed(), {birth})));
    start.hidden = true;
    const grid = el("div", "bt-grid");
    const picks = MONTHS.map(([name], i) => {
      const b = mini.button("bt-pick", "", ()=>{
        birth = i + 1;
        FX.sound("tap");
        picks.forEach((p, k) => { p.classList.toggle("cake-on", k === i); p.setAttribute("aria-pressed", String(k === i)); });
        start.textContent = `🎂 ${birth}월생으로 시작`;
        start.hidden = false;
        start.scrollIntoView?.({block: "nearest", behavior: still ? "auto" : "smooth"});
      });
      b.setAttribute("aria-pressed", "false");
      b.append(art(i + 1, "bt-face"), el("span", "", `${i + 1}월`), el("small", "cake-name", name));
      grid.appendChild(b);
      return b;
    });
    mini.page("pick", art(12, "cake-hero"), el("h3", "", "열두 달 케이크"),
      el("p", "exp-story", "1월부터 12월까지 케이크를 차곡차곡 쌓아요. 층이 움직일 때 화면을 톡! 어긋난 만큼 잘려 나가요. 딱 맞추면 다시 조금 넓어져요."),
      verse(V.time),
      el("h3", "", "내 생일 달을 골라 주세요"), grid,
      el("p", "exp-note", "내 생일 달 층은 금빛! 올리면 케이크가 넓어지고 점수는 3배예요."),
      start, mini.button("exp-menu", "그냥 시작", ()=>{ birth = 0; play(G.create(newSeed(), {birth: 0})); }),
      ...(window.Rank ? [Rank.viewButton("cake")] : []));
  }

  // ── 놀이 화면 ──
  function play(state){
    mini.stop();
    FX.unlock();
    FX.sound("start");
    FX.music("cake");
    document.activeElement?.blur?.();
    const wrap = el("div", "cake-wrap"), hud = el("div", "cake-hud"), stage = el("div", "cake-stage");
    const score = el("strong", "cake-score"), month = el("span", "cake-month"), year = el("span", "cake-year"), honey = el("span", "cake-honey", "🍯");
    honey.title = "여유 크림";
    const dots = el("div", "cake-dots");
    const marks = Array.from({length: 12}, () => dots.appendChild(el("i")));
    const top = el("div", "cake-row");
    top.append(score, month, honey, year);
    hud.append(top, dots);
    const canvas = el("canvas", "cake-canvas");
    canvas.setAttribute("aria-label", "케이크 쌓기. 화면을 누르거나 스페이스 키로 층을 놓아요.");
    stage.appendChild(canvas);
    wrap.append(hud, stage);
    mini.page("cake-play", wrap);

    const season = SEASON[0];
    game = {state, canvas, stage, ctx: canvas.getContext("2d"), ui: {score, month, year, honey, marks},
      cw: 0, ch: 0, scale: 1, ox: 0, H: 500, cam: 0, time: 0, month: 0, tag: null, fall: null, shake: 0, flash: 0,
      pieces: [], pops: [], bits: [], lit: Array(G.CANDLES).fill(true), done: 0, sky: SKY[season].map(c => c.slice()), air: []};
    wrap.addEventListener("pointerdown", e => { e.preventDefault(); if(!e.button) tap(); });
    wrap.addEventListener("contextmenu", e => e.preventDefault());
    if(!sprites) sprites = makeSprites();
    resize();
    for(let i = 0; i < (still ? 8 : 24); i++) game.air.push(airBit(season, Math.random() * game.H));
    hudUpdate();
    mini.loop(frame);
  }

  function tap(){
    const g = game;
    if(g) G.drop(g.state).forEach(react);
  }
  function key(e){
    if(!game) return;
    if(e.key === " " || e.key === "Enter" || e.key === "ArrowDown"){
      e.preventDefault();
      if(!e.repeat) tap();
    }
  }

  function hudUpdate(){
    const g = game, s = g.state, u = g.ui;
    u.score.textContent = s.score + "점";
    u.month.textContent = `${s.month}월 / 12층`;
    u.year.textContent = `${s.year}번째 해`;
    u.honey.classList.toggle("on", s.cream > .5);
    u.marks.forEach((m, i) => {
      m.className = (i < s.layers.length ? "on " : i === s.month - 1 ? "now " : "") + (i + 1 === s.birth ? "birth" : "");
    });
  }

  // 화면 속 높이(접시 윗면에서 h만큼 위)
  const ground = () => game.H - 46;
  const sy = h => ground() - h + game.cam;

  function pop(text, x, h, size, color, delay){
    game.pops.push({text, x, h, size, color, t: -(delay || 0)});
  }
  function crumbs(x, h, color, n){
    for(let i = 0; i < (still ? 3 : n); i++) game.bits.push({x, y: sy(h), vx: (Math.random() - .5) * 220, vy: -Math.random() * 180,
      g: 520, color: i % 3 ? color : "#FFF6DE", size: 3 + Math.random() * 3, life: .55, rot: Math.random() * 6});
  }

  function react(e){
    const g = game, s = g.state, n = s.layers.length;
    if(e.type === "place"){
      g.fall = {index: n - 1, from: e.from - e.layer.cx, t: 0};
      FX.sound("drop");
      if(!e.layer.perfect) g.flash = 0;
    }
    else if(e.type === "cut"){
      const p = e.piece;
      g.pieces.push({cx: p.cx, h: (n - 1) * LH, w: p.w, month: p.month, birth: p.month === s.birth, side: p.side, delay: FALL, vx: p.side * 46, vy: 0, dy: 0, rot: 0});
      crumbs(p.cx - p.side * p.w / 2, n * LH - 8, COLORS[p.month - 1], 8);
      if(!still) g.shake = Math.min(7, 2 + p.w / 14);
      FX.sound(p.w > 24 ? "hit" : "tap");
    }
    else if(e.type === "cream") pop("🍯 여유 크림!", s.layers[n - 1].cx, n * LH + 6, 15, "#B57A00", .2);
    else if(e.type === "perfect"){
      const layer = s.layers[n - 1];
      g.flash = .5;
      pop(e.combo > 1 ? `${e.combo}번 연속 딱!` : "딱!", layer.cx, n * LH + 14, 22 + Math.min(5, e.combo) * 2, "#E0521F");
      crumbs(layer.cx - layer.w / 2, n * LH, "#FFD45C", 6);
      crumbs(layer.cx + layer.w / 2, n * LH, "#FFD45C", 6);
      FX.sound(e.combo >= 3 ? "heal" : "item");
    }
    else if(e.type === "birth"){
      const layer = s.layers[n - 1];
      pop("내 생일 달!", layer.cx, n * LH + 46, 30, "#C98A00");
      for(let i = 0; i < 3; i++) crumbs(layer.cx + (i - 1) * layer.w / 3, n * LH, "#FFD45C", 8);
      FX.sound("power");
    }
    else if(e.type === "miss"){
      const side = e.cx > (s.layers[n - 1] || s.plate).cx ? 1 : -1;
      g.pieces.push({cx: e.cx, h: n * LH + GAP, w: e.w, month: e.month, birth: e.month === s.birth, side, delay: 0, vx: side * 30, vy: 0, dy: 0, rot: 0});
      pop("아이쿠!", 180, n * LH + GAP + 56, 30, "#D8453B");
      FX.music(null);
      FX.sound("lose");
      mini.later(failed, 1200);
    }
    else if(e.type === "complete"){
      FX.music("ready");
      FX.sound("praise");
    }
    else if(e.type === "blow"){
      for(let k = 0; k < e.count; k++){
        const on = g.lit.map((v, i) => v ? i : -1).filter(i => i >= 0);
        if(!on.length) break;
        const i = on[Math.floor(Math.random() * on.length)];
        g.lit[i] = false;
        const c = candleRow();
        for(let j = 0; j < (still ? 1 : 4); j++) g.bits.push({x: c.left + c.gap * (i + .5), y: c.y - 30, vx: (Math.random() - .5) * 30, vy: -30 - Math.random() * 30,
          g: -20, color: "rgba(150,150,160,.55)", size: 4 + Math.random() * 4, life: .8, round: true});
      }
      if(e.count) FX.sound("jump2");
    }
    else if(e.type === "done") celebrate();
    hudUpdate();
  }

  function celebrate(){
    const g = game;
    FX.music(null);
    FX.sound("win");
    g.done = .001;
    const cheer = el("div", "cake-cheer");
    cheer.append(el("b", "", "🎉 한 해 완성!"), el("p", "", V.done));
    g.stage.appendChild(cheer);
    confetti(still ? 20 : 90);
    mini.later(finished, 3600);
  }
  const PARTY = ["#FF5F7E","#FFC93C","#3DCB7A","#3FA9F5","#9B6BD6","#FF8A1C"];
  function confetti(n){
    for(let i = 0; i < n; i++) game.bits.push({x: Math.random() * 360, y: -10 - Math.random() * 120, vx: (Math.random() - .5) * 60, vy: 70 + Math.random() * 110,
      g: 20, color: PARTY[i % PARTY.length], size: 5 + Math.random() * 4, life: 4, rot: Math.random() * 6});
  }
  function firework(){
    const x = 50 + Math.random() * 260, y = game.H * (.12 + Math.random() * .3), color = PARTY[Math.floor(Math.random() * PARTY.length)];
    for(let i = 0; i < 22; i++){
      const a = Math.PI * 2 * i / 22, v = 90 + Math.random() * 40;
      game.bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 90, color, size: 3.5, life: .9, round: true});
    }
    FX.sound("block");
  }

  // ── 한 장면씩 ──
  function frame(dt){
    const g = game;
    if(!g) return;
    resize();
    G.step(g.state, dt).forEach(react);
    g.time += dt;
    const s = g.state, n = s.layers.length;
    if(g.month !== s.month && s.phase === "play"){
      g.month = s.month;
      g.tag = {text: `${s.month}월 · ${MONTHS[s.month - 1][0]}`, t: 0};
    }
    const want = Math.max(0, n * LH - (ground() - g.H * .54));
    g.cam += (want - g.cam) * Math.min(1, dt * 6);
    if(g.tag && (g.tag.t += dt) > 1) g.tag = null;
    if(g.fall) g.fall.t += dt;
    g.shake = Math.max(0, g.shake - dt * 24);
    g.flash = Math.max(0, g.flash - dt);

    g.pieces.forEach(p => {
      if(p.delay > 0){ p.delay -= dt; return; }
      p.vy += 900 * dt;
      p.cx += p.vx * dt;
      p.dy += p.vy * dt;
      p.rot += p.side * 2.6 * dt;
    });
    g.pieces = g.pieces.filter(p => sy(p.h) + p.dy < g.H + 80);
    g.pops.forEach(p => p.t += dt);
    g.pops = g.pops.filter(p => p.t < 1.1);
    g.bits.forEach(b => { b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if(b.rot !== undefined) b.rot += dt * 5; });
    g.bits = g.bits.filter(b => b.life > 0 && b.y < g.H + 20);

    if(g.done){
      const before = g.done;
      g.done += dt;
      if(!still && g.done < 3 && Math.floor(before / .55) !== Math.floor(g.done / .55)) firework();
    }

    // 배경 색은 계절을 따라 천천히 바뀝니다.
    const season = s.phase === "play" || s.phase === "over" ? SEASON[s.month - 1] : 4;
    g.sky.forEach((c, i) => c.forEach((v, k) => c[k] = v + (SKY[season][i][k] - v) * Math.min(1, dt * 2)));
    g.air.forEach((a, i) => {
      a.y += a.vy * dt;
      a.x += (a.vx + Math.sin(g.time * 2 + a.phase) * a.sway) * dt;
      if(a.y > g.H + 10 || a.x < -20 || a.x > 380) g.air[i] = airBit(season, -10);
    });
    // 12월: 별이 함께 내려옵니다.
    if(s.phase === "play" && s.month === 12 && !still && Math.random() < dt * 9)
      g.bits.push({x: s.x + (Math.random() - .5) * (s.width + 60), y: sy(n * LH + GAP + LH + 50), vx: 0, vy: 40, g: 40, star: true, size: 9 + Math.random() * 7, life: 1.1});
    draw();
  }

  function airBit(kind, y){
    const a = {kind, x: Math.random() * 360, y, phase: Math.random() * 6, vx: 0, vy: 20 + Math.random() * 20, sway: 14, size: 7 + Math.random() * 6};
    if(kind === 1){ a.vx = 10; a.sway = 26; }
    if(kind === 2){ a.vy = 190 + Math.random() * 90; a.vx = -12; a.sway = 0; }
    if(kind === 3){ a.vy = 30 + Math.random() * 25; a.sway = 40; a.size += 3; }
    return a;
  }

  // 자주 그리는 그림은 작은 캔버스에 미리 그려 둡니다.
  function sprite(size, paint){
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    x.translate(size / 2, size / 2);
    paint(x, size / 2);
    return c;
  }
  function makeSprites(){
    const oval = (color, rx, ry, turn) => sprite(32, x => { x.fillStyle = color; x.beginPath(); x.ellipse(0, 0, rx, ry, turn, 0, Math.PI * 2); x.fill(); });
    const star = sprite(32, x => {
      x.fillStyle = "#FFE27A";
      x.beginPath();
      for(let i = 0; i < 10; i++){
        const r = i % 2 ? 6 : 15, a = i * Math.PI / 5 - Math.PI / 2;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.fill();
    });
    return {
      air: [oval("#fff", 10, 10, 0), oval("#FF9FC0", 13, 8, .6), oval("rgba(70,140,220,.7)", 3, 14, .1), oval("#D9702E", 14, 7, -.5), oval("#fff", 7, 7, 0)],
      star,
      icons: MONTHS.map(([, icon]) => sprite(48, x => { x.font = "34px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(icon, 0, 3); }))
    };
  }

  function resize(){
    const g = game, cw = g.canvas.clientWidth || 360, ch = g.canvas.clientHeight || 500;
    if(cw === g.cw && ch === g.ch) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    g.cw = cw;
    g.ch = ch;
    g.canvas.width = Math.round(cw * dpr);
    g.canvas.height = Math.round(ch * dpr);
    // 낮은 화면에서도 위아래가 모두 보이도록 맞춥니다.
    g.scale = Math.min(cw / 360, ch / 390);
    g.ox = (cw - 360 * g.scale) / 2;
    g.H = ch / g.scale;
    g.dpr = dpr;
  }

  function round(x, left, top, w, h, r){
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath();
    x.moveTo(left + r, top);
    x.arcTo(left + w, top, left + w, top + h, r);
    x.arcTo(left + w, top + h, left, top + h, r);
    x.arcTo(left, top + h, left, top, r);
    x.arcTo(left, top, left + w, top, r);
    x.closePath();
  }

  // 케이크 한 층: 빵, 가운데 크림, 윗면 크림 물결
  function slab(x, cx, bottom, w, month, gold){
    const left = cx - w / 2, top = bottom - LH, color = gold ? "#FFD34D" : COLORS[month - 1];
    round(x, left, top, w, LH, 8);
    x.fillStyle = gold ? "#FFE89A" : "#FFF1D6";
    x.fill();
    x.fillStyle = color;
    x.fillRect(left + 1, bottom - 11, w - 2, 5);
    x.strokeStyle = gold ? "#A86F00" : "rgba(58,51,46,.75)";
    x.lineWidth = 1.6;
    x.stroke();
    // 물결: 너비에 맞춰 방울 수를 정합니다.
    const count = Math.max(1, Math.round(w / 18)), step = w / count;
    x.beginPath();
    x.moveTo(left, top + 8);
    x.arcTo(left, top, left + 8, top, Math.min(8, w / 2));
    x.lineTo(left + w - Math.min(8, w / 2), top);
    x.arcTo(left + w, top, left + w, top + 8, Math.min(8, w / 2));
    for(let i = count; i > 0; i--) x.quadraticCurveTo(left + step * (i - .5), top + (i % 2 ? 17 : 13), left + step * (i - 1), top + 8);
    x.closePath();
    x.fillStyle = color;
    x.fill();
    x.stroke();
    x.fillStyle = "rgba(255,255,255,.55)";
    if(w > 16){ round(x, left + 6, top + 2.5, w - 12, 3, 1.5); x.fill(); }
    if(gold){
      for(let i = 0; i < 3; i++){
        const size = 9 + 4 * Math.sin((still ? 0 : game.time * 5) + i * 2);
        x.drawImage(sprites.star, left + w * (.15 + i * .35) - size / 2, top - size / 2 + (i % 2) * 6, size, size);
      }
    }
  }
  // 달 장식과 "7월" 글씨. 층이 좁으면 옆에 씁니다.
  function label(x, cx, bottom, w, month, outside){
    const inside = w >= 84, y = bottom - 8;
    if(!inside && !outside) return;
    const right = cx + w / 2 + 52 < 360;
    const at = inside ? cx : right ? cx + w / 2 + 26 : cx - w / 2 - 26;
    x.drawImage(sprites.icons[month - 1], (inside ? cx - w / 2 + 8 : at - 24), bottom - 23, 20, 20);
    x.font = FONT(13);
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    x.lineWidth = 3;
    x.strokeStyle = "rgba(255,255,255,.9)";
    x.strokeText(month + "월", inside ? cx : at + 9, y);
    x.fillStyle = INK;
    x.fillText(month + "월", inside ? cx : at + 9, y);
  }

  function candleRow(){
    const s = game.state, top = s.layers[s.layers.length - 1] || s.plate;
    const width = Math.max(top.w, 176), cx = Math.max(width / 2 + 4, Math.min(356 - width / 2, top.cx));
    return {width, cx, left: cx - width / 2, gap: width / 12, y: sy(s.layers.length * LH), thin: top.w < 176};
  }
  function candles(x){
    const g = game, c = candleRow();
    if(c.thin){
      round(x, c.left - 2, c.y - 4, c.width + 4, 6, 3);
      x.fillStyle = "#fff";
      x.fill();
    }
    g.lit.forEach((on, i) => {
      const px = c.left + c.gap * (i + .5), base = c.y - (i % 2 ? 1 : 5), tall = 24;
      if(on){
        const flick = still ? 0 : Math.sin(g.time * 13 + i * 1.7);
        x.fillStyle = "rgba(255,200,60,.28)";
        x.beginPath();
        x.arc(px, base - tall - 7, 11 + flick, 0, Math.PI * 2);
        x.fill();
      }
      x.fillStyle = PARTY[i % PARTY.length];
      x.fillRect(px - 3, base - tall, 6, tall);
      x.fillStyle = "rgba(255,255,255,.7)";
      x.fillRect(px - 3, base - tall + 6, 6, 3);
      x.fillRect(px - 3, base - tall + 15, 6, 3);
      if(!on) return;
      const h = 12 + (still ? 0 : Math.sin(g.time * 17 + i) * 1.8);
      x.fillStyle = "#FF9A2E";
      x.beginPath();
      x.moveTo(px, base - tall - h - 1);
      x.quadraticCurveTo(px + 7, base - tall - 3, px, base - tall - 1);
      x.quadraticCurveTo(px - 7, base - tall - 3, px, base - tall - h - 1);
      x.fill();
      x.fillStyle = "#FFF3B0";
      x.beginPath();
      x.arc(px, base - tall - 4, 2.4, 0, Math.PI * 2);
      x.fill();
    });
  }

  function words(x, text, px, py, size, color){
    x.font = FONT(size);
    x.textAlign = "center";
    x.textBaseline = "middle";
    const half = (x.measureText(text).width || 0) / 2 + 6;
    px = Math.max(half, Math.min(360 - half, px));
    x.lineJoin = "round";
    x.lineWidth = 5;
    x.strokeStyle = "#fff";
    x.strokeText(text, px, py);
    x.fillStyle = color;
    x.fillText(text, px, py);
  }

  function draw(){
    const g = game, x = g.ctx, s = g.state, H = g.H, n = s.layers.length, k = g.dpr * g.scale;
    x.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    const sky = x.createLinearGradient(0, 0, 0, g.ch);
    g.sky.forEach((c, i) => sky.addColorStop(i, `rgb(${c.map(Math.round).join(",")})`));
    x.fillStyle = sky;
    x.fillRect(0, 0, g.cw, g.ch);

    // 먼 언덕은 화면 끝까지 채웁니다.
    const season = s.phase === "play" || s.phase === "over" ? SEASON[s.month - 1] : 4;
    const hill = (g.H - 40 + g.cam * .35) * g.scale;
    x.fillStyle = HILL[season];
    x.beginPath();
    x.ellipse(g.cw * .18, hill + 30, g.cw * .55, 70 * g.scale, 0, 0, Math.PI * 2);
    x.ellipse(g.cw * .86, hill + 44, g.cw * .5, 90 * g.scale, 0, 0, Math.PI * 2);
    x.fill();

    x.setTransform(k, 0, 0, k, g.ox * g.dpr, 0);
    if(season === 4){
      x.fillStyle = "#FFF6C2";
      for(let i = 0; i < 26; i++){
        x.globalAlpha = .45 + (still ? .3 : .45 * Math.abs(Math.sin(g.time * 1.4 + i)));
        x.fillRect((i * 137) % 360, (i * 89) % Math.round(H * .6), 2.4, 2.4);
      }
    }
    x.globalAlpha = .85;
    g.air.forEach(a => x.drawImage(sprites.air[a.kind], a.x - a.size / 2, a.y - a.size / 2, a.size, a.size));
    x.globalAlpha = 1;

    if(g.shake) x.translate((Math.random() - .5) * g.shake, (Math.random() - .5) * g.shake);
    // 접시와 받침
    const base = sy(0), half = s.plate.w / 2 + 16;
    if(base < H + 20){
      x.fillStyle = "#D9CBB0";
      round(x, 180 - 22, base + 6, 44, 22, 6); x.fill();
      round(x, 180 - 60, base + 24, 120, 10, 5); x.fill();
      x.fillStyle = "#FFFDF6";
      round(x, 180 - half, base, half * 2, 12, 6); x.fill();
      x.strokeStyle = "#B8A67F";
      x.lineWidth = 1.6;
      x.stroke();
    }

    let fallen = 0;
    s.layers.forEach((layer, i) => {
      let bottom = sy(i * LH), cx = layer.cx, squash = 1;
      if(g.fall && g.fall.index === i){
        const t = g.fall.t;
        if(t < FALL){
          const left = 1 - (t / FALL) * (t / FALL);
          fallen = GAP * left;
          bottom -= fallen;
        } else if(!still && t < FALL + .2) squash = 1 - .2 * Math.sin((t - FALL) / .2 * Math.PI);
      }
      if(bottom - LH > H + 10) return;
      x.save();
      x.translate(cx, bottom);
      x.scale(2 - squash, squash);
      slab(x, 0, 0, layer.w, layer.month, layer.birth);
      x.restore();
      label(x, cx, bottom, layer.w, layer.month, i === n - 1);
    });
    if(g.flash && n){
      const layer = s.layers[n - 1], grow = (.5 - g.flash) * 40;
      x.strokeStyle = `rgba(255,255,255,${g.flash * 2})`;
      x.lineWidth = 3;
      round(x, layer.cx - layer.w / 2 - grow, sy(n * LH) - grow / 2, layer.w + grow * 2, LH + grow, 10);
      x.stroke();
    }

    g.pieces.forEach(p => {
      x.save();
      x.translate(p.cx, sy(p.h) + p.dy - LH / 2 - (p.delay > 0 ? fallen : 0));
      x.rotate(p.rot);
      slab(x, 0, LH / 2, p.w, p.month, p.birth);
      x.restore();
    });

    if(s.phase === "play"){
      const bottom = sy(n * LH + GAP);
      x.fillStyle = "rgba(58,51,46,.14)";
      x.beginPath();
      x.ellipse(s.x, sy(n * LH) - 1, s.width / 2, 3.5, 0, 0, Math.PI * 2);
      x.fill();
      slab(x, s.x, bottom, s.width, s.month, s.month === s.birth);
      label(x, s.x, bottom, s.width, s.month, true);
      if(!n && s.year === 1) words(x, "화면을 톡!", 180, bottom - LH - 26, 19, INK);
    }
    if(s.phase === "candles" || s.phase === "done"){
      candles(x);
      if(s.phase === "candles"){
        const y = sy(n * LH);
        words(x, "초를 불어 주세요!", 180, y - 92, 24, "#E0521F");
        words(x, "화면을 톡톡!", 180, y - 64, 18, INK);
      }
    }

    g.bits.forEach(b => {
      x.globalAlpha = Math.min(1, b.life * 3);
      if(b.star){ x.drawImage(sprites.star, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); return; }
      x.fillStyle = b.color;
      if(b.round){ x.beginPath(); x.arc(b.x, b.y, b.size / 2 + 1, 0, Math.PI * 2); x.fill(); return; }
      x.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size * (.4 + .6 * Math.abs(Math.sin(b.rot || 0))));
    });
    x.globalAlpha = 1;

    g.pops.forEach(p => {
      if(p.t < 0) return;
      const grow = still ? 1 : p.t < .14 ? .5 + p.t / .14 * .7 : p.t < .24 ? 1.2 - (p.t - .14) * 2 : 1;
      x.globalAlpha = Math.min(1, (1.1 - p.t) * 4);
      words(x, p.text, p.x, sy(p.h) - p.t * 22, p.size * grow, p.color);
    });
    x.globalAlpha = 1;

    // 달 이름표(0.8초 보이고 사라짐)
    if(g.tag){
      x.globalAlpha = Math.max(0, Math.min(1, g.tag.t * 8, (1 - g.tag.t) * 5));
      x.font = FONT(18);
      const w = (x.measureText(g.tag.text).width || 120) + 32;
      round(x, 180 - w / 2, 14, w, 32, 16);
      x.fillStyle = "#fff";
      x.fill();
      x.strokeStyle = COLORS[s.month - 1];
      x.lineWidth = 3;
      x.stroke();
      x.fillStyle = INK;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(g.tag.text, 180, 31);
      x.globalAlpha = 1;
    }
  }

  // ── 결과 ──
  function finished(){
    const s = game.state;
    mini.stop();
    const again = mini.button("bt-start", "🎂 다음 해로 이어서", ()=> play(G.nextYear(s, newSeed())));
    mini.page("pick", art(12, "cake-hero"), el("h3", "", "🎉 한 해 완성!"),
      el("div", "run-score", s.score + "점"),
      el("p", "run-sum", `딱 맞은 횟수 ${s.perfects}번 · 완성한 해 ${s.year}년`),
      verse(V.done), verse(V.bless),
      again,
      ...[window.Rank && Rank.submitButton("cake", s.score)].filter(Boolean),
      mini.button("exp-menu", "처음부터 다시", ()=> play(G.create(newSeed(), {birth: s.birth}))),
      mini.button("bt-back", "처음으로", mini.home));
  }
  function failed(){
    const s = game.state, n = s.layers.length;
    mini.stop();
    const reached = n ? `${n}월까지 쌓았어요` : "1월 층을 놓쳤어요";
    mini.page("pick", art(n || 1, "cake-hero cake-tilt"), el("h3", "", "아이쿠, 케이크가 기울었어요"),
      el("p", "run-sum", s.year > 1 ? `${s.year}번째 해, ${reached}` : reached),
      el("div", "run-score", s.score + "점"),
      verse(V.cheer[Math.floor(Math.random() * V.cheer.length)]),
      mini.button("bt-start", "🎂 다시 쌓기", ()=> play(G.create(newSeed(), {birth: s.birth}))),
      ...[window.Rank && Rank.submitButton("cake", s.score)].filter(Boolean),
      mini.button("bt-back", "처음으로", mini.home));
  }
})();
