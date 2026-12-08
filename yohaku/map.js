// 旅の余白 — 地図 (PC 配置)
// 国土地理院の淡色地図の上に、バス路線・観光地ごとの「いられる時間」・帰りのバス経路を描く。
"use strict";

(function () {
  const D = window.TABI_DATA;
  let map = null, ready = false, markers = [], opts = null;
  let mode = "traveler", lastT = null, lastP = null;

  const trips = Object.fromEntries(D.busTrips.map((t) => [t.id, t]));
  const PORTS = D.anchors;
  const ICON = D.anchor === "ship" ? "⚓" : "🚉";
  const MOBILE = window.matchMedia("(max-width: 899px)").matches;

  // いられる時間 → 色 (長いほど海の青、短いほど椿の赤、行けないは灰)
  function stayColor(m) {
    if (m == null) return "#9aa5ae";
    if (m >= 120) return "#12324a";
    if (m >= 60) return "#2f6f8f";
    if (m >= 30) return "#94600f";
    return "#c8323c";
  }
  // 一覧・カードと同じ書き方にそろえる (2時間 / 1時間55分 / 36分)
  const stayLabel = (m) => (m == null ? "行けない" : m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}` : `${m}分`);

  function routeFeatures() {
    const seen = new Set(), feats = [];
    for (const t of D.busTrips) {
      if (!t.shape || seen.has(t.shape) || !D.shapes[t.shape]) continue;
      seen.add(t.shape);
      feats.push({
        type: "Feature",
        properties: { color: t.color, route: t.route },
        geometry: { type: "LineString", coordinates: D.shapes[t.shape].map(([la, lo]) => [lo, la]) },
      });
    }
    return { type: "FeatureCollection", features: feats };
  }

  function nearestIdx(pts, la, lo, from = 0) {
    let best = from, bd = Infinity;
    for (let i = from; i < pts.length; i++) {
      const d = (pts[i][0] - la) ** 2 + (pts[i][1] - lo) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // 便の形状から、乗る区間だけを切り出す
  function legLine(leg) {
    const t = trips[leg.trip];
    const pts = t && t.shape && D.shapes[t.shape];
    const a = D.stops[leg.from], b = D.stops[leg.to];
    if (!pts || !a || !b) return a && b ? [[a[1], a[0]], [b[1], b[0]]] : [];
    const i = nearestIdx(pts, a[0], a[1]);
    const j = nearestIdx(pts, b[0], b[1], i);
    return pts.slice(i, j + 1).map(([la, lo]) => [lo, la]);
  }

  // 背景の地図 (国土地理院): 淡色・標準・写真。選んだものは次回も使う
  const BASEMAPS = [
    { id: "pale", label: "淡色", url: "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", paint: { "raster-saturation": -0.3 } },
    { id: "std", label: "標準", url: "https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png" },
    { id: "photo", label: "写真", url: "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
      credit: "（全国最新写真・Landsat8画像 GSI,TSIC,GEO Grid/AIST・USGS・GEBCO）" },
  ];
  let basemap = (() => { try { return localStorage.getItem("tabi.basemap"); } catch { return null; } })();
  if (!BASEMAPS.some((b) => b.id === basemap)) basemap = "photo";
  // バスを足して試すときは、もとの路線を薄くして「足したバス」(緑) を目立たせる
  const routeOpacity = () => (mode === "policy" && lastP && lastP.extra ? 0.2 : basemap === "photo" ? 0.85 : basemap === "std" ? 0.6 : 0.45);

  function setBasemap(id) {
    basemap = id;
    try { localStorage.setItem("tabi.basemap", id); } catch { /* 保存できなくても動く */ }
    for (const b of BASEMAPS) map.setLayoutProperty(b.id, "visibility", b.id === id ? "visible" : "none");
    if (map.getLayer("routes")) map.setPaintProperty("routes", "line-opacity", routeOpacity());
    document.body.dataset.basemap = id;
    document.querySelectorAll(".basemap button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.id === id)));
  }

  function basemapControl() {
    return {
      onAdd() {
        const el = document.createElement("div");
        el.className = "maplibregl-ctrl maplibregl-ctrl-group basemap";
        el.setAttribute("role", "group");
        el.setAttribute("aria-label", "地図の種類");
        el.innerHTML = BASEMAPS.map((b) => `<button type="button" data-id="${b.id}" aria-pressed="${b.id === basemap}">${b.label}</button>`).join("");
        el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setBasemap(b.dataset.id); });
        document.body.dataset.basemap = basemap;
        return el;
      },
      onRemove() {},
    };
  }

  // 地図に重なる部品 (上の見出し・PC の凡例) の下に目印が入らないよう、そのぶん内側に合わせる
  function fitPadding() {
    if (MOBILE) {
      const top = document.querySelector(".top");
      return { top: Math.max(104, (top ? top.getBoundingClientRect().bottom : 90) + 48), bottom: 40, left: 28, right: 56 };
    }
    const lg = document.querySelector(".legend");
    const w = lg && lg.offsetParent ? lg.offsetWidth + 34 : 40;
    return { top: 56, bottom: 40, left: w, right: 60 };
  }

  function init(o) {
    opts = o;
    const el = document.getElementById("map");
    if (!el || !window.maplibregl) return;
    el.setAttribute("aria-label", `${D.name}の地図`);
    map = new maplibregl.Map({
      container: el,
      style: {
        version: 8,
        sources: Object.fromEntries(BASEMAPS.map((b) => [b.id, {
          type: "raster", tiles: [b.url], tileSize: 256, maxzoom: 18,
          attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>' + (b.credit || ""),
        }])),
        // 見えていない地図のタイルは読まれない
        layers: BASEMAPS.map((b) => ({
          id: b.id, type: "raster", source: b.id, paint: b.paint || {},
          layout: { visibility: b.id === basemap ? "visible" : "none" },
        })),
      },
      bounds: D.bounds,
      fitBoundsOptions: { padding: fitPadding() },
      attributionControl: { compact: MOBILE },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(basemapControl(), "top-right");
    map.on("click", () => opts.onBlank && opts.onBlank());
    map.on("moveend", () => declutter());
    // 地図の絵が出そろったら、はじめの画面に知らせる
    map.once("idle", () => document.dispatchEvent(new Event("tabi:mapready")));
    map.on("load", () => {
      // スマホでは出典は ⓘ にたたんでおく (押すと開く。全文はページ下にも載せている)
      if (MOBILE) el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      map.addSource("routes", { type: "geojson", data: routeFeatures() });
      map.addLayer({
        id: "routes", type: "line", source: "routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-opacity": routeOpacity() },
      });
      map.addSource("journey", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "journey-casing", type: "line", source: "journey",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "journey-moto", type: "line", source: "journey", filter: ["all", ["==", ["get", "port"], PORTS[0]], ["!", ["get", "walk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#1f63c6", "line-width": 5 },
      });
      map.addLayer({
        id: "journey-okada", type: "line", source: "journey", filter: ["all", ["==", ["get", "port"], PORTS[1] || ""], ["!", ["get", "walk"]]],
        layout: { "line-join": "round" },
        paint: { "line-color": "#12324a", "line-width": 4, "line-dasharray": [1.6, 1.2] },
      });
      map.addLayer({
        id: "journey-walk", type: "line", source: "journey", filter: ["==", ["get", "walk"], true],
        layout: { "line-cap": "round" },
        paint: { "line-color": "#1b2430", "line-width": 3.5, "line-dasharray": [0.2, 1.8] },
      });
      map.addSource("extra", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "extra-glow", type: "line", source: "extra",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#1d7a4e", "line-width": 14, "line-opacity": 0.2 },
      });
      map.addLayer({
        id: "extra-line", type: "line", source: "extra",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#1d7a4e", "line-width": 5 },
      });
      ready = true;
      redraw();
    });
  }

  // 近くの観光地と重なるものは横にずらす (px)
  const OFFSET = D.offsets || {};

  function marker(html, cls, lngLat, onClick, title, offset) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "mk " + cls;
    el.innerHTML = html;
    if (title) el.title = title;
    if (onClick) el.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
    // 重なったときに名前を残す順: いまここ > プランの番号 > ほか
    el.dataset.pri = cls.includes("here") ? 3 : html.includes("mk-num") || cls.includes("flag") ? 2 : 1;
    // 狭い画面では、横にずらす量を半分に (端で切れないように)
    const off = offset && MOBILE ? [offset[0] / 2, offset[1] / 2] : offset;
    const m = new maplibregl.Marker({ element: el, anchor: "bottom", offset: off || [0, 0] }).setLngLat(lngLat).addTo(map);
    m.base = off || [0, 0];
    // 読み上げは MapLibre の既定 "Map marker" ではなく、場所といられる時間にする
    el.setAttribute("aria-label", title || el.textContent.trim());
    markers.push(m);
  }

  // 目印どうしが重なったら、優先度の低いほうの名前の札を横 (右→左) に逃がす。
  // それでも重なるときだけ名前をたたむ。時間の札 (色の丸) の位置は動かさない。
  // 地図に重なる部品 (見出し・地図のボタン・凡例) も「ふさがっている所」として扱う
  function declutter() {
    if (!map) return;
    const box = (r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    const taken = [...document.querySelectorAll(".maplibregl-ctrl-top-right .maplibregl-ctrl, .legend")]
      .filter((e) => e.offsetParent).map((e) => box(e.getBoundingClientRect()));
    const top = document.querySelector(".top");
    if (MOBILE && top) taken.push(box(top.getBoundingClientRect()));
    const v = map.getContainer().getBoundingClientRect();
    const out = (r) => r.left < v.left + 2 || r.right > v.right - 2 || r.top < v.top + 2 || r.bottom > v.bottom - 2;
    const hit = (r) => out(r) || taken.some((t) => r.left < t.right - 2 && r.right > t.left + 2 && r.top < t.bottom - 2 && r.bottom > t.top + 2);
    // どこも空いていないときは、重なる面積がいちばん小さい置き方にする
    const cost = (r) => (out(r) ? 1e6 : 0) + taken.reduce((a, t) =>
      a + Math.max(0, Math.min(r.right, t.right) - Math.max(r.left, t.left)) * Math.max(0, Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top)), 0);
    const rectOf = (el) => box(el.getBoundingClientRect());

    // 足したバスの札: 下 → 上 → 左 → 右 の順に空いている所へ
    const start = markers.find((m) => m.getElement().classList.contains("mk-start"));
    if (start) {
      const el = start.getElement();
      const w = el.offsetWidth, h = el.offsetHeight;
      const tries = [[0, 10], [0, -h - 14], [-w / 2 - 14, -h / 2], [w / 2 + 14, -h / 2]];
      let r;
      for (const o of tries) { start.setOffset(o); r = rectOf(el); if (!hit(r)) break; }
      taken.push(r);
    }

    const ms = markers.filter((m) => m.getElement().classList.contains("mk"));
    ms.forEach((m) => { m.getElement().classList.remove("compact", "nm-r", "nm-l"); m.setOffset(m.base); });
    ms.sort((a, b) => b.getElement().dataset.pri - a.getElement().dataset.pri);
    for (const m of ms) {
      const el = m.getElement(), dot = el.querySelector(".mk-dot, .mk-here");
      const canMove = el.querySelector(".mk-name") && el.dataset.pri < 3 && dot;
      let r = rectOf(el);
      if (dot && hit(r)) {
        const d0 = dot.getBoundingClientRect();
        // 名前を横へ → 名前ごと少しずらす (札2つぶんまで) → 名前をたたむ。
        // 名前のない札をずらすと別の場所の時間に見えるので、ずらすのは名前つきのときだけ
        const h = d0.height + 4, w = d0.width / 2 + 6;
        const shifts = [1, 2].flatMap((k) => [[0, -h], [0, h], [w, 0], [-w, 0]].map(([x, y]) => ["", [x * k, y * k]]));
        const side = ["nm-r", "nm-l"].flatMap((c) => [[c], [c, [0, -h]], [c, [0, h]]]);
        const tries = canMove ? [[""], ...side, ...shifts, ["compact"]] : [[""], ...shifts];
        const place = ([cls, shift]) => {
          el.classList.remove("nm-r", "nm-l", "compact"); if (cls) el.classList.add(cls);
          m.setOffset(m.base);
          const d1 = dot.getBoundingClientRect();
          const [sx, sy] = shift || [0, 0];
          m.setOffset([m.base[0] + d0.left - d1.left + sx, m.base[1] + d0.bottom - d1.bottom + sy]);
          return rectOf(el);
        };
        let best = null;
        for (const t of tries) {
          r = place(t);
          if (!hit(r)) { best = null; break; }
          const c = cost(r);
          if (!best || c < best.c) best = { t, c };
        }
        if (best) r = place(best.t);
      }
      taken.push(r);
    }
  }

  function clear() {
    markers.forEach((m) => m.remove());
    markers = [];
    const empty = { type: "FeatureCollection", features: [] };
    map.getSource("journey").setData(empty);
    map.getSource("extra").setData(empty);
  }

  function redraw() {
    if (!map || !ready) return;
    clear();
    if (mode === "traveler" && lastT) drawTraveler(lastT);
    if (mode === "policy" && lastP) drawPolicy(lastP);
    if (map.getLayer("routes")) map.setPaintProperty("routes", "line-opacity", routeOpacity());
    requestAnimationFrame(declutter);
  }

  function update(state) { lastT = state; if (mode === "traveler") redraw(); }
  function updatePolicy(state) { lastP = state; if (mode === "policy") redraw(); }
  function setMode(m) { mode = m; redraw(); }

  // 政策ビュー: 観光地ごとの滞在時間 (両港の短いほう) と、足したバスの効果
  function drawPolicy({ spots, res, baseRes, extra }) {
    const minStay = (r, stop) => {
      const v = PORTS.map((p) => r[p][stop]?.stay).filter((x) => x != null);
      return v.length === PORTS.length ? Math.min(...v) : v.length ? Math.min(...v) : null;
    };
    for (const s of spots) {
      const [la, lo] = D.stops[s.stop];
      const stay = minStay(res, s.stop);
      const gain = PORTS.reduce((a, p) => Math.max(a, (res[p][s.stop]?.stay || 0) - (baseRes[p][s.stop]?.stay || 0)), 0);
      const tip = PORTS.map((p) => `${p}の日 ${res[p][s.stop] ? res[p][s.stop].stay + "分" : "行けない"}`).join(" / ");
      marker(
        `${gain ? `<span class="delta up">+${gain}分</span>` : ""}<span class="mk-name">${s.name}</span><span class="mk-dot${stay == null ? " none" : ""}" style="background:${stayColor(stay)}">${stayLabel(stay)}</span>`,
        "spot policy", [lo, la], null, `${s.name}：${tip}`, OFFSET[s.stop],
      );
    }
    for (const p of PORTS) {
      const [la, lo] = D.stops[p];
      marker(`<span class="mk-name dep">${ICON} ${p}</span>`, "flag", [lo, la], null);
    }
    if (extra) {
      const pts = extra.pattern.shape && D.shapes[extra.pattern.shape];
      const coords = pts ? pts.map(([la, lo]) => [lo, la])
        : extra.pattern.offsets.map(([n]) => D.stops[n]).filter(Boolean).map(([la, lo]) => [lo, la]);
      map.getSource("extra").setData({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } }] });
      const [la, lo] = D.stops[extra.pattern.from];
      const h = Math.floor(extra.start / 60), m = extra.start % 60;
      const el = document.createElement("div");
      el.className = "mk-start";
      el.innerHTML = `足したバス<b>${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}</b>発`;
      markers.push(new maplibregl.Marker({ element: el, anchor: "top", offset: [0, 10] }).setLngLat([lo, la]).addTo(map));
    }
  }

  function drawTraveler(state) {
    const { here, res, portSel, course } = state;

    // 観光地: 両港を比べるときは短いほうを表示 (安全側)
    const byStop = {};
    res.forEach((r) => r.others.forEach((o) => {
      const cur = byStop[o.spot.stop];
      if (!cur || (o.stay ?? -1) < (cur.stay ?? -1)) byStop[o.spot.stop] = { ...o, port: r.port };
    }));
    for (const s of opts.spots) {
      const [la, lo] = D.stops[s.stop];
      if (s.stop === here.stop) continue;
      const o = byStop[s.stop];
      const stay = o ? o.stay : null;
      const num = res.map((r) => r.others.find((x) => x.spot.stop === s.stop)?.num).find((x) => x);
      const isDep = PORTS.includes(s.stop) && (portSel === "both" || portSel === s.stop);
      const nm = isDep ? `${ICON} ${s.stop}${portSel === "both" ? "" : " から出発"}` : (s.short || s.name);
      marker(
        `<span class="mk-name${isDep ? " dep" : ""}">${nm}</span><span class="mk-dot${course && !num ? " dim" : stay == null ? " none" : ""}" style="background:${course && !num ? "#b8c1c8" : stayColor(stay)}">${num ? `<b class="mk-num">${num}</b>` : ""}${course && !num ? "—" : stayLabel(stay)}</span>`,
        "spot" + (PORTS.includes(s.stop) ? " port" : ""),
        [lo, la],
        () => opts.onPick(s.stop),
        stay == null ? `${s.name}：いまからだと行けない／戻れない` : `${s.name}：${stay}分いられる`,
        OFFSET[s.stop],
      );
    }

    // いまいる場所
    const [hla, hlo] = D.stops[here.stop];
    const r0 = res.reduce((a, b) => ((a.remain ?? -1) <= (b.remain ?? -1) ? a : b));
    marker(
      `<span class="mk-name strong">${here.name}（いまここ）</span><span class="mk-here">${r0.remain == null || r0.remain < 0 ? "間に合わない" : r0.remain === 0 ? "いますぐ出発" : `あと<b>${r0.remain}</b>分`}</span>`,
      "here", [hlo, hla], () => opts.onPick(here.stop),
    );

    // 帰りのバス経路
    const feats = [];
    res.forEach((r) => r.legs.forEach((l) => {
      const coords = legLine(l);
      if (coords.length > 1) {
        feats.push({
          type: "Feature",
          properties: { port: r.port, walk: !!l.walk },
          geometry: { type: "LineString", coordinates: coords },
        });
      }
    }));
    map.getSource("journey").setData({ type: "FeatureCollection", features: feats });
  }

  // スマホでは隠れた状態で作られるので、初めて開いたときに島全体に合わせ直す
  let fitted = false;
  function resize() {
    if (!map) return;
    map.resize();
    if (!fitted && map.getContainer().clientWidth > 0) { fitted = true; map.fitBounds(D.bounds, { padding: fitPadding(), duration: 0 }); }
  }
  window.TabiMap = { init, update, updatePolicy, setMode, resize };
})();
