/* =========================================================
   金沢工業大学 陸上競技部 サイト編集ツール メインスクリプト
   ・データ読込・一括保存・画像WebP自動変換・PDFアップロード
   ・タブ1（お知らせ管理）・タブ2（トップ写真・ギャラリー・各ページ画像）
   ========================================================= */
(function () {
  "use strict";

  if (location.protocol === "file:") {
    var alertEl = document.getElementById("file-protocol-alert");
    if (alertEl) alertEl.hidden = false;
    return;
  }

  var S = window.KIT_ADMIN_SERIALIZER;

  var HTML_FILES = [
    "index.html",
    "news.html",
    "activity.html",
    "member.html",
    "schedule.html",
    "result.html",
    "University Record.html",
    "University Record_woman.html",
    "sinnyusei.html",
    "inquiry.html"
  ];

  /* データファイル（js/data/*.js）と、画面に出す呼び名 */
  var DATA_FILES = [
    { path: "js/data/news.js", label: "お知らせ", ser: function (d) { return S.serializeNewsJs(d.news); } },
    { path: "js/data/members.js", label: "部員紹介", ser: function (d) { return S.serializeMembersJs(d.members); } },
    { path: "js/data/schedule.js", label: "年間予定", ser: function (d) { return S.serializeScheduleJs(d.schedule); } },
    { path: "js/data/results.js", label: "大会結果", ser: function (d) { return S.serializeResultsJs(d.results); } },
    { path: "js/data/records.js", label: "工大記録", ser: function (d) { return S.serializeRecordsJs(d.records); } }
  ];

  var PAGE_LABELS = {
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

  var APP = {
    token: "",
    dirty: false,
    saving: false,
    loaded: false,
    activeTab: "home",
    baselineSer: {},
    baselineHtml: {},
    pending: { files: {}, areas: [] },
    siteBytes: 0,
    uploadDirName: "_アップロード用",
    selectedNewsIdx: 0,
    newsSearch: "",
    scheduleLinkAction: null, // { eventIndex, field: 'news' | 'resultNews' }
    media: { images: [], pdfs: [] },
    backups: [],
    changedFiles: [],
    rawHtml: {},
    data: {
      news: [],
      members: { year: new Date().getFullYear(), members: [] },
      schedule: { year: new Date().getFullYear(), events: [] },
      results: [],
      records: { men: [], women: [] },
      site: null
    }
  };

  window.KIT_ADMIN_APP = APP;

  /* ---------- ユーティリティ ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function versionStamp() {
    var d = new Date();
    return (
      String(d.getFullYear()) +
      pad2(d.getMonth() + 1) +
      pad2(d.getDate()) +
      pad2(d.getHours()) +
      pad2(d.getMinutes())
    );
  }

  function toast(msg, type) {
    var wrap = document.getElementById("toast-container");
    var el = document.createElement("div");
    el.className = "toast" + (type ? " toast--" + type : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transition = "opacity .3s";
      setTimeout(function () { el.remove(); }, 320);
    }, 3600);
  }

  /* ---------- 変更の検出 ----------
     「最後に保存した時点の内容」と「今の内容」をファイルごとに比べ、
     本当に変わったファイルだけを保存・アップロード対象にします。 */
  function memberCountOf(data) {
    return ((data.members && data.members.members) || []).length;
  }

  function serializeAllData() {
    var out = {};
    DATA_FILES.forEach(function (df) { out[df.path] = df.ser(APP.data); });
    return out;
  }

  function buildSiteHtml() {
    // ver = null → ?v= は触らない（変わったデータファイルの分だけ後で個別に更新）
    return S.buildUpdatedHtmlFiles(APP.rawHtml, APP.data.site, memberCountOf(APP.data), null);
  }

  function computePending() {
    var files = {};
    var areas = [];
    var nowSer = serializeAllData();
    DATA_FILES.forEach(function (df) {
      if (nowSer[df.path] !== APP.baselineSer[df.path]) {
        files[df.path] = nowSer[df.path];
        areas.push(df.label);
      }
    });
    if (APP.data.site) {
      var nowHtml = buildSiteHtml();
      HTML_FILES.forEach(function (f) {
        if (nowHtml[f] !== APP.baselineHtml[f]) {
          files[f] = nowHtml[f];
          areas.push(PAGE_LABELS[f] || f);
        }
      });
    }
    return { files: files, areas: areas };
  }

  function resetBaseline() {
    APP.baselineSer = serializeAllData();
    APP.baselineHtml = APP.data.site ? buildSiteHtml() : {};
    APP.pending = { files: {}, areas: [] };
    APP.dirty = false;
    updateSaveState();
    updateBadges();
  }

  var pendingTimer = null;
  function refreshPending() {
    clearTimeout(pendingTimer);
    pendingTimer = null;
    if (!APP.loaded) return;
    try {
      APP.pending = computePending();
    } catch (err) {
      console.error(err);
      APP.pending = { files: {}, areas: ["（変更の確認中にエラー）"] };
    }
    APP.dirty = Object.keys(APP.pending.files).length > 0;
    updateSaveState();
    updateBadges();
  }

  function markDirty() {
    if (!APP.loaded) return;
    APP.dirty = true; // 念のため即座に「未保存」扱い（実際の差分はすぐ下で確認）
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(refreshPending, 220);
    updateBadges();
  }

  function updateSaveState() {
    var el = document.getElementById("save-state");
    var txt = document.getElementById("save-state-text");
    var saveBtn = document.getElementById("btn-save-all");
    var undoBtn = document.getElementById("btn-reload-data");
    if (!el) return;
    var areas = APP.pending.areas || [];
    if (APP.dirty && areas.length) {
      el.className = "save-state save-state--dirty";
      txt.textContent = "● 未保存：" + areas.slice(0, 3).join("・") + (areas.length > 3 ? " ほか" : "");
      el.title = "まだ保存していない変更：\n・" + areas.join("\n・") + "\n\n「💾 保存する」を押すと確定します。";
      if (!APP.saving) saveBtn.disabled = false;
      undoBtn.hidden = false;
    } else {
      el.className = "save-state save-state--clean";
      txt.textContent = "✓ すべて保存済み";
      el.title = "保存していない変更はありません";
      if (!APP.saving) saveBtn.disabled = true;
      undoBtn.hidden = true;
    }
  }

  function updateBadges() {
    document.getElementById("badge-news-count").textContent = APP.data.news.length;
    document.getElementById("badge-member-count").textContent = (APP.data.members.members || []).length;
    document.getElementById("badge-schedule-count").textContent = (APP.data.schedule.events || []).length;
    var chEl = document.getElementById("badge-changed-count");
    var chLen = (APP.changedFiles || []).length;
    chEl.textContent = chLen;
    chEl.hidden = chLen === 0;

    // 部員名オートコンプリート更新
    var dl = document.getElementById("member-names-datalist");
    if (dl) {
      dl.innerHTML = (APP.data.members.members || [])
        .map(function (m) {
          return '<option value="' + esc(m[1]) + '">' + esc(m[0] + "年 / " + m[6]) + "</option>";
        })
        .join("");
    }
  }

  function findMemberGrade(name) {
    var target = String(name || "").replace(/\s+/g, "");
    if (!target) return "";
    var list = APP.data.members.members || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i][1] || "").replace(/\s+/g, "") === target) {
        return String(list[i][0]);
      }
    }
    return "";
  }

  /* ---------- API 通信 ---------- */
  async function apiGet(url) {
    var r = await fetch(url, { cache: "no-store" });
    var j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || "通信エラーが発生しました");
    return j;
  }

  async function apiPost(url, payload) {
    var r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-KIT-Token": APP.token
      },
      body: JSON.stringify(payload)
    });
    var j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || "保存エラーが発生しました");
    return j;
  }

  async function evalDataScript(relPath, globalKey) {
    var r = await fetch("../" + relPath + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(relPath + " の読み込みに失敗しました");
    var code = await r.text();
    var sandboxWin = {};
    var fn = new Function("window", code + "\nreturn window[" + JSON.stringify(globalKey) + "];");
    return fn(sandboxWin);
  }

  async function loadAllData() {
    var info = await apiGet("/_admin/api/info");
    APP.token = info.token;
    APP.media = { images: info.images || [], pdfs: info.pdfs || [] };
    APP.backups = info.backups || [];
    APP.changedFiles = info.changedFiles || [];
    APP.siteBytes = info.siteBytes || 0;
    APP.uploadDirName = info.uploadDirName || APP.uploadDirName;
    APP.engine = info.engine || "";

    var results = await Promise.all([
      evalDataScript("js/data/news.js", "KIT_NEWS"),
      evalDataScript("js/data/members.js", "KIT_MEMBERS"),
      evalDataScript("js/data/schedule.js", "KIT_SCHEDULE"),
      evalDataScript("js/data/results.js", "KIT_RESULTS"),
      evalDataScript("js/data/records.js", "KIT_RECORDS")
    ]);

    APP.data.news = Array.isArray(results[0]) ? results[0] : [];
    APP.data.members = results[1] || { year: new Date().getFullYear(), members: [] };
    APP.data.schedule = results[2] || { year: new Date().getFullYear(), events: [] };
    APP.data.results = Array.isArray(results[3]) ? results[3] : [];
    APP.data.records = results[4] || { men: [], women: [] };

    var htmlMap = {};
    await Promise.all(
      HTML_FILES.map(async function (f) {
        var resp = await fetch("../" + encodeURI(f) + "?t=" + Date.now(), { cache: "no-store" });
        if (!resp.ok) throw new Error(f + " の読み込みに失敗しました");
        htmlMap[f] = await resp.text();
      })
    );
    APP.rawHtml = htmlMap;
    APP.data.site = S.parseHtmlSiteState(htmlMap);

    if (APP.selectedNewsIdx >= APP.data.news.length) APP.selectedNewsIdx = 0;
    APP.loaded = true;
    resetBaseline();
    renderAllTabs();
    switchTab(APP.activeTab);
  }

  async function refreshInfo() {
    try {
      var info = await apiGet("/_admin/api/info");
      APP.media = { images: info.images || [], pdfs: info.pdfs || [] };
      APP.backups = info.backups || [];
      APP.changedFiles = info.changedFiles || [];
      APP.siteBytes = info.siteBytes || APP.siteBytes;
      updateBadges();
    } catch (_) {}
  }

  /* ---------- 画像の自動WebP変換＆アップロード ---------- */
  function sanitizeAsciiSlug(str, fallback) {
    var s = String(str || "")
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase();
    return s ? s.slice(0, 28) : fallback || "file";
  }

  function uniqueUploadPath(dir, baseName, ext) {
    var existing = new Set(
      APP.media.images
        .concat(APP.media.pdfs)
        .map(function (m) { return m.path.toLowerCase(); })
    );
    var stamp = todayStr().replace(/-/g, "");
    var slug = sanitizeAsciiSlug(baseName, "photo");
    var n = 1;
    var candidate = dir + "/" + stamp + "_" + slug + "." + ext;
    while (existing.has(candidate.toLowerCase())) {
      n++;
      candidate = dir + "/" + stamp + "_" + slug + "_" + pad2(n) + "." + ext;
    }
    return candidate;
  }

  function loadImageFromFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("画像ファイルを読み込めませんでした: " + file.name));
      };
      img.src = url;
    });
  }

  async function convertAndUploadImage(file, subdir, prefixHint, maxDim) {
    var limit = maxDim || 1600;
    var img = await loadImageFromFile(file);
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (w > limit || h > limit) {
      var scale = limit / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, w, h);

    var dataUrl = canvas.toDataURL("image/webp", 0.86);
    var ext = "webp";
    if (!/^data:image\/webp/i.test(dataUrl)) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      ext = "jpg";
    }
    var origStem = String(file.name || "").replace(/\.[^.]+$/, "");
    var relPath = uniqueUploadPath(subdir || "img/news", prefixHint || origStem, ext);

    var res = await apiPost("/_admin/api/upload", {
      path: relPath,
      base64: dataUrl
    });
    APP.media.images.unshift({ path: res.path, size: res.size, mtime: Date.now() });
    APP.changedFiles = res.changedFiles || APP.changedFiles;
    updateBadges();
    var beforeKb = Math.max(1, Math.round(file.size / 1024));
    var afterKb = Math.max(1, Math.round(res.size / 1024));
    toast("写真を保存しました (" + beforeKb + "KB → " + afterKb + "KB / " + res.path + ")", "success");
    return res.path;
  }

  async function uploadPdfFile(file, subdir, prefixHint) {
    var base64 = await new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("PDFの読み込みに失敗しました")); };
      reader.readAsDataURL(file);
    });
    var origStem = String(file.name || "").replace(/\.[^.]+$/, "");
    var relPath = uniqueUploadPath(subdir || "file/news", prefixHint || origStem || "doc", "pdf");
    var res = await apiPost("/_admin/api/upload", {
      path: relPath,
      base64: base64
    });
    APP.media.pdfs.unshift({ path: res.path, size: res.size, mtime: Date.now() });
    APP.changedFiles = res.changedFiles || APP.changedFiles;
    updateBadges();
    toast("PDFを保存しました (" + res.path + ")", "success");
    return { path: res.path, defaultLabel: origStem || "添付PDF" };
  }

  /* ---------- メディア選択モーダル ---------- */
  var mediaModalCallback = null;
  var mediaModalMode = "image";

  function openMediaPicker(mode, onSelect) {
    mediaModalMode = mode || "image";
    mediaModalCallback = onSelect;
    var modal = document.getElementById("media-modal");
    document.getElementById("media-modal-title").textContent =
      mediaModalMode === "pdf" ? "サイト内のPDFファイルから選ぶ" : "サイト内の写真から選ぶ";
    document.getElementById("media-search").value = "";
    renderMediaGrid("");
    modal.showModal();
  }

  function renderMediaGrid(q) {
    var grid = document.getElementById("media-grid");
    var query = String(q || "").trim().toLowerCase();
    var items = (mediaModalMode === "pdf" ? APP.media.pdfs : APP.media.images).filter(function (m) {
      return !query || m.path.toLowerCase().indexOf(query) >= 0;
    });
    if (!items.length) {
      grid.innerHTML = '<p class="muted" style="grid-column:1/-1;padding:24px;text-align:center">該当するファイルがありません</p>';
      return;
    }
    grid.innerHTML = items
      .map(function (m) {
        return (
          '<button type="button" class="media-tile" data-pick-path="' +
          esc(m.path) +
          '">' +
          '<div class="media-tile__thumb">' +
          (mediaModalMode === "pdf"
            ? "<span>PDF</span>"
            : '<img src="../' + esc(m.path) + '?t=' + Math.round(m.mtime || 0) + '" alt="" loading="lazy">') +
          "</div>" +
          '<div class="media-tile__name">' +
          esc(m.path) +
          "</div></button>"
        );
      })
      .join("");
  }

  document.getElementById("media-search").addEventListener("input", function (e) {
    renderMediaGrid(e.target.value);
  });

  document.getElementById("media-grid").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-pick-path]");
    if (!btn) return;
    var p = btn.getAttribute("data-pick-path");
    document.getElementById("media-modal").close();
    if (mediaModalCallback) mediaModalCallback(p);
  });

  /* ---------- 汎用モーダル ---------- */
  function openGenericModal(title, htmlContent, setupFn) {
    var modal = document.getElementById("generic-modal");
    document.getElementById("generic-modal-title").textContent = title;
    var body = document.getElementById("generic-modal-body");
    body.innerHTML = htmlContent;
    if (setupFn) setupFn(body, modal);
    modal.showModal();
  }

  /* ---------- 一括保存処理 ---------- */
  async function saveAllChanges(customLabel) {
    if (APP.saving) return;
    // お知らせIDの重複・空チェック
    var seenIds = new Set();
    for (var i = 0; i < APP.data.news.length; i++) {
      var item = APP.data.news[i];
      if (!String(item.title || "").trim()) {
        toast("お知らせのタイトルが空の項目があります（" + (i + 1) + "件目）", "error");
        switchTab("news");
        APP.selectedNewsIdx = i;
        renderNewsTab();
        return;
      }
      if (!String(item.id || "").trim()) {
        item.id = (item.date || todayStr()).replace(/-/g, "") + "-news-" + (i + 1);
      }
      if (seenIds.has(item.id)) {
        item.id = item.id + "-" + (i + 1);
      }
      seenIds.add(item.id);
    }

    // 日付の新しい順に自動整列（現在選択中の記事を追跡）
    var currentNewsRef = APP.data.news[APP.selectedNewsIdx];
    APP.data.news.sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    if (currentNewsRef) {
      var newIdx = APP.data.news.indexOf(currentNewsRef);
      if (newIdx >= 0) APP.selectedNewsIdx = newIdx;
    }

    // 今の内容と「最後に保存した内容」を比べて、変わったファイルだけを集める
    refreshPending();
    var pending = APP.pending;
    var filesPayload = {};
    Object.keys(pending.files).forEach(function (k) { filesPayload[k] = pending.files[k]; });
    if (!Object.keys(filesPayload).length) {
      toast("保存が必要な変更はありません（すべて保存済みです）");
      return false;
    }

    // データファイル（例: お知らせ）が変わったら、それを読み込んでいるページの ?v= だけ新しくする
    // → 見る人のブラウザに古いデータが残らないようにするため
    var ver = versionStamp();
    DATA_FILES.forEach(function (df) {
      if (!filesPayload[df.path]) return;
      HTML_FILES.forEach(function (f) {
        var base = filesPayload[f] || APP.rawHtml[f];
        if (!base || !S.referencesAsset(base, df.path)) return;
        var bumped = S.bumpAssetVersion(base, df.path, ver);
        if (bumped !== base) filesPayload[f] = bumped;
      });
    });

    APP.saving = true;
    var saveBtn = document.getElementById("btn-save-all");
    saveBtn.disabled = true;
    saveBtn.textContent = "保存中…";

    try {
      var areaText = pending.areas.join("・");
      var res = await apiPost("/_admin/api/save", {
        label: customLabel || areaText + " を保存",
        files: filesPayload
      });

      Object.keys(filesPayload).forEach(function (k) {
        if (HTML_FILES.indexOf(k) >= 0) APP.rawHtml[k] = filesPayload[k];
      });
      APP.backups = res.backups || APP.backups;
      APP.changedFiles = res.changedFiles || APP.changedFiles;
      APP.saving = false;
      resetBaseline();
      renderAllTabs();
      refreshInfo();
      toast(
        "保存しました（" + areaText + "）。このパソコンのサイトに反映済みです。ネットに出すときは「🚀 ネットに公開する」へ。",
        "success"
      );
      return true;
    } catch (err) {
      toast("保存できませんでした：" + (err.message || String(err)), "error");
      return false;
    } finally {
      APP.saving = false;
      saveBtn.textContent = "💾 保存する";
      updateSaveState();
    }
  }

  /* =========================================================
     TAB 1: お知らせ管理
     ========================================================= */
  function createBlankNews(templateType) {
    var d = todayStr();
    var compact = d.replace(/-/g, "");
    var base = {
      id: compact + "-info-" + Math.floor(100 + Math.random() * 900),
      date: d,
      category: "お知らせ",
      title: "",
      summary: "",
      body: [""],
      photos: []
    };
    if (templateType === "result") {
      base.id = compact + "-meet-result";
      base.category = "大会結果";
      base.meet = { name: "", date: "", place: "" };
      base.entriesTitle = "入賞者の記録";
      base.entries = [["男子", "", "決勝", "", "", "", "", "", ""]];
      base.links = [{ label: "大会結果ページへ", url: "result.html" }];
    } else if (templateType === "ekiden") {
      base.id = compact + "-ekiden-result";
      base.category = "大会結果";
      base.meet = { name: "", date: "", place: "" };
      base.ekiden = {
        title: "金沢工業大学の区間記録",
        division: "",
        rank: "",
        total: "",
        distance: "",
        legs: [
          [1, "", "", "", "", "", "", ""],
          [2, "", "", "", "", "", "", ""],
          [3, "", "", "", "", "", "", ""],
          [4, "", "", "", "", "", "", ""],
          [5, "", "", "", "", "", "", ""]
        ],
        note: ""
      };
      base.links = [
        { label: "大会結果ページへ", url: "result.html" },
        { label: "年間予定を見る", url: "schedule.html" }
      ];
    } else if (templateType === "preview") {
      base.id = compact + "-meet-preview";
      base.category = "大会情報";
      base.meet = { name: "", date: "", place: "" };
      base.timetableDays = ["1日目"];
      base.timetable = [[1, "10:00", "男子", "100m", "予選"]];
      base.entries = [["男子", "100m", "予選", "", "", "", "", "", ""]];
      base.links = [{ label: "年間予定を見る", url: "schedule.html" }];
      base._openAtt = true; // 競技日程PDFなどを添付することが多い
    }
    // 大会のお知らせは、最初から「大会名・日程・会場」の欄を開いておく
    if (templateType === "result" || templateType === "ekiden" || templateType === "preview") base._openMeet = true;
    return base;
  }

  function renderNewsList() {
    var listEl = document.getElementById("news-list-items");
    var q = APP.newsSearch.trim().toLowerCase();
    var html = APP.data.news
      .map(function (n, idx) {
        var hay = (n.title + " " + (n.summary || "") + " " + (n.body || []).join(" ") + " " + n.date).toLowerCase();
        if (q && hay.indexOf(q) < 0) return "";
        var thumb = n.photos && n.photos[0] ? n.photos[0].file : "";
        var isAct = idx === APP.selectedNewsIdx;
        var badgeCls = n.category === "大会結果" ? "badge badge--gold" : "badge";
        return (
          '<div class="news-item-row' +
          (isAct ? " is-active" : "") +
          '" data-news-idx="' +
          idx +
          '">' +
          '<div class="news-item-row__thumb">' +
          (thumb ? '<img src="../' + esc(thumb) + '" alt="" loading="lazy">' : n.link ? "🔗" : "📝") +
          "</div>" +
          "<div>" +
          '<div class="news-item-row__meta"><span>' +
          esc(n.date) +
          '</span><span class="' +
          badgeCls +
          '">' +
          esc(n.category) +
          "</span></div>" +
          '<div class="news-item-row__title">' +
          esc(n.title || "（無題のお知らせ）") +
          "</div>" +
          "</div></div>"
        );
      })
      .join("");

    listEl.innerHTML = html || '<p class="muted" style="padding:24px;text-align:center">お知らせがありません</p>';
  }

  /* 駅伝の秒数変換補助 */
  function parseTimeSec(str) {
    var s = String(str || "").trim();
    if (!s) return null;
    var parts = s.split(":").map(Number);
    if (parts.some(isNaN)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function formatTimeSec(sec) {
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = Math.round(sec % 60);
    if (h > 0) return h + ":" + pad2(m) + ":" + pad2(s);
    return m + ":" + pad2(s);
  }

  function formatJapaneseDateRange(start, end) {
    var w = ["日", "月", "火", "水", "木", "金", "土"];
    var p1 = String(start || "").split("-");
    if (p1.length !== 3) return "";
    var d1 = new Date(+p1[0], +p1[1] - 1, +p1[2]);
    var s = d1.getFullYear() + "年" + (d1.getMonth() + 1) + "月" + d1.getDate() + "日（" + w[d1.getDay()] + "）";
    if (end && end !== start) {
      var p2 = String(end).split("-");
      if (p2.length === 3) {
        var d2 = new Date(+p2[0], +p2[1] - 1, +p2[2]);
        s += "・" + (d2.getMonth() !== d1.getMonth() ? d2.getMonth() + 1 + "月" : "") + d2.getDate() + "日（" + w[d2.getDay()] + "）";
      }
    }
    return s;
  }

  /* お知らせの「新しく書く」で選べる種類 */
  var NEWS_TEMPLATES = [
    { key: "preview", icon: "📢", title: "大会の前のお知らせ", desc: "出場する選手の一覧・競技の時間割・PDFの添付ができます。" },
    { key: "result", icon: "🏅", title: "大会の結果報告", desc: "入賞者の記録の表と写真。大会結果ページへの追加もボタン1つ。" },
    { key: "ekiden", icon: "🎽", title: "駅伝の結果報告", desc: "区間記録の表。区間タイムから通過記録・総合記録を自動計算。" },
    { key: "normal", icon: "📝", title: "ふつうのお知らせ", desc: "文章と写真だけ。活動報告・お礼・部員募集など。" },
    { key: "link", icon: "🔗", title: "リンクだけ", desc: "一覧に出して、クリックで別ページ（例：大会結果ページ）へ移動させるだけ。" }
  ];

  function addNewsFromTemplate(key) {
    var item = createBlankNews(key === "link" ? "normal" : key);
    if (key === "link") {
      item.link = "result.html";
      delete item.body;
      delete item.photos;
    }
    APP.data.news.unshift(item);
    APP.selectedNewsIdx = 0;
    APP.newsSearch = "";
    var s = document.getElementById("news-search");
    if (s) s.value = "";
    markDirty();
    switchTab("news");
    renderNewsTab();
    var t = document.getElementById("ne-title");
    if (t) t.focus();
    toast("新しいお知らせを作りました。タイトルから入力してください", "success");
  }

  function openNewNewsChooser() {
    openGenericModal(
      "どんなお知らせを書きますか？",
      '<p class="muted" style="margin-bottom:14px">種類を選ぶと、必要な入力欄があらかじめ用意された状態で始められます。あとから欄を足したり消したりもできます。</p>' +
        '<div class="choice-grid">' +
        NEWS_TEMPLATES.map(function (t) {
          return (
            '<button type="button" class="choice" data-pick-tpl="' + t.key + '">' +
            '<span class="choice__icon">' + t.icon + "</span>" +
            '<span class="choice__title">' + esc(t.title) + "</span>" +
            '<span class="choice__desc">' + esc(t.desc) + "</span></button>"
          );
        }).join("") +
        "</div>",
      function (body, modal) {
        body.querySelectorAll("[data-pick-tpl]").forEach(function (b) {
          b.addEventListener("click", function () {
            modal.close();
            addNewsFromTemplate(b.getAttribute("data-pick-tpl"));
          });
        });
      }
    );
  }

  /* 大学サーバーの規約：営利目的のサイトへのリンクは禁止 → 外部URLには注意を出す */
  function externalLinkWarning(url) {
    var u = String(url || "").trim();
    if (!/^https?:\/\//i.test(u)) return "";
    var host = "";
    try { host = new URL(u).hostname.toLowerCase(); } catch (_) { return "⚠ URLの形が正しくありません"; }
    if (/(^|\.)kanazawa-it\.ac\.jp$/.test(host)) return "";
    if (/\.(ac|go|lg|ed)\.jp$/.test(host)) return "";
    if (/(^|\.)(jaaf\.or\.jp|iaaf\.org)$/.test(host) || /\.or\.jp$/.test(host)) return "";
    return "⚠ 外部サイトへのリンクです。大学サーバーの規約で、SNS・企業・記録速報サイトなど営利目的のサイトへのリンクは禁止されています。";
  }

  function optBoxHtml(key, icon, title, sub, hasData, isOpen, innerHtml) {
    return (
      '<div class="opt-box">' +
      '<div class="opt-box__head" data-toggle-opt="' + key + '">' +
      '<span class="opt-box__title">' + icon + " " + title +
      (hasData ? ' <span class="badge badge--gold">入力あり</span>' : "") +
      (sub ? "<small>" + sub + "</small>" : "") +
      "</span>" +
      '<span class="opt-box__toggle">' + (isOpen ? "▲ 閉じる" : "▼ 開いて入力") + "</span></div>" +
      (isOpen ? innerHtml : "") +
      "</div>"
    );
  }

  function renderNewsEditor() {
    var panel = document.getElementById("news-editor-panel");
    var n = APP.data.news[APP.selectedNewsIdx];
    if (!n) {
      panel.innerHTML =
        '<div class="panel__body" style="padding:48px;text-align:center"><p class="muted" style="margin-bottom:14px">お知らせがまだありません。</p>' +
        '<button type="button" class="btn btn--accent btn--lg" id="btn-empty-new">＋ 新しく書く</button></div>';
      var eb = panel.querySelector("#btn-empty-new");
      if (eb) eb.addEventListener("click", openNewNewsChooser);
      return;
    }

    var isLinkOnly = n.link !== undefined && n.link !== null;
    var hasMeetData = Boolean(n.meet && (n.meet.name || n.meet.date || n.meet.place));
    var hasEntriesData = Boolean((n.entries && n.entries.length) || (n.timetable && n.timetable.length));
    var hasEkidenData = Boolean(n.ekiden && n.ekiden.legs && n.ekiden.legs.length);
    var hasAttData = Boolean(n.attachments && n.attachments.length);
    var hasLinksData = Boolean(n.links && n.links.length);

    var showMeet = n._openMeet !== undefined ? Boolean(n._openMeet) : hasMeetData;
    var showEntries = n._openEntries !== undefined ? Boolean(n._openEntries) : hasEntriesData;
    var showEkiden = n._openEkiden !== undefined ? Boolean(n._openEkiden) : hasEkidenData;
    var showAtt = n._openAtt !== undefined ? Boolean(n._openAtt) : hasAttData;
    var showLinks = n._openLinks !== undefined ? Boolean(n._openLinks) : hasLinksData;

    var CAT_PRESETS = ["お知らせ", "大会情報", "大会結果"];
    var isCustomCat = CAT_PRESETS.indexOf(n.category) < 0;

    var schedOpts =
      '<option value="">▼ 年間予定の大会から選ぶと、下の3つが自動で入ります…</option>' +
      (APP.data.schedule.events || [])
        .map(function (ev, idx) {
          return '<option value="' + idx + '">' + esc(ev.start + "　" + ev.name) + "</option>";
        })
        .join("");

    var linkWarn = isLinkOnly ? externalLinkWarning(n.link) : "";

    panel.innerHTML =
      '<div class="panel__head">' +
      '<div><h3>お知らせを編集</h3><p class="muted">入力すると下の「見え方」にすぐ反映されます。終わったら右上の「💾 保存する」。</p></div>' +
      '<div class="btn-row">' +
      (!isLinkOnly && n.id ? '<button type="button" class="btn btn--sm btn--subtle" id="btn-preview-this-news">👀 サイトで確認</button>' : "") +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-dup-news" title="この記事をコピーして新しい記事を作ります">📄 コピーして新規</button>' +
      '<button type="button" class="btn btn--sm btn--danger" id="btn-del-news">🗑 削除</button>' +
      "</div></div>" +
      '<div class="panel__body">' +
      /* STEP 1 */
      '<div class="step">' +
      '<div class="step__head"><span class="step__num">1</span><div><div class="step__title">いつ・何のお知らせ？</div></div></div>' +
      '<div class="form-grid">' +
      '<div class="form-row">' +
      '<div class="field"><label>掲載日 <span class="req">必須</span></label><input type="date" id="ne-date" class="input" value="' +
      esc(n.date || todayStr()) +
      '"><span class="field__hint">新しい日付のものほど上に表示されます</span></div>' +
      '<div class="field"><label>種類 <span class="req">必須</span></label>' +
      '<div class="seg">' +
      CAT_PRESETS.map(function (c) {
        return '<button type="button" class="seg__btn' + (n.category === c ? " is-selected" : "") + '" data-cat="' + c + '">' + c + "</button>";
      }).join("") +
      '<button type="button" class="seg__btn' + (isCustomCat ? " is-selected" : "") + '" data-cat="__custom">その他</button>' +
      "</div>" +
      '<input type="text" id="ne-category" class="input input--sm" value="' + esc(n.category || "") + '" placeholder="種類の名前（例：部員募集）"' + (isCustomCat ? "" : " hidden") + ">" +
      "</div></div>" +
      '<div class="field"><label>タイトル <span class="req">必須</span></label>' +
      '<input type="text" id="ne-title" class="input input--title" value="' +
      esc(n.title || "") +
      '" placeholder="例：北信越学生陸上競技選手権大会で4名が入賞しました"></div>' +
      '<div class="field"><label>お知らせの形</label>' +
      '<div class="choice-grid choice-grid--compact">' +
      '<button type="button" class="choice' + (!isLinkOnly ? " is-selected" : "") + '" data-mode="detail"><span class="choice__icon">📄</span><span class="choice__title">記事ページを作る</span><span class="choice__desc">文章・写真・表を載せる（ふつうはこちら）</span></button>' +
      '<button type="button" class="choice' + (isLinkOnly ? " is-selected" : "") + '" data-mode="link"><span class="choice__icon">🔗</span><span class="choice__title">別のページへ移動するだけ</span><span class="choice__desc">一覧でクリックすると指定のページが開く</span></button>' +
      "</div></div>" +
      (isLinkOnly
        ? '<div class="field"><label>クリックしたときに開くページ <span class="req">必須</span></label>' +
          '<input type="text" id="ne-link" class="input" value="' + esc(n.link || "") + '" placeholder="例：result.html">' +
          '<span class="field__hint">サイト内のページ名（result.html＝大会結果、schedule.html＝年間予定、University%20Record.html＝工大記録）を入れるのが基本です。</span>' +
          '<span class="warn-text" id="ne-link-warn"' + (linkWarn ? "" : " hidden") + ">" + esc(linkWarn) + "</span></div>"
        : "") +
      "</div></div>" +
      (isLinkOnly
        ? ""
        : /* STEP 2 */
          '<div class="step">' +
          '<div class="step__head"><span class="step__num">2</span><div><div class="step__title">本文と写真</div><div class="step__sub">記事ページに表示される内容です</div></div></div>' +
          '<div class="form-grid">' +
          '<div class="field"><label>本文</label>' +
          '<textarea id="ne-body" class="textarea" rows="7" placeholder="ここに本文を入力します。&#10;改行すると、次の段落になります。">' +
          esc((n.body || []).join("\n")) +
          "</textarea>" +
          '<span class="field__hint">改行するとそこで段落が分かれます（空の行は自動で詰められます）。</span></div>' +
          '<div class="field"><label>一覧に出る短い説明 <span class="opt">空欄でもOK</span> ' +
          '<button type="button" class="btn btn--sm btn--subtle" id="btn-auto-summary">本文の書き出しから作る</button></label>' +
          '<input type="text" id="ne-summary" class="input" value="' +
          esc(n.summary || "") +
          '" placeholder="お知らせ一覧で、タイトルの下に出る1〜2文"></div>' +
          '<div class="field">' +
          '<label>写真 <span class="opt">何枚でもOK</span></label>' +
          '<div class="dropzone" id="ne-photo-drop">' +
          '<p class="dropzone__title">📷 ここに写真をドラッグ＆ドロップ（またはクリックして選ぶ）</p>' +
          '<p class="dropzone__sub">スマホの大きな写真でもOK。自動で軽く（WebP形式に）して保存します。1枚目が一覧の小さい写真になります。</p>' +
          '<input type="file" id="ne-photo-input" accept="image/*" multiple hidden>' +
          "</div>" +
          '<div style="margin-top:8px"><button type="button" class="btn btn--sm btn--subtle" id="btn-pick-existing-news-photo">📁 前に使った写真から選ぶ</button></div>' +
          '<div class="photo-cards" id="ne-photo-list">' +
          (n.photos || [])
            .map(function (ph, pIdx) {
              return (
                '<div class="photo-card">' +
                '<div class="photo-card__preview">' +
                (pIdx === 0 ? '<span class="photo-card__thumb-badge">一覧の写真</span>' : "") +
                '<img src="../' + esc(ph.file) + '" alt=""></div>' +
                '<div class="field"><label>写真の説明 <span class="opt">空欄でもOK</span></label>' +
                '<input type="text" class="input input--sm" data-photo-cap="' + pIdx + '" value="' + esc(ph.caption || "") + '" placeholder="例：レース後の集合写真">' +
                '<span class="field__hint">写真の下と、拡大したときに表示されます</span></div>' +
                '<div class="photo-card__actions">' +
                '<button type="button" class="btn btn--sm btn--subtle" data-photo-move="' + pIdx + ':-1"' + (pIdx === 0 ? " disabled" : "") + ">↑ 前へ</button>" +
                '<button type="button" class="btn btn--sm btn--subtle" data-photo-move="' + pIdx + ':1"' + (pIdx === (n.photos || []).length - 1 ? " disabled" : "") + ">↓ 後ろへ</button>" +
                '<button type="button" class="btn btn--sm btn--danger" data-photo-del="' + pIdx + '">外す</button>' +
                "</div></div>"
              );
            })
            .join("") +
          "</div></div>" +
          "</div></div>" +
          /* STEP 3 */
          '<div class="step">' +
          '<div class="step__head"><span class="step__num">3</span><div><div class="step__title">大会の情報 <span class="opt">大会に関するお知らせのときだけ</span></div><div class="step__sub">使うものだけ開いて入力してください。開かなければ何も表示されません。</div></div></div>' +
          optBoxHtml("_openMeet", "🏟️", "大会名・日程・会場", "記事の上に大会の情報を表示", hasMeetData, showMeet,
            '<div class="opt-box__body"><div class="form-grid">' +
              '<div class="field"><label>年間予定から選ぶ <span class="opt">便利</span></label>' +
              '<select id="ne-sched-pick" class="select">' + schedOpts + "</select>" +
              '<span class="field__hint">選ぶと、年間予定の大会にも「この記事を見る」ボタンが自動でつきます（種類が「大会結果」なら結果ボタン、それ以外なら事前案内ボタン）。</span></div>' +
              '<div class="form-row">' +
              '<div class="field" style="grid-column:1 / -1"><label>大会名</label><input type="text" id="ne-meet-name" class="input" value="' + esc((n.meet && n.meet.name) || "") + '" placeholder="例：第100回北信越学生陸上競技対校選手権大会"></div>' +
              '<div class="field"><label>日程（表示する文字）</label><input type="text" id="ne-meet-date" class="input" value="' + esc((n.meet && n.meet.date) || "") + '" placeholder="例：2026年5月23日（土）・24日（日）"></div>' +
              '<div class="field"><label>会場</label><input type="text" id="ne-meet-place" class="input" value="' + esc((n.meet && n.meet.place) || "") + '" placeholder="例：西部緑地公園陸上競技場"></div>' +
              "</div>" +
              '<div class="btn-row"><button type="button" class="btn btn--sm btn--subtle" id="btn-push-to-results">🏆 この大会を「大会結果ページ」にも追加する</button>' +
              '<span class="field__hint">入賞者の表（順位8位まで）が入力済みなら、その内容も一緒に追加されます。</span></div>' +
              "</div></div>") +
          optBoxHtml("_openEntries", "🏃", "出場選手・結果の表 ／ 競技の時間割", "大会前は出場選手、大会後は結果の表として表示", hasEntriesData, showEntries, buildEntriesOptHtml(n)) +
          optBoxHtml("_openEkiden", "🎽", "駅伝の区間記録", "区・距離・選手・タイムの表", hasEkidenData, showEkiden, buildEkidenOptHtml(n)) +
          optBoxHtml("_openAtt", "📎", "PDF・画像の添付", "競技日程表・エントリー一覧など（ボタンで開ける）", hasAttData, showAtt, buildAttachmentsOptHtml(n)) +
          optBoxHtml("_openLinks", "🔗", "記事の下のボタン", "「大会結果ページへ」などの移動ボタン", hasLinksData, showLinks, buildLinksOptHtml(n)) +
          "</div>" +
          /* 詳しい設定 */
          '<details class="faq" style="margin-top:4px"><summary>⚙ 詳しい設定（ふつうは触らなくてOK）</summary><div>' +
          '<div class="field"><label>記事ID（この記事のURLの一部になる英数字）</label>' +
          '<input type="text" id="ne-id" class="input input--sm" style="max-width:380px" value="' + esc(n.id || "") + '">' +
          '<span class="field__hint">自動で決まります。年間予定・大会結果ページからこの記事へのリンクに使われるので、公開後は変えないでください。</span></div>' +
          "</div></details>") +
      buildInlineNewsPreviewHtml(n) +
      "</div>";

    bindNewsEditorEvents(panel, n);
  }

  function buildEntriesOptHtml(n) {
    var entries = n.entries || [];
    var tt = n.timetable || [];
    var ttDays = (n.timetableDays || []).join(", ");
    return (
      '<div class="opt-box__body"><div class="form-grid">' +
      '<div class="form-row">' +
      '<div class="field"><label>表の見出し <span class="opt">空欄でもOK</span></label>' +
      '<input type="text" id="ne-entries-title" class="input input--sm" value="' +
      esc(n.entriesTitle || "") +
      '" placeholder="空欄なら「金工大の出場選手」/「金工大の結果」"></div>' +
      '<div class="field"><label>表の下の注意書き <span class="opt">空欄でもOK</span></label>' +
      '<input type="text" id="ne-entries-note" class="input input--sm" value="' +
      esc(n.entriesNote || "") +
      '" placeholder="例：入賞者（8位以内）のみ掲載しています。"></div>' +
      "</div>" +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<span class="field__hint">大会前：「結果」「順位」は空欄のまま → <b>出場選手の一覧</b>として表示。<br>大会後：「結果」「順位」を入れる → <b>結果の表</b>に切り替わります。氏名は部員名簿から候補が出て、学年も自動で入ります。</span>' +
      '<div style="display:flex;gap:6px">' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-paste-entries">📋 Excelからまとめて貼り付け</button>' +
      '<button type="button" class="btn btn--sm btn--accent" id="btn-add-entry-row">＋ 1行追加</button>' +
      "</div></div>" +
      '<div class="table-wrap"><table class="edit-table" style="min-width:900px"><thead><tr>' +
      '<th style="width:78px">男女</th><th style="width:110px">種目</th><th style="width:110px">ラウンド</th><th style="width:56px">組</th>' +
      '<th style="min-width:140px">氏名</th><th style="width:58px">学年</th><th style="width:96px">申告記録</th><th style="width:96px">結果</th><th style="width:62px">順位</th><th style="width:48px"></th>' +
      "</tr></thead><tbody>" +
      entries
        .map(function (r, idx) {
          return (
            "<tr>" +
            '<td><select data-ent="' + idx + ':0"><option value="男子"' + (r[0] !== "女子" ? " selected" : "") + '>男子</option><option value="女子"' + (r[0] === "女子" ? " selected" : "") + ">女子</option></select></td>" +
            '<td><input type="text" data-ent="' + idx + ':1" value="' + esc(r[1]) + '" placeholder="800m"></td>' +
            '<td><input type="text" data-ent="' + idx + ':2" value="' + esc(r[2]) + '" placeholder="決勝/予選"></td>' +
            '<td><input type="text" data-ent="' + idx + ':3" value="' + esc(r[3]) + '" placeholder="1"></td>' +
            '<td><input type="text" list="member-names-datalist" data-ent="' + idx + ':4" value="' + esc(r[4]) + '" placeholder="氏名"></td>' +
            '<td><input type="text" data-ent="' + idx + ':5" value="' + esc(r[5]) + '" placeholder="1"></td>' +
            '<td><input type="text" data-ent="' + idx + ':6" value="' + esc(r[6]) + '" placeholder="1:58.00"></td>' +
            '<td><input type="text" data-ent="' + idx + ':7" value="' + esc(r[7]) + '" placeholder="1:59.79"></td>' +
            '<td><input type="text" data-ent="' + idx + ':8" value="' + esc(r[8]) + '" placeholder="2"></td>' +
            '<td><button type="button" class="btn btn--sm btn--danger" data-ent-del="' + idx + '">✕</button></td>' +
            "</tr>"
          );
        })
        .join("") +
      "</tbody></table></div>" +
      /* 競技日程 (任意) */
      '<div style="border-top:1px dashed var(--line);padding-top:12px;margin-top:4px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
      '<label class="field__label">競技の時間割 <span class="opt">大会前のお知らせで使う</span></label>' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-add-tt-row">＋ 時刻を1行追加</button></div>' +
      '<div class="field" style="margin-bottom:8px"><label>日ごとのタブの名前（「,」で区切る）</label>' +
      '<input type="text" id="ne-tt-days" class="input input--sm" value="' +
      esc(ttDays) +
      '" placeholder="10/24（土）, 10/25（日）"></div>' +
      (tt.length
        ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:80px">何日目</th><th style="width:96px">時刻</th><th style="width:86px">男女</th><th>種目</th><th>ラウンド</th><th style="width:48px"></th></tr></thead><tbody>' +
          tt
            .map(function (r, idx) {
              return (
                "<tr>" +
                '<td><input type="number" min="1" max="5" data-tt="' + idx + ':0" value="' + esc(r[0] || 1) + '"></td>' +
                '<td><input type="text" data-tt="' + idx + ':1" value="' + esc(r[1]) + '" placeholder="10:25"></td>' +
                '<td><select data-tt="' + idx + ':2"><option value="男子"' + (r[2] !== "女子" ? " selected" : "") + '>男子</option><option value="女子"' + (r[2] === "女子" ? " selected" : "") + ">女子</option></select></td>" +
                '<td><input type="text" data-tt="' + idx + ':3" value="' + esc(r[3]) + '" placeholder="1500m"></td>' +
                '<td><input type="text" data-tt="' + idx + ':4" value="' + esc(r[4]) + '" placeholder="予選"></td>' +
                '<td><button type="button" class="btn btn--sm btn--danger" data-tt-del="' + idx + '">✕</button></td></tr>'
              );
            })
            .join("") +
          "</tbody></table></div>"
        : "") +
      "</div></div></div>"
    );
  }

  function buildEkidenOptHtml(n) {
    var ek = n.ekiden || { title: "金沢工業大学の区間記録", division: "", rank: "", total: "", distance: "", legs: [], note: "" };
    var legs = ek.legs || [];
    return (
      '<div class="opt-box__body"><div class="form-grid">' +
      '<div class="form-row">' +
      '<div class="field"><label>部門 <span class="opt">空欄でもOK</span></label><input type="text" id="ne-ek-div" class="input input--sm" value="' + esc(ek.division || "") + '" placeholder="例：1部 / 男子一般の部"></div>' +
      '<div class="field"><label>総合順位（数字だけ）</label><input type="text" id="ne-ek-rank" class="input input--sm" value="' + esc(ek.rank || "") + '" placeholder="例：5"></div>' +
      '<div class="field"><label>総合記録</label><input type="text" id="ne-ek-total" class="input input--sm" value="' + esc(ek.total || "") + '" placeholder="例：2:24:00"></div>' +
      '<div class="field"><label>総距離</label><input type="text" id="ne-ek-dist" class="input input--sm" value="' + esc(ek.distance || "") + '" placeholder="例：42.195km"></div>' +
      "</div>" +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-calc-ekiden-splits" title="区間記録を上から足していき、通過記録と総合記録を入れます">⏱️ 区間記録から通過記録・総合記録を計算</button>' +
      '<button type="button" class="btn btn--sm btn--accent" id="btn-add-ek-leg">＋ 区間を追加</button>' +
      "</div>" +
      '<div class="table-wrap"><table class="edit-table" style="min-width:880px"><thead><tr>' +
      '<th style="width:60px">区</th><th style="width:92px">距離</th><th style="min-width:150px">氏名</th><th style="width:58px">学年</th>' +
      '<th style="width:88px">区間記録</th><th style="width:66px">区間順位</th><th style="width:92px">通過記録</th><th style="width:66px">通過順位</th><th style="width:44px"></th>' +
      "</tr></thead><tbody>" +
      legs
        .map(function (l, idx) {
          return (
            "<tr>" +
            '<td><input type="number" min="1" data-ek="' + idx + ':0" value="' + esc(l[0] || idx + 1) + '"></td>' +
            '<td><input type="text" data-ek="' + idx + ':1" value="' + esc(l[1]) + '" placeholder="5.0km"></td>' +
            '<td><input type="text" list="member-names-datalist" data-ek="' + idx + ':2" value="' + esc(l[2]) + '" placeholder="氏名"></td>' +
            '<td><input type="text" data-ek="' + idx + ':3" value="' + esc(l[3]) + '" placeholder="1"></td>' +
            '<td><input type="text" data-ek="' + idx + ':4" value="' + esc(l[4]) + '" placeholder="16:49"></td>' +
            '<td><input type="text" data-ek="' + idx + ':5" value="' + esc(l[5]) + '" placeholder="5"></td>' +
            '<td><input type="text" data-ek="' + idx + ':6" value="' + esc(l[6]) + '" placeholder="2:24:00"></td>' +
            '<td><input type="text" data-ek="' + idx + ':7" value="' + esc(l[7]) + '" placeholder="5"></td>' +
            '<td><button type="button" class="btn btn--sm btn--danger" data-ek-del="' + idx + '">✕</button></td>' +
            "</tr>"
          );
        })
        .join("") +
      "</tbody></table></div>" +
      '<div class="field"><label>表の下の注意書き <span class="opt">空欄でもOK</span></label>' +
      '<input type="text" id="ne-ek-note" class="input input--sm" value="' + esc(ek.note || "") + '" placeholder="例：記録は会場掲示の総合記録表によります。"></div>' +
      "</div></div>"
    );
  }

  function buildAttachmentsOptHtml(n) {
    var atts = n.attachments || [];
    return (
      '<div class="opt-box__body"><div class="form-grid">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<label class="btn btn--sm btn--accent">📄 PDFを追加<input type="file" id="ne-att-pdf-input" accept="application/pdf,.pdf" multiple hidden></label>' +
      '<label class="btn btn--sm btn--subtle">🖼️ 画像を追加<input type="file" id="ne-att-img-input" accept="image/*" multiple hidden></label>' +
      '<button type="button" class="btn btn--sm btn--subtle" id="btn-pick-existing-pdf">📁 前に入れたPDFから選ぶ</button>' +
      "</div>" +
      '<p class="field__hint">記事の中に「📄 1日目 競技日程」のようなボタンが出て、押すとファイルが開きます。ボタンの文字は下の表で変えられます。</p>' +
      (atts.length
        ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th style="width:90px">種類</th><th>ボタンの文字</th><th>ファイルの場所（自動で入ります）</th><th style="width:48px"></th></tr></thead><tbody>' +
          atts
            .map(function (a, idx) {
              return (
                "<tr>" +
                '<td><select data-att="' + idx + ':type"><option value="pdf"' + (a.type !== "image" ? " selected" : "") + '>PDF</option><option value="image"' + (a.type === "image" ? " selected" : "") + ">画像</option></select></td>" +
                '<td><input type="text" data-att="' + idx + ':label" value="' + esc(a.label || "") + '" placeholder="例：1日目 競技日程"></td>' +
                '<td><input type="text" data-att="' + idx + ':file" value="' + esc(a.file || "") + '"></td>' +
                '<td><button type="button" class="btn btn--sm btn--danger" data-att-del="' + idx + '">✕</button></td></tr>'
              );
            })
            .join("") +
          "</tbody></table></div>"
        : '<p class="field__hint">添付ファイルはまだありません。</p>') +
      "</div></div>"
    );
  }

  function buildLinksOptHtml(n) {
    var links = n.links || [];
    return (
      '<div class="opt-box__body"><div class="form-grid">' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
      '<span class="field__hint">よく使うボタン：</span>' +
      '<button type="button" class="btn btn--sm btn--subtle" data-quick-link="大会結果ページへ|result.html">＋ 大会結果ページへ</button>' +
      '<button type="button" class="btn btn--sm btn--subtle" data-quick-link="年間予定を見る|schedule.html">＋ 年間予定を見る</button>' +
      '<button type="button" class="btn btn--sm btn--subtle" data-quick-link="工大記録を見る|University%20Record.html">＋ 工大記録を見る</button>' +
      '<button type="button" class="btn btn--sm btn--subtle" data-quick-link="新入生の方へ|sinnyusei.html">＋ 新入生の方へ</button>' +
      '<button type="button" class="btn btn--sm btn--accent" data-quick-link="|">＋ 自分で入力</button>' +
      "</div>" +
      (links.length
        ? '<div class="table-wrap"><table class="edit-table"><thead><tr><th>ボタンの文字</th><th>開くページ</th><th style="width:48px"></th></tr></thead><tbody>' +
          links
            .map(function (l, idx) {
              var lw = externalLinkWarning(l.url);
              return (
                "<tr>" +
                '<td><input type="text" data-lnk="' + idx + ':label" value="' + esc(l.label || "") + '" placeholder="大会結果ページへ"></td>' +
                '<td><input type="text" data-lnk="' + idx + ':url" value="' + esc(l.url || "") + '" placeholder="result.html など">' + (lw ? '<div class="warn-text">' + esc(lw) + "</div>" : "") + "</td>" +
                '<td><button type="button" class="btn btn--sm btn--danger" data-lnk-del="' + idx + '">✕</button></td></tr>'
              );
            })
            .join("") +
          "</tbody></table></div>"
        : "") +
      "</div></div>"
    );
  }

  function buildInlineNewsPreviewHtml(n) {
    var thumb = n.photos && n.photos[0] ? n.photos[0].file : "";
    var badgeCls = n.category === "大会結果" ? "badge badge--gold" : "badge";
    var bodyParas = (n.body || []).filter(function (p) { return String(p || "").trim(); });
    return (
      '<div class="live-preview-box">' +
      '<div class="live-preview-box__bar"><span>👀 見え方（だいたいのイメージ）</span><span style="opacity:.8;font-weight:400">正確な見た目は「サイトで確認」で</span></div>' +
      '<div class="live-preview-box__body">' +
      '<div class="pv-card' +
      (thumb ? " pv-card--photo" : "") +
      '">' +
      (thumb ? '<div class="pv-card__thumb"><img src="../' + esc(thumb) + '" alt=""></div>' : "") +
      '<div><div style="display:flex;gap:8px;align-items:center;font-size:12px;color:#5d6d7e"><b>' +
      esc(String(n.date || "").replace(/-/g, ".")) +
      '</b><span class="' +
      badgeCls +
      '">' +
      esc(n.category || "お知らせ") +
      "</span></div>" +
      '<div style="font-size:16px;font-weight:700;margin-top:4px">' +
      esc(n.title || "（ここにタイトルが入ります）") +
      "</div>" +
      (n.summary ? '<div style="font-size:12.5px;color:#5d6d7e;margin-top:4px">' + esc(n.summary) + "</div>" : "") +
      "</div></div>" +
      (!n.link && (bodyParas.length || (n.photos && n.photos.length))
        ? '<div style="background:#fff;padding:16px 20px;border:1px solid var(--line);border-radius:8px">' +
          '<p style="font-size:12px;font-weight:700;color:var(--gold-dark);margin-bottom:8px">▼ 記事ページを開いたときの本文と写真</p>' +
          bodyParas
            .map(function (p) {
              return '<p style="margin-bottom:8px;line-height:1.85">' + esc(p) + "</p>";
            })
            .join("") +
          (n.photos && n.photos.length
            ? '<div style="display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));margin-top:12px">' +
              n.photos
                .map(function (ph) {
                  return (
                    '<figure style="margin:0"><img src="../' +
                    esc(ph.file) +
                    '" alt="" style="width:100%;border-radius:6px;display:block">' +
                    (ph.caption ? '<figcaption style="font-size:11.5px;color:#5d6d7e;margin-top:4px">' + esc(ph.caption) + "</figcaption>" : "") +
                    "</figure>"
                  );
                })
                .join("") +
              "</div>"
            : "") +
          "</div>"
        : "") +
      "</div></div>"
    );
  }

  function refreshNewsInlinePreview(n) {
    var box = document.querySelector("#news-editor-panel .live-preview-box");
    if (box) {
      box.outerHTML = buildInlineNewsPreviewHtml(n);
    }
    renderNewsList();
  }

  function bindNewsEditorEvents(panel, n) {
    // 削除・複製・個別プレビュー
    var delBtn = panel.querySelector("#btn-del-news");
    if (delBtn) {
      delBtn.addEventListener("click", function () {
        if (!confirm("「" + (n.title || "無題のお知らせ") + "」を削除しますか？\n\n※「💾 保存する」を押すまでは確定しません。間違えたら「↺ 編集を取り消す」で戻せます。")) return;
        APP.data.news.splice(APP.selectedNewsIdx, 1);
        if (APP.selectedNewsIdx >= APP.data.news.length) APP.selectedNewsIdx = Math.max(0, APP.data.news.length - 1);
        markDirty();
        renderNewsTab();
      });
    }
    var dupBtn = panel.querySelector("#btn-dup-news");
    if (dupBtn) {
      dupBtn.addEventListener("click", function () {
        var copy = JSON.parse(JSON.stringify(n));
        copy.date = todayStr();
        copy.id = copy.date.replace(/-/g, "") + "-copy-" + Math.floor(100 + Math.random() * 900);
        copy.title = (copy.title || "") + "（コピー）";
        APP.data.news.unshift(copy);
        APP.selectedNewsIdx = 0;
        markDirty();
        renderNewsTab();
        toast("お知らせを複製しました", "success");
      });
    }
    var pvBtn = panel.querySelector("#btn-preview-this-news");
    if (pvBtn) {
      pvBtn.addEventListener("click", async function () {
        if (APP.dirty) {
          if (confirm("最新の内容をサイトプレビューに反映するため、一度保存してからプレビューを開きますか？")) {
            await saveAllChanges("プレビュー前の保存");
          }
        }
        openSitePreview("news.html?id=" + encodeURIComponent(n.id));
      });
    }

    // 基本フィールド連動
    var dateIn = panel.querySelector("#ne-date");
    if (dateIn) {
      dateIn.addEventListener("change", function () {
        var oldCompact = String(n.date || "").replace(/-/g, "");
        n.date = dateIn.value;
        var newCompact = String(n.date || "").replace(/-/g, "");
        if (oldCompact && n.id && n.id.indexOf(oldCompact) === 0) {
          n.id = newCompact + n.id.slice(oldCompact.length);
          var idEl = panel.querySelector("#ne-id");
          if (idEl) idEl.value = n.id;
        }
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    var catInput = panel.querySelector("#ne-category");
    panel.querySelectorAll("[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-cat");
        panel.querySelectorAll("[data-cat]").forEach(function (x) { x.classList.toggle("is-selected", x === b); });
        if (v === "__custom") {
          catInput.hidden = false;
          if (["お知らせ", "大会情報", "大会結果"].indexOf(catInput.value) >= 0) catInput.value = "";
          catInput.focus();
          return;
        }
        catInput.hidden = true;
        catInput.value = v;
        n.category = v;
        markDirty();
        refreshNewsInlinePreview(n);
      });
    });
    if (catInput) {
      catInput.addEventListener("input", function () {
        n.category = catInput.value;
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    panel.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        var mode = b.getAttribute("data-mode");
        var isLink = n.link !== undefined && n.link !== null;
        if (mode === "link" && !isLink) {
          if (((n.body || []).join("").trim() || (n.photos || []).length) &&
              !confirm("「別のページへ移動するだけ」にすると、本文や写真は表示されなくなります。よろしいですか？")) return;
          n.link = "result.html";
        } else if (mode === "detail" && isLink) {
          delete n.link;
          if (!n.body) n.body = [""];
          if (!n.photos) n.photos = [];
        } else {
          return;
        }
        markDirty();
        renderNewsEditor();
      });
    });

    var titleIn = panel.querySelector("#ne-title");
    if (titleIn) {
      titleIn.addEventListener("input", function () {
        n.title = titleIn.value;
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    var linkIn = panel.querySelector("#ne-link");
    if (linkIn) {
      linkIn.addEventListener("input", function () {
        n.link = linkIn.value;
        var w = panel.querySelector("#ne-link-warn");
        var msg = externalLinkWarning(linkIn.value);
        if (w) { w.textContent = msg; w.hidden = !msg; }
        markDirty();
      });
    }

    var sumIn = panel.querySelector("#ne-summary");
    if (sumIn) {
      sumIn.addEventListener("input", function () {
        n.summary = sumIn.value;
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    var autoSumBtn = panel.querySelector("#btn-auto-summary");
    if (autoSumBtn) {
      autoSumBtn.addEventListener("click", function () {
        var joined = (n.body || []).join("").trim();
        if (!joined) {
          toast("先に本文を入力してください", "error");
          return;
        }
        n.summary = joined.length > 88 ? joined.slice(0, 86) + "…" : joined;
        if (sumIn) sumIn.value = n.summary;
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    var bodyIn = panel.querySelector("#ne-body");
    if (bodyIn) {
      bodyIn.addEventListener("input", function () {
        n.body = bodyIn.value.split(/\r?\n/);
        markDirty();
        refreshNewsInlinePreview(n);
      });
    }

    var idIn = panel.querySelector("#ne-id");
    if (idIn) {
      idIn.addEventListener("input", function () {
        n.id = idIn.value.replace(/[^A-Za-z0-9_-]/g, "-");
        idIn.value = n.id;
        markDirty();
      });
    }

    // 写真アップロード＆操作
    var drop = panel.querySelector("#ne-photo-drop");
    var fileIn = panel.querySelector("#ne-photo-input");
    async function handleNewsPhotos(fileList) {
      var files = Array.from(fileList || []).filter(function (f) { return /^image\//i.test(f.type); });
      if (!files.length) return;
      n.photos = n.photos || [];
      for (var i = 0; i < files.length; i++) {
        try {
          var savedPath = await convertAndUploadImage(files[i], "img/news", n.id || "news", 1600);
          n.photos.push({ file: savedPath, caption: "" });
        } catch (err) {
          toast(err.message, "error");
        }
      }
      markDirty();
      renderNewsTab();
    }
    if (drop && fileIn) {
      drop.addEventListener("click", function () { fileIn.click(); });
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("is-dragover"); });
      drop.addEventListener("dragleave", function () { drop.classList.remove("is-dragover"); });
      drop.addEventListener("drop", function (e) {
        e.preventDefault();
        drop.classList.remove("is-dragover");
        handleNewsPhotos(e.dataTransfer.files);
      });
      fileIn.addEventListener("change", function () {
        handleNewsPhotos(fileIn.files);
        fileIn.value = "";
      });
    }

    var pickExistBtn = panel.querySelector("#btn-pick-existing-news-photo");
    if (pickExistBtn) {
      pickExistBtn.addEventListener("click", function () {
        openMediaPicker("image", function (pickedPath) {
          n.photos = n.photos || [];
          n.photos.push({ file: pickedPath, caption: "" });
          markDirty();
          renderNewsTab();
        });
      });
    }

    panel.querySelectorAll("[data-photo-cap]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var idx = +inp.getAttribute("data-photo-cap");
        if (n.photos && n.photos[idx]) {
          n.photos[idx].caption = inp.value;
          markDirty();
          refreshNewsInlinePreview(n);
        }
      });
    });

    panel.querySelectorAll("[data-photo-move]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-photo-move").split(":");
        var idx = +parts[0], dir = +parts[1];
        var target = idx + dir;
        if (!n.photos || target < 0 || target >= n.photos.length) return;
        var tmp = n.photos[idx];
        n.photos[idx] = n.photos[target];
        n.photos[target] = tmp;
        markDirty();
        renderNewsTab();
      });
    });

    panel.querySelectorAll("[data-photo-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-photo-del");
        n.photos.splice(idx, 1);
        markDirty();
        renderNewsTab();
      });
    });

    // オプション開閉
    panel.querySelectorAll("[data-toggle-opt]").forEach(function (head) {
      head.addEventListener("click", function () {
        var key = head.getAttribute("data-toggle-opt");
        var defaultOpen =
          (key === "_openMeet" && Boolean(n.meet && (n.meet.name || n.meet.date || n.meet.place))) ||
          (key === "_openEntries" && Boolean((n.entries && n.entries.length) || (n.timetable && n.timetable.length))) ||
          (key === "_openEkiden" && Boolean(n.ekiden && n.ekiden.legs && n.ekiden.legs.length)) ||
          (key === "_openAtt" && Boolean(n.attachments && n.attachments.length)) ||
          (key === "_openLinks" && Boolean(n.links && n.links.length));
        var currentlyOpen = n[key] !== undefined ? Boolean(n[key]) : defaultOpen;

        n[key] = !currentlyOpen;
        if (n[key]) {
          if (key === "_openMeet" && !n.meet) n.meet = { name: "", date: "", place: "" };
          if (key === "_openEkiden" && !n.ekiden) {
            n.ekiden = { title: "金沢工業大学の区間記録", division: "", rank: "", total: "", distance: "", legs: [[1, "", "", "", "", "", "", ""]], note: "" };
          }
        }
        renderNewsEditor();
      });
    });

    // 大会情報ボックス入力＆年間予定連携
    var schedPick = panel.querySelector("#ne-sched-pick");
    if (schedPick) {
      schedPick.addEventListener("change", function () {
        if (schedPick.value === "") return;
        var ev = APP.data.schedule.events[+schedPick.value];
        if (!ev) return;
        n.meet = n.meet || { name: "", date: "", place: "" };
        n.meet.name = ev.name;
        n.meet.date = formatJapaneseDateRange(ev.start, ev.end);
        n.meet.place = ev.place;
        if (n.category === "大会結果") {
          ev.resultNews = n.id;
          toast("大会情報を入力し、年間予定の「大会結果を見る」ボタンにも紐づけました", "success");
        } else {
          ev.news = n.id;
          toast("大会情報を入力し、年間予定の「出場選手・競技日程を見る」ボタンにも紐づけました", "success");
        }
        markDirty();
        renderNewsEditor();
      });
    }
    var pushResBtn = panel.querySelector("#btn-push-to-results");
    if (pushResBtn) {
      pushResBtn.addEventListener("click", function () {
        var meetName = (n.meet && n.meet.name) || n.title || "";
        if (!meetName) {
          toast("先に大会名またはタイトルを入力してください", "error");
          return;
        }
        var yr = parseInt(String(n.date || todayStr()).slice(0, 4), 10) || new Date().getFullYear();
        var yBlock = APP.data.results.filter(function (y) { return y.year === yr; })[0];
        if (!yBlock) {
          yBlock = { year: yr, meets: [] };
          APP.data.results.unshift(yBlock);
        }
        var hls = [];
        if (n.entries && n.entries.length) {
          n.entries.forEach(function (e) {
            var rk = parseInt(e[8], 10);
            if (!isNaN(rk) && rk <= 8) {
              hls.push({ rank: rk, event: (e[0] || "") + (e[1] || ""), name: e[4] || "", mark: e[7] || "" });
            }
          });
        } else if (n.ekiden && n.ekiden.rank) {
          var ekRk = parseInt(n.ekiden.rank, 10);
          hls.push({
            rank: isNaN(ekRk) ? n.ekiden.rank : ekRk,
            event: (n.ekiden.division ? n.ekiden.division + " " : "") + "総合",
            name: "金沢工業大学",
            mark: n.ekiden.total || ""
          });
        }
        yBlock.meets.unshift({
          start: n.date || todayStr(),
          end: n.date || todayStr(),
          name: meetName,
          place: (n.meet && n.meet.place) || "",
          links: [{ label: "お知らせ", url: "news.html?id=" + n.id }],
          highlights: hls
        });
        markDirty();
        toast("大会結果ページ（" + yr + "年）にこの大会を追加しました！「大会結果・工大記録」タブで確認できます。", "success");
      });
    }

    ["name", "date", "place"].forEach(function (k) {
      var el = panel.querySelector("#ne-meet-" + k);
      if (el) {
        el.addEventListener("input", function () {
          n.meet = n.meet || { name: "", date: "", place: "" };
          n.meet[k] = el.value;
          markDirty();
        });
      }
    });

    // 出場選手・結果テーブル
    var entTitle = panel.querySelector("#ne-entries-title");
    if (entTitle) entTitle.addEventListener("input", function () { n.entriesTitle = entTitle.value; markDirty(); });
    var entNote = panel.querySelector("#ne-entries-note");
    if (entNote) entNote.addEventListener("input", function () { n.entriesNote = entNote.value; markDirty(); });

    var addEntBtn = panel.querySelector("#btn-add-entry-row");
    if (addEntBtn) {
      addEntBtn.addEventListener("click", function () {
        n.entries = n.entries || [];
        var last = n.entries[n.entries.length - 1];
        n.entries.push([last ? last[0] : "男子", last ? last[1] : "", last ? last[2] : "決勝", "", "", "", "", "", ""]);
        n._openEntries = true;
        markDirty();
        renderNewsEditor();
      });
    }

    var pasteEntBtn = panel.querySelector("#btn-paste-entries");
    if (pasteEntBtn) {
      pasteEntBtn.addEventListener("click", function () {
        openGenericModal(
          "Excel・スプレッドシートからまとめて貼り付け",
          '<div class="form-grid">' +
            '<p class="muted">Excelで選手の行を選んでコピー（Ctrl+C）し、下の枠に貼り付け（Ctrl+V）てください。1行＝1人です。<br>列の順番：<code>男女, 種目, ラウンド, 組, 氏名, 学年, 申告記録, 結果, 順位</code>（右のほうの列はなくてもOK・学年は名簿から自動で入ります）</p>' +
            '<textarea id="paste-ent-area" class="textarea" rows="8" placeholder="男子\t100m\t予選\t2\t河野 留依\t3\t12.05"></textarea>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px">' +
            '<button type="button" class="btn btn--primary" id="paste-ent-exec">追加する</button></div></div>',
          function (body, modal) {
            body.querySelector("#paste-ent-exec").addEventListener("click", function () {
              var lines = body.querySelector("#paste-ent-area").value.split(/\r?\n/).filter(function (l) { return l.trim(); });
              n.entries = n.entries || [];
              lines.forEach(function (line) {
                var cols = line.indexOf("\t") >= 0 ? line.split("\t") : line.split(",");
                var name = (cols[4] || "").trim();
                var grade = (cols[5] || "").trim() || findMemberGrade(name);
                n.entries.push([
                  (cols[0] || "男子").trim(),
                  (cols[1] || "").trim(),
                  (cols[2] || "").trim(),
                  (cols[3] || "").trim(),
                  name,
                  grade,
                  (cols[6] || "").trim(),
                  (cols[7] || "").trim(),
                  (cols[8] || "").trim()
                ]);
              });
              modal.close();
              markDirty();
              renderNewsEditor();
              toast(lines.length + "件の選手データを追加しました", "success");
            });
          }
        );
      });
    }

    panel.querySelectorAll("[data-ent]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-ent").split(":");
        var rIdx = +p[0], cIdx = +p[1];
        n.entries[rIdx][cIdx] = inp.value;
        // 氏名入力時に学年が空なら自動補完
        if (cIdx === 4 && !n.entries[rIdx][5]) {
          var g = findMemberGrade(inp.value);
          if (g) {
            n.entries[rIdx][5] = g;
            var gInp = panel.querySelector('[data-ent="' + rIdx + ':5"]');
            if (gInp) gInp.value = g;
          }
        }
        markDirty();
      });
    });

    panel.querySelectorAll("[data-ent-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        n.entries.splice(+btn.getAttribute("data-ent-del"), 1);
        markDirty();
        renderNewsEditor();
      });
    });

    // タイムテーブル
    var ttDaysIn = panel.querySelector("#ne-tt-days");
    if (ttDaysIn) {
      ttDaysIn.addEventListener("input", function () {
        n.timetableDays = ttDaysIn.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
        markDirty();
      });
    }
    var addTtBtn = panel.querySelector("#btn-add-tt-row");
    if (addTtBtn) {
      addTtBtn.addEventListener("click", function () {
        n.timetable = n.timetable || [];
        var last = n.timetable[n.timetable.length - 1];
        n.timetable.push([last ? last[0] : 1, "", "男子", "", "予選"]);
        n._openEntries = true;
        markDirty();
        renderNewsEditor();
      });
    }
    panel.querySelectorAll("[data-tt]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-tt").split(":");
        n.timetable[+p[0]][+p[1]] = +p[1] === 0 ? Number(inp.value) || 1 : inp.value;
        markDirty();
      });
    });
    panel.querySelectorAll("[data-tt-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        n.timetable.splice(+btn.getAttribute("data-tt-del"), 1);
        markDirty();
        renderNewsEditor();
      });
    });

    // 駅伝
    var ekMap = { div: "division", rank: "rank", total: "total", dist: "distance", note: "note" };
    Object.keys(ekMap).forEach(function (k) {
      var el = panel.querySelector("#ne-ek-" + k);
      if (el) {
        el.addEventListener("input", function () {
          n.ekiden = n.ekiden || { title: "金沢工業大学の区間記録", legs: [] };
          n.ekiden[ekMap[k]] = el.value;
          markDirty();
        });
      }
    });
    var addLegBtn = panel.querySelector("#btn-add-ek-leg");
    if (addLegBtn) {
      addLegBtn.addEventListener("click", function () {
        n.ekiden = n.ekiden || { title: "金沢工業大学の区間記録", legs: [] };
        n.ekiden.legs.push([n.ekiden.legs.length + 1, "", "", "", "", "", "", ""]);
        markDirty();
        renderNewsEditor();
      });
    }
    var calcSplitBtn = panel.querySelector("#btn-calc-ekiden-splits");
    if (calcSplitBtn) {
      calcSplitBtn.addEventListener("click", function () {
        if (!n.ekiden || !n.ekiden.legs) return;
        var sum = 0;
        var okCount = 0;
        n.ekiden.legs.forEach(function (leg) {
          var sec = parseTimeSec(leg[4]);
          if (sec != null) {
            sum += sec;
            leg[6] = formatTimeSec(sum);
            okCount++;
          }
        });
        if (okCount > 0) {
          n.ekiden.total = formatTimeSec(sum);
          markDirty();
          renderNewsEditor();
          toast("通過記録と総合記録（" + n.ekiden.total + "）を自動計算しました！", "success");
        } else {
          toast("区間記録（例 12:25）を入力してから押してください", "error");
        }
      });
    }
    panel.querySelectorAll("[data-ek]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-ek").split(":");
        var rIdx = +p[0], cIdx = +p[1];
        n.ekiden.legs[rIdx][cIdx] = cIdx === 0 ? Number(inp.value) || rIdx + 1 : inp.value;
        if (cIdx === 2 && !n.ekiden.legs[rIdx][3]) {
          var g = findMemberGrade(inp.value);
          if (g) {
            n.ekiden.legs[rIdx][3] = g;
            var gInp = panel.querySelector('[data-ek="' + rIdx + ':3"]');
            if (gInp) gInp.value = g;
          }
        }
        markDirty();
      });
    });
    panel.querySelectorAll("[data-ek-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        n.ekiden.legs.splice(+btn.getAttribute("data-ek-del"), 1);
        markDirty();
        renderNewsEditor();
      });
    });

    // 添付ファイル
    var attPdfIn = panel.querySelector("#ne-att-pdf-input");
    if (attPdfIn) {
      attPdfIn.addEventListener("change", async function () {
        var files = Array.from(attPdfIn.files || []);
        n.attachments = n.attachments || [];
        for (var i = 0; i < files.length; i++) {
          try {
            var up = await uploadPdfFile(files[i], "file/news", n.id || "news");
            n.attachments.push({ type: "pdf", label: up.defaultLabel, file: up.path });
          } catch (err) {
            toast(err.message, "error");
          }
        }
        attPdfIn.value = "";
        n._openAtt = true;
        markDirty();
        renderNewsEditor();
      });
    }
    var attImgIn = panel.querySelector("#ne-att-img-input");
    if (attImgIn) {
      attImgIn.addEventListener("change", async function () {
        var files = Array.from(attImgIn.files || []);
        n.attachments = n.attachments || [];
        for (var i = 0; i < files.length; i++) {
          try {
            var p = await convertAndUploadImage(files[i], "img/news", n.id || "att", 1800);
            var stem = String(files[i].name || "").replace(/\.[^.]+$/, "");
            n.attachments.push({ type: "image", label: stem || "添付画像", file: p });
          } catch (err) {
            toast(err.message, "error");
          }
        }
        attImgIn.value = "";
        n._openAtt = true;
        markDirty();
        renderNewsEditor();
      });
    }
    var pickPdfBtn = panel.querySelector("#btn-pick-existing-pdf");
    if (pickPdfBtn) {
      pickPdfBtn.addEventListener("click", function () {
        openMediaPicker("pdf", function (pickedPath) {
          n.attachments = n.attachments || [];
          n.attachments.push({ type: "pdf", label: pickedPath.split("/").pop().replace(/\.pdf$/i, ""), file: pickedPath });
          n._openAtt = true;
          markDirty();
          renderNewsEditor();
        });
      });
    }
    panel.querySelectorAll("[data-att]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-att").split(":");
        n.attachments[+p[0]][p[1]] = inp.value;
        markDirty();
      });
    });
    panel.querySelectorAll("[data-att-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        n.attachments.splice(+btn.getAttribute("data-att-del"), 1);
        markDirty();
        renderNewsEditor();
      });
    });

    // 関連リンク
    panel.querySelectorAll("[data-quick-link]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-quick-link").split("|");
        n.links = n.links || [];
        n.links.push({ label: parts[0] || "", url: parts[1] || "" });
        n._openLinks = true;
        markDirty();
        renderNewsEditor();
      });
    });
    panel.querySelectorAll("[data-lnk]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-lnk").split(":");
        n.links[+p[0]][p[1]] = inp.value;
        markDirty();
      });
    });
    panel.querySelectorAll("[data-lnk-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        n.links.splice(+btn.getAttribute("data-lnk-del"), 1);
        markDirty();
        renderNewsEditor();
      });
    });
  }

  function renderNewsTab() {
    renderNewsList();
    renderNewsEditor();
  }

  /* =========================================================
     TAB 2: トップ写真・ギャラリー・各ページバナー変更
     ========================================================= */
  function renderPhotosTab() {
    var root = document.getElementById("photos-editor-root");
    var site = APP.data.site;
    if (!site) return;

    root.innerHTML =
      /* 1. 最初に表示される4枚の写真（HERO） */
      '<div class="panel">' +
      '<div class="panel__head"><div>' +
      "<h3>① トップページを開いて最初に出る大きな写真（4枚）</h3>" +
      '<p class="muted">下にスクロールすると順番に切り替わる4枚の写真と、写真の上に出る文字です。横長の写真がきれいに見えます。</p>' +
      "</div></div>" +
      '<div class="panel__body">' +
      '<div class="form-row" style="margin-bottom:18px">' +
      '<div class="field"><label>写真の上の小さい文字（部の名前）</label><input type="text" id="ph-hero-jp" class="input" value="' +
      esc(site.heroSubJp) +
      '"></div>' +
      '<div class="field"><label>写真の上の大きい文字（キャッチコピー）</label><input type="text" id="ph-hero-copy" class="input" value="' +
      esc(site.heroCopy) +
      '"></div>' +
      "</div>" +
      '<div class="hero-edit-grid">' +
      site.heroSlides
        .map(function (s, idx) {
          return (
            '<div class="hero-slot-card">' +
            '<div class="hero-slot-card__img">' +
            '<img src="../' +
            esc(s.src) +
            '" alt="">' +
            '<div class="hero-slot-card__overlay">' +
            '<span class="hero-slot-card__no">' +
            pad2(idx + 1) +
            " / " +
            pad2(site.heroSlides.length) +
            (idx === 0 ? "（最初の画面）" : "") +
            "</span>" +
            '<div class="hero-slot-card__cap"><b>' +
            esc(s.word) +
            "</b><span>" +
            esc(s.jp) +
            "</span></div></div></div>" +
            '<div class="hero-slot-card__body">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<label class="btn btn--sm btn--accent">📷 写真を入れ替える<input type="file" accept="image/*" data-hero-upload="' +
            idx +
            '" hidden></label>' +
            '<button type="button" class="btn btn--sm btn--subtle" data-hero-pick="' +
            idx +
            '">📁 前に使った写真から</button></div>' +
            '<div class="form-row">' +
            '<div class="field"><label>写真に重なる英語</label><input type="text" class="input input--sm" data-hero-field="' +
            idx +
            ':word" value="' +
            esc(s.word) +
            '"></div>' +
            '<div class="field"><label>その下の日本語</label><input type="text" class="input input--sm" data-hero-field="' +
            idx +
            ':jp" value="' +
            esc(s.jp) +
            '"></div></div>' +
            '<div class="field"><label>写真の説明 <span class="opt">目の不自由な方の読み上げ用</span></label><input type="text" class="input input--sm" data-hero-field="' +
            idx +
            ':alt" value="' +
            esc(s.alt) +
            '"></div>' +
            '<p class="field__hint">今の写真: <code>' +
            esc(s.src) +
            "</code></p>" +
            "</div></div>"
          );
        })
        .join("") +
      "</div></div></div>" +
      /* 2. ABOUT セクションの写真2枚と紹介文 */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>② トップページ「部の紹介」の写真と文章</h3>' +
      '<p class="muted">トップページの真ん中あたり、紹介文の横に重なって出る2枚の写真です。</p></div></div>' +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="form-row">' +
      buildSinglePhotoSlotHtml("大きい写真（左上）", site.aboutPhotoA.src, site.aboutPhotoA.alt, "aboutA") +
      buildSinglePhotoSlotHtml("小さい写真（右下）", site.aboutPhotoB.src, site.aboutPhotoB.alt, "aboutB") +
      "</div>" +
      '<div class="field"><label>大きい見出し（改行できます）</label><textarea id="ph-about-lead" class="textarea" rows="2" style="min-height:68px">' +
      esc(site.aboutLead) +
      "</textarea></div>" +
      '<div class="field"><label>紹介文（改行すると段落が分かれます）</label><textarea id="ph-about-body" class="textarea" rows="4">' +
      esc((site.aboutBodies || []).join("\n")) +
      "</textarea></div>" +
      "</div></div></div>" +
      /* 3. GALLERY（横スクロール写真） */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>③ トップページの「横に流れる写真」（ギャラリー）</h3>' +
      '<p class="muted">← → で順番を入れ替え、「差替」で写真を交換、「削除」で外せます。</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<label class="btn btn--accent">＋ 写真をまとめて追加<input type="file" id="gal-multi-upload" accept="image/*" multiple hidden></label>' +
      '<button type="button" class="btn btn--subtle" id="gal-pick-add">📁 前に使った写真から追加</button></div></div>' +
      '<div class="panel__body"><div class="gallery-edit-grid">' +
      site.gallery
        .map(function (g, idx) {
          return (
            '<div class="gallery-slot">' +
            '<div class="gallery-slot__img"><span class="gallery-slot__num">' +
            pad2(idx + 1) +
            '</span><img src="../' +
            esc(g.src) +
            '" alt="" loading="lazy"></div>' +
            '<div class="gallery-slot__body">' +
            '<input type="text" class="input input--sm" data-gal-alt="' +
            idx +
            '" value="' +
            esc(g.alt) +
            '" placeholder="写真の説明">' +
            '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
            '<label class="btn btn--sm btn--subtle">差替<input type="file" accept="image/*" data-gal-up="' +
            idx +
            '" hidden></label>' +
            '<button type="button" class="btn btn--sm btn--subtle" data-gal-move="' +
            idx +
            ':-1"' +
            (idx === 0 ? " disabled" : "") +
            ">←</button>" +
            '<button type="button" class="btn btn--sm btn--subtle" data-gal-move="' +
            idx +
            ':1"' +
            (idx === site.gallery.length - 1 ? " disabled" : "") +
            ">→</button>" +
            '<button type="button" class="btn btn--sm btn--danger" data-gal-del="' +
            idx +
            '" style="margin-left:auto">削除</button>' +
            "</div></div></div>"
          );
        })
        .join("") +
      "</div></div></div>" +
      /* 4. コンテンツカード4枚 ＆ JOIN US 背景 */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>④ トップページの「メニューカード4枚」と、ページ下の背景写真</h3>' +
      '<p class="muted">各カードの写真と説明文を変えられます。1枚目の「○年シーズン」の年は「新年度の切り替え」で自動で変わります。</p></div></div>' +
      '<div class="panel__body"><div class="form-grid">' +
      '<div class="hero-edit-grid">' +
      site.menuCards
        .map(function (c, idx) {
          return (
            '<div class="hero-slot-card">' +
            '<div class="hero-slot-card__img"><img src="../' +
            esc(c.src) +
            '" alt=""><div class="hero-slot-card__overlay"><span class="hero-slot-card__no">' +
            esc(c.en) +
            '</span><div class="hero-slot-card__cap"><span>' +
            esc(c.jp) +
            "</span></div></div></div>" +
            '<div class="hero-slot-card__body">' +
            '<div style="display:flex;gap:6px">' +
            '<label class="btn btn--sm btn--subtle">📷 写真を入れ替える<input type="file" accept="image/*" data-mc-up="' +
            idx +
            '" hidden></label>' +
            '<button type="button" class="btn btn--sm btn--subtle" data-mc-pick="' +
            idx +
            '">📁 前に使った写真から</button></div>' +
            '<div class="field"><label>カードの説明文</label><textarea class="textarea" rows="2" style="min-height:64px" data-mc-desc="' +
            idx +
            '">' +
            esc(c.desc) +
            "</textarea></div></div></div>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="form-row">' +
      buildSinglePhotoSlotHtml("トップページ下「一緒に、走ろう。」の背景写真", site.joinBg, null, "joinBg") +
      buildSinglePhotoSlotHtml("新入生ページ下「DM、お待ちしてます。」の背景写真", site.freshmenJoinBg, null, "freshJoinBg") +
      "</div></div></div></div>" +
      /* 5. 各下層ページのヘッダーバナー写真 */
      '<div class="panel">' +
      '<div class="panel__head"><div><h3>⑤ 各ページのいちばん上の横長写真</h3>' +
      '<p class="muted">写真の入れ替えと、写真のどの高さを見せるか（上下の位置）をスライダーで調整できます。</p></div></div>' +
      '<div class="panel__body"><div class="hero-edit-grid">' +
      site.subpageBanners
        .map(function (b, idx) {
          return (
            '<div class="hero-slot-card">' +
            '<div class="hero-slot-card__img" style="aspect-ratio:16/6"><img id="banner-pv-' +
            idx +
            '" src="../' +
            esc(b.src) +
            '" alt="" style="object-position:center ' +
            b.posY +
            '%"></div>' +
            '<div class="hero-slot-card__body">' +
            '<strong class="hero-slot-card__title">' +
            esc(b.label) +
            "</strong>" +
            '<div style="display:flex;gap:6px">' +
            '<label class="btn btn--sm btn--subtle">📷 写真を入れ替える<input type="file" accept="image/*" data-bn-up="' +
            idx +
            '" hidden></label>' +
            '<button type="button" class="btn btn--sm btn--subtle" data-bn-pick="' +
            idx +
            '">📁 前に使った写真から</button></div>' +
            '<div class="field"><label>見せる位置（0%＝写真の上のほう ／ 100%＝下のほう）: <b id="banner-pos-lbl-' +
            idx +
            '">' +
            b.posY +
            '%</b></label><input type="range" min="0" max="100" value="' +
            b.posY +
            '" data-bn-pos="' +
            idx +
            '"></div>' +
            "</div></div>"
          );
        })
        .join("") +
      "</div></div></div>";

    bindPhotosTabEvents(root, site);
  }

  function buildSinglePhotoSlotHtml(title, src, altVal, slotKey) {
    return (
      '<div class="hero-slot-card">' +
      '<div class="hero-slot-card__img" style="aspect-ratio:16/9"><img src="../' +
      esc(src) +
      '" alt=""></div>' +
      '<div class="hero-slot-card__body">' +
      '<strong class="hero-slot-card__title">' +
      esc(title) +
      "</strong>" +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<label class="btn btn--sm btn--accent">📷 写真を入れ替える<input type="file" accept="image/*" data-single-up="' +
      slotKey +
      '" hidden></label>' +
      '<button type="button" class="btn btn--sm btn--subtle" data-single-pick="' +
      slotKey +
      '">📁 前に使った写真から</button></div>' +
      (altVal !== null
        ? '<div class="field"><label>写真の説明 <span class="opt">目の不自由な方の読み上げ用</span></label><input type="text" class="input input--sm" data-single-alt="' +
          slotKey +
          '" value="' +
          esc(altVal || "") +
          '"></div>'
        : "") +
      '<p class="field__hint">今の写真: <code>' +
      esc(src) +
      "</code></p></div></div>"
    );
  }

  function bindPhotosTabEvents(root, site) {
    root.querySelector("#ph-hero-jp").addEventListener("input", function (e) {
      site.heroSubJp = e.target.value;
      markDirty();
    });
    root.querySelector("#ph-hero-copy").addEventListener("input", function (e) {
      site.heroCopy = e.target.value;
      markDirty();
    });

    // HERO 4枚
    root.querySelectorAll("[data-hero-upload]").forEach(function (inp) {
      inp.addEventListener("change", async function () {
        var idx = +inp.getAttribute("data-hero-upload");
        var file = inp.files && inp.files[0];
        if (!file) return;
        try {
          site.heroSlides[idx].src = await convertAndUploadImage(file, "img/top", "hero" + pad2(idx + 1), 1920);
          markDirty();
          renderPhotosTab();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    root.querySelectorAll("[data-hero-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-hero-pick");
        openMediaPicker("image", function (p) {
          site.heroSlides[idx].src = p;
          markDirty();
          renderPhotosTab();
        });
      });
    });
    root.querySelectorAll("[data-hero-field]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var p = inp.getAttribute("data-hero-field").split(":");
        site.heroSlides[+p[0]][p[1]] = inp.value;
        markDirty();
      });
    });

    // ABOUT テキスト
    root.querySelector("#ph-about-lead").addEventListener("input", function (e) {
      site.aboutLead = e.target.value;
      markDirty();
    });
    root.querySelector("#ph-about-body").addEventListener("input", function (e) {
      site.aboutBodies = e.target.value.split(/\r?\n/);
      markDirty();
    });

    // 単独写真スロット共通
    function setSingleSlot(key, newPath) {
      if (key === "aboutA") site.aboutPhotoA.src = newPath;
      else if (key === "aboutB") site.aboutPhotoB.src = newPath;
      else if (key === "joinBg") site.joinBg = newPath;
      else if (key === "freshJoinBg") site.freshmenJoinBg = newPath;
      markDirty();
      renderPhotosTab();
    }
    root.querySelectorAll("[data-single-up]").forEach(function (inp) {
      inp.addEventListener("change", async function () {
        var key = inp.getAttribute("data-single-up");
        var file = inp.files && inp.files[0];
        if (!file) return;
        try {
          var p = await convertAndUploadImage(file, "img/photo", key, 1800);
          setSingleSlot(key, p);
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    root.querySelectorAll("[data-single-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-single-pick");
        openMediaPicker("image", function (p) { setSingleSlot(key, p); });
      });
    });
    root.querySelectorAll("[data-single-alt]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var key = inp.getAttribute("data-single-alt");
        if (key === "aboutA") site.aboutPhotoA.alt = inp.value;
        else if (key === "aboutB") site.aboutPhotoB.alt = inp.value;
        markDirty();
      });
    });

    // GALLERY
    var galMulti = root.querySelector("#gal-multi-upload");
    if (galMulti) {
      galMulti.addEventListener("change", async function () {
        var files = Array.from(galMulti.files || []);
        for (var i = 0; i < files.length; i++) {
          try {
            var p = await convertAndUploadImage(files[i], "img/photo", "gallery", 1600);
            site.gallery.push({ src: p, alt: "" });
          } catch (err) {
            toast(err.message, "error");
          }
        }
        markDirty();
        renderPhotosTab();
      });
    }
    root.querySelector("#gal-pick-add").addEventListener("click", function () {
      openMediaPicker("image", function (p) {
        site.gallery.push({ src: p, alt: "" });
        markDirty();
        renderPhotosTab();
      });
    });
    root.querySelectorAll("[data-gal-alt]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        site.gallery[+inp.getAttribute("data-gal-alt")].alt = inp.value;
        markDirty();
      });
    });
    root.querySelectorAll("[data-gal-up]").forEach(function (inp) {
      inp.addEventListener("change", async function () {
        var idx = +inp.getAttribute("data-gal-up");
        var file = inp.files && inp.files[0];
        if (!file) return;
        try {
          site.gallery[idx].src = await convertAndUploadImage(file, "img/photo", "gallery", 1600);
          markDirty();
          renderPhotosTab();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    root.querySelectorAll("[data-gal-move]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = btn.getAttribute("data-gal-move").split(":");
        var i = +p[0], t = i + +p[1];
        if (t < 0 || t >= site.gallery.length) return;
        var tmp = site.gallery[i];
        site.gallery[i] = site.gallery[t];
        site.gallery[t] = tmp;
        markDirty();
        renderPhotosTab();
      });
    });
    root.querySelectorAll("[data-gal-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (site.gallery.length <= 1) {
          toast("ギャラリーは最低1枚残してください", "error");
          return;
        }
        site.gallery.splice(+btn.getAttribute("data-gal-del"), 1);
        markDirty();
        renderPhotosTab();
      });
    });

    // コンテンツカード
    root.querySelectorAll("[data-mc-up]").forEach(function (inp) {
      inp.addEventListener("change", async function () {
        var idx = +inp.getAttribute("data-mc-up");
        var file = inp.files && inp.files[0];
        if (!file) return;
        try {
          site.menuCards[idx].src = await convertAndUploadImage(file, "img/photo", "card" + (idx + 1), 1600);
          markDirty();
          renderPhotosTab();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    root.querySelectorAll("[data-mc-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-mc-pick");
        openMediaPicker("image", function (p) {
          site.menuCards[idx].src = p;
          markDirty();
          renderPhotosTab();
        });
      });
    });
    root.querySelectorAll("[data-mc-desc]").forEach(function (ta) {
      ta.addEventListener("input", function () {
        site.menuCards[+ta.getAttribute("data-mc-desc")].desc = ta.value;
        markDirty();
      });
    });

    // 下層ページバナー
    root.querySelectorAll("[data-bn-up]").forEach(function (inp) {
      inp.addEventListener("change", async function () {
        var idx = +inp.getAttribute("data-bn-up");
        var file = inp.files && inp.files[0];
        if (!file) return;
        try {
          site.subpageBanners[idx].src = await convertAndUploadImage(file, "img/top", "banner", 1920);
          markDirty();
          renderPhotosTab();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    root.querySelectorAll("[data-bn-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = +btn.getAttribute("data-bn-pick");
        openMediaPicker("image", function (p) {
          site.subpageBanners[idx].src = p;
          markDirty();
          renderPhotosTab();
        });
      });
    });
    root.querySelectorAll("[data-bn-pos]").forEach(function (rng) {
      rng.addEventListener("input", function () {
        var idx = +rng.getAttribute("data-bn-pos");
        site.subpageBanners[idx].posY = +rng.value;
        var img = root.querySelector("#banner-pv-" + idx);
        var lbl = root.querySelector("#banner-pos-lbl-" + idx);
        if (img) img.style.objectPosition = "center " + rng.value + "%";
        if (lbl) lbl.textContent = rng.value + "%";
        markDirty();
      });
    });
  }

  /* ---------- ライブプレビューモーダル ---------- */
  var currentPreviewUrl = "index.html";
  function openSitePreview(relUrl) {
    var modal = document.getElementById("preview-modal");
    currentPreviewUrl = relUrl || document.getElementById("preview-page-select").value || "index.html";
    var basePage = currentPreviewUrl.split("?")[0];
    var sel = document.getElementById("preview-page-select");
    if (Array.from(sel.options).some(function (o) { return o.value === basePage; })) {
      sel.value = basePage;
    }
    reloadPreviewIframe();
    modal.showModal();
  }

  function reloadPreviewIframe() {
    var iframe = document.getElementById("preview-iframe");
    var simDate = document.getElementById("preview-sim-date").value;
    var u = "../" + currentPreviewUrl;
    var sep = u.indexOf("?") >= 0 ? "&" : "?";
    u += sep + "_pv=" + Date.now();
    if (simDate) u += "&today=" + encodeURIComponent(simDate);
    iframe.src = u;
  }

  document.getElementById("btn-open-preview").addEventListener("click", async function () {
    if (APP.dirty && confirm("未保存の変更があります。保存して最新の状態をプレビューしますか？")) {
      await saveAllChanges("プレビュー確認時の保存");
    }
    openSitePreview(document.getElementById("preview-page-select").value);
  });

  document.getElementById("preview-page-select").addEventListener("change", function (e) {
    currentPreviewUrl = e.target.value;
    reloadPreviewIframe();
  });
  document.getElementById("preview-sim-date").addEventListener("change", reloadPreviewIframe);
  document.getElementById("preview-sim-clear").addEventListener("click", function () {
    document.getElementById("preview-sim-date").value = "";
    reloadPreviewIframe();
  });
  document.querySelectorAll("[data-vp]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var vp = btn.getAttribute("data-vp");
      document.querySelectorAll("[data-vp]").forEach(function (b) { b.classList.toggle("is-selected", b === btn); });
      document.getElementById("preview-frame-wrap").classList.toggle("is-mobile", vp === "mobile");
    });
  });

  /* ---------- タブ切り替え・全体イベント ---------- */
  var TAB_TITLES = {
    home: ["ホーム", "やりたいことを選んでください"],
    news: ["お知らせ", "大会の案内・結果報告・活動報告を書く"],
    schedule: ["年間予定", "大会の日程と、サイトに出る「大会まで残り○日」の設定"],
    results: ["大会結果・工大記録", "大会結果ページと、歴代記録（トップ3）の更新"],
    members: ["部員紹介", "入部・退部・進級（トップページの部員数も自動で変わります）"],
    photos: ["写真の変更", "トップページの写真・ギャラリー・各ページの写真"],
    annual: ["新年度の切り替え", "年に1回：年度の表記・幹部・部長の挨拶・練習日など"],
    publish: ["ネットに公開する", "大学サーバーへのアップロードと、元に戻す（バックアップ）"]
  };

  /* 各画面の上に出る「使い方」 */
  var SAVE_AND_PUBLISH = "最後に右上の <b>「💾 保存する」</b> → 左下の <b>「🚀 ネットに公開する」</b> で大学サーバーへ";
  var HELP = {
    news: {
      title: "お知らせの書き方",
      steps: [
        "左の <b>「＋ 新しく書く」</b> を押して、種類（大会の前・結果・駅伝・ふつう）を選ぶ",
        "<b>①</b> 掲載日・種類・タイトルを入れる",
        "<b>②</b> 本文を書いて、写真を点線の枠にドラッグ",
        "<b>③</b> 大会の情報が必要なら、使う欄だけ開いて入力（使わない欄は開かなくてOK）",
        SAVE_AND_PUBLISH
      ],
      tips: [
        "直したいお知らせは、左の一覧からクリックすると編集できます。",
        "スマホの写真をそのまま入れてOK（自動で軽くします）。",
        "SNS・企業・記録速報サイトなど外部サイトへのリンクは、大学サーバーの規約で禁止です。"
      ]
    },
    schedule: {
      title: "年間予定の入れ方",
      steps: [
        "<b>「＋ 大会を追加」</b> を押して、日付・大会名・会場を入れる（日程が決まっていなければ「日程が未確定」にチェック）",
        "「残り○日」をサイトに出したい大会は、<b>カウントダウン</b> に短い名前（例：インカレ）を入れる",
        "お知らせを書いたら、<b>「大会前のお知らせ」「結果のお知らせ」</b> で選ぶ → 年間予定ページにボタンが出る",
        SAVE_AND_PUBLISH
      ],
      tips: [
        "終わった大会は灰色で表示されます。消さなくて大丈夫です（新年度になったら「新年度用に全部消す」で入れ直します）。",
        "トップページの「NEXT RACE（次の大会）」もこの表から自動で決まります。"
      ]
    },
    results: {
      title: "大会結果・工大記録の更新",
      steps: [
        "上のボタンで <b>「大会結果ページ」</b> と <b>「工大記録」</b> を切り替える",
        "大会結果：その年の <b>「＋ 大会を追加」</b> → 大会名と入賞者を入れる",
        "工大記録：記録が更新された種目の名前・記録を書き換える（1位・2位・3位の順）",
        SAVE_AND_PUBLISH
      ],
      tips: [
        "お知らせ画面の「🏆 この大会を大会結果ページにも追加する」を使うと、入賞者の表から自動で作れます。",
        "「現役」にチェックがあると、サイトで現役選手の印がつきます（部員名簿と照らし合わせて自動更新もできます）。"
      ]
    },
    members: {
      title: "部員の追加・削除・進級",
      steps: [
        "入部：<b>「＋ 1名追加」</b> または <b>「Excelからまとめて追加」</b>",
        "退部：その人の行の右にある <b>✕</b>",
        "4月：<b>「🎓 新年度の進級」</b> を押すと、全員の学年が1つ上がり、4年生が名簿から外れる",
        SAVE_AND_PUBLISH
      ],
      tips: ["トップページの「部員数」も自動で変わります。", "表の欄は横にスクロールできます。"]
    },
    photos: {
      title: "写真の変え方",
      steps: [
        "変えたい場所のカードで <b>「📷 写真を入れ替える」</b> を押して写真を選ぶ",
        "写真は自動で軽く（WebP形式に）して保存されます",
        SAVE_AND_PUBLISH
      ],
      tips: ["横長の写真がきれいに見えます。", "入れ替えたら左下の「👀 サイトの見た目を確認」で、写真の切れ方をチェックしましょう。"]
    },
    annual: {
      title: "新年度（4月・代替わり）にやること",
      steps: [
        "この画面のいちばん上で <b>年度をまとめて切り替え</b>（例：2027）",
        "<b>「部員紹介」</b> で進級処理（4年生の卒業）と新入生の追加",
        "この画面で <b>幹部・部長の挨拶・練習日</b> を新しくする",
        "<b>「年間予定」</b> を新しいシーズンの大会に入れ替える",
        SAVE_AND_PUBLISH
      ],
      tips: ["1年に1回だけ使う画面です。普段は触らなくてOKです。"]
    },
    publish: {
      title: "ネットに公開する（大学サーバーへアップロード）",
      steps: [
        "編集が終わったら、右上の <b>「💾 保存する」</b> が「✓ すべて保存済み」になっていることを確認",
        "下の <b>「アップロード用フォルダを作る」</b> を押す（変わったファイルだけが入ったフォルダが開きます）",
        "FTPソフトで大学サーバーを開き、そのフォルダの <b>中身をまるごと</b> 公開フォルダへドラッグ（上書き）",
        "スマホでサイトを開いて確認できたら <b>「アップロードが終わった」</b> を押す"
      ],
      tips: ["FTPのパスワードは、このツールには入力しません（FTPソフト側で入れてください）。"]
    }
  };

  var HELP_KEY = "kitAdminHelpHidden_v1";
  function getHelpHidden() {
    try { return JSON.parse(localStorage.getItem(HELP_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function setHelpHidden(tabKey, hidden) {
    try {
      var m = getHelpHidden();
      if (hidden) m[tabKey] = 1; else delete m[tabKey];
      localStorage.setItem(HELP_KEY, JSON.stringify(m));
    } catch (_) {}
  }
  function renderHelp(tabKey) {
    var box = document.getElementById("help-box");
    var tg = document.getElementById("btn-help-toggle");
    var h = HELP[tabKey];
    if (!h) {
      box.hidden = true;
      tg.hidden = true;
      return;
    }
    var hidden = Boolean(getHelpHidden()[tabKey]);
    box.innerHTML =
      '<div class="help__icon">💡</div><div>' +
      '<div class="help__title">' + esc(h.title) + "</div>" +
      "<ol>" + h.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" +
      (h.tips && h.tips.length
        ? '<div class="help__tips">' + h.tips.map(function (t) { return "<div>・" + t + "</div>"; }).join("") + "</div>"
        : "") +
      '</div><button type="button" class="help__close" id="help-close" title="次からこの画面では表示しません（右上の「❓ 使い方を表示」でまた出せます）">✕ 閉じる</button>';
    box.hidden = hidden;
    tg.hidden = !hidden;
    box.querySelector("#help-close").addEventListener("click", function () {
      setHelpHidden(tabKey, true);
      renderHelp(tabKey);
    });
  }

  function switchTab(tabKey) {
    if (!TAB_TITLES[tabKey]) tabKey = "home";
    var changed = APP.activeTab !== tabKey;
    APP.activeTab = tabKey;
    document.querySelectorAll(".nav-btn[data-tab]").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-tab") === tabKey);
    });
    document.querySelectorAll(".tab-pane").forEach(function (p) {
      var match = p.id === "tab-" + tabKey;
      p.hidden = !match;
      p.classList.toggle("is-active", match);
    });
    document.getElementById("topbar-title").textContent = TAB_TITLES[tabKey][0];
    document.getElementById("topbar-desc").textContent = TAB_TITLES[tabKey][1];
    renderHelp(tabKey);
    if (APP.loaded && tabKey === "home") renderHomeTab();
    if (APP.loaded && tabKey === "publish" && window.KIT_ADMIN_EXTRA) window.KIT_ADMIN_EXTRA.renderPublishTab();
    if (changed) window.scrollTo(0, 0);
  }

  /* ---------- ホーム画面 ---------- */
  function formatBytes(b) {
    b = Number(b) || 0;
    if (b >= 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + "MB";
    return Math.max(1, Math.round(b / 1024)) + "KB";
  }

  function daysFromToday(dateStr) {
    var p = String(dateStr || "").split("-");
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = new Date();
    t = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.round((d - t) / 86400000);
  }

  function nextScheduleEvent() {
    var t = todayStr();
    return (APP.data.schedule.events || [])
      .filter(function (e) { return String(e.end || e.start || "") >= t; })
      .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); })[0] || null;
  }

  var HOME_TASKS_MAIN = [
    { act: "tpl:preview", icon: "📢", title: "大会の前に、出場選手や日程を載せたい", desc: "出場選手の一覧・競技の時間割・PDFつきのお知らせ" },
    { act: "tpl:result", icon: "🏅", title: "大会の結果を載せたい", desc: "入賞者の記録の表＋写真のお知らせ" },
    { act: "tpl:ekiden", icon: "🎽", title: "駅伝の結果を載せたい", desc: "区間記録の表つきのお知らせ" },
    { act: "tpl:normal", icon: "📝", title: "活動報告・お礼などを載せたい", desc: "文章と写真だけのふつうのお知らせ" },
    { act: "tab:news", icon: "✏️", title: "前に書いたお知らせを直したい", desc: "お知らせの一覧から選んで編集" },
    { act: "tab:schedule", icon: "📅", title: "大会の予定を追加・変更したい", desc: "年間予定と「大会まで残り○日」の表示" },
    { act: "tab:results", icon: "🏆", title: "大会結果ページ・工大記録を更新したい", desc: "入賞者の一覧・歴代トップ3の記録" },
    { act: "tab:publish", icon: "🚀", title: "保存した内容をネットに出したい", desc: "大学サーバーへアップロードする手順" }
  ];
  var HOME_TASKS_SOMETIMES = [
    { act: "tab:members", icon: "👥", title: "部員が入部・退部した", desc: "部員紹介の名簿を直す" },
    { act: "tab:photos", icon: "🖼️", title: "トップページの写真を変えたい", desc: "最初の4枚・ギャラリー・各ページの写真" },
    { act: "tab:annual", icon: "🎓", title: "4月になった（新年度・代替わり）", desc: "年度・幹部・部長の挨拶・進級をまとめて" },
    { act: "restore", icon: "⏪", title: "間違えて保存した・元に戻したい", desc: "保存のたびに自動で取っているバックアップから戻す" },
    { act: "preview", icon: "👀", title: "サイトの見た目を確認したい", desc: "パソコン・スマホでの見え方をこの画面で確認" }
  ];

  function taskCardsHtml(list) {
    return (
      '<div class="task-grid">' +
      list.map(function (t) {
        return (
          '<button type="button" class="task" data-home-act="' + t.act + '">' +
          '<span class="task__icon">' + t.icon + "</span>" +
          '<span class="task__title">' + esc(t.title) + "</span>" +
          '<span class="task__desc">' + esc(t.desc) + "</span></button>"
        );
      }).join("") +
      "</div>"
    );
  }

  function renderHomeTab() {
    var root = document.getElementById("home-root");
    if (!root) return;
    var ev = nextScheduleEvent();
    var evDays = ev ? daysFromToday(ev.start) : null;
    var latest = APP.data.news[0];
    var changedN = (APP.changedFiles || []).length;
    var mb = (APP.siteBytes || 0) / 1024 / 1024;
    var pct = Math.min(100, Math.round((mb / 100) * 100));

    root.innerHTML =
      '<div class="home-hero">' +
      "<h3>👋 ここから陸上部のホームページを更新できます</h3>" +
      "<p>専門知識はいりません。下の「やりたいこと」を選んで、画面の案内どおりに進めてください。</p>" +
      '<div class="flow">' +
      '<div class="flow__step"><b>① 編集する</b><span>文字を入れたり、写真をドラッグしたりする</span></div>' +
      '<div class="flow__arrow">➜</div>' +
      '<div class="flow__step"><b>② 💾 保存する</b><span>右上のボタン。このパソコンの中のサイトが更新される（自動でバックアップも取ります）</span></div>' +
      '<div class="flow__arrow">➜</div>' +
      '<div class="flow__step flow__step--key"><b>③ 🚀 ネットに公開する</b><span>変わったファイルを大学サーバーへ送る。ここで初めてみんなのスマホに反映されます</span></div>' +
      "</div>" +
      '<p class="home-hero__note">⚠ ②の「保存」だけでは、まだネットには出ていません。最後に③を忘れずに！</p>' +
      "</div>" +
      '<div class="stat-tiles">' +
      '<div class="stat-tile"><span class="stat-tile__label">📅 次の大会</span>' +
      (ev
        ? '<span class="stat-tile__value">' + (evDays > 0 ? "あと " + evDays + " 日" : evDays === 0 ? "今日！" : "開催中") + "</span>" +
          '<span class="stat-tile__sub">' + esc(ev.start.replace(/-/g, "/") + "　" + ev.name) + "</span>"
        : '<span class="stat-tile__value">予定なし</span><span class="stat-tile__sub">「年間予定」で大会を追加できます</span>') +
      "</div>" +
      '<div class="stat-tile"><span class="stat-tile__label">📰 最新のお知らせ</span>' +
      (latest
        ? '<span class="stat-tile__value" style="font-size:16px">' + esc(latest.title || "（無題）") + "</span>" +
          '<span class="stat-tile__sub">' + esc(String(latest.date || "").replace(/-/g, "/")) + "　全 " + APP.data.news.length + " 件</span>"
        : '<span class="stat-tile__value">まだありません</span>') +
      "</div>" +
      '<div class="stat-tile' + (changedN ? " stat-tile--alert" : "") + '"><span class="stat-tile__label">🚀 まだネットに出していない変更</span>' +
      (changedN
        ? '<span class="stat-tile__value">' + changedN + " ファイル</span>" +
          '<span class="stat-tile__sub"><button type="button" class="btn btn--link" data-home-act="tab:publish">公開の手順へ ›</button></span>'
        : '<span class="stat-tile__value">なし</span><span class="stat-tile__sub">ネットと同じ状態です（アップロード完了を押した時点）</span>') +
      "</div>" +
      '<div class="stat-tile"><span class="stat-tile__label">💽 サイトの容量（上限 100MB）</span>' +
      '<span class="stat-tile__value">' + (APP.siteBytes ? mb.toFixed(1) + " MB" : "—") + "</span>" +
      '<div class="meter' + (pct >= 80 ? " meter--warn" : "") + '"><span style="width:' + pct + '%"></span></div>' +
      "</div>" +
      "</div>" +
      (APP.dirty
        ? '<div class="callout callout--gold" style="margin-bottom:8px">● 保存していない変更があります（' + esc((APP.pending.areas || []).join("・")) + '）。右上の「💾 保存する」を押してください。</div>'
        : "") +
      '<div class="section-title">✏️ やりたいことを選んでください</div>' +
      taskCardsHtml(HOME_TASKS_MAIN) +
      '<div class="section-title">🗓 ときどき・年に1回</div>' +
      taskCardsHtml(HOME_TASKS_SOMETIMES) +
      '<div class="section-title">📏 大学サーバーのルール（守らないと公開停止になることがあります）</div>' +
      '<div class="callout callout--danger"><ul class="rules">' +
      "<li><b>営利目的のサイトへのリンクは貼らない</b>（SNS・企業・記録速報サイトなど）。結果は記事の中に文字や表で書きましょう。</li>" +
      "<li><b>パスワードで見られるページは作らない。</b></li>" +
      "<li><b>容量は100MBまで。</b>写真はこのツールが自動で軽くするので、普段は気にしなくて大丈夫です。</li>" +
      "<li>（マナー）部員の写真や名前を載せるときは、本人が嫌がっていないか気をつけましょう。</li>" +
      "</ul></div>";
  }

  function runHomeAction(act) {
    if (act.indexOf("tpl:") === 0) {
      addNewsFromTemplate(act.slice(4));
    } else if (act.indexOf("tab:") === 0) {
      switchTab(act.slice(4));
    } else if (act === "restore") {
      switchTab("publish");
      setTimeout(function () {
        var el = document.getElementById("publish-backups");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else if (act === "preview") {
      document.getElementById("btn-open-preview").click();
    }
  }

  document.getElementById("home-root").addEventListener("click", function (e) {
    var b = e.target.closest("[data-home-act]");
    if (b) runHomeAction(b.getAttribute("data-home-act"));
  });

  function renderAllTabs() {
    updateBadges();
    renderHomeTab();
    renderNewsTab();
    renderPhotosTab();
    if (window.KIT_ADMIN_EXTRA) {
      window.KIT_ADMIN_EXTRA.renderExtraTabs();
    }
  }

  document.querySelectorAll(".nav-btn[data-tab]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchTab(btn.getAttribute("data-tab"));
    });
  });

  document.getElementById("news-list-items").addEventListener("click", function (e) {
    var row = e.target.closest("[data-news-idx]");
    if (!row) return;
    APP.selectedNewsIdx = +row.getAttribute("data-news-idx");
    renderNewsTab();
  });

  document.getElementById("news-search").addEventListener("input", function (e) {
    APP.newsSearch = e.target.value;
    renderNewsList();
  });

  document.getElementById("btn-new-news").addEventListener("click", openNewNewsChooser);

  document.getElementById("btn-save-all").addEventListener("click", function () {
    saveAllChanges();
  });

  document.getElementById("btn-reload-data").addEventListener("click", function () {
    var areas = (APP.pending.areas || []).join("・");
    if (APP.dirty && !confirm("保存していない変更（" + areas + "）をすべて取り消して、最後に保存した状態に戻しますか？\n\n※取り消した内容は戻せません。")) return;
    loadAllData().then(function () {
      toast("編集を取り消して、最後に保存した状態に戻しました", "success");
    });
  });

  document.getElementById("save-state").addEventListener("click", function () {
    if (!APP.dirty) return;
    refreshPending();
    var areas = APP.pending.areas || [];
    if (!areas.length) return;
    openGenericModal(
      "まだ保存していない変更",
      '<p style="margin-bottom:10px">次の場所が変更されています。<b>「💾 保存する」</b>を押すと確定します（保存前の状態は自動でバックアップされます）。</p>' +
        '<ul style="margin:0 0 16px;padding-left:1.3em">' + areas.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" +
        '<div class="btn-row" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn--subtle" id="pend-undo">↺ 全部取り消す</button>' +
        '<button type="button" class="btn btn--primary" id="pend-save">💾 保存する</button></div>',
      function (body, modal) {
        body.querySelector("#pend-save").addEventListener("click", function () { modal.close(); saveAllChanges(); });
        body.querySelector("#pend-undo").addEventListener("click", function () { modal.close(); document.getElementById("btn-reload-data").click(); });
      }
    );
  });

  document.getElementById("btn-help-toggle").addEventListener("click", function () {
    setHelpHidden(APP.activeTab, false);
    renderHelp(APP.activeTab);
  });

  document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var dlg = document.getElementById(btn.getAttribute("data-close-modal"));
      if (dlg) dlg.close();
    });
  });

  // Ctrl+S / Cmd+S ショートカット保存
  window.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      saveAllChanges();
    }
  });

  // 未保存離脱警告
  window.addEventListener("beforeunload", function (e) {
    if (APP.dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // tabs-extra.js から利用する共通関数を公開
  APP.helpers = {
    esc: esc,
    pad2: pad2,
    todayStr: todayStr,
    toast: toast,
    markDirty: markDirty,
    refreshPending: refreshPending,
    refreshInfo: refreshInfo,
    updateBadges: updateBadges,
    formatBytes: formatBytes,
    daysFromToday: daysFromToday,
    externalLinkWarning: externalLinkWarning,
    renderHomeTab: renderHomeTab,
    apiPost: apiPost,
    convertAndUploadImage: convertAndUploadImage,
    uploadPdfFile: uploadPdfFile,
    openMediaPicker: openMediaPicker,
    openGenericModal: openGenericModal,
    openSitePreview: openSitePreview,
    switchTab: switchTab,
    saveAllChanges: saveAllChanges,
    loadAllData: loadAllData,
    renderAllTabs: renderAllTabs
  };

  loadAllData().catch(function (err) {
    console.error(err);
    toast("サイトのデータを読み込めませんでした: " + err.message, "error");
    var mc = document.getElementById("main-content");
    if (mc) {
      mc.innerHTML =
        '<div class="panel"><div class="panel__head"><h3>📁 サイトのファイルが見つかりませんでした</h3></div>' +
        '<div class="panel__body"><div class="form-grid">' +
        '<div class="callout callout--gold">' +
        "このツールは、<b>陸上部サイトのフォルダ（<code>index.html</code> があるフォルダ）の中</b>に置いて使います。<br>" +
        "次の3つを、サイトのフォルダにそのままコピーしてから、もう一度 <code>サイト編集ツールを開く.bat</code> をダブルクリックしてください。" +
        '<ul style="margin:8px 0 0;padding-left:1.3em"><li><code>_admin</code> フォルダ</li><li><code>サイト編集ツールを開く.bat</code></li><li><code>使い方ガイド（HP更新マニュアル）.txt</code></li></ul>' +
        "</div>" +
        '<p class="muted">エラーの内容：' + esc(err.message || String(err)) + "</p>" +
        "</div></div></div>";
    }
  });
})();
