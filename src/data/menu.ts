import { faDev } from '@fortawesome/free-brands-svg-icons'
import {
  faEye,
  faIdBadge,
  faLightbulb,
} from '@fortawesome/free-regular-svg-icons'
import {
  type IconDefinition,
  faArrowTrendUp,
  faArrowsLeftRight,
  faArrowsRotate,
  faAtom,
  faBarcode,
  faBolt,
  faBorderAll,
  faBowlFood,
  faBowlingBall,
  faBoxOpen,
  faBoxes,
  faBullseye,
  faCalculator,
  faCalendarDay,
  faCarSide,
  faChartArea,
  faFrog,
  faChartPie,
  faCircleNotch,
  faClipboard,
  faClock,
  faCode,
  faCodeBranch,
  faCog,
  faCoins,
  faComment,
  faCropSimple,
  faDiagramProject,
  faDiceD6,
  faDiceFive,
  faExchangeAlt,
  faFan,
  faFaucet,
  faFeatherAlt,
  faFilter,
  faFingerprint,
  faFont,
  faGaugeHigh,
  faGlasses,
  faGlobe,
  faGraduationCap,
  faHeartCrack,
  faHome,
  faHourglassHalf,
  faInfinity,
  faKeyboard,
  faLeaf,
  faListOl,
  faLock,
  faMagnifyingGlass,
  faMicrophone,
  faMobileButton,
  faNetworkWired,
  faNotEqual,
  faPaintBrush,
  faPalette,
  faPaperclip,
  faPencil,
  faCircleNodes,
  faPortrait,
  faQrcode,
  faRepeat,
  faRing,
  faRocket,
  faShapes,
  faShieldAlt,
  faShieldVirus,
  faShuffle,
  faSitemap,
  faSkull,
  faSnowflake,
  faSortNumericAsc,
  faSpellCheck,
  faSpider,
  faSquare,
  faStairs,
  faStopwatch,
  faStroopwafel,
  faTableCells,
  faTableCellsLarge,
  faToggleOn,
  faUserTie,
  faWandSparkles,
  faWater,
  faWeightHanging,
  faWindowRestore,
} from '@fortawesome/free-solid-svg-icons'

export type Routing = {
  icon: IconDefinition
  label: string
  path: string
}

export type RoutingGroup = {
  label: string
  routings: Routing[]
}

