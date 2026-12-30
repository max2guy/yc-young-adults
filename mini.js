// 작은 게임들의 공통 틀(노아의 방주 · 열두 달 케이크 · 결맹 드림팀).
// roster.html의 el, battle-fx.js의 MonFx, battle.css의 화면 틀을 함께 씁니다.
(function(){
  const FX = MonFx;
  // {id, title, opener(누르면 열리는 버튼 id), home(처음 화면 그리기), stop(정리), key(e), back(Escape로 닫을 겹친 창이 있으면 닫고 true)} → 틀
  function create(o){
    const box = el("div", "battle " + o.id);
    box.id = o.id;
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", o.title);
    const button = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
    const head = el("div", "bt-head"), body = el("div", "bt-body");
    const homeBtn = button("bt-rule", "처음", home), soundBtn = button("", "🔊", ()=> showSound(FX.toggleMute())), closeBtn = button("", "×", close);
    soundBtn.setAttribute("aria-label", "소리 켜고 끄기");
    closeBtn.setAttribute("aria-label", "게임 닫기");
    head.append(el("b", "", o.title), homeBtn, soundBtn, closeBtn);
    box.append(head, body);
    document.body.appendChild(box);

    const showSound = muted => soundBtn.textContent = muted ? "🔇" : "🔊";
    // 화면 바꾸기. 고르기·설명·결과처럼 스크롤되는 화면은 cls에 "pick"
    function page(cls, ...nodes){
      body.className = "bt-body " + cls;
      body.replaceChildren(...nodes);
      body.scrollTop = 0;
    }
    // 매 프레임 fn(지난 초). 가려졌다 돌아와도 0.1초까지만 흐릅니다.
    let frame = 0, timers = [];
    function loop(fn){
      cancelAnimationFrame(frame);
      let last = 0;
      const tick = now => {
        const passed = last ? Math.min(.1, (now - last) / 1000) : 0;
        last = now;
        frame = requestAnimationFrame(tick);
        fn(passed);
      };
      frame = requestAnimationFrame(tick);
    }
    const unloop = ()=>{ cancelAnimationFrame(frame); frame = 0; };
    // 화면을 떠나면 저절로 취소되는 setTimeout
    const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
    function stop(){
      unloop();
      timers.forEach(clearTimeout);
      timers = [];
      if(o.stop) o.stop();
    }
    function home(){ stop(); o.home(); }
    function open(){
      FX.unlock(); // 누른 순간에 소리를 켤 수 있습니다.
      showSound(FX.isMuted());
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
    box.addEventListener("click", FX.unlock, true);
    document.addEventListener("keydown", e => {
      if(box.hidden) return;
      if(e.key === "Escape"){ e.stopImmediatePropagation(); if(!o.back || !o.back()) close(); return; }
      if(o.key) o.key(e);
    }, true);
    document.getElementById(o.opener).onclick = open;
    return {box, body, page, button, loop, unloop, later, stop, home, open, close};
  }
  window.MiniGame = {create};
})();
