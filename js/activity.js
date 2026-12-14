/* 活動紹介：今日の曜日の練習をハイライト */
(function () {
  "use strict";
  var d = window.KIT.today().getDay();
  var el = document.querySelector('.day[data-day="' + d + '"]');
  if (!el) return;
  el.classList.add("is-today");
  var b = document.createElement("span");
  b.className = "day__today";
  b.textContent = "TODAY";
  el.appendChild(b);
})();
