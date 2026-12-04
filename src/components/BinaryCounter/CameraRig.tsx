import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { BLOCK_PITCH_X } from './parts'

export type ViewName = 'front' | 'back'
export type ViewRequest = { name: ViewName; revision: number }

const VIEW_DIRECTIONS: Record<ViewName, THREE.Vector3> = {
  front: new THREE.Vector3(0.08, 0.22, 1),
  // 真後ろのピニオンと欠け歯車の噛み合いが見える斜め上から
  back: new THREE.Vector3(-0.5, 0.75, -1),
}

const TARGET = new THREE.Vector3(0, -0.1, 0)
/** ブロックの外に支柱とハンドルがはみ出すぶん */
const FRAME_EXTRA_WIDTH = 1.3
const DEVICE_HEIGHT = 1.7
const FIT_MARGIN = 1.12
const DEG = Math.PI / 180

type Controls = { target: THREE.Vector3; update: () => void }

/** 桁数と表示領域の縦横比に合わせて、装置全体が収まる距離にカメラを置く */
export const CameraRig = ({
  bits,
  view,
}: {
  bits: number
  view: ViewRequest
}) => {
  const camera = useThree((state) => state.camera)
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const controls = useThree((state) => state.controls) as Controls | null
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const halfTan = Math.tan((camera.fov * DEG) / 2)
    const deviceWidth = bits * BLOCK_PITCH_X + FRAME_EXTRA_WIDTH
    const aspect = width / Math.max(1, height)
    const distance =
      Math.max(
        DEVICE_HEIGHT / 2 / halfTan,
        deviceWidth / 2 / (halfTan * aspect)
      ) * FIT_MARGIN
    const direction = VIEW_DIRECTIONS[view.name].clone().normalize()
    camera.position.copy(TARGET).addScaledVector(direction, distance)
    camera.lookAt(TARGET)
    controls?.target.copy(TARGET)
    controls?.update()
    invalidate()
  }, [bits, view, width, height, camera, controls, invalidate])

  return null
}
