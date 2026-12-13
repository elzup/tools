// ページごとの説明とタグ。メニューのキーワード絞り込み、<meta name="description"> / OGP、
// sitemap.xml (scripts/gen-sitemap.ts) の元データ。node から直接 import するので他ファイルを import しない
/** src/data/sites.ts の tools と同じ。sites.ts は react-icons を import していて node から読めないのでここにも置く (一致はテストで確認) */
export const SITE_ORIGIN = 'https://tools.anozon.me'

export type PageMeta = {
  /** 1 行の説明。meta description と絞り込みの対象 (80 字目安) */
  description: string
  /** 関連用語。絞り込みとメニューのタグ候補に使う */
  tags: string[]
  /** メニューに出さない (Secret Tools)。sitemap からも外す */
  isHidden?: boolean
}

export const PAGE_META: Record<string, PageMeta> = {
  '/': {
    description: 'ブラウザで動く小さなツール・シミュレーション・可視化の置き場',
    tags: ['ツール', 'シミュレーション', '可視化'],
  },
  // --- Tool/Game
  '/pikbl-memo': {
    description: 'ピクミンブルームのデコピクミン収集状況を記録するメモ',
    tags: ['ゲーム', 'ピクミン', 'メモ', 'PWA'],
  },
  '/char-counter': {
    description: '絵文字にも対応した文字数カウントと文字ごとの出現頻度の解析',
    tags: ['テキスト', '文字', '絵文字', 'Unicode', 'カウント'],
  },
  '/mushikui-search': {
    description:
      '? (1 文字) と * (0 文字以上) の虫食いパターンで、日本語の単語リストを表記と読みから検索する',
    tags: ['日本語', '辞書', '検索', 'パズル', 'クロスワード', 'JLPT'],
  },
  '/nigate-typing': {
    description:
      '苦手な単語を改行区切りで登録し、各単語を 10 回続けて打つ反復タイピング練習',
    tags: ['タイピング', 'キーボード', '練習', 'localStorage'],
  },
  '/dynamic-va': {
    description: '一瞬だけ表示される数字を読み取る動体視力トレーニング',
    tags: ['視力', '動体視力', 'トレーニング'],
  },
  '/devtools-camp': {
    description: 'ブラウザの DevTools を開いて操作するとクリアできる練習課題',
    tags: ['開発者向け', 'DevTools', 'ブラウザ', 'ゲーム'],
  },
  '/script-buttons': {
    description:
      'テキスト欄に書いた JavaScript を Eval ボタンで実行し、console 出力を下に表示する (欄は追加でき localStorage に保存)',
    tags: ['ツール', 'JavaScript', 'eval', 'localStorage'],
  },
  '/scope-timer': {
    description:
      'ミリ秒とグレイコードのフレーム番号を出す撮影遅延計測用タイマー',
    tags: ['タイマー', '時間', 'ミリ秒', 'グレイコード', '計測'],
  },
  '/progress-timer': {
    description:
      '配分・絶対・累積の 3 表記が同期する、区切り付きの進行タイマー',
    tags: ['タイマー', '時間', 'スケジュール', '進行管理'],
  },
  '/spanbox': {
    description:
      '方眼の上で矩形ブロックを移動・伸縮し色とラベルを付ける編集ツール',
    tags: ['ツール', 'グリッド', 'レイアウト', '図'],
  },
  '/roulette': {
    description:
      '改行区切りで入れた項目から選ぶ全画面のルーレット (100 件超対応)',
    tags: ['ゲーム', '抽選', 'ランダム', 'ルーレット'],
  },
  '/pi-carpet': {
    description: '上に伸びる数字の絨毯を円周率の順に踏んで登るタイムアタック',
    tags: ['ゲーム', '円周率', 'π', '暗記', 'タイムアタック'],
  },
  // --- DevTool
  '/1px': {
    description:
      '選んだ色 (透明含む) の 1px 画像を、PNG と SVG の data URL でコピーできるようにする',
    tags: ['開発者向け', '画像', 'data URL', '色', 'SVG'],
  },
  '/4kpx': {
    description: '4K 解像度向けの繰り返しパターン SVG を作る',
    tags: ['開発者向け', 'SVG', 'パターン', '画像', '4K'],
  },
  '/global-ip': {
    description: '自分のグローバル IP アドレスを調べる',
    tags: ['ネットワーク', 'IP', '開発者向け'],
  },
  '/code-explorer': {
    description:
      'テキスト・hex・base64 を相互に変換し、バイト列を UTF-8 の区切りや struct 書式で読み解くバイナリビューア',
    tags: ['開発者向け', 'バイナリ', 'hex', 'base64', 'UTF-8', 'PWA'],
  },
  '/clipsh': {
    description:
      'クリップボードのテキストを読み込み、クエリで行ごとに加工して結果をコピーし直す',
    tags: ['ツール', 'クリップボード', 'テキスト', '変換', 'PWA'],
  },
  '/time-clip': {
    description:
      'A / B / C のボタンで押した時刻をカテゴリ付きで記録し、取り消しや CSV ダウンロードもできるタイムログ',
    tags: ['ツール', '時間', 'ログ', 'CSV', 'localStorage'],
  },
  '/text-transformer': {
    description:
      '大文字・小文字の変換と、name:offset:type:length の並びからバイナリパケット図を描く変換',
    tags: ['開発者向け', 'テキスト', '変換', 'パケット図', 'バイナリ'],
  },
  // --- Math
  '/pleccative': {
    description:
      '正負どちらでもない Pleccative 数の掛け算表エディタ。結合律や準群の機械評価・構造分類ツリー・4^7=16,384通りの絞り込み',
    tags: [
      '数学',
      '代数学',
      '群論',
      '可換',
      '結合律',
      'モノイド',
      'フロー図',
      'Pleccative',
      '掛け算表',
      '全数探索',
    ],
  },
  '/nontransitive-dice': {
    description:
      'どのサイコロにも勝ち越す別のサイコロがある非推移的サイコロ。勝ち越し表と矢印図、特徴で探した組のデモ',
    tags: ['確率', '非推移', 'すくみ', 'サイコロ', 'Efron', 'じゃんけん'],
  },
  '/pi-lab': {
    description: 'ランダムな点を打つモンテカルロ法で円周率を求める実験',
    tags: ['確率', 'モンテカルロ', '円周率', 'π', 'シミュレーション'],
  },
  '/cashew-fortune': {
    description: '1 つの物体が 2 つに割れる向きを物理演算で近似する割れ占い',
    tags: ['確率', '物理', '占い', 'シミュレーション'],
  },
  '/collatz-graph': {
    description:
      '1 から逆算して広げたコラッツの木を、ステップ数と値の点として Canvas にプロットする',
    tags: ['数論', 'コラッツ', '数列', '可視化', 'Canvas'],
  },
  '/frag-problab': {
    description:
      '鳴き声で少なくとも 1 匹はオスと分かったカエル 2 匹にメスがいる確率を、試行で確かめる',
    tags: ['確率', '条件付き確率', 'カエル問題', 'シミュレーション', 'パズル'],
  },
  '/norm-viewer': {
    description:
      '正規分布の値・範囲を可視化し、セットを保存して見比べる分布推定',
    tags: ['統計', '正規分布', '確率', '可視化', '偏差値'],
  },
  '/secretary-problem': {
    description:
      '秘書問題で何人見送るのが良いかを、最良を選ぶ確率と平均実力で比べるシミュレーション',
    tags: ['確率', '最適停止', '秘書問題', '1/e', 'シミュレーション'],
  },
  '/gray-code': {
    description:
      'グレイコードの生成式と、隣どうしで 1 ビットだけ変わる様子を段階表示',
    tags: ['ビット', '2進数', 'グレイコード', '符号', '可視化'],
  },
  '/upset-viewer': {
    description: '集合の重なりを Venn 図と UpSet プロットで描く',
    tags: ['集合', 'Venn 図', 'UpSet', '可視化', '統計'],
  },
  '/weekday-calc': {
    description:
      '世紀・年・月のコードと日を足して 7 で割る暗算法で、日付から曜日を出す手順を段階表示',
    tags: ['暦', '曜日', 'アルゴリズム', '暗算', '日付'],
  },
  '/password-space': {
    description:
      '1 文字増やすのと記号を 1 つ入れるのでパスワードのパターン数がどれだけ増えるかを比較',
    tags: ['セキュリティ', 'パスワード', '組み合わせ', '対数'],
  },
  '/auth-flows': {
    description:
      'パスワード・TOTP・パスキーのログインの流れを、各ステップで誰が何を持つかで可視化',
    tags: [
      'セキュリティ',
      '認証',
      'パスワード',
      'TOTP',
      'パスキー',
      'WebAuthn',
    ],
  },
  '/float-precision': {
    description: '0.1 + 0.2 などで浮動小数点の有効桁数と誤差を体験する',
    tags: ['浮動小数点', '誤差', 'IEEE 754', 'JavaScript', '数値'],
  },
  '/nail-loop-curve': {
    description: '3 本の釘に掛けた糸の輪を鉛筆で張って描ける曲線を可視化',
    tags: ['幾何', '曲線', '楕円', '作図', '可視化'],
  },
  // --- Physics
  '/launch-orbit': {
    description:
      '地球から打ち出した物体が太陽に落ちるか、系外に出るか、地球に戻るかを方向と速さで判定',
    tags: ['天体', '軌道', '重力', '宇宙', 'シミュレーション', 'モンテカルロ'],
  },
  '/strobe': {
    description: '回転が止まって見えるストロボ効果を体験する',
    tags: ['錯視', '光', '回転', 'ストロボ', 'フレームレート'],
  },
  '/seatbelt': {
    description:
      'シートベルトが急に引くとロックする慣性ロックの仕組みをドラッグで体験',
    tags: ['機械', '慣性', '車', '仕組み'],
  },
  '/infinite-chocolate': {
    description:
      '並べ替えると欠片が 1 つ余る無限チョコパズルの幾何パラドックス',
    tags: ['パズル', '幾何', 'パラドックス', '錯視', 'チョコ'],
  },
  '/ellip-billiards': {
    description: '楕円の台で玉を打つと焦点を通る軌道になる楕円ビリヤード',
    tags: ['幾何', '楕円', '反射', 'ビリヤード', 'シミュレーション'],
  },
  '/domino-3d': {
    description: '配置パターンを切り替えてドミノ倒しを 3D 物理演算で試す',
    tags: ['物理', '3D', 'ドミノ', 'シミュレーション'],
  },
  '/tusi-bowl': {
    description:
      'ボウルにタイミングよく球を置くと直線運動の合成が円運動に見える Tusi couple',
    tags: ['物理', '円運動', 'Tusi couple', '3D'],
  },
  '/dice-3d': {
    description: '3D のサイコロを物理演算で振って挙動と出目を試す',
    tags: ['物理', '3D', 'サイコロ', '確率'],
  },
  '/inverted-double-pendulum': {
    description: 'カートを動かして二重倒立振り子を立たせ続ける LQR 制御',
    tags: ['制御', 'LQR', '振り子', '物理', 'シミュレーション'],
  },
  '/sand-leveler': {
    description: '円形の皿の砂を回転するブレードが少しずつならしていく',
    tags: ['物理', '砂', '安息角', 'シミュレーション'],
  },
  '/lissajous': {
    description: 'リサージュ曲線を周波数比と位相ごとにグリッドで並べる',
    tags: ['曲線', '波', '周波数', 'リサージュ', '可視化'],
  },
  '/googol': {
    description: '歯車を重ねて 10^100 (グーゴル) 回転を表す装置の可視化',
    tags: ['巨大数', '歯車', 'グーゴル', '3D'],
  },
  '/tesla-valve': {
    description:
      'テスラ弁を格子ボルツマン法で解き、順方向と逆方向の流れやすさを比べる',
    tags: ['流体', '格子ボルツマン', 'テスラ弁', 'シミュレーション'],
  },
  '/wave-pool': {
    description:
      '円形プールの縁の造波機の位相を時間反転で決め、水面波で狙った形を作る',
    tags: ['波', '干渉', '時間反転', '流体', 'シミュレーション'],
  },
  '/cavendish-experiment': {
    description: 'ねじり秤で万有引力定数を測るキャベンディッシュ実験',
    tags: ['重力', '万有引力', '実験', 'ねじり秤', 'シミュレーション'],
  },
  // --- ComputerScience
  '/bloom-filter': {
    description:
      '単語を登録して「ある/ない」を判定するブルームフィルター。ビット配列の可視化、偽陽性率の推定、ランダム単語で偽陽性を探す実演つき',
    tags: [
      'ブルームフィルター',
      '確率',
      'データ構造',
      'ハッシュ',
      'アルゴリズム',
      '文字列',
    ],
  },
  '/binary-counter': {
    description:
      '表 0・裏 1 の木の板が裏返り、重力で倒れたレバーが隣の板を押して桁上がりする 2 進カウンターの 3D 再現',
    tags: [
      '2 進数',
      'バイナリ',
      'カウンター',
      '桁上がり',
      '機構',
      '重力',
      '3D',
    ],
  },
  '/packet-structure': {
    description:
      'NTP・DNS・DHCP・HTTP・TLS・ping・traceroute・ARP・NDP・VXLAN のパケットを Ethernet からアプリ層までビット図と hex dump で分解',
    tags: [
      'ネットワーク',
      'パケット',
      'プロトコル',
      'NTP',
      'DNS',
      'TCP',
      'UDP',
      'ICMP',
      'ARP',
      'IP',
      'Ethernet',
      'DHCP',
      'HTTP',
      'TLS',
      'traceroute',
      'NDP',
      'VXLAN',
    ],
  },
  '/react-render-demo': {
    description:
      'memo・useCallback・useMemo・useEffect で再レンダーが何回起きるかを実測比較',
    tags: ['React', '再レンダー', 'パフォーマンス', 'フロントエンド'],
  },
  '/wasm-calc-bench': {
    description: '入力した計算式を JS と Wasm で 10^n 回実行して速さを比べる',
    tags: ['WASM', 'WebAssembly', 'ベンチマーク', 'JavaScript', '速度'],
  },
  '/wasm-library-distribution': {
    description:
      'WASM を同梱した npm ライブラリの .wasm がブラウザに届くまでの 5 箇所',
    tags: ['WASM', 'WebAssembly', 'npm', 'バンドラ', 'ライブラリ'],
  },
  '/sub-window-ex': {
    description:
      'window.open で自ページを新しいタブやポップアップで開き、開かれた側で window.opener をダンプする',
    tags: ['ブラウザ', 'window.open', 'window.opener', '開発者向け'],
  },
  '/key-event-master': {
    description:
      'keydown (初回のみ / リピート込み) と keyup のキー名を直近 10 件ずつ並べる、キーイベント hooks のデモ',
    tags: ['キーボード', 'イベント', 'React', 'hooks', '開発者向け'],
  },
  '/mermaid-ui': {
    description: 'Mermaid 記法を書いてダイアグラムを描く',
    tags: ['図', 'Mermaid', 'ダイアグラム', 'フローチャート'],
  },
  '/bit-mixer': {
    description:
      '8 ビットの値を混ぜ合わせる合成ツール (混ぜ方の分布を調整できる)',
    tags: ['ビット', '乱数', '合成', '分布'],
  },
  '/noopener': {
    description:
      'target="_blank" のリンクに noopener が無いと何が起きるかの実演',
    tags: ['セキュリティ', 'noopener', 'タブナビング', 'ブラウザ'],
  },
  '/xss': {
    description: 'クロスサイトスクリプティング (XSS) の実演',
    tags: ['セキュリティ', 'XSS', 'エスケープ', 'ブラウザ'],
  },
  '/hard-confirm': {
    description:
      '送信すると OK でもキャンセルでも確認ダイアログが出続ける、閉じられない確認のジョーク',
    tags: ['UI', 'UX', 'confirm', 'ジョーク'],
  },
  // --- Art
  '/svg-play': {
    description: 'SVG を書いてその場で描画を確かめるプレイグラウンド',
    tags: ['SVG', 'プレイグラウンド', '図形'],
  },
  '/divergence-meter': {
    description: 'ニキシー管風のダイバージェンスメーター表示',
    tags: ['ニキシー管', 'シュタインズ・ゲート', 'アニメ', '表示'],
  },
  '/shingeki': {
    description:
      '進撃の巨人のストーリー展開を Mermaid から読み込み、章ごとのタブでフローグラフにする',
    tags: ['進撃の巨人', 'アニメ', 'ストーリー', 'Mermaid', '可視化'],
  },
  '/clock-digits': {
    description: '並べたアナログ時計の針で大きな数字を描く時計 (ClockClock 風)',
    tags: ['時計', 'アニメーション', 'デザイン'],
  },
  // --- Graphical
  '/unicode-map': {
    description: 'Unicode の BMP 全体をヒルベルト曲線で並べて色分けしたマップ',
    tags: ['Unicode', '文字', 'ヒルベルト曲線', '可視化'],
  },
  '/creative-coding': {
    description:
      'マウス位置で色が変わる縦帯と円を描き、クリックで矩形を置く p5.js のスケッチ',
    tags: ['クリエイティブコーディング', 'p5.js', 'アート', 'インタラクティブ'],
  },
  '/d3-play': {
    description: 'D3.js で描画を試すプレイグラウンド',
    tags: ['D3.js', 'グラフ', '可視化', 'プレイグラウンド'],
  },
  '/rgb-combo': {
    description: 'RGB の全組み合わせを網羅し、原色の高速点滅で時間混色を見る',
    tags: ['色', 'RGB', '混色', '錯視'],
  },
  '/filter-lens': {
    description:
      'カーソルに付いてくる円形レンズの内側だけに backdrop-filter をかける',
    tags: ['CSS', 'backdrop-filter', 'フィルター', 'ブラウザ'],
  },
  '/particle-life': {
    description:
      '種類ごとの非対称な引力と斥力で粒子が自己組織化する Particle Life',
    tags: ['人工生命', '粒子', '自己組織化', 'シミュレーション'],
  },
  '/ratio-cropper': {
    description: '黄金比などの固定比率で複数の画像をまとめてクロップする',
    tags: ['画像', 'クロップ', '黄金比', '比率', 'ツール'],
  },
  // --- Draft
  '/diginima': {
    description:
      'デジタル動物 (Digital animal) の試作。点が 1 秒ごとにランダムウォークする様子を SVG で描く',
    tags: ['実験', 'ランダムウォーク', 'SVG', '人工生命'],
  },
  '/decimal': {
    description: '十進数の表示を試す実験',
    tags: ['数値', '十進数', '実験'],
  },
  '/magironic': {
    description:
      '入力したコードの行数やキーワード数から魔法陣のレイヤー構造を生成し、JSON で表示する試作',
    tags: ['魔法陣', 'コード', '生成', '実験'],
  },
  '/speecher': {
    description:
      '音声認識した文から大文字で始まる語を拾い、画像検索の結果を並べる試作',
    tags: ['音声', '音声認識', 'Web Speech API', '画像検索'],
  },
  '/gokan-score': {
    description: '名前や語句の音の特徴をスコア化して語感を比べる',
    tags: ['日本語', '音韻', '名前', 'スコア'],
  },
  // --- Closed
  '/mirror': {
    description: 'カメラ映像を鏡のように反転して映す',
    tags: ['カメラ', '鏡', 'ブラウザ'],
  },
  '/gha-badge-maker': {
    description: 'GitHub Actions のステータスバッジの Markdown を作る',
    tags: ['GitHub', 'GitHub Actions', 'バッジ', '開発者向け'],
  },
  '/mandelbulb': {
    description: 'マンデルブロ集合の可視化',
    tags: ['フラクタル', 'マンデルブロ', '複素数', '可視化'],
  },
  '/custom-ratio-graph': {
    description:
      '「pie:」と「"ラベル": 数値」の行を書くと、SVG の円グラフと各項目の割合 (%) を出す',
    tags: ['グラフ', '円グラフ', '割合', 'DSL', 'SVG'],
  },
  // --- Secret Tools
  '/stamina-calc': {
    description:
      'スタミナの自然回復・アイテム・購入分を 1 日のタイムラインで積み、溢れや満タンになる時刻を逆算する',
    tags: ['ゲーム', 'スタミナ', '計算', 'タイムライン'],
    isHidden: true,
  },
  '/debug': {
    description: 'ライブラリ関数の結果を JSON で表示するだけの動作確認ページ',
    tags: ['開発者向け', 'デバッグ'],
    isHidden: true,
  },
  '/playground-p5': {
    description: 'p5.js のプレイグラウンド',
    tags: ['p5.js', 'プレイグラウンド', 'Canvas'],
    isHidden: true,
  },
  '/kotobaru': {
    description: 'ひらがなで遊ぶ日本語 Wordle の試作 (未完成)',
    tags: ['日本語', 'Wordle', 'ひらがな', 'ゲーム'],
    isHidden: true,
  },
  '/qr-form': {
    description:
      '氏名・年齢・テキストを JSON にして AES で暗号化し、その文字列を QR コードにするフォーム',
    tags: ['QR コード', 'フォーム', '暗号化'],
    isHidden: true,
  },
  '/splatoonament-cost': {
    description:
      '選手のウデマエ・X パワーから参加コストを出し、選んだメンバーの合計が上限 7400 以内かを確かめる',
    tags: ['ゲーム', 'スプラトゥーン', 'ウデマエ', 'チーム編成'],
    isHidden: true,
  },
  '/cryptowat-chart': {
    description: '暗号通貨の価格チャート',
    tags: ['暗号通貨', 'チャート', '価格'],
    isHidden: true,
  },
  '/million-learn-tech': {
    description:
      'カードの文言を日本語・英語・独自語で切り替える、国際化 (i18n) の題材デモ',
    tags: ['国際化', 'i18n', 'デモ'],
    isHidden: true,
  },
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** sitemap.xml の中身。メニューに出さないページ (isHidden) は載せない */
export const buildSitemap = () => {
  const body = Object.entries(PAGE_META)
    .filter(([, meta]) => !meta.isHidden)
    .map(([path]) => `  <url><loc>${escapeXml(SITE_ORIGIN + path)}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}
