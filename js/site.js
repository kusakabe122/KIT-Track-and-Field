/* =========================================================
   金沢工業大学 陸上競技部  共通スクリプト
   ・ヘッダーの表示切替 / スクロール進捗バー / メニュー
   ・スクロール連動アニメーション（出現・パララックス・マーキー）
   ・日付などの共通関数（各ページのスクリプトから KIT.* で利用）
   ========================================================= */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 共通関数 ---------- */
  var WEEK_JP = ["日", "月", "火", "水", "木", "金", "土"];
  var WEEK_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  var MONTH_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  function parseDate(s) {
    var p = String(s).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function today() {
    // ?today=2026-10-10 で日付を変えて表示確認できます
    var q = new URLSearchParams(location.search).get("today");
    var d = q ? parseDate(q) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function daysBetween(a, b) {
    return Math.round((b - a) / 86400000);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* データに書かれたリンクの安全チェック
     許可：https:// http:// と、サイト内のファイル（例 file/○○.pdf, result.html）
     それ以外（javascript: など）は "#" にして無効化する
     ※ブラウザはURL中の空白・改行を無視するので、それらを取り除いてから判定する */
  function safeUrl(u) {
    var s = String(u == null ? "" : u).replace(/[\u0000- \u007f-\u009f]/g, "");
    if (!s) return "#";
    if (/^\/\//.test(s)) return "#";
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:/i.test(s)) return "#";
    return String(u).trim();
  }

  /* 日付の範囲を「10.15 – 10.19」「木 – 月」のように整形 */
  function formatRange(start, end) {
    var s = parseDate(start), e = parseDate(end || start);
    var same = +s === +e;
    var day = same ? s.getMonth() + 1 + "." + pad(s.getDate())
      : s.getMonth() === e.getMonth()
        ? s.getMonth() + 1 + "." + pad(s.getDate()) + "–" + pad(e.getDate())
        : s.getMonth() + 1 + "." + pad(s.getDate()) + "–" + (e.getMonth() + 1) + "." + pad(e.getDate());
    var dayOnly = same ? String(s.getDate()) : s.getMonth() === e.getMonth() ? s.getDate() + "–" + e.getDate() : s.getDate() + "–" + (e.getMonth() + 1) + "/" + e.getDate();
    var week = same ? WEEK_JP[s.getDay()] : WEEK_JP[s.getDay()] + "–" + WEEK_JP[e.getDay()];
    var weekEn = same ? WEEK_EN[s.getDay()] : WEEK_EN[s.getDay()] + "–" + WEEK_EN[e.getDay()];
    return { md: day, d: dayOnly, week: week, weekEn: weekEn, start: s, end: e };
  }

  /* 大会の状態：past / now / upcoming */
  function eventState(ev, t) {
    var s = parseDate(ev.start), e = parseDate(ev.end || ev.start);
    if (t > e) return "past";
    if (t >= s) return "now";
    return "upcoming";
  }

  var ICON = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    arrowLong: '<svg class="arrow" viewBox="0 0 22 10" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M0 5h20M16 1l4 4-4 4"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5L14 3z"/><path d="M14 3v4.5h4.5M9 13h6M9 16.5h6"/></svg>',
    school: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11.5V16c0 1.4 2.2 3 5 3s5-1.6 5-3v-4.5"/></svg>'
  };

  /* ---------- スクロール処理の登録（rAFでまとめて実行） ---------- */
  var scrollFns = [];
  var ticking = false;
  function onScroll(fn) { scrollFns.push(fn); fn(); }
  function runScroll() {
    ticking = false;
    for (var i = 0; i < scrollFns.length; i++) scrollFns[i]();
  }
  function requestTick() {
    if (!ticking) { ticking = true; requestAnimationFrame(runScroll); }
  }
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick);

  window.KIT = {
    reduceMotion: reduceMotion,
    parseDate: parseDate, today: today, daysBetween: daysBetween, esc: esc, pad: pad, safeUrl: safeUrl,
    formatRange: formatRange, eventState: eventState,
    WEEK_JP: WEEK_JP, WEEK_EN: WEEK_EN, MONTH_EN: MONTH_EN, ICON: ICON,
    onScroll: onScroll, refresh: requestTick,
    observe: function (root) { observeAll(root); }
  };

  /* ---------- ヘッダー ---------- */
  var header = document.querySelector(".site-header");
  var clearArea = document.querySelector("[data-header-clear]");
  var bar = document.querySelector(".progress span");
  var toTop = document.querySelector(".to-top");
  var ring = toTop && toTop.querySelector(".ring .bar");

  onScroll(function () {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, y / max) : 0;
    if (bar) bar.style.transform = "scaleX(" + p + ")";
    if (header) {
      var clear = document.body.classList.contains("menu-open") ||
        (!!clearArea && clearArea.getBoundingClientRect().bottom > header.offsetHeight + 1);
      header.classList.toggle("is-clear", !!clear);
    }
    if (toTop) {
      toTop.classList.toggle("is-show", y > window.innerHeight * 0.8);
      if (ring) ring.style.strokeDashoffset = String(160 - 160 * p);
    }
  });
  if (toTop) toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  /* ---------- メニュー ---------- */
  var menuBtn = document.querySelector(".menu-btn");
  var drawer = document.getElementById("drawer");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.querySelector(".menu-btn__label").textContent = open ? "CLOSE" : "MENU";
    }
    if (drawer) drawer.setAttribute("aria-hidden", open ? "false" : "true");
    if (header) header.classList.toggle("is-clear", open);
    requestTick();
  }
  if (menuBtn) menuBtn.addEventListener("click", function () {
    setMenu(!document.body.classList.contains("menu-open"));
  });
  if (drawer) drawer.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) setMenu(false);
  });
  window.matchMedia("(min-width: 1200px)").addEventListener("change", function (m) { if (m.matches) setMenu(false); });

  /* ---------- 1文字ずつ分割 ---------- */
  document.querySelectorAll("[data-split]").forEach(function (el) {
    var text = el.textContent;
    el.setAttribute("aria-label", text.trim());
    el.innerHTML = "";
    Array.prototype.forEach.call(text, function (ch, i) {
      var outer = document.createElement("span");
      outer.className = "char";
      outer.setAttribute("aria-hidden", "true");
      var inner = document.createElement("span");
      inner.textContent = ch === " " ? " " : ch;
      inner.style.setProperty("--i", i);
      outer.appendChild(inner);
      el.appendChild(outer);
    });
  });

  /* ---------- 子要素を順番に表示 ---------- */
  document.querySelectorAll("[data-stagger]").forEach(function (wrap) {
    var step = parseFloat(wrap.getAttribute("data-stagger")) || 0.08;
    Array.prototype.forEach.call(wrap.children, function (c, i) {
      if (!c.hasAttribute("data-reveal")) c.setAttribute("data-reveal", "");
      c.style.setProperty("--d", (i * step).toFixed(2) + "s");
    });
  });

  /* ---------- 画面に入ったら表示 ---------- */
  // 監視対象 → 表示する要素のリスト（クリップで隠した要素は親要素で監視する）
  var watch = new Map();
  function show(el) {
    el.classList.add("is-in");
    if (el.hasAttribute("data-count")) countUp(el);
  }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      (watch.get(en.target) || []).forEach(show);
      watch.delete(en.target);
      io.unobserve(en.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }) : null;

  function observeAll(root) {
    (root || document).querySelectorAll("[data-reveal]:not(.is-in), [data-split]:not(.is-in), [data-count]:not(.is-in)").forEach(function (el) {
      if (!io || reduceMotion) { show(el); return; }
      var target = el.getAttribute("data-reveal") === "mask" ? el.parentElement : el;
      var list = watch.get(target);
      if (!list) { list = []; watch.set(target, list); }
      if (list.indexOf(el) < 0) list.push(el);
      io.observe(target);
    });
  }

  /* ---------- 数字のカウントアップ ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = (el.getAttribute("data-count").split(".")[1] || "").length;
    if (isNaN(target)) return;
    if (reduceMotion) { el.textContent = target.toFixed(dec); return; }
    var t0 = null, dur = 1600;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 4);
      el.textContent = (target * e).toFixed(dec);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- パララックス ---------- */
  var plx = Array.prototype.slice.call(document.querySelectorAll("[data-parallax]"));
  if (plx.length && !reduceMotion) {
    onScroll(function () {
      var vh = window.innerHeight;
      plx.forEach(function (el) {
        var box = (el.parentElement || el).getBoundingClientRect();
        if (box.bottom < -200 || box.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute("data-parallax")) || 0.15;
        var offset = (box.top + box.height / 2 - vh / 2) * -speed;
        el.style.transform = "translate3d(0," + offset.toFixed(1) + "px,0)";
      });
    });
  }

  /* ---------- マーキー（スクロール量に合わせて横に流れる） ---------- */
  var rows = Array.prototype.slice.call(document.querySelectorAll("[data-marquee]"));
  if (rows.length) {
    var widths = [];
    var measure = function () { widths = rows.map(function (r) { return r.firstElementChild.getBoundingClientRect().width; }); };
    measure();
    window.addEventListener("resize", measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); requestTick(); });
    var auto = 0, last = performance.now();
    var drawMarquee = function () {
      var y = window.scrollY;
      rows.forEach(function (r, i) {
        var dir = parseFloat(r.getAttribute("data-marquee")) || 1;
        var w = widths[i] || 1;
        var raw = (y * 0.45 + auto) * dir;
        var off = ((raw % w) + w) % w;
        r.style.transform = "translate3d(" + (-off).toFixed(1) + "px,0,0)";
      });
    };
    onScroll(drawMarquee);
    if (!reduceMotion) {
      (function loop(now) {
        auto += (now - last) * 0.03;
        last = now;
        drawMarquee();
        requestAnimationFrame(loop);
      })(last);
    }
  }

  /* ---------- 今日の年をフッターに ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- カウンター画像が読めない時は隠す ---------- */
  document.querySelectorAll(".counter img").forEach(function (img) {
    img.addEventListener("error", function () { img.closest(".counter").hidden = true; });
  });

  document.addEventListener("DOMContentLoaded", function () { observeAll(); requestTick(); });
  if (document.readyState !== "loading") { observeAll(); }
  window.addEventListener("load", requestTick);
})();
