// 旅の余白 — 旅行者ビュー
// バスの時刻表を逆算して「帰りの船・列車に間に合う最後のバス」を求める。
"use strict";

const D = window.TABI_DATA;
const W = D.words;
const SHIP = D.anchor === "ship";
const XFER = 3; // バス乗り換えの余裕 (分)

const SPOTS = D.spots.filter((s) => D.stops[s.stop]);
const PORTS = D.anchors;
const $ = (id) => document.getElementById(id);

const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMin = (v) => { const [h, m] = v.split(":").map(Number); return h * 60 + m; };
const ymd = (v) => v.replaceAll("-", "");

// ---- 時刻表 → 区間 (connection) ----
function connections(date, port) {
  const svc = new Set(D.busDays[date] || []);
  const out = [];
  for (const t of D.busTrips) {
    if (!svc.has(t.svc) || (t.port && t.port !== port)) continue;
    for (let i = 0; i < t.stops.length - 1; i++) {
      const [a, , ad] = t.stops[i];
      const [b, ba] = t.stops[i + 1];
      out.push({ from: a, dep: ad, to: b, arr: ba, trip: t.id, route: t.route });
    }
  }
  return out;
}

const WALKS = D.walks || {};
let COURSE = [], MIN_STAY = 30;
let VIEW = "here"; // "here" = ここだけ (いつもの答え) / "plan" = プラン (組んだ順に回る計算) // コース (いまの場所のあとに回る停留所) と、そこで最低限いたい分

// いま src を出て、各停留所に最も早く着く時刻 (バスを降りたあと、近くの停留所へ歩くのも含む)
function earliest(conns, src, t0) {
  const best = { [src]: t0 - XFER };
  const reach = (stop, t) => { if (!(stop in best) || t < best[stop]) best[stop] = t; };
  for (const [f, w] of WALKS[src] || []) reach(f, t0 + w);
  const on = new Set();
  const sorted = [...conns].sort((x, y) => x.dep - y.dep || x.arr - y.arr);
  for (const c of sorted) {
    if (on.has(c.trip) || (c.from in best && c.dep >= best[c.from] + XFER)) {
      on.add(c.trip);
      if (!(c.to in best) || c.arr < best[c.to]) {
        best[c.to] = c.arr;
        for (const [f, w] of WALKS[c.to] || []) reach(f, c.arr + w);
      }
    }
  }
  best[src] = t0;
  return best;
}

// 港に deadline までに着くための、各停留所の最終出発時刻と、乗る便 (または歩く先)
function latest(conns, port, deadline) {
  const best = { [port]: { t: deadline + XFER } };
  const leaveBy = (stop, t, info) => { if (!(stop in best) || t > best[stop].t) best[stop] = { t, ...info }; };
  for (const [f, w] of WALKS[port] || []) leaveBy(f, deadline - w, { walk: port, w });
  const exit = {}; // trip -> 降りる停留所と時刻
  const sorted = [...conns].sort((x, y) => y.arr - x.arr || y.dep - x.dep);
  for (const c of sorted) {
    // ここで降りても間に合うなら、降りる候補にする。
    // 港で降りられるなら港を最優先。そうでなければ、なるべく手前 (早く着く) で降りる。
    // 遅い区間から順に見るので、最初に見つかった所で決めると「港を通り過ぎて先で降り、歩いて戻る」案内になってしまう。
    if (c.to in best && c.arr <= best[c.to].t - XFER) {
      const cur = exit[c.trip];
      if (!cur || (cur.stop !== port && (c.to === port || c.arr < cur.arr))) exit[c.trip] = { stop: c.to, arr: c.arr };
    }
    if (c.trip in exit) {
      if (!(c.from in best) || c.dep > best[c.from].t) {
        // 降りる所は、この停留所から乗るときの候補で固定する (あとで手前の候補が見つかっても、乗る場所より手前にはならないように)
        best[c.from] = { t: c.dep, trip: c.trip, route: c.route, exit: exit[c.trip] };
        for (const [f, w] of WALKS[c.from] || []) leaveBy(f, c.dep - w, { walk: c.from, w });
      }
    }
  }
  best[port] = { t: deadline };
  return { best, exit };
}

function journey(L, src, port) {
  const legs = [];
  let at = src, guard = 0;
  while (at !== port && guard++ < 8) {
    const b = L.best[at];
    if (!b) break;
    if (b.walk) {
      legs.push({ walk: true, w: b.w, from: at, dep: b.t, to: b.walk, arr: b.t + b.w });
      at = b.walk;
      continue;
    }
    if (!b.trip) break;
    const x = b.exit || L.exit[b.trip];
    legs.push({ route: b.route, trip: b.trip, from: at, dep: b.t, to: x.stop, arr: x.arr });
    at = x.stop;
  }
  return legs;
}

// 数分しか乗らないバスを、前後の徒歩ごと「まっすぐ歩く」に置き換える (着く時刻が同じか早くなる場合だけ)
function walkMin(a, b) {
  const [la1, lo1] = D.stops[a], [la2, lo2] = D.stops[b];
  const d = Math.hypot((lo2 - lo1) * 111320 * Math.cos((la1 * Math.PI) / 180), (la2 - la1) * 110540);
  return d <= 2000 ? Math.max(1, Math.ceil((d * 1.3) / (4000 / 60))) : null;
}
function simplifyLegs(legs) {
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i];
      if (l.walk || l.arr - l.dep > 3) continue;
      const s = legs[i - 1]?.walk ? i - 1 : i, e = legs[i + 1]?.walk ? i + 1 : i;
      const from = legs[s].from, to = legs[e].to, w = from === to ? 0 : walkMin(from, to);
      if (w == null || legs[e].arr - w < legs[s].dep) continue;
      legs.splice(s, e - s + 1, { walk: true, w, from, to, dep: legs[e].arr - w, arr: legs[e].arr });
      changed = true;
      break;
    }
  }
  return legs;
}

// 乗り方の文 (歩く区間とバスの区間)
const legText = (l, port) => l.walk
  ? `${hhmm(l.dep)} ${l.from} → ${l.to}（徒歩${l.w}分）`
  : `${hhmm(l.dep)} ${l.from} → ${l.to} ${hhmm(l.arr)}（${route(l.route)}）`;
const goVerb = (legs) => (legs.length && legs[0].walk ? "に歩き出せば" : "のバスに乗れば");

// ---- 1つの出発港について計算 ----
function solve(date, port, ship, now, margin, here) {
  const conns = connections(date, port);
  const deadline = ship.dep - margin;
  const L = latest(conns, port, deadline);
  const hereStop = here.stop;
  let leave = null, legs = [];
  if (hereStop === port) leave = deadline;
  else if (L.best[hereStop]) {
    leave = L.best[hereStop].t;
    legs = simplifyLegs(journey(L, hereStop, port));
    if (legs.length) leave = Math.max(leave, legs[0].dep);
  }
  const E = earliest(conns, hereStop, now);
  const others = SPOTS.filter((s) => s.stop !== hereStop).map((s) => {
    const ea = E[s.stop];
    const la = s.stop === port ? deadline : L.best[s.stop]?.t;
    // 0分 = 同じバスに乗ったまま通り過ぎるだけ。降りると戻れないので「行けない」扱い
    const ok = ea != null && la != null && (la > ea || (s.stop === port && la >= ea));
    const why = ok ? null : ea == null ? "nobus" : "noback";
    return { spot: s, arrive: ea, leave: la, stay: ok ? la - ea : null, why, reason: why === "nobus" ? "向かうバスがもうない" : why ? "着いても帰りに間に合わない" : null };
  });
  return { port, deadline, leave, remain: leave == null ? null : leave - now, legs, others };
}

