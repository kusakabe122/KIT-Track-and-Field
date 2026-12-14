/* =========================================================
   年間予定：js/data/schedule.js からタイムラインを作る
   ・今日の日付で「終了 / 開催中 / NEXT / あと○日」を自動表示
   ・スクロールに合わせてタイムラインの線が伸びる
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, S = window.KIT_SCHEDULE;
  if (!S) return;
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  var t = K.today();
  var events = S.events.slice().sort(function (a, b) { return K.parseDate(a.start) - K.parseDate(b.start); });
  var nextIdx = -1;
  events.forEach(function (ev, i) {
    ev._state = K.eventState(ev, t);
    if (nextIdx < 0 && ev._state === "upcoming") nextIdx = i;
  });

  /* ---------- シーズン概要 ---------- */
  var first = K.parseDate(events[0].start), last = K.parseDate(events[events.length - 1].end || events[events.length - 1].start);
  var prog = clamp((t - first) / (last - first), 0, 1);
  var done = events.filter(function (e) { return e._state === "past"; }).length;
  var months = [];
  events.forEach(function (e) { var m = K.parseDate(e.start).getMonth(); if (months.indexOf(m) < 0) months.push(m); });
  var season = document.getElementById("season");
  // 日程が決まっていない大会（tentative）があるときだけ「暫定版」の案内を出す
  var tentativeCount = events.filter(function (e) { return e.tentative && e._state !== "past"; }).length;
  season.innerHTML =
    '<div><p class="season__title"><small>SEASON PROGRESS</small>' + S.year + ' SEASON</p>' +
    '<div class="season__track"><i></i><span class="season__runner"></span></div>' +
    '<div class="season__months">' + months.map(function (m) { return "<span>" + K.MONTH_EN[m] + "</span>"; }).join("") + '</div>' +
    (tentativeCount
      ? '<p class="season__notice"><b>暫定版</b>「未確定」の印がある ' + tentativeCount + ' 大会は、日程・会場が変わる可能性があります。正式に決まりしだい更新します。</p>'
      : "") +
    '</div>' +
    '<div class="season__stats">' +
    '<div class="season__stat"><b class="num" data-count="' + events.length + '">0</b><span>全大会</span></div>' +
    '<div class="season__stat"><b class="num" data-count="' + done + '">0</b><span>終了</span></div>' +
    '<div class="season__stat"><b class="num" data-count="' + (events.length - done) + '">0</b><span>これから</span></div></div>';
  var setProgress = function () {
    season.querySelector(".season__track i").style.width = (prog * 100).toFixed(1) + "%";
    season.querySelector(".season__runner").style.left = (prog * 100).toFixed(1) + "%";
  };
  setTimeout(setProgress, 400);

  /* ---------- タイムライン ---------- */
  var tl = document.getElementById("timeline");
  var byMonth = {};
  events.forEach(function (ev, i) {
    ev._i = i;
    var m = K.parseDate(ev.start).getMonth();
    (byMonth[m] = byMonth[m] || []).push(ev);
  });

  var html = months.map(function (m) {
    var list = byMonth[m];
    var past = list.every(function (e) { return e._state === "past"; });
    return '<section class="tl-month' + (past ? " is-past" : "") + '" data-month="' + m + '">' +
      '<div class="tl-month__head" data-reveal><p class="tl-month__no num">' + K.pad(m + 1) + '</p><p class="tl-month__en">' + K.MONTH_EN[m] + '</p></div>' +
      '<div class="tl-events">' + list.map(item).join("") + '</div></section>';
  }).join("");
  tl.insertAdjacentHTML("beforeend", html);

  function item(ev) {
    var f = K.formatRange(ev.start, ev.end);
    var cls = "tl-event", badge;
    if (ev._state === "past") { cls += " is-past"; badge = '<span class="status status--done">終了</span>'; }
    else if (ev._state === "now") { cls += " is-now"; badge = '<span class="status status--now">開催中</span>'; }
    else {
      var d = K.daysBetween(t, f.start);
      if (ev._i === nextIdx) { cls += " is-next"; badge = '<span class="status status--next">NEXT · あと' + d + '日</span>'; }
      else badge = '<span class="status status--soon">あと' + d + '日</span>';
    }
    return '<article class="' + cls + '" data-state="' + (ev._state === "past" ? "past" : "upcoming") + '" data-reveal="right">' +
      '<p class="tl-event__date"><b>' + f.d + '</b><small>' + f.weekEn + '</small></p>' +
      '<div><h3 class="tl-event__name">' + K.esc(ev.name) + (ev.tentative ? ' <span class="tag tag--line">未確定</span>' : "") + '</h3>' +
      '<p class="tl-event__place">' + K.ICON.pin + K.esc(ev.place) + '</p>' +
      (ev.resultNews ? '<a class="tl-event__news" href="news.html?id=' + encodeURIComponent(ev.resultNews) + '">大会結果を見る' + K.ICON.arrow + '</a>'
        : ev.news ? '<a class="tl-event__news" href="news.html?id=' + encodeURIComponent(ev.news) + '">出場選手・競技日程を見る' + K.ICON.arrow + '</a>' : "") + '</div>' +
      '<div class="tl-event__status">' + badge + '</div></article>';
  }

  /* ---------- 絞り込み ---------- */
  var fState = document.getElementById("f-state");
  fState.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    var v = b.getAttribute("data-state");
    fState.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
    tl.querySelectorAll(".tl-event").forEach(function (el) {
      el.hidden = !(v === "all" || el.getAttribute("data-state") === v);
      if (!el.hidden) el.classList.add("is-in");
    });
    tl.querySelectorAll(".tl-month").forEach(function (m) {
      m.hidden = !m.querySelector(".tl-event:not([hidden])");
      m.querySelector(".tl-month__head").classList.add("is-in");
    });
    K.refresh();
  });

  /* ---------- スクロールで線が伸びる ---------- */
  var fill = tl.querySelector(".timeline__fill");
  var dot = tl.querySelector(".timeline__dot");
  K.onScroll(function () {
    var r = tl.getBoundingClientRect();
    var p = clamp((window.innerHeight * 0.55 - r.top) / r.height, 0, 1);
    fill.style.transform = "scaleY(" + p.toFixed(4) + ")";
    dot.style.top = (p * 100).toFixed(2) + "%";
  });

  K.observe(document);

  /* 次の大会が見えるように、少しだけスクロール位置を案内（ページ内リンク #next） */
  if (location.hash === "#next") {
    var n = tl.querySelector(".is-next");
    if (n) setTimeout(function () { n.scrollIntoView({ block: "center" }); }, 300);
  }
})();
