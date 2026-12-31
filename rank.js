// 게임 랭킹 계산(화면은 rank-ui.js). DOM과 DB를 쓰지 않습니다.
(function(root){
  const GAMES = [
    {id: "run", title: "혈맹런", tab: "혈맹런", max: 99999},
    {id: "ark", title: "노아의 방주", tab: "방주", max: 999999},
    {id: "cake", title: "열두 달 케이크", tab: "케이크", max: 99999},
    {id: "battle", title: "몬 배틀", tab: "몬 배틀", max: 99},
    {id: "team", title: "결맹 드림팀", tab: "드림팀", max: 9999}
  ];
  const gameOf = id => GAMES.find(g => g.id === id);

  // 한국 시간(UTC+9) 기준 "YYYY-MM"
  const monthKey = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 7);

  // DB 키로 쓰므로 한글 완성형과 영문만 남깁니다.
  function cleanName(v){
    if(typeof v !== "string") return "";
    const name = v.normalize("NFC").replace(/[^가-힣A-Za-z]/g, "");
    return name.length >= 2 && name.length <= 12 ? name : "";
  }

  function findName(input, names){
    const name = cleanName(input);
    return name && names.some(n => cleanName(n) === name) ? name : "";
  }

  function validScore(game, v){
    const g = gameOf(game);
    return !!g && Number.isInteger(v) && v >= 1 && v <= g.max;
  }

  const isRecord = v => !!v && typeof v === "object";

  function ranking(game, raw, names){
    if(!isRecord(raw)) return [];
    const known = new Set(names.map(cleanName).filter(Boolean));
    const list = Object.keys(raw)
      .filter(name => cleanName(name) === name && known.has(name))
      .map(name => ({name, v: raw[name]}))
      .filter(({v}) => isRecord(v) && validScore(game, v.s) && Number.isFinite(v.t))
      .sort((a, b) => b.v.s - a.v.s || a.v.t - b.v.t || a.name.localeCompare(b.name, "ko"));
    let place = 0;
    return list.map(({name, v}, i) => {
      if(!i || v.s !== list[i - 1].v.s) place = i + 1;
      return {name, score: v.s, place};
    });
  }

  // transaction용. 바꾸지 않을 때는 undefined. game을 주면 상한을 넘는 값도 망가진 것으로 봅니다.
  function better(cur, score, now, game){
    const broken = !isRecord(cur) || !Number.isInteger(cur.s) || cur.s < 1 || !Number.isFinite(cur.t) || (!!game && !validScore(game, cur.s));
    return broken || cur.s < score ? {s: score, t: now} : undefined;
  }

  // 명예의 전당: 이번 달보다 앞선 달, 최근 순 12개월. 게임별 1등(동점이면 모두).
  function hall(all, now, names){
    if(!isRecord(all)) return [];
    const current = monthKey(now);
    return Object.keys(all)
      .filter(m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m < current && isRecord(all[m]))
      .sort().reverse()
      .map(month => ({month, games: GAMES.map(g => ({id: g.id, winners: ranking(g.id, all[month][g.id], names).filter(r => r.place === 1)})).filter(g => g.winners.length)}))
      .filter(m => m.games.length)
      .slice(0, 12);
  }

  const api = {GAMES, monthKey, cleanName, findName, validScore, ranking, better, hall};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RankCore = api;
})(this);
