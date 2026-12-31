// 몬 배틀 화면. roster.html의 members · el · avatarSvg · monName · dexStats 를 씁니다.
// DB 값은 textContent로만 넣고, 결과는 저장하지 않습니다.
(function(){
  const B = MonBattle, FX = MonFx;
  const box = el("div", "battle");
  box.id = "battle";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "몬 배틀");
  const head = el("div", "bt-head");
  const helpBtn = el("button", "bt-rule", "규칙"), closeBtn = el("button", "", "×");
  helpBtn.type = closeBtn.type = "button";
  helpBtn.setAttribute("aria-label", "규칙 보기");
  const soundBtn = el("button", "", FX.isMuted() ? "🔇" : "🔊");
  soundBtn.type = "button";
  soundBtn.setAttribute("aria-label", "효과음 켜고 끄기");
  soundBtn.onclick = ()=> soundBtn.textContent = FX.toggleMute() ? "🔇" : "🔊";
  closeBtn.setAttribute("aria-label", "배틀 닫기");
  const fastBtn = el("button", "bt-fast", "⏩ 2배속");
  fastBtn.type = "button";
  fastBtn.hidden = true; // 싸우는 동안에만 보입니다.
  head.append(el("b", "", "⚔️ 몬 배틀"), fastBtn, soundBtn, helpBtn, closeBtn);
  const body = el("div", "bt-body");
  const help = el("div", "bt-help");
  help.hidden = true;
  box.append(head, body, help);
  document.body.appendChild(box);

  let run = 0;          // 닫거나 새로 시작하면 늘려서, 진행 중인 연출을 멈춥니다.
  let skip = null;      // 연출 기다림 건너뛰기
  let game = null;      // {state, mine, foe, streak, busy, ui}
  let level = "normal"; // 배틀 창이 열려 있는 동안 고른 난이도를 기억합니다.
  let told = false;     // "화면을 누르면 넘어가요"는 한 번만
  let fast = false;
  try{ fast = localStorage.getItem("monbattle-fast") === "1"; }catch(e){}
  const pace = () => fast ? .5 : 1;
  function paintFast(){
    fastBtn.setAttribute("aria-pressed", String(fast));
    box.classList.toggle("bt-quick", fast);
  }
  // battle-fx의 띠·조각은 Web Animations라 CSS로는 빨라지지 않아 재생 속도를 올립니다.
  function hurry(field){
    if(!field.getAnimations) return;
    field.getAnimations({subtree: true}).forEach(a => {
      const t = a.effect && a.effect.target;
      if(t && (t === field || t.classList.contains("fx"))) a.playbackRate = fast ? 2 : 1;
    });
  }
  fastBtn.onclick = ()=>{
    fast = !fast;
    try{ localStorage.setItem("monbattle-fast", fast ? "1" : "0"); }catch(e){}
    paintFast();
  };
  paintFast();

  const everyone = () => Object.values(members).flat()
    .sort((a,b)=> String(a.data.name || "").localeCompare(String(b.data.name || ""), "ko"));

  function info(p){
    const d = p.data, v = dexStats(d).map(row => row[1]);
    const mbti = String(d.mbti || "");
    return {
      name: monName(d), mbti, blood: String(d.blood || ""),
      praise: String(d.praise || "").trim(), food: String(d.food || "").trim(),
      special: Object.prototype.hasOwnProperty.call(SPECIAL_MOVES, mbti) ? SPECIAL_MOVES[mbti] : "",
      raw: {hp: v[0], atk: v[1], spd: v[2], def: v[3], holy: v[4]},
      face: String(d.name || "(이름 없음)")
    };
  }

  function writeHelp(){
    help.replaceChildren(el("h3", "", "꼭 알 것"));
    const list = el("ul");
    ["🍚 먹방할 때 ⚔️ 공격하면 1.8배!",
     "🎵 찬양 막기는 ⚔️ 공격을 줄이고, ⚡ 필살기에는 반격해요",
     "🍚 먹방은 상대가 막을 때 여유롭게 (3번까지)",
     "⚡ 필살기는 기운 3칸, 🎵 찬양은 두 번 연속 못 써요",
     "👀 눈치를 보고 골라요. 가끔은 속임수예요",
     "🎲 랜덤 능력(창과 방패): 🪞거울은 참기, 🛡️방패는 공격, 🔥가시는 필살기",
     "🛡️ 밀리면 전신갑주가 날아와요. 누르면 2턴 무적!"].forEach(t => list.appendChild(el("li", "", t)));
    const ok = el("button", "bt-big", "알겠어요");
    ok.type = "button";
    ok.onclick = ()=> help.hidden = true;
    help.append(list, ok);
  }

  function lock(on){
    document.body.style.overflow = on ? "hidden" : "";
  }
  let armor = null; // 날아다니는 전신갑주 {node, timer}
  function dropArmor(){
    if(!armor) return;
    clearTimeout(armor.timer);
    armor.node.remove();
    armor = null;
  }
  function flyArmor(){
    dropArmor();
    const btn = el("button", "bt-armor");
    btn.type = "button";
    btn.setAttribute("aria-label", "전신갑주 잡기");
    const icon = el("span", "", "🛡️");
    icon.setAttribute("aria-hidden", "true");
    btn.append(icon, el("b", "", "전신갑주! 눌러!"));
    btn.onclick = async e => {
      e.stopPropagation();
      if(!game || game.busy) return;
      dropArmor();
      game.busy = true;
      clearTip();
      if(await show(B.grabArmor(game.state))) ready();
    };
    game.ui.field.appendChild(btn);
    FX.sound("appear");
    armor = {node: btn, timer: setTimeout(()=>{
      dropArmor();
      if(game && !game.busy) game.ui.text.textContent = "전신갑주가 날아가 버렸다…";
    }, 5500)};
  }
  function stop(){ run++; if(skip) skip(); dropArmor(); game = null; help.hidden = true; fastBtn.hidden = true; }
  function close(){ stop(); FX.music(null); box.hidden = true; lock(false); }

  const backButton = (label, fn) => {
    const btn = el("button", "bt-back", label);
    btn.type = "button";
    btn.onclick = fn;
    return btn;
  };

  function chooser(title, people, onPick, random, back){
    FX.music("ready");
    body.className = "bt-body pick";
    const grid = el("div", "bt-grid");
    const add = (node, label, fn) => {
      const btn = el("button", "bt-pick");
      btn.type = "button";
      btn.append(node, el("span", "", label));
      btn.onclick = fn;
      grid.appendChild(btn);
    };
    if(random) add(el("div", "bt-face dice", "🎲"), "아무나 나와라", ()=> onPick(people[Math.floor(Math.random() * people.length)]));
    people.forEach(p => add(faceNode(String(p.data.name || "(이름 없음)"), "bt-face"), monName(p.data), ()=> onPick(p)));
    body.replaceChildren(el("h3", "", title), grid);
    if(back) body.appendChild(backButton(back[0], back[1]));
    body.scrollTop = 0;
  }

  function pickMine(){
    stop();
    const all = everyone();
    if(all.length < 2){ body.className = "bt-body pick"; body.replaceChildren(el("h3", "", "배틀하려면 두 명 이상 등록해야 해요.")); return; }
    chooser("내 몬을 골라요", all, pickMode);
  }
  function pickMode(mine){
    stop();
    FX.music("ready");
    body.className = "bt-body pick";
    const mode = (title, sub, fn) => {
      const btn = el("button", "bt-mode");
      btn.type = "button";
      btn.append(el("b", "", title), el("small", "", sub));
      btn.onclick = fn;
      return btn;
    };
    body.replaceChildren(el("h3", "", "어떻게 싸울까요?"),
      faceNode(String(mine.data.name || "(이름 없음)"), "bt-face bt-mode-face"),
      el("p", "bt-mode-name", monName(mine.data)),
      mode("⚔️ 한 판 대결", "상대와 난이도를 골라요", ()=> pickFoe(mine)),
      mode("🏆 3연승 도전", "순한맛, 보통맛, 매운맛! 이기면 계속 이어져요", ()=> challenge(mine)),
      ...(window.Rank ? [Rank.viewButton("battle")] : []),
      backButton("몬 바꾸기", pickMine));
    body.scrollTop = 0;
  }
  function pickFoe(mine){
    stop();
    chooser(monName(mine.data) + "의 상대는?", everyone().filter(p => p.key !== mine.key), foe => versus(mine, foe), true, ["뒤로", ()=> pickMode(mine)]);
  }
  // 상대 셋을 겹치지 않게 뽑습니다. 사람이 모자라면 다시 섞어 채웁니다.
  function challenge(mine){
    const others = everyone().filter(p => p.key !== mine.key);
    if(!others.length) return pickMine();
    const foes = [];
    while(foes.length < 3){
      const bag = others.slice();
      while(bag.length && foes.length < 3) foes.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
    }
    versus(mine, foes[0], {foes, i: 0});
  }
  const ROUNDS = ["easy", "normal", "hard"];
  const roundLevel = i => ROUNDS[i] || "hard"; // 4번째부터는 계속 매운맛
  // 3연승 뒤의 상대: 바로 앞 상대와 다른 사람(사람이 없으면 같은 사람)
  function moreFoe(mine, streak, hp){
    const last = streak.foes[streak.i], others = everyone().filter(p => p.key !== mine.key);
    const rest = others.filter(p => p.key !== last.key), pool = rest.length ? rest : others;
    if(!pool.length) return pickMine();
    const foe = pool[Math.floor(Math.random() * pool.length)];
    versus(mine, foe, {foes: streak.foes.slice(0, streak.i + 1).concat(foe), i: streak.i + 1, hp});
  }

  // 특기 두 줄. 정보가 없으면 효과가 있는 척하지 않습니다.
  function traitLines(m){
    const style = B.STYLES[B.styleOf(m.mbti)], blood = Object.prototype.hasOwnProperty.call(B.TRAITS, m.blood) ? B.TRAITS[m.blood] : "";
    const lines = [style ? "✨ " + style.text : null, blood ? "🩸 " + blood : null].filter(Boolean);
    if(lines.length < 2) lines.push("아직 비밀 특기예요");
    return lines;
  }

  // 대결 준비 화면: 두 몬을 비교해 보고 "배틀 시작"을 눌러야 싸움이 시작됩니다.
  // streak: 3연승 도전이면 {foes, i, hp}
  function versus(mine, foe, streak){
    stop();
    const pair = [info(mine), info(foe)];
    FX.music("ready");
    body.className = "bt-body vs";
    const stage = el("div", "bt-vs");
    pair.forEach((m, i)=>{
      const card = el("div", "bt-vs-card " + (i ? "foe" : "me"));
      const art = faceNode(m.face, "bt-vs-art");
      card.append(el("span", "bt-who", i ? "상대" : "나 (내가 조종)"), art, el("b", "", m.name), el("small", "", "⚡ " + (m.special || "힘껏 외치기")));
      traitLines(m).forEach(t => card.appendChild(el("span", "bt-trait", t)));
      stage.appendChild(card);
    });
    stage.appendChild(el("span", "bt-vs-mark", "VS"));
    const table = el("div", "bt-compare");
    const rows = [["체력","hp",2100],["공격력","atk",9999],["민첩성","spd",9999],["방어력","def",1231],["거룩력","holy",1500]];
    rows.forEach(([label, key, max])=>{
      const values = pair.map(m => m.raw[key]);
      const cells = values.map((v, i)=>{
        const cell = el("div", "bt-cell " + (i ? "foe" : "me"));
        const bar = el("i");
        bar.style.width = v === null ? "0" : Math.max(4, Math.min(100, v / max * 100)) + "%";
        cell.append(el("span", "", v === null ? "??" : String(v)), bar);
        return cell;
      });
      table.append(cells[0], el("em", "", label), cells[1]);
    });

    const dock = el("div", "bt-go");
    if(streak){
      const lv = B.LEVELS[roundLevel(streak.i)];
      const dots = el("span", "bt-dots");
      ROUNDS.forEach((_, i) => dots.appendChild(el("i", i < streak.i ? "won" : i === streak.i ? "now" : "")));
      dots.setAttribute("aria-hidden", "true");
      const round = el("div", "bt-round");
      const more = streak.i >= ROUNDS.length;
      round.append(el("b", "", more ? `${streak.i + 1}번째 상대` : `${streak.i + 1} / 3번째 상대`), ...(more ? [] : [dots]), el("span", "", `${lv.icon} ${lv.name}`));
      dock.appendChild(round);
    } else {
      const picks = el("div", "bt-lvs");
      picks.setAttribute("role", "group");
      picks.setAttribute("aria-label", "난이도");
      const buttons = Object.entries(B.LEVELS).map(([key, lv])=>{
        const btn = el("button", "bt-lv", `${lv.icon} ${lv.name}`);
        btn.type = "button";
        btn.onclick = ()=>{ level = key; paint(); FX.sound("tap"); };
        picks.appendChild(btn);
        return [key, btn];
      });
      const paint = ()=> buttons.forEach(([key, btn])=>{
        btn.classList.toggle("on", key === level);
        btn.setAttribute("aria-pressed", String(key === level));
      });
      paint();
      dock.appendChild(picks);
    }
    const go = el("button", "bt-start", "⚔️ 배틀 시작!");
    go.type = "button";
    go.onclick = ()=> start(mine, foe, streak);
    dock.appendChild(go);

    const rules = backButton("📖 싸우는 법", ()=> help.hidden = false);
    const back = !streak ? backButton("다른 상대 고르기", ()=> pickFoe(mine))
      : backButton(streak.i ? "그만하기" : "뒤로", ()=> pickMode(mine));
    const links = el("div", "bt-links");
    links.append(rules, back);
    const tip = streak
      ? "이기면 체력을 조금 회복해서 다음 상대를 만나요."
      : "순한맛은 💡 도움말이 나와요. 상대의 눈치(👀)를 읽으면 이겨요.";
    body.replaceChildren(stage, table, el("p", "bt-tip", tip), dock, links);
    body.scrollTop = 0;
  }

  function side(cls, f){
    const hud = el("div", "bt-hud");
    const bar = el("div", "bt-hp"), ghost = el("u"), fill = el("i");
    bar.append(ghost, fill);
    const num = el("span", "bt-num"), energy = el("span", "bt-energy"), chips = el("div", "bt-chips");
    const line = el("div", "bt-line");
    line.append(num, energy);
    // 내가 조종하는 쪽이 헷갈리지 않게 이름표를 붙입니다.
    const name = el("div", "bt-name");
    name.append(el("span", "bt-who", cls === "me" ? "나" : "상대"), f.name);
    hud.append(name, bar, line, chips);
    const sprite = faceNode(f.face, "bt-sprite");
    const stand = el("div", "bt-stand");
    stand.appendChild(sprite);
    if(cls === "me") stand.appendChild(el("span", "bt-mine", "나 ▼"));
    const row = el("div", "bt-row " + cls);
    if(cls === "foe") row.append(hud, stand); else row.append(stand, hud);
    return {row, sprite, fill, num, energy, chips, ghost};
  }

  function start(mine, foe, streak){
    stop();
    const a = info(mine), b = info(foe);
    const state = B.create(a, b, streak ? {level: roundLevel(streak.i), hp: streak.hp} : {level});
    [a, b].forEach((m, i) => state.f[i].face = m.face);
    FX.unlock();
    FX.sound("start");
    FX.music("battle");
    body.className = "bt-body arena";
    const field = el("div", "bt-field");
    const sides = [side("me", state.f[0]), side("foe", state.f[1])];
    field.append(sides[1].row, sides[0].row);
    const log = el("div", "bt-log");
    const text = el("p"), hint = el("small");
    text.setAttribute("aria-live", "polite");
    log.append(text, hint);
    let tip = null; // 순한맛에서만 도움말 자리를 둡니다.
    if(state.level === "easy"){
      log.classList.add("bt-easy");
      tip = el("small", "bt-tip2");
      log.appendChild(tip);
    }
    const items = el("div", "bt-items"), moves = el("div", "bt-moves");
    body.replaceChildren(field, log, items, moves);
    field.onclick = log.onclick = ()=>{ if(skip) skip(); };

    const buttons = {};
    B.MOVES.forEach(move => {
      const btn = el("button", "bt-move " + move);
      btn.type = "button";
      btn.append(el("b"), el("small"));
      btn.onclick = ()=>{ FX.sound("tap"); act(move); };
      buttons[move] = btn;
      moves.appendChild(btn);
    });
    game = {state, mine, foe, streak, busy: true, ui: {sides, text, hint, tip, log, items, buttons, moves, field}};
    fastBtn.hidden = false;
    render(B.snap(state));
    FX.flash(field, "#fff");
    intro();
  }

  function render(snap){
    const {sides, items, buttons} = game.ui, state = game.state;
    snap.forEach((s, i) => {
      const ui = sides[i], ratio = s.hp / s.maxHp;
      ui.fill.style.width = ui.ghost.style.width = ratio * 100 + "%";
      ui.fill.style.background = ratio > .5 ? "#5CC66F" : ratio > .22 ? "#F3B63F" : "#EB5757";
      ui.num.textContent = `HP ${s.hp}/${s.maxHp}`;
      ui.energy.textContent = "기운 " + "●".repeat(s.energy) + "○".repeat(B.COST - s.energy);
      ui.sprite.parentNode.classList.toggle("armored", s.invincible > 0);
      const chips = [s.invincible && "✨무적 " + s.invincible, s.atk10 && "공격 ×10", s.holy10 && "거룩 ×10", s.multi && "연속", s.shield && "방패", s.mirror && "🪞거울", s.thorns && "🔥가시", s.half && "단단"].filter(Boolean);
      ui.chips.replaceChildren(...chips.map(c => el("span", "", c)));
    });
    const me = snap[0], f = state.f[0], style = B.STYLES[f.style];
    // 지금 걸려 있는 랜덤 능력: 나(창 또는 방패) ↔ 상대
    let badge;
    if(state.ability){
      const [mine, theirs] = state.ability.map(id => B.ABILITIES[id]);
      badge = el("span", "bt-ability");
      badge.append(el("b", "", `나 ${mine[0]} ${mine[1]}  ↔  ${theirs[0]} ${theirs[1]} 상대`), el("small", "", mine[3]));
    } else badge = el("span", "bt-none", "🎲 랜덤 능력: 창을 받으면 상대는 방패를 받아요");
    items.replaceChildren(badge);
    const label = {
      attack: ["⚔️ 공격", "기운 +1"],
      special: ["⚡ " + (f.special || "필살기"), me.energy >= B.COST ? (style ? "지금! + " + style.short : "필살기 · 지금!") : `필살기 · 기운 ${me.energy}/${B.COST}`],
      praise: ["🎵 찬양 막기", f.praise],
      food: [`🍚 먹방 회복 (${me.heals})`, f.food]
    };
    const can = game.over ? [] : B.legal(state, 0);
    B.MOVES.forEach(move => {
      buttons[move].firstChild.textContent = label[move][0];
      buttons[move].lastChild.textContent = label[move][1];
      buttons[move].disabled = game.busy || !can.includes(move);
    });
  }

  const ACTIONS = ["shake", "lunge-up", "lunge-down", "charge", "glow", "guard", "hop", "doze", "faint"];
  function move(sprite, cls){
    sprite.classList.remove(...ACTIONS);
    void sprite.offsetWidth; // 같은 동작을 다시 재생
    sprite.classList.add(cls);
  }

  function effect(fx){
    if(!fx) return;
    const ui = game.ui.sides[fx.side], other = game.ui.sides[1 - fx.side];
    const sprite = ui.sprite, field = game.ui.field;
    const float = (kind, text, big) => {
      const num = el("em", "bt-float " + kind + (big ? " big" : ""), text);
      ui.row.appendChild(num);
      setTimeout(()=> num.remove(), 1000);
    };
    if(fx.kind === "lunge"){
      move(sprite, fx.side === 0 ? "lunge-up" : "lunge-down");
      FX.sound("lunge");
      FX.fly(field, sprite, other.sprite, "👊", 1);
    } else if(fx.kind === "hit"){
      move(sprite, "shake");
      const big = fx.crit || fx.amount >= 80;
      FX.sound(fx.guard ? "block" : big ? "crit" : "hit");
      FX.burst(field, sprite, fx.guard ? ["🎵","✨"] : ["💥","⭐"], big ? 9 : 5, big ? 80 : 50);
      if(fx.amount){ FX.quake(field, big); float("hit", "-" + fx.amount, big); }
      if(big) FX.flash(field, "#FFF1A8");
    } else if(fx.kind === "special"){
      move(sprite, "charge");
      FX.sound("special");
      FX.banner(field, fx.by + "의 필살기", fx.label, fx.side === 0 ? "me" : "foe");
      setTimeout(()=>{ if(game && game.ui.field === field){ FX.fly(field, sprite, other.sprite, FX.SPECIAL_ICONS[fx.mbti] || "📢", 5); hurry(field); } }, 800 * pace());
    } else if(fx.kind === "praise"){
      move(sprite, "guard");
      FX.sound("praise");
      FX.rise(field, sprite, ["🎵","🎶","🙏"], 5);
      const bubble = el("span", "bt-bubble");
      sprite.parentNode.appendChild(bubble);
      setTimeout(()=> bubble.remove(), 1400);
    } else if(fx.kind === "block"){
      move(sprite, "guard");
      FX.sound("block");
      FX.burst(field, sprite, ["🛡️","✨"], 6, 60);
    } else if(fx.kind === "eat" || fx.kind === "heal"){
      move(sprite, "glow");
      FX.sound("heal");
      FX.rise(field, sprite, fx.kind === "eat" ? ["🍚","🍗","🍙","✨"] : ["💚","✨"], 6);
      if(fx.amount) float("heal", "+" + fx.amount);
    } else if(fx.kind === "ability"){
      FX.sound("power");
      FX.flash(field, "#FFD24D");
      FX.quake(field, true);
      FX.banner(field, "랜덤 능력 · 창과 방패!", fx.ids.map(id => B.ABILITIES[id][0]).join(" VS "), "power");
      game.ui.sides.forEach((s, i) => { move(s.sprite, "charge"); FX.burst(field, s.sprite, [B.ABILITIES[fx.ids[i]][0], "✨"], 6, 55); });
    } else if(fx.kind === "armor"){
      move(sprite, "charge");
      FX.sound("armor");
      FX.flash(field, "#FFE58A");
      FX.banner(field, "하나님의", "전신 갑주!", "armor");
      FX.burst(field, sprite, ["🛡️","⚔️","✨","⭐"], 14, 90);
    } else if(fx.kind === "sleep"){
      move(sprite, "doze");
      FX.sound("sleep");
      FX.rise(field, sprite, ["💤"], 3);
    } else if(fx.kind === "ko"){
      move(sprite, "faint");
      FX.sound("ko");
      FX.rise(field, sprite, ["💤","💫"], 5);
    }
  }

  const wait = ms => new Promise(done => {
    const timer = setTimeout(finish, ms * pace());
    function finish(){ clearTimeout(timer); skip = null; done(); }
    skip = finish;
  });

  // 대사를 한 글자씩. 화면을 누르면 바로 다 보여 줍니다.
  async function typeOut(msg){
    const id = run, out = game.ui.text, chars = [...msg];
    let done = false;
    skip = ()=> done = true;
    for(let i = 2; i < chars.length && !done; i += 2){
      out.textContent = chars.slice(0, i).join("");
      await new Promise(next => setTimeout(next, 24 * pace()));
      if(id !== run) return false;
    }
    out.textContent = msg;
    return true;
  }

  // 일어난 일을 하나씩 보여 줍니다. 그 사이 닫거나 다시 시작하면 false.
  async function show(events){
    const id = run;
    for(const e of events){
      if(id !== run) return false;
      render(e.snap);
      effect(e.fx);
      hurry(game.ui.field);
      if(!await typeOut(e.msg)) return false;
      const long = e.fx && (e.fx.kind === "special" || e.fx.kind === "ability");
      await wait(long ? 1150 : Math.min(1100, 420 + e.msg.length * 12));
    }
    return id === run;
  }

  async function intro(){
    const [a, b] = game.state.f;
    const stat = f => `공격력 ${f.raw.atk ?? "??"} · 거룩력 ${f.raw.holy ?? "??"}`;
    const snap = B.snap(game.state);
    if(!told){
      told = true;
      game.ui.log.appendChild(game.ui.skipNote = el("small", "bt-skip", "화면을 누르면 넘어가요"));
    }
    if(await show([
      {msg: `앗! ${b.name}이 나타났다! (${stat(b)})`, snap, fx: {side: 1, kind: "item"}},
      {msg: `${a.name}, 출동! (${stat(a)})`, snap, fx: {side: 0, kind: "item"}}
    ])) turn();
  }

  // 도움말과 추천 테두리를 지웁니다.
  function clearTip(){
    const {tip, buttons} = game.ui;
    if(tip) tip.textContent = "";
    B.MOVES.forEach(m => buttons[m].classList.remove("bt-suggest"));
  }

  function ready(){
    game.busy = false;
    if(game.ui.skipNote){ game.ui.skipNote.remove(); game.ui.skipNote = null; }
    game.ui.text.textContent = `내 차례! ${game.state.f[0].name}, 무엇을 할까?`;
    game.ui.hint.textContent = game.state.hint;
    render(B.snap(game.state));
    clearTip();
    if(game.ui.tip){
      const t = B.tip(game.state);
      game.ui.tip.textContent = "💡 " + t.why;
      game.ui.buttons[t.move].classList.add("bt-suggest");
    }
    if(B.armorReady(game.state)) flyArmor();
  }

  async function turn(){
    game.busy = true;
    game.ui.hint.textContent = "";
    if(!await show(B.startTurn(game.state))) return;
    const me = game.state.f[0];
    if(me.hp < me.maxHp * .22) FX.sound("low"); // 위험 신호
    ready();
  }

  async function act(move){
    if(!game || game.busy || !B.legal(game.state, 0).includes(move)) return;
    dropArmor();
    game.busy = true;
    game.ui.hint.textContent = "";
    clearTip();
    render(B.snap(game.state));
    if(!await show(B.play(game.state, move))) return;
    if(game.state.over) result(); else turn();
  }

  function result(){
    const {state, mine, foe, streak, ui} = game;
    const won = state.winner === 0, champion = won && streak && streak.i >= 2;
    game.over = true;
    fastBtn.hidden = true;
    clearTip();
    render(B.snap(state));
    ui.hint.textContent = `${state.turn}턴 만에 끝났어요.`;
    if(!streak) ui.text.textContent = won ? `🏆 내가 이겼다! ${state.f[0].name}의 승리!` : `😢 상대 ${state.f[1].name}의 승리…`;
    else if(champion) ui.text.textContent = streak.i === 2 ? `🏆 3연승! 오늘의 챔피언 ${state.f[0].name}` : `🎉 ${streak.i + 1}연승!`;
    else if(won){
      const hp = B.nextHp(state);
      ui.text.textContent = `🎉 ${streak.i + 1}번째 상대를 이겼어요!`;
      const got = hp - state.f[0].hp;
      ui.hint.textContent = got ? `체력을 ${got} 회복했어요. (${hp}/${state.f[0].maxHp})` : `체력이 가득해요! (${hp}/${state.f[0].maxHp})`;
    } else ui.text.textContent = streak.i ? `${streak.i}연승에서 멈췄어요` : "1번째 상대에서 멈췄어요";
    const winner = ui.sides[state.winner].sprite;
    move(winner, "hop");
    FX.music(null);
    FX.sound(won ? "win" : "lose");
    const party = ()=> FX.burst(ui.field, winner, ["🎉","✨","🎊","⭐"], 16, 150);
    if(won) party();
    const id = run;
    if(champion) [500, 1100].forEach(ms => setTimeout(()=>{ if(id === run){ party(); FX.flash(ui.field, "#FFF1A8"); } }, ms));
    ui.items.replaceChildren();
    // 연타하던 손가락이 결과 버튼을 누르지 않게 조금 뒤에 보여 줍니다.
    setTimeout(()=>{
      if(id !== run) return;
      const end = el("div", "bt-end");
      const add = (label, fn, cls) => {
        const btn = el("button", cls || "bt-big", label);
        btn.type = "button";
        btn.onclick = fn;
        end.appendChild(btn);
      };
      if(streak && won && !champion){
        const next = {foes: streak.foes, i: streak.i + 1, hp: B.nextHp(state)};
        end.classList.add("bt-next");
        add("다음 상대 ▶", ()=> versus(mine, next.foes[next.i], next));
        add("그만하기", ()=> pickMode(mine), "bt-back");
      } else if(champion){
        const hp = B.nextHp(state);
        end.classList.add("bt-champ");
        add("계속 도전 ▶", ()=> moreFoe(mine, streak, hp), "bt-big bt-next-go");
        const rank = window.Rank && Rank.submitButton("battle", streak.i + 1, "bt-big");
        if(rank) end.appendChild(rank);
        add("그만하기", ()=> pickMode(mine), "bt-back");
      } else if(streak){
        end.classList.add("bt-two");
        add("다시 도전", ()=> challenge(mine));
        add("몬 바꾸기", pickMine);
        const rank = window.Rank && Rank.submitButton("battle", streak.i, "bt-big"); // 0승이면 null
        if(rank) end.appendChild(rank);
      } else {
        add("다시 붙기", ()=> start(mine, foe));
        add("다른 상대", ()=> pickFoe(mine));
        add("몬 바꾸기", pickMine);
      }
      ui.moves.replaceWith(end);
    }, 900);
  }

  // key를 주면 그 사람을 내 몬으로 골라 둡니다.
  function open(key){
    FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
    soundBtn.textContent = FX.isMuted() ? "🔇" : "🔊";
    writeHelp();
    help.hidden = true;
    level = "normal";
    box.hidden = false;
    lock(true);
    const mine = key && everyone().find(p => p.key === key);
    if(mine && everyone().length > 1) pickMode(mine); else pickMine();
  }

  closeBtn.onclick = close;
  box.addEventListener("click", FX.unlock, true); // 다른 앱에 다녀온 뒤에도 누르면 소리가 돌아오게
  helpBtn.onclick = ()=> help.hidden = !help.hidden;
  document.addEventListener("keydown", e => {
    if(e.key === "Escape" && !box.hidden){ e.stopImmediatePropagation(); close(); }
  }, true);
  $("battle-open").onclick = ()=> open();
  window.MonBattleUI = {open, close, versus};
})();
