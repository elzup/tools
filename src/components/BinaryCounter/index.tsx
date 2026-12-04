import { Box, Button, Paper, Slider, Stack, Typography } from '@mui/material'
import { useCallback, useRef, useState } from 'react'
import type { ViewName, ViewRequest } from './CameraRig'
import { type Motion, initialMotion, jumpTo, pushOnce, setAuto } from './motion'
import { BinaryCounterScene } from './Scene'

const DEFAULT_BITS = 8
const MIN_BITS = 3
const MAX_BITS = 10
/** 押しているところを目で追える速さ */
const DEFAULT_SPEED = 1

const toBinary = (value: number, bits: number) =>
  value.toString(2).padStart(bits, '0')

const Description = () => (
  <Stack spacing={1}>
    <Typography variant="body2">
      各桁は、表に 0、裏に 1 を焼き付けた板です。板は全部 1
      本の横軸に通してあり、右端のつまみで最下位の板を 1 カウントにつき 180°
      (上端が奥へ倒れる向きに) 裏返します。
    </Typography>
    <Typography variant="body2" component="ul" sx={{ pl: 2, m: 0 }}>
      <li>
        1 の面の左上の角に、ピン 1
        本で留めた焦げ茶のレバーがあります。ピンは重心からずれているので、レバーは重力で向きを変えます。
      </li>
      <li>
        板が 1 を見せている (レバーが上)
        と、レバーは左へ倒れて左隣の板の手前に張り出します。0 を見せている
        (レバーが下) と真下に垂れ、自分の板の幅に収まります。
      </li>
      <li>
        1 → 0
        に裏返るとき、張り出したレバーが左隣の板の上端を奥へ押し、左隣も一緒に
        180°
        裏返ります。これが桁上がりで、部品同士は押しているだけです。押している間はレバーが光ります。
      </li>
      <li>
        0 → 1 のときはレバーが垂れていて隣に届かないので、何も押しません。
      </li>
    </Typography>
    <Typography variant="body2" color="text.secondary">
      同じ軸で回る板同士では相対的な角度しか効かないので、固い突起だけでは「1 →
      0
      のときだけ押す」動きを作れません。板が上を向いているか下を向いているかを、重力で向きが変わるレバーが見分けています。押された板は押した板と同じ角度だけ回るので、1
      が続いている桁はまとめて一緒に裏返ります。構造は Hackaday の記事 「A
      Nibble And A Half Of Wooden Bits」(2018)
      で紹介された木製カウンターに倣っています。
    </Typography>
  </Stack>
)

const BinaryCounter = () => {
  const [bits, setBits] = useState(DEFAULT_BITS)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [count, setCount] = useState(0)
  const [isAuto, setIsAuto] = useState(false)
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
            右端の板を裏返した回数 {count}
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
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={() => look('front')}>
              正面から
            </Button>
            <Button size="small" onClick={() => look('oblique')}>
              斜め上から (レバー)
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Description />
    </Stack>
  )
}

export default BinaryCounter
