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

  let extra = null, ctx = null, baseRes = null;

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
    fill($("p-out"), shipsOut(date), (s) => `${hhmm(s.dep)} 発 → ${s.to.replace("東京・", "")} ${hhmm(s.arr % 1440)} 着`, (s) => s.dep >= 14 * 60 && s.to === "東京・竹芝" && s.ship.includes("ジェット"));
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
    $("p-found").innerHTML = "";
    show();
  }

  function show() {
    const res = extra ? P.evaluate(ctx, extra) : baseRes;
    const baseT = P.total(baseRes), t = P.total(res);
    const subNote = window.shipSubNote(ymd($("p-date").value));
    const per = (r, p) => P.SPOTS.reduce((a, s) => a + (r[p][s.stop]?.stay || 0), 0);
    const reach = (r, p) => P.SPOTS.filter((s) => r[p][s.stop]).length;

    $("p-summary").innerHTML = `
      <div class="sum-grid${P.PORTS.length < 2 ? " one" : ""}">
        ${P.PORTS.map((p) => `<div class="sum">
          <p class="label">${P.PORTS.length > 1 ? `${p}から出る日` : `${p}に戻る場合`}</p>
          <p class="sum-num">${avgText(per(res, p) / P.SPOTS.length)}</p>
          <p class="sub">行ける観光地 <b>${reach(res, p)}</b>/${P.SPOTS.length}${extra ? diffBadge(Math.round((per(res, p) - per(baseRes, p)) / P.SPOTS.length), "平均") : ""}</p>
        </div>`).join("")}
      </div>
      ${subNote ? `<p class="ship-sub">${subNote}</p>` : ""}
      <p class="sub">${W.visitor}が、観光地1か所にいられる時間の平均（行けない所は0分、バスだけで移動した場合）。旅行者のページは「いまから」、ここは「${W.vehicle}で着いてから」の時間なので、数字は同じになりません</p>
      ${extra ? `<p class="gain">バスを1本足すと、観光地${P.SPOTS.length}か所にいられる時間を${P.PORTS.length > 1 ? `${P.PORTS.join("・")}の日で` : ""}足し合わせて <b>${t - baseT >= 0 ? "+" : ""}${t - baseT}分</b><small>上の「平均」は1か所あたりの増え方です</small></p>` : ""}`;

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

    $("p-extra-state").textContent = extra
      ? `いま試している1本：${hhmm(extra.start)} 発 ${P.patternLabel(extra.pattern)}`
      : "";
    $("p-reset").hidden = !extra;

    if (window.TabiMap) window.TabiMap.updatePolicy({ spots: P.SPOTS, res, baseRes, extra });
  }

  function avgText(m) {
    m = Math.round(m);
    const h = Math.floor(m / 60), r = m % 60;
    return h ? `${h}<small>時間</small>${r ? `${r}<small>分</small>` : ""}` : `${r}<small>分</small>`;
  }

  function diffBadge(d, pre) {
    if (!d) return "";
    return ` <span class="delta ${d > 0 ? "up" : "down"}">${pre ? pre + " " : ""}${d > 0 ? "+" : ""}${d}分</span>`;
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
    $("p-sources").textContent = D.sources + "。";
    $("p-lead").innerHTML = SHIP
      ? "日帰りの観光客は、島の観光地にどれだけいられるか。<br>バスを1本足すと、それがどう変わるかを試せます。"
      : `${D.anchors[0]}に${W.vehicle}で着いた日帰り客は、観光地にどれだけいられるか。<br>バスを1本足すと、それがどう変わるかを試せます。`;
    $("p-method").textContent = SHIP
      ? "計算方法：その日に走るバスだけを使い、行きの船が着いた港から各観光地へ最も早く着き、帰りの船に間に合う最後のバスで戻る場合の滞在時間。出発港が元町港・岡田港のどちらになる日も計算しています。"
      : `計算方法：その日に走るバスだけを使い、${D.anchors[0]}から各観光地へ最も早く着き、帰りの${W.vehicle}に間に合う最後のバスで戻る場合の滞在時間。${W.vehicle}の時刻はオープンデータがないため入力してもらいます。`;
    const fmt = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
    $("p-date").value = $("date").value || fmt(days[0]);
    $("p-date").min = fmt(days[0]); $("p-date").max = fmt(days[days.length - 1]);
    fillShips();
    fillPatterns();
    $("p-start").value = "14:10";

    $("p-date").addEventListener("change", () => { fillShips(); extra = null; recalc(); });
    ["p-in", "p-out", "p-in-time", "p-out-time", "p-margin"].forEach((id) => $(id).addEventListener("input", recalc));
    $("p-try").addEventListener("click", () => {
      applyExtra(P.PATTERNS[+$("p-pattern").value], toMin($("p-start").value || "14:10"));
    });
    $("p-reset").addEventListener("click", () => { extra = null; show(); });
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
        box.innerHTML = `<p class="sub">${r.tried.toLocaleString()}通りを計算した上位。数字は観光地ぜんぶの合計で増える時間</p>`;
        const ol = document.createElement("ol");
        ol.className = "found";
        r.picked.forEach((c) => {
          const li = document.createElement("li");
          const b = document.createElement("button");
          b.type = "button";
          b.innerHTML = `<span class="f-gain">+${c.gain}分</span><span class="f-what"><b>${hhmm(c.start)} 発</b> ${P.patternLabel(c.pattern)}</span>`;
          b.addEventListener("click", () => applyExtra(c.pattern, c.start));
          li.appendChild(b); ol.appendChild(li);
        });
        box.appendChild(ol);
        applyExtra(r.picked[0].pattern, r.picked[0].start);
      }, 30);
    });
    recalc();
  }

  window.TabiPolicyUI = { init, show: () => ctx && show() };
})();
