// 몬 배틀 — 전투 계산만 담당합니다(화면은 battle-ui.js). 결과는 어디에도 저장하지 않습니다.
// 도감 수치는 차이가 너무 커서 좁은 범위로 바꿔 씁니다. 승패는 수치보다 기술 고르기에 달리도록 했습니다.
(function(root){
  const MOVES = ["attack", "special", "praise", "food"];
  const COST = 3;            // 필살기에 필요한 기운
  const CAP = .65;           // 한 번에 깎을 수 있는 최대 체력 비율
  const ITEM_MAX = 2;

  // [그림, 이름, 설명]
  const ITEMS = {
    samson:  ["💪", "삼손의 머리카락", "다음 공격의 공격력 10배"],
    moses:   ["🪄", "모세의 지팡이", "다음 필살기의 거룩력 10배 + 기운 가득"],
    gideon:  ["📯", "기드온 300용사", "다음 공격이 3~5번 연속 공격"],
    manna:   ["🍞", "만나", "체력 40% 회복"],
    shield:  ["🛡️", "믿음의 방패", "다음에 받는 피해를 한 번 막음"],
    jericho: ["🎺", "여리고 나팔", "상대의 방패·강화를 부수고 기운을 0으로"],
    nap:     ["😴", "유두고의 졸음", "상대가 이번 턴에 졸아요"]
  };
  // 필살기의 덤 효과(MBTI 앞뒤 글자 묶음)
  const STYLES = {
    NT: "상대의 강화를 지움", NF: "준 피해의 35%만큼 회복", SJ: "다음 피해 절반", SP: "3번 나눠 때림"
  };
  const styleOf = mbti => /^[EI][NS][TF][JP]$/.test(mbti) ? (mbti[1] === "N" ? "N" + mbti[2] : "S" + mbti[3]) : "";

  // 0~1로 바꿉니다. 값이 없으면 중간.
  const norm = (v, min, max) => Number.isFinite(v) ? Math.max(0, Math.min(1, (v - min) / (max - min))) : .5;

  function fighter(info){
    const raw = info.raw || {};
    const maxHp = Math.round(265 + 20 * norm(raw.hp, 1975, 2012));
    return {
      name: info.name, mbti: info.mbti || "", blood: info.blood || "", style: styleOf(info.mbti || ""),
      praise: info.praise || "콧노래", food: info.food || "주먹밥", special: info.special || "힘껏 외치기", raw,
      maxHp, hp: maxHp,
      atk: 44 + 7 * norm(raw.atk, 0, 9999),
      holy: 112 + 16 * norm(raw.holy, 0, 1500),
      tough: 1 - .07 * norm(raw.def, 101, 1231),
      spd: norm(raw.spd, 0, 9999),   // 먼저 때릴 확률 10~90%
      energy: 1, heals: 3, items: [],
      atk10: false, holy10: false, multi: false, shield: false, half: false, sleep: false, guardedLast: false
    };
  }

  const pickOne = (rng, list) => list[Math.floor(rng() * list.length)];
  const snap = s => s.f.map(f => ({hp: f.hp, maxHp: f.maxHp, energy: f.energy, heals: f.heals, items: f.items.slice(),
    atk10: f.atk10, holy10: f.holy10, multi: f.multi, shield: f.shield, half: f.half, sleep: f.sleep}));
  const say = (s, out, msg, fx) => out.push({msg, fx: fx || null, snap: snap(s)});

  function giveItem(s, side, rng, out){
    const f = s.f[side];
    if(f.items.length >= ITEM_MAX) return;
    const id = pickOne(rng, Object.keys(ITEMS));
    f.items.push(id);
    say(s, out, `🎁 ${f.name}에게 「${ITEMS[id][1]}」 아이템!`, {side, kind: "item"});
  }

  function create(a, b, rng){
    const s = {f: [fighter(a), fighter(b)], turn: 0, over: false, winner: null, foeMove: "attack", hint: ""};
    rng = rng || Math.random;
    s.f.forEach(f => f.items.push(pickOne(rng, Object.keys(ITEMS))));
    return s;
  }

  const legal = (s, side) => {
    const f = s.f[side];
    return MOVES.filter(m => m === "attack" || (m === "special" && f.energy >= COST) || (m === "praise" && !f.guardedLast) || (m === "food" && f.heals > 0));
  };

  function useItem(s, side, index, rng){
    const out = [];
    const f = s.f[side], foe = s.f[1 - side], id = f.items[index];
    if(s.over || !id) return out;
    f.items.splice(index, 1);
    const [icon, label] = ITEMS[id];
    say(s, out, `${icon} ${f.name}의 「${label}」!`, {side, kind: "item", icon});
    const times10 = (title, v) => v > 0 ? `${title} ${v} → ${v * 10}!!` : `${title} 10배!!`;
    if(id === "samson"){ f.atk10 = true; say(s, out, times10("공격력", f.raw.atk), {side, kind: "power", label: "공격력 ×10"}); }
    if(id === "moses"){ f.holy10 = true; f.energy = COST; say(s, out, times10("거룩력", f.raw.holy) + " 기운도 가득!", {side, kind: "power", label: "거룩력 ×10"}); }
    if(id === "gideon"){ f.multi = true; say(s, out, "300용사가 뒤에 줄을 섰다! 연속 공격 준비!", {side, kind: "power", label: "연속 공격!"}); }
    if(id === "manna"){ heal(s, side, Math.round(f.maxHp * .4), out, "하늘에서 만나가 내렸다!"); }
    if(id === "shield"){ f.shield = true; say(s, out, "든든한 방패가 생겼다!", {side, kind: "guard"}); }
    if(id === "jericho"){
      foe.shield = foe.half = foe.atk10 = foe.holy10 = foe.multi = false;
      foe.energy = 0;
      say(s, out, `뿌우우! ${foe.name}의 방패·강화·기운이 와르르 무너졌다!`, {side: 1 - side, kind: "hit", amount: 0});
    }
    if(id === "nap"){ foe.sleep = true; say(s, out, `${foe.name}의 눈꺼풀이 무거워진다…`, {side: 1 - side, kind: "sleep"}); }
    return out;
  }

  function heal(s, side, amount, out, msg, kind){
    const f = s.f[side], got = Math.min(amount, f.maxHp - f.hp);
    f.hp += got;
    say(s, out, `${msg} 체력 +${got}`, {side, kind: kind || "heal", amount: got});
  }

  // 컴퓨터의 선택. 내가 무엇을 고를지는 보지 않습니다.
  function choose(s, side, rng){
    const f = s.f[side], foe = s.f[1 - side], can = legal(s, side), r = rng();
    if(can.includes("praise") && (foe.atk10 || foe.holy10) && r < .65) return "praise";
    if(can.includes("special") && rng() < (foe.guardedLast ? .9 : .65)) return "special";
    if(can.includes("food") && f.hp < f.maxHp * .45 && rng() < .5) return "food";
    if(can.includes("praise") && rng() < (foe.energy >= COST ? .5 : .2)) return "praise";
    return "attack";
  }

  const HINTS = {
    attack:  ["주먹을 꼭 쥐고 있다", "이쪽을 째려보며 다가온다"],
    special: ["온몸에서 빛이 난다… 큰 기술이 올 것 같다", "눈빛이 달라졌다… 필살기를 노린다"],
    praise:  ["목을 가다듬고 있다", "두 손을 모으려 한다"],
    food:    ["배에서 꼬르륵 소리가 난다", "도시락 쪽을 흘끔거린다"]
  };

  // 턴 시작: 아이템 지급 → 컴퓨터 아이템 → 컴퓨터 선택과 눈치(힌트는 가끔 속임수).
  function startTurn(s, rng){
    rng = rng || Math.random;
    const out = [];
    if(s.over) return out;
    s.turn++;
    if(s.turn > 1) [0, 1].forEach(side => { if(rng() < (s.f[side].blood === "B형" ? .45 : .3)) giveItem(s, side, rng, out); });
    if(s.turn === 16) say(s, out, "🌇 해가 지고 있다! 이제부터 피해가 커진다!");
    const foe = s.f[1];
    for(let i = foe.items.length - 1; i >= 0; i--){
      const id = foe.items[i];
      if(id === "manna" && foe.hp > foe.maxHp * .6) continue;
      if(rng() < .6){ out.push(...useItem(s, 1, i, rng)); break; } // 한 턴에 하나만
    }
    s.foeMove = choose(s, 1, rng);
    const shownMove = rng() < .8 ? s.foeMove : pickOne(rng, legal(s, 1));
    s.hint = `👀 ${foe.name}: ${pickOne(rng, HINTS[shownMove])}`;
    s.shown = shownMove;
    return out;
  }

  // 한 대 때리기. 방패·막기·반격을 여기서 처리합니다.
  function strike(s, side, base, kind, guard, rng, out){
    const f = s.f[side], foe = s.f[1 - side];
    if(foe.shield){
      foe.shield = false;
      say(s, out, `🛡️ ${foe.name}의 방패가 막았다!`, {side: 1 - side, kind: "block"});
      return 0;
    }
    let dmg = base * foe.tough * (.9 + rng() * .2) * (s.turn >= 16 ? 1 + (s.turn - 15) * .25 : 1);
    const crit = rng() < (f.blood === "A형" ? .2 : .1);
    if(crit) dmg *= 1.5;
    if(foe.blood === "O형") dmg *= .92;
    if(foe.half){ foe.half = false; dmg *= .5; }
    const raw = Math.min(dmg, foe.maxHp * CAP);
    dmg = Math.max(1, Math.round(raw * (guard ? (kind === "special" ? .1 : .3) : 1)));
    foe.hp = Math.max(0, foe.hp - dmg);
    say(s, out, `${crit ? "💥 급소에 맞았다! " : ""}${foe.name}에게 ${dmg}의 피해!${guard ? " (막는 중)" : ""}`, {side: 1 - side, kind: "hit", amount: dmg, crit, guard});
    if(guard && kind === "special" && foe.hp > 0){
      const back = Math.round(raw * (foe.blood === "AB형" ? .7 : .55));
      f.hp = Math.max(0, f.hp - back);
      say(s, out, `✨ 반격! ${foe.name}의 찬양이 필살기를 튕겨냈다! ${f.name}에게 ${back}!`, {side, kind: "hit", amount: back});
    }
    return dmg;
  }

  function attack(s, side, move, moves, rng, out){
    const f = s.f[side], foe = s.f[1 - side], guard = moves[1 - side] === "praise";
    if(move === "attack"){
      let power = f.atk, hits = 1;
      if(f.atk10){ power *= 10; f.atk10 = false; }
      if(f.multi){ hits = 3 + Math.floor(rng() * 3); power *= .55; f.multi = false; }
      const ambush = moves[1 - side] === "food";
      if(ambush) power *= 1.8;
      say(s, out, `⚔️ ${f.name}의 공격!${ambush ? " 먹는 틈을 노렸다!" : ""}`, {side, kind: "lunge"});
      let total = 0;
      for(let i = 0; i < hits && foe.hp > 0 && f.hp > 0; i++){
        if(total >= foe.maxHp * CAP) break; // 연속 공격도 한 번에 65%까지
        total += strike(s, side, Math.min(power, foe.maxHp * CAP - total), "attack", guard, rng, out);
      }
      if(hits > 1) say(s, out, `연속 공격 끝! 모두 ${total}의 피해!`);
      f.energy = Math.min(COST, f.energy + 1);
    } else {
      let power = f.holy;
      if(f.holy10){ power *= 10; f.holy10 = false; }
      f.energy = 0;
      say(s, out, `⚡ ${f.name}의 필살기 「${f.special}」!!`, {side, kind: "special", label: f.special, mbti: f.mbti, by: f.name});
      const hits = f.style === "SP" ? 3 : 1;
      let total = 0;
      for(let i = 0; i < hits && foe.hp > 0 && f.hp > 0; i++){
        if(total >= foe.maxHp * CAP) break;
        total += strike(s, side, Math.min(power / hits, foe.maxHp * CAP - total), "special", guard, rng, out);
      }
      if(f.hp > 0){
        if(f.style === "NF" && total > 0) heal(s, side, Math.round(total * .35), out, "은혜가 돌아왔다!");
        if(f.style === "SJ"){ f.half = true; say(s, out, `${f.name}은 자세를 단단히 잡았다(다음 피해 절반)`, {side, kind: "guard"}); }
        if(f.style === "NT" && (foe.atk10 || foe.holy10 || foe.multi || foe.shield)){
          foe.atk10 = foe.holy10 = foe.multi = foe.shield = false;
          say(s, out, `${foe.name}의 강화가 지워졌다!`, {side: 1 - side, kind: "sleep"});
        }
      }
    }
  }

  function finish(s, out){
    const down = s.f.findIndex(f => f.hp <= 0);
    if(down < 0 || s.over) return s.over;
    s.over = true;
    s.winner = 1 - down;
    say(s, out, `${s.f[down].name}은 지쳐서 쉬러 갔다… 💤`, {side: down, kind: "ko"});
    return true;
  }

  // 내 선택을 받아 이번 턴을 진행합니다. 컴퓨터 선택은 startTurn 때 이미 정해져 있습니다.
  function play(s, myMove, rng){
    rng = rng || Math.random;
    const out = [];
    if(s.over || !legal(s, 0).includes(myMove)) return out;
    const moves = [myMove, legal(s, 1).includes(s.foeMove) ? s.foeMove : "attack"];
    s.f.forEach((f, side)=>{
      if(!f.sleep) return;
      f.sleep = false;
      moves[side] = "sleep";
      say(s, out, `😴 ${f.name}은 꾸벅꾸벅 졸고 있다…`, {side, kind: "sleep"});
    });
    // 1) 찬양(막기) 2) 먹방 3) 빠른 쪽부터 공격
    s.f.forEach((f, side)=>{
      f.guardedLast = moves[side] === "praise";
      if(!f.guardedLast) return;
      f.energy = Math.min(COST, f.energy + 1);
      say(s, out, `🎵 ${f.name}은 「${f.praise}」를 부르며 막는다! 기운 +1`, {side, kind: "praise"});
    });
    s.f.forEach((f, side)=>{
      if(moves[side] !== "food") return;
      f.heals--;
      heal(s, side, Math.round(f.maxHp * .28), out, `🍚 ${f.name}의 「${f.food}」 먹방!`, "eat");
    });
    const faster = rng() < .5 + (s.f[0].spd - s.f[1].spd) * .4 ? 0 : 1;
    for(const side of [faster, 1 - faster]){
      if(moves[side] !== "attack" && moves[side] !== "special") continue;
      attack(s, side, moves[side], moves, rng, out);
      if(finish(s, out)) break;
    }
    return out;
  }

  const api = {create, startTurn, play, useItem, legal, choose, snap, ITEMS, STYLES, COST, MOVES};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MonBattle = api;
})(this);
