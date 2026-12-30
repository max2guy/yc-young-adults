// 몬 배틀 — 전투 계산만 담당합니다(화면은 battle-ui.js). 결과는 어디에도 저장하지 않습니다.
// 도감 수치는 차이가 너무 커서 좁은 범위로 바꿔 씁니다. 승패는 수치보다 기술 고르기에 달리도록 했습니다.
(function(root){
  const MOVES = ["attack", "special", "praise", "food"];
  const COST = 3;            // 필살기에 필요한 기운
  const CAP = .65;           // 한 번에 깎을 수 있는 최대 체력 비율

  // 랜덤 능력: 한쪽은 "창", 다른 쪽은 그것을 받아치는 "방패"를 받습니다. [그림, 짧은 이름, 설명, 받은 사람이 할 일]
  const ABILITIES = {
    samson: ["💪", "삼손 10배",  "다음 공격의 공격력 10배",            "거울은 이번 턴뿐! 참았다가 때려요"],
    mirror: ["🪞", "거울 방패",  "이번 턴, 상대의 공격을 막고 되돌려 줌", "이번 턴만! 상대가 때리면 튕겨내요"],
    moses:  ["🪄", "모세 10배",  "다음 필살기의 거룩력 10배 + 기운 가득", "공격으로 방패 먼저 깨기!"],
    shield: ["🛡️", "믿음 방패",  "다음 피해를 한 번 막음",             "한 번은 안전해요"],
    gideon: ["📯", "300용사",    "다음 공격이 3~5번 연속",             "가시가 무서우면 필살기로!"],
    thorns: ["🔥", "가시 갑옷",  "공격받으면 덜 아프고 되돌려 줌",     "상대가 때리면 따가워요"],
    manna:  ["🍞", "만나",       "체력 35% 회복",                      "든든하게 회복했어요"],
    loaves: ["🐟", "오병이어",   "기운 가득",                          "필살기를 바로 쓸 수 있어요"]
  };
  const PAIRS = [["samson","mirror"], ["moses","shield"], ["gideon","thorns"], ["manna","loaves"]];
  const clearBuffs = f => { f.atk10 = f.holy10 = f.multi = f.shield = f.mirror = f.thorns = false; };
  // 필살기의 덤 효과(MBTI 앞뒤 글자 묶음). text는 준비 화면, short는 필살기 버튼에 씁니다.
  const STYLES = {
    NT: {text: "상대 강화 지우기",    short: "강화 지우기"},
    NF: {text: "준 피해의 35% 회복",  short: "35% 회복"},
    SJ: {text: "다음 피해 절반",      short: "다음 피해 절반"},
    SP: {text: "3번 나눠 때리기",     short: "3번 때리기"}
  };
  const TRAITS = {"A형": "급소 확률 2배", "B형": "먹방 회복 더 많이", "O형": "늘 조금 덜 아픔", "AB형": "반격이 더 강함"};
  // 난이도. 수치는 올려 주지 않고, 힌트가 맞을 확률(truth)과 상대의 판단만 다릅니다.
  const LEVELS = {
    easy:   {icon: "🍼", name: "순한맛", truth: .95},
    normal: {icon: "🌶️", name: "보통맛", truth: .8},
    hard:   {icon: "🔥", name: "매운맛", truth: .55}
  };
  const SILLY = .5;          // 순한맛 상대가 아무거나 고를 확률
  const RECOVER = .5;        // 3연승에서 이기면 회복하는 최대 체력 비율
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
      energy: 1, heals: 3,
      atk10: false, holy10: false, multi: false, shield: false, mirror: false, thorns: false, half: false, guardedLast: false, invincible: 0
    };
  }

  const pickOne = (rng, list) => list[Math.floor(rng() * list.length)];
  const snap = s => s.f.map(f => ({hp: f.hp, maxHp: f.maxHp, energy: f.energy, heals: f.heals,
    atk10: f.atk10, holy10: f.holy10, multi: f.multi, shield: f.shield, mirror: f.mirror, thorns: f.thorns, half: f.half, invincible: f.invincible}));
  const say = (s, out, msg, fx) => out.push({msg, fx: fx || null, snap: snap(s)});

  // opts: {level: "easy" | "normal" | "hard", hp: 내 시작 체력}
  function create(a, b, opts){
    const o = opts || {}, f = [fighter(a), fighter(b)];
    if(Number.isFinite(o.hp)) f[0].hp = Math.max(1, Math.min(f[0].maxHp, Math.round(o.hp)));
    return {level: Object.prototype.hasOwnProperty.call(LEVELS, o.level) ? o.level : "normal", f, turn: 0, over: false, winner: null, foeMove: "attack", hint: "", ability: null, last: 0, armorShown: 0, armorUsed: false};
  }

  const nextHp = s => Math.min(s.f[0].maxHp, s.f[0].hp + Math.round(s.f[0].maxHp * RECOVER));

  const legal = (s, side) => {
    const f = s.f[side];
    return MOVES.filter(m => m === "attack" || (m === "special" && f.energy >= COST) || (m === "praise" && !f.guardedLast) || (m === "food" && f.heals > 0));
  };

  // 짝 하나를 골라 spear 쪽에 창, 반대쪽에 방패를 겁니다.
  function trigger(s, pair, spear, out){
    const ids = [];
    ids[spear] = PAIRS[pair][0];
    ids[1 - spear] = PAIRS[pair][1];
    s.ability = ids;
    say(s, out, `🎲 랜덤 능력! ${s.f.map((f, i) => `${f.name}은 ${ABILITIES[ids[i]][0]} ${ABILITIES[ids[i]][1]}`).join(", ")}!`, {side: spear, kind: "ability", ids: ids.slice()});
    s.f.forEach((f, side)=>{
      const id = ids[side];
      if(id === "samson") f.atk10 = true;
      if(id === "mirror") f.mirror = true;
      if(id === "moses"){ f.holy10 = true; f.energy = COST; }
      if(id === "shield") f.shield = true;
      if(id === "gideon") f.multi = true;
      if(id === "thorns") f.thorns = true;
      if(id === "loaves") f.energy = COST;
      if(id === "manna") heal(s, side, Math.round(f.maxHp * .35), out, `${f.name}에게 만나!`);
    });
    const f = s.f[spear], number = v => Number.isFinite(v) && v > 0 ? `${v} → ${v * 10}` : "10배";
    if(ids[spear] === "samson") say(s, out, `${f.name} 공격력 ${number(f.raw.atk)}!!`);
    if(ids[spear] === "moses") say(s, out, `${f.name} 거룩력 ${number(f.raw.holy)}!!`);
  }

  // 전신갑주(에베소서 6장): 내가 밀리고 있을 때 날아옵니다. 최대 두 번, 잡으면 끝.
  function armorReady(s, rng){
    const [me, foe] = s.f, mine = me.hp / me.maxHp, theirs = foe.hp / foe.maxHp;
    if(s.over || s.armorUsed || s.armorShown >= 2 || mine > .55 || theirs - mine < .15) return false;
    if((rng || Math.random)() >= .7) return false;
    s.armorShown++;
    return true;
  }
  function grabArmor(s){
    const out = [], f = s.f[0];
    if(s.over || s.armorUsed) return out;
    s.armorUsed = true;
    f.invincible = 2;
    f.energy = COST;
    say(s, out, `🛡️ ${f.name}이 하나님의 전신 갑주를 입었다! (에베소서 6:11)`, {side: 0, kind: "armor"});
    say(s, out, "두 턴 동안 무적! 성령의 검으로 필살기 준비 완료!");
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
    const special = can.includes("special"), counter = foe.mirror || foe.thorns;
    if(foe.invincible){
      if(can.includes("food") && f.hp < f.maxHp * .8) return "food";
      return can.includes("praise") && rng() < .6 ? "praise" : "attack";
    }
    if(counter && (rng() < .75 || (foe.mirror && f.atk10))){ // 거울·가시에는 공격을 피함
      if(special) return "special";
      if(can.includes("praise") && rng() < .6) return "praise";
      if(can.includes("food") && f.hp < f.maxHp * .8) return "food";
    }
    if(!counter && (f.atk10 || f.multi) && rng() < .75) return "attack";
    if(f.holy10 && special && !foe.shield && rng() < .8) return "special";
    if(foe.shield && special && rng() < .6) return "attack"; // 방패 먼저 깨기
    if(can.includes("praise") && (foe.atk10 || foe.holy10) && r < .5) return "praise";
    if(can.includes("special") && rng() < (foe.guardedLast ? .9 : .65)) return "special";
    if(can.includes("food") && f.hp < f.maxHp * .45 && rng() < .5) return "food";
    if(can.includes("praise") && rng() < (foe.energy >= COST ? .5 : .2)) return "praise";
    return "attack";
  }

  // 매운맛: 보이는 상태(기운·체력·걸린 능력·방금 막았는지)를 더 잘 씁니다.
  function chooseHard(s, side, rng){
    const f = s.f[side], foe = s.f[1 - side], can = legal(s, side), has = m => can.includes(m);
    if(foe.invincible) return choose(s, side, rng);
    const hurt = f.hp < f.maxHp * .65;
    if(foe.mirror) return has("special") ? "special" : has("praise") ? "praise" : has("food") && hurt ? "food" : "attack";
    if(foe.shield) return "attack";
    if(foe.thorns) return has("special") ? "special" : has("praise") ? "praise" : has("food") && hurt ? "food" : "attack";
    if(f.atk10 || f.multi) return "attack";
    if(has("special")){
      // 상대가 연달아 못 막거나, 한 방이면 끝나거나, 강화가 걸렸을 때
      if(f.holy10 || foe.guardedLast || foe.hp <= f.holy * .8) return "special";
      if(rng() < .2) return "special";
    }
    if(has("praise") && foe.energy >= COST && rng() < .6) return "praise";
    if(has("food") && f.hp < f.maxHp * .7 && rng() < .9) return "food";
    return "attack";
  }

  function foeChoose(s, rng){
    if(s.level === "hard") return chooseHard(s, 1, rng);
    if(s.level === "easy" && rng() < SILLY) return pickOne(rng, legal(s, 1));
    return choose(s, 1, rng);
  }

  // 도움말: 화면에 보이는 것만으로 추천합니다. 상대의 실제 선택(foeMove)은 보지 않습니다.
  function tip(s){
    const me = s.f[0], foe = s.f[1], can = legal(s, 0), h = s.shown, has = m => can.includes(m);
    const t = (move, why) => ({move, why});
    const hurt = me.hp < me.maxHp * .8;
    if(me.invincible) return has("special") && h !== "praise"
      ? t("special", "지금은 무적! ⚡ 필살기를 써요")
      : t("attack", "지금은 무적! ⚔️ 마음껏 공격해요");
    if(foe.mirror){
      const why = "거울은 이번 턴뿐! 공격은 참아요";
      if(has("special")) return t("special", why);
      if(has("praise")) return t("praise", why);
      if(has("food") && me.hp < me.maxHp) return t("food", why);
      return t("attack", "참을 방법이 없어요. 그냥 ⚔️ 공격!");
    }
    // 내게 걸린 강화는 이번 턴에 안 쓰면 사라지니 먼저 씁니다.
    if(me.atk10) return t("attack", "공격력 10배! ⚔️ 지금 때려요");
    if(me.holy10 && has("special") && !foe.shield && h !== "praise") return t("special", "거룩력 10배! ⚡ 지금 필살기!");
    if(me.multi) return foe.thorns && has("special")
      ? t("special", "가시는 ⚡ 필살기로 피해요")
      : t("attack", "300용사! ⚔️ 지금 연속 공격해요");
    if(h === "special" && has("praise")) return t("praise", "큰 기술이 올 것 같아요. 🎵 찬양으로 막으면 반격!");
    if(foe.shield) return t("attack", "방패가 있어요. ⚔️ 공격으로 먼저 깨요");
    if(foe.thorns && has("special")) return t("special", "가시는 ⚡ 필살기로 피해요");
    if(h === "food") return has("special")
      ? t("special", "먹으려는 것 같아요. ⚡ 필살기를 써요")
      : t("attack", "먹으려는 것 같아요. ⚔️ 공격하면 1.8배!");
    if(h === "praise") return has("food") && hurt
      ? t("food", "막으려는 것 같아요. 🍚 먹고 회복해요")
      : t("attack", "막으려는 것 같아요. ⚔️ 기운을 모아요");
    if(has("special")) return t("special", "기운이 가득! ⚡ 필살기를 써 봐요");
    if(h === "attack" && me.mirror) return t("attack", "🪞 거울이 막아 줘요. ⚔️ 마음껏 공격해요");
    if(h === "attack" && has("praise")) return t("praise", "공격이 올 것 같아요. 🎵 찬양으로 막아요");
    return t("attack", "⚔️ 공격으로 기운을 모아요");
  }

  const HINTS = {
    attack:  ["주먹을 꼭 쥐고 있다", "이쪽을 째려보며 다가온다"],
    special: ["온몸에서 빛이 난다… 큰 기술이 올 것 같다", "눈빛이 달라졌다… 필살기를 노린다"],
    praise:  ["목을 가다듬고 있다", "두 손을 모으려 한다"],
    food:    ["배에서 꼬르륵 소리가 난다", "도시락 쪽을 흘끔거린다"]
  };

  // 턴 시작: 랜덤 능력(창과 방패) → 컴퓨터 선택과 눈치(힌트는 가끔 속임수).
  function startTurn(s, rng){
    rng = rng || Math.random;
    const out = [];
    if(s.over) return out;
    s.turn++;
    // 능력은 터진 턴과 다음 턴까지
    if(s.ability && s.turn - s.last >= 2){
      s.ability = null;
      const left = s.f.some(f => f.atk10 || f.holy10 || f.multi || f.shield || f.mirror || f.thorns);
      s.f.forEach(clearBuffs);
      if(left) say(s, out, "랜덤 능력의 효과가 사라졌다");
    }
    if(s.turn === 16) say(s, out, "🌇 해가 지고 있다! 이제부터 피해가 커진다!");
    if(s.turn > 1 && s.turn - s.last >= 2 && (rng() < .45 || s.turn - s.last >= 4)){
      s.last = s.turn;
      trigger(s, Math.floor(rng() * PAIRS.length), rng() < .5 ? 0 : 1, out);
    }
    const foe = s.f[1];
    s.foeMove = foeChoose(s, rng);
    const shownMove = rng() < LEVELS[s.level].truth ? s.foeMove : pickOne(rng, legal(s, 1));
    s.hint = `👀 ${foe.name}: ${pickOne(rng, HINTS[shownMove])}`;
    s.shown = shownMove;
    return out;
  }

  // 한 대 때리기. 방패·막기·반격을 여기서 처리합니다.
  function strike(s, side, base, kind, guard, rng, out){
    const f = s.f[side], foe = s.f[1 - side];
    if(foe.invincible){
      say(s, out, `✨ 전신갑주가 ${foe.name}을 지켰다!`, {side: 1 - side, kind: "block"});
      return 0;
    }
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
    const hurtBack = (amount, msg) => {
      if(f.invincible){
        say(s, out, `✨ 전신갑주가 되돌아온 피해를 막았다!`, {side, kind: "block"});
        return;
      }
      f.hp = Math.max(0, f.hp - amount);
      say(s, out, `${msg} ${f.name}에게 ${amount}!`, {side, kind: "hit", amount});
    };
    if(kind === "attack" && foe.mirror){
      foe.mirror = false;
      say(s, out, `🪞 ${foe.name}의 거울 방패가 공격을 튕겨냈다!`, {side: 1 - side, kind: "block"});
      hurtBack(Math.max(1, Math.round(raw * .6)), "되돌아온 공격!");
      return 0;
    }
    const thorny = kind === "attack" && foe.thorns;
    dmg = Math.max(1, Math.round(raw * (guard ? (kind === "special" ? .1 : .3) : 1) * (thorny ? .7 : 1)));
    foe.hp = Math.max(0, foe.hp - dmg);
    say(s, out, `${crit ? "💥 급소에 맞았다! " : ""}${foe.name}에게 ${dmg}의 피해!${guard ? " (막는 중)" : ""}`, {side: 1 - side, kind: "hit", amount: dmg, crit, guard});
    if(thorny) hurtBack(Math.max(1, Math.round(dmg * .5)), "🔥 가시에 찔렸다!");
    if(guard && kind === "special" && foe.hp > 0){
      hurtBack(Math.round(raw * (foe.blood === "AB형" ? .7 : .55)), `✨ 반격! ${foe.name}의 찬양이 필살기를 튕겨냈다!`);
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
      say(s, out, `⚡ ${f.name}의 필살기 「${f.special}」!!${f.style === "SP" ? " (특기: 3번 때리기)" : ""}`, {side, kind: "special", label: f.special, mbti: f.mbti, by: f.name});
      const hits = f.style === "SP" ? 3 : 1;
      let total = 0;
      for(let i = 0; i < hits && foe.hp > 0 && f.hp > 0; i++){
        if(total >= foe.maxHp * CAP) break;
        total += strike(s, side, Math.min(power / hits, foe.maxHp * CAP - total), "special", guard, rng, out);
      }
      if(f.hp > 0){
        if(f.style === "NF" && total > 0) heal(s, side, Math.round(total * .35), out, "특기! 은혜가 돌아왔다!");
        if(f.style === "SJ"){ f.half = true; say(s, out, `특기! ${f.name}은 자세를 잡았다(다음 피해 절반)`, {side, kind: "guard"}); }
        if(f.style === "NT" && (foe.atk10 || foe.holy10 || foe.multi || foe.shield || foe.mirror || foe.thorns)){
          clearBuffs(foe);
          say(s, out, `특기! ${foe.name}의 강화가 지워졌다!`, {side: 1 - side, kind: "sleep"});
        }
      }
    }
  }

  function finish(s, out, attacker){
    let down = s.f.findIndex(f => f.hp <= 0);
    if(down < 0 || s.over) return s.over;
    if(s.f[0].hp <= 0 && s.f[1].hp <= 0) down = attacker; // 함께 쓰러지면 때린 쪽이 집니다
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
      heal(s, side, Math.round(f.maxHp * (f.blood === "B형" ? .34 : .28)), out, `🍚 ${f.name}의 「${f.food}」 먹방!${f.blood === "B형" ? " (B형 특기: 든든)" : ""}`, "eat");
    });
    const faster = rng() < .5 + (s.f[0].spd - s.f[1].spd) * .4 ? 0 : 1;
    for(const side of [faster, 1 - faster]){
      if(moves[side] !== "attack" && moves[side] !== "special") continue;
      attack(s, side, moves[side], moves, rng, out);
      if(finish(s, out, side)) break;
    }
    // 거울은 터진 그 턴에만 켜져 있어, 한 턴 참으면 피할 수 있습니다.
    if(!s.over && s.f.some(f => f.mirror)){
      s.f.forEach(f => f.mirror = false);
      say(s, out, "🪞 거울 방패가 사라졌다");
    }
    s.f.forEach(f => {
      if(s.over || !f.invincible) return;
      if(--f.invincible === 0) say(s, out, "전신갑주의 빛이 사라졌다");
    });
    return out;
  }

  const api = {create, startTurn, play, trigger, armorReady, grabArmor, legal, choose, snap, tip, nextHp, styleOf, ABILITIES, PAIRS, STYLES, TRAITS, LEVELS, COST, MOVES};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MonBattle = api;
})(this);
