/* =========================================================
   大会カウントダウンのポップアップ（全ページ共通）
   js/data/schedule.js で countdown: "インカレ" を付けた大会が対象です。
   ・最初に開いたページで「インカレまで残り○日！」のポップアップを表示
     （閉じたら、そのアクセス中は他のページで自動表示しません）
   ・閉じた後は画面左下の小さなボタンから、いつでももう一度開けます
   ・大会が終わると自動で表示されなくなります
   ========================================================= */
(function () {
  "use strict";
  var K = window.KIT, S = window.KIT_SCHEDULE;
  if (!K || !S) return;

  var t = K.today();
  var ev = S.events
    .filter(function (e) { return e.countdown && !e.resultNews && K.eventState(e, t) !== "past"; })
    .sort(function (a, b) { return K.parseDate(a.start) - K.parseDate(b.start); })[0];
  if (!ev) return;

  var f = K.formatRange(ev.start, ev.end);
  var state = K.eventState(ev, t);
  var days = K.daysBetween(t, f.start);
  var label = K.esc(ev.countdown);
  var KEY = "kit-countdown-seen";

  function stored() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }
  function store() { try { sessionStorage.setItem(KEY, ev.start); } catch (e) { /* 保存できなくても動作はする */ } }

  /* 日付表示：2026.10.24（土）– 25（日） */
  var dateText = f.start.getFullYear() + "." + (f.start.getMonth() + 1) + "." + K.pad(f.start.getDate()) + "（" + K.WEEK_JP[f.start.getDay()] + "）";
  if (+f.end !== +f.start) dateText += " – " + (f.end.getMonth() !== f.start.getMonth() ? (f.end.getMonth() + 1) + "." : "") + K.pad(f.end.getDate()) + "（" + K.WEEK_JP[f.end.getDay()] + "）";

  var big, pill;
  if (state === "now") {
    big = '<p class="cd__lead">' + label + '</p><p class="cd__big"><b class="cd__now">NOW</b><span>開催中！</span></p>';
    pill = label + ' <b>開催中</b>';
  } else if (days === 1) {
    big = '<p class="cd__lead">' + label + 'まで</p><p class="cd__big"><span>いよいよ</span><b class="cd__now">明日</b><span>！</span></p>';
    pill = label + 'まで <b>あと1</b>日';
  } else {
    big = '<p class="cd__lead">' + label + 'まで</p><p class="cd__big"><span>残り</span><b class="cd__num num">' + days + '</b><span>日！</span></p>';
    pill = label + 'まで <b class="num">' + days + '</b>日';
  }

  /* ---------- ポップアップ本体 ---------- */
  var dlg = document.createElement("dialog");
  dlg.className = "cd";
  dlg.setAttribute("aria-label", ev.countdown + "までのカウントダウン");
  dlg.innerHTML =
    '<div class="cd__card">' +
    '<button class="cd__close" type="button" aria-label="閉じる"><span></span><span></span></button>' +
    '<p class="cd__label"><span class="cd__dot"></span>COUNTDOWN</p>' + big +
    '<p class="cd__name">' + K.esc(ev.name) + '</p>' +
    '<ul class="cd__meta"><li>' + K.ICON.cal + dateText + '</li><li>' + K.ICON.pin + K.esc(ev.place) + '</li></ul>' +
    '<p class="cd__cheer"><span class="nb">KIT陸上部への応援、</span><span class="nb">よろしくお願いします！</span></p>' +
    '<div class="cd__btns">' +
    (ev.news
      ? '<a class="btn btn--white btn--sm" href="news.html?id=' + encodeURIComponent(ev.news) + '">出場選手・競技日程 ' + K.ICON.arrowLong + '</a>'
      : '<a class="btn btn--white btn--sm" href="schedule.html">年間予定を見る ' + K.ICON.arrowLong + '</a>') +
    '<button class="cd__later" type="button">閉じる</button></div>' +
    '</div>';
  document.body.appendChild(dlg);

  /* ---------- 閉じた後に残る小さなボタン ---------- */
  var chip = document.createElement("button");
  chip.type = "button";
  chip.className = "cd-pill";
  chip.innerHTML = '<span class="cd__dot"></span><span>' + pill + '</span>';
  chip.setAttribute("aria-label", ev.countdown + "までのカウントダウンを開く");
  document.body.appendChild(chip);

  var numEl = dlg.querySelector(".cd__num");
  function animateNum() {
    if (!numEl || K.reduceMotion) return;
    var from = days + 30, t0 = null;
    function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / 1300);
      var e = 1 - Math.pow(1 - k, 3);
      numEl.textContent = Math.round(from - (from - days) * e);
      if (k < 1) requestAnimationFrame(step);
    }
    numEl.textContent = from;
    requestAnimationFrame(step);
  }

  function open() {
    if (dlg.open) return;
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    requestAnimationFrame(function () { dlg.classList.add("is-show"); });
    document.body.classList.add("cd-open");
    animateNum();
  }
  function close() {
    if (!dlg.open) return;
    store();
    dlg.classList.remove("is-show");
    document.body.classList.remove("cd-open");
    setTimeout(function () { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); }, K.reduceMotion ? 0 : 350);
  }

  dlg.querySelector(".cd__close").addEventListener("click", close);
  dlg.querySelector(".cd__later").addEventListener("click", close);
  dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(); });   // Escキー
  dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });   // 背景クリック
  chip.addEventListener("click", open);

  /* 小さなボタンはヘッダーが白い時（写真エリアを過ぎた後）に表示 */
  var header = document.querySelector(".site-header");
  K.onScroll(function () {
    var show = !(header && header.classList.contains("is-clear"));
    chip.classList.toggle("is-show", show);
  });

  if (stored() !== ev.start) setTimeout(open, document.querySelector(".hero") ? 1600 : 900);
})();