export const routings: RoutingGroup[] = [
  {
    label: 'Tool/Game',
    routings: [
      { icon: faHome, label: 'Top', path: '/' },
      {
        icon: faLeaf,
        label: 'ピクブルMEMO',
        path: '/pikbl-memo',
      },
      {
        icon: faListOl,
        label: '文字カウント',
        path: '/char-counter',
      },
      {
        icon: faMagnifyingGlass,
        label: '虫食い検索',
        path: '/mushikui-search',
      },
      {
        icon: faKeyboard,
        label: '苦手タイピング',
        path: '/nigate-typing',
      },
      {
        icon: faEye,
        label: '動体視力トレ',
        path: '/dynamic-va',
      },
      {
        icon: faDev,
        label: 'DevTools Camp',
        path: '/devtools-camp',
      },
      {
        icon: faMobileButton,
        label: 'Script buttons',
        path: '/script-buttons',
      },
      {
        icon: faStopwatch,
        label: 'Scope Timer',
        path: '/scope-timer',
      },
      {
        icon: faHourglassHalf,
        label: '進行タイマー',
        path: '/progress-timer',
      },
      {
        icon: faTableCellsLarge,
        label: 'SpanBox',
        path: '/spanbox',
      },
      {
        icon: faCircleNotch,
        label: 'ルーレット',
        path: '/roulette',
      },
      {
        icon: faStairs,
        label: '円周率カーペット',
        path: '/pi-carpet',
      },
    ],
  },
  {
    label: 'DevTool',
    routings: [
      {
        icon: faSquare,
        label: '1px image data url',
        path: '/1px',
      },
      {
        icon: faTableCells,
        label: '4K パターン SVG',
        path: '/4kpx',
      },
      {
        icon: faGlobe,
        label: 'Global Public IP',
        path: '/global-ip',
      },
      {
        icon: faCode,
        label: 'Code Explorer',
        path: '/code-explorer',
      },
      {
        icon: faClipboard,
        label: 'Clipsh',
        path: '/clipsh',
      },
      {
        icon: faPaperclip,
        label: 'Time Clip',
        path: '/time-clip',
      },
      {
        icon: faExchangeAlt,
        label: 'テキスト変換',
        path: '/text-transformer',
      },
    ],
  },
  {
    label: 'Math',
    routings: [
      {
        icon: faBorderAll,
        label: 'Pleccative表',
        path: '/pleccative',
      },
      {
        icon: faDiceFive,
        label: '4 すくみのサイコロ',
        path: '/nontransitive-dice',
      },
      {
        icon: faBullseye,
        label: 'Pi Lab Monte Carlo',
        path: '/pi-lab',
      },
      {
        icon: faHeartCrack,
        label: '割れ占い',
        path: '/cashew-fortune',
      },
      {
        icon: faCodeBranch,
        label: 'Collatz graph',
        path: '/collatz-graph',
      },
      {
        icon: faFrog,
        label: 'Frog Prob Lab',
        path: '/frag-problab',
      },
      {
        icon: faChartArea,
        label: '分布推定ツール',
        path: '/norm-viewer',
      },
      {
        icon: faUserTie,
        label: 'Secretary Problem',
        path: '/secretary-problem',
      },
      {
        icon: faBarcode,
        label: 'グレイコード',
        path: '/gray-code',
      },
      {
        icon: faDiagramProject,
        label: 'Venn, Upset viewer',
        path: '/upset-viewer',
      },
      {
        icon: faCalendarDay,
        label: '曜日計算 Explainer',
        path: '/weekday-calc',
      },
      {
        icon: faLock,
        label: 'パスワード空間',
        path: '/password-space',
      },
      {
        icon: faFingerprint,
        label: '認証の仕組み',
        path: '/auth-flows',
      },
      {
        icon: faNotEqual,
        label: 'Float 有効桁数',
        path: '/float-precision',
      },
      {
        icon: faRing,
        label: '3本の釘と糸の輪',
        path: '/nail-loop-curve',
      },
    ],
  },
  {
    label: 'Physics',
    routings: [
      {
        icon: faRocket,
        label: '打ち出し軌道',
        path: '/launch-orbit',
      },
      {
        icon: faBolt,
        label: 'ストロボ効果',
        path: '/strobe',
      },
      {
        icon: faCarSide,
        label: 'シートベルトロック',
        path: '/seatbelt',
      },
      {
        icon: faStroopwafel,
        label: '無限チョコパズル',
        path: '/infinite-chocolate',
      },
      {
        icon: faBowlingBall,
        label: '楕円ビリヤード',
        path: '/ellip-billiards',
      },
      {
        icon: faBoxes,
        label: 'ドミノ倒し',
        path: '/domino-3d',
      },
      {
        icon: faBowlFood,
        label: 'ボウル円運動',
        path: '/tusi-bowl',
      },
      {
        icon: faDiceD6,
        label: '3D サイコロ',
        path: '/dice-3d',
      },
      {
        icon: faArrowsLeftRight,
        label: '二重倒立振り子',
        path: '/inverted-double-pendulum',
      },
      {
        icon: faFan,
        label: '砂ならしプロペラ',
        path: '/sand-leveler',
      },
      {
        icon: faInfinity,
        label: 'リサージュ曲線',
        path: '/lissajous',
      },
      {
        icon: faCog,
        label: 'Googol 歯車',
        path: '/googol',
      },
      {
        icon: faFaucet,
        label: 'テスラ弁',
        path: '/tesla-valve',
      },
      {
        icon: faWater,
        label: '円形プールの波',
        path: '/wave-pool',
      },
      {
        icon: faWeightHanging,
        label: 'キャベンディッシュ',
        path: '/cavendish-experiment',
      },
    ],
  },

  {
    label: 'ComputerScience',
    routings: [
      {
        icon: faFilter,
        label: 'ブルームフィルタ',
        path: '/bloom-filter',
      },
      {
        icon: faNetworkWired,
        label: 'パケット構造',
        path: '/packet-structure',
      },
      {
        icon: faToggleOn,
        label: 'バイナリカウンター',
        path: '/binary-counter',
      },
      {
        icon: faArrowsRotate,
        label: 'React 再レンダー',
        path: '/react-render-demo',
      },
      {
        icon: faGaugeHigh,
        label: 'JS/Wasm ベンチ',
        path: '/wasm-calc-bench',
      },
      {
        icon: faBoxOpen,
        label: 'WASM 配布ノート',
        path: '/wasm-library-distribution',
      },
      {
        icon: faWindowRestore,
        label: 'SubWindowDump',
        path: '/sub-window-ex',
      },
      {
        icon: faKeyboard,
        label: 'KeyEvent Demo',
        path: '/key-event-master',
      },
      {
        icon: faSitemap,
        label: 'mermaid UI',
        path: '/mermaid-ui',
      },
      {
        icon: faShuffle,
        label: 'Bit Mixer',
        path: '/bit-mixer',
      },
      {
        icon: faShieldAlt,
        label: 'noopener Demo',
        path: '/noopener',
      },
      {
        icon: faShieldVirus,
        label: 'XSS Demo',
        path: '/xss',
      },
      {
        icon: faRepeat,
        label: 'Submit loop',
        path: '/hard-confirm',
      },
    ],
  },
  {
    label: 'Art',
    routings: [
      {
        icon: faShapes,
        label: 'SVG Playground',
        path: '/svg-play',
      },
      {
        icon: faLightbulb,
        label: 'DivergenceMeter',
        path: '/divergence-meter',
      },
      {
        icon: faFeatherAlt,
        label: '進撃プロット',
        path: '/shingeki',
      },
      {
        icon: faClock,
        label: '時計の針で数字',
        path: '/clock-digits',
      },
    ],
  },
  {
    label: 'Graphical',
    routings: [
      {
        icon: faFont,
        label: 'Unicode マップ',
        path: '/unicode-map',
      },
      {
        icon: faPaintBrush,
        label: 'Creative Coding',
        path: '/creative-coding',
      },
      {
        icon: faCircleNodes,
        label: 'D3 Playground',
        path: '/d3-play',
      },
      {
        icon: faPalette,
        label: 'RGB 全組み合わせ',
        path: '/rgb-combo',
      },
      {
        icon: faGlasses,
        label: 'Filter Lens',
        path: '/filter-lens',
      },
      {
        icon: faAtom,
        label: 'パーティクルライフ',
        path: '/particle-life',
      },
      {
        icon: faCropSimple,
        label: '比率クロップ',
        path: '/ratio-cropper',
      },
    ],
  },
  {
    label: 'Draft',
    routings: [
      {
        icon: faSpider,
        label: 'Diginima',
        path: '/diginima',
      },
      {
        icon: faSortNumericAsc,
        label: 'Decimal',
        path: '/decimal',
      },
      {
        icon: faWandSparkles,
        label: 'Magironic',
        path: '/magironic',
      },
      {
        icon: faMicrophone,
        label: 'Speecher',
        path: '/speecher',
      },
      {
        icon: faComment,
        label: '語感スコア',
        path: '/gokan-score',
      },
    ],
  },
  {
    label: 'Closed',
    routings: [
      {
        icon: faPortrait,
        label: 'Mirror Camera',
        path: '/mirror',
      },
      {
        icon: faIdBadge,
        label: 'GHA BadgeMaker',
        path: '/gha-badge-maker',
      },
      {
        icon: faSnowflake,
        label: 'マンデルブロ集合',
        path: '/mandelbulb',
      },
      {
        icon: faChartPie,
        label: 'カスタム割合グラフ',
        path: '/custom-ratio-graph',
      },
    ],
  },
]

