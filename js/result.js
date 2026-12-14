/* =========================================================
   大会結果：js/data/results.js から一覧とハイライトを作る
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, R = window.KIT_RESULTS;
  if (!R) return;

  function rankLabel(r) {
    if (typeof r !== "number") return String(r);
    return r === 1 ? "優勝" : r + "位";
  }
  function medal(r) {
    if (typeof r !== "number") return '<span class="medal medal--wide">' + K.esc(r) + '</span>';
    return '<span class="medal' + (r <= 3 ? " medal--" + r : "") + '">' + r + '</span>';
  }

  /* ---------- ハイライト（3位以内） ---------- */
  var hl = [];
  R.forEach(function (y) {
    y.meets.forEach(function (m) {
      (m.highlights || []).forEach(function (h) {
        if (typeof h.rank === "number" && h.rank <= 3) hl.push({ y: y.year, m: m, h: h });
      });
    });
  });
  document.getElementById("highlights").innerHTML = hl.map(function (o, i) {
    return '<article class="hl-card" data-reveal style="--d:' + (i * 0.08).toFixed(2) + 's">' +
      '<span class="hl-card__rank" aria-hidden="true">' + o.h.rank + '</span>' +
      '<p class="hl-card__meet">' + o.y + ' ／ ' + K.esc(o.m.name) + '</p>' +
      '<p class="hl-card__event">' + K.esc(o.h.event) + '</p>' +
      '<p class="hl-card__name">' + K.esc(o.h.name) + '</p>' +
      '<div class="hl-card__foot"><span class="hl-card__mark">' + K.esc(o.h.mark || "") + '</span>' +
      '<span>' + (o.h.note ? '<span class="tag tag--line" style="margin-right:8px">' + K.esc(o.h.note) + '</span>' : "") +
      '<span class="medal medal--' + o.h.rank + '" style="padding:0 12px">' + rankLabel(o.h.rank) + '</span></span></div></article>';
  }).join("");

  /* ---------- 年度タブ ---------- */
  var tabs = document.getElementById("year-tabs");
  tabs.innerHTML = R.map(function (y, i) {
    return '<a class="chip' + (i === 0 ? " is-active" : "") + '" href="#y' + y.year + '">' + y.year + '</a>';
  }).join("");

  /* ---------- 年ごとの大会一覧 ---------- */
  document.getElementById("years").innerHTML = R.map(function (y) {
    return '<section class="year-block" id="y' + y.year + '">' +
      '<div class="year-head" data-reveal><b>' + y.year + '</b><span>' + y.meets.length + ' MEETS</span><i></i></div>' +
      y.meets.map(meet).join("") + '</section>';
  }).join("");

  function meet(m) {
    var f = K.formatRange(m.start, m.end);
    var hls = (m.highlights || []).map(function (h) {
      return '<li>' + medal(h.rank) + '<span>' + K.esc(h.event) + '　<b>' + K.esc(h.name) + '</b>' +
        (typeof h.rank === "number" ? '　' + rankLabel(h.rank) : "") +
        (h.mark ? '　<span class="num" style="font-weight:900;color:var(--navy)">' + K.esc(h.mark) + '</span>' : "") +
        (h.note ? '　<span class="tag tag--gold">' + K.esc(h.note) + '</span>' : "") + '</span></li>';
    }).join("");
    var links = (m.links || []).map(function (l) {
      var pdf = /\.pdf$/i.test(l.url);
      var external = /^https?:/i.test(l.url);
      return '<a class="doc-link' + (pdf ? " doc-link--pdf" : "") + '" href="' + K.esc(K.safeUrl(l.url)) + '"' + (pdf || external ? ' target="_blank" rel="noopener"' : "") + '>' +
        (pdf ? K.ICON.pdf + K.esc(l.label) + "PDF" : (external ? K.ICON.ext : K.ICON.arrow) + K.esc(l.label)) + '</a>';
    }).join("");
    return '<article class="meet" data-reveal>' +
      '<p class="meet__date"><b>' + f.md + '</b><small>' + (m.week ? "（" + K.esc(m.week) + "）" : f.weekEn + '（' + f.week + '）') + '</small></p>' +
      '<div><h3 class="meet__name">' + K.esc(m.name) + '</h3>' +
      '<p class="meet__place">' + K.ICON.pin + K.esc(m.place) + '</p>' +
      (hls ? '<ul class="meet__hl">' + hls + '</ul>' : "") + '</div>' +
      '<div class="meet__links">' + links + '</div></article>';
  }

  /* ---------- 今見ている年度をタブに反映 ---------- */
  var blocks = Array.prototype.slice.call(document.querySelectorAll(".year-block"));
  var chips = Array.prototype.slice.call(tabs.querySelectorAll(".chip"));
  K.onScroll(function () {
    var cur = 0;
    blocks.forEach(function (b, i) { if (b.getBoundingClientRect().top < window.innerHeight * 0.4) cur = i; });
    chips.forEach(function (c, i) { c.classList.toggle("is-active", i === cur); });
  });

  K.observe(document);
})();
