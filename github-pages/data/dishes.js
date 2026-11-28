/*
  料理の記録データ
  ----------------------------------------------------------------
  1皿追加する手順:
    1. 写真を photos フォルダに入れる（JPEG / HEIC など、カメラやiPhoneのままでOK）
    2. ターミナルで  swift tools/photos.swift  を実行する
       → photos/web に軽い写真ができ、ファイル名（撮影日時）が表示される
    3. 下の配列に1行足す。順番は自由（日付で自動的に並びます）

    { date: "2026-12-01", name: "料理名", photo: "photos/web/2026-12-01_1930.jpg" },

  ・date  : 年-月-日（必ず 2026-12-01 の形）
  ・name  : 料理名
  ・photo : 省略すると仮のイラストが出ます
  ・focus : （任意）丸く切り抜くときの中心。"横% 縦%" で指定。例 "65% 50%"
            料理が写真の真ん中にないときだけ書けば十分です
*/
window.DISHES = [
  { date: "2026-10-18", name: "おでん", photo: "photos/web/2026-10-18_2056.jpg", focus: "30% 62%" },
  { date: "2026-10-11", name: "手づくりピザ", photo: "photos/web/2026-10-11_2016.jpg", focus: "50% 62%" },
  { date: "2026-10-11", name: "目玉焼きとパンの朝ごはん", photo: "photos/web/2026-10-11_0916.jpg", focus: "52% 55%" },
  { date: "2026-10-09", name: "豚ときのこのトマトパスタ", photo: "photos/web/2026-10-09_2045.jpg", focus: "53% 45%" },
  { date: "2026-10-06", name: "餃子鍋", photo: "photos/web/2026-10-06_2007.jpg", focus: "48% 52%" },
  { date: "2026-10-04", name: "茄子と豚肉の味噌炒め", photo: "photos/web/2026-10-04_1902.jpg", focus: "35% 50%" },
  { date: "2026-10-04", name: "ソーセージとオムレツの朝ごはん", photo: "photos/web/2026-10-04_1104.jpg", focus: "50% 55%" },
  { date: "2026-10-02", name: "煮込みハンバーグ", photo: "photos/web/2026-10-02_2016.jpg", focus: "46% 62%" },
  { date: "2026-09-26", name: "鶏肉のリゾット", photo: "photos/web/2026-09-26_2320.jpg", focus: "54% 55%" },
  { date: "2026-09-23", name: "鶏ときのこの煮込みうどん", photo: "photos/web/2026-09-23_1930.jpg", focus: "52% 55%" },
  { date: "2026-09-23", name: "鶏団子と白菜のスープ", photo: "photos/web/2026-09-23_1223.jpg", focus: "74% 48%" },
  { date: "2026-09-11", name: "茄子のトマトパスタ", photo: "photos/web/2026-09-11_2242.jpg", focus: "52% 55%" },
  { date: "2026-09-07", name: "担々麺", photo: "photos/web/2026-09-07_2031.jpg", focus: "50% 55%" },
  { date: "2026-09-01", name: "鶏肉のトマト煮込み", photo: "photos/web/2026-09-01_2035.jpg", focus: "52% 55%" },
  { date: "2026-08-31", name: "牛丼", photo: "photos/web/2026-08-31_2312.jpg", focus: "52% 50%" },
  { date: "2026-08-29", name: "きのこのパスタ", photo: "photos/web/2026-08-29_1938.jpg", focus: "53% 55%" },
  { date: "2026-08-29", name: "目玉焼きのせパンケーキ", photo: "photos/web/2026-08-29_1206.jpg", focus: "52% 58%" },
  { date: "2026-08-24", name: "温玉キーマカレー", photo: "photos/web/2026-08-24_1945.jpg", focus: "66% 55%" },
  { date: "2026-08-23", name: "肉味噌そうめん", photo: "photos/web/2026-08-23_2025.jpg", focus: "55% 50%" },
  { date: "2026-08-14", name: "ソーセージと夏野菜のパスタ", photo: "photos/web/2026-08-14_1259.jpg", focus: "50% 58%" },
  { date: "2026-08-13", name: "羽根つき餃子", photo: "photos/web/2026-08-13_2149.jpg", focus: "50% 32%" },
  { date: "2026-08-12", name: "豚と茄子の甘辛炒め", photo: "photos/web/2026-08-12_2146.jpg", focus: "50% 55%" },
  { date: "2026-08-07", name: "黒ごまの丸パン", photo: "photos/web/2026-08-07_2309.jpg", focus: "50% 50%" },
];
