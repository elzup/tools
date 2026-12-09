# SpanBox テキスト形式 (spanbox v1)

SpanBox (`/spanbox`) のレイアウトを表すテキスト形式。人が手で書け、AI エージェントにも渡せることを目的とする。
実装: `src/components/SpanBox/format.ts` / テスト: `src/__tests__/components/spanbox-format.test.ts`

## 例

```spanbox
@spanbox 1
@grid 56x36
// 基本レイアウト (PC)
Header    1,1   56x4   #2563eb
Side      1,5   12x32  #16a34a
Main      13,5  44x32  #f59e0b

@bp sm 16x60
Header    1,1   16x4
Main      1,5   16x32
Side      1,37  16x8   #15803d
```

## 規則

<!-- FORMAT_RULES: src/components/SpanBox/format.ts と同文。テストで一致を検証する -->

- 1 行 1 ブロック: `ラベル  X,Y  WxH  #色` (区切りは 1 個以上の空白)
- X,Y は 1 始まりの左上セル、W,H は 1 以上の幅と高さ
- 色は #RGB / #RGBA / #RRGGBB / #RRGGBBAA
- 後に書いた行ほど手前に描画される
- `@grid 列x行` で基本グリッドを宣言する
- `@bp 名前 列x行` 以降の行はそのブレークポイントでの上書き。ラベルで基本ブロックを指し、色は省略可
- @bp に書かれなかったブロックは基本配置をそのグリッドに収まるよう補正して使う
- @bp を使うときラベルは一意にする
- `//` で始まる行はコメント

## 文法 (ABNF, RFC 5234)

```abnf
document      = *( line LF ) [ line ]
line          = *WSP [ content ] *WSP
content       = header / grid-dir / bp-dir / comment / block-line

header        = "@spanbox" 1*WSP version          ; 1 行目のみ
version       = 1*DIGIT
grid-dir      = "@grid" 1*WSP size                ; 最初のブロックより前に 1 回
bp-dir        = "@bp" 1*WSP bp-name 1*WSP size    ; 以降の block-line はこの bp の上書き
bp-name       = 1*( ALPHA / DIGIT / "-" / "_" )
comment       = "//" *( VCHAR / WSP )

block-line    = [ label 1*WSP ] pos 1*WSP size [ 1*WSP color ]
label         = label-word *( 1*WSP label-word )   ; 空白を含んでよい
label-word    = 1*VCHAR                            ; "@" で始まる語は先頭に置けない
pos           = num "," num                        ; X,Y (1 始まり)
size          = num "x" num                        ; W x H (1 以上)
color         = "#" ( 3HEXDIG / 4HEXDIG / 6HEXDIG / 8HEXDIG )
num           = 1*DIGIT
```

ラベルは末尾から `color` → `size` → `pos` を確定させた残りとして解釈する (ラベル内の空白で曖昧にならない)。

## 意味規則

| 項目 | 規則 |
|---|---|
| バージョン | `@spanbox` は省略可 (旧形式の互換)。書く場合は 1 行目 |
| 基本ブロックの色 | 必須。`@bp` 内の上書き行では省略可 (基本の色を引き継ぐ) |
| 範囲外の値 | エラーにせず、グリッドに収まるよう補正して警告を出す |
| `@grid` 省略時 | ツール上の現在のグリッドを使う |
| グリッドの範囲 | 列 8〜96、行 6〜64 |
| 対応付け | `@bp` の行は**ラベル**で基本ブロックを指す。存在しないラベルはエラー |
| 重なり順 | 基本ブロックの行順で決まる。`@bp` 内の行順は影響しない |

## エラー報告

不正な行は黙って捨てず、`行番号: 理由` を返す。重大度は 2 段階。

- `error`: その行を反映しない (例: `line 3: サイズ "0x4" の W,H は 1 以上`)
- `warning`: 補正して反映する (例: `line 5: グリッド 56x36 に収まるよう補正した`)

有効な基本ブロックが 1 つも無いテキストはツールに反映しない。

## AI エージェントでの使い方

ツールの AI パネルが、上の規則と現在のレイアウトを含むプロンプトを生成する。返答を TEXT パネルに貼ると、` ```spanbox ` のコードブロックだけを取り出して取り込み、エラーがあれば行番号付きで表示する。
