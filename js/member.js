/* =========================================================
   部員紹介：js/data/members.js から部員カードを作り、絞り込み・検索
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, D = window.KIT_MEMBERS;
  if (!D) return;

  var GROUPS = [
    { key: "sprint", label: "短距離", match: ["短距離"] },
    { key: "middle", label: "中距離", match: ["中距離"] },
    { key: "long", label: "長距離", match: ["長距離"] },
    { key: "hurdle", label: "ハードル", match: ["ハードル"] },
    { key: "jump", label: "跳躍", match: ["跳躍", "棒高跳", "走幅跳", "走高跳", "三段跳"] },
    { key: "throw", label: "投てき", match: ["投てき", "投擲", "砲丸投", "円盤投", "ハンマー投", "やり投"] },
    { key: "other", label: "その他", match: [] }
  ];
  var GRADE_EN = { 4: "SENIOR", 3: "JUNIOR", 2: "SOPHOMORE", 1: "FRESHMAN" };

  function groupOf(ev) {
    for (var i = 0; i < GROUPS.length - 1; i++) if (GROUPS[i].match.indexOf(ev) >= 0) return GROUPS[i].key;
    return "other";
  }

  var people = D.members.map(function (r, i) {
    return {
      i: i, grade: r[0], name: r[1], faculty: r[2], dept: r[3], pref: r[4], school: r[5], event: r[6], role: r[7] || "",
      group: groupOf(r[6]), text: (r[1] + r[1].replace(/\s/g, "") + r[2] + r[3] + r[4] + r[5] + r[6] + (r[7] || "")).toLowerCase()
    };
  });
  var grades = [4, 3, 2, 1].filter(function (g) { return people.some(function (p) { return p.grade === g; }); });
  var usedGroups = GROUPS.filter(function (g) { return people.some(function (p) { return p.group === g.key; }); });

  /* ---------- 人数サマリー ---------- */
  document.getElementById("roster-year").textContent = D.year;
  var roster = document.getElementById("roster");
  roster.innerHTML = '<div class="roster__cell roster__cell--total"><small>TOTAL MEMBERS</small><b class="num" data-count="' + people.length + '">0</b><span>名</span></div>' +
    grades.map(function (g) {
      var n = people.filter(function (p) { return p.grade === g; }).length;
      return '<div class="roster__cell"><small>' + GRADE_EN[g] + '</small><b class="num" data-count="' + n + '">0</b><span>' + g + '年</span></div>';
    }).join("");

  /* ---------- 絞り込みボタン ---------- */
  var fGrade = document.getElementById("f-grade");
  var fEvent = document.getElementById("f-event");
  fGrade.innerHTML = '<button class="chip" type="button" data-grade="all" aria-pressed="true">全学年</button>' +
    grades.map(function (g) { return '<button class="chip" type="button" data-grade="' + g + '" aria-pressed="false">' + g + '年</button>'; }).join("");
  fEvent.innerHTML = '<button class="chip" type="button" data-ev="all" aria-pressed="true">すべて</button>' +
    usedGroups.map(function (g) {
      var n = people.filter(function (p) { return p.group === g.key; }).length;
      return '<button class="chip" type="button" data-ev="' + g.key + '" aria-pressed="false">' + g.label + ' <small>' + n + '</small></button>';
    }).join("");

  /* ---------- カード ---------- */
  var wrap = document.getElementById("members");
  wrap.innerHTML = grades.map(function (g) {
    var list = people.filter(function (p) { return p.grade === g; });
    return '<section class="grade-group" data-grade="' + g + '">' +
      '<div class="grade-head" data-reveal><span class="grade-head__no">' + g + '年</span><span class="grade-head__en">' + GRADE_EN[g] + '</span>' +
      '<span class="grade-head__count"><span class="js-count">' + list.length + '</span>名</span></div>' +
      '<div class="m-grid">' + list.map(card).join("") + '</div></section>';
  }).join("");

  function card(p) {
    return '<article class="m-card ev-' + p.group + '" data-i="' + p.i + '" data-reveal style="--d:' + ((p.i % 4) * 0.06).toFixed(2) + 's">' +
      '<span class="m-card__bg" aria-hidden="true">' + p.grade + '</span>' +
      '<div class="m-card__top"><span class="tag m-card__event">' + K.esc(p.event) + '</span>' +
      (p.role ? '<span class="tag tag--gold">' + K.esc(p.role) + '</span>' : "") + '</div>' +
      '<h3 class="m-card__name">' + K.esc(p.name) + '</h3>' +
      '<p class="m-card__dept"><b>' + K.esc(p.faculty) + '</b>' + K.esc(p.dept) + '</p>' +
      '<p class="m-card__from">' + K.ICON.pin + '<span>' + K.esc(p.pref) + '<span style="opacity:.4;margin:0 .5em">/</span>' + K.esc(p.school) + '</span></p>' +
      '</article>';
  }

  var cards = Array.prototype.slice.call(wrap.querySelectorAll(".m-card"));
  var groupsEl = Array.prototype.slice.call(wrap.querySelectorAll(".grade-group"));
  var empty = document.getElementById("empty");
  var state = { grade: "all", ev: "all", q: "" };

  function apply() {
    var shown = 0, k = 0;
    cards.forEach(function (c) {
      var p = people[+c.getAttribute("data-i")];
      var ok = (state.grade === "all" || String(p.grade) === state.grade) &&
        (state.ev === "all" || p.group === state.ev) &&
        (!state.q || p.text.indexOf(state.q) >= 0);
      c.classList.toggle("is-hidden", !ok);
      c.classList.remove("is-pop");
      if (ok) {
        shown++;
        c.classList.add("is-in");
        void c.offsetWidth;
        c.style.setProperty("--i", Math.min(k++, 20));
        c.classList.add("is-pop");
      }
    });
    groupsEl.forEach(function (g) {
      var n = g.querySelectorAll(".m-card:not(.is-hidden)").length;
      g.hidden = n === 0;
      g.querySelector(".js-count").textContent = n;
    });
    empty.hidden = shown > 0;
  }

  function pressGroup(container, attr, value) {
    container.querySelectorAll(".chip").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute(attr) === value ? "true" : "false");
    });
  }
  fGrade.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    state.grade = b.getAttribute("data-grade"); pressGroup(fGrade, "data-grade", state.grade); apply();
  });
  fEvent.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    state.ev = b.getAttribute("data-ev"); pressGroup(fEvent, "data-ev", state.ev); apply();
  });
  document.getElementById("f-q").addEventListener("input", function (e) {
    state.q = e.target.value.trim().replace(/\s/g, "").toLowerCase(); apply();
  });

  K.observe(document);
})();
