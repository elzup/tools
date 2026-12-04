import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CameraRig, type ViewRequest } from './CameraRig'
import {
  LEVER_ARM,
  LEVER_TAIL,
  LEVER_THICKNESS,
  LEVER_WIDTH,
  PANEL_HEIGHT,
  PANEL_THICKNESS,
  PANEL_WIDTH,
  leverOverhang,
  leverPin,
  leverReach,
  panelX,
} from './dimensions'
import { isPushing, leverAngles, panelAngles } from './mechanism'
import {
  type Motion,
  countOf,
  dropProgressOf,
  isMoving,
  stepMotion,
} from './motion'
import { createDigitTexture, createEndGrainTexture } from './parts'

const DEG = Math.PI / 180
/** 垂れたレバーの先が回っても当たらない高さに台を置く */
const BASE_TOP = -(leverReach + 0.12)
const BASE_THICKNESS = 0.12
const BASE_DEPTH = 1.5
/** 左端の板のレバーは左へはみ出すので、左の支柱はそのぶん離す */
const LEFT_POST_MARGIN = leverOverhang + 0.09
const RIGHT_POST_MARGIN = 0.1
const POST_THICKNESS = 0.12
const POST_TOP = PANEL_HEIGHT / 2 + 0.05
const POST_DEPTH = 0.4
const ROD_RADIUS = 0.03
const KNOB_LENGTH = 0.32
const PUSH_GLOW = 1.1
/** OrbitControls のドラッグを押下と取り違えないための移動量 (px) */
const CLICK_TOLERANCE_PX = 6
/** タブ復帰直後などの長いフレームで一気に何カウントも進まないよう上限を置く */
const MAX_FRAME_SECONDS = 0.1

type Materials = ReturnType<typeof createMaterials>

const createMaterials = () => {
  const wood = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, roughness: 0.78 })
  const edge = wood(createEndGrainTexture(7))
  return {
    // BoxGeometry の面順: +x, -x, +y, -y, +z, -z。θ = 0 で +z (表) が正面
    panel: [
      edge,
      edge,
      edge,
      edge,
      wood(createDigitTexture(0, false, 1)),
      wood(createDigitTexture(1, true, 9)),
    ],
    frame: new THREE.MeshStandardMaterial({
      color: '#a8723a',
      roughness: 0.85,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: '#c49a3c',
      metalness: 0.7,
      roughness: 0.35,
    }),
  }
}

const disposeMaterials = (materials: Materials) => {
  const all = [...new Set(materials.panel), materials.frame, materials.brass]
  for (const material of all) {
    material.map?.dispose()
    material.dispose()
  }
}

/** 焦げ茶の木のレバー。左隣を押している間だけ光らせる */
const createLeverMaterial = () =>
  new THREE.MeshStandardMaterial({
    color: '#4a2a14',
    roughness: 0.7,
    emissive: '#ff7a1a',
    emissiveIntensity: 0,
  })

type MechanismProps = {
  bits: number
  motionRef: MutableRefObject<Motion>
  revision: number
  onSettled: (count: number) => void
  onPush: () => void
}

/** ピンを中心に回るレバー。角度 0 で板の外 (-y) へ垂れ、90 で左 (-x) へ倒れる */
const Lever = ({
  material,
  brass,
  leverRef,
}: {
  material: THREE.Material
  brass: THREE.Material
  leverRef: (node: THREE.Group | null) => void
}) => (
  <group position={[leverPin.x, leverPin.y, leverPin.z]} ref={leverRef}>
    <mesh material={material} position={[0, -(LEVER_ARM - LEVER_TAIL) / 2, 0]}>
      <boxGeometry
        args={[LEVER_WIDTH, LEVER_ARM + LEVER_TAIL, LEVER_THICKNESS]}
      />
    </mesh>
    <mesh material={brass} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.018, 0.018, LEVER_THICKNESS + 0.04, 10]} />
    </mesh>
  </group>
)

