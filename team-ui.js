// 결맹 드림팀 화면. 계산은 team.js, 인물 이름·그림은 roster.html의 MBTIS · MBTI_GROUPS · bibleSvg를 씁니다.
(function(){
  const T = TeamGame, FX = MonFx;
  // [아이콘, 이름, "~이/가" 꼴]
  const AB = {wise:["💡","지혜","지혜가"], lead:["🚩","추진","추진력이"], heart:["🤗","위로","위로가"],
    craft:["🔨","손재주","손재주가"], brave:["🔥","용기","용기가"], serve:["🍞","섬김","섬김이"]};
  const VERSE_CORD = ["세 겹 줄은 쉽게 끊어지지 아니하느니라", "전 4:12"];
  const VERSE_HOME = ["그러나 이제 하나님이 그 원하시는 대로 지체를 각각 몸에 두셨으니", "고전 12:18"];
  const VERSE_END = [
    ["이와 같이 우리 많은 사람이 그리스도 안에서 한 몸이 되어 서로 지체가 되었느니라", "롬 12:5"],
    ["은사는 여러 가지나 성령은 같고", "고전 12:4"],
    ["철이 철을 날카롭게 하는 것 같이 사람이 그의 친구의 얼굴을 빛나게 하느니라", "잠 27:17"]
  ];
  const VERSE_LAMP = ["주의 말씀은 내 발에 등이요 내 길에 빛이니이다", "시 119:105"];
  const GIFTS = {lunch:["🍱","든든한 도시락","다음 미션에서 아무도 쉬지 않아요"], ears:["👂","밝은 귀","다음 세 미션은 어떤 돌발인지 미리 알아요"],
    practice:["💪","함께 연습",""], redraw:["🔄","다시 모이기 한 번 더","손의 카드를 새로 받을 기회가 늘어요"], lamp:["🪔","등불 하나 켜기","꺼진 등불이 다시 켜져요"]};
  const NOTE = "성경인물의 MBTI는 재미로 붙여 본 것이에요. MBTI가 믿음이나 은사를 정하지 않아요.";

  let s = null, view = null, mine = null, dexBox = null;
  let token = 0, queue = [], skippable = false; // 출발 연출

  const mini = MiniGame.create({id: "team", title: "🧩 결맹 드림팀", opener: "team-open", home, stop, key,
    back: ()=>{ if(!dexBox) return false; closeDex(); return true; }});

  const info = id => MBTIS.find(m => m[0] === id);
  const fullName = id => info(id)[2];
  const name = id => fullName(id).replace(/ \(.*\)/, "");
  const groupOf = id => MBTI_GROUPS[T.group(id)];
  const verse = ([text, where]) => `“${text}” (${where.replace(" ", "\u00a0")})`;

  function face(id, cls){
    const art = el("div", cls);
    art.innerHTML = bibleSvg(id);
    return art;
  }
  function paint(node, id){
    const [main, soft, line] = groupOf(id)[2];
    node.style.setProperty("--c", main);
    node.style.setProperty("--soft", soft);
    node.style.setProperty("--line-c", line);
    return node;
  }
  // 게임 화면 버튼: 손가락이 닿는 순간 동작하고, 키보드로 누른 click도 받습니다.
  function press(cls, text, fn){
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("pointerdown", e => { e.preventDefault(); if(e.button === 0 && !b.disabled) fn(e); });
    b.addEventListener("click", e => { if(e.detail === 0) fn(e); });
    return b;
  }
  const boost = () => s && s.endless ? s.boost : null;
  const tallyOpts = () => s.endless ? {boost: s.boost, pairs: true} : null;
  function chips(id, need){
    const box = el("span", "team-chips");
    const p = T.powers(id, mine, boost());
    Object.keys(p).forEach(a => {
      const chip = el("span", need && need[a] ? "need" : "", AB[a][0] + p[a]);
      chip.title = AB[a][1];
      chip.setAttribute("aria-label", AB[a][1] + " " + p[a]);
      box.appendChild(chip);
    });
    return box;
  }

  function stop(){
    token++;
    queue = [];
    skippable = false;
    closeDex();
    s = view = null;
  }

  // ── 처음 화면 ──
  function home(){
    FX.music("ready");
    const faces = el("div", "team-faces");
    ["ENFJ","ISTP","ISFJ","ESFP"].forEach(id => faces.appendChild(face(id, "team-face")));
    const how = el("div", "team-how");
    ["🔥 연속 도전: 등불 3개가 모두 꺼질 때까지! 별 1개 이하면 하나 꺼지고, 별 3개를 3번 이으면 켜져요.",
      "🎁 5번째마다 큰 미션! 해내면 선물을 하나 골라요.",
      "🤝 짝꿍 두 사람을 함께 보내면 능력 +2, 처음 찾으면 별 +1",
      "🪢 서로 다른 결 셋이 모이면 세 겹 줄! 필요한 능력마다 +1",
      "👂 6장 중 3명, 소문을 듣고 골라요. 다녀온 사람은 한 번 쉬어요."]
      .forEach(t => how.appendChild(el("p", "", t)));

    const pickers = el("div", "team-mine"), chosen = el("p", "exp-note");
    const mark = ()=>{
      [...pickers.children].forEach(b => b.setAttribute("aria-pressed", b.dataset.id === mine));
      chosen.textContent = mine ? `👑 ${name(mine)} 카드가 늘 손에 있고, 가장 높은 능력이 +1이에요.` : "안 골라도 괜찮아요.";
    };
    T.IDS.forEach(id => {
      const b = paint(mini.button("", "", ()=>{ mine = mine === id ? null : id; FX.sound("tap"); mark(); }), id);
      b.dataset.id = id;
      b.append(el("b", "", id), el("small", "", name(id)));
      pickers.appendChild(b);
    });
    mark();
    const nodes = [faces, el("h3", "", "서로 달라서 더 센 우리 팀"), el("p", "exp-word", verse(VERSE_HOME)),
      mini.button("bt-start", "🔥 연속 미션 도전", ()=> start(true)),
      mini.button("exp-menu", "🧩 다섯 미션만 하기", ()=> start(false))];
    if(window.Rank) nodes.push(Rank.viewButton("team"));
    nodes.push(how, el("p", "exp-word", verse(VERSE_LAMP)), el("h3", "team-sub", "👑 내 결 고르기"), pickers, chosen, el("p", "exp-note", NOTE));
    mini.page("pick", ...nodes);
  }

  // ── 게임 화면 ──
  function start(endless){
    mini.stop();
    FX.unlock();
    FX.sound("start");
    FX.music("team");
    s = T.create(Math.floor(Math.random() * 2147483000), mine, {endless});
    const field = el("div", "team-field");
    view = {field, top: el("div", "team-top"), card: el("div", "team-mission"), status: el("div", "team-status"),
      stage: el("div", "team-stage"), bar: el("div", "team-bar")};
    field.append(view.top, view.card, view.status, view.stage, view.bar);
    // 연출 중에 화면을 누르면 빨리 감기
    field.addEventListener("pointerdown", e => { if(skippable){ e.preventDefault(); skip(); } });
    mini.page("team-play", field);
    showMission();
  }

  function showTop(){
    const parts = [el("span", "", s.endless ? `${s.round + 1}번째 미션` : `미션 ${s.round + 1} / ${T.ROUNDS}`)];
    if(s.endless){
      const lamps = el("span", "team-lamps");
      lamps.setAttribute("aria-label", `등불 ${s.lamps}개`);
      for(let i = 0; i < T.LAMPS; i++) lamps.appendChild(el("i", i < s.lamps ? "" : "off", "🪔"));
      parts.push(lamps);
      if(s.streak) parts.push(el("small", "", `연속 ${s.streak}`));
    }
    parts.push(el("strong", "", `⭐ ${s.total}`));
    view.top.replaceChildren(...parts);
  }

  function showMission(){
    const m = T.current(s);
    showTop();
    const title = el("div", "team-title");
    title.append(el("i", "", m.icon), el("b", "", m.title));
    if(m.big) title.appendChild(el("em", "team-tag", "큰 미션"));
    if(m.gold) title.appendChild(el("em", "team-tag", "✨ 별 2배"));
    view.gauges = el("div", "team-gauges");
    const extra = T.surpriseById(m.surprise);
    const rumor = el("p", "team-rumor" + (m.known ? " sure" : ""), m.known
      ? `👂 확실한 소식: ${extra.reveal} (${AB[extra.ability][1]} +2)`
      : (m.big ? "👂 소문(둘 다 일어나요): " : "👂 소문: ") + m.rumors.map(id => T.surpriseById(id).rumor).join(" / "));
    view.rumor = rumor;
    view.field.className = "team-field";
    view.card.className = "team-mission" + (m.big ? " big" : "") + (m.gold ? " gold" : "");
    view.card.replaceChildren(title, el("p", "team-text", m.text), view.gauges, rumor);
    void view.card.offsetWidth;
    view.card.className += " enter";
    showHand();
    if(m.big){
      FX.sound("appear");
      FX.banner(view.field, `${s.round + 1}번째 미션`, "큰 미션!", "power");
    } else if(m.gold) FX.sound("item");
  }

  // 필요한 능력 칸. have만큼 채우고 넘치는 양도 보여 줍니다.
  function gauges(need, have, fresh){
    const hot = [].concat(fresh || []);
    view.gauges.replaceChildren(...Object.keys(need).map(a => {
      const got = have[a] || 0, want = need[a];
      const row = el("div", "team-gauge" + (got >= want ? " full" : "") + (hot.includes(a) ? " fresh" : ""));
      const cells = el("span", "team-cells");
      for(let i = 0; i < want; i++) cells.appendChild(el("i", i < got ? "on" : ""));
      row.append(el("span", "team-label", AB[a][0] + " " + AB[a][1]), cells,
        el("span", "team-num", `${got}/${want}` + (got > want ? ` +${got - want}` : "")));
      return row;
    }));
  }

  function showHand(){
    const m = T.current(s);
    const grid = el("div", "team-hand");
    s.hand.forEach((id, i) => {
      const at = s.picked.indexOf(id);
      const card = paint(press("team-card" + (at >= 0 ? " on" : ""), "", ()=> choose(id)), id);
      card.setAttribute("aria-pressed", at >= 0);
      card.setAttribute("aria-label", `${i + 1}번 ${name(id)}`);
      card.append(face(id, "team-art"), el("b", "", name(id)), chips(id, m.need));
      if(id === mine) card.appendChild(el("span", "team-crown", "👑"));
      if(at >= 0) card.appendChild(el("span", "team-order", "✓"));
      grid.appendChild(card);
    });
    view.stage.replaceChildren(grid);

    const {have, cord, pairs} = T.tally(s.picked, m.need, mine, tallyOpts());
    gauges(m.need, have);
    const notes = [];
    if(cord) notes.push(pairs.length ? "🪢 세 겹 줄!" : "🪢 세 겹 줄! 서로 다른 셋");
    if(pairs.length) notes.push("🤝 짝꿍! " + pairs.map(p => AB[p.ability][1] + " +2").join(", "));
    view.status.className = "team-status" + (notes.length ? " cord" : "");
    view.status.textContent = notes.length ? notes.join(" · ")
      : s.picked.length === T.TEAM ? "준비 끝! 출발을 눌러 주세요"
      : s.resting.length ? "💤 쉬는 중: " + s.resting.map(name).join(" · ")
      : `3명을 골라 주세요 (${s.picked.length}/3)`;

    const again = press("team-tool", !s.redraws ? "🔄 다 썼어요" : "🔄 다시 모이기" + (s.redraws > 1 ? ` ×${s.redraws}` : ""), redraw);
    again.disabled = !s.redraws;
    const dex = mini.button("team-tool", "📖 인물 도감", openDex);
    const go = press("team-go", s.picked.length === T.TEAM ? "출발! 🚀" : `${s.picked.length} / 3`, depart);
    go.disabled = s.picked.length !== T.TEAM;
    view.go = go;
    view.bar.replaceChildren(again, dex, go);
  }

  function choose(id){
    if(!s || s.phase !== "pick") return;
    const events = T.toggle(s, id);
    if(!events.length) return;
    const full = events[0].type === "full";
    FX.sound(full ? "block" : "tap");
    if(!full) showHand();
    const card = view.stage.firstChild.children[s.hand.indexOf(id)];
    if(full){
      view.status.textContent = "3명까지예요. 한 명을 빼 주세요";
      card.classList.add("nope");
      mini.later(()=> card.classList.remove("nope"), 300);
    } else if(events.some(e => e.type === "cord" || e.type === "pair")){
      FX.sound("item");
      FX.burst(view.field, view.status, [events.some(e => e.type === "pair") ? "🤝" : "🪢", "✨"], 8, 70);
    }
  }

  function redraw(){
    if(!s || !T.reshuffle(s).length) return;
    FX.sound("appear");
    showHand();
    view.stage.firstChild.classList.add("fresh");
  }

  // ── 출발 연출 ──
  function run(){
    const my = token;
    const step = queue.shift();
    if(!step) return;
    step[0]();
    if(queue.length) mini.later(()=>{ if(my === token) run(); }, step[1]);
    else skippable = false;
  }
  function skip(){
    token++; // 예약해 둔 다음 단계는 버립니다
    skippable = false;
    view.quiet = true;
    queue.splice(0).forEach(step => step[0]());
    view.quiet = false;
  }
  const fx = fn => { if(!view.quiet) fn(); };

  function depart(){
    if(!s || s.phase !== "pick" || s.picked.length !== T.TEAM) return;
    const m = T.current(s);
    const events = T.depart(s);
    const result = events[events.length - 1];

    const squad = el("div", "team-squad"), outcome = el("div", "team-outcome");
    view.field.className = "team-field away";
    view.stage.replaceChildren(squad, outcome);
    view.bar.replaceChildren(el("p", "team-hint", "화면을 누르면 빨리 감아요"));
    view.status.className = "team-status";
    view.status.textContent = "다녀올게요!";
    gauges(m.need, {});
    FX.sound("lunge");

    const sum = {}, hits = [];
    let need = m.need;
    queue = [[()=>{}, 250]];
    events.forEach(e => {
      if(e.type === "add") queue.push([()=>{
        const who = paint(el("div", "team-member"), e.id);
        who.append(face(e.id, "team-art"), el("b", "", name(e.id)), chips(e.id, m.need));
        squad.appendChild(who);
        Object.keys(e.powers).forEach(a => sum[a] = (sum[a] || 0) + e.powers[a]);
        gauges(need, sum);
        fx(()=>{ FX.sound("drop"); FX.rise(view.field, who, Object.keys(e.powers).map(a => AB[a][0]), 3); });
      }, 500]);
      if(e.type === "pair") queue.push([()=>{
        const p = T.PAIRS[e.index];
        sum[e.ability] = (sum[e.ability] || 0) + 2;
        gauges(need, sum, e.ability);
        view.status.className = "team-status cord";
        view.status.textContent = `🤝 ${p.story} (${p.ref})`;
        fx(()=>{ FX.sound(e.fresh ? "praise" : "item"); FX.banner(view.field, p.story, e.fresh ? "짝꿍 발견! ⭐ +1" : `🤝 짝꿍! ${AB[e.ability][1]} +2`, "power"); });
      }, 1200]);
      if(e.type === "cord") queue.push([()=>{
        Object.keys(AB).forEach(a => sum[a] = (sum[a] || 0) + 1);
        gauges(need, sum);
        view.status.className = "team-status cord";
        view.status.textContent = verse(VERSE_CORD);
        squad.classList.add("tied");
        fx(()=>{ FX.sound("praise"); FX.banner(view.field, "서로 다른 셋, 능력 +1", "🪢 세 겹 줄!", "power"); });
      }, 1100]);
      if(e.type === "surprise") queue.push([()=>{
        const extra = T.surpriseById(e.id);
        need = e.need;
        gauges(need, sum, e.ability);
        view.rumor.className = "team-rumor hit";
        const said = `${extra.icon} ${extra.reveal} (${AB[e.ability][1]} +2)`;
        hits.push(said);
        view.rumor.textContent = hits.join(" · ");
        fx(()=>{ FX.sound("low"); FX.flash(view.field, "#FFD24D"); FX.banner(view.field, "돌발 상황!", `${extra.icon} ${AB[e.ability][1]} +2`, "foe"); });
      }, 1300]);
    });
    queue.push([()=> showResult(m, result), 0]);
    const my = token;
    mini.later(()=>{ if(my === token && queue.length) skippable = true; }, 300);
    run();
  }

  function line(m, r){
    const who = `${name(r.hero)}의 ${AB[r.ability][2]}`;
    if(r.stars === 3) return `${who} 빛났어요! ${m.win}`;
    const lack = AB[r.lack][2];
    if(r.stars === 2) return `${who} 큰 힘이 됐어요. ${lack} 살짝 모자랐지만 잘 해냈어요!`;
    if(r.stars === 1) return `${lack} 조금 모자랐어요. 다음엔 함께 채워요.`;
    return `만만치 않은 하루였어요. ${lack} 더 필요했지만, 함께 가 준 것만으로 든든해요.`;
  }

  // 황금·짝꿍·등불 안내
  function notes(r){
    const out = [];
    if(r.gold && r.stars) out.push("✨ 황금 미션, 별 2배!");
    if(r.found) out.push(`🤝 짝꿍 발견! ⭐ +${r.found}`);
    if(r.lamp < 0) out.push(s.lamps ? `🪔 등불 하나가 꺼졌어요. 아직 ${s.lamps}개 남았어요.` : "🪔 마지막 등불까지 왔어요. 정말 잘 달려왔어요!");
    if(r.lamp > 0) out.push("🪔 별 3개를 3번 이어서! 등불이 다시 켜졌어요.");
    if(r.full) out.push("🪔 등불이 가득해서 ⭐ +2!");
    return out;
  }

  function showResult(m, r){
    skippable = false;
    gauges(r.need, r.have, m.surprises.map(id => T.surpriseById(id).ability));
    showTop();
    const stars = el("div", "team-stars");
    stars.setAttribute("aria-label", `별 ${r.stars}개`);
    for(let i = 0; i < 3; i++){
      const star = el("i", i < r.stars ? "on" : "", "★");
      star.style.animationDelay = i * .15 + "s";
      stars.appendChild(star);
    }
    const outcome = view.stage.lastChild;
    outcome.replaceChildren(stars, el("p", "", line(m, r)));
    if(s.endless) notes(r).forEach(t => outcome.appendChild(el("p", "team-note", t)));
    FX.sound(["block","item","heal","win"][r.stars]);
    if(r.stars === 3) FX.burst(view.field, stars, ["⭐","✨","🎉"], 14, 120);
    if(r.lamp) mini.later(()=>{
      FX.sound(r.lamp < 0 ? "low" : "armor");
      FX.rise(view.field, view.top, [r.lamp < 0 ? "💨" : "🪔", "✨"], 4);
    }, 500);

    const over = s.endless ? !s.lamps : s.round === T.ROUNDS - 1;
    const present = s.endless && !over && m.big && r.stars >= 2;
    const next = mini.button("team-go wide", over ? "결과 보기 🏁" : present ? "선물 고르기 🎁" : "다음 미션 ▶", advance);
    next.disabled = true; // 빨리 감던 손가락이 바로 누르지 않게
    view.next = next;
    view.bar.replaceChildren(next);
    const my = token;
    mini.later(()=>{ if(my === token) next.disabled = false; }, 600);
  }

  function advance(){
    if(!s || s.phase !== "result" || !view.next || view.next.disabled) return;
    view.next.disabled = true;
    const events = T.next(s);
    if(events[0].type === "end"){
      FX.music(null);
      FX.sound(s.total >= 7 ? "win" : "heal");
      view.stage.replaceChildren(el("div", "team-drum", "🎊"));
      mini.later(showEnd, 900);
      return;
    }
    view.next = null;
    if(events[0].type === "gift"){ showGift(events[0].gifts); return; }
    FX.sound("tap");
    showMission();
  }

  // ── 선물 ──
  function showGift(keys){
    FX.sound("appear");
    const hero = s.last.hero, p = T.powers(hero, mine, s.boost);
    const best = Object.keys(p).reduce((a, b) => p[b] > p[a] ? b : a);
    const buttons = keys.map(key => {
      const [icon, label, text] = GIFTS[key];
      const b = mini.button("team-gift", "", ()=> takeGift(key));
      b.append(el("i", "", icon), el("b", "", label),
        el("small", "", key === "practice" ? `${name(hero)}의 ${AB[best][1]}, 이번 도전 내내 +1` : text));
      b.disabled = true; // 빨리 감던 손가락이 바로 고르지 않게
      return b;
    });
    view.gifts = {keys, buttons};
    mini.page("pick", el("h3", "", "🎁 선물을 하나 골라요"), el("p", "run-sum", "큰 미션을 해냈어요!"), ...buttons);
    const my = token;
    mini.later(()=>{ if(my === token) buttons.forEach(b => b.disabled = false); }, 600);
  }
  function takeGift(key){
    const g = view && view.gifts;
    if(!s || s.phase !== "gift" || !g || g.buttons[0].disabled || !T.gift(s, key).length) return;
    view.gifts = null;
    FX.sound("item");
    mini.page("team-play", view.field);
    showMission();
  }

  // ── 끝 ──
  function showEnd(){
    const endless = s.endless, total = s.total, met = s.met.slice(), word = VERSE_END[s.seed % VERSE_END.length];
    const count = s.round + 1, found = endless ? s.found.map(i => T.PAIRS[i]) : [];
    const wrap = el("div", "team-end");
    const faces = el("div", "team-met");
    met.forEach(id => {
      const who = el("div");
      who.append(face(id, "team-art"), el("small", "", name(id)));
      faces.appendChild(who);
    });
    const score = el("div", "run-score", endless ? `⭐ ${total}` : `⭐ ${total} / 15`);
    const again = mini.button("bt-start", endless ? "🔥 다시 도전" : "🔁 다시 하기", ()=> start(endless));
    const back = mini.button("bt-back", "처음으로", mini.home);
    wrap.append(el("p", "run-sum", endless ? `🪔 ${count}개의 미션을 함께했어요` : "우리 팀의 별"), score,
      el("h3", "", endless ? T.endlessTitle(total) : T.title(total)));
    if(found.length){
      const list = el("div", "team-found");
      list.appendChild(el("p", "run-sum", `찾은 짝꿍 ${found.length}쌍`));
      found.forEach(p => list.appendChild(el("span", "", `🤝 ${name(p.a)} · ${name(p.b)}`)));
      wrap.appendChild(list);
    }
    wrap.append(faces, el("p", "run-sum", `${met.length}명이 함께했어요`), el("p", "exp-word", verse(word)), again);
    const submit = endless && window.Rank && Rank.submitButton("team", total); // 0점이면 버튼 없음
    if(submit) wrap.appendChild(submit);
    wrap.appendChild(back);
    mini.page("pick", wrap);
    view = null;
    if(total >= (endless ? 35 : 13)){
      FX.sound("praise");
      [0, 350, 700].forEach(ms => mini.later(()=> FX.burst(wrap, score, ["🎉","✨","⭐","🎊"], 18, 170), ms));
    }
  }

  // ── 인물 도감(고르던 상태는 그대로) ──
  function openDex(){
    if(!s || s.phase !== "pick" || dexBox) return;
    FX.sound("tap");
    dexBox = el("div", "bt-help team-dex");
    dexBox.appendChild(el("h3", "", "📖 인물 도감"));
    if(s.endless){
      dexBox.appendChild(el("h4", "", "🤝 짝꿍 이야기"));
      T.PAIRS.forEach((p, i) => {
        const found = s.found.includes(i);
        const row = el("div", "team-pair" + (found ? " found" : ""));
        row.append(el("b", "", `${found ? "✓ " : ""}${name(p.a)} · ${name(p.b)}  ${AB[p.ability][0]} ${AB[p.ability][1]} +2`),
          el("small", "", `${p.story} (${p.ref})`));
        dexBox.appendChild(row);
      });
    }
    T.IDS.forEach((id, i) => {
      if(i % 4 === 0){
        const head = el("h4", "", groupOf(id)[0]);
        head.style.color = groupOf(id)[2][0];
        dexBox.appendChild(head);
      }
      const row = paint(el("section"), id);
      const text = el("div");
      const title = el("b", "", (id === mine ? "👑 " : "") + fullName(id));
      if(s.resting.includes(id)) title.appendChild(el("em", "", "💤 쉬는 중"));
      text.append(title, el("small", "", `${id} · ${info(id)[1]}`), chips(id, T.current(s).need), el("p", "", info(id)[3]));
      row.append(face(id, "team-art"), text);
      dexBox.appendChild(row);
    });
    dexBox.append(el("p", "exp-note", NOTE), mini.button("bt-big", "닫기", closeDex));
    mini.box.appendChild(dexBox);
  }
  function closeDex(){
    if(dexBox) dexBox.remove();
    dexBox = null;
  }

  // 1~6 카드 고르기/빼기, Enter 출발/다음, 선물 1~3
  function key(e){
    if(!s || !view || dexBox || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.target.closest && e.target.closest(".bt-head")) return;
    if(s.phase === "gift"){
      // Enter는 초점이 있는 선물 버튼이 직접 받습니다
      if(view.gifts && /^[1-3]$/.test(e.key) && !e.repeat){ e.preventDefault(); takeGift(view.gifts.keys[+e.key - 1]); }
      else if(e.key === "Enter" && e.repeat) e.preventDefault();
      return;
    }
    if(e.key === "Enter"){
      // 도감·다시 모이기에 초점이 있으면 그 버튼이 눌리게 둡니다
      if(e.target.classList && e.target.classList.contains("team-tool")) return;
      e.preventDefault();
      if(e.repeat) return;
      if(s.phase === "pick") depart();
      else if(skippable) skip();
      else advance();
    } else if(/^[1-6]$/.test(e.key) && !e.repeat && s.phase === "pick"){
      e.preventDefault();
      choose(s.hand[+e.key - 1]);
    }
  }
})();
