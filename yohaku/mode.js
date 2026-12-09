// 旅の余白 — 「旅行者」と「地域のみなさんへ」の切り替え
"use strict";

(function () {
  const TITLES = {
    traveler: "あと何分、ここにいられる？",
    policy: "バスが1本増えたら？",
  };
  let policyReady = false;

  function setMode(mode) {
    document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
    document.getElementById("view-traveler").hidden = mode !== "traveler";
    document.getElementById("view-policy").hidden = mode !== "policy";
    document.querySelectorAll(".legend [data-for]").forEach((el) => { el.hidden = el.dataset.for !== mode; });
    document.getElementById("title").textContent = TITLES[mode];
    document.body.dataset.mode = mode;
    if (window.TabiMap) window.TabiMap.setMode(mode);
    if (mode === "policy" && !policyReady) { policyReady = true; window.TabiPolicyUI.init(); }
    document.querySelector(".panel").scrollTop = 0;
    window.scrollTo(0, 0);
  }

  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

  // スマホ配置のシート: 指なら普通のスクロールで動く。
  // マウスでは引っぱってもスクロールしないので、ドラッグと手前の取っ手のタップで動かす
  const mobile = window.matchMedia("(max-width: 899px)");
  const opened = () => Math.min(window.innerHeight - 228 - 70, document.documentElement.scrollHeight - window.innerHeight);
  document.querySelectorAll(".grab").forEach((g) => g.addEventListener("click", () => {
    window.scrollTo({ top: window.scrollY > 40 ? 0 : opened(), behavior: "smooth" });
  }));
  let drag = null, justDragged = false;
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) window.scrollTo(0, drag.top - dy);
  });
  const endDrag = () => {
    if (!drag) return;
    justDragged = drag.moved; drag = null;
    setTimeout(() => { justDragged = false; }, 0);
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  document.querySelectorAll(".panel-body").forEach((sheet) => {
    sheet.addEventListener("pointerdown", (e) => {
      if (!mobile.matches || e.pointerType !== "mouse" || e.button !== 0) return;
      if (e.target.closest("button, input, select, a, summary, label")) return;
      drag = { y: e.clientY, top: window.scrollY, moved: false };
    });
    // 引っぱった直後のクリック (一覧の行の選択) は無視する
    sheet.addEventListener("click", (e) => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  });

  // シートが上の帯に重なってきたら帯を隠す。上へ戻すと出す
  const top = document.querySelector(".top");
  let lastY = window.scrollY, ticking = false;
  function updateTop() {
    ticking = false;
    const y = window.scrollY, dy = y - lastY;
    lastY = y;
    if (!mobile.matches) { document.body.classList.remove("top-away"); return; }
    const sheet = document.querySelector(".panel-body:not([hidden])");
    const covers = sheet && sheet.getBoundingClientRect().top < top.offsetTop + top.offsetHeight + 8;
    if (!covers || dy < -6) document.body.classList.remove("top-away");
    else if (dy > 2) document.body.classList.add("top-away");
  }
  // 地図の切りかえボタンは上の帯のすぐ下に置く (帯の高さは文字の大きさや地域の札で変わるので測る)
  const placeTop = () => document.documentElement.style.setProperty("--top-b", (top.offsetTop + top.offsetHeight) + "px");
  if (window.ResizeObserver) new ResizeObserver(placeTop).observe(top);
  placeTop();
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(updateTop); } }, { passive: true });
  mobile.addEventListener("change", updateTop);

  setMode(location.hash === "#policy" ? "policy" : "traveler");
})();