// ---- 船の時刻表がまだ出ていない日 ----
// 東海汽船の GTFS は3か月ごとに出る。次の版が出るまでは、最後の版の「同じ曜日」の時刻で代わりに計算する。
// 年末年始 (12/27〜) は特別ダイヤなので、代わりには使わない。
const SHIP_KEYS = Object.keys(D.ships || {}).sort();
const weekday = (d) => new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)).getDay();
window.shipDay = function (date) {
  if (!SHIP || D.ships[date] || !SHIP_KEYS.length || date < SHIP_KEYS[0]) return { key: date, sub: false };
  const base = SHIP_KEYS.filter((d) => d.slice(4) < "1227" && weekday(d) === weekday(date)).pop();
  return base ? { key: base, sub: true } : { key: date, sub: false };
};
// 選べる日: バスが走る日のうち、船の時刻があるか、代わりに計算できる日
window.tripDays = function () {
  if (!SHIP) return Object.keys(D.busDays).sort();
  return Object.keys(D.busDays).filter((d) => D.ships[d] || window.shipDay(d).sub).sort();
};
const shipsOn = (date) => D.ships[window.shipDay(date).key] || [];
const mdw = (d) => `${+d.slice(4, 6)}/${+d.slice(6)}（${"日月火水木金土"[weekday(d)]}）`;
// 代わりに計算しているときの一言
window.shipSubNote = function (date) {
  const s = window.shipDay(date);
  return s.sub ? `${+date.slice(4, 6)}月の船の時刻表はまだ公開されていないため、${mdw(s.key)}の時刻で計算しています。` : "";
};
// 答えの条件の行のすぐ下に出す
function showShipNote(date) {
  // 天気 (気象庁) は答えの下 (「〜に乗れば」の行のあと) に出す。はじめの画面で答えが下に切れないように
  const wx = window.Weather ? window.Weather.line(date) : "";
  if (wx) {
    const hero = $("m-hero"), after = hero && (hero.querySelector(":scope > .hero-sub") || hero.querySelector(":scope > .go"));
    if (after) after.insertAdjacentHTML("afterend", wx); else $("m-cond")?.insertAdjacentHTML("afterend", wx);
  }
  const note = window.shipSubNote(date);
  if (note) $("m-cond")?.insertAdjacentHTML("afterend", `<p class="ship-sub">${note}</p>`);
  // はじめは「例」の日時 (次の土曜 11:30) で計算している。現地で使う人が気づけるように、いつも書いておく
  if (DEMO) $("m-cond")?.insertAdjacentHTML("afterend",
    `<p class="demo-row"><span>${DATA_END ? `時刻表データが${mdw(DATA_END)}までのため、` : ""}例として${DATA_END || weekday(date) !== 6 ? "" : "次の土曜"} <b>${mdw(date)} ${$("now").value}</b> で計算しています</span>${DATA_END ? "" : `<button type="button" data-now>いまの時刻で</button>`}</p>`);
  else if (DEMO_AT) $("m-cond")?.insertAdjacentHTML("afterend",
    `<p class="demo-row"><span><b>${mdw(date)} ${$("now").value}</b> で計算しています</span><button type="button" data-demo>例に戻す</button></p>`);
}
function backToDemo() {
  $("date").value = DEMO_AT.date; $("now").value = DEMO_AT.now;
  DEMO = true;
  fillShips(); render();
}

// ---- 「例」の日時か、いまの日時か ----
let DEMO = true, DATA_END = null, DEMO_AT = null; // DEMO_AT: 「例に戻す」で戻す日時。DATA_END: 今日がデータの期間より後なら、その最後の日
const keyOf = (n) => `${n.getFullYear()}${String(n.getMonth() + 1).padStart(2, "0")}${String(n.getDate()).padStart(2, "0")}`;
const dashed = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
// 日付と時刻を「いま」にする。今日の時刻表データがなければ、例のまま知らせる
function useNow() {
  const n = new Date(), key = keyOf(n);
  if (!window.tripDays().includes(key)) {
    showToast(`今日（${mdw(key)}）の時刻表データがないため、例の日時のままです`);
    return false;
  }
  const nowMin = n.getHours() * 60 + n.getMinutes(), margin = Number($("margin").value) || 0;
  const last = SHIP ? Math.max(-1, ...shipsOut(key).map((s) => s.dep)) : toMin($("leaveAt").value || D.defaultOut || "17:00");
  if (last < 0 || nowMin > last - margin) {
    showToast(`今日の最後の${SHIP ? "船" : W.vehicle}にはもう間に合わないため、例の日時のまま見せます`);
    return false;
  }
  $("date").value = dashed(key);
  $("now").value = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
  DEMO = false;
  fillShips();
  render();
  return true;
}

// ---- 画面 ----
function shipsOut(date) {
  return shipsOn(date).filter((s) => s.dir === "out" && s.dep < 24 * 60);
}

// 帰りの起点: 船なら時刻表から選ぶ、列車などデータがないものは時刻を入れてもらう
function outList(date) {
  if (SHIP) return shipsOut(date).map((s) => ({ ...s, label: `${hhmm(s.dep)} の船（${s.to}行き）` }));
  const dep = toMin($("leaveAt").value || D.defaultOut);
  // 列車の時刻はオープンデータがないので、入れてもらった1本だけで計算する (「1時間あとの列車」は実在を確かめられないので出さない)
  return [{ dep, label: "" }];
}
function outPick(date) {
  const list = outList(date);
  return { list, ship: SHIP ? list[+$("ship").value] : list[0] };
}

function fillShips() {
  if (!SHIP) return;
  const date = ymd($("date").value);
  const list = shipsOut(date);
  const sel = $("ship");
  const keep = sel.value;
  sel.innerHTML = "";
  list.forEach((s, i) => {
    const o = document.createElement("option");
    o.value = String(i);
    const kind = s.ship.includes("ジェット") ? "ジェット船" : "大型客船";
    // せまい画面で切れないよう短く。着く時刻は旅の判断に使わないので省く
    o.textContent = `${hhmm(s.dep)} 発 ${s.to.replace("東京・", "")}行き（${kind}）`;
    sel.appendChild(o);
  });
  if (!list.length) {
    const o = document.createElement("option");
    o.textContent = "この日の船のデータがありません";
    sel.appendChild(o);
    return;
  }
  const pref = list.findIndex((s) => s.to === "東京・竹芝" && s.ship.includes("ジェット") && s.dep >= 14 * 60);
  sel.value = keep && list[+keep] ? keep : String(pref >= 0 ? pref : 0);
}

