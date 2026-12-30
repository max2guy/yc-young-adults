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
  head.append(el("b", "", "⚔️ 몬 배틀"), soundBtn, helpBtn, closeBtn);
  const body = el("div", "bt-body");
  const help = el("div", "bt-help");
  help.hidden = true;
  box.append(head, body, help);
  document.body.appendChild(box);

  let run = 0;          // 닫거나 새로 시작하면 늘려서, 진행 중인 연출을 멈춥니다.
  let skip = null;      // 연출 기다림 건너뛰기
  let game = null;      // {state, me, foe, busy, ui}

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
    help.replaceChildren(el("h3", "", "이렇게 싸워요"));
    const list = el("ul");
    ["상대의 눈치(👀)를 보고 고르세요. 가끔은 속임수입니다.",
     "⚡ 필살기가 올 것 같으면 → 🎵 찬양으로 막으면 반격!",
     "🍚 먹방을 할 것 같으면 → ⚔️ 공격하면 1.8배!",
     "⚔️ 공격이 올 것 같으면 → 🎵 찬양으로 막기",
     "🎵 막기를 할 것 같으면 → 🍚 먹방으로 여유롭게 회복",
     "필살기는 기운 3칸, 찬양은 두 번 연속 못 쓰고, 먹방은 3번까지",
     "🎲 랜덤 능력: 한쪽은 창, 한쪽은 방패! 두 턴 동안",
     "💪 삼손 10배 ↔ 🪞 거울 방패(그 턴만) → 한 번 참았다가 때리기",
     "🪄 모세 10배 ↔ 🛡️ 믿음 방패 → 공격으로 방패 먼저 깨기",
     "📯 300용사 ↔ 🔥 가시 갑옷 → 창을 받았으면 필살기로",
     "🍞 만나(회복) ↔ 🐟 오병이어(기운 가득)",
     "10배가 걸려도 한 번에 깎는 건 상대 체력의 65%까지",
     "🛡️ 밀리고 있으면 전신갑주가 날아와요. 누르면 2턴 무적 + 필살기 준비!"].forEach(t => list.appendChild(el("li", "", t)));
    const styles = el("p", "", "필살기 덤(MBTI): " + Object.entries(B.STYLES).map(([k, v]) => k + " " + v).join(" · "));
    const traits = el("p", "", "혈액형 특성: A 급소 2배 확률 · B 먹방 회복 더 많이 · O 덜 아픔 · AB 반격 강함");
    const ok = el("button", "bt-big", "알겠어요");
    ok.type = "button";
    ok.onclick = ()=> help.hidden = true;
    help.append(list, styles, traits, ok);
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
      if(await show(B.grabArmor(game.state))) ready();
    };
    game.ui.field.appendChild(btn);
    FX.sound("appear");
    armor = {node: btn, timer: setTimeout(()=>{
      dropArmor();
      if(game && !game.busy) game.ui.text.textContent = "전신갑주가 날아가 버렸다…";
    }, 5500)};
  }
  function stop(){ run++; if(skip) skip(); dropArmor(); game = null; help.hidden = true; }
  function close(){ stop(); FX.music(null); box.hidden = true; lock(false); }

  function face(name, cls){
    const art = el("div", cls);
    art.innerHTML = avatarSvg(name); // 이름으로 만든 고정 그림
    art.setAttribute("aria-hidden", "true");
    return art;
  }

  function chooser(title, people, onPick, random){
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
    people.forEach(p => add(face(String(p.data.name || "(이름 없음)"), "bt-face"), monName(p.data), ()=> onPick(p)));
    body.replaceChildren(el("h3", "", title), grid);
    body.scrollTop = 0;
  }

  function pickMine(){
    stop();
    const all = everyone();
    if(all.length < 2){ body.className = "bt-body pick"; body.replaceChildren(el("h3", "", "배틀하려면 두 명 이상 등록해야 해요.")); return; }
    chooser("내 몬을 골라요", all, pickFoe);
  }
  function pickFoe(mine){
    stop();
    chooser(monName(mine.data) + "의 상대는?", everyone().filter(p => p.key !== mine.key), foe => versus(mine, foe), true);
  }

  // 대결 준비 화면: 두 몬을 비교해 보고 "배틀 시작"을 눌러야 싸움이 시작됩니다.
  function versus(mine, foe){
    stop();
    const pair = [info(mine), info(foe)];
    FX.music("ready");
    body.className = "bt-body vs";
    const stage = el("div", "bt-vs");
    pair.forEach((m, i)=>{
      const card = el("div", "bt-vs-card " + (i ? "foe" : "me"));
      const art = el("div", "bt-vs-art");
      art.innerHTML = avatarSvg(m.face); // 이름으로 만든 고정 그림(얼굴만)
      card.append(art, el("b", "", m.name), el("small", "", "⚡ " + (m.special || "힘껏 외치기")));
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
    const go = el("button", "bt-start", "⚔️ 배틀 시작!");
    go.type = "button";
    go.onclick = ()=> start(mine, foe);
    const back = el("button", "bt-back", "다른 상대 고르기");
    back.type = "button";
    back.onclick = ()=> pickFoe(mine);
    const rules = el("button", "bt-back", "📖 싸우는 법");
    rules.type = "button";
    rules.onclick = ()=> help.hidden = false;
    const links = el("div", "bt-links");
    links.append(rules, back);
    body.replaceChildren(stage, table, el("p", "bt-tip", "수치보다 중요한 건 눈치! 상대의 행동(👀)을 읽으면 이깁니다."), go, links);
    body.scrollTop = 0;
  }

  function side(cls, f){
    const hud = el("div", "bt-hud");
    const bar = el("div", "bt-hp"), ghost = el("u"), fill = el("i");
    bar.append(ghost, fill);
    const num = el("span", "bt-num"), energy = el("span", "bt-energy"), chips = el("div", "bt-chips");
    const line = el("div", "bt-line");
    line.append(num, energy);
    hud.append(el("div", "bt-name", f.name), bar, line, chips);
    const sprite = el("div", "bt-sprite");
    sprite.innerHTML = avatarSvg(f.face);
    sprite.setAttribute("aria-hidden", "true");
    const stand = el("div", "bt-stand");
    stand.appendChild(sprite);
    const row = el("div", "bt-row " + cls);
    if(cls === "foe") row.append(hud, stand); else row.append(stand, hud);
    return {row, sprite, fill, num, energy, chips, ghost};
  }

  function start(mine, foe){
    stop();
    const a = info(mine), b = info(foe);
    const state = B.create(a, b);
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
    game = {state, mine, foe, busy: true, ui: {sides, text, hint, items, buttons, moves, field}};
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
    const me = snap[0], f = state.f[0];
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
      special: ["⚡ " + (f.special || "필살기"), me.energy >= B.COST ? "필살기 · 지금!" : `필살기 · 기운 ${me.energy}/${B.COST}`],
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
      setTimeout(()=>{ if(game && game.ui.field === field) FX.fly(field, sprite, other.sprite, FX.SPECIAL_ICONS[fx.mbti] || "📢", 5); }, 800);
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
    const timer = setTimeout(finish, ms);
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
      await new Promise(next => setTimeout(next, 24));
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
    if(await show([
      {msg: `앗! ${b.name}이 나타났다! (${stat(b)})`, snap, fx: {side: 1, kind: "item"}},
      {msg: `${a.name}, 출동! (${stat(a)})`, snap, fx: {side: 0, kind: "item"}}
    ])) turn();
  }

  function ready(){
    game.busy = false;
    game.ui.text.textContent = `${game.state.f[0].name}, 무엇을 할까?`;
    game.ui.hint.textContent = game.state.hint;
    render(B.snap(game.state));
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
    render(B.snap(game.state));
    if(!await show(B.play(game.state, move))) return;
    if(game.state.over) result(); else turn();
  }

  function result(){
    const {state, mine, foe, ui} = game;
    game.over = true;
    render(B.snap(state));
    ui.text.textContent = `🏆 ${state.f[state.winner].name}의 승리!`;
    ui.hint.textContent = `${state.turn}턴 만에 끝났어요.`;
    const winner = ui.sides[state.winner].sprite;
    move(winner, "hop");
    FX.music(null);
    FX.sound(state.winner === 0 ? "win" : "lose");
    if(state.winner === 0){
      FX.burst(ui.field, winner, ["🎉","✨","🎊","⭐"], 16, 150);
    }
    const end = el("div", "bt-end");
    [["다시 붙기", ()=> start(mine, foe)], ["다른 상대", ()=> pickFoe(mine)], ["몬 바꾸기", pickMine]].forEach(([label, fn])=>{
      const btn = el("button", "bt-big", label);
      btn.type = "button";
      btn.onclick = fn;
      end.appendChild(btn);
    });
    ui.items.replaceChildren();
    ui.moves.replaceWith(end);
  }

  // key를 주면 그 사람을 내 몬으로 골라 둡니다.
  function open(key){
    FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
    soundBtn.textContent = FX.isMuted() ? "🔇" : "🔊";
    writeHelp();
    help.hidden = true;
    box.hidden = false;
    lock(true);
    const mine = key && everyone().find(p => p.key === key);
    if(mine && everyone().length > 1) pickFoe(mine); else pickMine();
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
