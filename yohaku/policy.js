// 旅の余白 — 政策ビュー
// 「日帰り客が各観光地にいられる時間」を島全体で計算し、
// バスを1本足したときの効果を試算・探索する。
"use strict";

(function () {
  const D = window.TABI_DATA;
  const XFER = 3;
  const PORTS = D.anchors;
  const SPOTS = D.spots.filter((s) => s.policy && D.stops[s.stop]).map((s) => ({ ...s, name: s.short || s.name }));

  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

  // ---- 系統パターン (路線 × 停留所の並び × 出帆港条件) ----
  const PATTERNS = (() => {
    const map = new Map();
    for (const t of D.busTrips) {
      const key = [t.route, t.port || "", t.stops.map((s) => s[0]).join(">")].join("|");
      if (!map.has(key)) {
        const t0 = t.stops[0][2];
        map.set(key, {
          key,
          route: t.route,
          port: t.port,
          color: t.color,
          shape: t.shape,
          from: t.stops[0][0],
          to: t.stops[t.stops.length - 1][0],
          offsets: t.stops.map(([n, a, d]) => [n, a - t0, d - t0]),
          starts: new Set(),
          svcs: new Set(),
        });
      }
      map.get(key).starts.add(t.stops[0][2]);
      map.get(key).svcs.add(t.svc);
    }
    return [...map.values()];
  })();

  function patternLabel(p) {
    const r = (p.route || "").replace(/^[Ａ-Ｚ]\s*/, "");
    return `${r}：${p.from} → ${p.to}${p.port ? `（${p.port}から出る日だけ）` : ""}`;
  }

  // ---- 区間リスト ----
  function baseConns(date, port) {
    const svc = new Set(D.busDays[date] || []);
    const out = [];
    for (const t of D.busTrips) {
      if (!svc.has(t.svc) || (t.port && t.port !== port)) continue;
      pushTrip(out, t.id, t.stops);
    }
    return out;
  }
  function pushTrip(out, id, stops) {
    for (let i = 0; i < stops.length - 1; i++) {
      out.push([stops[i][0], stops[i][2], stops[i + 1][0], stops[i + 1][1], id]);
    }
  }
  function extraConns(extra, port) {
    const out = [];
    if (!extra) return out;
    if (extra.pattern.port && extra.pattern.port !== port) return out;
    pushTrip(out, "extra", extra.pattern.offsets.map(([n, a, d]) => [n, extra.start + a, extra.start + d]));
    return out;
  }

  // CSA (配列は出発時刻順・到着時刻の逆順に並べて渡す)。バスを降りたあと近くへ歩くのも含む
  const WALKS = D.walks || {};
  function earliest(sorted, src, t0) {
    const best = { [src]: t0 - XFER };
    const reach = (s, t) => { if (best[s] === undefined || t < best[s]) best[s] = t; };
    for (const [f, w] of WALKS[src] || []) reach(f, t0 + w);
    const on = new Set();
    for (const c of sorted) {
      if (on.has(c[4]) || (best[c[0]] !== undefined && c[1] >= best[c[0]] + XFER)) {
        on.add(c[4]);
        if (best[c[2]] === undefined || c[3] < best[c[2]]) {
          best[c[2]] = c[3];
          for (const [f, w] of WALKS[c[2]] || []) reach(f, c[3] + w);
        }
      }
    }
    best[src] = t0;
    return best;
  }
  function latest(sortedRev, dst, t1) {
    const best = { [dst]: t1 + XFER };
    const leaveBy = (s, t) => { if (best[s] === undefined || t > best[s]) best[s] = t; };
    for (const [f, w] of WALKS[dst] || []) leaveBy(f, t1 - w);
    const on = new Set();
    for (const c of sortedRev) {
      if (on.has(c[4]) || (best[c[2]] !== undefined && c[3] <= best[c[2]] - XFER)) {
        on.add(c[4]);
        if (best[c[0]] === undefined || c[1] > best[c[0]]) {
          best[c[0]] = c[1];
          for (const [f, w] of WALKS[c[0]] || []) leaveBy(f, c[1] - w);
        }
      }
    }
    best[dst] = t1;
    return best;
  }

  const byDep = (a, b) => a[1] - b[1] || a[3] - b[3];
  const byArrDesc = (a, b) => b[3] - a[3] || b[1] - a[1];
  // 並べ済みの配列に少数の区間を差し込む (毎回並べ直すと探索が遅い)
  function merge(sorted, add, cmp) {
    if (!add.length) return sorted;
    add = [...add].sort(cmp);
    const out = new Array(sorted.length + add.length);
    let i = 0, j = 0, k = 0;
    while (i < sorted.length && j < add.length) out[k++] = cmp(sorted[i], add[j]) <= 0 ? sorted[i++] : add[j++];
    while (i < sorted.length) out[k++] = sorted[i++];
    while (j < add.length) out[k++] = add[j++];
    return out;
  }

  // 1つの出帆港について、日帰り客が各観光地にいられる時間
  function stays(fwd, rev, port, arrive, deadline) {
    const E = earliest(fwd, port, arrive);
    const L = latest(rev, port, deadline);
    const out = {};
    for (const s of SPOTS) {
      const e = E[s.stop], l = L[s.stop];
      out[s.stop] = e !== undefined && l !== undefined && l > e ? { stay: l - e, arrive: e, leave: l } : null;
    }
    return out;
  }

  function evaluate(ctx, extra) {
    const res = {};
    for (const p of PORTS) {
      const add = extraConns(extra, p);
      res[p] = stays(merge(ctx.fwd[p], add, byDep), merge(ctx.rev[p], add, byArrDesc), p, ctx.arrive, ctx.deadline);
    }
    return res;
  }

  // 港の日ごとの成績。2つの港の日は足し合わせない (同じ日に両方の港から出ることはないので、足すと二重に数える)
  const GOOD = 60; // 「ゆっくりできる」とみなす分
  function stats(res, p) {
    const v = SPOTS.map((s) => res[p][s.stop]?.stay);
    return { good: v.filter((x) => x != null && x >= GOOD).length, reach: v.filter((x) => x != null).length, min: v.reduce((a, x) => a + (x || 0), 0) };
  }
  // 足したバスの効果 = いちばん効く港の日での増え方 (60分以上いられる所の数を先に、同じなら分の合計で比べる)
  function gainOf(res, baseRes) {
    let best = null;
    for (const p of PORTS) {
      const a = stats(res, p), b = stats(baseRes, p);
      const g = { port: p, good: a.good - b.good, reach: a.reach - b.reach, min: a.min - b.min };
      // 行けない観光地が減る (行ける所が増える) 1本をいちばん上に。次に1時間以上いられる所、最後に時間
      g.score = g.reach * 100000 + g.good * 10000 + g.min;
      if (!best || g.score > best.score) best = g;
    }
    return best;
  }

  function context(date, inShip, outShip, margin) {
    const arrive = inShip.arr, deadline = outShip.dep - margin;
    // 着いてから帰るまでの間に走る区間だけ使えばよい
    const base = Object.fromEntries(PORTS.map((p) => [p, baseConns(date, p).filter((c) => c[1] >= arrive && c[3] <= deadline)]));
    return {
      date,
      arrive,
      deadline,
      fwd: Object.fromEntries(PORTS.map((p) => [p, [...base[p]].sort(byDep)])),
      rev: Object.fromEntries(PORTS.map((p) => [p, [...base[p]].sort(byArrDesc)])),
    };
  }

  // 効果の大きい1本を探す (全系統 × 10分刻み)
  function search(ctx, baseRes, from = 8 * 60, to = 17 * 60, step = 10) {
    const cands = [];
    for (const pat of PATTERNS) {
      for (let t = from; t <= to; t += step) {
        if (pat.starts.has(t)) continue;
        const end = t + pat.offsets[pat.offsets.length - 1][1];
        if (end > 20 * 60) continue;
        const r = evaluate(ctx, { pattern: pat, start: t });
        const gain = gainOf(r, baseRes);
        if (gain.score > 0) cands.push({ pattern: pat, start: t, gain, res: r });
      }
    }
    cands.sort((a, b) => b.gain.score - a.gain.score || a.start - b.start);
    // 同じ路線からは1本だけ (見比べやすくするため)
    const picked = [];
    for (const c of cands) {
      if (picked.some((p) => p.pattern.route === c.pattern.route)) continue;
      picked.push(c);
      if (picked.length === 3) break;
    }
    return { picked, tried: PATTERNS.length * Math.floor((to - from) / step + 1) };
  }

  window.TabiPolicy = { SPOTS, PORTS, PATTERNS, patternLabel, context, evaluate, stats, gainOf, GOOD, search, hhmm };
})();
