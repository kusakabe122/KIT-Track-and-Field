/* =========================================================
   お知らせ：js/data/news.js から一覧・詳細を作る
   news.html            … 一覧
   news.html?id=○○      … 詳細
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, N = window.KIT_NEWS;
  var root = document.getElementById("news-root");
  if (!N || !root) return;

  var t = K.today();
  var ICON_IMG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8.5 8.5"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>';

  function dateText(s) { var d = K.parseDate(s); return d.getFullYear() + "." + K.pad(d.getMonth() + 1) + "." + K.pad(d.getDate()); }
  function isNew(n) { var d = K.daysBetween(K.parseDate(n.date), t); return d >= 0 && d <= 7; }
  function hrefOf(n) { return n.link ? n.link : "news.html?id=" + encodeURIComponent(n.id); }
  function catClass(c) { return c === "大会結果" ? "tag--gold" : "tag--navy"; }
  /* リンク先は http(s) とサイト内のファイルだけ許可（site.js の共通チェック） */
  var safeUrl = K.safeUrl;

  var items = N.slice().sort(function (a, b) { return K.parseDate(b.date) - K.parseDate(a.date); });
  var id = new URLSearchParams(location.search).get("id");

  if (!id) { renderList(); } else {
    var n = null;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) { n = items[i]; break; }
    if (n && !n.link) renderDetail(n, i); else renderMissing();
  }
  K.observe(root);
  K.refresh();

  /* ---------- 一覧 ---------- */
  function renderList() {
    root.innerHTML =
      '<div class="sec-head"><span class="sec-head__en">INFORMATION</span><span class="sec-head__jp">お知らせ一覧</span></div>' +
      '<ul class="news-cards">' + items.map(function (n, k) {
        var att = n.attachments || [];
        var pdfs = att.filter(function (a) { return a.type === "pdf"; }).length;
        var imgs = att.filter(function (a) { return a.type === "image"; }).length;
        var thumb = n.photos && n.photos[0] ? n.photos[0].file : "";
        return '<li data-reveal style="--d:' + Math.min(k * 0.05, 0.4).toFixed(2) + 's"><a class="news-card' + (thumb ? " news-card--photo" : "") + '" href="' + K.esc(safeUrl(hrefOf(n))) + '">' +
          (thumb ? '<span class="news-card__thumb"><img src="' + K.esc(safeUrl(thumb)) + '" alt="" loading="lazy"></span>' : "") +
          '<span class="news-card__meta"><span class="news-card__date">' + dateText(n.date) + '</span>' +
          '<span class="tag ' + catClass(n.category) + '">' + K.esc(n.category) + '</span>' +
          (isNew(n) ? '<span class="tag tag--new">NEW</span>' : "") + '</span>' +
          '<span class="news-card__title">' + K.esc(n.title) + '</span>' +
          (n.summary ? '<span class="news-card__sum">' + K.esc(n.summary) + '</span>' : "") +
          ((pdfs || imgs) ? '<span class="news-card__att">' + (pdfs ? '<span>' + K.ICON.pdf + 'PDF ' + pdfs + '</span>' : "") + (imgs ? '<span>' + ICON_IMG + '画像 ' + imgs + '</span>' : "") + '</span>' : "") +
          '<span class="news-card__go">' + K.ICON.arrow + '</span></a></li>';
      }).join("") + '</ul>';
  }

  function renderMissing() {
    root.innerHTML = '<div class="empty"><p>お探しのお知らせが見つかりませんでした。</p><p style="margin-top:20px"><a class="btn btn--sm" href="news.html">お知らせ一覧へ ' + K.ICON.arrowLong + '</a></p></div>';
  }

  /* ---------- 詳細 ---------- */
  function renderDetail(n, idx) {
    document.title = n.title + "｜金沢工業大学陸上競技部";
    var crumb = document.querySelector(".crumb span:last-child");
    if (crumb) crumb.textContent = "NEWS / " + dateText(n.date);

    var entries = (n.entries || []).map(function (r) {
      return { sex: r[0], event: r[1], round: r[2], heat: r[3], name: r[4], grade: r[5], seed: r[6], result: r[7] || "", rank: r[8] || "" };
    });
    var hasResult = entries.some(function (e) { return e.result || e.rank; });

    var html = '<article class="news-article">';
    html += '<header class="news-article__head" data-reveal>' +
      '<p class="news-card__meta"><span class="news-card__date">' + dateText(n.date) + '</span><span class="tag ' + catClass(n.category) + '">' + K.esc(n.category) + '</span>' +
      (isNew(n) ? '<span class="tag tag--new">NEW</span>' : "") + '</p>' +
      '<h2 class="news-article__title">' + K.esc(n.title) + '</h2></header>';

    if (n.meet) {
      html += '<dl class="meet-box" data-reveal>' +
        '<div><dt>大会</dt><dd>' + K.esc(n.meet.name) + '</dd></div>' +
        (n.meet.date ? '<div><dt>日程</dt><dd>' + K.ICON.cal + K.esc(n.meet.date) + '</dd></div>' : "") +
        (n.meet.place ? '<div><dt>会場</dt><dd>' + K.ICON.pin + K.esc(n.meet.place) + '</dd></div>' : "") + '</dl>';
    }

    if (n.body && n.body.length) {
      html += '<div class="news-article__body" data-reveal>' + n.body.map(function (p) { return "<p>" + K.esc(p) + "</p>"; }).join("") + '</div>';
    }

    /* 写真（タップで拡大） */
    if (n.photos && n.photos.length) {
      html += '<div class="news-photos" data-reveal>' + n.photos.map(function (ph) {
        var f = K.esc(safeUrl(ph.file)), cap = K.esc(ph.caption || "");
        return '<figure class="news-photo"><button class="news-photo__btn" type="button" data-img="' + f + '" data-label="' + cap + '" aria-label="写真を拡大：' + cap + '">' +
          '<img src="' + f + '" alt="' + cap + '" loading="lazy"></button>' + (cap ? '<figcaption>' + cap + '</figcaption>' : "") + '</figure>';
      }).join("") + '</div>';
    }

    /* 駅伝（区間記録） */
    if (n.ekiden && n.ekiden.legs && n.ekiden.legs.length) {
      var ek = n.ekiden;
      html += '<div class="entry-stats entry-stats--3" data-reveal>' +
        (ek.rank ? stat("RANK", ek.rank, "位", (ek.division ? ek.division + " " : "") + "総合順位") : "") +
        (ek.total ? '<div class="entry-stat"><small>TIME</small><b class="num">' + K.esc(ek.total) + '</b><em>総合記録</em></div>' : "") +
        stat("LEGS", ek.legs.length, "区間", ek.distance ? "全" + ek.distance : "区間数") + '</div>';
      html += '<section class="news-sec" id="ekiden"><div class="news-sec__head" data-reveal><h3><span class="en">RELAY</span>' + K.esc(ek.title || "区間記録") + '</h3></div>' +
        '<ol class="legs">' + ek.legs.map(function (l) {
          return '<li class="leg" data-reveal>' +
            '<span class="leg__no"><b>' + K.esc(l[0]) + '</b>区</span>' +
            '<span class="leg__body"><span class="leg__dist">' + K.esc(l[1]) + '</span>' +
            '<span class="leg__name">' + K.esc(l[2]) + (l[3] ? '<small>(' + K.esc(l[3]) + ')</small>' : "") + '</span></span>' +
            '<span class="leg__time"><small>区間</small><b>' + K.esc(l[4]) + '</b>' + (l[5] ? '<i>' + K.esc(l[5]) + '位</i>' : "") + '</span>' +
            '<span class="leg__split"><small>通過</small><b>' + K.esc(l[6]) + '</b>' + (l[7] ? '<i>' + K.esc(l[7]) + '位</i>' : "") + '</span></li>';
        }).join("") + '</ol>' +
        (ek.note ? '<p class="note" style="margin-top:16px">' + K.esc(ek.note) + '</p>' : "") + '</section>';
    }

    /* 出場人数のまとめ */
    if (entries.length) {
      var people = function (sex) {
        var s = {}; entries.forEach(function (e) { if (e.sex === sex && !/R$/.test(e.event)) s[e.name] = 1; }); return Object.keys(s).length;
      };
      var relays = entries.filter(function (e) { return /R$/.test(e.event); }).length;
      var evCount = {}; entries.forEach(function (e) { evCount[e.sex + e.event] = 1; });
      if (hasResult) {
        var ranks = entries.map(function (e) { return parseInt(e.rank, 10); }).filter(function (r) { return !isNaN(r); });
        var winners = {}; entries.forEach(function (e) { var r = parseInt(e.rank, 10); if (r >= 1 && r <= 8) winners[e.name] = 1; });
        html += '<div class="entry-stats entry-stats--3" data-reveal>' +
          stat("PRIZE", Object.keys(winners).length, "名", "入賞者（8位以内）") +
          (ranks.length ? stat("BEST", Math.min.apply(null, ranks), "位", "最高順位") : "") +
          stat("EVENTS", Object.keys(evCount).length, "種目", "入賞種目") + '</div>';
      } else {
        html += '<div class="entry-stats" data-reveal>' +
          stat("MEN", people("男子"), "名", "男子 出場選手") +
          stat("WOMEN", people("女子"), "名", "女子 出場選手") +
          stat("EVENTS", Object.keys(evCount).length, "種目", "出場種目数") +
          (relays ? stat("RELAY", relays, "チーム", "リレー") : "") + '</div>';
      }
    }

    /* 競技日程 */
    if (n.timetable && n.timetable.length) {
      var days = [];
      n.timetable.forEach(function (r) { if (days.indexOf(r[0]) < 0) days.push(r[0]); });
      var dayLabels = n.timetableDays || [];
      html += '<section class="news-sec" id="timetable"><div class="news-sec__head" data-reveal><h3><span class="en">TIMETABLE</span>競技日程（金工大出場種目）</h3></div>' +
        '<div class="day-tabs" role="tablist">' + days.map(function (d, k) {
          return '<button class="chip' + (k === 0 ? " is-active" : "") + '" type="button" role="tab" aria-selected="' + (k === 0) + '" data-day="' + d + '">' + d + '日目' + (dayLabels[k] ? ' <small>' + K.esc(dayLabels[k]) + '</small>' : "") + '</button>';
        }).join("") + '</div>' +
        days.map(function (d, k) {
          return '<ol class="tt" data-day="' + d + '"' + (k === 0 ? "" : " hidden") + '>' + n.timetable.filter(function (r) { return r[0] === d; }).map(ttRow).join("") + '</ol>';
        }).join("") + '</section>';
    }

    /* 出場選手・結果 */
    if (entries.length) {
      var groups = [];
      entries.forEach(function (e) {
        var key = e.sex + "|" + e.event + "|" + e.round;
        var g = groups.filter(function (x) { return x.key === key; })[0];
        if (!g) { g = { key: key, sex: e.sex, event: e.event, round: e.round, list: [] }; groups.push(g); }
        g.list.push(e);
      });
      var bothSex = entries.some(function (e) { return e.sex === "男子"; }) && entries.some(function (e) { return e.sex === "女子"; });
      html += '<section class="news-sec" id="entries"><div class="news-sec__head" data-reveal><h3><span class="en">' + (hasResult ? "RESULTS" : "ENTRIES") + '</span>' + K.esc(n.entriesTitle || (hasResult ? "金工大の結果" : "金工大の出場選手")) + '</h3></div>' +
        (bothSex ? '<div class="toolbar__scroll sex-tabs" role="group" aria-label="種別で絞り込み">' +
        '<button class="chip" type="button" data-sex="all" aria-pressed="true">すべて</button>' +
        '<button class="chip" type="button" data-sex="男子" aria-pressed="false">男子</button>' +
        '<button class="chip" type="button" data-sex="女子" aria-pressed="false">女子</button></div>' : "") +
        '<div class="entry-grid">' + groups.map(function (g) {
          return '<div class="entry-card" data-sex="' + K.esc(g.sex) + '" data-reveal>' +
            '<p class="entry-card__head"><span class="tag ' + (g.sex === "女子" ? "tag--women" : "tag--navy") + '">' + K.esc(g.sex) + '</span>' +
            '<b>' + K.esc(g.event) + '</b><span class="entry-card__round">' + K.esc(g.round) + '</span></p>' +
            '<div class="entry-rows">' + g.list.map(function (e) {
              var relay = /R$/.test(g.event);
              return '<div class="entry-row">' +
                '<span class="entry-row__heat">' + (e.heat ? K.esc(e.heat) + (/^\d+$/.test(e.heat) ? "組" : "") : "") + '</span>' +
                '<span class="entry-row__name">' + K.esc(e.name) + (e.grade ? '<small>(' + K.esc(e.grade) + ')</small>' : "") + '</span>' +
                (hasResult
                  ? '<span class="entry-row__res">' + (e.rank ? '<span class="medal medal--wide' + (/^[123]$/.test(e.rank) ? " medal--" + e.rank : "") + '">' + K.esc(e.rank) + (/^\d+$/.test(e.rank) ? "位" : "") + '</span>' : "") + '<b>' + K.esc(e.result || "—") + '</b></span>'
                  : '<span class="entry-row__seed">' + (e.seed ? '<small>申告</small>' + K.esc(e.seed) : (relay ? "" : "—")) + '</span>') +
                '</div>';
            }).join("") + '</div></div>';
        }).join("") + '</div>' +
        (n.entriesNote ? '<p class="note" style="margin-top:16px">' + K.esc(n.entriesNote) + '</p>' : "") + '</section>';
    }

    /* 添付ファイル */
    if (n.attachments && n.attachments.length) {
      html += '<section class="news-sec" id="files"><div class="news-sec__head" data-reveal><h3><span class="en">FILES</span>添付ファイル</h3></div><div class="att-grid">' +
        n.attachments.map(function (a) {
          var f = K.esc(safeUrl(a.file));
          if (a.type === "image") {
            return '<button class="att att--img" type="button" data-img="' + f + '" data-label="' + K.esc(a.label) + '" data-reveal>' +
              '<span class="att__thumb"><img src="' + f + '" alt="" loading="lazy"></span>' +
              '<span class="att__body"><span class="att__type">' + ICON_IMG + 'IMAGE</span><span class="att__label">' + K.esc(a.label) + '</span><span class="att__hint">タップで拡大表示</span></span></button>';
          }
          return '<a class="att att--pdf" href="' + f + '" target="_blank" rel="noopener" data-reveal>' +
            '<span class="att__icon">' + K.ICON.pdf + '</span>' +
            '<span class="att__body"><span class="att__type">PDF</span><span class="att__label">' + K.esc(a.label) + '</span><span class="att__hint">新しいタブで開く</span></span></a>';
        }).join("") + '</div></section>';
    }

    /* 関連リンク・前後のお知らせ */
    var detailItems = items.filter(function (x) { return !x.link; });
    var pos = detailItems.indexOf(n);
    var newer = detailItems[pos - 1], older = detailItems[pos + 1];
    html += '<footer class="news-article__foot">' +
      ((n.links && n.links.length) ? '<div class="news-links">' + n.links.map(function (l) {
        return '<a class="btn btn--sm btn--ghost-navy" href="' + K.esc(safeUrl(l.url)) + '">' + K.esc(l.label) + ' ' + K.ICON.arrowLong + '</a>';
      }).join("") + '</div>' : "") +
      '<nav class="news-pager" aria-label="前後のお知らせ">' +
      (older ? '<a href="news.html?id=' + encodeURIComponent(older.id) + '"><small>前のお知らせ</small>' + K.esc(older.title) + '</a>' : '<span></span>') +
      '<a class="news-pager__list" href="news.html">' + ICON_BACK + 'お知らせ一覧</a>' +
      (newer ? '<a href="news.html?id=' + encodeURIComponent(newer.id) + '" class="is-next"><small>次のお知らせ</small>' + K.esc(newer.title) + '</a>' : '<span></span>') +
      '</nav></footer>';

    html += '</article>';
    root.innerHTML = html;

    /* 日程タブ */
    root.querySelectorAll(".day-tabs .chip").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = b.getAttribute("data-day");
        root.querySelectorAll(".day-tabs .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); c.setAttribute("aria-selected", c === b ? "true" : "false"); });
        root.querySelectorAll(".tt").forEach(function (o) { o.hidden = o.getAttribute("data-day") !== d; o.querySelectorAll("[data-reveal]").forEach(function (x) { x.classList.add("is-in"); }); });
      });
    });

    /* 男女の絞り込み */
    var sexTabs = root.querySelector(".sex-tabs");
    if (sexTabs) sexTabs.addEventListener("click", function (ev) {
      var b = ev.target.closest(".chip"); if (!b) return;
      var v = b.getAttribute("data-sex");
      sexTabs.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      root.querySelectorAll(".entry-card").forEach(function (c) { c.hidden = !(v === "all" || c.getAttribute("data-sex") === v); c.classList.add("is-in"); });
    });

    /* 画像の拡大表示 */
    root.querySelectorAll(".att--img, .news-photo__btn").forEach(function (b) {
      b.addEventListener("click", function () { openViewer(b.getAttribute("data-img"), b.getAttribute("data-label")); });
    });

    function stat(en, num, unit, jp) {
      return '<div class="entry-stat"><small>' + en + '</small><b class="num" data-count="' + num + '">' + num + '</b><span>' + unit + '</span><em>' + jp + '</em></div>';
    }

    function ttRow(r) {
      var sex = r[2], ev = r[3], round = r[4];
      var list = entries.filter(function (e) { return e.sex === sex && e.event === ev && e.round === round; });
      var people;
      if (list.length) {
        people = list.map(function (e) {
          return '<span class="tt__p">' + (e.heat ? '<i>' + K.esc(e.heat) + (/^\d+$/.test(e.heat) ? "組" : "") + '</i>' : "") + K.esc(e.name) + '</span>';
        }).join("");
      } else {
        people = '<span class="tt__note">予選を通過した選手が出場</span>';
      }
      return '<li class="tt__row" data-reveal>' +
        '<span class="tt__time num">' + K.esc(r[1]) + '</span>' +
        '<span class="tt__ev"><span class="tag ' + (sex === "女子" ? "tag--women" : "tag--navy") + '">' + K.esc(sex) + '</span><b>' + K.esc(ev) + '</b><span>' + K.esc(round) + '</span></span>' +
        '<span class="tt__people">' + people + '</span></li>';
    }
  }

  /* ---------- 画像ビューア ---------- */
  var viewer;
  function openViewer(src, label) {
    if (!viewer) {
      viewer = document.createElement("dialog");
      viewer.className = "viewer";
      viewer.innerHTML = '<div class="viewer__bar"><p class="viewer__label"></p><a class="viewer__open" target="_blank" rel="noopener">新しいタブで開く</a>' +
        '<button class="viewer__close" type="button" aria-label="閉じる"><span></span><span></span></button></div><div class="viewer__scroll"><img alt=""></div>';
      document.body.appendChild(viewer);
      viewer.querySelector(".viewer__close").addEventListener("click", function () { viewer.close(); });
      viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
    }
    viewer.querySelector(".viewer__label").textContent = label || "";
    viewer.querySelector(".viewer__open").href = src;
    var img = viewer.querySelector("img");
    img.src = src; img.alt = label || "";
    if (typeof viewer.showModal === "function") viewer.showModal(); else viewer.setAttribute("open", "");
  }
})();
