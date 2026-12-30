// 혈맹 런 화면. roster.html의 members · el · avatarSvg · dropSvg · monName, battle-fx.js의 MonFx를 씁니다.
// DB 값은 textContent로만 넣습니다. 누구나 아무 몬이나 고를 수 있어서 기록은 남기지 않습니다.
(function(){
  const R = BloodRun, FX = MonFx;
  const GROUND = 292; // 캔버스에서 땅의 높이(위에서부터)
  const COLOR = {"A형":"#F0605A", "B형":"#4F8FE6", "O형":"#F2A91E", "AB형":"#9B6BD6"};
  // 달린 거리에 따라 바뀌는 배경
  const THEMES = [
    {name:"푸른 초장",     sky:["#A9DBF8","#EAF8FF"], far:"#C4E3A8", near:"#A9D38A", top:"#8CBF66", soil:"#B98A5A", mark:"#A2764A"},
    {name:"광야",          sky:["#FFD9A0","#FFF1D6"], far:"#EBC88E", near:"#DDB06A", top:"#D19A50", soil:"#B87D3C", mark:"#9E682E"},
    {name:"갈릴리 바닷가", sky:["#7FC4F2","#D4F1FF"], far:"#6FB7DF", near:"#4C9BCB", top:"#EAD9A6", soil:"#D2BC84", mark:"#B9A36C"},
    {name:"베들레헴의 밤", sky:["#1E2456","#5A5A9E"], far:"#3B4070", near:"#2E3360", top:"#4B5A52", soil:"#3A3F4A", mark:"#565C6A", stars:true}
  ];
  const THEME_LENGTH = 4200; // 화면 속 거리(약 200m)

  const box = el("div", "battle run");
  box.id = "run";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "혈맹 런");
  const head = el("div", "bt-head");
  const soundBtn = el("button", "", FX.isMuted() ? "🔇" : "🔊"), closeBtn = el("button", "", "×");
  soundBtn.type = closeBtn.type = "button";
  soundBtn.setAttribute("aria-label", "효과음 켜고 끄기");
  closeBtn.setAttribute("aria-label", "게임 닫기");
  head.append(el("b", "", "🩸 혈맹 런"), soundBtn, closeBtn);
  const body = el("div", "bt-body");
  box.append(head, body);
  document.body.appendChild(box);

  let opened = 0;
  let game = null; // {state, frame, last, spare, input, ui, face, hero}

  function stopLoop(){
    if(game){ cancelAnimationFrame(game.frame); clearTimeout(game.timer); game.frame = 0; }
  }
  function stop(){ stopLoop(); game = null; }
  function close(){ opened++; stop(); FX.music(null); box.hidden = true; document.body.style.overflow = ""; }

    // 1) 달릴 몬 고르기
  function choose(){
    stop();
    FX.music("ready");
    body.className = "bt-body pick";
    const grid = el("div", "bt-grid");
    Object.values(members).flat()
      .sort((a,b)=> String(a.data.name || "").localeCompare(String(b.data.name || ""), "ko"))
      .forEach(p => {
        const name = String(p.data.name || "(이름 없음)"), blood = String(p.data.blood || "");
        const btn = el("button", "bt-pick");
        btn.type = "button";
        const tag = el("small", "", R.BLOODS.includes(blood) ? blood : "?형");
        tag.style.color = COLOR[blood] || "#8E8E80";
        btn.append(faceNode(p.key, name, "bt-face"), el("span", "", monName(p.data)), tag);
        btn.onclick = ()=> R.BLOODS.includes(blood) ? ready(p, blood) : askBlood(p);
        grid.appendChild(btn);
      });
    body.replaceChildren(el("h3", "", "누가 달릴까요?"), grid);
    body.scrollTop = 0;
  }

  // 혈액형을 안 적은 사람은 이번 판에 달릴 혈맹을 고릅니다(저장하지 않음).
  function askBlood(p){
    const list = el("div", "run-bloods");
    R.BLOODS.forEach(blood => {
      const btn = el("button", "bt-big", blood);
      btn.type = "button";
      btn.style.background = COLOR[blood];
      btn.onclick = ()=> ready(p, blood);
      list.appendChild(btn);
    });
    body.replaceChildren(el("h3", "", monName(p.data) + ", 어느 혈맹으로 달릴까요?"), list);
    body.scrollTop = 0;
  }

  // 2) 설명과 시작 버튼
  function ready(p, blood){
    stop();
    FX.music("ready");
    body.className = "bt-body vs";
    const hero = el("div", "run-hero");
    const drop = el("div", "run-drop");
    drop.innerHTML = dropSvg(blood);
    hero.append(faceNode(p.key, String(p.data.name || "(이름 없음)"), "bt-face"), drop);
    const guide = el("ul", "run-guide");
    [`${blood} 방울만 먹어요. 기운이 차서 계속 달려요`, "다른 혈액형 방울이나 장애물(바위·가시·까마귀·불·구덩이·번개구름)에 닿으면 ❤️ -1", "❤️ 3개, 기운이 다 떨어져도 끝!",
     "⬆️ 점프(두 번까지) · ⬇️ 슬라이드(꾹)", "📖 성경책은 생명 회복·추가 (최대 5개), 🛡️ 전신갑주는 잠시 무적"].forEach(t => guide.appendChild(el("li", "", t)));
    const go = el("button", "bt-start", "🏃 달리기 시작!");
    go.type = "button";
    go.onclick = ()=> start(p, blood);
    const back = el("button", "bt-back", "다른 몬 고르기");
    back.type = "button";
    back.onclick = choose;
    body.replaceChildren(el("h3", "", `${monName(p.data)} · ${blood} 혈맹`), hero, guide, go, back);
    body.scrollTop = 0;
  }

  // 3) 달리기
  function start(p, blood){
    stop();
    FX.unlock();
    FX.sound("start");
    FX.music("run");
    body.className = "bt-body running";
    const hud = el("div", "run-hud");
    const hearts = el("span", "run-hearts"), points = el("strong"), gauge = el("div", "run-energy"), fill = el("i");
    gauge.appendChild(fill);
    const mine = el("span", "run-mine", blood + "만 먹기!");
    mine.style.background = COLOR[blood];
    hud.append(hearts, mine, points, gauge);
    const canvas = el("canvas", "run-canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pad = el("div", "run-pad");
    const slide = el("button", "run-btn slide", "⬇️ 슬라이드"), jump = el("button", "run-btn jump", "⬆️ 점프");
    slide.type = jump.type = "button";
    pad.append(slide, jump);
    body.replaceChildren(hud, canvas, pad);
    // 화면 비율에 맞춰 하늘과 땅을 늘려 빈 띠 없이 채웁니다.
    const tall = Math.max(320, Math.min(640, R.W * (canvas.clientHeight || R.H) / (canvas.clientWidth || R.W)));
    const up = Math.round((tall - R.H) * .72); // 게임 좌표를 아래로 내리는 만큼
    canvas.width = R.W * dpr;
    canvas.height = Math.round(tall) * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.translate(0, up);

    const input = {jump: false, slide: false};
    const pressJump = e => { e.preventDefault(); input.jump = true; };
    jump.addEventListener("pointerdown", pressJump);
    canvas.addEventListener("pointerdown", pressJump);
    slide.addEventListener("pointerdown", e => { e.preventDefault(); input.slide = true; slide.classList.add("on"); });
    ["pointerup","pointercancel","pointerleave"].forEach(type => slide.addEventListener(type, ()=>{ input.slide = false; slide.classList.remove("on"); }));

    // 사진이 있으면 사진, 없으면 이름으로 만든 그림
    const face = new Image(), photo = photos[p.key] || "";
    face.src = photo || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      avatarSvg(String(p.data.name || "(이름 없음)")).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '));
    game = {state: R.create(blood), frame: 0, last: 0, spare: 0, count: 2.4, input, ctx, face, photo: !!photo, p, blood, up, tall: Math.round(tall), bits: [], theme: 0,
      ui: {hearts, points, fill}};
    draw();
    game.frame = requestAnimationFrame(loop);
  }

  function loop(now){
    const g = game;
    if(!g) return;
    // 화면이 가려졌다 돌아와도 한꺼번에 달리지 않게 한 번에 0.1초까지만
    const passed = g.last ? Math.min(.1, (now - g.last) / 1000) : 0;
    g.last = now;
    if(g.count > 0) g.count -= passed; // 3, 2, 1
    else {
      g.spare += passed;
      while(g.spare >= 1 / 60){
        g.spare -= 1 / 60;
        const events = R.step(g.state, 1 / 60, g.input);
        g.input.jump = false;
        events.forEach(react);
        g.bits.forEach(b => { b.x += b.vx; b.y += b.vy; b.life -= 1 / 60; });
        g.bits = g.bits.filter(b => b.life > 0);
        if(g.state.over){ draw(); finish(); return; }
      }
    }
    draw();
    g.frame = requestAnimationFrame(loop);
  }

  function spark(text, x, y, n){
    for(let i = 0; i < n; i++) game.bits.push({text, x: x + 12, y: GROUND - y - 16, vx: (Math.random() - .5) * 4, vy: -Math.random() * 3, life: .5});
  }
  function react(e){
    if(e.type === "jump") FX.sound(e.double ? "jump2" : "jump");
    else if(e.type === "drop"){ FX.sound("drop"); spark("✨", e.x, e.y, 2); }
    else if(e.type === "wrong" || e.type === "hit"){
      FX.sound("hit");
      spark("💥", e.x, e.y, 5);
      game.note = {text: e.type === "wrong" ? e.blood + "은 내 피가 아니야!" : ({pit:"풍덩!", fire:"앗 뜨거!", bird:"까악!", cloud:"찌릿!"})[e.what] || "아야!", left: 1};
      if(navigator.vibrate) navigator.vibrate(60);
    }
    else if(e.type === "bible"){
      FX.sound("heal");
      spark("❤️", e.x, e.y, 5);
      game.note = {text: e.full ? "생명이 가득해요 (5개)" : "말씀으로 생명 +1", left: 1.2};
    }
    else if(e.type === "armor"){ FX.sound("armor"); spark("⭐", e.x, e.y, 8); game.note = {text: "전신갑주! 무적!", left: 1.6}; }
    else if(e.type === "section"){
      // 질주·느린 구간: 글자와 음악 빠르기로 알려 줍니다
      FX.tempo(e.kind === "fast" ? 1.3 : e.kind === "slow" ? .78 : 1);
      if(e.kind === "fast"){ FX.sound("start"); game.note = {text: "💨 질주 구간!", left: 1.4}; }
      if(e.kind === "slow"){ FX.sound("sleep"); game.note = {text: "🐢 천천히…", left: 1.4}; }
    }
    else if(e.type === "smash"){ FX.sound("block"); spark("✨", e.x, e.y, 4); }
  }

  // ── 그리기 ──
  function hill(ctx, offset, y, r, color){
    ctx.fillStyle = color;
    const gap = r * 1.7;
    for(let x = -(offset % gap) - r; x < R.W + r; x += gap){
      ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.fill();
    }
  }
  function drop(ctx, o, mine){
    const cx = o.x + o.w / 2, cy = GROUND - o.y - o.h / 2, r = o.w / 2;
    if(mine){
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.arc(cx, cy + 2, r + 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = COLOR[o.blood];
    ctx.beginPath();
    ctx.moveTo(cx, cy - o.h / 2 - 2);
    ctx.bezierCurveTo(cx + r * .4, cy - r * .9, cx + r, cy - r * .3, cx + r, cy + 3);
    ctx.arc(cx, cy + 3, r, 0, Math.PI);
    ctx.bezierCurveTo(cx - r, cy - r * .3, cx - r * .4, cy - r * .9, cx, cy - o.h / 2 - 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${o.blood === "AB형" ? 11 : 14}px 'Noto Sans KR',sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(o.blood.slice(0, -1), cx, cy + 4);
  }
  function thing(ctx, o, mine){
    const top = GROUND - o.y - o.h;
    if(o.type === "own" || o.type === "other"){ drop(ctx, o, o.blood === mine); return; }
    if(o.type === "rock"){
      ctx.fillStyle = "#7C7468";
      ctx.beginPath(); ctx.moveTo(o.x, GROUND); ctx.lineTo(o.x + 6, top + 8); ctx.lineTo(o.x + 16, top); ctx.lineTo(o.x + o.w - 4, top + 12); ctx.lineTo(o.x + o.w, GROUND); ctx.fill();
      ctx.fillStyle = "#9C9486"; ctx.fillRect(o.x + 9, top + 9, 8, 6);
    } else if(o.type === "thorn"){
      ctx.fillStyle = "#4E7A3A"; ctx.fillRect(o.x + 9, top + 6, 10, o.h - 6);
      ctx.fillStyle = "#38592A";
      for(let y = top + 6; y < GROUND - 6; y += 14){
        ctx.beginPath(); ctx.moveTo(o.x + 9, y); ctx.lineTo(o.x - 2, y + 5); ctx.lineTo(o.x + 9, y + 10); ctx.fill();
        ctx.beginPath(); ctx.moveTo(o.x + 19, y + 5); ctx.lineTo(o.x + 30, y + 10); ctx.lineTo(o.x + 19, y + 15); ctx.fill();
      }
    } else if(o.type === "bar"){
      const bottom = GROUND - o.y;
      ctx.fillStyle = "#8A5A36"; ctx.fillRect(o.x, -game.up, o.w, bottom + game.up);
      ctx.fillStyle = "#F4C542";
      for(let y = bottom - 30; y < bottom; y += 12) ctx.fillRect(o.x, y, o.w, 6);
      ctx.fillStyle = "#3A332E"; ctx.font = "400 13px 'Jua',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("숙여!", o.x + o.w / 2, bottom - 42);
    } else if(o.type === "bird"){
      const cx = o.x + o.w / 2, cy = top + o.h / 2, flap = Math.sin(game.state.t * 18) * 11;
      ctx.fillStyle = "#2F3138";
      ctx.beginPath(); ctx.ellipse(cx, cy, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 2, cy - 4); ctx.lineTo(cx + 12, cy - 8 - flap); ctx.lineTo(cx + 12, cy); ctx.fill();
      ctx.fillStyle = "#F2A91E"; ctx.beginPath(); ctx.moveTo(cx - 13, cy - 2); ctx.lineTo(cx - 23, cy + 2); ctx.lineTo(cx - 12, cy + 5); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx - 7, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
    } else if(o.type === "roller"){
      ctx.save();
      ctx.translate(o.x + o.w / 2, top + o.h / 2);
      ctx.rotate(-o.x / 17);
      ctx.fillStyle = "#8D8172"; ctx.beginPath(); ctx.arc(0, 0, o.w / 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5F564B"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(2, 3); ctx.lineTo(8, -10); ctx.moveTo(-4, 10); ctx.lineTo(10, 8); ctx.stroke();
      ctx.restore();
    } else if(o.type === "fire"){
      for(let i = 0; i < 4; i++){
        const x = o.x + 6 + i * 12.5, high = 20 + Math.sin(game.state.t * 14 + i * 2) * 7;
        ctx.fillStyle = "#F2542D";
        ctx.beginPath(); ctx.moveTo(x - 9, GROUND); ctx.quadraticCurveTo(x - 7, GROUND - high * .7, x, GROUND - high - 6); ctx.quadraticCurveTo(x + 8, GROUND - high * .6, x + 9, GROUND); ctx.fill();
        ctx.fillStyle = "#FFC53A";
        ctx.beginPath(); ctx.moveTo(x - 4, GROUND); ctx.quadraticCurveTo(x, GROUND - high, x + 5, GROUND); ctx.fill();
      }
    } else if(o.type === "pit"){
      ctx.fillStyle = "#2B2421"; ctx.fillRect(o.x, GROUND - 1, o.w, game.tall - game.up - GROUND + 1);
      ctx.fillStyle = "#4C9BCB"; ctx.fillRect(o.x + 3, GROUND + 30, o.w - 6, game.tall - game.up - GROUND - 30);
    } else if(o.type === "cloud"){
      const cx = o.x + o.w / 2, cy = top + o.h / 2;
      ctx.fillStyle = "#5B6178";
      [[-12,2,11],[0,-5,14],[13,2,11],[0,4,13]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = "#FFD83A"; ctx.beginPath(); ctx.moveTo(cx + 2, cy + 6); ctx.lineTo(cx - 7, cy + 19); ctx.lineTo(cx - 1, cy + 18); ctx.lineTo(cx - 4, cy + 28); ctx.lineTo(cx + 8, cy + 13); ctx.lineTo(cx + 2, cy + 14); ctx.fill();
    } else if(o.type === "fall"){
      const cx = o.x + o.w / 2, cy = top + o.h / 2;
      if(o.y > 6){ // 떨어질 자리 표시
        ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(cx, GROUND + 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 7, top - 4); ctx.lineTo(cx - 7, top - 20); ctx.moveTo(cx + 7, top - 2); ctx.lineTo(cx + 7, top - 15); ctx.stroke();
      }
      ctx.fillStyle = "#7C7468"; ctx.beginPath(); ctx.moveTo(cx - 15, cy + 4); ctx.lineTo(cx - 8, cy - 14); ctx.lineTo(cx + 9, cy - 13); ctx.lineTo(cx + 15, cy + 2); ctx.lineTo(cx + 5, cy + 16); ctx.lineTo(cx - 9, cy + 15); ctx.fill();
    } else if(o.type === "bible"){
      const cx = o.x + o.w / 2;
      ctx.fillStyle = "rgba(255,230,120," + (.45 + .25 * Math.sin(game.state.t * 8)) + ")";
      ctx.beginPath(); ctx.arc(cx, top + o.h / 2, o.w * .85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFF6DC"; ctx.fillRect(o.x + 4, top + 3, o.w - 4, o.h - 3);   // 책장
      ctx.fillStyle = "#7A3E26"; ctx.fillRect(o.x, top, o.w - 4, o.h - 3);           // 표지
      ctx.fillStyle = "#5C2C1A"; ctx.fillRect(o.x, top, 5, o.h - 3);
      ctx.fillStyle = "#FFD45C";                                                     // 십자가
      ctx.fillRect(o.x + 13, top + 6, 4, 19); ctx.fillRect(o.x + 8, top + 11, 14, 4);
    } else {
      ctx.font = "30px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🛡️", o.x + o.w / 2, top + o.h / 2);
    }
  }

  function draw(){
    const g = game, s = g.state, ctx = g.ctx;
    const index = Math.floor(s.dist / THEME_LENGTH) % THEMES.length, theme = THEMES[index];
    if(index !== g.theme){ g.theme = index; g.note = {text: theme.name, left: 1.4}; }
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(0, -g.up, R.W, g.tall);
    if(theme.stars){
      ctx.fillStyle = "#FFF6C8";
      for(let i = 0; i < 24; i++){
        const x = (i * 97 + 31 - s.dist * .04) % R.W;
        ctx.fillRect(x < 0 ? x + R.W : x, (i * 53) % 190 - g.up * .7, i % 5 ? 2 : 3, i % 5 ? 2 : 3);
      }
      ctx.font = "34px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("⭐", 290, 46);
    }
    hill(ctx, s.dist * .15, GROUND, 90, theme.far);
    hill(ctx, s.dist * .35 + 70, GROUND, 58, theme.near);
    ctx.fillStyle = theme.top; ctx.fillRect(0, GROUND, R.W, 14);
    ctx.fillStyle = theme.soil; ctx.fillRect(0, GROUND + 14, R.W, g.tall - g.up - GROUND - 14);
    ctx.fillStyle = theme.mark;
    for(let x = -(s.dist % 46); x < R.W; x += 46) ctx.fillRect(x, GROUND + 28, 22, 8);
    // 질주 구간의 바람 줄, 느린 구간의 흐릿한 막
    const kind = R.section(s);
    if(kind === "fast"){
      ctx.fillStyle = "rgba(255,255,255,.75)";
      for(let i = 0; i < 9; i++){
        const x = R.W - ((s.dist * 2.4 + i * 113) % (R.W + 80));
        ctx.fillRect(x, 30 + (i * 61) % 240, 44, 2.5);
      }
    } else if(kind === "slow"){
      ctx.fillStyle = "rgba(120,100,180,.16)"; ctx.fillRect(0, -g.up, R.W, g.tall);
    }

    s.objects.forEach(o => thing(ctx, o, s.blood));

    // 주인공: 얼굴만. 달릴 때 통통, 슬라이드하면 납작, 두 번 점프하면 빙글
    const h = s.sliding ? R.SLIDE : R.STAND, cx = R.RUNNER_X + R.RUNNER_W / 2;
    const bob = s.y === 0 && !s.sliding && g.count <= 0 ? Math.abs(Math.sin(s.t * 13)) * 4 : 0;
    const cy = GROUND - s.y - h / 2 - bob;
    ctx.save();
    ctx.translate(cx, cy);
    if(s.jumps === 2) ctx.rotate((s.t * 14) % (Math.PI * 2));
    if(s.armor > 0){
      ctx.fillStyle = "rgba(255,200,40," + (.35 + .25 * Math.sin(s.t * 12)) + ")";
      ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = s.safe > 0 && Math.floor(s.safe * 12) % 2 ? .3 : 1;
    const w = s.sliding ? 58 : 50, tall = s.sliding ? 30 : 50;
    if(g.face.complete && g.face.naturalWidth){
      if(g.photo){
        ctx.save();
        ctx.beginPath(); ctx.ellipse(0, 0, w / 2, tall / 2, 0, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(g.face, -w / 2, -tall / 2, w, tall);
        ctx.restore();
        ctx.strokeStyle = COLOR[s.blood]; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, 0, w / 2, tall / 2, 0, 0, Math.PI * 2); ctx.stroke();
      } else ctx.drawImage(g.face, -w / 2, -tall / 2, w, tall);
    }
    else { ctx.fillStyle = COLOR[s.blood]; ctx.beginPath(); ctx.arc(0, 0, h / 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();

    ctx.font = "16px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    g.bits.forEach(b => ctx.fillText(b.text, b.x, b.y));

    const label = (text, y, size) => {
      ctx.font = `400 ${size}px 'Jua',sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 5; ctx.strokeStyle = "#3A332E"; ctx.strokeText(text, R.W / 2, y);
      ctx.fillStyle = "#fff"; ctx.fillText(text, R.W / 2, y);
    };
    if(g.count > 0) label(g.count > .4 ? String(Math.ceil((g.count - .4) / .667)) : "달려!", 130, 56);
    else if(g.note && g.note.left > 0){ label(g.note.text, 60, 22); g.note.left -= 1 / 60; }

    g.ui.hearts.textContent = "❤️".repeat(Math.max(0, s.hearts)) + "🤍".repeat(Math.max(0, 3 - s.hearts));
    g.ui.points.textContent = R.score(s) + "점";
    g.ui.fill.style.width = s.energy + "%";
    g.ui.fill.style.background = s.energy > 50 ? "#5CC66F" : s.energy > 22 ? "#F3B63F" : "#EB5757";
  }

  // 4) 결과
  function finish(){
    const g = game, s = g.state, points = R.score(s), name = String(g.p.data.name || "(이름 없음)");
    stopLoop();
    FX.music(null);
    FX.sound("lose");
    g.timer = setTimeout(()=>{
      if(game !== g) return;
      body.className = "bt-body pick";
      const again = el("button", "bt-start", "🏃 다시 달리기"), other = el("button", "bt-back", "다른 몬 고르기");
      again.type = other.type = "button";
      again.onclick = ()=> start(g.p, g.blood);
      other.onclick = choose;
      const sum = el("p", "run-sum", `${Math.floor(s.dist / 20)}m 달림 · ${g.blood} 방울 ${s.drops}개`);
      body.replaceChildren(
        el("h3", "", s.reason === "life" ? "💔 생명을 다 썼어요" : "😵 기운이 다 떨어졌어요"),
        faceNode(g.p.key, name, "bt-face"), el("div", "run-score", points + "점"), sum, again, other);
      body.scrollTop = 0;
    }, 900);
  }

  function open(){
    FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
    soundBtn.textContent = FX.isMuted() ? "🔇" : "🔊";
    box.hidden = false;
    document.body.style.overflow = "hidden";
    stop();
    const id = ++opened;
    body.className = "bt-body pick";
    body.replaceChildren(el("h3", "", "몬을 불러오는 중…"));
    loadPhotos().then(()=>{ if(id === opened && !box.hidden) choose(); });
  }

  closeBtn.onclick = close;
  soundBtn.onclick = ()=> soundBtn.textContent = FX.toggleMute() ? "🔇" : "🔊";
  box.addEventListener("click", FX.unlock, true);
  document.addEventListener("keydown", e => {
    if(box.hidden) return;
    if(e.key === "Escape"){ e.stopImmediatePropagation(); close(); return; }
    if(!game || !game.frame) return;
    if(e.key === " " || e.key === "ArrowUp"){ e.preventDefault(); if(!e.repeat) game.input.jump = true; }
    if(e.key === "ArrowDown"){ e.preventDefault(); game.input.slide = true; }
  }, true);
  document.addEventListener("keyup", e => { if(e.key === "ArrowDown" && game) game.input.slide = false; });
  $("run-open").onclick = open;
})();
