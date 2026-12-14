/* =========================================================
   金沢工業大学 陸上競技部 サイト編集ツール 追加タブモジュール
   ・タブ3: 年度更新まとめ（年度一括変更・実績4枠・幹部構成・部長挨拶・Q&A・週間練習日）
   ・タブ4: 部員紹介・新年度進級ウィザード・一括登録
   ・タブ5: 年間予定・カウントダウン設定
   ・タブ6: 大会結果・工大記録（歴代トップ3）
   ・タブ7: サーバー反映用変更ファイル一覧・自動バックアップ復元・使い方ガイド
   ========================================================= */
(function () {
  "use strict";

  var EVENT_SUGGESTIONS = [
    "短距離", "中距離", "長距離", "ハードル", "跳躍", "棒高跳", "走幅跳", "走高跳", "三段跳",
    "投てき", "砲丸投", "円盤投", "ハンマー投", "やり投", "混成", "マネージャー"
  ];

  var RECORD_CATS = [
    { key: "sprint", label: "短距離" },
    { key: "distance", label: "中・長距離" },
    { key: "hurdle", label: "ハードル・障害" },
    { key: "relay", label: "リレー" },
    { key: "jump", label: "跳躍" },
    { key: "throw", label: "投てき" },
    { key: "road", label: "混成・ロード" }
  ];

  var memberFilterGrade = "all";
  var memberSearchQuery = "";
  var resultsSubTab = "results"; // "results" | "records"
  var recordsGender = "men"; // "men" | "women"

  /* =========================================================
     TAB 3: 年度更新まとめ
     ========================================================= */
  function renderAnnualTab() {
    var APP = window.KIT_ADMIN_APP;
    var H = APP.helpers;
    var esc = H.esc;
    var site = APP.data.site;
    var root = document.getElementById("annual-editor-root");
    if (!site) return;

    var curYear = APP.data.members.year || new Date().getFullYear();

    root.innerHTML =
      /* 年度一括切り替えアシスタント */
      '<div class="panel">' +
      '<div class="panel__head"><div>' +
      "<h3>✨ 年度をまとめて切り替える</h3>" +
      '<p class="muted">新年度・代替わりのときに変える場所を、この画面にまとめています。</p>' +
      "</div></div>" +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="callout callout--gold">' +
      "新しい年を入れてボタンを押すと、サイト内の年度の表記（部員紹介・年間予定・トップページの説明・幹部の見出し）がまとめて変わります。" +
      "</div>" +
      '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
      '<div class="field" style="width:170px"><label>新しい年度（西暦）</label><input type="number" id="an-bulk-year" class="input" value="' +
      esc(curYear) +
      '"></div>' +
      '<button type="button" class="btn btn--accent" id="btn-apply-bulk-year">この年度にまとめて切り替える</button>' +
      '<button type="button" class="btn btn--subtle" data-goto-tab="members">👥 部員の進級・新入生の追加へ</button>' +
      '<button type="button" class="btn btn--subtle" data-goto-tab="schedule">📅 年間予定を新しくする</button>' +
      '<button type="button" class="btn btn--subtle" data-goto-tab="photos">🖼️ トップの写真を変える</button>' +
      "</div></div></div></div>" +
      /* 1. トップページの4つの数字・実績アピール枠 */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>① トップページの「数字で見る陸上部」（4枠）</h3>' +
      '<p class="muted">1枠目の部員数は「部員紹介」の人数から自動で入ります。ほかの数字や説明は自由に変えられます（例：北信越インカレ○連覇）。</p></div></div>' +
      '<div class="panel__body"><div class="hero-edit-grid">' +
      (site.stats || [])
        .map(function (st, idx) {
          var isMem = st.isMemberCount || idx === 0;
          return (
            '<div class="hero-slot-card"><div class="hero-slot-card__body">' +
            '<strong style="color:var(--gold)">カード ' +
            (idx + 1) +
            (isMem ? "（部員数・自動）" : "") +
            "</strong>" +
            '<div class="field"><label>上の小さい英語</label><input type="text" class="input input--sm" data-stat="' +
            idx +
            ':label" value="' +
            esc(st.label) +
            '"></div>' +
            '<div class="form-row">' +
            '<div class="field"><label>数字</label><input type="text" class="input input--sm" data-stat="' +
            idx +
            ':count" value="' +
            esc(isMem ? (APP.data.members.members || []).length : st.count) +
            '"' +
            (isMem ? ' disabled title="部員紹介の人数から自動反映されます"' : "") +
            "></div>" +
            '<div class="field"><label>単位</label><input type="text" class="input input--sm" data-stat="' +
            idx +
            ':unit" value="' +
            esc(st.unit) +
            '"></div></div>' +
            '<div class="field"><label>下の説明</label><input type="text" class="input input--sm" data-stat="' +
            idx +
            ':desc" value="' +
            esc(st.desc) +
            '"></div>' +
            "</div></div>"
          );
        })
        .join("") +
      "</div></div></div>" +
      /* 2. 幹部構成 (activity.html) */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>② 幹部（活動紹介ページ）</h3>' +
      '<p class="muted">監督・顧問・部長・副部長などの一覧です。↑↓で順番を入れ替えられます。</p></div>' +
      '<button type="button" class="btn btn--accent btn--sm" id="btn-add-leader">＋ 役職を追加</button></div>' +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="field" style="max-width:340px"><label>見出し</label><input type="text" id="an-leaders-head" class="input" value="' +
      esc(site.leadersHeading) +
      '" placeholder="例：2027 幹部構成"></div>' +
      '<div class="table-wrap"><table class="edit-table"><thead><tr><th>英語の役職名</th><th>役職名</th><th>氏名</th><th style="width:120px">順番・削除</th></tr></thead><tbody>' +
      (site.leaders || [])
        .map(function (l, idx) {
          return (
            "<tr>" +
            '<td><input type="text" data-ldr="' + idx + ':roleEn" value="' + esc(l.roleEn) + '" placeholder="CAPTAIN"></td>' +
            '<td><input type="text" data-ldr="' + idx + ':roleJp" value="' + esc(l.roleJp) + '" placeholder="部長"></td>' +
            '<td><input type="text" list="member-names-datalist" data-ldr="' + idx + ':name" value="' + esc(l.name) + '" placeholder="氏名"></td>' +
            '<td style="white-space:nowrap">' +
            '<button type="button" class="btn btn--sm btn--subtle" data-ldr-mv="' + idx + ':-1"' + (idx === 0 ? " disabled" : "") + ">↑</button> " +
            '<button type="button" class="btn btn--sm btn--subtle" data-ldr-mv="' + idx + ':1"' + (idx === site.leaders.length - 1 ? " disabled" : "") + ">↓</button> " +
            '<button type="button" class="btn btn--sm btn--danger" data-ldr-del="' + idx + '">✕</button></td></tr>'
          );
        })
        .join("") +
      "</tbody></table></div></div></div></div>" +
      /* 3. 新入生ページの「先輩（部長）からの言葉」＆ ようこそ・Q&A */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>③ 新入生ページ（部長からのメッセージ・写真・よくある質問）</h3>' +
      '<p class="muted">代替わりのときに忘れやすい、新入生ページの部長メッセージなどです。</p></div></div>' +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="form-row">' +
      '<div class="field"><label>英語の役職名</label><input type="text" id="an-msg-en" class="input" value="' +
      esc(site.captainMessage.roleEn) +
      '" placeholder="CAPTAIN"></div>' +
      '<div class="field"><label>氏名</label><input type="text" list="member-names-datalist" id="an-msg-name" class="input" value="' +
      esc(site.captainMessage.name) +
      '"></div>' +
      '<div class="field"><label>役職・学年</label><input type="text" id="an-msg-sub" class="input" value="' +
      esc(site.captainMessage.sub) +
      '" placeholder="部長 ／ 3年"></div>' +
      "</div>" +
      '<div class="field"><label>メッセージ本文（改行できます）</label><textarea id="an-msg-body" class="textarea" rows="4">' +
      esc(site.captainMessage.body) +
      "</textarea></div>" +
      /* 新入生ページの集合写真 & ポイント */
      '<div style="border-top:1px solid var(--line);padding-top:16px;display:grid;gap:14px">' +
      '<div class="form-row">' +
      '<div class="hero-slot-card"><div class="hero-slot-card__img" style="aspect-ratio:4/3"><img src="../' +
      esc(site.welcomePhoto.src) +
      '" alt=""></div><div class="hero-slot-card__body"><strong class="hero-slot-card__title">新入生ページ「WELCOME」の写真</strong>' +
      '<div style="display:flex;gap:6px"><label class="btn btn--sm btn--accent">📷 写真を入れ替える<input type="file" id="an-wel-up" accept="image/*" hidden></label>' +
      '<button type="button" class="btn btn--sm btn--subtle" id="an-wel-pick">📁 前に使った写真から</button></div>' +
      '<input type="text" id="an-wel-alt" class="input input--sm" value="' +
      esc(site.welcomePhoto.alt) +
      '" placeholder="写真の説明"></div></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>アピールポイント（1行に1つ）</label>' +
      '<textarea id="an-wel-points" class="textarea" rows="5">' +
      esc((site.welcomePoints || []).join("\n")) +
      "</textarea></div></div></div>" +
      /* Q&A */
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
      '<label class="field__label">よくある質問（Q&amp;A）</label>' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-add-qa">＋ 質問を追加</button></div>' +
      '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:28%">質問 (Q)</th><th>回答 (A)</th><th style="width:150px">リンクの文字（任意）</th><th style="width:150px">リンク先（任意）</th><th style="width:44px"></th></tr></thead><tbody>' +
      (site.qaItems || [])
        .map(function (qa, idx) {
          return (
            "<tr>" +
            '<td><input type="text" data-qa="' + idx + ':q" value="' + esc(qa.q) + '"></td>' +
            '<td><input type="text" data-qa="' + idx + ':a" value="' + esc(qa.a) + '"></td>' +
            '<td><input type="text" data-qa="' + idx + ':linkLabel" value="' + esc(qa.linkLabel) + '" placeholder="年間予定はこちら"></td>' +
            '<td><input type="text" data-qa="' + idx + ':linkUrl" value="' + esc(qa.linkUrl) + '" placeholder="schedule.html"></td>' +
            '<td><button type="button" class="btn btn--sm btn--danger" data-qa-del="' + idx + '">✕</button></td></tr>'
          );
        })
        .join("") +
      "</tbody></table></div></div></div></div></div>" +
      /* 4. 週間練習予定 (activity.html) */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>④ 1週間の練習予定（活動紹介ページ）</h3>' +
      '<p class="muted">曜日ごとの開始時刻・練習場所・OFF設定を変更できます。</p></div></div>' +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:100px">曜日</th><th style="width:90px">状態</th><th style="width:140px">開始時刻</th><th>場所・内容</th></tr></thead><tbody>' +
      (site.practiceDays || [])
        .map(function (d, idx) {
          return (
            "<tr>" +
            "<td><b>" + esc(d.jp) + "</b> <small class=\"muted\">(" + esc(d.en) + ")</small></td>" +
            '<td><select data-prac="' + idx + ':off"><option value="0"' + (!d.off ? " selected" : "") + '>練習日</option><option value="1"' + (d.off ? " selected" : "") + ">OFF</option></select></td>" +
            '<td><input type="text" data-prac="' + idx + ':time" value="' + esc(d.off ? "OFF" : d.time) + '"' + (d.off ? " disabled" : "") + ' placeholder="17:30"></td>' +
            '<td><input type="text" data-prac="' + idx + ':place" value="' + esc(d.place) + '" placeholder="金沢市営陸上競技場"></td></tr>'
          );
        })
        .join("") +
      "</tbody></table></div>" +
      '<div class="field"><label>表の下の注意書き（雨の日など）</label><input type="text" id="an-prac-note" class="input" value="' +
      esc(site.practiceNote) +
      '"></div>' +
      "</div></div></div>";

    bindAnnualEvents(root, APP);
  }

  function bindAnnualEvents(root, APP) {
    var H = APP.helpers;
    var site = APP.data.site;

    root.querySelectorAll("[data-goto-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        H.switchTab(btn.getAttribute("data-goto-tab"));
      });
    });

    root.querySelector("#btn-apply-bulk-year").addEventListener("click", function () {
      var yr = parseInt(root.querySelector("#an-bulk-year").value, 10);
      if (!yr || yr < 2020 || yr > 2100) {
        H.toast("正しい西暦（例: 2027）を入力してください", "error");
        return;
      }
      APP.data.members.year = yr;
      APP.data.schedule.year = yr;
      if (site.stats && site.stats[0]) {
        site.stats[0].desc = site.stats[0].desc.replace(/\d{4}年度/, yr + "年度");
      }
      if (site.menuCards && site.menuCards[0]) {
        site.menuCards[0].desc = site.menuCards[0].desc.replace(/\d{4}年シーズン/, yr + "年シーズン");
      }
      site.leadersHeading = site.leadersHeading.replace(/\d{4}/, String(yr));
      H.markDirty();
      H.renderAllTabs();
      H.toast(yr + "年度に切り替えました！（右上の「💾 保存する」で確定します）", "success");
    });

    root.querySelectorAll("[data-stat]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-stat").split(":");
        site.stats[+p[0]][p[1]] = inp.value;
        H.markDirty();
      });
    });

    root.querySelector("#an-leaders-head").addEventListener("input", function (e) {
      site.leadersHeading = e.target.value;
      H.markDirty();
    });
    root.querySelector("#btn-add-leader").addEventListener("click", function () {
      site.leaders.push({ roleEn: "STAFF", roleJp: "役職名", name: "" });
      H.markDirty();
      renderAnnualTab();
    });
    root.querySelectorAll("[data-ldr]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-ldr").split(":");
        site.leaders[+p[0]][p[1]] = inp.value;
        H.markDirty();
      });
    });
    root.querySelectorAll("[data-ldr-mv]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = btn.getAttribute("data-ldr-mv").split(":");
        var i = +p[0], t = i + +p[1];
        var tmp = site.leaders[i];
        site.leaders[i] = site.leaders[t];
        site.leaders[t] = tmp;
        H.markDirty();
        renderAnnualTab();
      });
    });
    root.querySelectorAll("[data-ldr-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        site.leaders.splice(+btn.getAttribute("data-ldr-del"), 1);
        H.markDirty();
        renderAnnualTab();
      });
    });

    // 部長メッセージ
    root.querySelector("#an-msg-en").addEventListener("input", function (e) { site.captainMessage.roleEn = e.target.value; H.markDirty(); });
    root.querySelector("#an-msg-name").addEventListener("input", function (e) { site.captainMessage.name = e.target.value; H.markDirty(); });
    root.querySelector("#an-msg-sub").addEventListener("input", function (e) { site.captainMessage.sub = e.target.value; H.markDirty(); });
    root.querySelector("#an-msg-body").addEventListener("input", function (e) { site.captainMessage.body = e.target.value; H.markDirty(); });

    root.querySelector("#an-wel-up").addEventListener("change", async function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        site.welcomePhoto.src = await H.convertAndUploadImage(file, "img/photo", "welcome", 1800);
        H.markDirty();
        renderAnnualTab();
      } catch (err) {
        H.toast(err.message, "error");
      }
    });
    root.querySelector("#an-wel-pick").addEventListener("click", function () {
      H.openMediaPicker("image", function (p) {
        site.welcomePhoto.src = p;
        H.markDirty();
        renderAnnualTab();
      });
    });
    root.querySelector("#an-wel-alt").addEventListener("input", function (e) { site.welcomePhoto.alt = e.target.value; H.markDirty(); });
    root.querySelector("#an-wel-points").addEventListener("input", function (e) {
      site.welcomePoints = e.target.value.split(/\r?\n/);
      H.markDirty();
    });

    // Q&A
    root.querySelector("#btn-add-qa").addEventListener("click", function () {
      site.qaItems.push({ q: "", a: "", linkLabel: "", linkUrl: "" });
      H.markDirty();
      renderAnnualTab();
    });
    root.querySelectorAll("[data-qa]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-qa").split(":");
        site.qaItems[+p[0]][p[1]] = inp.value;
        H.markDirty();
      });
    });
    root.querySelectorAll("[data-qa-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        site.qaItems.splice(+btn.getAttribute("data-qa-del"), 1);
        H.markDirty();
        renderAnnualTab();
      });
    });

    // 練習日
    root.querySelectorAll("[data-prac]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-prac").split(":");
        var idx = +p[0], key = p[1];
        if (key === "off") {
          var isOff = inp.value === "1";
          site.practiceDays[idx].off = isOff;
          if (isOff) {
            site.practiceDays[idx].time = "OFF";
            if (site.practiceDays[idx].place === "金沢市営陸上競技場") site.practiceDays[idx].place = "フリー";
          } else {
            if (site.practiceDays[idx].time === "OFF") site.practiceDays[idx].time = "17:30";
            if (site.practiceDays[idx].place === "フリー") site.practiceDays[idx].place = "金沢市営陸上競技場";
          }
          H.markDirty();
          renderAnnualTab();
        } else {
          site.practiceDays[idx][key] = inp.value;
          H.markDirty();
        }
      });
    });
    root.querySelector("#an-prac-note").addEventListener("input", function (e) {
      site.practiceNote = e.target.value;
      H.markDirty();
    });
  }

  /* =========================================================
     TAB 4: 部員紹介・新年度進級処理
     ========================================================= */
  function syncActiveRecordsWithMembers(APP) {
    var activeSet = new Set(
      (APP.data.members.members || []).map(function (m) {
        return String(m[1] || "").replace(/\s+/g, "");
      })
    );
    var changed = 0;
    ["men", "women"].forEach(function (side) {
      (APP.data.records[side] || []).forEach(function (ev) {
        if (ev.cat === "relay") return;
        (ev.rows || []).forEach(function (r) {
          var nm = String(r[1] || "").replace(/\s+/g, "");
          if (!nm) return;
          var shouldBeCurrent = activeSet.has(nm);
          var isCur = Boolean(r[3]);
          if (shouldBeCurrent !== isCur) {
            r[3] = shouldBeCurrent;
            changed++;
          }
        });
      });
    });
    return changed;
  }

  function renderMembersTab() {
    var APP = window.KIT_ADMIN_APP;
    var H = APP.helpers;
    var esc = H.esc;
    var memData = APP.data.members;
    var list = memData.members || [];
    var root = document.getElementById("members-editor-root");

    var q = memberSearchQuery.trim().toLowerCase();
    var evDatalist =
      '<datalist id="club-event-types">' +
      EVENT_SUGGESTIONS.map(function (e) { return '<option value="' + esc(e) + '">'; }).join("") +
      "</datalist>";

    root.innerHTML =
      evDatalist +
      '<div class="panel">' +
      '<div class="panel__head">' +
      '<div><h3>部員名簿（全 ' + list.length + ' 名 / ' + esc(memData.year) + '年度）</h3>' +
      '<p class="muted">ここで追加・削除すると、部員紹介ページとトップページの「部員数」の両方に自動反映されます。</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn--accent" id="btn-promote-wizard">🎓 新年度の進級（4年生の卒業）</button>' +
      '<button type="button" class="btn btn--subtle" id="btn-bulk-members">📋 Excelからまとめて追加</button>' +
      '<button type="button" class="btn btn--primary" id="btn-add-member">＋ 1名追加</button>' +
      "</div></div>" +
      '<div class="filter-bar">' +
      '<label class="check-label">年度: <input type="number" id="mem-year-in" class="input input--sm" style="width:92px" value="' +
      esc(memData.year) +
      '"></label>' +
      '<div style="display:flex;gap:4px">' +
      ["all", "4", "3", "2", "1"]
        .map(function (g) {
          return (
            '<button type="button" class="btn btn--sm' +
            (memberFilterGrade === g ? " is-selected" : "") +
            '" data-mem-g="' +
            g +
            '">' +
            (g === "all" ? "全学年" : g + "年") +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<input type="search" id="mem-search-in" class="input input--sm" style="max-width:260px;margin-left:auto" value="' +
      esc(memberSearchQuery) +
      '" placeholder="🔍 名前・出身校・種目で探す">' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-sort-members">学年順に整列</button>' +
      "</div>" +
      '<div class="panel__body"><div class="table-wrap"><table class="edit-table"><thead><tr>' +
      '<th style="width:66px">学年</th><th style="width:130px">氏名</th><th style="width:145px">学部</th><th style="width:165px">学科</th>' +
      '<th style="width:100px">出身（県）</th><th style="width:130px">出身校</th><th style="width:110px">種目</th><th style="width:96px">役職（任意）</th><th style="width:48px"></th>' +
      "</tr></thead><tbody>" +
      list
        .map(function (m, idx) {
          if (memberFilterGrade !== "all" && String(m[0]) !== memberFilterGrade) return "";
          var hay = m.join(" ").toLowerCase();
          if (q && hay.indexOf(q) < 0) return "";
          return (
            "<tr>" +
            '<td><select data-mem="' + idx + ':0">' +
            [4, 3, 2, 1]
              .map(function (g) { return '<option value="' + g + '"' + (+m[0] === g ? " selected" : "") + ">" + g + "年</option>"; })
              .join("") +
            "</select></td>" +
            '<td><input type="text" data-mem="' + idx + ':1" value="' + esc(m[1]) + '" placeholder="山田 太郎"></td>' +
            '<td><input type="text" data-mem="' + idx + ':2" value="' + esc(m[2]) + '" placeholder="工学部"></td>' +
            '<td><input type="text" data-mem="' + idx + ':3" value="' + esc(m[3]) + '" placeholder="機械工学科"></td>' +
            '<td><input type="text" data-mem="' + idx + ':4" value="' + esc(m[4]) + '" placeholder="石川県"></td>' +
            '<td><input type="text" data-mem="' + idx + ':5" value="' + esc(m[5]) + '" placeholder="金沢"></td>' +
            '<td><input type="text" list="club-event-types" data-mem="' + idx + ':6" value="' + esc(m[6]) + '" placeholder="短距離"></td>' +
            '<td><input type="text" data-mem="' + idx + ':7" value="' + esc(m[7] || "") + '" placeholder="部長"></td>' +
            '<td><button type="button" class="btn btn--sm btn--danger" data-mem-del="' + idx + '">✕</button></td></tr>'
          );
        })
        .join("") +
      "</tbody></table></div></div></div>";

    root.querySelector("#mem-year-in").addEventListener("input", function (e) {
      memData.year = parseInt(e.target.value, 10) || memData.year;
      H.markDirty();
    });
    root.querySelectorAll("[data-mem-g]").forEach(function (b) {
      b.addEventListener("click", function () {
        memberFilterGrade = b.getAttribute("data-mem-g");
        renderMembersTab();
      });
    });
    root.querySelector("#mem-search-in").addEventListener("input", function (e) {
      memberSearchQuery = e.target.value;
      renderMembersTab();
      var s = document.getElementById("mem-search-in");
      if (s) {
        s.focus();
        s.setSelectionRange(s.value.length, s.value.length);
      }
    });
    root.querySelector("#btn-sort-members").addEventListener("click", function () {
      memData.members.sort(function (a, b) { return (+b[0] || 0) - (+a[0] || 0); });
      H.markDirty();
      renderMembersTab();
      H.toast("4年→1年の順に並び替えました", "success");
    });
    root.querySelector("#btn-add-member").addEventListener("click", function () {
      var g = memberFilterGrade === "all" ? 1 : +memberFilterGrade;
      memData.members.push([g, "", "", "", "", "", "短距離", ""]);
      H.markDirty();
      renderMembersTab();
    });
    root.querySelectorAll("[data-mem]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-mem").split(":");
        var rIdx = +p[0], cIdx = +p[1];
        memData.members[rIdx][cIdx] = cIdx === 0 ? +inp.value : inp.value;
        H.markDirty();
      });
    });
    root.querySelectorAll("[data-mem-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-mem-del");
        var nm = memData.members[idx][1] || "この行";
        if (!confirm(nm + " を名簿から削除しますか？")) return;
        memData.members.splice(idx, 1);
        H.markDirty();
        renderMembersTab();
      });
    });

    // 一括追加モーダル
    root.querySelector("#btn-bulk-members").addEventListener("click", function () {
      H.openGenericModal(
        "Excel・スプレッドシートからまとめて追加",
        '<div class="form-grid">' +
          '<p class="muted">Excelで行を選んでコピー（Ctrl+C）し、下の枠に貼り付け（Ctrl+V）てください。1行＝1人です。<br>列の順番：<code>学年, 氏名, 学部, 学科, 出身県, 出身校, 種目, 役職(省略可)</code></p>' +
          '<textarea id="bulk-mem-area" class="textarea" rows="8" placeholder="1\t山田 太郎\t工学部\t機械工学科\t石川県\t金沢\t短距離"></textarea>' +
          '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn--primary" id="bulk-mem-exec">名簿に追加する</button></div></div>',
        function (body, modal) {
          body.querySelector("#bulk-mem-exec").addEventListener("click", function () {
            var lines = body.querySelector("#bulk-mem-area").value.split(/\r?\n/).filter(function (l) { return l.trim(); });
            lines.forEach(function (line) {
              var c = line.indexOf("\t") >= 0 ? line.split("\t") : line.split(",");
              memData.members.push([
                parseInt(c[0], 10) || 1,
                (c[1] || "").trim(),
                (c[2] || "").trim(),
                (c[3] || "").trim(),
                (c[4] || "").trim(),
                (c[5] || "").trim(),
                (c[6] || "短距離").trim(),
                (c[7] || "").trim()
              ]);
            });
            modal.close();
            H.markDirty();
            renderMembersTab();
            H.toast(lines.length + "名の部員を追加しました", "success");
          });
        }
      );
    });

    // 新年度・一括進級ウィザード
    root.querySelector("#btn-promote-wizard").addEventListener("click", function () {
      var seniors = list.filter(function (m) { return +m[0] === 4; });
      var underclass = list.filter(function (m) { return +m[0] < 4; });
      var nextYr = (Number(memData.year) || new Date().getFullYear()) + 1;
      H.openGenericModal(
        "🎓 新年度の進級",
        '<div class="form-grid">' +
          '<div class="callout">' +
          "<b>このボタンでやること：</b><br>" +
          "・名簿の年度を <b>" + nextYr + "年度</b> に更新します<br>" +
          "・現在の4年生（<b>" + seniors.length + "名</b>）を卒業として名簿から外します<br>" +
          "・現在の1〜3年生（<b>" + underclass.length + "名</b>）の学年をそれぞれ +1 進級させます" +
          "</div>" +
          (seniors.length
            ? '<p style="font-size:12.5px"><b>卒業する4年生（' +
              seniors.length +
              "名）：</b> " +
              esc(seniors.map(function (s) { return s[1]; }).join("、")) +
              "</p>"
            : "") +
          '<label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="prom-sync-rec" checked> 工大記録の「現役」の印も、卒業に合わせて自動で直す</label>' +
          '<label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="prom-sync-site" checked> サイト内の年度の表記も ' +
          nextYr +
          " に更新する</label>" +
          '<div style="display:flex;justify-content:flex-end;gap:8px">' +
          '<button type="button" class="btn btn--accent" id="prom-exec">進級させる</button></div>' +
          '<p class="field__hint">※「💾 保存する」を押すまでは確定しません。間違えたら「↺ 編集を取り消す」で戻せます。</p></div>',
        function (body, modal) {
          body.querySelector("#prom-exec").addEventListener("click", function () {
            memData.year = nextYr;
            memData.members = list
              .filter(function (m) { return +m[0] < 4; })
              .map(function (m) {
                var copy = m.slice();
                copy[0] = (+copy[0] || 1) + 1;
                return copy;
              });
            var recMsg = "";
            if (body.querySelector("#prom-sync-rec").checked) {
              var cnt = syncActiveRecordsWithMembers(APP);
              recMsg = "（工大記録の現役マーク " + cnt + "箇所を更新）";
            }
            if (body.querySelector("#prom-sync-site").checked) {
              APP.data.schedule.year = nextYr;
              if (APP.data.site.stats && APP.data.site.stats[0]) {
                APP.data.site.stats[0].desc = APP.data.site.stats[0].desc.replace(/\d{4}年度/, nextYr + "年度");
              }
              if (APP.data.site.menuCards && APP.data.site.menuCards[0]) {
                APP.data.site.menuCards[0].desc = APP.data.site.menuCards[0].desc.replace(/\d{4}年シーズン/, nextYr + "年シーズン");
              }
              APP.data.site.leadersHeading = APP.data.site.leadersHeading.replace(/\d{4}/, String(nextYr));
            }
            modal.close();
            H.markDirty();
            H.renderAllTabs();
            H.toast(nextYr + "年度への進級処理を適用しました！" + recMsg, "success");
          });
        }
      );
    });
  }

  /* =========================================================
     TAB 5: 年間予定・カウントダウン管理
     ========================================================= */
  function renderScheduleTab(flashIdx) {
    var APP = window.KIT_ADMIN_APP;
    var H = APP.helpers;
    var esc = H.esc;
    var sched = APP.data.schedule;
    var events = sched.events || [];
    var root = document.getElementById("schedule-editor-root");
    var today = H.todayStr();

    var newsOptionsHtml = function (selectedVal) {
      var opts = '<option value="">（なし）</option>';
      APP.data.news.forEach(function (n) {
        if (n.link) return;
        opts +=
          '<option value="' + esc(n.id) + '"' + (selectedVal === n.id ? " selected" : "") + ">" +
          esc(String(n.date || "").replace(/-/g, "/") + "　" + String(n.title || "（無題）").slice(0, 30)) +
          "</option>";
      });
      if (selectedVal && !APP.data.news.some(function (n) { return n.id === selectedVal; })) {
        opts += '<option value="' + esc(selectedVal) + '" selected>⚠ 見つからない記事（' + esc(selectedVal) + "）</option>";
      }
      return opts;
    };

    // 表示は開始日の順（データの順番は変えない）
    var order = events.map(function (ev, idx) { return idx; });
    order.sort(function (a, b) { return String(events[a].start || "").localeCompare(String(events[b].start || "")); });

    var lastMonth = "";
    var cardsHtml = order
      .map(function (idx) {
        var ev = events[idx];
        var month = String(ev.start || "").slice(0, 7);
        var head = "";
        if (month !== lastMonth) {
          lastMonth = month;
          var mp = month.split("-");
          head = '<div class="sch-month">' + (mp.length === 2 ? mp[0] + "年 " + Number(mp[1]) + "月" : "日付なし") + "</div>";
        }
        var isPast = String(ev.end || ev.start || "") < today;
        var d = H.daysFromToday(ev.start);
        var badges = "";
        if (isPast) badges += '<span class="badge badge--done">終了</span>';
        else if (d !== null && d <= 0) badges += '<span class="badge badge--soon">開催中</span>';
        else if (d !== null && d <= 14) badges += '<span class="badge badge--soon">あと' + d + "日</span>";
        if (ev.tentative) badges += '<span class="badge badge--subtle">日程未確定</span>';
        if (ev.countdown && !isPast) badges += '<span class="badge badge--gold">⏱ 残り日数を表示中</span>';
        return (
          head +
          '<div class="sch-card' + (isPast ? " is-past" : "") + (flashIdx === idx ? " is-flash" : "") + '" data-sch-card="' + idx + '">' +
          '<div class="sch-card__row1">' +
          '<div class="field"><label>日付（始まり 〜 終わり）</label>' +
          '<div class="sch-card__dates"><input type="date" class="input input--sm" data-sch="' + idx + ':start" value="' + esc(ev.start) + '">' +
          '<span>〜</span><input type="date" class="input input--sm" data-sch="' + idx + ':end" value="' + esc(ev.end || ev.start) + '"></div>' +
          '<label class="check-label" style="font-weight:400;font-size:13px"><input type="checkbox" data-sch-chk="' + idx + '"' + (ev.tentative ? " checked" : "") + "> 日程がまだ未確定（サイトに「予定」と表示）</label></div>" +
          '<div class="field"><label>大会名</label><input type="text" class="input sch-card__name" data-sch="' + idx + ':name" value="' + esc(ev.name) + '" placeholder="例：北信越学生陸上競技対校選手権大会"></div>' +
          '<div class="sch-card__status">' + badges +
          '<button type="button" class="btn btn--sm btn--danger" data-sch-del="' + idx + '" title="この大会を予定から消す">🗑 削除</button></div>' +
          "</div>" +
          '<div class="sch-card__row2">' +
          '<div class="field"><label>会場</label><input type="text" class="input input--sm" data-sch="' + idx + ':place" value="' + esc(ev.place) + '" placeholder="例：西部緑地公園陸上競技場"></div>' +
          '<div class="field"><label>カウントダウン <span class="opt">空欄でOK</span></label><input type="text" class="input input--sm" data-sch="' + idx + ':countdown" value="' + esc(ev.countdown || "") + '" placeholder="例：インカレ"></div>' +
          '<div class="field"><label>大会前のお知らせ</label><select class="select select--sm" data-sch="' + idx + ':news">' + newsOptionsHtml(ev.news || "") + "</select></div>" +
          '<div class="field"><label>結果のお知らせ</label><select class="select select--sm" data-sch="' + idx + ':resultNews">' + newsOptionsHtml(ev.resultNews || "") + "</select></div>" +
          "</div></div>"
        );
      })
      .join("");

    root.innerHTML =
      '<div class="panel">' +
      '<div class="panel__head">' +
      '<div><h3>' + esc(sched.year) + "年シーズンの予定（全 " + events.length + " 大会）</h3>" +
      '<p class="muted">日付の順に自動で並びます。終わった大会は灰色になります。</p></div>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn btn--danger btn--sm" id="btn-clear-sched">新年度用に全部消す</button>' +
      '<button type="button" class="btn btn--primary" id="btn-add-sched">＋ 大会を追加</button>' +
      "</div></div>" +
      '<div class="filter-bar">' +
      '<label class="check-label">シーズンの年（西暦）: <input type="number" id="sched-year-in" class="input input--sm" style="width:100px" value="' + esc(sched.year) + '"></label>' +
      '<span class="muted">⏱「カウントダウン」に名前（例：インカレ）を入れると、その大会が終わるまで全ページに「インカレまで残り○日！」が出ます。</span>' +
      "</div>" +
      '<div class="panel__body">' +
      (events.length ? cardsHtml : '<p class="muted" style="text-align:center;padding:24px">まだ大会がありません。「＋ 大会を追加」から入れてください。</p>') +
      "</div></div>";

    root.querySelector("#sched-year-in").addEventListener("input", function (e) {
      sched.year = parseInt(e.target.value, 10) || sched.year;
      H.markDirty();
    });
    root.querySelector("#btn-clear-sched").addEventListener("click", function () {
      if (!confirm("新しい年度の予定を入れるために、今の大会をすべて消しますか？\n\n※「💾 保存する」を押す前なら「↺ 編集を取り消す」で元に戻せます。")) return;
      sched.events = [];
      H.markDirty();
      renderScheduleTab();
    });
    root.querySelector("#btn-add-sched").addEventListener("click", function () {
      var d = H.todayStr();
      var item = { start: d, end: d, name: "", place: "" };
      sched.events.push(item);
      sched.events.sort(function (a, b) { return String(a.start || "").localeCompare(String(b.start || "")); });
      H.markDirty();
      var newIdx = sched.events.indexOf(item);
      renderScheduleTab(newIdx);
      var card = root.querySelector('[data-sch-card="' + newIdx + '"]');
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        var nm = card.querySelector('[data-sch="' + newIdx + ':name"]');
        if (nm) setTimeout(function () { nm.focus(); }, 250);
      }
      H.toast("大会を追加しました（今日の日付で入っています）。日付と大会名を入れてください", "success");
    });
    root.querySelectorAll("[data-sch]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-sch").split(":");
        var idx = +p[0], key = p[1];
        var ev = sched.events[idx];
        if ((key === "countdown" || key === "news" || key === "resultNews") && !inp.value) delete ev[key];
        else ev[key] = inp.value;
        if (key === "start" && (!ev.end || ev.end < inp.value)) {
          ev.end = inp.value;
          var endEl = root.querySelector('[data-sch="' + idx + ':end"]');
          if (endEl) endEl.value = inp.value;
        }
        H.markDirty();
      });
      // 日付を変えたら、日付の順に並べ直す
      if (/:start$/.test(inp.getAttribute("data-sch"))) {
        inp.addEventListener("change", function () {
          var item = sched.events[+inp.getAttribute("data-sch").split(":")[0]];
          sched.events.sort(function (a, b) { return String(a.start || "").localeCompare(String(b.start || "")); });
          var ni = sched.events.indexOf(item);
          renderScheduleTab(ni);
          var card = root.querySelector('[data-sch-card="' + ni + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
    });
    root.querySelectorAll("[data-sch-chk]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var ev = sched.events[+chk.getAttribute("data-sch-chk")];
        if (chk.checked) ev.tentative = true;
        else delete ev.tentative;
        H.markDirty();
        renderScheduleTab();
      });
    });
    root.querySelectorAll("[data-sch-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-sch-del");
        var nm = sched.events[idx].name || "この大会";
        if (!confirm("「" + nm + "」を年間予定から消しますか？")) return;
        sched.events.splice(idx, 1);
        H.markDirty();
        renderScheduleTab();
      });
    });
  }

  /* =========================================================
     TAB 6: 大会結果 (result.html) ＆ 工大記録 (records.js)
     ========================================================= */
  function renderResultsTab() {
    var APP = window.KIT_ADMIN_APP;
    var H = APP.helpers;
    var esc = H.esc;
    var root = document.getElementById("results-editor-root");

    var navHtml =
      '<div style="display:flex;gap:8px;margin-bottom:16px">' +
      '<button type="button" class="btn btn--lg' +
      (resultsSubTab === "results" ? " is-selected" : "") +
      '" data-res-sub="results">🏅 大会結果ページ</button>' +
      '<button type="button" class="btn btn--lg' +
      (resultsSubTab === "records" ? " is-selected" : "") +
      '" data-res-sub="records">📊 工大記録（歴代トップ3）</button>' +
      "</div>";

    if (resultsSubTab === "results") {
      root.innerHTML =
        navHtml +
        '<div class="panel">' +
        '<div class="panel__head"><div><h3>大会結果ページ（年ごと）</h3>' +
        '<p class="muted">1〜3位の入賞を入れると、ページ上部の「主な入賞（HIGHLIGHTS）」にも自動で大きく出ます。</p></div>' +
        '<button type="button" class="btn btn--accent" id="btn-add-res-year">＋ 新しい年を追加</button></div>' +
        '<div class="panel__body"><div class="form-grid">' +
        (APP.data.results || [])
          .map(function (yBlock, yIdx) {
            return (
              '<div class="opt-box"><div class="opt-box__head" style="cursor:default">' +
              '<span class="opt-box__title" style="font-size:16px">' +
              esc(yBlock.year) +
              "年（" +
              (yBlock.meets || []).length +
              "大会）</span>" +
              '<div style="display:flex;gap:6px">' +
              '<button type="button" class="btn btn--sm btn--primary" data-res-add-meet="' +
              yIdx +
              '">＋ ' +
              esc(yBlock.year) +
              "年に大会を追加</button>" +
              '<button type="button" class="btn btn--sm btn--danger" data-res-del-year="' +
              yIdx +
              '">この年をまるごと削除</button></div></div>' +
              '<div class="opt-box__body"><div class="form-grid">' +
              (yBlock.meets || [])
                .map(function (m, mIdx) {
                  var hls = m.highlights || [];
                  var lks = m.links || [];
                  var keyPrefix = yIdx + ":" + mIdx;
                  return (
                    '<div style="border:1px solid var(--line);border-radius:8px;padding:14px;background:#fafcfe;display:grid;gap:10px">' +
                    '<div class="form-row">' +
                    '<div class="field"><label>開始日</label><input type="date" class="input input--sm" data-rm="' + keyPrefix + ':start" value="' + esc(m.start) + '"></div>' +
                    '<div class="field"><label>終了日</label><input type="date" class="input input--sm" data-rm="' + keyPrefix + ':end" value="' + esc(m.end || m.start) + '"></div>' +
                    '<div class="field" style="grid-column:span 2"><label>大会名</label><input type="text" class="input input--sm" data-rm="' + keyPrefix + ':name" value="' + esc(m.name) + '"></div>' +
                    '<div class="field"><label>会場</label><input type="text" class="input input--sm" data-rm="' + keyPrefix + ':place" value="' + esc(m.place) + '"></div>' +
                    "</div>" +
                    /* 入賞ハイライト */
                    '<div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
                    '<span class="field__label">主な成績・入賞者</span>' +
                    '<button type="button" class="btn btn--sm btn--subtle" data-rm-add-hl="' + keyPrefix + '">＋ 入賞を1行追加</button></div>' +
                    (hls.length
                      ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:74px">順位</th><th>種目</th><th>氏名 / チーム</th><th style="width:110px">記録</th><th style="width:130px">ひとこと（例：2連覇）</th><th style="width:40px"></th></tr></thead><tbody>' +
                        hls
                          .map(function (h, hIdx) {
                            var hk = keyPrefix + ":" + hIdx;
                            return (
                              "<tr>" +
                              '<td><input type="text" data-rhl="' + hk + ':rank" value="' + esc(h.rank) + '" placeholder="1"></td>' +
                              '<td><input type="text" data-rhl="' + hk + ':event" value="' + esc(h.event) + '" placeholder="男子棒高跳"></td>' +
                              '<td><input type="text" list="member-names-datalist" data-rhl="' + hk + ':name" value="' + esc(h.name) + '"></td>' +
                              '<td><input type="text" data-rhl="' + hk + ':mark" value="' + esc(h.mark || "") + '" placeholder="4m60"></td>' +
                              '<td><input type="text" data-rhl="' + hk + ':note" value="' + esc(h.note || "") + '" placeholder="2連覇"></td>' +
                              '<td><button type="button" class="btn btn--sm btn--danger" data-rhl-del="' + hk + '">✕</button></td></tr>'
                            );
                          })
                          .join("") +
                        "</tbody></table></div>"
                      : "") +
                    "</div>" +
                    /* リンク・PDF */
                    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
                    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="field__label">記録のPDF・リンク：</span>' +
                    '<label class="btn btn--sm btn--subtle">📄 記録のPDFを追加<input type="file" accept=".pdf,application/pdf" data-rm-pdf="' + keyPrefix + '" hidden></label>' +
                    '<button type="button" class="btn btn--sm btn--subtle" data-rm-add-lk="' + keyPrefix + '">＋ リンクを追加</button></div>' +
                    '<button type="button" class="btn btn--sm btn--danger" data-rm-del="' + keyPrefix + '">この大会を削除</button></div>' +
                    (lks.length
                      ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:170px">ボタンの文字</th><th>開くページ・ファイル</th><th style="width:40px"></th></tr></thead><tbody>' +
                        lks
                          .map(function (l, lIdx) {
                            var lk = keyPrefix + ":" + lIdx;
                            return (
                              "<tr>" +
                              '<td><input type="text" data-rlk="' + lk + ':label" value="' + esc(l.label) + '" placeholder="記録 / お知らせ / 記事"></td>' +
                              '<td><input type="text" data-rlk="' + lk + ':url" value="' + esc(l.url) + '" placeholder="file/○○.pdf または news.html?id=..."></td>' +
                              '<td><button type="button" class="btn btn--sm btn--danger" data-rlk-del="' + lk + '">✕</button></td></tr>'
                            );
                          })
                          .join("") +
                        "</tbody></table></div>"
                      : "") +
                    "</div>"
                  );
                })
                .join("") +
              "</div></div></div>"
            );
          })
          .join("") +
        "</div></div></div>";
    } else {
      // 工大記録 (records.js)
      var recList = APP.data.records[recordsGender] || [];
      root.innerHTML =
        navHtml +
        '<div class="panel">' +
        '<div class="panel__head">' +
        '<div><h3>工大記録・歴代トップ3（' + (recordsGender === "men" ? "男子" : "女子") + "）</h3>" +
        '<p class="muted">リレーの走者は「 / 」（半角スペース・スラッシュ・半角スペース）で区切ると2段できれいに表示されます。「現役」にチェックがあると現役選手の印がつきます。</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn' + (recordsGender === "men" ? " is-selected" : "") + '" data-rec-gen="men">男子記録</button>' +
        '<button type="button" class="btn' + (recordsGender === "women" ? " is-selected" : "") + '" data-rec-gen="women">女子記録</button>' +
        '<button type="button" class="btn btn--subtle" id="btn-sync-rec-active">🔄 部員名簿と照らし合わせて「現役」を直す</button>' +
        '<button type="button" class="btn btn--accent" id="btn-add-rec-event">＋ 種目を追加</button>' +
        "</div></div>" +
        '<div class="panel__body"><div class="hero-edit-grid">' +
        recList
          .map(function (ev, eIdx) {
            return (
              '<div class="hero-slot-card"><div class="hero-slot-card__body">' +
              '<div style="display:flex;gap:6px;align-items:center">' +
              '<input type="text" class="input input--sm" style="font-weight:700" data-rec-ev="' + eIdx + ':event" value="' + esc(ev.event) + '" placeholder="種目名">' +
              '<select class="select select--sm" style="width:130px" data-rec-ev="' + eIdx + ':cat">' +
              RECORD_CATS.map(function (c) {
                return '<option value="' + c.key + '"' + (ev.cat === c.key ? " selected" : "") + ">" + c.label + "</option>";
              }).join("") +
              "</select>" +
              '<button type="button" class="btn btn--sm btn--danger" data-rec-del="' + eIdx + '" title="種目削除">✕</button></div>' +
              '<table class="edit-table" style="min-width:0"><thead><tr><th style="width:46px">順位</th><th>氏名</th><th style="width:86px">記録</th><th style="width:46px">現役</th></tr></thead><tbody>' +
              (ev.rows || [])
                .map(function (r, rIdx) {
                  var rk = eIdx + ":" + rIdx;
                  return (
                    "<tr>" +
                    '<td><input type="number" min="1" max="3" data-rec-r="' + rk + ':0" value="' + esc(r[0]) + '"></td>' +
                    '<td><input type="text" list="member-names-datalist" data-rec-r="' + rk + ':1" value="' + esc(r[1]) + '"></td>' +
                    '<td><input type="text" data-rec-r="' + rk + ':2" value="' + esc(r[2]) + '"></td>' +
                    '<td style="text-align:center"><input type="checkbox" style="width:auto" data-rec-cur="' + rk + '"' + (r[3] ? " checked" : "") + "></td></tr>"
                  );
                })
                .join("") +
              "</tbody></table></div></div>"
            );
          })
          .join("") +
        "</div></div></div>";
    }

    bindResultsTabEvents(root, APP);
  }

  function bindResultsTabEvents(root, APP) {
    var H = APP.helpers;
    root.querySelectorAll("[data-res-sub]").forEach(function (b) {
      b.addEventListener("click", function () {
        resultsSubTab = b.getAttribute("data-res-sub");
        renderResultsTab();
      });
    });

    if (resultsSubTab === "results") {
      root.querySelector("#btn-add-res-year").addEventListener("click", function () {
        var maxYr = APP.data.results.reduce(function (m, x) { return Math.max(m, Number(x.year) || 0); }, new Date().getFullYear() - 1);
        var yrStr = prompt("追加する年度（西暦）を入力してください", String(maxYr + 1));
        if (!yrStr) return;
        var yr = parseInt(yrStr, 10);
        if (!yr) return;
        APP.data.results.unshift({ year: yr, meets: [] });
        H.markDirty();
        renderResultsTab();
      });

      root.querySelectorAll("[data-res-add-meet]").forEach(function (b) {
        b.addEventListener("click", function () {
          var yIdx = +b.getAttribute("data-res-add-meet");
          var d = H.todayStr();
          APP.data.results[yIdx].meets.unshift({ start: d, end: d, name: "", place: "", links: [], highlights: [] });
          H.markDirty();
          renderResultsTab();
        });
      });

      root.querySelectorAll("[data-res-del-year]").forEach(function (b) {
        b.addEventListener("click", function () {
          var yIdx = +b.getAttribute("data-res-del-year");
          if (!confirm(APP.data.results[yIdx].year + "年の大会結果ブロックを削除しますか？")) return;
          APP.data.results.splice(yIdx, 1);
          H.markDirty();
          renderResultsTab();
        });
      });

      root.querySelectorAll("[data-rm]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var p = inp.getAttribute("data-rm").split(":");
          APP.data.results[+p[0]].meets[+p[1]][p[2]] = inp.value;
          H.markDirty();
        });
      });
      root.querySelectorAll("[data-rm-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-rm-del").split(":");
          var mt = APP.data.results[+p[0]].meets[+p[1]];
          if (!confirm("「" + ((mt && mt.name) || "この大会") + "」を大会結果ページから消しますか？")) return;
          APP.data.results[+p[0]].meets.splice(+p[1], 1);
          H.markDirty();
          renderResultsTab();
        });
      });
      root.querySelectorAll("[data-rm-add-hl]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-rm-add-hl").split(":");
          var m = APP.data.results[+p[0]].meets[+p[1]];
          m.highlights = m.highlights || [];
          m.highlights.push({ rank: 1, event: "", name: "", mark: "" });
          H.markDirty();
          renderResultsTab();
        });
      });
      root.querySelectorAll("[data-rhl]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var p = inp.getAttribute("data-rhl").split(":");
          var h = APP.data.results[+p[0]].meets[+p[1]].highlights[+p[2]];
          if (p[3] === "rank") {
            var num = parseInt(inp.value, 10);
            h.rank = String(num) === inp.value.trim() ? num : inp.value;
          } else {
            h[p[3]] = inp.value;
          }
          H.markDirty();
        });
      });
      root.querySelectorAll("[data-rhl-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-rhl-del").split(":");
          APP.data.results[+p[0]].meets[+p[1]].highlights.splice(+p[2], 1);
          H.markDirty();
          renderResultsTab();
        });
      });
      root.querySelectorAll("[data-rm-add-lk]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-rm-add-lk").split(":");
          var m = APP.data.results[+p[0]].meets[+p[1]];
          m.links = m.links || [];
          m.links.push({ label: "お知らせ", url: "" });
          H.markDirty();
          renderResultsTab();
        });
      });
      root.querySelectorAll("[data-rm-pdf]").forEach(function (inp) {
        inp.addEventListener("change", async function () {
          var p = inp.getAttribute("data-rm-pdf").split(":");
          var file = inp.files && inp.files[0];
          if (!file) return;
          try {
            var up = await H.uploadPdfFile(file, "file", "result");
            var m = APP.data.results[+p[0]].meets[+p[1]];
            m.links = m.links || [];
            m.links.push({ label: "記録", url: up.path });
            H.markDirty();
            renderResultsTab();
          } catch (err) {
            H.toast(err.message, "error");
          }
        });
      });
      root.querySelectorAll("[data-rlk]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var p = inp.getAttribute("data-rlk").split(":");
          APP.data.results[+p[0]].meets[+p[1]].links[+p[2]][p[3]] = inp.value;
          H.markDirty();
        });
      });
      root.querySelectorAll("[data-rlk-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-rlk-del").split(":");
          APP.data.results[+p[0]].meets[+p[1]].links.splice(+p[2], 1);
          H.markDirty();
          renderResultsTab();
        });
      });
    } else {
      // 工大記録イベント
      root.querySelectorAll("[data-rec-gen]").forEach(function (b) {
        b.addEventListener("click", function () {
          recordsGender = b.getAttribute("data-rec-gen");
          renderResultsTab();
        });
      });
      root.querySelector("#btn-sync-rec-active").addEventListener("click", function () {
        var cnt = syncActiveRecordsWithMembers(APP);
        H.markDirty();
        renderResultsTab();
        H.toast("部員名簿と照合し、" + cnt + "箇所の「現役」マークを更新しました", "success");
      });
      root.querySelector("#btn-add-rec-event").addEventListener("click", function () {
        APP.data.records[recordsGender].push({
          event: "新種目",
          cat: "sprint",
          rows: [[1, "", ""], [2, "", ""], [3, "", ""]]
        });
        H.markDirty();
        renderResultsTab();
      });
      root.querySelectorAll("[data-rec-ev]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var p = inp.getAttribute("data-rec-ev").split(":");
          APP.data.records[recordsGender][+p[0]][p[1]] = inp.value;
          H.markDirty();
        });
      });
      root.querySelectorAll("[data-rec-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var idx = +b.getAttribute("data-rec-del");
          if (!confirm("この種目を削除しますか？")) return;
          APP.data.records[recordsGender].splice(idx, 1);
          H.markDirty();
          renderResultsTab();
        });
      });
      root.querySelectorAll("[data-rec-r]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var p = inp.getAttribute("data-rec-r").split(":");
          var row = APP.data.records[recordsGender][+p[0]].rows[+p[1]];
          row[+p[2]] = +p[2] === 0 ? parseInt(inp.value, 10) || 1 : inp.value;
          H.markDirty();
        });
      });
      root.querySelectorAll("[data-rec-cur]").forEach(function (chk) {
        chk.addEventListener("change", function () {
          var p = chk.getAttribute("data-rec-cur").split(":");
          APP.data.records[recordsGender][+p[0]].rows[+p[1]][3] = chk.checked;
          H.markDirty();
        });
      });
    }
  }

  /* =========================================================
     TAB 7: 変更ファイル確認・自動バックアップ復元・使い方ガイド
     ========================================================= */
  function fileLabel(p) {
    var map = {
      "js/data/news.js": "お知らせのデータ",
      "js/data/members.js": "部員のデータ",
      "js/data/schedule.js": "年間予定のデータ",
      "js/data/results.js": "大会結果のデータ",
      "js/data/records.js": "工大記録のデータ",
      "index.html": "トップページ",
      "news.html": "お知らせページ",
      "activity.html": "活動紹介ページ",
      "member.html": "部員紹介ページ",
      "schedule.html": "年間予定ページ",
      "result.html": "大会結果ページ",
      "University Record.html": "工大記録（男子）ページ",
      "University Record_woman.html": "工大記録（女子）ページ",
      "sinnyusei.html": "新入生ページ",
      "inquiry.html": "お問い合わせページ"
    };
    if (map[p]) return map[p];
    if (/^img\//.test(p)) return "写真";
    if (/\.pdf$/i.test(p)) return "PDF";
    return "ファイル";
  }

  function renderPublishTab() {
    var APP = window.KIT_ADMIN_APP;
    var H = APP.helpers;
    var esc = H.esc;
    var root = document.getElementById("publish-editor-root");

    var changed = APP.changedFiles || [];
    var backups = APP.backups || [];
    var dirty = Boolean(APP.dirty);
    var upName = APP.uploadDirName || "_アップロード用";

    root.innerHTML =
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>🚀 ネットに公開する手順</h3>' +
      '<p class="muted">このパソコンで保存した変更を、大学のサーバー（みんなが見ている本物のサイト）へ送ります。</p></div></div>' +
      '<div class="panel__body"><div class="big-steps">' +
      /* STEP 1 */
      '<div class="big-step' + (dirty ? "" : " is-done") + '"><span class="big-step__num">' + (dirty ? "1" : "✓") + "</span><div>" +
      '<div class="big-step__title">保存する</div>' +
      (dirty
        ? '<p style="margin-bottom:8px">⚠ まだ保存していない変更があります（' + esc((APP.pending.areas || []).join("・")) + "）。先に保存してください。</p>" +
          '<button type="button" class="btn btn--primary" id="pub-save-now">💾 今すぐ保存する</button>'
        : '<p class="muted">✓ すべて保存済みです。</p>') +
      "</div></div>" +
      /* STEP 2 */
      '<div class="big-step' + (changed.length ? "" : " is-done") + '"><span class="big-step__num">2</span><div>' +
      '<div class="big-step__title">アップロードするファイルをまとめる</div>' +
      (changed.length
        ? "<p>前回のアップロードから、<b>" + changed.length + " 個のファイル</b> が変わっています。下のボタンを押すと、それだけを入れたフォルダ「<b>" + esc(upName) + "</b>」を作って開きます。</p>" +
          '<div class="file-list">' +
          changed
            .map(function (c) {
              return '<div class="file-list__item"><span>' + esc(fileLabel(c.path)) + "　<code>" + esc(c.path) + "</code></span><span>" + esc(new Date(c.updatedAt).toLocaleString("ja-JP")) + "</span></div>";
            })
            .join("") +
          "</div>" +
          '<div class="btn-row" style="margin-top:10px">' +
          '<button type="button" class="btn btn--accent btn--lg" id="pub-export">📂 アップロード用フォルダを作って開く</button>' +
          (APP.uploadFolderReady ? '<button type="button" class="btn btn--subtle" id="pub-open-folder">もう一度フォルダを開く</button>' : "") +
          "</div>"
        : '<p class="muted">前回のアップロードから変わったファイルはありません。ネット上のサイトと同じ状態です。</p>') +
      "</div></div>" +
      /* STEP 3 */
      '<div class="big-step"><span class="big-step__num">3</span><div>' +
      '<div class="big-step__title">大学サーバーへ送る（FTPソフトで）</div>' +
      '<ol style="margin:4px 0 0;padding-left:1.3em;display:grid;gap:4px">' +
      "<li>FTPソフト（FileZilla・WinSCP など）で大学のサーバーに接続し、サイトの公開フォルダ（<code>index.html</code> が入っている場所）を開く</li>" +
      "<li>手順2で開いたフォルダ「" + esc(upName) + "」の <b>中身</b>（<code>js</code>・<code>img</code> などのフォルダやファイル）を全部選び、公開フォルダへドラッグ</li>" +
      "<li>「上書きしますか？」と聞かれたら <b>上書き</b> を選ぶ</li>" +
      "</ol>" +
      '<p class="field__hint" style="margin-top:6px">※「' + esc(upName) + "」フォルダそのものではなく、<b>中身</b>を入れてください。　※ FTPのパスワードは、このツールには入力しません。</p>" +
      "</div></div>" +
      /* STEP 4 */
      '<div class="big-step"><span class="big-step__num">4</span><div>' +
      '<div class="big-step__title">スマホで確認して、完了</div>' +
      "<p>スマホでサイトを開いて、変わっていればOK（古いままなら、ページを再読み込み）。確認できたら下のボタンを押してください。次回からは、ここから先に変わったファイルだけが出てきます。</p>" +
      '<div class="btn-row" style="margin-top:8px"><button type="button" class="btn btn--success" id="btn-clear-changed"' + (changed.length ? "" : " disabled") + ">✅ アップロードが終わった</button></div>" +
      "</div></div>" +
      "</div></div></div>" +
      /* バックアップ */
      '<div class="panel" id="publish-backups">' +
      '<div class="panel__head"><div><h3>⏪ 元に戻す（自動バックアップ）</h3>' +
      '<p class="muted">保存するたびに、書き換える前のファイルを自動で残しています（最新25回分）。間違えて保存したときは、その行の「この保存を取り消す」を押してください。</p></div></div>' +
      '<div class="panel__body">' +
      (backups.length
        ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:170px">日時</th><th>何をしたときのバックアップか</th><th style="width:170px"></th></tr></thead><tbody>' +
          backups
            .map(function (b) {
              var files = (b.files || []).map(fileLabel);
              var uniq = files.filter(function (x, i) { return files.indexOf(x) === i; });
              return (
                "<tr><td>" + esc(new Date(b.createdAt).toLocaleString("ja-JP")) + "</td>" +
                "<td><b>" + esc(b.label || "") + "</b>" +
                (uniq.length ? '<div class="field__hint">対象：' + esc(uniq.join("、")) + "</div>" : "") + "</td>" +
                '<td><button type="button" class="btn btn--sm btn--subtle" data-restore-id="' + esc(b.id) + '">この保存を取り消す</button></td></tr>'
              );
            })
            .join("") +
          "</tbody></table></div>" +
          '<p class="field__hint" style="margin-top:8px">※ 取り消すと、そのとき書き換えたファイルが「保存する前」の状態に戻ります。それより後に同じ場所を保存した内容も、いっしょに元に戻ります。戻したあとは、もう一度アップロードしてください。</p>'
        : '<p class="muted">まだバックアップはありません（初めて保存したときに自動で作られます）。</p>') +
      "</div></div>" +
      /* 困ったとき */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>🆘 困ったときは</h3></div></div>' +
      '<div class="panel__body">' +
      '<details class="faq"><summary>保存したのに、スマホで見るとサイトが変わっていない</summary><div>「💾 保存する」はこのパソコンの中だけの変更です。上の手順2〜3で大学サーバーへアップロードしてください。アップロード済みなら、スマホのブラウザでページを再読み込みしてみてください。</div></details>' +
      '<details class="faq"><summary>黒い画面を閉じてしまった／「セッションが無効です」と出る</summary><div>サイトのフォルダにある <code>サイト編集ツールを開く.bat</code> をもう一度ダブルクリックしてください。保存していなかった編集は消えてしまうので、こまめに保存しましょう。</div></details>' +
      '<details class="faq"><summary>間違えて消した・変えてしまった</summary><div>保存する前なら、右上の「↺ 編集を取り消す」で最後に保存した状態に戻せます。保存したあとなら、上の「元に戻す」から取り消せます。</div></details>' +
      '<details class="faq"><summary>どのファイルをアップロードすればいいかわからない</summary><div>手順2の「アップロード用フォルダを作って開く」を押せば、必要なファイルだけが正しいフォルダ構成で入っています。その中身をそのままサーバーの公開フォルダへ入れればOKです。</div></details>' +
      '<details class="faq"><summary>アップロードしてはいけないものは？</summary><div><code>_admin</code> フォルダ、<code>' + esc(upName) + '</code> フォルダ、<code>サイト編集ツールを開く.bat</code>、<code>使い方ガイド（HP更新マニュアル）.txt</code> は、このパソコンで編集するための道具なので、サーバーには入れません（名前が「_」で始まるフォルダは送らない、と覚えてください）。</div></details>' +
      '<details class="faq"><summary>後輩に引き継ぐときは？</summary><div>サイトのフォルダを <b>まるごと</b>（<code>_admin</code> と <code>.bat</code> を含めて）USBメモリや共有ドライブで渡してください。後輩のパソコンでも <code>.bat</code> をダブルクリックするだけで使えます（Node.js が入っていなくても動きます）。FTPの接続先・パスワードは、紙に書いて貼ったりせず、口頭など安全な方法で伝えてください。</div></details>' +
      "</div></div>";

    var saveNow = root.querySelector("#pub-save-now");
    if (saveNow) {
      saveNow.addEventListener("click", async function () {
        await H.saveAllChanges();
        renderPublishTab();
      });
    }

    var exportBtn = root.querySelector("#pub-export");
    if (exportBtn) {
      exportBtn.addEventListener("click", async function () {
        if (APP.dirty && !confirm("まだ保存していない変更があります。保存していない変更はフォルダに入りません。このまま続けますか？")) return;
        exportBtn.disabled = true;
        try {
          var res = await H.apiPost("/_admin/api/export-upload", {});
          APP.uploadFolderReady = true;
          var msg = "「" + (res.dirName || upName) + "」フォルダに " + res.copied.length + " 個のファイルをまとめて開きました。中身をサーバーへドラッグしてください。";
          if (res.missing && res.missing.length) msg += "（見つからなかったファイル: " + res.missing.length + " 個）";
          H.toast(msg, "success");
          renderPublishTab();
        } catch (err) {
          H.toast("フォルダを作れませんでした：" + err.message, "error");
          exportBtn.disabled = false;
        }
      });
    }

    var openBtn = root.querySelector("#pub-open-folder");
    if (openBtn) {
      openBtn.addEventListener("click", function () {
        H.apiPost("/_admin/api/open-folder", { which: "upload" }).catch(function (err) { H.toast(err.message, "error"); });
      });
    }

    var clrBtn = root.querySelector("#btn-clear-changed");
    if (clrBtn) {
      clrBtn.addEventListener("click", async function () {
        if (!confirm("大学サーバーへのアップロードと、スマホでの確認は終わりましたか？\n\n「OK」を押すと、アップロード待ちのリストが空になります（「" + upName + "」フォルダも片付けます）。")) return;
        try {
          await H.apiPost("/_admin/api/clear-changed", {});
          APP.changedFiles = [];
          APP.uploadFolderReady = false;
          H.updateBadges();
          renderPublishTab();
          H.toast("おつかれさまでした！公開が完了しました 🎉", "success");
        } catch (err) {
          H.toast(err.message, "error");
        }
      });
    }

    root.querySelectorAll("[data-restore-id]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-restore-id");
        var b = backups.filter(function (x) { return x.id === id; })[0] || {};
        if (APP.dirty && !confirm("保存していない変更があります。取り消しを実行すると、保存していない変更は消えます。続けますか？")) return;
        if (!confirm("「" + (b.label || id) + "」の保存を取り消して、その前の状態に戻しますか？\n\n（今の状態も、戻す前に自動でバックアップされます）")) return;
        try {
          await H.apiPost("/_admin/api/restore", { backupId: id });
          await H.loadAllData();
          H.toast("元に戻しました。ネットにも反映するには、もう一度アップロードしてください。", "success");
        } catch (err) {
          H.toast(err.message, "error");
        }
      });
    });
  }

  window.KIT_ADMIN_EXTRA = {
    renderExtraTabs: function () {
      renderAnnualTab();
      renderMembersTab();
      renderScheduleTab();
      renderResultsTab();
      renderPublishTab();
    },
    renderPublishTab: renderPublishTab,
    renderScheduleTab: renderScheduleTab
  };
})();
