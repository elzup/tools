import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { PANEL_PITCH_X } from './dimensions'

export type ViewName = 'front' | 'oblique'
export type ViewRequest = { name: ViewName; revision: number }

type View = { direction: THREE.Vector3; margin: number }

const VIEWS: Record<ViewName, View> = {
  front: { direction: new THREE.Vector3(0.06, 0.2, 1), margin: 1.12 },
  // レバーが左隣の板の上端を奥へ押すところが見える右斜め上から。
  // 手前の右端が遠近で大きく写るので、正面より引いて収める
  oblique: { direction: new THREE.Vector3(0.6, 0.65, 1), margin: 1.45 },
}

const TARGET = new THREE.Vector3(0, -0.12, 0)
/** 板の外に支柱・レバー・つまみがはみ出すぶん */
const FRAME_EXTRA_WIDTH = 1
const DEVICE_HEIGHT = 1.7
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
    const deviceWidth = bits * PANEL_PITCH_X + FRAME_EXTRA_WIDTH
    const aspect = width / Math.max(1, height)
    const { direction, margin } = VIEWS[view.name]
    const distance =
      Math.max(
        DEVICE_HEIGHT / 2 / halfTan,
        deviceWidth / 2 / (halfTan * aspect)
      ) * margin
    camera.position
      .copy(TARGET)
      .addScaledVector(direction.clone().normalize(), distance)
    camera.lookAt(TARGET)
    controls?.target.copy(TARGET)
    controls?.update()
    invalidate()
  }, [bits, view, width, height, camera, controls, invalidate])

  return null
}