const Mechanism = ({
  bits,
  motionRef,
  revision,
  onSettled,
  onPush,
}: MechanismProps) => {
  const invalidate = useThree((state) => state.invalidate)
  const panelRefs = useRef<(THREE.Group | null)[]>([])
  const leverRefs = useRef<(THREE.Group | null)[]>([])
  const knobRef = useRef<THREE.Group>(null)

  const materials = useMemo(createMaterials, [])
  const leverMaterials = useMemo(
    () => Array.from({ length: bits }, createLeverMaterial),
    [bits]
  )

  useEffect(() => () => disposeMaterials(materials), [materials])
  useEffect(
    () => () => {
      for (const material of leverMaterials) material.dispose()
    },
    [leverMaterials]
  )

  // revision は +1 やリセットなど、Canvas の外で motion を書き換えたことの合図
  useEffect(() => {
    invalidate()
  }, [revision, bits, invalidate])

  useFrame((_, delta) => {
    const stepped = stepMotion(
      motionRef.current,
      Math.min(delta, MAX_FRAME_SECONDS)
    )
    const motion = stepped.motion
    motionRef.current = motion
    if (stepped.hasSettled) onSettled(motion.base)

    const angles = panelAngles(countOf(motion), bits)
    const levers = leverAngles(angles, motion.base, dropProgressOf(motion))
    angles.forEach((angle, index) => {
      // 上端が奥へ倒れる向き = three.js の x 回転では負
      const panel = panelRefs.current[index]
      if (panel) panel.rotation.x = -angle * DEG
      const lever = leverRefs.current[index]
      if (lever) lever.rotation.z = -levers[index] * DEG
      const hasNeighbor = index < bits - 1
      leverMaterials[index].emissiveIntensity =
        hasNeighbor && isPushing(angle) ? PUSH_GLOW : 0
    })
    if (knobRef.current) knobRef.current.rotation.x = -angles[0] * DEG
    if (isMoving(motion)) invalidate()
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > CLICK_TOLERANCE_PX) return
    event.stopPropagation()
    onPush()
  }

  const leftEdge = panelX(bits - 1, bits) - PANEL_WIDTH / 2
  const rightEdge = panelX(0, bits) + PANEL_WIDTH / 2
  const leftPostX = leftEdge - LEFT_POST_MARGIN - POST_THICKNESS / 2
  const rightPostX = rightEdge + RIGHT_POST_MARGIN + POST_THICKNESS / 2
  const centerX = (leftPostX + rightPostX) / 2
  const frameWidth = rightPostX - leftPostX + POST_THICKNESS
  const postHeight = POST_TOP - BASE_TOP

  return (
    <group onClick={handleClick}>
      {leverMaterials.map((leverMaterial, index) => (
        <group
          key={`panel-${index}`}
          position={[panelX(index, bits), 0, 0]}
          ref={(node) => {
            panelRefs.current[index] = node
          }}
        >
          <mesh material={materials.panel}>
            <boxGeometry args={[PANEL_WIDTH, PANEL_HEIGHT, PANEL_THICKNESS]} />
          </mesh>
          <Lever
            material={leverMaterial}
            brass={materials.brass}
            leverRef={(node) => {
              leverRefs.current[index] = node
            }}
          />
        </group>
      ))}

      {/* 全部の板が通る 1 本の軸。右端の板だけつまみと一緒に回り、他は空転する */}
      <mesh
        material={materials.brass}
        position={[centerX, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, frameWidth, 12]} />
      </mesh>

      <mesh
        material={materials.frame}
        position={[centerX, BASE_TOP - BASE_THICKNESS / 2, 0]}
      >
        <boxGeometry args={[frameWidth, BASE_THICKNESS, BASE_DEPTH]} />
      </mesh>
      {[leftPostX, rightPostX].map((x) => (
        <mesh
          key={`post-${x}`}
          material={materials.frame}
          position={[x, BASE_TOP + postHeight / 2, 0]}
        >
          <boxGeometry args={[POST_THICKNESS, postHeight, POST_DEPTH]} />
        </mesh>
      ))}

      {/* 右端のつまみ。最下位の板に固定されている */}
      <group
        position={[rightPostX + POST_THICKNESS / 2 + 0.05, 0, 0]}
        ref={knobRef}
      >
        <mesh material={materials.brass} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.13, 0.13, 0.06, 24]} />
        </mesh>
        <mesh material={materials.brass} position={[0.03, KNOB_LENGTH / 2, 0]}>
          <boxGeometry args={[0.05, KNOB_LENGTH, 0.08]} />
        </mesh>
      </group>
    </group>
  )
}

type SceneProps = MechanismProps & { view: ViewRequest }

export const BinaryCounterScene = ({ view, ...props }: SceneProps) => (
  <Canvas
    frameloop="demand"
    dpr={[1, 2]}
    camera={{ position: [0, 1.5, 9], fov: 34 }}
    style={{ background: '#f3efe8', cursor: 'pointer' }}
  >
    <hemisphereLight args={['#fffaf0', '#6b5a48', 0.9]} />
    <directionalLight position={[3, 6, 7]} intensity={1.5} />
    <directionalLight position={[-5, 2, -6]} intensity={0.7} />
    <Mechanism {...props} />
    <OrbitControls
      makeDefault
      enablePan={false}
      minDistance={2}
      maxDistance={20}
    />
    <CameraRig bits={props.bits} view={view} />
  </Canvas>
)
