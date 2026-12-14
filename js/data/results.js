/* =========================================================
   大会結果データ（result.html で使用）

   ■ 更新方法
   年ごとの meets に1大会ずつ追加します（新しい大会を上に）。
     start / end : 開催日（YYYY-MM-DD）
     name        : 大会名
     place       : 場所
     week        : 曜日を手入力したい時だけ（例 "土・日"）。省略すると日付から自動計算
     links       : [ { label: "記録", url: "file/○○.pdf" }, { label: "記事", url: "https://..." } ]
                   ※ .pdf で終わるリンクは「記録PDF」ボタンになります
     highlights  : 入賞などの主な成績（省略可）
                   { rank: 1, event: "男子棒高跳", name: "山本 時来光", mark: "4m60", note: "2連覇" }
                   rank に数字を入れると 1〜3位はメダル色になります（"優勝" など文字でもOK）

   highlights の rank が 1〜3 のものは、ページ上部の「HIGHLIGHTS」にも自動で表示されます。
   ========================================================= */
window.KIT_RESULTS = [
  {
    year: 2026,
    meets: [
      {
        start: "2026-11-23", end: "2026-11-23",
        name: "第105回記念河北潟一周駅伝競走大会（1部）",
        place: "河北潟一周駅伝競走特設コース",
        links: [
          { label: "お知らせ", url: "news.html?id=20261123-kahokugata-result" }
        ],
        highlights: [
          { rank: 10, event: "1部 総合", name: "金沢工業大学", mark: "1:28:39" }
        ]
      },
      {
        start: "2026-11-01", end: "2026-11-01",
        name: "第90回石川県男子駅伝競走選手権大会（男子一般の部）",
        place: "こまつドーム駅伝コース",
        links: [
          { label: "お知らせ", url: "news.html?id=20261102-kenekiden-result" }
        ],
        highlights: [
          { rank: 5, event: "男子一般の部 総合", name: "金沢工業大学", mark: "2:24:00" }
        ]
      },
      {
        start: "2026-10-24", end: "2026-10-25",
        name: "第57回北信越学生陸上競技秋季選手権大会",
        place: "新潟医療福祉大学陸上競技場",
        links: [
          { label: "お知らせ", url: "news.html?id=20261025-hokushinetsu-result" }
        ],
        highlights: [
          { rank: 2, event: "男子800m", name: "喜多 将太郎", mark: "1:59.79" },
          { rank: 4, event: "男子800m", name: "谷口 大翔", mark: "2:00.51" },
          { rank: 7, event: "男子10000m", name: "伊藤 優大", mark: "32:08.77", note: "工大歴代3位" },
          { rank: 8, event: "男子400mH", name: "高橋 颯", mark: "58.50" }
        ]
      },
      {
        start: "2026-05-23", end: "2026-05-24",
        name: "第100回北信越学生陸上競技対校選手権大会",
        place: "西部緑地公園陸上競技場",
        links: [
          { label: "記事", url: "https://www.kanazawa-it.ac.jp/kitnews/2026/0605_boutakatobi.html" }
        ],
        highlights: [
          { rank: 1, event: "男子棒高跳", name: "山本 時来光", mark: "4m60", note: "2連覇" },
          { rank: 3, event: "男子棒高跳", name: "塩原 拓実", mark: "4m00" }
        ]
      }
    ]
  },
  {
    year: 2025,
    meets: [
      {
        start: "2025-05-10", end: "2025-05-11",
        name: "第99回北信越学生陸上競技対校選手権大会（北信越IC）",
        place: "福井・9.98スタジアム",
        links: [
          { label: "記録", url: "file/99.hokusinetuIC.pdf" }
        ],
        highlights: [
          { rank: 1, event: "男子棒高跳", name: "山本 時来光" }
        ]
      },
      {
        start: "2025-04-19", end: "2025-04-20",
        name: "第3回大島鎌吉記念陸上競技大会",
        place: "西部緑地公園陸上競技場",
        links: [
          { label: "記録", url: "file/2025.4.20.21.oosima.pdf" }
        ]
      }
    ]
  },
  {
    year: 2024,
    meets: [
      {
        start: "2024-10-26", end: "2024-10-27",
        name: "第55回北信越学生陸上競技秋季選手権大会（北信越IC）",
        place: "新潟・デンカビッグスワンスタジアム",
        links: [
          { label: "記録", url: "file/kekka.pdf" },
          { label: "記事", url: "https://www.kanazawa-it.ac.jp/kitnews/2024/1028_championships.html" }
        ],
        highlights: [
          { rank: 1, event: "男子棒高跳", name: "加治 直紘", mark: "4m40" },
          { rank: 3, event: "男子走幅跳", name: "安田 信志", mark: "6m79" },
          { rank: 5, event: "男子棒高跳", name: "塩原 拓実" }
        ]
      }
    ]
  }
];