function stayText(m) {
  if (m == null) return null;
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h}時間${r ? r + "分" : ""}` : `${r}分`;
}

function bigCard(r, label, now) {
  const div = document.createElement("div");
  if (r.remain == null || r.remain < 0) {
    div.className = "big none";
    div.innerHTML = `<p class="label">${label}</p><p class="num">${W.vehicle}に間に合う<br>バスがありません</p>
      <p class="go">${r.leave != null ? `最後のバスは ${hhmm(r.leave)} でした。` : `ここから${r.port}へ向かうバスがありません。`}</p>`;
    return div;
  }
  div.className = "big" + (r.remain < 20 ? " short" : "");
  const legs = r.legs.map((l) => `<li>${legText(l, "")}</li>`).join("");
  const go = r.legs.length
    ? `<b>${hhmm(r.leave)}</b> ${goVerb(r.legs)}、間に合います。`
    : `<b>${hhmm(r.leave)}</b> までに${r.port}へ。`;
  div.innerHTML = `<p class="label">${label}</p>
    <p class="num">${r.remain}<small>分</small>${heroFs(r.remain)}</p>
    <p class="go">${go}</p>${legs ? `<ul class="legs">${legs}</ul>` : ""}`;
  return div;
}

// プランは端末に残す (読み込み直しても消えない)。地域ごとに別
const PLAN_KEY = () => `tabi.plan.${D.id}`;
function savePlan() { try { localStorage.setItem(PLAN_KEY(), JSON.stringify({ c: COURSE, m: MIN_STAY, h: $("here").value })); } catch { /* 保存できなくても動く */ } }
function loadPlan() {
  try {
    const v = JSON.parse(localStorage.getItem(PLAN_KEY()) || "null");
    if (!v) return;
    COURSE = (v.c || []).filter((st, i, a) => spotOf(st) && a.indexOf(st) === i);
    if ([15, 30, 45, 60, 90].includes(v.m)) MIN_STAY = v.m;
    if (v.h && SPOTS.some((s) => s.stop === v.h)) $("here").value = v.h;
  } catch { /* 読めなければ空のまま */ }
}

function render() {
  savePlan();
  const date = ymd($("date").value);
  const now = toMin($("now").value || "11:30");
  const margin = Number($("margin").value) || 0;
  const here = SPOTS.find((s) => s.stop === $("here").value) || SPOTS[0];
  const { list, ship } = outPick(date);
  const portSel = PORTS.length > 1 ? document.querySelector("input[name=port]:checked").value : PORTS[0];
  const ans = $("answer"), hint = $("hint"), others = $("others");
  ans.innerHTML = ""; hint.textContent = ""; others.innerHTML = "";
  if (!ship) { ans.className = "answer"; $("m-hero").innerHTML = `<p class="q">この日の${W.vehicle}のデータがありません</p>`; $("m-timeline").innerHTML = ""; $("axis").innerHTML = ""; return; }

  const ports = portSel === "both" ? PORTS : [portSel];
  // 港の選び札には、選んでいない港の時間も出すので、いつも両方を計算しておく
  RES_ALL = PORTS.map((p) => solve(date, p, ship, now, margin, here));
  const res = RES_ALL.filter((r) => ports.includes(r.port));
  const sameBoth = res.length === 2 && res[0].leave === res[1].leave;
  ans.className = "answer" + (res.length === 2 && !sameBoth ? " two" : "");
  if (sameBoth) {
    const card = bigCard(res[0], `${PORTS.join("・")} どちらから出ても`, now);
    const legs = card.querySelector(".legs");
    if (legs) legs.innerHTML = res[0].legs.map((l) => `<li>${legText(l, res[0].port)}</li>`).join("");
    ans.appendChild(card);
  } else {
    res.forEach((r) => ans.appendChild(bigCard(r, res.length === 2 ? `${r.port}から出るなら` : `${hhmm(ship.dep)} ${r.port}発の${W.vehicle}に`, now)));
  }

  // ヒント: 出発港の差 / 船を遅くした場合
  const msgs = [];
  if (res.length === 2 && res[0].remain != null && res[1].remain != null && res[0].remain !== res[1].remain) {
    const [a, b] = res[0].remain > res[1].remain ? [res[0], res[1]] : [res[1], res[0]];
    msgs.push(`出発港が${b.port}になると、ここにいられる時間が <b>${a.remain - b.remain}分</b> 短くなります。`);
  }
  const later = list.filter((s) => s.dep > ship.dep)[0];
  if (later) {
    const r2 = ports.map((p) => solve(date, p, later, now, margin, here));
    const same = r2.every((x, i) => x.leave === res[i].leave && x.leave != null);
    if (same && !PORTS.includes(here.stop)) {
      const lastBus = res.length === 1 || res[0].leave === res[1].leave ? `${hhmm(res[0].leave)} ${res[0].legs[0]?.walk ? "に歩き出す時刻" : "のバス"}` : `${W.place}へ向かう最後のバス`;
      msgs.push(`${later.label}にしても、ここを出る時刻は変わりません。<b>${lastBus}</b>で決まるからです。`);
    } else if (res.length === 1 && r2[0].leave != null && res[0].leave != null && r2[0].leave > res[0].leave && !PORTS.includes(here.stop)) {
      msgs.push(`${later.label}にすると、ここに <b>${r2[0].leave - res[0].leave}分</b> 長くいられます（${hhmm(r2[0].leave)} のバス）。`);
    }
  }
  hint.innerHTML = msgs.join("<br>");

  // プラン: 組んであっても、いつもの答え (大きな数字) は変えない。プランの画面に切り替えたときだけ計算を見せる
  COURSE = COURSE.filter((st) => st !== here.stop);
  if (!COURSE.length) VIEW = "here";
  renderViewSeg();
  if (VIEW === "plan") {
    const mapRes = renderCourse(date, ports, ship, now, margin, here);
    showShipNote(date);
    if (window.TabiMap) window.TabiMap.update({ here, res: mapRes, portSel, now, course: true });
    return;
  }
  $("course").hidden = true;
  $("others-title").textContent = "ほかの場所なら";
  renderHero(res, ship, here, now, margin, COURSE.length ? planLine(date, ports, ship, now, margin, here) : "");
  renderBars(res, ship, here, now);
  showShipNote(date);

  if (window.TabiMap) window.TabiMap.update({ here, res, portSel, now });
}

// いられる時間 → 色 (地図と同じ)
function stayColor(m) {
  if (m == null) return "#9aa5ae";
  if (m >= 120) return "#12324a";
  if (m >= 60) return "#2f6f8f";
  if (m >= 30) return "#94600f";
  return "#c8323c";
}
const route = (r) => (r || "").replace(/^[Ａ-Ｚ]\s*/, "");
// 停留所名の英語 (GTFS の translations にある所だけ)。バス停の表示と見比べられるように小さく添える
const enOf = (n) => (D.stopsEn && D.stopsEn[n] ? ` <span class="en" lang="en">${D.stopsEn[n]}</span>` : "");

// 条件の行のアイコン (絵文字ではなく線の絵。文字と同じ色になる)
const ICON_PIN = `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.5s4.5-4.2 4.5-7.8a4.5 4.5 0 0 0-9 0c0 3.6 4.5 7.8 4.5 7.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8" cy="6.6" r="1.6" fill="currentColor"/></svg>`;
const ICON_EYE = `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>`;
const ICON_EDIT = `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l.6-2.8L10.8 3a1.4 1.4 0 0 1 2 0l.2.2a1.4 1.4 0 0 1 0 2L5.8 12.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

// ---- スマホ: 答えの数字と、いま → バス → 出発 の流れ ----
// スマホの条件の行 (押すと、その場所・時刻・帰りの便を変えるフォームがすぐ下に開く)
function condButton(here, now, ship, shipName) {
  const open = document.body.classList.contains("setup-open");
  return `<button type="button" class="m-cond" id="m-cond" aria-controls="setup" aria-expanded="${open}">
      <span class="c-here">${ICON_PIN}<b>${here.short || here.name}</b>${hhmm(now)}</span>
      <span class="c-ship">帰り <b>${hhmm(ship.dep)} の${shipName}</b></span>
      <span class="c-edit">${ICON_EDIT}<span>${open ? "閉じる" : "変える"}</span></span></button>`;
}

function toggleSetup() {
  const open = document.body.classList.toggle("setup-open");
  const b = $("m-cond");
  if (b) {
    b.setAttribute("aria-expanded", String(open));
    b.querySelector(".c-edit > span").textContent = open ? "閉じる" : "変える";
  }
  // 開いたら、答えのすぐ下に出したフォームが見えるところまでシートを上げる
  if (open) {
    const top = $("m-hero").getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }
}

// 「ここだけ / プラン」の切り替え (プランに1か所以上あるときだけ出す)
function renderViewSeg() {
  const el = $("viewseg");
  el.hidden = !COURSE.length;
  if (!COURSE.length) return;
  el.innerHTML = `<button type="button" role="tab" data-view="here" aria-selected="${VIEW === "here"}">ここだけ</button>`
    + `<button type="button" role="tab" data-view="plan" aria-selected="${VIEW === "plan"}">プラン <b>${COURSE.length}</b></button>`;
}

// いつもの答えの下に出す一行: プランどおりに回ると、ここをいつ出るか
function planLine(date, ports, ship, now, margin, here) {
  const plans = ports.map((p) => planCourse(date, p, ship, margin, here, now, COURSE, MIN_STAY));
  const w = plans.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
  const text = !w.ok ? `プラン（${COURSE.length}か所）は<b>回りきれません</b>`
    : w.remain > 0 ? `プランどおりなら ここは <b>${hhmm(w.leave)}</b> まで（あと ${stayText(w.remain)}）`
    : `プランどおりなら <b>いますぐ出発</b>`;
  return `<p class="plan-line" data-view="plan">${text}<span>›</span></p>`;
}

let toastTimer = 0;
let UNDO = null;
function undoToast(msg, prev) { UNDO = prev; showToast(`${msg}<button type="button" data-undo>元に戻す</button>`); }
function showToast(html) {
  const t = $("toast");
  t.innerHTML = html; t.hidden = false;
  // シートを引き上げているときは画面の下に出す (中身の上に浮かせない)
  t.classList.toggle("low", window.scrollY > 40);
  clearTimeout(toastTimer);
  // 押せるボタンがある知らせは長めに残す
  toastTimer = setTimeout(() => { t.hidden = true; }, t.querySelector("button") ? 9000 : 5000);
}

// 出る港の選び札 (大島: 元町・岡田は当日朝に決まる)。どちらの港の日でも、ここにいられる時間を並べて見せる
let RES_ALL = [];
function portPick(res) {
  if (!SHIP || PORTS.length < 2 || RES_ALL.length < 2) return "";
  const sel = res.length === 2 ? "both" : res[0].port;
  const t = (r) => (r.remain != null && r.remain >= 0 ? `${r.remain}分` : "×");
  const btn = (v, html) => `<button type="button" data-port="${v}" aria-pressed="${sel === v}">${html}</button>`;
  return `<div class="portpick" role="group" aria-label="出る港">${btn("both", "まだ<br>わからない")}${RES_ALL.map((r) => btn(r.port, `${r.port}<b>${t(r)}</b>`)).join("")}</div>`;
}

function renderHero(res, ship, here, now, margin, extra = "") {
  const r0 = res.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
  const shipName = SHIP ? (ship.ship || "").includes("ジェット") ? "ジェット船" : "大型客船" : W.vehicle;
  const cond = condButton(here, now, ship, shipName);
  let sub = "";
  if (res.length === 2) {
    const [a, b] = res;
    sub = a.remain === b.remain ? `${PORTS.join("・")} どちらから出ても同じ`
      : `港がわからない日は、短いほう（${r0.port}から出る場合）を出しています`;
  }
  const ok = r0.remain != null && r0.remain >= 0;
  const go = !ok ? (r0.leave != null ? `最後のバスは ${hhmm(r0.leave)} でした` : `ここから${W.place}へ向かうバスがありません`)
    : r0.legs.length ? `<b>${hhmm(r0.leave)}</b> ${goVerb(r0.legs)}間に合います` : `<b>${hhmm(r0.leave)}</b> までに${r0.port}へ`;
  LAST_REMAIN = ok ? r0.remain : null;
  $("m-hero").className = "m-hero" + (!ok ? " none" : r0.remain < 20 ? " short" : "");
  $("m-hero").innerHTML = `${cond}
    <p class="q">${PORTS.includes(here.stop) ? `${here.short || here.name}で` : "ここに"}いられるのは</p>
    <p class="huge">${ok ? `<span class="pre">あと</span>${r0.remain}<small>分</small>${r0.remain >= 60 ? `<span class="hm">＝${stayText(r0.remain)}</span>` : ""}${heroFs(r0.remain)}` : `${sadFs()}<span class="nobus">間に合うバスがありません</span>`}</p>
    <p class="go">${go}</p>${portPick(res)}${sub ? `<p class="hero-sub">${sub}</p>` : ""}${ok ? yohakuBar(r0, ship, now, margin) : ""}${ok ? ideaLine(here, r0.remain) : ""}${extra}`;

  if (!ok) { $("m-timeline").innerHTML = ""; return; }
  const items = [`<li class="now"><time>${hhmm(now)}</time>いま・${here.short || here.name}</li>`];
  if (r0.remain > 0) items.push(`<li class="gap-row"><div class="gap">ゆっくりできる時間 ${stayText(r0.remain)}</div></li>`);
  // 港ごとに走るバスが違う日がある。「出発港」とまとめず、どちらの港へ行く乗り方かを書く
  const dest = (l) => l.to;
  if (res.length === 2 && res[0].leave !== res[1].leave) items.push(`<li class="tl-note">${r0.port}から出る場合の乗り方</li>`);
  r0.legs.forEach((l, i) => items.push(l.walk
    ? `<li class="${i === 0 ? "key" : ""} walk"><time>${hhmm(l.dep)}</time>${dest(l)}まで歩く<small>徒歩${l.w}分（目安） → ${hhmm(l.arr)} 着</small></li>`
    : `<li class="${i === 0 ? "key" : ""}"><time>${hhmm(l.dep)}</time>${l.from}からバス${enOf(l.from)}<small>${route(l.route)} → ${dest(l)} ${hhmm(l.arr)} 着</small></li>`));
  // 着いてから出発までが長いとき: そこで待つことになる (これより遅いバスがないため)
  const lastArr = r0.legs.length ? r0.legs[r0.legs.length - 1].arr : null;
  const wait = lastArr != null ? ship.dep - margin - lastArr : 0;
  if (wait >= 30) items.push(`<li class="wait-row"><div class="wait">${r0.port}で <b>${stayText(wait)}</b> 待ちます<small>これより遅く出て間に合うバスがないため</small></div></li>`);
  if (margin > 0) items.push(`<li><time>${hhmm(ship.dep - margin)}</time>${SHIP ? "乗船" : "乗車"}の目安<small>出発の${margin}分前</small></li>`);
  items.push(`<li class="end"><time>${hhmm(ship.dep)}</time>${SHIP ? `${shipName} 出港` : `${PORTS[0]}発の${W.vehicle}`}<small>${SHIP && res.length === 2 ? "出る港（元町・岡田）は当日朝に決まります" : W.back}</small></li>`);
  $("m-timeline").innerHTML = items.join("");
}

// いま → (余白) → バス → 待ち → 出発 を1本の帯で
function yohakuBar(r, ship, now, margin) {
  const end = ship.dep, span = Math.max(end - now, 1);
  const arr = r.legs.length ? r.legs[r.legs.length - 1].arr : r.leave;
  const free = r.leave - now, bus = Math.max(arr - r.leave, 0), wait = Math.max(end - arr, 0);
  const at = (t) => Math.min(Math.max(((t - now) / span) * 100, 0), 100);
  const lab = (t, html, align) => `<span style="left:${at(t)}%;transform:translateX(${align})">${html}</span>`;
  return `<div class="ybar-wrap" aria-hidden="true">
    <div class="ybar"><i class="free" style="flex:${free}"></i>${bus ? `<i class="bus" style="flex:${bus}"></i>` : ""}<i class="wait" style="flex:${wait}"></i></div>
    <div class="ylab">${lab(now, "<b>" + hhmm(now) + "</b> いま", "0")}${r.legs.length && at(r.leave) > 22 && at(r.leave) < 62 ? lab(r.leave, "<b>" + hhmm(r.leave) + "</b> " + (r.legs[0].walk ? "歩く" : "バス"), "-50%") : ""}${lab(end, "<b>" + hhmm(end) + "</b> 出発", "-100%")}</div>
  </div>`;
}

// ---- 余白バー: どこに、どれだけいられるか (いま 〜 出発 を横軸に) ----
function renderBars(res, ship, here, now) {
  const r0 = res.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
  const rows = [];
  res[0].others.forEach((o, i) => {
    const alt = res[1] && { ...res[1].others[i], port: res[1].port };
    const pick = alt && (alt.stay ?? -1) < (o.stay ?? -1) ? alt : o;
    const other = alt && (pick === alt ? { ...o, port: res[0].port } : alt);
    rows.push({ ...pick, other: other && other.stay !== pick.stay ? other : null, add: pick.stay != null && pick.stay >= MIN_STAY });
  });
  rows.sort((x, y) => (y.stay ?? -1) - (x.stay ?? -1));
  rows.forEach((r) => { const i = COURSE.indexOf(r.spot.stop); if (i >= 0) { r.inCourse = i; r.add = false; } });
  rows.unshift({ spot: here, arrive: now, leave: r0.remain >= 0 ? r0.leave : null, stay: r0.remain >= 0 ? r0.remain : null, here: true });
  drawBars(rows, now, ship.dep);
}

// 余白バーの一覧を描く (rows: spot, arrive, leave, stay, here, other, add, inCourse, note)
let LAST_ROWS = [], LAST_REMAIN = null; // 場所の詳しいカード用に、いま一覧に出している行を覚えておく
function drawBars(rows, T0, T1) {
  LAST_ROWS = rows;
  T1 = Math.max(T1, T0 + 30);
  const pct = (t) => Math.max(0, Math.min(100, ((t - T0) / (T1 - T0)) * 100));
  // 目盛りの文字 (約36px) が重ならないよう、実際の幅で間をあける
  const trackW = Math.max(120, ($("others").clientWidth || 300) - 112 - 32 - 16);
  const gapPx = (a, b) => ((pct(a) - pct(b)) / 100) * trackW;
  // 目盛り: いま・毎正時・出発。近すぎるものは省く
  const ticks = [T0];
  for (let t = Math.ceil(T0 / 60) * 60; t < T1; t += 60) {
    if (gapPx(t, ticks[ticks.length - 1]) >= 44 && gapPx(T1, t) >= 44) ticks.push(t);
  }
  ticks.push(T1);
  $("axis").innerHTML = `<span></span><span class="ticks">${ticks.map((t, i) => `<i style="left:${pct(t)}%" class="${i === 0 ? "first" : i === ticks.length - 1 ? "last" : ""}">${hhmm(t)}</i>`).join("")}</span><span></span>`;

  $("others").innerHTML = rows.map((r) => {
    const name = r.spot.short || r.spot.name;
    const sub = r.here ? "いまここ" : r.stay != null ? `${hhmm(r.arrive)}〜${hhmm(r.leave)}` : (r.reason || "行けない／戻れない");
    const alt = r.other ? `<small class="alt">${r.other.port}なら ${r.other.stay != null ? stayText(r.other.stay) : "行けない"}</small>` : "";
    const note = r.note ? `<small class="note">${r.note}</small>` : "";
    let bar = "";
    if (r.stay != null) {
      const l = pct(r.arrive), w = Math.max(pct(r.leave) - l, 1.5);
      const inside = w > 30;
      bar = `<span class="stay${inside ? "" : " thin"}" style="left:${l}%;width:${w}%;background:${stayColor(r.stay)}">${inside ? stayText(r.stay) : ""}</span>`
        + (inside ? "" : `<span class="stay-out" style="${l + w > 70 ? `right:${100 - l + 1}%` : `left:${l + w + 1}%`}">${stayText(r.stay)}</span>`);
    }
    const btn = r.inCourse != null
      ? `<button type="button" class="cbtn del" data-del="${r.inCourse}" aria-label="${name}をプランから外す">✕</button>`
      : r.add ? `<button type="button" class="cbtn add" data-add="${r.spot.stop}" aria-label="${name}をプランに足す">＋</button>` : "<span></span>";
    const num = r.inCourse != null ? `<b class="cnum">${r.inCourse + 1}</b>` : "";
    return `<li class="${r.here ? "here" : ""}${r.inCourse != null ? " incourse" : ""}${r.stay == null ? " none" : ""}" data-stop="${r.spot.stop}">
      <span class="nm">${num}${name}<small>${sub}</small></span>
      <span class="track">${r.here ? "" : '<i class="nowline"></i>'}${bar}</span>${btn}${alt || note ? `<span class="rownote">${alt}${note}</span>` : ""}</li>`;
  }).join("");
}

// ---- コース: いまの場所 → 1 → 2 → … → 港・駅 ----
// 後ろから計算する: あとの場所は最低 minStay 分ずつ確保し、残った余白は手前 (いまの場所) から使う
function planCourse(date, port, ship, margin, here, now, course, minStay) {
  const conns = connections(date, port);
  const D0 = ship.dep - margin;
  const stops = [here.stop, ...course, port];
  const n = stops.length;
  const L = new Array(n), seg = new Array(n - 1);
  L[n - 1] = D0;
  for (let i = n - 2; i >= 0; i--) {
    const target = stops[i + 1];
    const due = i + 1 === n - 1 ? D0 : L[i + 1] - minStay;
    if (stops[i] === target) { L[i] = due; seg[i] = []; continue; }
    const Lr = latest(conns, target, due);
    const b = Lr.best[stops[i]];
    if (!b) return { port, ok: false, failAt: i + 1, stops, remain: null, legs: [] };
    const legs = simplifyLegs(journey(Lr, stops[i], target));
    L[i] = legs.length ? Math.max(b.t, legs[0].dep) : b.t;
    seg[i] = legs;
  }
  const A = [now];
  for (let i = 1; i < n; i++) A[i] = seg[i - 1].length ? seg[i - 1][seg[i - 1].length - 1].arr : L[i - 1];
  const stays = stops.map((_, i) => (i === n - 1 ? null : L[i] - A[i]));
  const ok = L[0] >= now;
  return { port, ok, failAt: ok ? null : 0, stops, L, A, stays, seg, remain: ok ? L[0] - now : null, leave: L[0], legs: seg[0], deadline: D0 };
}

const spotOf = (stop) => SPOTS.find((s) => s.stop === stop) || { name: stop, stop };
const nameOf = (stop) => { const s = spotOf(stop); return s.short || s.name; };

function renderCourse(date, ports, ship, now, margin, here) {
  const plans = ports.map((p) => planCourse(date, p, ship, margin, here, now, COURSE, MIN_STAY));
  const worst = plans.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
  const shipName = SHIP ? ((ship.ship || "").includes("ジェット") ? "ジェット船" : "大型客船") : W.vehicle;

  // コースの帯
  $("course").hidden = false;
  $("course").innerHTML = `<p class="c-title">プラン<span>あとの場所は最低
      <select id="minstay" aria-label="最低限いたい時間">${[15, 30, 45, 60, 90].map((m) => `<option value="${m}"${m === MIN_STAY ? " selected" : ""}>${m}分</option>`).join("")}</select> ずつ</span></p>
    <ol class="c-chips"><li class="me">${here.short || here.name}</li>${COURSE.map((s, i) => `<li>${i + 1}. ${nameOf(s)}<button type="button" class="cbtn del" data-del="${i}" aria-label="外す">✕</button></li>`).join("")}<li class="end">${hhmm(ship.dep)} ${SHIP ? "出港" : "発"}</li></ol>
    <button type="button" class="ghost" id="course-clear">プランを消す</button>`;

  // 答え
  const cond = condButton(here, now, ship, shipName);
  let sub = "";
  if (plans.length === 2 && plans[0].ok && plans[1].ok && plans[0].remain !== plans[1].remain) {
    const best = plans[0].remain > plans[1].remain ? plans[0] : plans[1];
    sub = `${best.port}から出るなら ${best.remain}分（短いほうを表示）`;
  }
  const r = worst;
  if (!r.ok) {
    const failName = r.failAt > 0 && r.failAt < r.stops.length - 1 ? nameOf(r.stops[r.failAt]) : null;
    const swap = COURSE.length >= 2 && ports.every((p) => planCourse(date, p, ship, margin, here, now, [...COURSE].reverse(), MIN_STAY).ok);
    $("m-hero").className = "m-hero none";
    LAST_REMAIN = null;
    $("m-hero").innerHTML = `${cond}<p class="huge">${sadFs()}<span class="nobus">このプランは回りきれません</span></p>
      <p class="go">${failName ? `${failName}に${MIN_STAY}分いる時間が取れません` : "いまから出ても間に合いません"}</p>
      ${swap ? `<p class="hero-sub">順番を入れ替えると回れます <button type="button" class="ghost" id="course-swap">入れ替える</button></p>` : `<p class="hero-sub">${failName ? "最低限いたい時間を短くするか、行き先を減らしてください" : `行き先を減らすか、${DEMO ? "" : "日時を変えて"}帰りの${SHIP ? "船" : W.vehicle}を遅いものにしてください`}</p>`}`;
    $("m-timeline").innerHTML = "";
    $("answer").className = "answer";
    $("answer").innerHTML = `<div class="big none"><p class="label">コース</p><p class="num">このプランは<br>回りきれません</p><p class="go">${failName ? `${failName}に${MIN_STAY}分いる時間が取れません。` : "いまから出ても間に合いません。"}</p></div>`;
  } else {
    const nextName = nameOf(r.stops[1]);
    const go = r.legs.length ? `<b>${hhmm(r.leave)}</b> ${goVerb(r.legs)}${nextName}へ` : `<b>${hhmm(r.leave)}</b> まで`;
    $("m-hero").className = "m-hero plan";
    LAST_REMAIN = r.remain;
    const big = (r.remain > 0 ? `<span class="pre">ここは あと</span>${r.remain}<small>分</small>` : `<span class="go-now">いますぐ出発</span>`) + heroFs(r.remain);
    $("m-hero").innerHTML = `${cond}<p class="plan-route">${[here.short || here.name, ...COURSE.map(nameOf)].join(" → ")} → ${hhmm(ship.dep)} ${SHIP ? "出港" : "発"}</p>
      <p class="huge">${big}</p>
      <p class="go">${go}</p>${sub ? `<p class="hero-sub">${sub}</p>` : ""}${courseBar(r, ship, now)}`;
    // 流れ
    const items = [`<li class="now"><time>${hhmm(now)}</time>いま・${here.short || here.name}</li>`];
    if (r.remain > 0) items.push(`<li class="gap-row"><div class="gap">ここでゆっくり ${stayText(r.remain)}</div></li>`);
    const dst = (l) => nameOf(l.to);
    r.seg.forEach((legs, i) => {
      legs.forEach((l) => items.push(l.walk
        ? `<li class="walk"><time>${hhmm(l.dep)}</time>${dst(l)}まで歩く<small>徒歩${l.w}分（目安）</small></li>`
        : `<li class="key"><time>${hhmm(l.dep)}</time>${nameOf(l.from)}からバス<small>${route(l.route)} → ${dst(l)} ${hhmm(l.arr)} 着</small></li>`));
      const k = i + 1;
      if (k < r.stops.length - 1) {
        items.push(`<li class="stop"><time>${hhmm(r.A[k])}</time><b>${k}. ${nameOf(r.stops[k])}</b><small>${hhmm(r.L[k])} まで</small></li>`);
        items.push(`<li class="gap-row"><div class="gap">${nameOf(r.stops[k])}で ${stayText(r.stays[k])}</div></li>`);
      }
    });
    if (margin > 0) items.push(`<li><time>${hhmm(r.deadline)}</time>${SHIP ? "乗船" : "乗車"}の目安<small>出発の${margin}分前</small></li>`);
    items.push(`<li class="end"><time>${hhmm(ship.dep)}</time>${SHIP ? `${shipName} 出港` : `${PORTS[0]}発の${W.vehicle}`}</li>`);
    $("m-timeline").innerHTML = items.join("");
    // PC の答え
    $("answer").className = "answer";
    $("answer").innerHTML = "";
    const card = bigCard({ ...r, legs: r.legs }, `プランで回るとき（${here.short || here.name} → ${COURSE.map(nameOf).join(" → ")}）`, now);
    card.querySelector(".go").innerHTML = go + "。";
    const ul = card.querySelector(".legs");
    if (ul) ul.remove();
    $("answer").appendChild(card);
  }
  $("hint").innerHTML = "";

  // 一覧: いまの場所 / コースの場所 / 次に足すなら
  const rows = [{ spot: here, arrive: now, leave: r.ok ? r.leave : null, stay: r.ok ? r.remain : null, here: true }];
  if (r.ok) COURSE.forEach((st, i) => rows.push({ spot: spotOf(st), arrive: r.A[i + 1], leave: r.L[i + 1], stay: r.stays[i + 1], inCourse: i }));
  else COURSE.forEach((st, i) => rows.push({ spot: spotOf(st), stay: null, inCourse: i, reason: "このプランでは回れない", why: "plan" }));
  const cands = SPOTS.filter((s) => s.stop !== here.stop && !COURSE.includes(s.stop)).map((s) => {
    const ps = ports.map((p) => planCourse(date, p, ship, margin, here, now, [...COURSE, s.stop], MIN_STAY));
    const w = ps.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
    if (!w.ok) return { spot: s, stay: null, reason: "足すと回りきれない", why: "full" };
    const k = w.stops.length - 2;
    const lose = r.ok ? r.remain - w.remain : null;
    return { spot: s, arrive: w.A[k], leave: w.L[k], stay: w.stays[k], add: true,
      note: lose > 0 ? `${here.short || here.name}が ${lose}分 短くなる` : "" };
  });
  cands.sort((x, y) => (y.stay ?? -1) - (x.stay ?? -1));
  // 回りきれない候補は1行にまとめる (並べても選べないので)
  const fit = cands.filter((c) => c.stay != null), nofit = cands.filter((c) => c.stay == null);
  drawBars([...rows, ...fit], now, ship.dep);
  if (nofit.length) $("others").insertAdjacentHTML("beforeend",
    `<li class="nofit">ほか ${nofit.length}か所は、足すと回りきれません<small>${nofit.map((c) => esc(c.spot.short || c.spot.name)).join("・")}</small></li>`);
  $("others-title").textContent = "次に足すなら";

  // 地図用 (旅行者ビューと同じ形にそろえる)
  const mapRes = plans.map((p) => ({
    port: p.port, remain: p.remain, legs: p.ok ? p.seg.flat() : [],
    others: SPOTS.filter((s) => s.stop !== here.stop).map((s) => {
      const ci = COURSE.indexOf(s.stop);
      if (ci >= 0 && p.ok) return { spot: s, stay: p.stays[ci + 1], num: ci + 1 };
      const c = cands.find((x) => x.spot.stop === s.stop);
      return { spot: s, stay: c ? c.stay : null };
    }),
  }));
  return mapRes;
}

// コースの帯: いまの場所 → 移動 → 1 → 移動 → … → 出発
function courseBar(r, ship, now) {
  const span = Math.max(ship.dep - now, 1);
  const parts = [];
  for (let i = 0; i < r.stops.length - 1; i++) {
    parts.push(`<i class="${i === 0 ? "free" : "visit"}" style="flex:${Math.max(r.stays[i], 0)}" title="${nameOf(r.stops[i])}"></i>`);
    const move = r.A[i + 1] - r.L[i];
    if (move > 0) parts.push(`<i class="bus" style="flex:${move}"></i>`);
  }
  const tail = ship.dep - r.A[r.stops.length - 1];
  if (tail > 0) parts.push(`<i class="wait" style="flex:${tail}"></i>`);
  const labels = r.stops.slice(1, -1).map((st, k) => {
    const at = ((r.A[k + 1] - now) / span) * 100;
    // 名前は下のタイムラインにあるので、帯には番号だけ (狭い画面で文字がぶつからないように)
    return at > 6 && at < 82 ? `<span class="num" style="left:${at}%" title="${nameOf(st)}">${k + 1}</span>` : "";
  }).join("");
  return `<div class="ybar-wrap" aria-hidden="true"><div class="ybar">${parts.join("")}</div>
    <div class="ylab"><span style="left:0"><b>${hhmm(now)}</b> いま</span>${labels}<span style="left:100%;transform:translateX(-100%)"><b>${hhmm(ship.dep)}</b> 出発</span></div></div>`;
}

// ---- 地域ごとの表示 ----
function applyRegion() {
  document.title = `旅の余白（${D.name}） — あと何分、ここにいられる？`;
  document.querySelectorAll("[data-region-name]").forEach((el) => { el.textContent = D.name; });
  document.querySelectorAll(".regions a").forEach((a) => a.setAttribute("aria-current", String(a.dataset.r === D.id)));
  $("ship-field").hidden = !SHIP;
  $("leave-field").hidden = SHIP;
  $("leave-label").textContent = W.out;
  $("leaveAt").value = D.defaultOut || "17:00";
  $("port-field").hidden = PORTS.length < 2;
  $("margin-label").textContent = `出発の何分前に${W.place}へ`;
  $("more-sum").textContent = `日付・${W.place}に着いておく時間`;
  $("p-margin-label").textContent = `何分前に${W.place}へ`;
  $("margin").value = D.margin;
  $("sources").textContent = D.sources + "。地図：国土地理院（地理院タイル。写真は全国最新写真・Landsat8画像〈GSI, TSIC, GEO Grid/AIST, USGS〉・海底地形〈GEBCO〉）。天気：気象庁ホームページの天気予報（https://www.jma.go.jp/bosai/forecast/ 。週間予報は天気の種類をまとめて表示）。";
  $("legend-routes").innerHTML = PORTS.length > 1
    ? `<li><i class="ln"></i>${PORTS[0]}から出る日</li><li><i class="ln alt"></i>${PORTS[1]}から出る日</li>`
    : `<li><i class="ln"></i>${PORTS[0]}へ戻るバス</li>`;
  $("legend-note").innerHTML = SHIP
    ? "⚓ は船が出る港（当日朝に決まります）<br>港がわからないときは、短いほうの時間を表示"
    : `🚉 は${PORTS[0]}（帰りの${W.vehicle}に乗る場所）`;
  $("legend-pnote").textContent = PORTS.length > 1 ? `時間は${PORTS.join("・")}の日のうち短いほう` : "";
  $("caveat").textContent = SHIP
    ? "試作版です。遅れ・満席・欠航・タクシー・観光地の中を歩く時間は計算に入っていません。出発港は当日朝に東海汽船の発表を確認してください。"
    : `試作版です。遅れ・タクシー・観光地の中を歩く時間は計算に入っていません。列車の時刻表はオープンデータがないため、${W.out}を入れてください。`;
}

// ---- 初期値 ----
function init() {
  const sel = $("here");
  SPOTS.forEach((s) => {
    const o = document.createElement("option");
    o.value = s.stop; o.textContent = s.name;
    sel.appendChild(o);
  });
  sel.value = D.defaultHere;
  applyRegion();

  const days = window.tripDays();
  const today = new Date();
  const todayStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  // 例の日 = 今日からあとの最初の土曜。データの期間が終わっていたら、データの最後の土曜 (いちばん最初の日に戻らない)
  const sats = days.filter((d) => weekday(d) === 6);
  const sat = sats.find((d) => d >= todayStr) || sats[sats.length - 1] || days[days.length - 1];
  DATA_END = todayStr > days[days.length - 1] ? days[days.length - 1] : null;
  const fmt = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
  $("date").value = fmt(sat);
  $("date").min = fmt(days[0]);
  $("date").max = fmt(days[days.length - 1]);
  $("now").value = "11:30";

  fillShips();
  DEMO_AT = { date: $("date").value, now: $("now").value };
  const leaveDemo = () => { DEMO = false; };
  $("date").addEventListener("change", () => { leaveDemo(); fillShips(); render(); });
  $("now").addEventListener("input", leaveDemo);
  ["here", "ship", "leaveAt", "now", "margin"].forEach((id) => $(id).addEventListener("input", render));
  document.querySelectorAll("input[name=port]").forEach((r) => r.addEventListener("change", render));

  // 一覧の行を押すと、その場所のカードを開く (いる場所を変えるのはカードの中で)
  // コースの操作 (一覧の ＋ / ✕、コースの帯)
  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]"), del = e.target.closest("[data-del]");
    if (add) { addToPlan(add.dataset.add); e.stopPropagation(); return; }
    if (del) { COURSE.splice(+del.dataset.del, 1); render(); e.stopPropagation(); return; }
    if (e.target.closest("[data-now]")) { useNow(); e.stopPropagation(); return; }
    if (e.target.closest("[data-demo]")) { backToDemo(); e.stopPropagation(); return; }
    const pp = e.target.closest("[data-port]");
    if (pp) {
      const r = document.querySelector(`input[name=port][value="${pp.dataset.port}"]`);
      if (r) { r.checked = true; render(); }
      e.stopPropagation(); return;
    }
    const v = e.target.closest("[data-view]");
    if (v) { VIEW = v.dataset.view; $("toast").hidden = true; closePlace(); render(); e.stopPropagation(); return; }
    if (e.target.id === "course-clear") { const prev = [...COURSE]; COURSE = []; render(); undoToast("プランを消しました", prev); return; }
    if (e.target.closest("[data-undo]")) { COURSE = UNDO || COURSE; UNDO = null; $("toast").hidden = true; render(); e.stopPropagation(); return; }
    if (e.target.id === "course-swap") { COURSE.reverse(); render(); return; }
  }, true);
  document.addEventListener("change", (e) => { if (e.target.id === "minstay") { MIN_STAY = +e.target.value; render(); } });

  $("others").addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    const li = e.target.closest("li[data-stop]");
    if (!li) return;
    openPlace(li.dataset.stop);
  });

  $("locate").addEventListener("click", () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => {
      const { latitude: la, longitude: lo } = p.coords;
      let bestS = SPOTS[0], bestD = Infinity;
      for (const s of SPOTS) {
        const [a, b] = D.stops[s.stop];
        const d = (a - la) ** 2 + ((b - lo) * Math.cos(la * Math.PI / 180)) ** 2;
        if (d < bestD) { bestD = d; bestS = s; }
      }
      const km = Math.sqrt(bestD) * 111;
      // 地域の外 (いちばん近い場所から 2km 以上) なら、場所は変えずに知らせる
      if (km > 2) {
        showToast(`いまいる所は${D.name}の外のようです（${esc(bestS.short || bestS.name)}まで約${Math.round(km)}km）。場所は地図か一覧から選んでください`);
        return;
      }
      $("here").value = bestS.stop;
      // 現在地を使うときは、日付と時刻も「いま」にする (例の土曜のままだと、今日は走らないバスで答えてしまう)
      if (!useNow()) render();
    }, () => showToast("現在地がわかりませんでした。場所は地図か一覧から選んでください"), { timeout: 10000, maximumAge: 60000 });
  });
  if (window.TabiMap) {
    window.TabiMap.init({
      spots: SPOTS,
      onPick: (stop) => openPlace(stop),
      onBlank: () => closePlace(),
    });
  }
  loadPlan();
  render();
  if (window.Weather) window.Weather.load(D.weather, render);
}

// ---- 余白の使い道 (その場所で N分あればできること) ----
// いまの余白でできる、いちばん長いこと
function ideaLine(spot, mins) {
  const fit = (spot.ideas || []).filter(([m]) => m <= mins).pop();
  if (!fit) return "";
  return `<p class="idea-line" data-place="${spot.stop}">この余白で <b>${fit[1]}</b><span>›</span></p>`;
}
function ideasBlock(spot, mins) {
  if (!spot.ideas && !spot.food) return "";
  const li = (spot.ideas || []).map(([m, t]) => {
    const ok = mins != null && m <= mins;
    return `<li class="${ok ? "ok" : "no"}"><b>${m}分</b><span>${t}</span></li>`;
  }).join("");
  return `<div class="pl-ideas">
    ${li ? `<p class="pl-h">余白の使い道 <small>目安</small></p><ul>${li}</ul>` : ""}
    ${spot.food ? `<p class="pl-food"><span>名物</span>${spot.food}</p>` : ""}
  </div>`;
}

// ---- 場所の詳しいカード (地図の場所を押すと出る) ----
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let placeStop = null;

function openPlace(stop) {
  const s = spotOf(stop);
  if (!s) return;
  placeStop = stop;
  const here = $("here").value === stop;
  const r = LAST_ROWS.find((x) => x.spot.stop === stop) || {};
  const inCourse = COURSE.indexOf(stop);
  let info;
  if (here) {
    info = `<span class="pl-tag here">いまここ</span>${LAST_REMAIN != null ? `あと <b>${LAST_REMAIN}分</b> いられる${LAST_REMAIN >= 60 ? `<span class="pl-sub">${stayText(LAST_REMAIN)}</span>` : ""}` : "間に合うバスがありません"}`;
  } else if (r.stay != null) {
    info = `${inCourse >= 0 ? `<span class="pl-tag">プラン ${inCourse + 1}</span>` : ""}いまから行くと <b>${stayText(r.stay)}</b> いられる<span class="pl-sub">${hhmm(r.arrive)} 着 → ${hhmm(r.leave)} 発</span>`;
  } else {
    const next = {
      nobus: "今日はいまから乗れるバスがありません。",
      noback: `${r.arrive != null ? hhmm(r.arrive) + " に着くころには、" : ""}帰りの${W.vehicle}に間に合うバスがもうありません。帰りの便を遅くすると行ける場合があります。`,
      full: "プランの場所を1つ外すか、「最低いたい時間」を短くすると入るかもしれません。",
      plan: "最後に足した場所を外すと回れるかもしれません。",
    }[r.why];
    info = `<span class="pl-no">${esc(r.reason || "いまからだと行けない")}</span>${next ? `<span class="pl-sub">${next}</span>` : ""}`;
  }
  const canAdd = !here && inCourse < 0 && r.add && r.stay != null;
  $("place").innerHTML = `
    <button type="button" class="pl-close" data-pl="close" aria-label="閉じる">✕</button>
    <h2 id="place-name" tabindex="-1">${esc(s.name)}</h2>
    <p class="pl-info">${info}</p>
    ${ideasBlock(s, here ? LAST_REMAIN : r.stay)}
    ${!here && inCourse < 0 && r.stay != null && r.stay < MIN_STAY ? `<p class="pl-note">ここは${stayText(r.stay)}しかいられないので、プラン（最低${MIN_STAY}分ずつ）には足せません</p>` : ""}
    <div class="pl-actions">
      ${canAdd ? `<button type="button" class="primary" data-pl="add">＋ プランに足す</button>` : ""}
      ${inCourse >= 0 && !here ? `<button type="button" class="secondary" data-pl="del">プランから外す</button>` : ""}
      ${here ? "" : `<button type="button" class="secondary" data-pl="here">いまここにいる</button>`}
    </div>
    <button type="button" class="pl-sv" data-pl="sv">${ICON_EYE}ストリートビューで見てみる</button>`;
  $("place").hidden = false;
  $("place-name").focus({ preventScroll: true }); // 読み上げ・キーボードでもカードに移る
}

// プランに足す。いつもの画面はそのまま、知らせだけ出す
function addToPlan(stop) {
  if (COURSE.includes(stop)) return;
  COURSE.push(stop);
  render();
  showToast(`${esc(nameOf(stop))}をプランに追加（${COURSE.length}か所）${VIEW !== "plan" ? `<button type="button" data-view="plan">プランを見る</button>` : ""}`);
}

// 間に合わない・電波がないときの、ざんねん顔のふねすけ (chara.js)
function sadFs() { return window.Funesuke ? window.Funesuke.svg("sad", "fs-sad") : ""; }
// 答えの数字の横のふねすけ (残り時間で顔が変わる)
function heroFs(min) { return window.Funesuke ? `<span class="fs-slot">${window.Funesuke.svg(window.Funesuke.forRemain(min), "fs-hero")}</span>` : ""; }
function closePlace() { $("place").hidden = true; placeStop = null; }

function streetViewUrl(s) {
  const [la, lo] = (s.sv && s.sv.at) || D.stops[s.stop];
  const key = window.TABI_MAPS_KEY;
  if (!key) return null;
  const q = new URLSearchParams({ key, location: `${la},${lo}`, fov: "80", language: "ja", region: "JP" });
  if (s.sv && s.sv.heading != null) q.set("heading", String(s.sv.heading));
  return `https://www.google.com/maps/embed/v1/streetview?${q}`;
}

