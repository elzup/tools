import {
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { Fragment, useState } from 'react'
import styled from 'styled-components'
import { SYMS_BY_SIZE, canEditCell } from '../../lib/pleccative/grid'
import { PRESETS } from '../../lib/pleccative/presets'
import {
  formatTablesForAnalysis,
  serializeSavedTables,
} from '../../lib/pleccative/storage'
import type { CellVal, Sym, TableSize } from '../../lib/pleccative/types'
import { HelpNote } from './HelpNote'
import { MetricsPanel } from './MetricsPanel'
import { MiniTable, SYM_STYLE } from './shared'
import type { PleccativeEditor } from './usePleccativeEditor'

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  gap: 24px;
  align-items: start;
  @media (max-width: 800px) {
    grid-template-columns: 1fr;
  }
`

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
`

const Stage = styled.div`
  position: relative;
  width: max-content;
  margin: 12px auto;
`

const Axis = styled.svg`
  position: absolute;
  inset: 0;
  pointer-events: none;
`

const GridTable = styled.div<{ $n: TableSize }>`
  display: grid;
  grid-template-columns: 38px repeat(${({ $n }) => $n}, 62px);
  grid-template-rows: 38px repeat(${({ $n }) => $n}, 62px);
  gap: 6px;
`

const HeadCell = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: monospace;
  font-size: 22px;
  font-weight: 700;
  background: #f5f5f5;
  border-radius: 8px;
`

const EditCell = styled.button<{
  $val: CellVal
  $diag: boolean
  $locked: boolean
}>`
  border: 1px solid #ddd;
  border-radius: 8px;
  font-family: monospace;
  font-size: 24px;
  font-weight: 700;
  cursor: ${({ $locked }) => ($locked ? 'default' : 'pointer')};
  opacity: ${({ $locked }) => ($locked ? 0.5 : 1)};
  background: ${({ $val }) => ($val === null ? '#fafafa' : SYM_STYLE[$val].bg)};
  color: ${({ $val }) => ($val === null ? '#aaa' : SYM_STYLE[$val].color)};
  border-style: ${({ $val }) => ($val === null ? 'dashed' : 'solid')};
  box-shadow: ${({ $diag }) => ($diag ? 'inset 0 0 0 1.5px #1976d2' : 'none')};
  &:hover:not(:disabled) {
    border-color: #1976d2;
  }
`

const GalleryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  margin-top: 12px;
  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`

const SavedTableWrap = styled.div`
  margin: 8px 0;
`

const downloadText = (text: string, filename: string, type: string) => {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const EditorSection = ({
  editor,
  onOpenShare,
}: {
  editor: PleccativeEditor
  onOpenShare: () => void
}) => {
  const [name, setName] = useState('')
  const [notice, setNotice] = useState('')
  const syms = SYMS_BY_SIZE[editor.size]
  const axisPx = 38 + editor.size * 62 + editor.size * 6

  const onCellKeyDown = (e: React.KeyboardEvent, i: number, j: number) => {
    if ((syms as readonly string[]).includes(e.key)) {
      e.preventDefault()
      editor.editCell(i, j, e.key as Sym)
    } else if (['?', 'Backspace', 'Delete'].includes(e.key)) {
      e.preventDefault()
      editor.editCell(i, j, null)
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      editor.editCell(i, j, 'cycle')
    }
  }

  const copyForAi = async () => {
    const text = formatTablesForAnalysis(editor.savedTables)
    try {
      await navigator.clipboard.writeText(text)
      setNotice('AI分析用テキストをコピーしました')
    } catch {
      setNotice('コピーに失敗しました')
    }
  }

  const importJson = async (file: File | undefined) => {
    if (!file) return
    const count = editor.importSaved(await file.text())
    setNotice(
      count > 0
        ? `${count} 件のパターンを読み込みました`
        : '読み込めるパターンがありませんでした'
    )
  }

  return (
    <>
      <Layout>
        <div>
          <Row>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={editor.size}
              onChange={(_, v) => v !== null && editor.switchSize(v)}
            >
              <ToggleButton value={3}>3×3</ToggleButton>
              <ToggleButton value={4}>4×4</ToggleButton>
            </ToggleButtonGroup>
            <Select
              size="small"
              value={String(editor.brush)}
              onChange={(e) => {
                const v = e.target.value
                editor.setBrush(
                  v === 'cycle' ? 'cycle' : v === '?' ? null : (v as Sym)
                )
              }}
            >
              <MenuItem value="cycle">クリックで順送り</MenuItem>
              <MenuItem value="+">+ を入力</MenuItem>
              <MenuItem value="-">- を入力</MenuItem>
              <MenuItem value="|">| を入力</MenuItem>
              <MenuItem value="~" disabled={editor.size === 3}>
                ~ を入力
              </MenuItem>
              <MenuItem value="?">? (未定義) にする</MenuItem>
            </Select>
          </Row>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={editor.symmetric}
                onChange={(e) => editor.setSymmetric(e.target.checked)}
              />
            }
            label="対角線で線対称にする (a*b = b*a)"
          />
          <br />
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={editor.unlockFixed}
                onChange={(e) => editor.setUnlockFixed(e.target.checked)}
              />
            }
            label={
              editor.size === 3
                ? '固定の4マス ({+, -} の実数乗法) も編集する'
                : '固定の12マスも編集する'
            }
          />

          <Stage>
            <Axis
              width={axisPx}
              height={axisPx}
              viewBox={`0 0 ${axisPx} ${axisPx}`}
            >
              <line
                x1={38}
                y1={38}
                x2={axisPx - 2}
                y2={axisPx - 2}
                stroke="#1976d2"
                strokeOpacity={0.5}
                strokeWidth={2}
                strokeDasharray="5 5"
              />
            </Axis>
            <GridTable $n={editor.size}>
              <HeadCell>×</HeadCell>
              {syms.map((s) => (
                <HeadCell key={s} style={{ color: SYM_STYLE[s].color }}>
                  {s}
                </HeadCell>
              ))}
              {editor.grid.map((row, i) => (
                <Fragment key={syms[i]}>
                  <HeadCell style={{ color: SYM_STYLE[syms[i]].color }}>
                    {syms[i]}
                  </HeadCell>
                  {row.map((val, j) => {
                    const locked = !canEditCell(
                      editor.size,
                      i,
                      j,
                      editor.unlockFixed
                    )
                    return (
                      <EditCell
                        key={syms[j]}
                        $val={val}
                        $diag={i === j}
                        $locked={locked}
                        onClick={() => editor.editCell(i, j)}
                        onContextMenu={(e) => {
                          e.preventDefault()
                          editor.editCell(i, j, null)
                        }}
                        onKeyDown={(e) => onCellKeyDown(e, i, j)}
                        aria-label={`${syms[i]} × ${syms[j]}`}
                      >
                        {val ?? '?'}
                      </EditCell>
                    )
                  })}
                </Fragment>
              ))}
            </GridTable>
          </Stage>

          <Row>
            <Select
              size="small"
              displayEmpty
              value=""
              inputProps={{ 'aria-label': 'プリセットを読み込む' }}
              onChange={(e) => {
                const p = PRESETS.find((q) => q.id === e.target.value)
                if (p) editor.loadTable(p.grid, p.size)
              }}
              renderValue={() => 'プリセットを読み込む…'}
            >
              {PRESETS.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.size}×{p.size}: {p.name}
                </MenuItem>
              ))}
            </Select>
            <Button size="small" variant="outlined" onClick={editor.clearCells}>
              未定義マスをクリア
            </Button>
          </Row>
          <HelpNote label="操作説明">
            右クリックでクリア。セルにフォーカスして +, -, |, ~
            キーでも入力できます。
          </HelpNote>
        </div>

        <MetricsPanel grid={editor.grid} size={editor.size} />
      </Layout>

      <div style={{ marginTop: 24 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Typography variant="h6">ページに保存した表</Typography>
          <Button size="small" variant="outlined" onClick={onOpenShare}>
            共有用ビュー（スクショ）
          </Button>
        </Row>
        <Row>
          <TextField
            size="small"
            label="パターン名（空欄で自動命名）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                editor.saveCurrent(name)
                setName('')
              }
            }}
          />
          <Button
            variant="contained"
            size="small"
            onClick={() => {
              editor.saveCurrent(name)
              setName('')
            }}
          >
            この表を保存
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={editor.savedTables.length === 0}
            onClick={copyForAi}
          >
            AI分析用にコピー
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={editor.savedTables.length === 0}
            onClick={() =>
              downloadText(
                serializeSavedTables(editor.savedTables),
                'pleccative-saved-tables.json',
                'application/json'
              )
            }
          >
            JSON 書き出し
          </Button>
          <Button size="small" variant="outlined" component="label">
            JSON 読み込み
            <input
              type="file"
              hidden
              accept="application/json,.json"
              onChange={(e) => {
                void importJson(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </Button>
          {notice && (
            <Typography variant="body2" color="primary">
              {notice}
            </Typography>
          )}
        </Row>
        {editor.savedTables.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            まだ保存された表はありません。
          </Typography>
        ) : (
          <GalleryGrid>
            {editor.savedTables.map((t) => (
              <article
                key={t.id}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: 8,
                  padding: 8,
                }}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <strong>{t.name}</strong>
                  <span>
                    {t.size}×{t.size}
                  </span>
                </Row>
                {t.note && (
                  <Typography variant="caption" display="block" mb={1}>
                    {t.note}
                  </Typography>
                )}
                <SavedTableWrap>
                  <MiniTable grid={t.grid} size={t.size} />
                </SavedTableWrap>
                <Row style={{ marginTop: 8, marginBottom: 0 }}>
                  <Button
                    size="small"
                    onClick={() =>
                      editor.loadTable(t.grid, t.size, t.symmetric)
                    }
                  >
                    読み込む
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      const next = window.prompt('名前を変更', t.name)
                      if (next !== null) editor.renameSaved(t.id, next)
                    }}
                  >
                    改名
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => editor.deleteSaved(t.id)}
                  >
                    削除
                  </Button>
                </Row>
              </article>
            ))}
          </GalleryGrid>
        )}
      </div>
    </>
  )
}
