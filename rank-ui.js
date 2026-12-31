// 게임 랭킹 창. roster.html의 db · DB_PATH · members · TYPES · el 과 rank.js를 씁니다.
// 이름은 올릴 때마다 직접 입력받고 휴대폰에 저장하지 않습니다. DB 값은 textContent로만 넣습니다.
(function(){
  const R = RankCore;
  const WAIT = 8000;
  const SUBMIT = "🏆 랭킹에 올리기", VIEW = "🏆 랭킹 보기";
  const SLOW = "연결이 느려요. 잠시 뒤 랭킹을 확인해 주세요.";
  const FAIL = "올리지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.";

  let box = null, card = null, title = null, body = null;
  let opener = null;
  let seq = 0;              // 화면이 바뀌면 늘려서, 늦게 온 답을 버립니다.
  let timers = [];
  let heldEscape = false;

  const isOpen = () => !!box && !box.hidden;
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const contactsReady = () => Object.keys(TYPES).every(t => t in members);
  const contactNames = () => Object.values(members).flat().map(p => R.cleanName(p.data && p.data.name)).filter(Boolean);
  const gameOf = id => R.GAMES.find(g => g.id === id);
  const format = (game, score) => game === "battle" ? `${score}연승` : game === "team" ? `별 ${score}개` : `${score.toLocaleString("en-US")}점`;
  const monthOf = key => Number(key.slice(5));

  function button(cls, text, fn){
    const b = el("button", cls, text);
    b.type = "button";
    if(fn) b.onclick = fn;
    return b;
  }

  function build(){
    if(box) return;
    box = el("div", "rank");
    box.hidden = true;
    card = el("div", "rank-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    const head = el("div", "rank-head");
    title = el("h2", "rank-title");
    const x = button("rank-x", "×", close);
    x.setAttribute("aria-label", "랭킹 창 닫기");
    head.append(title, x);
    body = el("div", "rank-body");
    card.append(head, body);
    box.appendChild(card);
    // 창 안에서 눌러 바깥에서 뗀 것은 닫지 않습니다.
    let downOutside = false;
    box.addEventListener("pointerdown", e => { downOutside = e.target === box; });
    box.addEventListener("click", e => { if(e.target === box && downOutside) close(); });
    document.body.appendChild(box);
  }

  // 새 화면. 앞 화면의 타이머와 응답은 버립니다.
  function view(heading, ...nodes){
    seq++;
    timers.forEach(clearTimeout);
    timers = [];
    title.textContent = heading;
    card.setAttribute("aria-label", heading);
    body.replaceChildren(...nodes);
    card.scrollTop = 0;
    return seq;
  }

  function show(from){
    build();
    if(box.hidden) opener = from;
    box.hidden = false;
  }

  function close(){
    if(!isOpen()) return;
    seq++;
    timers.forEach(clearTimeout);
    timers = [];
    box.hidden = true;
    body.replaceChildren();
    const back = opener;
    opener = null;
    if(back && back.focus) back.focus();
  }

  // ── 키보드: 창이 열려 있는 동안 밑의 게임으로 보내지 않습니다 ──
  function focusables(node, out){
    Array.from(node.children || []).forEach(c => {
      if(c.hidden) return;
      if(/^(button|input)$/i.test(c.tagName || c.tag) && !c.disabled) out.push(c);
      focusables(c, out);
    });
    return out;
  }
  function onKeyDown(e){
    // Escape를 길게 눌러 창이 닫힌 뒤의 반복 입력이 게임까지 닫지 않게
    if(e.key === "Escape" && heldEscape && e.repeat){ e.stopImmediatePropagation(); return; }
    if(!isOpen()) return;
    e.stopImmediatePropagation();
    if(e.key === "Escape"){ heldEscape = true; close(); return; }
    if(e.key === "Tab"){
      const list = focusables(card, []);
      if(!list.length) return;
      const i = list.indexOf(document.activeElement);
      const edge = e.shiftKey ? i <= 0 : i < 0 || i === list.length - 1;
      if(!edge) return;
      e.preventDefault();
      list[e.shiftKey ? list.length - 1 : 0].focus();
    }
  }
  function onKeyUp(e){
    if(e.key === "Escape" && heldEscape){ heldEscape = false; e.stopImmediatePropagation(); return; }
    if(isOpen()) e.stopImmediatePropagation();
  }
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);

  // ── 올리기 ──
  // hooks: {sent(), undone()} 게임 화면의 버튼 글자를 바꿉니다.
  function openForm(game, score, from, hooks){
    show(from);
    const form = el("form", "rank-form");
    form.setAttribute("novalidate", "");
    const label = el("label", "rank-label", "내 이름");
    label.htmlFor = "rank-name";
    const input = el("input", "rank-input");
    input.id = "rank-name";
    input.type = "text";
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("maxlength", "20");
    input.setAttribute("enterkeyhint", "send");
    const msg = el("p", "rank-msg");
    msg.setAttribute("role", "alert");
    const send = el("button", "rank-go", "올리기");
    send.type = "submit";
    const row = el("div", "rank-actions");
    row.append(send, button("rank-cancel", "닫기", close));
    form.append(label, input, msg, el("p", "rank-note", "연락처에 있는 본인 이름을 적어 주세요. 이름과 점수는 이 페이지를 보는 모두에게 보여요."), row);
    view("🏆 랭킹에 올리기", el("p", "rank-score-title", gameOf(game).title), el("p", "rank-my-score", format(game, score)), form);

    let busy = false;
    form.onsubmit = e => {
      e.preventDefault();
      if(busy) return; // 한글 조합 중 Enter가 겹쳐 와도 한 번만 보냅니다.
      if(!contactsReady()){ msg.textContent = "연락처를 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요."; return; }
      const name = R.findName(input.value, contactNames());
      if(!name){ msg.textContent = "연락처에서 찾지 못했어요. 이름을 다시 확인해 주세요."; return; }
      busy = true;
      send.disabled = true;
      msg.textContent = "올리는 중이에요…";
      const now = Date.now(), month = R.monthKey(now);
      const path = `${DB_PATH}/scores/${month}/${game}/${name}`;
      let prev = null;
      // 마지막으로 불린 때의 값이 진짜 이전 값입니다(첫 호출은 비어 있을 수 있음).
      const update = cur => { prev = cur; return R.better(cur, score, now, game); };
      transact(path, update, result => {
        const saved = result.snapshot.val();
        hooks.sent();
        openBoard(game, from, {game, name, month, committed: result.committed,
          kept: saved && saved.s, hooks, undo: result.committed ? {path, mine: {s: score, t: now}, prev} : null});
      }, text => { busy = false; send.disabled = false; msg.textContent = text; });
    };
    input.focus();
  }

  // 8초 안에 끝나지 않으면 failed(SLOW). 화면이 바뀐 뒤의 답은 버립니다.
  // committed는 창을 닫았거나 늦게 온 답에도 부릅니다(게임 버튼 글자 맞추기).
  function transact(path, update, done, failed, committed){
    const at = seq;
    let settled = false;
    const finish = fn => {
      if(settled || at !== seq) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    const timer = later(()=> finish(()=> failed(SLOW)), WAIT);
    let request;
    try{ request = db.ref(path).transaction(update, undefined, false); }
    catch(e){ finish(()=> failed(FAIL)); return; }
    request.then(result => {
      if(committed && result.committed) committed();
      finish(()=> done(result));
    }, ()=> finish(()=> failed(FAIL)));
  }

  // ── 읽기: 연락처가 준비되면 path를 한 번 읽습니다 ──
  function load(target, path, draw, retry, failed){
    const at = seq;
    let settled = false;
    target.replaceChildren(el("p", "rank-empty", "불러오는 중이에요…"));
    const fail = ()=>{
      if(settled || at !== seq) return;
      settled = true;
      target.replaceChildren(el("p", "rank-empty", "랭킹을 불러오지 못했어요. 인터넷을 확인해 주세요."), button("rank-retry", "다시 시도", retry));
      if(failed) failed();
    };
    later(fail, WAIT);
    const read = ()=>{
      if(settled || at !== seq) return;
      if(!contactsReady()){ later(read, 300); return; }
      db.ref(path).once("value").then(snap => {
        if(settled || at !== seq) return;
        settled = true;
        draw(snap.val());
      }, fail);
    };
    try{ read(); }catch(e){ fail(); }
  }

  // ── 랭킹 창 ──
  // sent: 방금 올린 결과(없으면 null)
  function openBoard(game, from, sent){
    show(from);
    const month = sent ? sent.month : R.monthKey(Date.now());
    const tabs = el("div", "rank-tabs");
    tabs.setAttribute("role", "tablist");
    let current = null;
    R.GAMES.forEach(g => {
      const on = g.id === game;
      const tab = button("rank-tab" + (on ? " on" : ""), g.tab, ()=> openBoard(g.id, from, sent));
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(on));
      if(on) current = tab;
      tabs.appendChild(tab);
    });
    const banner = el("div", "rank-banner");
    const mine = !!sent && sent.game === game;
    banner.hidden = !mine;
    const list = el("div", "rank-list");
    const hallBtn = button("rank-hall-btn", "🏛️ 명예의 전당", ()=> openHall(game, from, sent));
    view(`🏆 ${monthOf(month)}월 랭킹`, tabs, banner, list, hallBtn);
    current.focus();

    const line = el("p", "rank-result");
    const note = el("p", "rank-msg");
    note.setAttribute("role", "alert");
    if(mine){
      banner.append(line);
      if(sent.note) line.textContent = sent.note;
      else line.textContent = sent.committed ? "기록을 올렸어요." : `이번 달 최고 기록(${format(game, sent.kept)})이 그대로 남아 있어요.`;
      if(sent.undo){
        const cancel = button("rank-undo", "방금 올린 기록 취소", ()=> undo(game, from, sent, cancel, note));
        banner.append(cancel, note);
      }
    }
    load(list, `${DB_PATH}/scores/${month}/${game}`, raw => {
      const ranked = R.ranking(game, raw, contactNames());
      const me = mine && !sent.note ? ranked.find(r => r.name === sent.name) : null;
      if(me && sent.committed) line.textContent = me.place <= 10
        ? `🎉 ${me.name}님, 이번 달 ${me.place}위예요!`
        : `${me.name}님은 지금 ${me.place}위예요. 다음엔 10위 안으로!`;
      if(!ranked.length){
        list.replaceChildren(el("p", "rank-empty", "아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!"), el("p", "rank-sub", "매달 1일에 새로 시작해요."));
        return;
      }
      list.replaceChildren(...ranked.slice(0, 10).map(r => {
        const row = el("div", "rank-row" + (mine && !sent.note && r.name === sent.name ? " me" : ""));
        row.append(el("span", "rank-place", ["🥇","🥈","🥉"][r.place - 1] || `${r.place}위`), el("span", "rank-name", r.name), el("b", "rank-points", format(game, r.score)));
        return row;
      }), el("p", "rank-sub", "매달 1일에 새로 시작해요."));
    }, ()=> openBoard(game, from, sent));
  }

  // 방금 올린 값이 그대로일 때만 이전 값으로 되돌립니다.
  function undo(game, from, sent, cancel, note){
    if(cancel.disabled) return;
    cancel.disabled = true;
    note.textContent = "취소하는 중이에요…";
    const {path, mine, prev} = sent.undo;
    const update = cur => {
      if(cur === null) return null; // 아직 값을 모를 때. 서버 값으로 다시 불립니다.
      return cur.s === mine.s && cur.t === mine.t ? prev || null : undefined;
    };
    transact(path, update, result => {
      openBoard(game, from, Object.assign({}, sent, {undo: null,
        note: result.committed ? "방금 올린 기록을 취소했어요." : "그 사이 기록이 바뀌어서 취소하지 않았어요."}));
    }, text => {
      cancel.disabled = false;
      note.textContent = text === SLOW ? SLOW : "취소하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.";
    }, sent.hooks.undone);
  }

  // ── 명예의 전당 ──
  function openHall(game, from, sent){
    const list = el("div", "rank-hall");
    const back = button("rank-hall-btn", "← 이번 달 랭킹", ()=> openBoard(game, from, sent));
    view("🏛️ 명예의 전당", list, back);
    back.focus();
    load(list, `${DB_PATH}/scores`, all => {
      const months = R.hall(all, Date.now(), contactNames());
      if(!months.length){ list.replaceChildren(el("p", "rank-empty", "첫 명예의 전당은 다음 달에 열려요.")); return; }
      list.replaceChildren(...months.map(m => {
        const section = el("section", "rank-month");
        section.appendChild(el("h3", "", `${m.month.slice(0, 4)}년 ${monthOf(m.month)}월`));
        m.games.forEach(g => g.winners.forEach(w => {
          const row = el("div", "rank-row");
          row.append(el("span", "rank-game", gameOf(g.id).tab), el("span", "rank-name", w.name), el("b", "rank-points", format(g.id, w.score)));
          section.appendChild(row);
        }));
        return section;
      }));
    }, ()=> openHall(game, from, sent));
  }

  // ── 게임에 붙이는 버튼 ──
  function viewButton(game){
    const b = button("exp-menu rank-view", "🏆 이번 달 랭킹");
    b.onclick = ()=> openBoard(game, b, null);
    return b;
  }
  function submitButton(game, score, cls){
    if(!R.validScore(game, score)) return null;
    const b = button((cls || "exp-menu") + " rank-submit", SUBMIT);
    let done = false;
    const hooks = {
      sent(){ done = true; b.textContent = VIEW; },
      undone(){ done = false; b.textContent = SUBMIT; }
    };
    b.onclick = ()=> done ? openBoard(game, b, null) : openForm(game, score, b, hooks);
    return b;
  }

  // 게임 밖(Fun Mode 첫 화면)의 버튼에서 엽니다. from: 닫은 뒤 초점이 돌아갈 버튼
  const open = (game, from) => openBoard(game, from, null);

  window.Rank = {open, viewButton, submitButton, close};
})();
