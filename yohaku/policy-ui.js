// 旅の余白 — 政策ビューの画面
"use strict";

(function () {
  const D = window.TABI_DATA;
  const SHIP = D.anchor === "ship";
  const W = D.words;
  const P = window.TabiPolicy;
  const $ = (id) => document.getElementById(id);
  const hhmm = P.hhmm;
  const ymd = (v) => v.replaceAll("-", "");
  const toMin = (v) => { const [h, m] = v.split(":").map(Number); return h * 60 + m; };
  const stayText = (m) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + "分" : ""}` : `${m}分`);

  let extra = null, ctx = null, baseRes = null, week = [], found = [], autoDay = null;

  // 行けない観光地 (どの港の日でも行けない所は名前だけ、片方の港の日だけ行けない所は港を添える)
  function noGo(res) {
    return P.SPOTS.map((s) => {
      const miss = P.PORTS.filter((p) => !res[p][s.stop]);
      if (!miss.length) return null;
      const name = s.short || s.name;
      return miss.length === P.PORTS.length ? name : `${name}（${miss.join("・")}の日）`;
    }).filter(Boolean);
  }
  // その週の各日に、行けない観光地がいくつあるか (帰りの便は同じ時刻とみなす。曜日でバスが変わる分だけを見る)
  function weekOf(date, inS, outS, margin) {
    const days = new Set(window.tripDays());
    const d0 = new Date(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6));
    d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7)); // 月曜から
    const out = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(d0); d.setDate(d0.getDate() + i);
      const k = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      if (days.has(k)) out.push({ date: k, n: noGo(P.evaluate(P.context(k, inS, outS, margin))).length });
    }
    return out;
  }
  // ふだん選ばれる便 (fillShips と同じ選び方)
  function defaultShips(date) {
    if (!SHIP) return { inS: { arr: toMin(D.defaultIn || "10:00") }, outS: { dep: toMin(D.defaultOut || "17:00") } };
    const i = shipsIn(date), o = shipsOut(date);
    return {
      inS: i.find((s) => s.from === "東京・竹芝" && s.arr < 11 * 60) || i[0],
      outS: o.find((s) => s.dep >= 14 * 60 && s.to === "東京・竹芝" && s.ship.includes("ジェット")) || o[0],
    };
  }
  // 最初に開く日: 指定日から先で、行けない観光地がいちばん多い日 (どの日も0なら指定日のまま)
  function worstDay(from) {
    let best = null;
    for (const d of window.tripDays()) {
      if (d < from) continue;
      const { inS, outS } = defaultShips(d);
      if (!inS || !outS) continue;
      const n = noGo(P.evaluate(P.context(d, inS, outS, D.margin))).length;
      if (!best || n > best.n) best = { d, n };
    }
    return best && best.n > 0 ? best.d : from;
  }

  const shipsOn = (date) => D.ships[window.shipDay(date).key] || [];
  function shipsIn(date) { return shipsOn(date).filter((s) => s.dir === "in" && s.arr < 24 * 60); }
  function shipsOut(date) { return shipsOn(date).filter((s) => s.dir === "out" && s.dep < 24 * 60); }

  function fillShips() {
    if (!SHIP) return;
    const date = ymd($("p-date").value);
    const fill = (sel, list, fmt, pref) => {
      sel.innerHTML = "";
      list.forEach((s, i) => { const o = document.createElement("option"); o.value = i; o.textContent = fmt(s); sel.appendChild(o); });
      const k = list.findIndex(pref);
      sel.value = String(k >= 0 ? k : 0);
    };
    fill($("p-in"), shipsIn(date), (s) => `${s.from.replace("東京・", "")} ${hhmm(s.dep)} 発 → ${hhmm(s.arr)} 着`, (s) => s.from === "東京・竹芝" && s.arr < 11 * 60);
    fill($("p-out"), shipsOut(date), (s) => `${hhmm(s.dep)} 発 ${s.to.replace("東京・", "")}行き`, (s) => s.dep >= 14 * 60 && s.to === "東京・竹芝" && s.ship.includes("ジェット"));
  }

  function fillPatterns() {
    const sel = $("p-pattern");
    sel.innerHTML = "";
    P.PATTERNS
      .map((p, i) => ({ p, i }))
      .sort((a, b) => a.p.route.localeCompare(b.p.route, "ja") || a.p.from.localeCompare(b.p.from, "ja"))
      .forEach(({ p, i }) => {
        const o = document.createElement("option");
        o.value = i; o.textContent = P.patternLabel(p);
        sel.appendChild(o);
      });
    const first = P.PATTERNS.findIndex((p) => p.to === P.PORTS[0] && P.SPOTS.some((s) => s.stop === p.from) && !p.port);
    if (first >= 0) sel.value = String(first);
  }

  function recalc() {
    const date = ymd($("p-date").value);
    const inS = SHIP ? shipsIn(date)[+$("p-in").value] : { arr: toMin($("p-in-time").value || D.defaultIn) };
    const outS = SHIP ? shipsOut(date)[+$("p-out").value] : { dep: toMin($("p-out-time").value || D.defaultOut) };
    const margin = Number($("p-margin").value) || 0;
    if (!inS || !outS) { $("p-summary").innerHTML = `<p class='sub'>この日の${W.vehicle}のデータがありません。</p>`; return; }
    ctx = P.context(date, inS, outS, margin);
    baseRes = P.evaluate(ctx);
    week = weekOf(date, inS, outS, margin);
    found = [];
    $("p-found").innerHTML = "";
    show();
  }

  function show() {
    const res = extra ? P.evaluate(ctx, extra) : baseRes;
    const subNote = window.shipSubNote(ymd($("p-date").value));
    const n = P.SPOTS.length;
    const dayName = (p) => (P.PORTS.length > 1 ? `${p}から出る日` : `${p}に戻る場合`);
    // 港の日ごとに、足す前 → 足したあと (2つの港の日は足し合わせない)
    const changes = extra ? P.PORTS.map((p) => {
      const a = P.stats(res, p), b = P.stats(baseRes, p);
      if (a.good === b.good && a.reach === b.reach && a.min === b.min) return `<li>${dayName(p)}：変わらない</li>`;
      const parts = [];
      if (a.good !== b.good) parts.push(`${P.GOOD}分以上いられる所 <b>${b.good} → ${a.good}か所</b>`);
      if (a.reach !== b.reach) parts.push(`行ける所 ${b.reach} → ${a.reach}か所`);
      parts.push(`観光地にいられる時間の合計 <b>${a.min - b.min >= 0 ? "+" : ""}${a.min - b.min}分</b>`);
      return `<li>${dayName(p)}：${parts.join("、")}</li>`;
    }).join("") : "";

    const date = ymd($("p-date").value);
    const ng = noGo(baseRes);
    const chips = week.length > 1 ? `<div class="week" role="group" aria-label="同じ週のほかの日">
        ${week.map((w) => `<button type="button" data-day="${w.date}" class="${w.date === date ? "on" : ""}${w.n ? " bad" : ""}" aria-pressed="${w.date === date}" aria-label="${mdw(w.date)}：行けない観光地 ${w.n}か所">
          <span class="wd">${+w.date.slice(6)}<br>${"日月火水木金土"[weekday(w.date)]}</span><b>${w.n || "0"}</b></button>`).join("")}
      </div>
      <p class="sub">数字は行けない観光地の数。押すとその日を表示</p>` : "";
    const nogo = `<div class="nogo${ng.length ? "" : " ok"}">
      <p class="nogo-h">${mdw(date)}、${W.visitor}が行けない観光地</p>
      <p class="nogo-list">${ng.length ? ng.join("・") : "なし。どの観光地にも行けます"}</p>
      ${chips}
    </div>`;

    $("p-summary").innerHTML = `${nogo}
      <div class="sum-grid${P.PORTS.length < 2 ? " one" : ""}">
        ${P.PORTS.map((p) => {
          const a = P.stats(res, p), b = P.stats(baseRes, p);
          const no = n - a.reach, noB = n - b.reach;
          return `<div class="sum">
          <p class="label">${P.PORTS.length > 1 ? `${p}の日` : dayName(p)}に行けない</p>
          <p class="sum-num${no ? " bad" : ""}">${no}<small>か所</small>${extra && no !== noB ? ` <span class="delta up">${no - noB}か所</span>` : ""}</p>
          <p class="sub">${P.GOOD / 60}時間以上 <b>${a.good}</b>/${n}か所${extra && a.good !== b.good ? diffBadge(a.good - b.good, "", "") : ""}<br>平均 ${avgText(a.min / n, true)}</p>
        </div>`;
        }).join("")}
      </div>
      ${subNote ? `<p class="ship-sub">${subNote}</p>` : ""}
`;

    $("p-visitors").innerHTML = visitorsLine(date);
    $("p-gain").innerHTML = extra ? `<div class="gain">
        <p>いま試している1本：<b class="t">${hhmm(extra.start)} 発</b> ${P.patternLabel(extra.pattern)}</p>
        <ul>${changes}</ul>
        <button type="button" class="ghost" data-reset>足したバスを取り消す</button>
      </div>` : "";
    document.querySelectorAll("#p-found button[data-i]").forEach((b) => {
      const c = found[+b.dataset.i], on = !!extra && c.pattern === extra.pattern && c.start === extra.start;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });

    const rows = P.SPOTS.map((s) => {
      const cell = (p) => {
        const v = res[p][s.stop]?.stay, b = baseRes[p][s.stop]?.stay;
        const w = (x) => Math.min(100, ((x || 0) / 300) * 100).toFixed(1);
        const bar = `<span class="bar"><i style="width:${w(Math.min(v || 0, b || 0))}%"></i>${(v || 0) > (b || 0) ? `<i class="plus" style="width:${(w(v) - w(b)).toFixed(1)}%"></i>` : ""}</span>`;
        return `<td>${v == null ? "<span class='no'>行けない</span>" : stayText(v)}${extra && (v || 0) !== (b || 0) ? diffBadge((v || 0) - (b || 0)) : ""}${bar}</td>`;
      };
      return `<tr><th>${s.name}</th>${P.PORTS.map(cell).join("")}</tr>`;
    }).join("");
    const head = P.PORTS.length > 1 ? P.PORTS.map((p) => `<th>${p}の日</th>`).join("") : "<th>いられる時間</th>";
    $("p-table").innerHTML = `<thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody>`;


    if (window.TabiMap) window.TabiMap.updatePolicy({ spots: P.SPOTS, res, baseRes, extra });
  }

  // その月に島へ来る人の数 (交通以外のデータ)。宿泊客も含み、曜日別はないので、そのとおりに書く
  // バス以外の足 (Project LINKS 貸渡実績報告書データ)。事業者が出した一部なので「少なくとも」
  function rentacarLine() {
    const r = D.rentacar;
    if (!r || !r.cars) return "";
    return `<p class="visitors">バス以外の足：レンタカー（乗用車）は${r.label}に少なくとも <b>${r.cars}台</b>（${r.offices}事業所。国の報告データに載った分だけ）</p>`;
  }

  function visitorsLine(date) {
    return visitorsOnly(date) + rentacarLine();
  }

  function visitorsOnly(date) {
    const v = D.visitors;
    if (!v) return "";
    const m = +date.slice(4, 6), n = v.months[m - 1];
    const perDay = Math.round(n / new Date(v.year, m, 0).getDate() / 10) * 10;
    return `<p class="visitors">${m}月に${D.name}へ来る人は、1日平均 <b>約${perDay}人</b>（${v.year}年${m}月 ${n.toLocaleString()}人。泊まる人も含み、曜日ごとの数はありません）</p>`;
  }

  function avgText(m, plain) {
    m = Math.round(m);
    const h = Math.floor(m / 60), r = m % 60;
    if (plain) return h ? `${h}時間${r ? r + "分" : ""}` : `${r}分`;
    return h ? `${h}<small>時間</small>${r ? `${r}<small>分</small>` : ""}` : `${r}<small>分</small>`;
  }

  function diffBadge(d, pre, unit = "分") {
    if (!d) return "";
    return ` <span class="delta ${d > 0 ? "up" : "down"}">${pre ? pre + " " : ""}${d > 0 ? "+" : ""}${d}${unit}</span>`;
  }

  function applyExtra(pattern, start) {
    extra = { pattern, start };
    $("p-pattern").value = String(P.PATTERNS.indexOf(pattern));
    $("p-start").value = hhmm(start);
    show();
  }

  function init() {
    const days = window.tripDays();
    $("p-ships").hidden = !SHIP;
    $("p-times").hidden = SHIP;
    document.querySelectorAll("#view-policy [data-word]").forEach((el) => { el.textContent = W[el.dataset.word]; });
    $("p-in-time").value = D.defaultIn || "10:00";
    $("p-out-time").value = D.defaultOut || "17:00";
    $("p-margin").value = D.margin;
    $("p-sources").textContent = D.sources + "。" + (D.visitors ? `来島者数：${D.visitors.source}（${D.visitors.year}年分。1日平均はこのアプリで計算）。` : "") + (D.rentacar ? `レンタカー：${D.rentacar.source}（${D.rentacar.url}）の様式2から、所在地が${D.rentacar.label}の事業所の乗用車を数えたもの。` : "");
    $("p-lead").innerHTML = SHIP
      ? "日帰りの観光客は、島の観光地にどれだけいられるか。<br>バスを1本足すと、それがどう変わるかを試せます。"
      : `${D.anchors[0]}に${W.vehicle}で着いた日帰り客は、観光地にどれだけいられるか。<br>バスを1本足すと、それがどう変わるかを試せます。`;
    const methodTail = `最初に出す日は、データの期間で行けない観光地がいちばん多い日。同じ週の7日は、帰りの${W.vehicle}を同じ時刻にしてくらべています。旅行者のページは「いまから」、ここは「${W.vehicle}で着いてから」の時間なので、数字は同じになりません。`;
    $("p-method").textContent = (SHIP
      ? "計算方法：その日に走るバスだけを使い、行きの船が着いた港から各観光地へ最も早く着き、帰りの船に間に合う最後のバスで戻る場合の滞在時間。出発港が元町港・岡田港のどちらになる日も計算しています。"
      : `計算方法：その日に走るバスだけを使い、${D.anchors[0]}から各観光地へ最も早く着き、帰りの${W.vehicle}に間に合う最後のバスで戻る場合の滞在時間。${W.vehicle}の時刻はオープンデータがないため入力してもらいます。`) + methodTail;
    const fmt = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
    autoDay = worstDay(ymd($("date").value || fmt(days[0])));
    $("p-date").value = fmt(autoDay);
    $("p-date").min = fmt(days[0]); $("p-date").max = fmt(days[days.length - 1]);
    fillShips();
    fillPatterns();
    $("p-start").value = "14:10";

    $("p-date").addEventListener("change", () => { fillShips(); extra = null; recalc(); });
    ["p-in", "p-out", "p-in-time", "p-out-time", "p-margin"].forEach((id) => $(id).addEventListener("input", recalc));
    $("p-try").addEventListener("click", () => {
      applyExtra(P.PATTERNS[+$("p-pattern").value], toMin($("p-start").value || "14:10"));
    });
    $("p-gain").addEventListener("click", (e) => { if (e.target.closest("[data-reset]")) { extra = null; show(); } });
    $("p-summary").addEventListener("click", (e) => {
      const b = e.target.closest("[data-day]");
      if (!b || b.classList.contains("on")) return;
      $("p-date").value = fmt(b.dataset.day);
      fillShips(); extra = null; recalc();
    });
    $("p-search").addEventListener("click", () => {
      const btn = $("p-search");
      btn.disabled = true; btn.textContent = "計算中…";
      setTimeout(() => {
        const r = P.search(ctx, baseRes);
        btn.disabled = false; btn.textContent = "効果の大きい1本を探す";
        const box = $("p-found");
        if (!r.picked.length) {
          box.innerHTML = `<p class="sub">${r.tried}通りを試しましたが、1本足して変わる組み合わせはありませんでした。帰りの${W.vehicle}の時刻が決め手になっています。</p>`;
          return;
        }
        const ng = noGo(baseRes);
        const stuck = ng.length && !r.picked.some((c) => c.gain.reach > 0)
          ? `<p class="stuck">1本足すだけでは、行けない観光地（${ng.join("・")}）は減りません</p>` : "";
        box.innerHTML = `${stuck}<p class="sub">${r.tried.toLocaleString()}通りを計算した上位。いちばん上の1本を試しています。ほかの1本も押すと試せます（並びは、行けない観光地が減る順 → 時間が増える順${P.PORTS.length > 1 ? "。数字は、いちばん効く港の日の分" : ""}）</p>`;
        const ol = document.createElement("ol");
        ol.className = "found";
        found = r.picked;
        r.picked.forEach((c, i) => {
          const li = document.createElement("li");
          const b = document.createElement("button");
          b.type = "button"; b.dataset.i = i;
          const g = c.gain;
          const big = g.reach > 0 ? `行けない −${g.reach}` : g.good > 0 ? `+${g.good}か所` : `+${g.min}分`;
          b.innerHTML = `<span class="f-gain">${big}<small>${P.PORTS.length > 1 ? `${g.port}の日` : ""}</small></span><span class="f-what"><b>${hhmm(c.start)} 発</b> ${P.patternLabel(c.pattern)}${g.reach > 0 || g.good > 0 ? `<small>いられる時間の合計 +${g.min}分</small>` : ""}</span>`;
          b.addEventListener("click", () => applyExtra(c.pattern, c.start));
          li.appendChild(b); ol.appendChild(li);
        });
        box.appendChild(ol);
        applyExtra(r.picked[0].pattern, r.picked[0].start);
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        $("p-gain").scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      }, 30);
    });
    recalc();
  }

  window.TabiPolicyUI = { init, show: () => ctx && show() };
})();
