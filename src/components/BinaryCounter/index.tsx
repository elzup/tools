import {
  Box,
  Button,
  FormControlLabel,
  Paper,
  Slider,
  Stack,
  Switch,
  Typography,
} from '@mui/material'
import { useCallback, useRef, useState } from 'react'
import type { ViewName, ViewRequest } from './CameraRig'
import { type Motion, initialMotion, jumpTo, pushOnce, setAuto } from './motion'
import { BinaryCounterScene } from './Scene'

const DEFAULT_BITS = 8
const MIN_BITS = 3
const MAX_BITS = 10
const DEFAULT_SPEED = 1.5

const toBinary = (value: number, bits: number) =>
  value.toString(2).padStart(bits, '0')

const Description = () => (
  <Stack spacing={1}>
    <Typography variant="body2">
      木のブロックは軸まわりに 0 / 1 / 0 / 1 の 4
      面を持ち、右端のハンドルで最下位のブロックを 1 カウントにつき 90°
      回します。上位桁への桁上がりは歯車だけで伝わります。
    </Typography>
    <Typography variant="body2" component="ul" sx={{ pl: 2, m: 0 }}>
      <li>
        ブロック左面の欠け歯車は、90° の区間 2 か所 (向かい合わせ)
        にだけ歯があります。
      </li>
      <li>
        ブロックの真後ろに、枠に固定した軸で空転する伝達ピニオンがあります。欠け歯車の歯がピニオンの前を通るのは、面が
        1 → 0 に変わる回転のときだけです。
      </li>
      <li>
        ピニオンは常に左隣のブロック右面の全周歯車と噛み合っていて、送られた角度だけ左隣を回します。歯数
        12 : 8 : 12 なので、左隣もちょうど 90°
        回ります。噛み合っている間はピニオンが光ります。
      </li>
    </Typography>
    <Typography variant="body2" color="text.secondary">
      同じ軸で回るブロック同士が直接押し合うだけでは、相対的な角度しか効かないので
      「1 → 0 のときだけ送る」動きを作れません。そのため、枠に固定した部品
      (ピニオンの軸)
      を経由させています。各ブロックの角度は、ハンドルの累積角から
      「ピニオンの前を通過した歯の弧の長さ」を桁ごとに順に計算して求めます。
      実機なら休止中のピニオンを止めるロックが要りますが、ここでは省いています。
    </Typography>
  </Stack>
)

const BinaryCounter = () => {
  const [bits, setBits] = useState(DEFAULT_BITS)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [count, setCount] = useState(0)
  const [isAuto, setIsAuto] = useState(false)
  const [isSeeThrough, setIsSeeThrough] = useState(false)
  const [revision, setRevision] = useState(0)
  const [view, setView] = useState<ViewRequest>({ name: 'front', revision: 0 })
  const motionRef = useRef<Motion>(initialMotion(DEFAULT_SPEED))

  const look = (name: ViewName) =>
    setView((current) => ({ name, revision: current.revision + 1 }))

  const update = useCallback((next: (motion: Motion) => Motion) => {
    motionRef.current = next(motionRef.current)
    setRevision((value) => value + 1)
  }, [])

  const handlePush = useCallback(() => update(pushOnce), [update])
  const handleSettled = useCallback((value: number) => setCount(value), [])

  const jump = (value: number) => {
    update((motion) => jumpTo(motion, value))
    setCount(value)
    setIsAuto(false)
  }

  const toggleAuto = () => {
    update((motion) => setAuto(motion, !isAuto))
    setIsAuto(!isAuto)
  }

  const changeSpeed = (value: number) => {
    update((motion) => ({ ...motion, speed: value }))
    setSpeed(value)
  }

  const capacity = 2 ** bits
  const shown = count % capacity
  const allButTop = capacity / 2 - 1

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          height: { xs: 320, sm: 440 },
          borderRadius: 1,
          overflow: 'hidden',
        }}
      >
        <BinaryCounterScene
          bits={bits}
          isSeeThrough={isSeeThrough}
          motionRef={motionRef}
          revision={revision}
          view={view}
          onSettled={handleSettled}
          onPush={handlePush}
        />
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ sm: 'center' }}
        >
          <Typography
            sx={{ fontFamily: 'monospace', fontSize: 28, letterSpacing: 4 }}
          >
            {toBinary(shown, bits)}
          </Typography>
          <Typography sx={{ fontSize: 20 }}>= {shown}</Typography>
          <Typography variant="body2" color="text.secondary">
            ハンドルを回した回数 {count}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={handlePush}>
            +1
          </Button>
          <Button
            variant={isAuto ? 'contained' : 'outlined'}
            onClick={toggleAuto}
          >
            {isAuto ? '止める' : '回し続ける'}
          </Button>
          <Button variant="outlined" onClick={() => jump(allButTop)}>
            {toBinary(allButTop, bits)} にする
          </Button>
          <Button variant="outlined" onClick={() => jump(capacity - 1)}>
            全部 1 にする
          </Button>
          <Button variant="outlined" color="inherit" onClick={() => jump(0)}>
            リセット
          </Button>
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={3}
          sx={{ mt: 2 }}
          alignItems={{ sm: 'center' }}
        >
          <Box sx={{ minWidth: 200 }}>
            <Typography variant="caption">
              速さ {speed} カウント / 秒
            </Typography>
            <Slider
              size="small"
              min={0.25}
              max={8}
              step={0.25}
              value={speed}
              onChange={(_, value) => changeSpeed(value as number)}
            />
          </Box>
          <Box sx={{ minWidth: 200 }}>
            <Typography variant="caption">桁数 {bits}</Typography>
            <Slider
              size="small"
              min={MIN_BITS}
              max={MAX_BITS}
              step={1}
              marks
              value={bits}
              onChange={(_, value) => setBits(value as number)}
            />
          </Box>
          <FormControlLabel
            control={
              <Switch
                checked={isSeeThrough}
                onChange={(event) => setIsSeeThrough(event.target.checked)}
              />
            }
            label="ブロックを透かして歯車を見る"
          />
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={() => look('front')}>
              正面から
            </Button>
            <Button size="small" onClick={() => look('back')}>
              後ろから (ピニオン)
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Description />
    </Stack>
  )
}

export default BinaryCounter
