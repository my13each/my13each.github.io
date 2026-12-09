// 案内役「ふねすけ」(船＋助)。帰りの船そのものが「あと何分」を教えてくれる、という役
// 表情: normal (ふつう) / happy (旗を振って案内・時間たっぷり) / worry (あと少し) / sad (間に合わない・電波なし)
// 絵はここだけで持つ (SVG の文字列。画像ファイルを持たないので、電波がなくても小さくても崩れない)
(function () {
  // 形は Codex の案「Layered Paper」(out/character/codex/direction_4.png) を描き直したもの: 正面から見たフェリー、紙を重ねたような層
  const NAVY = "#12324a", HULL = "#1d4565", CABIN = "#3d86a9", CREAM = "#f3ecdc", CORAL = "#e8735a", WAVE = "#5aa5c9", DROP = "#6fc0e6";
  let uid = 0;

  function face(kind) {
    if (kind === "happy") {
      return `<path d="M42 57q5-6 10 0M68 57q5-6 10 0" fill="none" stroke="${NAVY}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M54 62h12q0 7.5-6 7.5t-6-7.5z" fill="${CORAL}"/>`;
    }
    if (kind === "worry") {
      return `<path d="M42 51.5l8.5-2.6M78 51.5l-8.5-2.6" stroke="${NAVY}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<circle cx="47" cy="57" r="2.7" fill="${NAVY}"/><circle cx="73" cy="57" r="2.7" fill="${NAVY}"/>` +
        `<path d="M55.5 68q4.5-6 9 0z" fill="${CORAL}"/>`;
    }
    if (kind === "sad") {
      return `<path d="M42 56q5 4.5 10 0M68 56q5 4.5 10 0" fill="none" stroke="${NAVY}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M55 68q5-4.5 10 0" fill="none" stroke="${NAVY}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    // ふつう: まばたきできるよう、目は .fs-eye にまとめる
    return `<g class="fs-eye"><rect x="45.3" y="53" width="3.6" height="7" rx="1.8" fill="${NAVY}"/><rect x="71.1" y="53" width="3.6" height="7" rx="1.8" fill="${NAVY}"/></g>` +
      `<path d="M54.5 63.5q5.5 4.5 11 0" fill="none" stroke="${NAVY}" stroke-width="2.4" stroke-linecap="round"/>`;
  }

  function svg(kind = "normal", cls = "") {
    const f = "fsh" + (++uid);  // 紙の重なりの影 (SVG ごとに別の名前にする)
    const sh = `filter="url(#${f})"`;
    const boat =
      `<path d="M50 4.5h20a2 2 0 0 1 2 2.3L70.6 19H49.4L48 6.8a2 2 0 0 1 2-2.3z" fill="${CORAL}" ${sh}/>` +
      `<path d="M33 42V32c0-9 7-15 15-15h24c8 0 15 6 15 15v10z" fill="${CABIN}" ${sh}/>` +
      `<rect x="41" y="24" width="15" height="8.5" rx="3.2" fill="${CREAM}"/><rect x="64" y="24" width="15" height="8.5" rx="3.2" fill="${CREAM}"/>` +
      `<path class="fs-hull" d="M8 63q26 16 52 17q26-1 52-17l-5 19q-4.5 18-25 18H38q-20.5 0-25-18z" fill="${HULL}" ${sh}/>` +
      `<path d="M11 45.5q24-8.5 49-8.5t49 8.5q2 .8 1.2 3L104 66q-18 15-44 16Q34 81 16 66L9.8 48.5q-.8-2.2 1.2-3z" fill="${CREAM}" ${sh}/>` +
      face(kind) +
      (kind === "happy" ? `<g class="fs-arm"><path d="M101 64L107 30" stroke="${NAVY}" stroke-width="2.6" stroke-linecap="round"/><path d="M107 30l11.5 4.6L105.4 39z" fill="${CORAL}"/>` +
        `<circle cx="100.6" cy="65" r="4.2" fill="${CREAM}" stroke="${HULL}" stroke-width="1.4"/></g>` : "") +
      (kind === "worry" ? `<path class="fs-drop" d="M84 55q-4.5 7.5 0 10q4.5-2.5 0-10z" fill="${DROP}"/>` : "") +
      (kind === "sad" ? `<path class="fs-drop" d="M86 48q-3.5 6 0 8q3.5-2 0-8z" fill="${DROP}"/>` : "");
    const waves = `<path class="fs-wave" d="M16 106q7.5-5 15 0t15 0t15 0t15 0t15 0t15 0" fill="none" stroke="${WAVE}" stroke-width="3.4" stroke-linecap="round"/>`;
    const tilt = kind === "sad" ? ` transform="rotate(-4 60 60)"` : "";
    // 動きは style.css (.fs-body を弾ませる・.fs-eye でまばたき・.fs-arm で旗を振る・.fs-drop を垂らす)
    return `<svg class="fs fs-${kind} ${cls}" viewBox="0 0 124 112" aria-hidden="true" focusable="false">` +
      `<defs><filter id="${f}" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.1" flood-color="#0b2234" flood-opacity=".28"/></filter></defs>` +
      `<g class="fs-body"><g${tilt}>${boat}</g></g>${waves}</svg>`;
  }

  // 残り時間で顔を変える: 60分以上はうれしい、30分未満はあせる
  function forRemain(min) { return min == null || min < 0 ? "sad" : min >= 60 ? "happy" : min < 30 ? "worry" : "normal"; }

  window.Funesuke = { svg, forRemain };

  // 上の帯の名前の前に置く
  document.querySelectorAll(".brand").forEach((b) => {
    b.insertAdjacentHTML("afterbegin", svg("normal", "fs-brand"));
    // 押すと、ぴょんと跳ねる (おまけ)
    const fs = b.querySelector(".fs-brand");
    fs.addEventListener("click", () => { fs.classList.remove("hop"); void fs.getBoundingClientRect(); fs.classList.add("hop"); });
    fs.addEventListener("animationend", (e) => { if (e.animationName === "fs-hop") fs.classList.remove("hop"); });
  });
})();