function openStreetView(stop) {
  const s = spotOf(stop);
  const url = streetViewUrl(s);
  $("sv-title").textContent = s.name;
  const body = $("sv-body");
  body.innerHTML = "";
  if (!navigator.onLine) {
    body.innerHTML = `<p class="sv-msg">${sadFs()}電波がないため、ストリートビューは見られません。つながる場所で開いてください。</p>`;
  } else if (url) {
    const f = document.createElement("iframe");
    f.src = url; f.title = `${s.name}のストリートビュー`;
    f.loading = "eager"; f.referrerPolicy = "no-referrer-when-downgrade"; f.allowFullscreen = true;
    body.appendChild(f);
  } else {
    body.innerHTML = `<p class="sv-msg">ストリートビューを出すには Google Maps の API キーの設定が必要です（maps-key.js）。</p>`;
  }
  $("sv").hidden = false;
  document.body.classList.add("sv-open");
}

function closeStreetView() {
  $("sv").hidden = true;
  $("sv-body").innerHTML = ""; // 閉じたら iframe を捨てて重さを残さない
  document.body.classList.remove("sv-open");
}

$("place").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pl]");
  if (!b || !placeStop) return;
  const stop = placeStop;
  if (b.dataset.pl === "close") closePlace();
  else if (b.dataset.pl === "sv") openStreetView(stop);
  else if (b.dataset.pl === "here") { $("here").value = stop; closePlace(); render(); }
  // 知らせ (トースト) がカードのボタンに重ならないよう、カードは閉じる
  else if (b.dataset.pl === "add") { closePlace(); addToPlan(stop); }
  else if (b.dataset.pl === "del") { const prev = [...COURSE]; COURSE = COURSE.filter((st) => st !== stop); closePlace(); render(); undoToast(`${esc(nameOf(stop))}をプランから外しました`, prev); }
});
$("sv-close").addEventListener("click", closeStreetView);
$("m-hero").addEventListener("click", (e) => {
  if (e.target.closest("#m-cond")) { toggleSetup(); return; }
  const t = e.target.closest("[data-place]"); if (t) openPlace(t.dataset.place);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("sv").hidden) closeStreetView(); else if (!$("place").hidden) closePlace();
});

init();
