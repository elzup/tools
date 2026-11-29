import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import styled from 'styled-components'
import CropCanvas from './CropCanvas'
import type { CropPatch } from './Editor'
import {
  clamp,
  OUT_LONG_MAX,
  OUT_LONG_MIN,
  outSize,
  aspectOf,
} from './geometry'
import RatioPicker from './RatioPicker'
import SliderRow from './SliderRow'
import type { FillMode, Item, Settings } from './types'

export type SideActions = {
  onFiles: (files: FileList) => void
  onReset: () => void
  onApplyAll: () => void
  onSaveOne: () => void
  onSaveAll: () => void
  onSaveJson: () => void
  onClearStore: () => void
  onOpenGallery: () => void
}

type Props = {
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  item: Item | undefined
  onCrop: (patch: CropPatch) => void
  actions: SideActions
  status: string
}

const FILL_OPTIONS: { value: FillMode; label: string }[] = [
  { value: 'mirror-y', label: '上下に鏡像で繰り返し' },
  { value: 'repeat-y', label: '上下にそのまま繰り返し' },
  { value: 'mirror', label: '全方向に鏡像で繰り返し' },
  { value: 'repeat', label: '全方向にそのまま繰り返し' },
  { value: 'transparent', label: '透明' },
  { value: 'color', label: '単色' },
]
// サイドパネル幅に収まるプレビューの長辺 (CSS px)
const PREVIEW_LONG = 320
const ZOOM_LOG_MIN = -1.6
const ZOOM_LOG_MAX = 2.3

const Group = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <Box
    component="fieldset"
    sx={{
      border: 1,
      borderColor: 'divider',
      borderRadius: 2,
      m: 0,
      px: 1.5,
      py: 1,
    }}
  >
    <Typography
      component="legend"
      variant="caption"
      color="text.secondary"
      sx={{ px: 0.5 }}
    >
      {title}
    </Typography>
    <Stack spacing={0.5}>{children}</Stack>
  </Box>
)

