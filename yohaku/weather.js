// 旅の余白 — 気象庁の天気予報を、計算している日の分だけ一行で見せる
// 出典: 気象庁ホームページ (公共データ利用規約 第1.0版)。予報はそのまま見せ、こちらで「欠航しそう」などの判断はしない。
// 3日目からの週間予報は天気の番号しかないので、番号の頭で「晴れ・くもり・雨・雪」にまとめる (加工)。
"use strict";
(function () {
  const URL_OF = (office) => `https://www.jma.go.jp/bosai/forecast/data/forecast/${office}.json`;
  const KEY = (office) => `tabi.wx.${office}`;
  let cfg = null, data = null, fetchedAt = null, offline = false;

  const half = (s) => s.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, "");
  const dayOf = (iso) => iso.slice(0, 10).replace(/-/g, "");
  const KIND = { 1: "晴れ", 2: "くもり", 3: "雨", 4: "雪" };

  // 波: 「２メートル　後　２．５メートル　ただし　新島　では…」→「2m のち 2.5m」
  function waveText(s) {
    if (!s) return "";
    return half(s).split("ただし")[0].replace(/メートル/g, "m").replace(/後/g, " のち ").replace(/\s+/g, " ").trim();
  }

  function load(c, onReady) {
    cfg = c;
    if (!cfg) return;
    try {
      const v = JSON.parse(localStorage.getItem(KEY(cfg.office)) || "null");
      if (v) { data = v.d; fetchedAt = v.t; }
    } catch { /* なくても動く */ }
    fetch(URL_OF(cfg.office), { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((d) => {
        data = d; fetchedAt = Date.now(); offline = false;
        try { localStorage.setItem(KEY(cfg.office), JSON.stringify({ d, t: fetchedAt })); } catch { /* 保存できなくても動く */ }
        onReady();
      })
      .catch(() => { offline = true; if (data) onReady(); });
  }

  // date = "YYYYMMDD"。その日の予報がなければ null
  function forDate(date) {
    if (!cfg || !data) return null;
    const pub = data[0] && data[0].reportDatetime;
    // 当日・翌日 (詳しい予報)
    const near = data[0] && data[0].timeSeries;
    if (near) {
      const ts = near[0], a = ts.areas.find((x) => x.area.code === cfg.area);
      const i = ts.timeDefines.findIndex((t) => dayOf(t) === date);
      if (a && i >= 0) {
        const pops = near[1] && near[1].areas.find((x) => x.area.code === cfg.area);
        const ps = pops ? near[1].timeDefines.map((t, k) => (dayOf(t) === date ? +pops.pops[k] : NaN)).filter((n) => !isNaN(n)) : [];
        return {
          sky: half(a.weathers[i]), pop: ps.length ? Math.max(...ps) : null,
          wave: cfg.waves ? waveText(a.waves && a.waves[i]) : "", pub,
        };
      }
    }
    // 3日目から (週間予報)
    const week = data[1] && data[1].timeSeries && data[1].timeSeries[0];
    if (week) {
      const a = week.areas.find((x) => x.area.code === cfg.weekArea);
      const i = week.timeDefines.findIndex((t) => dayOf(t) === date);
      if (a && i >= 0 && a.weatherCodes[i]) {
        const p = a.pops && a.pops[i];
        return { sky: KIND[a.weatherCodes[i][0]] || "", pop: p ? +p : null, wave: "", pub: data[1].reportDatetime, week: true };
      }
    }
    return null;
  }

  function hm(iso) {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}時`;
  }

  // 答えの下に出す一行。予報の出ていない日は何も出さない
  function line(date) {
    const w = forDate(date);
    if (!w || !w.sky) return "";
    const parts = [`<b>${w.sky}</b>`];
    if (w.pop != null) parts.push(`降水確率 ${w.pop}%`);
    if (w.wave) parts.push(`波 ${w.wave}`);
    const when = offline && fetchedAt ? `電波がないため ${hm(new Date(fetchedAt).toISOString())} に取った予報` : `${hm(w.pub)} 発表`;
    return `<p class="wx"><span class="wx-h">${w.week ? cfg.weekName || cfg.areaName : cfg.areaName}の天気</span>${parts.join("<span class=\"dot\">・</span>")}`
      + `<small>気象庁の予報${w.week ? "（週間予報をまとめて表示）" : ""}・${when}</small></p>`;
  }

  window.Weather = { load, line };
})();
