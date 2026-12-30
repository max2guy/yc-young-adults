// 몬 배틀의 그림 · 이펙트 · 효과음. 여기서 innerHTML에 넣는 문자열은 모두 코드의 고정값입니다.
(function(){
  const COLORS = {"A형":["#FF8F87","#E56A62"], "B형":["#86B7F2","#5A8FD6"], "O형":["#FFCB52","#E0A52A"], "AB형":["#BF9CEB","#9A72D0"]};
  // 필살기마다 날아가는 그림
  const SPECIAL_ICONS = {
    INTJ:"✨", INTP:"⚖️", ENTJ:"🧱", ENTP:"🔥", INFJ:"💧", INFP:"💌", ENFJ:"🤗", ENFP:"🪨",
    ISTJ:"🛡️", ISFJ:"🌾", ESTJ:"🌊", ESFJ:"🍲", ISTP:"🔨", ISFP:"🏺", ESTP:"🏛️", ESFP:"🌊"
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 이름으로 만든 얼굴(avatarSvg)에 몸통·팔다리를 달아 몬으로 만듭니다. 몸 색은 혈액형.
  function mon(name, blood, animal){
    const [body, dark] = COLORS[blood] || ["#C9C9BD","#A5A598"];
    const head = avatarSvg(name).replace("<svg ", '<svg x="8" y="0" width="48" height="48" overflow="visible" ');
    const belly = animal ? `<text x="32" y="62" text-anchor="middle" font-size="11">${animal}</text>` : "";
    return `<svg viewBox="0 0 64 74" aria-hidden="true">`
      + `<path d="M47 58q14 2 13-12q-3 8-13 6z" fill="${dark}"/>`                                   // 꼬리
      + `<ellipse cx="22" cy="69" rx="8" ry="4.5" fill="${dark}"/><ellipse cx="42" cy="69" rx="8" ry="4.5" fill="${dark}"/>`
      + `<path d="M17 50q-10 3-9 13q6-1 11-7z" fill="${dark}"/><path d="M47 50q10 3 9 13q-6-1-11-7z" fill="${dark}"/>`
      + `<path d="M17 56c0-14 6-19 15-19s15 5 15 19c0 9-6 13-15 13s-15-4-15-13z" fill="${body}"/>`
      + `<ellipse cx="32" cy="59" rx="9" ry="8" fill="#fff" opacity=".75"/>` + belly + head + `</svg>`;
  }

  // ── 효과음: 파일 없이 브라우저에서 만듭니다. ──
  let audio = null, muted = false;
  try{ muted = localStorage.getItem("monbattle-muted") === "1"; }catch(e){}
  function unlock(){
    if(muted) return;
    try{
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if(audio.state === "suspended") audio.resume();
    }catch(e){ audio = null; }
  }
  // [시작 음, 끝 음, 길이, 시작 시각, 파형]
  const SOUNDS = {
    tap:[[520,760,.07,0,"square"]],
    start:[[330,330,.1,0,"square"],[440,440,.1,.11,"square"],[660,660,.25,.22,"square"]],
    lunge:[[220,520,.14,0,"triangle"]],
    hit:[[180,60,.18,0,"sawtooth"]],
    crit:[[900,200,.12,0,"square"],[160,40,.28,.08,"sawtooth"]],
    special:[[200,1200,.55,0,"sawtooth"],[400,1600,.45,.12,"triangle"]],
    praise:[[523,523,.14,0,"sine"],[659,659,.14,.13,"sine"],[784,784,.3,.26,"sine"]],
    block:[[1200,900,.1,0,"square"],[800,800,.12,.06,"triangle"]],
    heal:[[440,880,.18,0,"sine"],[660,1320,.22,.14,"sine"]],
    item:[[784,1046,.1,0,"square"],[1046,1568,.16,.1,"square"]],
    power:[[120,480,.3,0,"sawtooth"],[480,960,.3,.22,"square"]],
    sleep:[[400,180,.6,0,"sine"]],
    ko:[[440,110,.7,0,"triangle"]],
    win:[[523,523,.12,0,"square"],[659,659,.12,.13,"square"],[784,784,.12,.26,"square"],[1046,1046,.4,.39,"square"]]
  };
  function sound(name){
    if(muted || !audio || !SOUNDS[name]) return;
    SOUNDS[name].forEach(([from, to, length, at, type])=>{
      const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + length);
      gain.gain.setValueAtTime(type === "sine" || type === "triangle" ? .14 : .05, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + length);
    });
  }
  function toggleMute(){
    muted = !muted;
    try{ localStorage.setItem("monbattle-muted", muted ? "1" : "0"); }catch(e){}
    unlock();
    return muted;
  }

  // ── 화면 이펙트 ──
  function node(field, cls, text, x, y){
    const n = el("span", "fx " + cls, text);
    n.style.left = x + "px";
    n.style.top = y + "px";
    field.appendChild(n);
    return n;
  }
  function animate(n, frames, ms, delay){
    if(!n.animate){ n.remove(); return; }
    n.animate(frames, {duration: still ? 10 : ms, delay: still ? 0 : delay || 0, easing: "ease-out", fill: "both"}).onfinish = ()=> n.remove();
  }
  function center(field, part){
    const f = field.getBoundingClientRect(), r = part.getBoundingClientRect();
    return [r.left - f.left + r.width / 2, r.top - f.top + r.height / 2];
  }
  const at = (dx, dy, scale, rotate) => `translate(-50%,-50%) translate(${dx}px,${dy}px) scale(${scale}) rotate(${rotate || 0}deg)`;

  // 한곳에서 사방으로 튀는 조각
  function burst(field, part, icons, count, spread){
    const [x, y] = center(field, part);
    for(let i = 0; i < count; i++){
      const angle = Math.PI * 2 * i / count + Math.random() * .6, far = spread * (.6 + Math.random() * .6);
      animate(node(field, "bit", icons[i % icons.length], x, y),
        [{transform: at(0, 0, .4), opacity: 1}, {transform: at(Math.cos(angle) * far, Math.sin(angle) * far, 1.1, angle * 60), opacity: 0}], 650, i * 12);
    }
  }
  // 한쪽에서 다른 쪽으로 날아가는 것
  function fly(field, from, to, icon, count){
    const [x1, y1] = center(field, from), [x2, y2] = center(field, to);
    for(let i = 0; i < count; i++){
      const wobble = (i % 2 ? 1 : -1) * (14 + i * 7);
      animate(node(field, "shot", icon, x1, y1), [
        {transform: at(0, 0, .6), opacity: 1},
        {transform: at((x2 - x1) / 2, (y2 - y1) / 2 + wobble, 1.4, 200), opacity: 1},
        {transform: at(x2 - x1, y2 - y1, 1, 400), opacity: .9}], 420, i * 90);
    }
  }
  // 아래에서 떠오르는 것(음표, 💤, 반짝임)
  function rise(field, part, icons, count){
    const [x, y] = center(field, part);
    for(let i = 0; i < count; i++){
      const dx = (Math.random() - .5) * 90;
      animate(node(field, "bit", icons[i % icons.length], x + dx, y + 20),
        [{transform: at(0, 0, .6), opacity: 0}, {transform: at(0, -30, 1), opacity: 1}, {transform: at(dx / 4, -75, 1.1), opacity: 0}], 900, i * 90);
    }
  }
  function flash(field, color){
    const n = el("span", "fx flash");
    n.style.background = color;
    field.appendChild(n);
    animate(n, [{opacity: 0}, {opacity: .85}, {opacity: 0}], 380);
  }
  function quake(field, big){
    if(still || !field.animate) return;
    const d = big ? 9 : 4;
    field.animate([0,-d,d,-d / 2,d / 2,0].map(x => ({transform: `translateX(${x}px)`})), {duration: big ? 420 : 260});
  }
  // 가운데를 가로지르는 큰 글씨 띠
  function banner(field, small, big, kind){
    const n = el("div", "fx banner " + kind);
    n.append(el("small", "", small), el("b", "", big));
    field.appendChild(n);
    animate(n, [{transform: "translateX(-105%)"}, {transform: "translateX(0)", offset: .18}, {transform: "translateX(0)", offset: .82}, {transform: "translateX(105%)"}], 1100);
  }

  window.MonFx = {mon, sound, unlock, toggleMute, isMuted: ()=> muted, burst, fly, rise, flash, quake, banner, SPECIAL_ICONS};
})();
