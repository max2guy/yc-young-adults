// 혈맹런 원정대 화면. 게임 계산은 run.js, roster.html의 el · $ 와 battle-fx.js의 MonFx를 씁니다.
// 청년 정보는 쓰지 않고, 캐릭터는 모두 새로 지은 것입니다. 말씀은 개역개정.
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

  // 캐릭터: 모두 새로 지은 이름과 직접 그린 얼굴(얼굴만)
  const HEROES = [
    {id:"tea",    name:"밀크티몬",     blood:"A형",  grade:"보통", role:"지원", verse:["아무 것도 염려하지 말고 … 기도와 간구로", "빌 4:6"], line:"신중하고 꼼꼼한 완벽주의자. 사소한 실수에도 밤잠을 설치지만 친구들을 세심하게 챙겨요."},
    {id:"pop",    name:"칠리팝몬",     blood:"B형",  grade:"보통", role:"폭발", verse:["주의 영이 계신 곳에는 자유가 있느니라", "고후 3:17"], line:"어디로 튈지 모르는 자유로운 말썽꾸러기. 위기에는 기발한 생각이 번쩍!"},
    {id:"knight", name:"계피대장몬",   blood:"O형",  grade:"특별", role:"돌격", verse:["강하고 담대하라", "수 1:9"], line:"단순하고 호탕한 리더. 동료를 아끼고 언제나 맨 앞에 서요."},
    {id:"mint",   name:"민초카카오몬", blood:"AB형", grade:"보통", role:"전략", verse:["지혜가 부족하거든 … 하나님께 구하라", "약 1:5"], line:"멍하게 엉뚱한 말을 하다가도 결정적일 때는 냉철해지는 4차원 천재."},
    {id:"silver", name:"은설탕몬",     blood:"",     grade:"전설", role:"Rh-", verse:["잃은 것을 찾아내기까지 찾아다니지 아니하겠느냐", "눅 15:4"], line:"달빛 아래서만 태어난 은빛 친구. 잘 섞이지 못해 외롭지만 결정적인 순간의 열쇠를 쥐고 있어요."}
  ];
  const byId = id => HEROES.find(h => h.id === id);

  const face = (skin, extra) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96">`
    + `<circle cx="24" cy="27" r="19" fill="${skin}"/>` + extra + `</svg>`;
  const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color || "#3A332E"}" stroke-width="${width || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const eye = (x, y, color) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${color || "#3A332E"}"/><circle cx="${x + .9}" cy="${y - .9}" r=".9" fill="#fff"/>`;
  const cheeks = `<ellipse cx="13" cy="32" rx="3.4" ry="2" fill="#FF8A8A" opacity=".55"/><ellipse cx="35" cy="32" rx="3.4" ry="2" fill="#FF8A8A" opacity=".55"/>`;
  const FACES = {
    tea: face("#E3C29C", `<path d="M5 25C5 2 43 2 43 25C36 14 28 17 24 10C20 17 12 14 5 25z" fill="#7A5236"/>`
      + eye(17, 27) + eye(31, 27) + `<g fill="none" stroke="#C9A227" stroke-width="1.6"><circle cx="17" cy="27" r="6"/><circle cx="31" cy="27" r="6"/></g>`
      + line("M23 27h2", "#C9A227", 1.6) + line("M37 30q5 6 1 13", "#C9A227", 1.2) + line("M20 37q4 2.5 8 0") + cheeks),
    pop: face("#FFAD72", `<path d="M7 20L5 6l11 7 3-11 7 10 8-9 1 11 10-4-4 13C32 13 15 13 7 20z" fill="#E8392F"/>`
      + `<circle cx="11" cy="12" r="2.4" fill="#FFD23A"/><circle cx="26" cy="9" r="2.4" fill="#3DDC84"/><circle cx="37" cy="14" r="2.4" fill="#35B8FF"/>`
      + eye(17, 27) + line("M28 27q3-3.5 6 0") + `<path d="M18 34q6 9 12 0z" fill="#8E3B3B"/><path d="M22 38q3 6 6 0z" fill="#FF6F7D"/>` + cheeks),
    knight: face("#D99A5B", `<path d="M20 9C18 1 30-2 36 3c-6 0-7 4-8 7z" fill="#D7372F"/><path d="M5 22C10 8 38 8 43 22l-2 3C32 15 16 15 7 25z" fill="#B7332C"/>`
      + `<circle cx="24" cy="15" r="3" fill="#FFD45C"/>` + line("M12 23l9 2M36 23l-9 2", "#5A2E12", 2.6) + eye(17, 29) + eye(31, 29)
      + `<path d="M15 35h18q-2 9-9 9t-9-9z" fill="#8E3B3B"/><path d="M16 35h16v3H16z" fill="#fff"/>` + cheeks),
    mint: face("#9FE3C8", `<path d="M24 8a19 19 0 0 1 0 38z" fill="#6A4636"/><path d="M5 25C5 4 24 5 24 8v10C18 17 10 18 5 25z" fill="#4FBF9A"/><path d="M43 25C43 4 24 5 24 8v10c6-1 14 0 19 7z" fill="#3D2418"/>`
      + eye(17, 28, "#C98A12") + eye(31, 28, "#35B8FF") + line("M21 37h6", "#fff", 2) + cheeks),
    silver: face("#DCE3EE", `<path d="M6 24C8 3 40 3 42 24C34 12 30 20 24 13C18 20 14 12 6 24z" fill="#9AA7C2"/>`
      + `<path d="M27 3a7 7 0 1 0 6 11 6 6 0 0 1-6-11z" fill="#FFE38A"/>` + line("M14 27q3 3 6 0M28 27q3 3 6 0", "#4A5578", 2.2)
      + line("M20 36q4 2 8 0", "#4A5578") + `<path d="M10 36l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1zM39 34l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#fff"/>`)
  };
  const faceUrl = id => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(FACES[id]);
  function portrait(id, cls){
    const art = el("div", cls);
    const img = el("img");
    img.src = faceUrl(id);
    img.alt = "";
    art.appendChild(img);
    return art;
  }

  // ── 저장(이 브라우저에만) ──
  const load = (key, fallback) => { try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; }catch(e){ return fallback; } };
  const save = (key, value) => { try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){} };
  const hasSilver = () => load("exp-silver", false);
  const today = () => new Date().toLocaleDateString("sv-SE");

  // ── 틀 ──
  const box = el("div", "battle run");
  box.id = "run";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "혈맹런 원정대");
  const head = el("div", "bt-head");
  const homeBtn = el("button", "bt-rule", "처음"), soundBtn = el("button", "", FX.isMuted() ? "🔇" : "🔊");
  const closeBtn = el("button", "", "×");
  homeBtn.type = soundBtn.type = closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "게임 닫기");
  soundBtn.setAttribute("aria-label", "효과음 켜고 끄기");
  head.append(el("b", "", "🩸 혈맹런 원정대"), homeBtn, soundBtn, closeBtn);
  const body = el("div", "bt-body");
  box.append(head, body);
  document.body.appendChild(box);
  let game = null, party = [];

  function stopLoop(){ if(game){ cancelAnimationFrame(game.frame); clearTimeout(game.timer); game.frame = 0; } }
  function stop(){ stopLoop(); game = null; }
  const button = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
  function page(cls, ...nodes){
    body.className = "bt-body " + cls;
    body.replaceChildren(...nodes);
    body.scrollTop = 0;
  }

  // 1) 처음 화면
  function home(){
    stop();
    FX.music("ready");
    const faces = el("div", "exp-faces");
    ["tea","pop","knight","mint"].forEach(id => faces.appendChild(portrait(id, "exp-face")));
    const story = el("p", "exp-story", "서로 다르게 지음받았지만 본래 한 가족이던 방울 마을. 누가 더 나은지 비교하기 시작하자 네 편으로 갈라졌고, 다툼은 거대한 믹서 폭풍이 되어 마을을 덮쳤어요. 다시 하나가 되는 길을 찾아 원정을 떠납니다!");
    page("pick", faces, el("h3", "", "혈맹런 원정대"), story,
      button("bt-start", "🏃 원정 떠나기", chooseHero),
      button("exp-menu", "📜 우리 이야기", tale),
      button("exp-menu", "🌿 오늘의 말씀 친구", quiz),
      button("exp-menu", "📖 캐릭터 도감", dex),
      el("p", "exp-note", "혈액형은 재미로 나눈 편일 뿐, 성격이나 믿음을 정하지 않아요."),
      ...(window.Rank ? [Rank.viewButton("run")] : []));
  }

  // 지으심 → 갈라짐 → 화해 → 한 몸
  const TALE = [
    ["🌱 지으심", "하나님은 모두를 저마다 다르게, 그러나 한 가족으로 지으셨어요.", "인류의 모든 족속을 한 혈통으로 만드사", "행 17:26"],
    ["🌪️ 갈라짐", "“누가 더 나아?” 비교하고 다투자 마음에 담이 생겼어요. 믹서 폭풍은 그 다툼에서 자라났어요.", "사람은 외모를 보거니와 나 여호와는 중심을 보느니라", "삼상 16:7"],
    ["✝️ 화해", "우리가 스스로 허물지 못한 담을 예수님이 허물어 주셨어요. 달리다 만나는 ‘화해 구간’에서는 서로 다른 방울도 모두 힘이 돼요.", "그리스도 예수 안에서 그리스도의 피로 가까워졌느니라", "엡 2:13"],
    ["🤝 한 몸", "이제 다름은 다툴 이유가 아니라 서로를 돕는 선물이에요.", "너희는 그리스도의 몸이요 지체의 각 부분이라", "고전 12:27"]
  ];
  function tale(){
    page("pick", el("h3", "", "📜 우리 이야기"), ...TALE.map(([title, text, verse, where]) => {
      const card = el("section", "exp-tale");
      card.append(el("b", "", title), el("p", "", text), el("small", "", `“${verse}” (${where})`));
      return card;
    }), el("p", "exp-note", "혈액형은 재미로 나눈 편일 뿐, 성격이나 믿음을 정하지 않아요."),
      button("bt-start", "🏃 원정 떠나기", chooseHero));
  }

  function heroCard(h, onClick){
    const locked = h.id === "silver" && !hasSilver();
    const card = button("exp-card" + (locked ? " locked" : ""), "", onClick);
    card.disabled = locked && !onClick;
    const top = el("div", "exp-top"), text = el("div", "exp-info");
    const tag = el("span", "exp-tag", `${h.blood || "희귀 Rh-"} · ${h.role} · ${h.grade}`);
    tag.style.background = COLOR[h.blood] || "#8FA0C4";
    text.append(el("b", "", locked ? "???" : h.name), tag);
    top.append(portrait(h.id, "exp-face"), text);
    const skill = R.SKILLS[h.id];
    card.append(top, el("p", "", locked ? "원정을 마치면 아주 낮은 확률(1%)로 만날 수 있어요." : h.line), el("small", "", `✨ ${skill.name} — ${skill.text}`), el("small", "exp-verse", `📖 “${h.verse[0]}” (${h.verse[1]})`));
    return card;
  }

  function dex(){
    const list = HEROES.map(h => heroCard(h, null));
    list.forEach(c => c.classList.add("still"));
    page("pick", el("h3", "", "📖 캐릭터 도감"), ...list);
  }

  // 2) 주자 고르기
  function chooseHero(){
    stop();
    FX.music("ready");
    const cards = HEROES.map(h => heroCard(h, ()=>{
      if(h.id === "silver" && !hasSilver()) return;
      h.id === "silver" ? askBlood(h) : chooseParty(h, h.blood);
    }));
    page("pick", el("h3", "", "누가 달릴까요?"), ...cards);
  }
  function askBlood(h){
    const list = el("div", "run-bloods");
    R.BLOODS.forEach(blood => {
      const b = button("bt-big", blood, ()=> chooseParty(h, blood));
      b.style.background = COLOR[blood];
      list.appendChild(b);
    });
    page("pick", el("h3", "", "은설탕몬은 어떤 방울을 먹을까요?"), list);
  }

  // 3) 응원단(궁합) 고르기
  function chooseParty(h, blood){
    party = party.filter(id => id !== h.id && (id !== "silver" || hasSilver())).slice(0, 3);
    const render = ()=>{
      const types = [blood].concat(party.map(id => byId(id).blood)).filter(Boolean);
      const perk = R.synergy(types);
      const grid = el("div", "exp-party");
      HEROES.filter(o => o.id !== h.id && (o.id !== "silver" || hasSilver())).forEach(o => {
        const on = party.includes(o.id);
        const b = button("bt-pick" + (on ? " on" : ""), "", ()=>{
          if(on) party = party.filter(id => id !== o.id);
          else if(party.length < 3) party.push(o.id);
          render();
        });
        b.setAttribute("aria-pressed", on);
        const tag = el("small", "", o.blood || "Rh-");
        tag.style.color = COLOR[o.blood] || "#6B7A9E";
        b.append(portrait(o.id, "bt-face"), el("span", "", o.name), tag);
        grid.appendChild(b);
      });
      const bonus = el("div", "exp-bonus" + (perk.name ? " on" : ""));
      bonus.append(el("b", "", perk.name || "아직 궁합 없음"), el("small", "", perk.text || "O+A, B+AB, 네 혈액형 모두를 맞춰 보세요"));
      page("pick", el("h3", "", `${h.name} (${blood}) 응원단 · ${party.length}/3`), grid, bonus,
        button("bt-start", "🏃 출발!", ()=> start(h, blood, perk)), button("bt-back", "다른 주자 고르기", chooseHero));
    };
    render();
  }

  // 4) 달리기
  function start(h, blood, perk){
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
    const pad = el("div", "run-pad three");
    const slide = el("button", "run-btn slide", "⬇️ 슬라이드"), jump = el("button", "run-btn jump", "⬆️ 점프");
    const special = el("button", "run-btn special"), label = el("span", "", "✨ " + R.SKILLS[h.id].name), meter = el("i");
    special.append(meter, label);
    slide.type = jump.type = special.type = "button";
    special.disabled = true;
    pad.append(slide, special, jump);
    body.replaceChildren(hud, canvas, pad);
    const tall = Math.max(320, Math.min(640, R.W * (canvas.clientHeight || R.H) / (canvas.clientWidth || R.W)));
    const up = Math.round((tall - R.H) * .72);
    canvas.width = R.W * dpr;
    canvas.height = Math.round(tall) * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.translate(0, up);

    const input = {jump: false, slide: false, skill: false};
    const press = key => e => { e.preventDefault(); input[key] = true; };
    jump.addEventListener("pointerdown", press("jump"));
    canvas.addEventListener("pointerdown", press("jump"));
    special.addEventListener("pointerdown", press("skill"));
    slide.addEventListener("pointerdown", e => { e.preventDefault(); input.slide = true; slide.classList.add("on"); });
    ["pointerup","pointercancel","pointerleave"].forEach(type => slide.addEventListener(type, ()=>{ input.slide = false; slide.classList.remove("on"); }));

    const image = new Image();
    image.src = faceUrl(h.id);
    // 오늘의 심리테스트 추천 친구로 달리면 게이지를 절반 채우고 시작(하루 한 번)
    const gift = load("exp-gift", null);
    const bonus = gift && gift.day === today() && gift.hero === h.id && !gift.used;
    if(bonus) save("exp-gift", {...gift, used: true});
    const state = R.create(blood, 0, {skill: h.id, perk, charge: bonus ? 50 : 0});
    game = {state, frame: 0, last: 0, spare: 0, count: 2.4, input, ctx, face: image, photo: false, hero: h, blood, perk, up, tall: Math.round(tall), bits: [], theme: 0,
      ui: {hearts, points, fill, special, meter, mine}};
    if(bonus) game.note = {text: "심리테스트 선물: 게이지 절반!", left: 2};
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
        const events = (g.input.skill ? R.skill(g.state) : []).concat(R.step(g.state, 1 / 60, g.input));
        g.input.skill = false;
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
      try{ navigator.vibrate?.(60); }catch(err){}
    }
    else if(e.type === "bible"){
      FX.sound("heal");
      spark("❤️", e.x, e.y, 5);
      game.note = {text: e.full ? "생명이 가득해요" : "말씀으로 생명 +1", left: 1.2};
    }
    else if(e.type === "armor"){ FX.sound("armor"); spark("⭐", e.x, e.y, 8); game.note = {text: "전신갑주! 무적!", left: 1.6}; }
    else if(e.type === "section"){
      // 질주·느린 구간: 글자와 음악 빠르기로 알려 줍니다
      FX.tempo(e.kind === "fast" ? 1.3 : e.kind === "slow" ? .78 : 1);
      if(e.kind === "fast"){ FX.sound("start"); game.note = {text: "💨 질주 구간!", left: 1.4}; }
      if(e.kind === "slow"){ FX.sound("sleep"); game.note = {text: "🐢 천천히…", left: 1.4}; }
    }
    else if(e.type === "peace"){
      FX.sound("praise");
      game.wall = game.state.dist + 270;
      game.note = {text: "막힌 담이 무너진다!", left: 1.6};
    }
    else if(e.type === "peaceEnd"){ game.note = {text: "함께 가요!", left: 1.2}; }
    else if(e.type === "skill"){
      FX.sound("armor");
      spark("✨", R.RUNNER_X, game.state.y, 10);
      const name = R.SKILLS[e.id].name;
      game.note = {text: e.id === "mint" ? name + (e.night ? " · 밤!" : " · 낮!") : name + "!", left: 1.4};
    }
    else if(e.type === "recharge"){ game.note = {text: "통제 불능! 게이지 재충전!", left: 1.6}; }
    else if(e.type === "shield"){ FX.sound("block"); spark("🛡️", e.x, e.y, 5); game.note = {text: "보호막이 막았다!", left: 1}; }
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

    peaceLight();
    wall();
    // 친구가 된 방울은 제 색 그대로 빛납니다
    s.objects.forEach(o => thing(ctx, s.swap > 0 && o.type === "other" ? {...o, type: "own", blood: s.blood} : o, o.friend ? o.blood : s.blood));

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
    ctx.globalAlpha = s.ghost > 0 ? .45 : s.safe > 0 && Math.floor(s.safe * 12) % 2 ? .3 : 1;
    const w = s.sliding ? 58 : 50, tall = s.sliding ? 30 : 50;
    if(g.face.complete && g.face.naturalWidth) ctx.drawImage(g.face, -w / 2, -tall / 2, w, tall);
    else { ctx.fillStyle = COLOR[s.blood]; ctx.beginPath(); ctx.arc(0, 0, h / 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();

    effects();
    peaceBanner();

    ctx.font = "16px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    g.bits.forEach(b => ctx.fillText(b.text, b.x, b.y));

    const label = (text, y, size) => {
      ctx.font = `400 ${size}px 'Jua',sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 5; ctx.strokeStyle = "#3A332E"; ctx.strokeText(text, R.W / 2, y);
      ctx.fillStyle = "#fff"; ctx.fillText(text, R.W / 2, y);
    };
    if(g.count > 0) label(g.count > .4 ? String(Math.ceil((g.count - .4) / .667)) : "달려!", 130, 56);
    else if(g.note && g.note.left > 0){ label(g.note.text, s.peace > 0 ? 96 : 60, 22); g.note.left -= 1 / 60; }

    g.ui.hearts.textContent = "❤️".repeat(Math.max(0, s.hearts)) + "🤍".repeat(Math.max(0, 3 - s.hearts));
    g.ui.points.textContent = R.score(s) + "점";
    g.ui.fill.style.width = s.energy + "%";
    g.ui.fill.style.background = s.energy > 50 ? "#5CC66F" : s.energy > 22 ? "#F3B63F" : "#EB5757";
  }

  // 화해 구간: 따뜻한 빛, 무너지는 담, 말씀
  function peaceLight(){
    const g = game, s = g.state, ctx = g.ctx;
    if(s.peace <= 0) return;
    const alpha = Math.min(1, s.peace / 1.2, (R.PEACE_TIME - s.peace) / .6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const glow = ctx.createLinearGradient(0, -g.up, 0, GROUND);
    glow.addColorStop(0, "rgba(255,226,130,.75)");
    glow.addColorStop(1, "rgba(255,248,220,.12)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, -g.up, R.W, GROUND + g.up);
    ctx.fillStyle = "rgba(255,255,255,.22)";
    for(let i = -2; i <= 2; i++){ // 위에서 내려오는 빛줄기
      ctx.beginPath(); ctx.moveTo(180 - 8, -g.up); ctx.lineTo(180 + 8, -g.up);
      ctx.lineTo(180 + i * 92 + 24, GROUND); ctx.lineTo(180 + i * 92 - 24, GROUND); ctx.fill();
    }
    ctx.restore();
  }
  function wall(){
    const g = game, s = g.state, ctx = g.ctx;
    if(g.wall === undefined) return;
    const x = R.RUNNER_X + (g.wall - s.dist), broken = Math.max(0, R.RUNNER_X + R.RUNNER_W - x);
    if(x < -220){ g.wall = undefined; return; }
    for(let row = 0; row < 9; row++) for(let col = 0; col < 2; col++){
      const fall = broken ? broken * (.6 + ((row * 7 + col * 3) % 5) * .22) : 0;
      const bx = x + col * 17 + (row % 2) * 5 + (broken ? (col ? 1 : -1) * fall * .35 : 0);
      const by = GROUND - 16 * (row + 1) + fall * fall / 90;
      if(by > GROUND - 8) continue;
      ctx.fillStyle = (row + col) % 2 ? "#B5654A" : "#A4573F";
      ctx.fillRect(bx, by, 16, 14);
    }
  }
  function peaceBanner(){
    const g = game, s = g.state, ctx = g.ctx;
    if(s.peace <= 0 || g.count > 0) return;
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,.92)";
    const top = -g.up + 6; // 주인공과 장애물을 가리지 않게 맨 위에
    ctx.fillRect(14, top, R.W - 28, 58);
    ctx.fillStyle = "#7A4E12";
    ctx.font = "400 17px 'Jua',sans-serif";
    ctx.fillText("✝️ 화해 구간 · 모든 방울이 힘이 돼요", R.W / 2, top + 16);
    ctx.font = "400 12px 'Jua',sans-serif";
    ctx.fillStyle = "#5B4A8A";
    ctx.fillText("“그는 우리의 화평이신지라 둘로 하나를 만드사” (엡 2:14)", R.W / 2, top + 36);
    ctx.fillStyle = "#E8B93C";
    ctx.fillRect(14, top + 52, (R.W - 28) * s.peace / R.PEACE_TIME, 6);
    ctx.restore();
  }

  // 스킬 상태를 화면에 겹쳐 그립니다.
  function effects(){
    const g = game, s = g.state, ctx = g.ctx;
    const h = s.sliding ? R.SLIDE : R.STAND, cx = R.RUNNER_X + R.RUNNER_W / 2, cy = GROUND - s.y - h / 2;
    const ring = (color, r) => { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); };
    if(s.shield) ring("#7FD3FF", 33);
    if(s.ghost > 0){ ctx.fillStyle = "rgba(40,20,70,.4)"; ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill(); ring("#B58CFF", 38); }
    if(s.swap > 0) ring("#E8EEF8", 38);
    if(s.dash > 0){
      for(let i = 0; i < 6; i++){ ctx.fillStyle = i % 2 ? "#FF7A3C" : "#FFD23A"; ctx.fillRect(cx - 40 - i * 14, cy - 16 + i * 6, 22, 4); }
    }
    if(s.stun > 0){
      ctx.font = "18px serif"; ctx.textAlign = "center";
      s.objects.filter(o => R.HARM.includes(o.type)).forEach(o => ctx.fillText("💫", o.x + o.w / 2, GROUND - o.y - o.h - 10));
    }
    const together = s.peace > 0 || s.swap > 0;
    g.ui.mine.textContent = together ? "모두 함께!" : g.blood + "만 먹기!";
    g.ui.mine.style.background = together ? "#C9A227" : COLOR[g.blood];
    g.ui.meter.style.height = s.charge + "%";
    g.ui.special.disabled = s.charge < 100;
  }

  const CHEERS = [
    "“내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라” (빌 4:13)",
    "“그는 넘어지나 아주 엎드러지지 아니함은 여호와께서 그의 손으로 붙드심이로다” (시 37:24)",
    "“오직 여호와를 앙망하는 자는 새 힘을 얻으리니” (사 40:31)",
    "“두 사람이 한 사람보다 나음은” (전 4:9)"
  ];

  // 5) 결과
  function finish(){
    const g = game, s = g.state, points = R.score(s);
    stopLoop();
    FX.music(null);
    FX.sound("lose");
    const met = !hasSilver() && Math.random() < .01;
    if(met) save("exp-silver", true);
    g.timer = setTimeout(()=>{
      if(game !== g) return;
      page("pick", el("h3", "", s.reason === "life" ? "💔 생명을 다 썼어요" : "😵 기운이 다 떨어졌어요"),
        portrait(g.hero.id, "exp-face big"), el("div", "run-score", points + "점"),
        el("p", "run-sum", `${Math.floor(s.dist / 20)}m 달림 · 방울 ${s.drops}개` + (g.perk.name ? ` · ${g.perk.name}` : "")),
        ...(s.shared ? [el("p", "exp-word", `🤝 다른 혈액형 방울 ${s.shared}개도 함께 담았어요`)] : []),
        ...(met ? [el("div", "exp-bonus on", "🌙 은설탕몬을 만났어요! 이제 고를 수 있어요")] : []),
        el("p", "exp-word", CHEERS[Math.floor(Math.random() * CHEERS.length)]),
        button("bt-start", "🏃 다시 달리기", ()=> start(g.hero, g.blood, g.perk)),
        ...[window.Rank && Rank.submitButton("run", points)].filter(Boolean),
        button("bt-back", "처음으로", home));
    }, 900);
  }

  // ── 오늘의 심리테스트 ──
  const QUIZ = [
    ["길 앞에 커다란 젤리곰이 잠들어 있다! 어떻게 할까?", ["깨지 않게 돌아갈 길을 꼼꼼히 찾는다","일단 콕 찔러 본다","친구들 앞에 서서 당당히 지나간다","젤리곰이 무슨 꿈을 꿀지 생각한다"]],
    ["소풍 날 아침, 비가 온다!", ["챙겨 둔 우산과 비상 계획을 꺼낸다","빗속 소풍이 더 재밌겠다!","“괜찮아, 가자!” 하고 모두를 모은다","빗소리를 들으며 멍하니 있는다"]],
    ["간식이 딱 하나 남았다.", ["똑같이 나눌 방법을 잰다","가위바위보 말고 새 게임을 만든다","배고픈 친구에게 양보한다","간식에게 이름을 지어 준다"]],
    ["발표 순서가 갑자기 맨 앞이 됐다.", ["적어 둔 메모를 다시 확인한다","즉석에서 웃기게 시작한다","잘됐다, 먼저 분위기를 띄운다","전혀 다른 방향의 이야기를 꺼낸다"]],
    ["친구가 울상이다.", ["조용히 차를 건네고 끝까지 듣는다","웃긴 표정으로 일단 웃긴다","“누구야, 같이 가자!”","한참 보다가 핵심을 콕 말한다"]],
    ["지도에 없는 길을 발견했다.", ["표시를 남기며 조심히 간다","뛰어 들어간다","앞장서서 길을 연다","반대편에서 보면 어떨지 상상한다"]],
    ["하루가 끝났다. 지금 하고 싶은 것은?", ["내일 할 일을 정리한다","갑자기 밤 산책","친구들과 한바탕 수다","창밖 별 보기"]]
  ];
  const TYPES = ["tea","pop","knight","mint"];
  function quiz(){
    const [question, answers] = QUIZ[Math.floor(Date.now() / 864e5) % QUIZ.length];
    const done = load("exp-gift", null);
    const show = hero => {
      const h = byId(hero);
      page("pick", el("h3", "", "🌿 오늘의 말씀 친구"), portrait(h.id, "exp-face big"), el("h3", "", `${h.name} (${h.blood})`), el("p", "exp-story", h.line),
        el("p", "exp-word", `“${h.verse[0]}” (${h.verse[1]})`),
        el("div", "exp-bonus on", "오늘 이 친구로 첫 원정을 떠나면 스킬 게이지 절반을 채워 드려요"),
        button("bt-start", "🏃 원정 떠나기", chooseHero));
    };
    if(done && done.day === today()){ show(done.hero); return; }
    page("pick", el("h3", "", "🌿 오늘의 질문"), el("p", "exp-story", question),
      ...answers.map((text, i) => button("exp-menu", text, ()=>{ save("exp-gift", {day: today(), hero: TYPES[i], used: false}); show(TYPES[i]); })),
      el("p", "exp-note", "점을 보는 것이 아니라, 오늘 곁에 둘 말씀과 친구를 고르는 놀이예요."));
  }

  function open(){
    FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
    soundBtn.textContent = FX.isMuted() ? "🔇" : "🔊";
    box.hidden = false;
    document.body.style.overflow = "hidden";
    home();
  }
  function close(){
    stop();
    FX.music(null);
    box.hidden = true;
    document.body.style.overflow = "";
  }

  homeBtn.onclick = home;
  closeBtn.onclick = close;
  soundBtn.onclick = ()=> soundBtn.textContent = FX.toggleMute() ? "🔇" : "🔊";
  box.addEventListener("click", FX.unlock, true);
  document.addEventListener("keydown", e => {
    if(box.hidden) return;
    if(e.key === "Escape"){ e.stopImmediatePropagation(); close(); return; }
    if(!game || !game.frame) return;
    if(e.key === " " || e.key === "ArrowUp"){ e.preventDefault(); if(!e.repeat) game.input.jump = true; }
    if(e.key === "ArrowDown"){ e.preventDefault(); game.input.slide = true; }
    if(e.key === "Enter" || e.key === "s"){ e.preventDefault(); game.input.skill = true; }
  }, true);
  document.addEventListener("keyup", e => { if(e.key === "ArrowDown" && game) game.input.slide = false; });
  $("run-open").onclick = open;
})();
