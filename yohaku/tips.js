// はじめて開いた人への小さな案内 (スマホだけ・それぞれ一度だけ)
// 1. シートを上に引けること   2. 地図の印を押せること (1 のあと、シートを上げて戻したときに)
// 見たかどうかは localStorage に残すので、開き直しても二度は出ない
(function () {
  const mobile = matchMedia("(max-width: 899px)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KEY = "tabi.tips";
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
  const mark = (k) => { seen[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {} };
  if (seen.sheet && seen.place) return;

  const traveler = () => { const v = document.getElementById("view-traveler"); return v && !v.hidden; };
  const UP = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TAP = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><circle class="coach-ring" cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

  let el = null, timer = 0;
  function show(kind, html, icon) {
    hide();
    el = document.createElement("div");
    el.className = "coach coach-" + kind;
    el.setAttribute("role", "status");
    // ふねすけが案内する (chara.js)。読めないときは小さな記号だけ
    const fs = window.Funesuke ? window.Funesuke.svg(kind === "sheet" ? "happy" : "normal", "coach-fs") : "";
    el.innerHTML = (fs ? '<span class="coach-fsbox">' + fs + "</span>" : "") + '<span class="coach-ic">' + icon + "</span><span>" + html + "</span>";
    document.body.appendChild(el);
    requestAnimationFrame(() => el && el.classList.add("on"));
    timer = setTimeout(hide, 9000);
  }
  function hide() {
    clearTimeout(timer);
    if (!el) return;
    const old = el; el = null;
    old.classList.remove("on");
    setTimeout(() => old.remove(), 300);
  }

  // 1. シートを引く
  function sheetTip() {
    if (!mobile.matches) { placeTip(); return; }  // PC は中身が左に全部出ているので、地図の印の案内だけ
    if (seen.sheet || !traveler() || window.scrollY > 20) { mark("sheet"); return; }
    show("sheet", "上に引くと、乗るバスや<br>行ける場所が見られます", UP);
    mark("sheet");
    if (!calm) {
      const body = document.querySelector("#view-traveler") || document.querySelector(".panel-body:not([hidden])");
      body && body.classList.add("coach-nudge");
      setTimeout(() => body && body.classList.remove("coach-nudge"), 1300);
    }
    const off = () => { hide(); document.removeEventListener("pointerdown", off, true); };
    setTimeout(() => document.addEventListener("pointerdown", off, true), 400);
  }

  // 2. 地図の印を押す: シートを上げて (=中身を見て) から地図に戻ってきたときに一度
  let wentUp = false;
  function onScroll() {
    if (seen.place) { window.removeEventListener("scroll", onScroll); return; }
    const y = window.scrollY;
    if (y > 160) { wentUp = true; if (el && el.classList.contains("coach-sheet")) hide(); }
    else if (wentUp && y < 30 && seen.sheet && traveler()) {
      window.removeEventListener("scroll", onScroll);
      setTimeout(placeTip, 500);
    }
  }
  function placeTip() {
    if (seen.place || !traveler()) return;
    mark("place");
    show("place", "地図の印を押すと、その場所で<br>できることが見られます", TAP);
    const off = () => { hide(); document.removeEventListener("pointerdown", off, true); };
    setTimeout(() => document.addEventListener("pointerdown", off, true), 400);
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  // 場所のカードをもう自分で開いた人には 2 は出さない
  const place = document.getElementById("place");
  if (place && window.MutationObserver) {
    new MutationObserver(() => { if (!place.hidden) { mark("place"); if (el && el.classList.contains("coach-place")) hide(); } })
      .observe(place, { attributes: true, attributeFilter: ["hidden"] });
  }

  // はじめの画面が閉じて、答えの数字が出そろってから
  function start() { setTimeout(sheetTip, 1500); }
  const sp = document.getElementById("splash");
  if (!sp || document.documentElement.classList.contains("no-splash")) { window.addEventListener("load", start); return; }
  new MutationObserver((_, ob) => { if (sp.classList.contains("out")) { ob.disconnect(); start(); } })
    .observe(sp, { attributes: true, attributeFilter: ["class"] });
})();