const SidePanel = ({
  settings,
  onSettings,
  item,
  onCrop,
  actions,
  status,
}: Props) => {
  const isEmpty = !item
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const out = outSize(settings.outLong, aspectOf(settings))

  return (
    <Stack spacing={1.5}>
      <Group title="読み込み">
        <input
          type="file"
          multiple
          accept="image/*,.tsv,.json"
          onChange={(e) => e.target.files && actions.onFiles(e.target.files)}
        />
      </Group>

      <Group title="比率 (全画像共通)">
        <RatioPicker
          ratioId={settings.ratioId}
          isLandscape={settings.isLandscape}
          onChange={onSettings}
        />
        <TextField
          // JSON 読み込み等で外から変わったら打ち込み欄を作り直して追従させる
          key={settings.outLong}
          size="small"
          type="number"
          label="長辺 px"
          defaultValue={settings.outLong}
          slotProps={{ htmlInput: { min: OUT_LONG_MIN, max: OUT_LONG_MAX } }}
          onBlur={(e) =>
            onSettings({
              outLong: clamp(
                Math.round(Number(e.target.value)) || settings.outLong,
                OUT_LONG_MIN,
                OUT_LONG_MAX
              ),
            })
          }
          sx={{ mt: 1 }}
        />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={settings.shouldClamp}
              onChange={(e) => onSettings({ shouldClamp: e.target.checked })}
            />
          }
          label="画像の内側に収める"
        />
        <Stack direction="row" spacing={1} alignItems="center">
          <Select
            size="small"
            fullWidth
            value={settings.fill}
            onChange={(e) => onSettings({ fill: e.target.value as FillMode })}
            aria-label="はみ出し"
          >
            {FILL_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value}>
                {o.label}
              </MenuItem>
            ))}
          </Select>
          <ColorInput
            type="color"
            value={settings.bg}
            title="単色 / 上下繰り返し時の左右の色"
            onChange={(e) => onSettings({ bg: e.target.value })}
          />
        </Stack>
        <SliderRow
          label="暗転"
          value={settings.dim}
          min={0}
          max={1}
          step={0.01}
          digits={2}
          onChange={(v) => onSettings({ dim: clamp(v, 0, 1) })}
        />
      </Group>

      <Group title="この画像">
        <SliderRow
          label="ズーム"
          value={item?.crop.zoom ?? 1}
          min={ZOOM_LOG_MIN}
          max={ZOOM_LOG_MAX}
          step={0.01}
          digits={2}
          toSlider={Math.log}
          fromSlider={Math.exp}
          onChange={(zoom) => onCrop({ zoom })}
          disabled={isEmpty}
        />
        <SliderRow
          label="回転°"
          value={item?.crop.angle ?? 0}
          min={-180}
          max={180}
          step={0.5}
          digits={1}
          onChange={(angle) => onCrop({ angle })}
          disabled={isEmpty}
        />
        <Buttons>
          <Button
            size="small"
            variant="outlined"
            disabled={isEmpty}
            onClick={() => onCrop((c) => ({ angle: c.angle - 90 }))}
          >
            ↺ 90°
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={isEmpty}
            onClick={() => onCrop((c) => ({ angle: c.angle + 90 }))}
          >
            ↻ 90°
          </Button>
        </Buttons>
        <SliderRow
          label="X"
          value={item?.crop.cx ?? 0.5}
          min={0}
          max={1}
          step={0.001}
          digits={3}
          onChange={(cx) => onCrop({ cx })}
          disabled={isEmpty}
        />
        <SliderRow
          label="Y"
          value={item?.crop.cy ?? 0.5}
          min={0}
          max={1}
          step={0.001}
          digits={3}
          onChange={(cy) => onCrop({ cy })}
          disabled={isEmpty}
        />
        <Buttons>
          <Button
            size="small"
            variant="outlined"
            disabled={isEmpty}
            onClick={actions.onReset}
          >
            リセット
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={isEmpty}
            onClick={actions.onApplyAll}
            title="ズームと回転を全画像にコピー (位置はそのまま)"
          >
            ズーム/回転を全体へ
          </Button>
        </Buttons>
      </Group>

      {item && (
        <Preview>
          <CropCanvas
            item={item}
            settings={settings}
            long={PREVIEW_LONG * dpr}
          />
        </Preview>
      )}
      <Typography variant="caption" color="text.secondary">
        {status || `${out.w} × ${out.h} px`}
      </Typography>

      <Buttons>
        <Button
          variant="contained"
          disabled={isEmpty}
          onClick={actions.onSaveOne}
        >
          この画像を保存
        </Button>
        <Button
          variant="contained"
          disabled={isEmpty}
          onClick={actions.onSaveAll}
        >
          全部書き出し
        </Button>
        <Button
          variant="outlined"
          disabled={isEmpty}
          onClick={actions.onOpenGallery}
          sx={{ gridColumn: '1 / -1' }}
        >
          一覧プレビュー (P)
        </Button>
        <Button size="small" disabled={isEmpty} onClick={actions.onSaveJson}>
          設定 JSON 保存
        </Button>
        <Button size="small" onClick={actions.onClearStore}>
          保存位置を消去
        </Button>
      </Buttons>

      <Help>
        ドラッグ: 移動 / 角: 拡縮 / 丸: 回転 / ホイール: ズーム /{' '}
        <kbd>Shift</kbd>+ホイール: 回転 2° (<kbd>Alt</kbd> 併用で 0.5°)
        <br />
        <kbd>←↑→↓</kbd> 移動 (<kbd>Shift</kbd> で大きく) / <kbd>[</kbd>
        <kbd>]</kbd> 回転 1° (<kbd>Shift</kbd> で 15°) / <kbd>-</kbd>
        <kbd>=</kbd> ズーム
        <br />
        <kbd>J</kbd>
        <kbd>K</kbd> 前後の画像 / <kbd>R</kbd> リセット / <kbd>S</kbd> 保存 /{' '}
        <kbd>P</kbd> 一覧
      </Help>
    </Stack>
  )
}

const Buttons = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
`

const ColorInput = styled.input`
  width: 40px;
  height: 36px;
  flex: none;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
`

const Preview = styled.div`
  canvas {
    display: block;
    max-width: 100%;
    max-height: ${PREVIEW_LONG}px;
    margin: 0 auto;
    background: repeating-conic-gradient(#2a2f38 0 25%, #1f232a 0 50%) 0 0 / 16px 16px;
  }
`

const Help = styled.p`
  margin: 0;
  font-size: 11px;
  line-height: 1.8;
  opacity: 0.7;
  kbd {
    border: 1px solid rgba(127, 127, 127, 0.5);
    border-radius: 3px;
    padding: 0 3px;
  }
`

export default SidePanel
