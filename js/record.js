/* =========================================================
   工大記録：js/data/records.js から種目別カードを作る
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, R = window.KIT_RECORDS;
  var grid = document.getElementById("records");
  if (!R || !grid) return;
  var list = R[grid.getAttribute("data-gender")] || [];

  var CATS = [
    { key: "sprint", label: "短距離", ev: "sprint" },
    { key: "distance", label: "中・長距離", ev: "long" },
    { key: "hurdle", label: "ハードル・障害", ev: "hurdle" },
    { key: "relay", label: "リレー", ev: "middle" },
    { key: "jump", label: "跳躍", ev: "jump" },
    { key: "throw", label: "投てき", ev: "throw" },
    { key: "road", label: "混成・ロード", ev: "other" }
  ];
  function cat(k) { for (var i = 0; i < CATS.length; i++) if (CATS[i].key === k) return CATS[i]; return CATS[CATS.length - 1]; }

  function nameHtml(n, cur) {
    if (!n) return "—";
    var s = n.split(" / ").map(K.esc).join("<br>");
    return cur ? s + '<span class="cur">現役</span>' : s;
  }

  grid.innerHTML = list.map(function (r) {
    var c = cat(r.cat);
    var tops = r.rows.filter(function (row) { return row[0] === 1 && row[1]; });
    if (!tops.length) tops = [r.rows[0]];
    var rest = r.rows.filter(function (row) { return tops.indexOf(row) < 0; });
    var ascii = /^[\x00-\x7F×]+$/.test(r.event);
    var holder = tops.map(function (row) {
      return '<span class="' + (row[3] ? "is-current" : "") + '" style="color:inherit">' + nameHtml(row[1], row[3]) + '</span>';
    }).join("<br>");
    return '<article class="rec-card ev-' + c.ev + '" data-cat="' + c.key + '" data-reveal>' +
      '<div class="rec-card__head">' +
      '<p class="rec-card__cat">' + c.label + '</p>' +
      '<h3 class="rec-card__event' + (ascii ? "" : " is-jp") + '">' + K.esc(r.event) + '</h3>' +
      '<div class="rec-card__top"><span class="rec-card__mark">' + K.esc(tops[0][2] || "—") + '</span>' +
      '<span class="rec-card__holder"><small>SCHOOL RECORD</small>' + holder + '</span></div></div>' +
      '<div class="rec-rows">' + rest.map(function (row) {
        var empty = !row[1];
        return '<div class="rec-row' + (empty ? " is-empty" : "") + '">' +
          '<span class="medal medal--' + row[0] + '">' + row[0] + '</span>' +
          '<span class="rec-row__name' + (row[3] ? " is-current" : "") + '">' + nameHtml(row[1], row[3]) + '</span>' +
          '<span class="rec-row__mark">' + (row[2] ? K.esc(row[2]) : "—") + '</span></div>';
      }).join("") + '</div></article>';
  }).join("");

  /* ---------- 分類で絞り込み ---------- */
  var used = CATS.filter(function (c) { return list.some(function (r) { return r.cat === c.key; }); });
  var f = document.getElementById("f-cat");
  f.innerHTML = '<button class="chip" type="button" data-cat="all" aria-pressed="true">すべて <small>' + list.length + '</small></button>' +
    used.map(function (c) {
      var n = list.filter(function (r) { return r.cat === c.key; }).length;
      return '<button class="chip" type="button" data-cat="' + c.key + '" aria-pressed="false">' + c.label + ' <small>' + n + '</small></button>';
    }).join("");
  var cards = Array.prototype.slice.call(grid.children);
  f.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    var v = b.getAttribute("data-cat");
    f.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
    var k = 0;
    cards.forEach(function (c) {
      var ok = v === "all" || c.getAttribute("data-cat") === v;
      c.classList.toggle("is-hidden", !ok);
      c.classList.remove("is-pop");
      if (ok) { c.classList.add("is-in"); void c.offsetWidth; c.style.setProperty("--i", k++); c.classList.add("is-pop"); }
    });
  });

  K.observe(document);
})();
