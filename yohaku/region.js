// 旅の余白 — 地域データの読み込み (?r=oshima / ?r=shimanto)
"use strict";
(function () {
  const ids = ["oshima", "shimanto"];
  const r = new URLSearchParams(location.search).get("r");
  const id = ids.includes(r) ? r : "oshima";
  document.write(`<script src="data-${id}.js?v=17"><\/script>`);
})();
