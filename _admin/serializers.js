/* =========================================================
   データ出力 (js/data/*.js) および HTML セクション読み書きモジュール
   ========================================================= */
(function () {
  "use strict";

  function j(v) {
    return JSON.stringify(v == null ? "" : v);
  }

  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /* 「初心者も、経験者も。」のような行を <span class="nb"> で綺麗に折り返し保護 */
  function formatNbLines(text) {
    var lines = String(text || "").split(/\r?\n/);
    return lines
      .map(function (line) {
        var parts = line.split(/(?<=、|。|！|!)/).filter(Boolean);
        if (parts.length <= 1) return '<span class="nb">' + escHtml(line) + "</span>";
        return parts
          .map(function (p) {
            return '<span class="nb">' + escHtml(p) + "</span>";
          })
          .join("");
      })
      .join("<br>");
  }

  /* =========================================================
     1. js/data/*.js シリアライザ
     ========================================================= */
  function serializeNewsJs(newsList) {
    var header = [
      "/* =========================================================",
      "   お知らせデータ（news.html とトップページの NEWS 欄で使用）",
      "   ※「サイト編集ツールを開く.bat」から画面上で簡単に追加・編集できます",
      "   ========================================================= */",
      "window.KIT_NEWS = ["
    ].join("\n");

    var items = (newsList || []).map(function (n) {
      var clean = {};
      clean.id = String(n.id || "").trim();
      clean.date = String(n.date || "").trim();
      clean.category = String(n.category || "お知らせ").trim();
      clean.title = String(n.title || "").trim();
      if (n.summary && String(n.summary).trim()) clean.summary = String(n.summary).trim();

      if (n.link && String(n.link).trim()) {
        clean.link = String(n.link).trim();
        return "  " + JSON.stringify(clean);
      }

      if (n.meet && (n.meet.name || n.meet.date || n.meet.place)) {
        clean.meet = {
          name: String(n.meet.name || "").trim(),
          date: String(n.meet.date || "").trim(),
          place: String(n.meet.place || "").trim()
        };
      }
      if (Array.isArray(n.body)) {
        var bodyArr = n.body.map(function (p) { return String(p || "").trim(); }).filter(Boolean);
        if (bodyArr.length) clean.body = bodyArr;
      }
      if (Array.isArray(n.photos)) {
        var photos = n.photos
          .filter(function (p) { return p && String(p.file || "").trim(); })
          .map(function (p) {
            return { file: String(p.file).trim(), caption: String(p.caption || "").trim() };
          });
        if (photos.length) clean.photos = photos;
      }
      if (n.ekiden && Array.isArray(n.ekiden.legs) && n.ekiden.legs.length) {
        var ek = {
          title: String(n.ekiden.title || "金沢工業大学の区間記録").trim(),
          division: String(n.ekiden.division || "").trim(),
          rank: String(n.ekiden.rank || "").trim(),
          total: String(n.ekiden.total || "").trim(),
          distance: String(n.ekiden.distance || "").trim(),
          legs: n.ekiden.legs.map(function (l, idx) {
            return [
              Number(l[0]) || idx + 1,
              String(l[1] || "").trim(),
              String(l[2] || "").trim(),
              String(l[3] || "").trim(),
              String(l[4] || "").trim(),
              String(l[5] || "").trim(),
              String(l[6] || "").trim(),
              String(l[7] || "").trim()
            ];
          })
        };
        if (n.ekiden.note && String(n.ekiden.note).trim()) ek.note = String(n.ekiden.note).trim();
        clean.ekiden = ek;
      }
      if (Array.isArray(n.timetableDays) && n.timetableDays.some(Boolean)) {
        clean.timetableDays = n.timetableDays.map(function (d) { return String(d || "").trim(); }).filter(Boolean);
      }
      if (Array.isArray(n.timetable) && n.timetable.length) {
        clean.timetable = n.timetable
          .filter(function (r) { return r && (r[1] || r[3]); })
          .map(function (r) {
            return [
              Number(r[0]) || 1,
              String(r[1] || "").trim(),
              String(r[2] || "男子").trim(),
              String(r[3] || "").trim(),
              String(r[4] || "").trim()
            ];
          });
      }
      if (n.entriesTitle && String(n.entriesTitle).trim()) {
        clean.entriesTitle = String(n.entriesTitle).trim();
      }
      if (Array.isArray(n.entries) && n.entries.length) {
        clean.entries = n.entries
          .filter(function (e) { return e && (e[1] || e[4]); })
          .map(function (e) {
            return [
              String(e[0] || "男子").trim(),
              String(e[1] || "").trim(),
              String(e[2] || "").trim(),
              String(e[3] || "").trim(),
              String(e[4] || "").trim(),
              String(e[5] || "").trim(),
              String(e[6] || "").trim(),
              String(e[7] || "").trim(),
              String(e[8] || "").trim()
            ];
          });
      }
      if (n.entriesNote && String(n.entriesNote).trim()) {
        clean.entriesNote = String(n.entriesNote).trim();
      }
      if (Array.isArray(n.attachments)) {
        var atts = n.attachments
          .filter(function (a) { return a && String(a.file || "").trim(); })
          .map(function (a) {
            return {
              type: a.type === "image" ? "image" : "pdf",
              label: String(a.label || "").trim(),
              file: String(a.file || "").trim()
            };
          });
        if (atts.length) clean.attachments = atts;
      }
      if (Array.isArray(n.links)) {
        var lks = n.links
          .filter(function (l) { return l && String(l.label || "").trim() && String(l.url || "").trim(); })
          .map(function (l) {
            return { label: String(l.label).trim(), url: String(l.url).trim() };
          });
        if (lks.length) clean.links = lks;
      }

      return JSON.stringify(clean, null, 2)
        .split("\n")
        .map(function (line) { return "  " + line; })
        .join("\n");
    });

    return header + "\n" + items.join(",\n\n") + "\n];\n";
  }

  function serializeMembersJs(membersObj) {
    var year = Number(membersObj.year) || new Date().getFullYear();
    var rows = (membersObj.members || []).map(function (m) {
      var arr = [
        Number(m[0]) || 1,
        String(m[1] || "").trim(),
        String(m[2] || "").trim(),
        String(m[3] || "").trim(),
        String(m[4] || "").trim(),
        String(m[5] || "").trim(),
        String(m[6] || "").trim()
      ];
      if (m[7] && String(m[7]).trim()) arr.push(String(m[7]).trim());
      return "    " + JSON.stringify(arr);
    });
    return [
      "/* =========================================================",
      "   部員データ（member.html とトップページの部員数で使用）",
      "   [ 学年, \"名前\", \"学部\", \"学科\", \"出身\", \"出身校\", \"種目\", \"役職(省略可)\" ]",
      "   ========================================================= */",
      "window.KIT_MEMBERS = {",
      "  year: " + year + ",",
      "  members: [",
      rows.join(",\n"),
      "  ]",
      "};",
      ""
    ].join("\n");
  }

  function serializeScheduleJs(schedObj) {
    var year = Number(schedObj.year) || new Date().getFullYear();
    var rows = (schedObj.events || []).map(function (ev) {
      var o = {
        start: String(ev.start || "").trim(),
        end: String(ev.end || ev.start || "").trim(),
        name: String(ev.name || "").trim(),
        place: String(ev.place || "").trim()
      };
      if (ev.tentative) o.tentative = true;
      if (ev.countdown && String(ev.countdown).trim()) o.countdown = String(ev.countdown).trim();
      if (ev.news && String(ev.news).trim()) o.news = String(ev.news).trim();
      if (ev.resultNews && String(ev.resultNews).trim()) o.resultNews = String(ev.resultNews).trim();
      return "    " + JSON.stringify(o);
    });
    return [
      "/* =========================================================",
      "   年間予定データ（schedule.html とトップページの「NEXT RACE」で使用）",
      "   ========================================================= */",
      "window.KIT_SCHEDULE = {",
      "  year: " + year + ",",
      "  events: [",
      rows.join(",\n"),
      "  ]",
      "};",
      ""
    ].join("\n");
  }

  function serializeResultsJs(resultsArr) {
    var body = JSON.stringify(resultsArr || [], null, 2);
    return [
      "/* =========================================================",
      "   大会結果データ（result.html で使用）",
      "   ========================================================= */",
      "window.KIT_RESULTS = " + body + ";",
      ""
    ].join("\n");
  }

  function serializeRecordsJs(recordsObj) {
    function fmtSide(list) {
      return (list || [])
        .map(function (ev) {
          var rows = (ev.rows || []).map(function (r) {
            var rank = Number(r[0]) || 1;
            var name = String(r[1] || "").trim();
            var mark = String(r[2] || "").trim();
            return r[3] ? [rank, name, mark, true] : [rank, name, mark];
          });
          return "    { event: " + j(ev.event) + ", cat: " + j(ev.cat) + ", rows: " + JSON.stringify(rows) + " }";
        })
        .join(",\n");
    }
    return [
      "/* =========================================================",
      "   工大記録データ（University Record.html / University Record_woman.html で使用）",
      "   ========================================================= */",
      "window.KIT_RECORDS = {",
      "  men: [",
      fmtSide(recordsObj.men),
      "  ],",
      "  women: [",
      fmtSide(recordsObj.women),
      "  ]",
      "};",
      ""
    ].join("\n");
  }

  /* =========================================================
     2. HTML ページの解析（DOMParser）とマーカー置換
     ========================================================= */
  var SUBPAGE_BANNER_FILES = [
    { file: "news.html", label: "お知らせページ" },
    { file: "activity.html", label: "活動紹介ページ" },
    { file: "member.html", label: "部員紹介ページ" },
    { file: "schedule.html", label: "年間予定ページ" },
    { file: "result.html", label: "大会結果ページ" },
    { file: "University Record.html", label: "工大記録・男子" },
    { file: "University Record_woman.html", label: "工大記録・女子" },
    { file: "sinnyusei.html", label: "新入生の方へ" },
    { file: "inquiry.html", label: "お問い合わせ" }
  ];

  function cleanImgSrc(src) {
    return String(src || "").replace(/\?v=[^&"']*$/, "");
  }

  function htmlLinesFromBrElement(el) {
    if (!el) return "";
    var clone = el.cloneNode(true);
    clone.querySelectorAll("br").forEach(function (br) {
      br.replaceWith("\n");
    });
    return clone.textContent
      .split("\n")
      .map(function (s) { return s.trim(); })
      .join("\n")
      .trim();
  }

  function parseHtmlSiteState(htmlMap) {
    var parser = new DOMParser();
    var idxDoc = parser.parseFromString(htmlMap["index.html"] || "", "text/html");
    var actDoc = parser.parseFromString(htmlMap["activity.html"] || "", "text/html");
    var freshDoc = parser.parseFromString(htmlMap["sinnyusei.html"] || "", "text/html");

    // 1. HERO
    var slideEls = Array.from(idxDoc.querySelectorAll(".hero__slide img"));
    var capEls = Array.from(idxDoc.querySelectorAll(".hero__caption"));
    var heroSlides = slideEls.map(function (img, i) {
      var cap = capEls[i];
      return {
        src: cleanImgSrc(img.getAttribute("src")),
        alt: img.getAttribute("alt") || "",
        word: cap && cap.querySelector(".word") ? cap.querySelector(".word").textContent.trim() : "",
        jp: cap && cap.querySelector(".jp") ? cap.querySelector(".jp").textContent.trim() : ""
      };
    });
    var heroSubJp = (idxDoc.querySelector(".hero__jp") || {}).textContent || "金沢工業大学 陸上競技部";
    var heroCopy = (idxDoc.querySelector(".hero__copy") || {}).textContent || "本気で「記録」をやぶる。";

    // 2. ABOUT
    var aboutTextWrap = idxDoc.querySelector(".about__text");
    var aboutLead = aboutTextWrap ? htmlLinesFromBrElement(aboutTextWrap.querySelector(".lead-mincho")) : "";
    var aboutBodies = aboutTextWrap
      ? Array.from(aboutTextWrap.querySelectorAll("p.body")).map(function (p) { return p.textContent.trim(); })
      : [];
    var photoAImg = idxDoc.querySelector(".about__photo--a img");
    var photoBImg = idxDoc.querySelector(".about__photo--b img");

    // 3. STATS (4枠)
    var stats = Array.from(idxDoc.querySelectorAll(".stats .stat")).map(function (st, idx) {
      var numEl = st.querySelector(".num");
      return {
        label: (st.querySelector(".stat__label") || {}).textContent || "",
        count: numEl ? numEl.getAttribute("data-count") || numEl.textContent.trim() : "0",
        unit: (st.querySelector(".unit") || {}).textContent || "",
        desc: (st.querySelector(".stat__desc") || {}).textContent || "",
        isMemberCount: numEl ? numEl.hasAttribute("data-member-count") : idx === 0
      };
    });

    // 4. MENU CARDS
    var menuCards = Array.from(idxDoc.querySelectorAll(".menu-grid .menu-card")).map(function (card, idx) {
      var img = card.querySelector(".menu-card__img img");
      var jpEl = card.querySelector(".menu-card__jp");
      var jpText = "";
      if (jpEl) {
        var c = jpEl.cloneNode(true);
        c.querySelectorAll(".menu-card__arrow").forEach(function (a) { a.remove(); });
        jpText = c.textContent.trim();
      }
      return {
        href: card.getAttribute("href") || "",
        no: (card.querySelector(".menu-card__no") || {}).textContent || pad2(idx + 1),
        en: (card.querySelector(".menu-card__en") || {}).textContent || "",
        jp: jpText,
        src: img ? cleanImgSrc(img.getAttribute("src")) : "",
        desc: (card.querySelector(".menu-card__desc") || {}).textContent || ""
      };
    });

    // 5. GALLERY & JOIN BG
    var gallery = Array.from(idxDoc.querySelectorAll(".hscroll__item img")).map(function (img) {
      return {
        src: cleanImgSrc(img.getAttribute("src")),
        alt: img.getAttribute("alt") || ""
      };
    });
    var joinBgImg = idxDoc.querySelector("#join .join__bg img");
    var joinBg = joinBgImg ? cleanImgSrc(joinBgImg.getAttribute("src")) : "img/photo/s1.webp";

    // 6. ACTIVITY: 幹部構成 & 週間練習予定
    var leadersSection = actDoc.querySelector(".leaders");
    var leadersHeadJp = actDoc.querySelector(".section .sec-head__jp");
    var leadersHeading = leadersHeadJp ? leadersHeadJp.textContent.trim() : "2026 幹部構成";
    var leaders = leadersSection
      ? Array.from(leadersSection.querySelectorAll(".leader")).map(function (l) {
          return {
            roleEn: (l.querySelector(".leader__role") || {}).textContent || "",
            roleJp: (l.querySelector(".leader__role-jp") || {}).textContent || "",
            name: (l.querySelector(".leader__name") || {}).textContent || ""
          };
        })
      : [];

    var practiceDays = Array.from(actDoc.querySelectorAll(".week .day")).map(function (d) {
      return {
        day: d.getAttribute("data-day") || "1",
        en: (d.querySelector(".day__en") || {}).textContent || "",
        jp: (d.querySelector(".day__jp") || {}).textContent || "",
        off: d.classList.contains("day--off"),
        time: (d.querySelector(".day__time") || {}).textContent || "",
        place: (d.querySelector(".day__place") || {}).textContent || ""
      };
    });
    var weekNoteEl = actDoc.querySelector(".week-note");
    var practiceNote = weekNoteEl ? weekNoteEl.textContent.trim() : "雨の場合は体育館に変更になります";

    // 7. FRESHMEN (sinnyusei.html): WELCOME / Q&A / 先輩からの言葉
    var welSec = freshDoc.querySelector(".welcome");
    var welcomeLead = welSec ? htmlLinesFromBrElement(welSec.querySelector(".lead-mincho")) : "";
    var welcomeIntroEl = welSec ? welSec.querySelector("p[style]") || welSec.querySelectorAll("p")[1] : null;
    var welcomeIntro = welcomeIntroEl ? htmlLinesFromBrElement(welcomeIntroEl) : "";
    var welcomePoints = welSec
      ? Array.from(welSec.querySelectorAll(".welcome__points li")).map(function (li) { return li.textContent.trim(); })
      : [];
    var welImg = welSec ? welSec.querySelector(".welcome__photo img") : null;
    var welcomePhoto = {
      src: welImg ? cleanImgSrc(welImg.getAttribute("src")) : "img/top/top01.webp",
      alt: welImg ? welImg.getAttribute("alt") || "" : ""
    };

    var qaItems = Array.from(freshDoc.querySelectorAll(".qa details")).map(function (det) {
      var sumClone = det.querySelector("summary").cloneNode(true);
      sumClone.querySelectorAll(".mark, .toggle").forEach(function (x) { x.remove(); });
      var ansP = det.querySelector(".answer p");
      var linkLabel = "", linkUrl = "", aText = "";
      if (ansP) {
        var pClone = ansP.cloneNode(true);
        var aEl = pClone.querySelector("a");
        if (aEl) {
          linkLabel = aEl.textContent.trim();
          linkUrl = aEl.getAttribute("href") || "";
          aEl.remove();
        }
        aText = pClone.textContent.trim();
      }
      return {
        q: sumClone.textContent.trim(),
        a: aText,
        linkLabel: linkLabel,
        linkUrl: linkUrl
      };
    });

    var msgEl = freshDoc.querySelector(".message");
    var captainMessage = {
      roleEn: msgEl && msgEl.querySelector(".message__who small") ? msgEl.querySelector(".message__who small").textContent.trim() : "CAPTAIN",
      name: msgEl && msgEl.querySelector(".message__who b") ? msgEl.querySelector(".message__who b").textContent.trim() : "",
      sub: msgEl && msgEl.querySelector(".message__who span") ? msgEl.querySelector(".message__who span").textContent.trim() : "",
      body: msgEl ? htmlLinesFromBrElement(msgEl.querySelector(".message__body")) : ""
    };
    var freshJoinImg = freshDoc.querySelector(".join .join__bg img");
    var freshmenJoinBg = freshJoinImg ? cleanImgSrc(freshJoinImg.getAttribute("src")) : "img/top/top04.webp";

    // 8. 各下層ページのヘッダー背景画像
    var subpageBanners = SUBPAGE_BANNER_FILES.map(function (item) {
      var d = parser.parseFromString(htmlMap[item.file] || "", "text/html");
      var img = d.querySelector(".page-hero__bg img");
      var style = img ? img.getAttribute("style") || "" : "";
      var m = style.match(/center\s+(\d+)%/);
      return {
        file: item.file,
        label: item.label,
        src: img ? cleanImgSrc(img.getAttribute("src")) : "img/top/top01.webp",
        posY: m ? parseInt(m[1], 10) : 40
      };
    });

    return {
      heroSlides: heroSlides,
      heroSubJp: heroSubJp.trim(),
      heroCopy: heroCopy.trim(),
      aboutLead: aboutLead,
      aboutBodies: aboutBodies,
      aboutPhotoA: {
        src: photoAImg ? cleanImgSrc(photoAImg.getAttribute("src")) : "img/photo/ic.webp",
        alt: photoAImg ? photoAImg.getAttribute("alt") || "" : ""
      },
      aboutPhotoB: {
        src: photoBImg ? cleanImgSrc(photoBImg.getAttribute("src")) : "img/top/top03.webp",
        alt: photoBImg ? photoBImg.getAttribute("alt") || "" : ""
      },
      stats: stats,
      menuCards: menuCards,
      gallery: gallery,
      joinBg: joinBg,
      leadersHeading: leadersHeading,
      leaders: leaders,
      practiceDays: practiceDays,
      practiceNote: practiceNote,
      welcomeLead: welcomeLead,
      welcomeIntro: welcomeIntro,
      welcomePoints: welcomePoints,
      welcomePhoto: welcomePhoto,
      qaItems: qaItems,
      captainMessage: captainMessage,
      freshmenJoinBg: freshmenJoinBg,
      subpageBanners: subpageBanners
    };
  }

  function replaceMarker(html, markerName, innerContent, indent, fallbackFn) {
    var startTag = "<!-- KIT:" + markerName + ":START -->";
    var endTag = "<!-- KIT:" + markerName + ":END -->";
    var sIdx = html.indexOf(startTag);
    var eIdx = html.indexOf(endTag);
    var pad = indent || "";
    if (sIdx >= 0 && eIdx > sIdx) {
      return html.slice(0, sIdx + startTag.length) + "\n" + innerContent + "\n" + pad + html.slice(eIdx);
    }
    if (typeof fallbackFn === "function") {
      var wrapped = pad + startTag + "\n" + innerContent + "\n" + pad + endTag;
      return fallbackFn(html, wrapped);
    }
    return html;
  }

  function updateVersionStrings(html, ver) {
    return html.replace(/((?:href|src)="(?:css|js)\/[^"?]+)(?:\?v=[^"]*)?(")/g, "$1?v=" + ver + "$2");
  }

  function buildUpdatedHtmlFiles(originalHtmlMap, siteState, memberCount, ver) {
    var out = {};
    Object.keys(originalHtmlMap).forEach(function (k) {
      out[k] = originalHtmlMap[k];
    });

    // 1. index.html 更新
    var idx = out["index.html"];
    var slides = siteState.heroSlides || [];
    var totalSlides = slides.length || 1;

    var heroSlidesHtml = slides
      .map(function (s, i) {
        return (
          '        <div class="hero__slide"><img src="' +
          escHtml(s.src) +
          '" alt="' +
          escHtml(s.alt) +
          '" width="1477" height="1108"' +
          (i === 0 ? ' fetchpriority="high"' : "") +
          "></div>"
        );
      })
      .join("\n");

    var heroSubHtml = [
      '          <div class="hero__sub">',
      '            <p class="hero__jp">' + escHtml(siteState.heroSubJp) + "</p>",
      '            <p class="hero__copy">' + escHtml(siteState.heroCopy) + "</p>",
      "          </div>"
    ].join("\n");

    var heroCapsHtml =
      '        <div class="hero__captions" aria-hidden="true">\n' +
      slides
        .map(function (s, i) {
          return (
            '          <p class="hero__caption' +
            (i === 0 ? " is-active" : "") +
            '"><span class="no">' +
            pad2(i + 1) +
            " / " +
            pad2(totalSlides) +
            '</span><span class="word">' +
            escHtml(s.word) +
            '</span><span class="jp">' +
            escHtml(s.jp) +
            "</span></p>"
          );
        })
        .join("\n") +
      "\n        </div>";

    var heroIdxHtml =
      '        <ol class="hero__index" aria-hidden="true">\n' +
      slides
        .map(function (_, i) {
          return '          <li' + (i === 0 ? ' class="is-active"' : "") + ">" + pad2(i + 1) + '<span class="bar"><i></i></span></li>';
        })
        .join("\n") +
      "\n        </ol>";

    var aboutBodiesHtml = (siteState.aboutBodies || [])
      .filter(function (p) { return String(p || "").trim(); })
      .map(function (p, i) {
        return '            <p class="body" data-reveal' + (i > 0 ? ' style="margin-top:14px"' : "") + ">" + escHtml(p.trim()) + "</p>";
      })
      .join("\n");
    var aboutTextHtml =
      '            <p class="lead-mincho" data-reveal>' + formatNbLines(siteState.aboutLead) + "</p>\n" + aboutBodiesHtml;

    var aboutPhotosHtml = [
      '            <div class="about__photo about__photo--a" data-reveal="mask"><img src="' +
        escHtml(siteState.aboutPhotoA.src) +
        '" alt="' +
        escHtml(siteState.aboutPhotoA.alt) +
        '" data-parallax="0.08" loading="lazy"></div>',
      '            <div class="about__photo about__photo--b" data-reveal="mask" style="--d:.2s"><img src="' +
        escHtml(siteState.aboutPhotoB.src) +
        '" alt="' +
        escHtml(siteState.aboutPhotoB.alt) +
        '" data-parallax="-0.06" loading="lazy"></div>'
    ].join("\n");

    var statsHtml =
      '        <div class="stats" data-stagger="0.1">\n' +
      (siteState.stats || [])
        .map(function (st, i) {
          var isMem = st.isMemberCount || i === 0;
          var countVal = isMem ? String(memberCount) : String(st.count || "0").trim();
          return [
            '          <div class="stat">',
            '            <p class="stat__label">' + escHtml(st.label) + "</p>",
            '            <p class="stat__value"><span class="num" data-count="' +
              escHtml(countVal) +
              '"' +
              (isMem ? " data-member-count" : "") +
              '>0</span><span class="unit">' +
              escHtml(st.unit) +
              "</span></p>",
            '            <p class="stat__desc">' + escHtml(st.desc) + "</p>",
            "          </div>"
          ].join("\n");
        })
        .join("\n") +
      "\n        </div>";

    var arrowSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
    var menuCardsHtml =
      '        <div class="menu-grid">\n' +
      (siteState.menuCards || [])
        .map(function (c, i) {
          return [
            '          <a class="menu-card" href="' + escHtml(c.href) + '" data-reveal' + (i % 2 === 1 ? ' style="--d:.1s"' : "") + ">",
            '            <div class="menu-card__img" data-parallax="0.1"><img src="' + escHtml(c.src) + '" alt="" loading="lazy"></div>',
            '            <span class="menu-card__no en">' + escHtml(pad2(i + 1)) + "</span>",
            '            <div class="menu-card__body">',
            '              <span class="menu-card__en">' + escHtml(c.en) + "</span>",
            '              <span class="menu-card__jp">' + escHtml(c.jp) + '<span class="menu-card__arrow">' + arrowSvg + "</span></span>",
            '              <span class="menu-card__desc">' + escHtml(c.desc) + "</span>",
            "            </div>",
            "          </a>"
          ].join("\n");
        })
        .join("\n") +
      "\n        </div>";

    var galleryHtml = (siteState.gallery || [])
      .map(function (g, i) {
        return (
          '          <figure class="hscroll__item"><img src="' +
          escHtml(g.src) +
          '" alt="' +
          escHtml(g.alt) +
          '" loading="lazy"><figcaption>' +
          pad2(i + 1) +
          "</figcaption></figure>"
        );
      })
      .join("\n");

    var joinBgHtml = '      <div class="join__bg" data-parallax="0.18"><img src="' + escHtml(siteState.joinBg) + '" alt="" loading="lazy"></div>';

    idx = replaceMarker(idx, "HERO_SLIDES", heroSlidesHtml, "        ", function (h, w) {
      return h.replace(/(<div class="hero__sticky">\s*\r?\n)((?:[ \t]*<div class="hero__slide">[\s\S]*?<\/div>\s*\r?\n)+)([ \t]*<div class="hero__shade"><\/div>)/, "$1" + w + "\n$3");
    });
    idx = replaceMarker(idx, "HERO_SUB", heroSubHtml, "          ", function (h, w) {
      return h.replace(/[ \t]*<div class="hero__sub">[\s\S]*?<\/div>/, w);
    });
    idx = replaceMarker(idx, "HERO_CAPTIONS", heroCapsHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="hero__captions"[^>]*>[\s\S]*?<\/div>/, w);
    });
    idx = replaceMarker(idx, "HERO_INDEX", heroIdxHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<ol class="hero__index"[^>]*>[\s\S]*?<\/ol>/, w);
    });
    idx = replaceMarker(idx, "ABOUT_TEXT", aboutTextHtml, "            ", function (h, w) {
      return h.replace(/(<div class="about__text">[\s\S]*?<\/div>\s*\r?\n)([\s\S]*?)(\r?\n[ \t]*<a class="btn" href="activity\.html")/, "$1" + w + "$3");
    });
    idx = replaceMarker(idx, "ABOUT_PHOTOS", aboutPhotosHtml, "            ", function (h, w) {
      return h.replace(/(<div class="about__photos">\s*\r?\n)([\s\S]*?)(\r?\n[ \t]*<div class="about__badge")/, "$1" + w + "$3");
    });
    idx = replaceMarker(idx, "STATS", statsHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="stats"[^>]*>(?:\s*<div class="stat">[\s\S]*?<\/div>)+\s*<\/div>/, w);
    });
    idx = replaceMarker(idx, "MENU_CARDS", menuCardsHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="menu-grid">[\s\S]*?<\/div>(?=\s*<div class="sub-menu")/, w);
    });
    idx = replaceMarker(idx, "GALLERY", galleryHtml, "          ", function (h, w) {
      // 末尾の </div> 行のインデントを消さないよう、各 figure 行の「行末の改行」までだけを置き換える
      return h.replace(/(?:[ \t]*<figure class="hscroll__item">[\s\S]*?<\/figure>[ \t]*\r?\n)+(?=[ \t]*<\/div>\s*<div class="hscroll__bar")/, w + "\n");
    });
    idx = replaceMarker(idx, "JOIN_BG", joinBgHtml, "      ", function (h, w) {
      return h.replace(/(<section class="join" id="join">\s*\r?\n)[ \t]*<div class="join__bg"[^>]*><img [^>]*><\/div>/, "$1" + w);
    });
    out["index.html"] = idx;

    // 2. activity.html 更新
    var act = out["activity.html"];
    var leadersHtml = [
      '        <div class="page-intro">',
      '          <div class="sec-head" style="margin-bottom:0">',
      '            <span class="sec-head__en" data-split>LEADERS</span>',
      '            <span class="sec-head__jp" data-reveal>' + escHtml(siteState.leadersHeading) + "</span>",
      "          </div>",
      "        </div>",
      '        <div class="leaders" data-stagger="0.08">',
      (siteState.leaders || [])
        .map(function (l) {
          return (
            '          <div class="leader"><p class="leader__role">' +
            escHtml(l.roleEn) +
            '</p><p class="leader__role-jp">' +
            escHtml(l.roleJp) +
            '</p><p class="leader__name">' +
            escHtml(l.name) +
            "</p></div>"
          );
        })
        .join("\n"),
      "        </div>"
    ].join("\n");

    var rainSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 8.5 3.5 3.5 0 0 1 18 15H7z"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/></svg>';
    var practiceHtml = [
      '        <div class="week" data-stagger="0.06">',
      (siteState.practiceDays || [])
        .map(function (d) {
          var cls = d.off ? "day day--off" : "day";
          return (
            '          <div class="' +
            cls +
            '" data-day="' +
            escHtml(d.day) +
            '"><div class="day__head"><p class="day__en en">' +
            escHtml(d.en) +
            '</p><p class="day__jp">' +
            escHtml(d.jp) +
            '</p></div><p class="day__time">' +
            escHtml(d.off ? "OFF" : d.time) +
            '</p><p class="day__place">' +
            escHtml(d.place) +
            "</p></div>"
          );
        })
        .join("\n"),
      "        </div>",
      '        <p class="week-note" data-reveal>',
      "          " + rainSvg,
      "          " + escHtml(siteState.practiceNote),
      "        </p>"
    ].join("\n");

    act = replaceMarker(act, "LEADERS", leadersHtml, "        ", function (h, w) {
      return h.replace(/(<!-- ===== 幹部構成 ===== -->\s*<section class="section">\s*<div class="container">\s*\r?\n)([\s\S]*?)(\r?\n[ \t]*<\/div>\s*<\/section>)/, "$1" + w + "$3");
    });
    act = replaceMarker(act, "PRACTICE", practiceHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="week"[\s\S]*?<\/p>(?=\s*<\/div>\s*<\/section>)/, w);
    });
    out["activity.html"] = act;

    // 3. sinnyusei.html 更新
    var fresh = out["sinnyusei.html"];
    var checkSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.6"/></svg>';
    var welcomeIntroHtml = String(siteState.welcomeIntro || "")
      .split(/\r?\n/)
      .map(escHtml)
      .join("<br>");
    var welcomeHtml = [
      '      <div class="container welcome">',
      "        <div>",
      '          <div class="sec-head">',
      '            <span class="sec-head__en" data-split>WELCOME</span>',
      '            <span class="sec-head__jp" data-reveal>ようこそ！</span>',
      "          </div>",
      '          <p class="lead-mincho" data-reveal>' + formatNbLines(siteState.welcomeLead) + "</p>",
      '          <p data-reveal style="margin-top:20px">' + welcomeIntroHtml + "</p>",
      '          <ul class="welcome__points" data-stagger="0.08">',
      (siteState.welcomePoints || [])
        .filter(function (pt) { return String(pt || "").trim(); })
        .map(function (pt) {
          return "            <li>" + checkSvg + escHtml(pt.trim()) + "</li>";
        })
        .join("\n"),
      "          </ul>",
      "        </div>",
      '        <div class="welcome__photo" data-reveal="mask"><img src="' +
        escHtml(siteState.welcomePhoto.src) +
        '" alt="' +
        escHtml(siteState.welcomePhoto.alt) +
        '" data-parallax="0.08" loading="lazy"></div>',
      "      </div>"
    ].join("\n");

    var qaHtml =
      '        <div class="qa" data-stagger="0.06">\n' +
      (siteState.qaItems || [])
        .map(function (it, i) {
          var linkPart =
            it.linkLabel && it.linkUrl
              ? '<a href="' + escHtml(it.linkUrl) + '">' + escHtml(it.linkLabel) + "</a>"
              : "";
          return [
            "          <details" + (i === 0 ? " open" : "") + ">",
            '            <summary><span class="mark">Q</span>' + escHtml(it.q) + '<span class="toggle" aria-hidden="true"></span></summary>',
            '            <div class="answer"><span class="mark mark--a">A</span><p>' + escHtml(it.a) + linkPart + "</p></div>",
            "          </details>"
          ].join("\n");
        })
        .join("\n") +
      "\n        </div>";

    var msgBodyHtml = String(siteState.captainMessage.body || "")
      .split(/\r?\n/)
      .map(escHtml)
      .join("<br>");
    var messageHtml = [
      '        <div class="message" data-reveal>',
      '          <div class="message__who">',
      "            <small>" + escHtml(siteState.captainMessage.roleEn) + "</small>",
      "            <b>" + escHtml(siteState.captainMessage.name) + "</b>",
      "            <span>" + escHtml(siteState.captainMessage.sub) + "</span>",
      "          </div>",
      '          <p class="message__body">' + msgBodyHtml + "</p>",
      "        </div>"
    ].join("\n");

    var freshJoinHtml =
      '      <div class="join__bg" data-parallax="0.18"><img src="' + escHtml(siteState.freshmenJoinBg) + '" alt="" loading="lazy"></div>';

    fresh = replaceMarker(fresh, "WELCOME", welcomeHtml, "      ", function (h, w) {
      return h.replace(/(<!-- ===== ようこそ ===== -->\s*<section class="section">\s*\r?\n)([\s\S]*?)(\r?\n[ \t]*<\/section>)/, "$1" + w + "$3");
    });
    fresh = replaceMarker(fresh, "QA", qaHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="qa"[\s\S]*?<\/div>(?=\s*<\/div>\s*<\/section>)/, w);
    });
    fresh = replaceMarker(fresh, "MESSAGE", messageHtml, "        ", function (h, w) {
      return h.replace(/[ \t]*<div class="message"[\s\S]*?<\/div>(?=\s*<\/div>\s*<\/section>)/, w);
    });
    fresh = replaceMarker(fresh, "FRESHMEN_JOIN_BG", freshJoinHtml, "      ", function (h, w) {
      return h.replace(/(<section class="join">\s*\r?\n)[ \t]*<div class="join__bg"[^>]*><img [^>]*><\/div>/, "$1" + w);
    });
    out["sinnyusei.html"] = fresh;

    // 4. 各下層ページのヘッダー背景画像 (page-hero__bg)
    (siteState.subpageBanners || []).forEach(function (b) {
      if (!out[b.file]) return;
      var pos = Math.max(0, Math.min(100, Number(b.posY) || 40));
      out[b.file] = out[b.file].replace(
        /<div class="page-hero__bg"([^>]*)><img [^>]*><\/div>/,
        '<div class="page-hero__bg"$1><img src="' + escHtml(b.src) + '" alt="" style="object-position:center ' + pos + '%"></div>'
      );
    });

    // 5. キャッシュ更新クエリ (?v=...) の一括更新
    //    ver を省略（null）した場合は触らない。※管理ツールは「変更されたデータファイルだけ」を
    //    bumpAssetVersion() で個別に更新するので、通常は null で呼び出します。
    if (ver) {
      Object.keys(out).forEach(function (fileName) {
        out[fileName] = updateVersionStrings(out[fileName], ver);
      });
    }

    return out;
  }

  /* 指定したファイル（例: js/data/news.js）を読み込んでいる箇所の ?v= だけを新しくする。
     ブラウザが古いデータを覚えたまま（キャッシュ）にならないようにするための処理です。 */
  function bumpAssetVersion(html, assetPath, ver) {
    var escaped = String(assetPath).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var re = new RegExp('((?:href|src)="' + escaped + ")(?:\\?v=[^\"]*)?(\")", "g");
    return String(html).replace(re, "$1?v=" + ver + "$2");
  }

  function referencesAsset(html, assetPath) {
    return String(html).indexOf('"' + assetPath + "?") >= 0 || String(html).indexOf('"' + assetPath + '"') >= 0;
  }

  window.KIT_ADMIN_SERIALIZER = {
    serializeNewsJs: serializeNewsJs,
    serializeMembersJs: serializeMembersJs,
    serializeScheduleJs: serializeScheduleJs,
    serializeResultsJs: serializeResultsJs,
    serializeRecordsJs: serializeRecordsJs,
    parseHtmlSiteState: parseHtmlSiteState,
    buildUpdatedHtmlFiles: buildUpdatedHtmlFiles,
    bumpAssetVersion: bumpAssetVersion,
    referencesAsset: referencesAsset,
    SUBPAGE_BANNER_FILES: SUBPAGE_BANNER_FILES
  };
})();
