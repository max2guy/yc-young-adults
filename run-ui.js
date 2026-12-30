// 혈맹 런 화면. roster.html의 members · el · avatarSvg · dropSvg · monName, battle-fx.js의 MonFx를 씁니다.
// DB 값은 textContent로만 넣습니다. 기록은 이 휴대폰(localStorage)에만 남습니다.
(function(){
  const R = BloodRun, FX = MonFx;
  const GROUND = 292; // 캔버스에서 땅의 높이(위에서부터)
  const COLOR = {"A형":"#F0605A", "B형":"#4F8FE6", "O형":"#F2A91E", "AB형":"#9B6BD6"};
  const BEST = "bloodrun-best";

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

  let game = null; // {state, frame, last, spare, input, ui, face, hero}

  function best(){
    try{ return JSON.parse(localStorage.getItem(BEST)) || {}; }catch(e){ return {}; }
  }
  function record(blood, name, points){
    const all = best();
    if(all[blood] && all[blood].score >= points) return false;
    all[blood] = {score: points, name};
    try{ localStorage.setItem(BEST, JSON.stringify(all)); }catch(e){}
    return true;
  }

  function board(){
    const all = best(), list = el("div", "run-board");
    list.appendChild(el("b", "", "🏆 이 휴대폰의 혈맹 기록"));
    R.BLOODS.slice().sort((a,b) => ((all[b] || {}).score || 0) - ((all[a] || {}).score || 0)).forEach(blood => {
      const row = el("div"), name = el("span", "", blood + " 혈맹");
      name.style.color = COLOR[blood];
      const r = all[blood];
      row.append(name, el("em", "", r ? String(r.name) : "도전자 없음"), el("strong", "", r ? r.score + "점" : "-"));
      list.appendChild(row);
    });
    return list;
  }

  function stopLoop(){
    if(game){ cancelAnimationFrame(game.frame); clearTimeout(game.timer); game.frame = 0; }
  }
  function stop(){ stopLoop(); game = null; }
  function close(){ stop(); FX.music(null); box.hidden = true; document.body.style.overflow = ""; }

  function avatar(name){
    const art = el("div", "bt-face");
    art.innerHTML = avatarSvg(name); // 이름으로 만든 고정 그림
    art.setAttribute("aria-hidden", "true");
    return art;
  }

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
        btn.append(avatar(name), el("span", "", monName(p.data)), tag);
        btn.onclick = ()=> R.BLOODS.includes(blood) ? ready(p, blood) : askBlood(p);
        grid.appendChild(btn);
      });
    body.replaceChildren(el("h3", "", "누가 달릴까요?"), grid, board());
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
    hero.append(avatar(String(p.data.name || "(이름 없음)")), drop);
    const guide = el("ul", "run-guide");
    [`${blood} 방울만 먹어요. 기운이 차서 계속 달려요`, "다른 혈액형 방울 · 바위 · 가시에 닿으면 ❤️ -1", "❤️ 3개, 기운이 다 떨어져도 끝!",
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

    const face = new Image();
    face.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      avatarSvg(String(p.data.name || "(이름 없음)")).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '));
    game = {state: R.create(blood), frame: 0, last: 0, spare: 0, count: 2.4, input, ctx, face, p, blood, up, tall: Math.round(tall), bits: [],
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
      game.note = {text: e.type === "wrong" ? e.blood + "은 내 피가 아니야!" : "아야!", left: 1};
      if(navigator.vibrate) navigator.vibrate(60);
    }
    else if(e.type === "bible"){
      FX.sound("heal");
      spark("❤️", e.x, e.y, 5);
      game.note = {text: e.full ? "생명이 가득해요 (5개)" : "말씀으로 생명 +1", left: 1.2};
    }
    else if(e.type === "armor"){ FX.sound("armor"); spark("⭐", e.x, e.y, 8); game.note = {text: "전신갑주! 무적!", left: 1.6}; }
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
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    const night = Math.min(1, s.t / 90); // 오래 달릴수록 노을
    sky.addColorStop(0, night < .5 ? "#A9DBF8" : "#8E86C9");
    sky.addColorStop(1, night < .5 ? "#EAF8FF" : "#FFD3A8");
    ctx.fillStyle = sky; ctx.fillRect(0, -g.up, R.W, g.tall);
    hill(ctx, s.dist * .15, GROUND, 90, "#C4E3A8");
    hill(ctx, s.dist * .35 + 70, GROUND, 58, "#A9D38A");
    ctx.fillStyle = "#8CBF66"; ctx.fillRect(0, GROUND, R.W, 14);
    ctx.fillStyle = "#B98A5A"; ctx.fillRect(0, GROUND + 14, R.W, g.tall - g.up - GROUND - 14);
    ctx.fillStyle = "#A2764A";
    for(let x = -(s.dist % 46); x < R.W; x += 46) ctx.fillRect(x, GROUND + 28, 22, 8);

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
    if(g.face.complete && g.face.naturalWidth) ctx.drawImage(g.face, -w / 2, -tall / 2, w, tall);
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
    const fresh = record(g.blood, monName(g.p.data), points);
    FX.sound(fresh ? "win" : "lose");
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
        avatar(name), el("div", "run-score", points + "점"), sum,
        el("p", "run-new", fresh ? `🎉 ${g.blood} 혈맹 새 기록!` : ""), again, other, board());
      body.scrollTop = 0;
    }, 900);
  }

  function open(){
    FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
    box.hidden = false;
    document.body.style.overflow = "hidden";
    choose();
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