// デバッグ
export const secretRoutings: RoutingGroup[] = [
  {
    label: 'Secret Tools',
    routings: [
      {
        icon: faCalculator,
        label: 'スタミナ計算機',
        path: '/stamina-calc',
      },
      {
        icon: faSkull,
        label: 'Debug Console',
        path: '/debug',
      },
      {
        icon: faPencil,
        label: 'P5 Playground',
        path: '/playground-p5',
      },
      {
        icon: faSpellCheck,
        label: 'Kotobaru',
        path: '/kotobaru',
      },
      {
        icon: faQrcode,
        label: 'QR Form',
        path: '/qr-form',
      },
      {
        icon: faCoins,
        label: 'Splatoon Cost',
        path: '/splatoonament-cost',
      },
      {
        icon: faArrowTrendUp,
        label: 'Cch',
        path: '/cryptowat-chart',
      },
      {
        icon: faGraduationCap,
        label: 'Million Learn Tech',
        path: '/million-learn-tech',
      },
    ],
  },
]

// 新規ページを追加したらここの先頭にも path を足す (Recent セクション用、カテゴリと重複表示可)
const recentPaths = [
  '/pleccative',
  '/bloom-filter',
  '/binary-counter',
  '/nontransitive-dice',
  '/packet-structure',
  '/launch-orbit',
  '/ratio-cropper',
  '/wasm-library-distribution',
]

const flatRoutings = [...routings, ...secretRoutings].flatMap(
  (group) => group.routings
)

export const recentGroup: RoutingGroup = {
  label: 'Recent',
  routings: recentPaths
    .map((path) => flatRoutings.find((routing) => routing.path === path))
    .filter((routing): routing is Routing => routing !== undefined),
}
