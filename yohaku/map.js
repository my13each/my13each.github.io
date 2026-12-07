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
  const stayLabel = (m) => (m == null ? "×" : m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}` : `${m}分`);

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

  function init(o) {
    opts = o;
    const el = document.getElementById("map");
    if (!el || !window.maplibregl) return;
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
      fitBoundsOptions: { padding: MOBILE ? { top: 104, bottom: 40, left: 28, right: 52 } : 40 },
      attributionControl: { compact: MOBILE },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(basemapControl(), "top-right");
    map.on("click", () => opts.onBlank && opts.onBlank());
    map.on("zoomend", () => declutter());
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
    el.dataset.pri = cls.includes("here") ? 3 : html.includes("mk-num") ? 2 : 1;
    // 狭い画面では、横にずらす量を半分に (端で切れないように)
    const off = offset && MOBILE ? [offset[0] / 2, offset[1] / 2] : offset;
    const m = new maplibregl.Marker({ element: el, anchor: "bottom", offset: off || [0, 0] }).setLngLat(lngLat).addTo(map);
    // 読み上げは MapLibre の既定 "Map marker" ではなく、場所といられる時間にする
    el.setAttribute("aria-label", title || el.textContent.trim());
    markers.push(m);
  }

  // 目印どうしが重なったら、優先度の低いほうの名前の札をたたむ (時間の札は残す)
  function declutter() {
    const els = markers.map((m) => m.getElement()).filter((el) => el.classList.contains("mk"));
    els.forEach((el) => el.classList.remove("compact"));
    els.sort((a, b) => b.dataset.pri - a.dataset.pri);
    const taken = [];
    const hit = (r) => taken.some((t) => r.left < t.right - 2 && r.right > t.left + 2 && r.top < t.bottom - 2 && r.bottom > t.top + 2);
    for (const el of els) {
      let r = el.getBoundingClientRect();
      if (hit(r) && el.querySelector(".mk-name")) { el.classList.add("compact"); r = el.getBoundingClientRect(); }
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
        `${gain ? `<span class="delta up">+${gain}分</span>` : ""}<span class="mk-name">${s.name}</span><span class="mk-dot" style="background:${stayColor(stay)}">${stayLabel(stay)}</span>`,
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
        `<span class="mk-name${isDep ? " dep" : ""}">${nm}</span><span class="mk-dot${course && !num ? " dim" : ""}" style="background:${course && !num ? "#b8c1c8" : stayColor(stay)}">${num ? `<b class="mk-num">${num}</b>` : ""}${course && !num ? "—" : stayLabel(stay)}</span>`,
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
    if (!fitted && map.getContainer().clientWidth > 0) { fitted = true; map.fitBounds(D.bounds, { padding: MOBILE ? { top: 104, bottom: 40, left: 28, right: 52 } : 40, duration: 0 }); }
  }
  window.TabiMap = { init, update, updatePolicy, setMode, resize };
})();
