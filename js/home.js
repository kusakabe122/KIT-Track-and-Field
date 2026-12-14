/* =========================================================
   トップページ
   ・HERO：スクロールに合わせて4枚の写真が切り替わる
   ・GALLERY：縦スクロールで写真が横に流れる
   ・NEXT RACE：年間予定データから次の大会を表示
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT;
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- HERO ---------- */
  var hero = document.querySelector(".hero");
  if (hero && !K.reduceMotion) {
    var slides = Array.prototype.slice.call(hero.querySelectorAll(".hero__slide"));
    var imgs = slides.map(function (s) { return s.querySelector("img"); });
    var caps = Array.prototype.slice.call(hero.querySelectorAll(".hero__caption"));
    var idx = Array.prototype.slice.call(hero.querySelectorAll(".hero__index li"));
    var fills = idx.map(function (li) { return li.querySelector(".bar i"); });
    var content = hero.querySelector(".hero__content");
    var N = slides.length;
    var END = N - 0.25;
    var current = -1;

    K.onScroll(function () {
      var r = hero.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var total = hero.offsetHeight - window.innerHeight;
      var p = clamp(-r.top / total, 0, 1);
      var s = p * END;
      var active = 0;

      for (var i = 0; i < N; i++) {
        var rev = i === 0 ? 1 : ease(clamp((s - i + 0.6) / 0.6, 0, 1));
        if (i > 0) {
          var y1 = (1 - rev) * 115, y2 = y1 - 15;
          slides[i].style.clipPath = "polygon(0 " + y1.toFixed(2) + "%, 100% " + y2.toFixed(2) + "%, 100% 100%, 0 100%)";
          if (rev > 0.5) active = i;
        }
        var local = clamp((s - (i - 0.6)) / 1.6, 0, 1);
        var scale = 1.22 - 0.17 * local;
        var shift = (1 - rev) * -8;
        imgs[i].style.transform = "translate3d(0," + shift.toFixed(2) + "%,0) scale(" + scale.toFixed(4) + ")";

        var st = i === 0 ? 0 : i - 0.3;
        var en = i === N - 1 ? END : i + 0.7;
        if (fills[i]) fills[i].style.transform = "scaleX(" + clamp((s - st) / (en - st), 0, 1).toFixed(3) + ")";
      }

      if (active !== current) {
        current = active;
        caps.forEach(function (c, k) { c.classList.toggle("is-active", k === active); });
        idx.forEach(function (li, k) { li.classList.toggle("is-active", k === active); });
      }
      if (content) content.style.transform = "translate3d(0," + (-p * 50).toFixed(1) + "px,0)";
    });
  }

  /* ---------- GALLERY（横スクロール） ---------- */
  var hs = document.querySelector(".hscroll");
  if (hs) {
    var track = hs.querySelector(".hscroll__track");
    var hbar = hs.querySelector(".hscroll__bar span");
    var items = Array.prototype.slice.call(hs.querySelectorAll(".hscroll__item"));
    var dist = 0;
    if (K.reduceMotion) {
      hs.classList.add("is-static");
    } else {
      var size = function () {
        dist = Math.max(0, track.scrollWidth - window.innerWidth);
        hs.style.height = (dist + window.innerHeight) + "px";
      };
      size();
      window.addEventListener("resize", size);
      window.addEventListener("load", size);
      K.onScroll(function () {
        var r = hs.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var total = hs.offsetHeight - window.innerHeight;
        var p = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
        track.style.transform = "translate3d(" + (-p * dist).toFixed(1) + "px,0,0)";
        if (hbar) hbar.style.transform = "scaleX(" + p.toFixed(3) + ")";
        var vw = window.innerWidth;
        items.forEach(function (it) {
          var b = it.getBoundingClientRect();
          if (b.right < -100 || b.left > vw + 100) return;
          var off = ((b.left + b.width / 2) - vw / 2) / vw;
          it.firstElementChild.style.transform = "translate3d(" + (-8 - off * 10).toFixed(2) + "%,0,0)";
        });
      });
    }
  }

  /* ---------- 部員数 ---------- */
  var M = window.KIT_MEMBERS;
  if (M) {
    document.querySelectorAll("[data-member-count]").forEach(function (el) {
      el.setAttribute("data-count", String(M.members.length));
      if (el.classList.contains("is-in")) el.textContent = M.members.length;
    });
  }

  /* ---------- NEXT RACE ---------- */
  var grid = document.getElementById("next-grid");
  var S = window.KIT_SCHEDULE;
  if (grid && S) {
    var t = K.today();
    var list = S.events.filter(function (ev) { return K.eventState(ev, t) !== "past"; })
      .sort(function (a, b) { return K.parseDate(a.start) - K.parseDate(b.start); });

    if (!list.length) {
      grid.innerHTML = '<div class="next__main" data-reveal><p class="next__label"><span class="dot"></span>SEASON FINISHED</p>' +
        '<p class="next__name">' + S.year + '年シーズンの大会はすべて終了しました。<br>次のシーズンもよろしくお願いします！</p></div>';
    } else {
      var ev = list[0];
      var f = K.formatRange(ev.start, ev.end);
      var state = K.eventState(ev, t);
      var days = K.daysBetween(t, f.start);
      var count = state === "now"
        ? '<div class="next__count"><span class="num">NOW</span><span class="pre">開催中</span></div>'
        : '<div class="next__count"><span class="pre">あと</span><span class="num" data-count="' + days + '">' + days + '</span><span class="unit">DAY' + (days === 1 ? "" : "S") + '</span></div>';
      var main = '<article class="next__main" data-reveal="left">' +
        '<p class="next__label"><span class="dot"></span>' + (state === "now" ? "ON GOING" : "NEXT RACE") + '</p>' + count +
        '<h3 class="next__name">' + K.esc(ev.name) + (ev.tentative ? ' <span class="tag tag--line">未確定</span>' : "") + '</h3>' +
        '<p class="next__meta"><span>' + K.ICON.cal + f.start.getFullYear() + '.' + f.md + '（' + f.week + '）</span>' +
        '<span>' + K.ICON.pin + K.esc(ev.place) + '</span></p>' +
        (ev.resultNews ? '<a class="btn btn--white btn--sm next__news" href="news.html?id=' + encodeURIComponent(ev.resultNews) + '">大会結果を見る ' + K.ICON.arrowLong + '</a>'
          : ev.news ? '<a class="btn btn--white btn--sm next__news" href="news.html?id=' + encodeURIComponent(ev.news) + '">出場選手・競技日程を見る ' + K.ICON.arrowLong + '</a>' : "") +
        '</article>';
      var rest = list.slice(1, 4).map(function (e2) {
        var g = K.formatRange(e2.start, e2.end);
        return '<li class="next__item"><p class="next__date"><b>' + g.md + '</b><small>' + g.weekEn + '</small></p>' +
          '<div><h3>' + K.esc(e2.name) + (e2.tentative ? ' <span class="tag tag--line">未確定</span>' : "") + '</h3><p>' + K.esc(e2.place) + '</p></div></li>';
      }).join("");
      grid.innerHTML = main + '<div data-reveal="right"><p class="next__label" style="margin-bottom:16px">UPCOMING</p>' +
        (rest ? '<ul class="next__list">' + rest + '</ul>' : '<p class="note" style="color:rgba(255,255,255,.7)">この後の予定は年間予定ページをご覧ください。</p>') + '</div>';
    }
    K.observe(grid);
  }

  /* ---------- NEWS（js/data/news.js から新しい順に5件） ---------- */
  var newsList = document.getElementById("home-news");
  var NEWS = window.KIT_NEWS;
  if (newsList && NEWS) {
    var today = K.today();
    var goIcon = K.ICON.arrow.replace("<svg ", '<svg class="go" ');
    newsList.innerHTML = NEWS.slice()
      .sort(function (a, b) { return K.parseDate(b.date) - K.parseDate(a.date); })
      .slice(0, 5)
      .map(function (n, i) {
        var d = K.parseDate(n.date);
        var age = K.daysBetween(d, today);
        var href = n.link ? n.link : "news.html?id=" + encodeURIComponent(n.id);
        href = K.safeUrl(href);
        return '<li data-reveal style="--d:' + (i * 0.08).toFixed(2) + 's"><a href="' + K.esc(href) + '">' +
          '<span class="date">' + d.getFullYear() + "." + K.pad(d.getMonth() + 1) + "." + K.pad(d.getDate()) + '</span>' +
          '<span class="meta"><span class="tag ' + (n.category === "大会結果" ? "tag--gold" : "tag--navy") + '">' + K.esc(n.category) + '</span>' +
          (age >= 0 && age <= 7 ? '<span class="tag tag--new">NEW</span>' : "") + '</span>' +
          '<span class="title">' + K.esc(n.title) + '</span>' + goIcon + '</a></li>';
      }).join("");
    K.observe(newsList);
  }

  K.refresh();
})();
