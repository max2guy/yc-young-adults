// 몬 배틀의 이펙트 · 배경음 · 효과음. 여기서 innerHTML에 넣는 문자열은 모두 코드의 고정값입니다.
(function(){
  // 필살기마다 날아가는 그림
  const SPECIAL_ICONS = {
    INTJ:"✨", INTP:"⚖️", ENTJ:"🧱", ENTP:"🔥", INFJ:"💧", INFP:"💌", ENFJ:"🤗", ENFP:"🪨",
    ISTJ:"🛡️", ISFJ:"🌾", ESTJ:"🌊", ESFJ:"🍲", ISTP:"🔨", ISFP:"🏺", ESTP:"🏛️", ESFP:"🌊"
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── 소리: 음악 파일 없이 브라우저에서 만드는 8비트풍. 곡은 직접 지은 것입니다. ──
  let audio = null, muted = false, noise = null;
  try{ muted = localStorage.getItem("monbattle-muted") === "1"; }catch(e){}

  const SEMITONE = {C:0, "C#":1, D:2, "D#":3, E:4, F:5, "F#":6, G:7, "G#":8, A:9, "A#":10, B:11};
  const hz = name => {
    const m = /^([A-G]#?)(\d)$/.exec(name);
    return 440 * Math.pow(2, (12 * (+m[2] + 1) + SEMITONE[m[1]] - 69) / 12);
  };
  // "A4 - . C5" : 음 이름, -는 앞 음 늘이기, .는 쉼
  function notes(text){
    const out = [];
    let last = null;
    text.trim().split(/\s+/).forEach(token => {
      if(token === "-" && last){ last.len++; out.push(null); return; }
      last = token === "." ? null : {f: hz(token), len: 1};
      out.push(last);
    });
    return out;
  }
  const octaves = (low, high, times) => Array(times).fill(low + " " + high).join(" ");

  const TRACKS = {
    // 대결: 빠른 단조
    battle: {
      bpm: 156,
      lead: notes(`A4 E4 A4 B4 C5 - E5 D5   B4 G4 D5 . E5 - D5 B4   A4 . C5 E5 A5 - G5 E5   F5 E5 D5 C5 B4 - E5 -
                   F5 - F5 E5 D5 - A4 -    E5 - E5 D5 C5 - G4 -    D5 F5 A5 - G#5 - E5 -   A5 . E5 . A4 B4 C5 D5`),
      bass: notes([octaves("A2","A3",4), octaves("G2","G3",4), octaves("A2","A3",4), octaves("F2","F3",2) + " " + octaves("E2","E3",2),
                   octaves("D2","D3",4), octaves("C3","C4",4), octaves("D2","D3",2) + " " + octaves("E2","E3",2), octaves("A2","A3",2) + " " + octaves("G2","G3",2)].join(" ")),
      drums: "khshkksh"
    },
    // 혈맹 런: 통통 튀는 장조
    run: {
      bpm: 148,
      lead: notes(`G5 . E5 . G5 A5 G5 .   F5 . D5 . F5 G5 F5 .   E5 G5 C6 . B5 . G5 .   A5 . F5 A5 G5 - . D5
                   G5 . E5 . G5 A5 G5 .   F5 . D5 . F5 G5 F5 .   C6 . B5 A5 G5 . E5 .   F5 D5 E5 D5 C5 - - .`),
      bass: notes([octaves("C3","G3",4), octaves("G2","D3",4), octaves("C3","G3",4), octaves("F2","C3",2) + " " + octaves("G2","D3",2),
                   octaves("C3","G3",4), octaves("G2","D3",4), octaves("A2","E3",2) + " " + octaves("E2","B2",2), octaves("G2","D3",2) + " " + octaves("C3","G3",2)].join(" ")),
      drums: "khshkhsk"
    },
    // 노아의 방주: 물결처럼 느긋하게
    ark: {
      bpm: 108,
      lead: notes(`F4 . A4 C5 . A4 G4 .   A#4 . A4 F4 . G4 C4 .   D5 . C5 A4 . F4 A4 .   G4 . A4 G4 F4 - - .`),
      bass: notes(`F2 . C3 . F2 . C3 .    A#2 . F3 . C3 . G3 .    D3 . A3 . F2 . C3 .    C3 . G3 . F2 . C3 .`),
      drums: "k...h..."
    },
    // 열두 달 케이크: 콩콩 뛰는 느낌
    cake: {
      bpm: 134,
      lead: notes(`D5 F#5 . D5 B4 . A4 .   G4 B4 . D5 E5 . C#5 .   D5 . A4 F#5 . E5 D5 .   B4 . C#5 E5 D5 - - .`),
      bass: notes(`D3 . A3 . G2 . D3 .     G2 . D3 . A2 . E3 .      D3 . A3 . B2 . F#3 .     A2 . E3 . D3 . A3 .`),
      drums: "k.hsk.hs"
    },
    // 결맹 드림팀: 씩씩한 걸음
    team: {
      bpm: 116,
      lead: notes(`G4 . B4 D5 . B4 E5 .   C5 . B4 A4 . C5 D5 .   B4 . E5 G5 . F#5 D5 .   A4 . C5 B4 G4 - - .`),
      bass: notes(`G2 . D3 . E3 . B2 .     C3 . G3 . D3 . A3 .     E3 . B3 . B2 . F#3 .     D3 . A3 . G2 . D3 .`),
      drums: "k.h.s.hh"
    },
    // 고르기·대결 준비: 가볍게
    ready: {
      bpm: 118,
      lead: notes(`C5 . E5 . G5 - E5 .   F5 . A5 . G5 - - .   E5 . C5 . D5 E5 F5 .   D5 - B4 . C5 - - .`),
      bass: notes(`C3 . G3 . C3 . G3 .   F2 . C3 . F2 . C3 .   A2 . E3 . A2 . E3 .    G2 . D3 . G2 . D3 .`),
      drums: "k.h.s.h."
    }
  };

  function tone(out, type, from, to, at, length, volume){
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if(to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.setValueAtTime(volume, at + length * .7);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    osc.connect(gain);
    gain.connect(out);
    osc.start(at);
    osc.stop(at + length + .02);
  }
  // 북·타격음에 쓰는 '치직' 소리
  function hiss(out, at, length, volume, cutoff){
    if(!noise){
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const data = noise.getChannelData(0);
      let value = 0;
      for(let i = 0; i < data.length; i++){
        if(i % 4 === 0) value = Math.random() * 2 - 1; // 거칠게: 옛날 게임기 느낌
        data[i] = value;
      }
    }
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    source.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start(at, Math.random() * .5, length + .02);
  }

  // 배경음 반복
  const bgm = {name: null, timer: 0, out: null, step: 0, next: 0, tempo: 1};
  function halt(){
    clearInterval(bgm.timer);
    bgm.timer = 0;
    if(bgm.out){ bgm.out.disconnect(); bgm.out = null; }
  }
  function play(){
    halt();
    const track = TRACKS[bgm.name];
    if(!track || muted || !audio || document.hidden) return;
    bgm.out = audio.createGain();
    bgm.out.connect(audio.destination);
    bgm.step = 0;
    bgm.next = audio.currentTime + .08;
    bgm.timer = setInterval(()=>{
      if(bgm.next < audio.currentTime) bgm.next = audio.currentTime;
      while(bgm.next < audio.currentTime + .3){
        const beat = 60 / (track.bpm * bgm.tempo) / 2;
        const i = bgm.step % track.lead.length, lead = track.lead[i], bass = track.bass[i], drum = track.drums[i % track.drums.length];
        if(lead) tone(bgm.out, "square", lead.f, lead.f, bgm.next, beat * lead.len * .92, .032);
        if(bass) tone(bgm.out, "triangle", bass.f, bass.f, bgm.next, beat * bass.len * .85, .09);
        if(drum === "k") tone(bgm.out, "triangle", 150, 45, bgm.next, .09, .16);
        if(drum === "s") hiss(bgm.out, bgm.next, .09, .07, 1200);
        if(drum === "h") hiss(bgm.out, bgm.next, .03, .035, 6000);
        bgm.step++;
        bgm.next += beat;
      }
    }, 60);
  }
  function music(name){
    if(bgm.name === name && (bgm.timer || !name)) return;
    bgm.name = name;
    bgm.tempo = 1;
    play();
  }
  document.addEventListener("visibilitychange", ()=> document.hidden ? halt() : play());

  function unlock(){
    if(muted) return;
    try{
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if(audio.state !== "running") audio.resume().catch(()=>{});
    }catch(e){ audio = null; }
  }

  // 효과음: [파형, 시작 음, 끝 음, 시작 시각, 길이, 크기] 또는 ["noise", 거르는 높이, 0, 시작, 길이, 크기]
  const melody = (list, gap, length, volume) => list.split(" ").map((n, i) => ["square", hz(n), hz(n), i * gap, length, volume]);
  const SOUNDS = {
    tap:[["square",880,880,0,.05,.05]],
    start:melody("E4 A4 C5 E5 A5", .07, .1, .06),
    lunge:[["square",180,720,0,.14,.06]],
    hit:[["noise",500,0,0,.16,.22], ["square",220,70,0,.14,.07]],
    crit:[["noise",250,0,0,.34,.3], ["square",900,200,0,.1,.07], ["square",180,45,.09,.28,.09]],
    special:melody("C4 E4 G4 C5 E5 G5 C6 G5 C6", .055, .09, .055),
    praise:melody("C5 E5 G5 C6", .11, .22, .05),
    block:[["square",1400,1400,0,.05,.06], ["square",900,900,.06,.12,.06]],
    heal:melody("F4 A4 C5 D5 F5 A5", .065, .12, .045),
    item:melody("E5 G#5 C#6", .06, .12, .055),
    power:[["square",110,880,0,.42,.07], ["square",220,1760,.2,.34,.05], ["noise",3000,0,.4,.2,.12]],
    sleep:[["triangle",500,160,0,.7,.14]],
    ko:[["square",600,60,0,.75,.07]],
    low:[["square",990,990,0,.09,.05], ["square",990,990,.18,.09,.05]],
    jump:[["square",330,660,0,.1,.04]],
    jump2:[["square",440,990,0,.11,.04]],
    drop:[["square",1175,1568,0,.06,.028]],
    appear:melody("C6 G6 E6 A6", .07, .1, .045),
    armor:melody("G4 B4 D5 G5 F#5 A5 D6", .085, .2, .06).concat([["triangle",hz("G3"),hz("G3"),.5,.5,.13]]),
    win:melody("D5 F#5 A5 E5 G5 B5", .1, .13, .06).concat([["square",hz("F#5"),hz("F#5"),.64,.22,.06], ["square",hz("D6"),hz("D6"),.9,.7,.07], ["triangle",hz("D3"),hz("D3"),.9,.7,.14]]),
    lose:[["square",hz("E5"),hz("E5"),0,.24,.05], ["square",hz("D5"),hz("D5"),.28,.24,.05], ["square",hz("C5"),hz("C5"),.56,.24,.05], ["square",hz("G#4"),hz("G#4"),.84,.8,.05], ["triangle",hz("E3"),hz("E3"),.84,.8,.13]]
  };
  function sound(name){
    if(muted || !audio || !SOUNDS[name]) return;
    const now = audio.currentTime;
    SOUNDS[name].forEach(([type, from, to, at, length, volume])=>{
      if(type === "noise") hiss(audio.destination, now + at, length, volume, from);
      else tone(audio.destination, type, from, to, now + at, length, volume);
    });
  }
  function toggleMute(){
    muted = !muted;
    try{ localStorage.setItem("monbattle-muted", muted ? "1" : "0"); }catch(e){}
    if(muted) halt();
    else { unlock(); play(); }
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

  const tempo = rate => bgm.tempo = rate;
  window.MonFx = {sound, music, tempo, unlock, toggleMute, isMuted: ()=> muted, burst, fly, rise, flash, quake, banner, SPECIAL_ICONS};
})();
