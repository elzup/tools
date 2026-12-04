import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CameraRig, type ViewRequest } from './CameraRig'
import {
  MESH_PSI,
  PINION_DISTANCE,
  blockAngles,
  isMeshing,
  pinionAngle,
} from './mechanism'
import { type Motion, crankAngleOf, isMoving, stepMotion } from './motion'
import {
  BLOCK_GAP,
  BLOCK_SIZE,
  BLOCK_WIDTH,
  GEAR_LAYER,
  PINION_LENGTH,
  blockX,
  createDigitTexture,
  createEndGrainTexture,
  createFullGearGeometry,
  createPinionGeometry,
  createSectorGearGeometry,
} from './parts'

const DEG = Math.PI / 180
const PINION_Y = PINION_DISTANCE * Math.cos(MESH_PSI * DEG)
const PINION_Z = PINION_DISTANCE * Math.sin(MESH_PSI * DEG)
/** ブロックの角が回る半径 (√2/2) より下に台を置く */
const BASE_TOP = -0.78
const BASE_THICKNESS = 0.14
const POST_MARGIN = 0.16
const POST_THICKNESS = 0.14
const CRANK_LENGTH = 0.55
const SEE_THROUGH_OPACITY = 0.22
const CARRY_GLOW = 0.9
/** OrbitControls のドラッグを押下と取り違えないための移動量 (px) */
const CLICK_TOLERANCE_PX = 6
/** タブ復帰直後などの長いフレームで一気に何カウントも進まないよう上限を置く */
const MAX_FRAME_SECONDS = 0.1

type Materials = ReturnType<typeof createMaterials>

const createMaterials = () => {
  const wood = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, roughness: 0.78 })
  const endGrain = wood(createEndGrainTexture(7))
  return {
    // BoxGeometry の面順: +x, -x, +y, -y, +z, -z。θ = 0 で +z (正面) が 0
    block: [
      endGrain,
      endGrain,
      wood(createDigitTexture(1, false, 3)),
      wood(createDigitTexture(1, false, 5)),
      wood(createDigitTexture(0, false, 1)),
      wood(createDigitTexture(0, true, 9)),
    ],
    frame: new THREE.MeshStandardMaterial({
      color: '#9a6431',
      roughness: 0.85,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: '#c49a3c',
      metalness: 0.7,
      roughness: 0.35,
    }),
    darkBrass: new THREE.MeshStandardMaterial({
      color: '#8c6a2a',
      metalness: 0.6,
      roughness: 0.45,
    }),
  }
}

const disposeMaterials = (materials: Materials) => {
  const all = [
    ...materials.block,
    materials.frame,
    materials.brass,
    materials.darkBrass,
  ]
  all.forEach((material) => {
    material.map?.dispose()
    material.dispose()
  })
}

const createPinionMaterial = () =>
  new THREE.MeshStandardMaterial({
    color: '#c49a3c',
    metalness: 0.7,
    roughness: 0.35,
    emissive: '#ff7a1a',
    emissiveIntensity: 0,
  })

type MechanismProps = {
  bits: number
  isSeeThrough: boolean
  motionRef: MutableRefObject<Motion>
  revision: number
  onSettled: (count: number) => void
  onPush: () => void
}

const Mechanism = ({
  bits,
  isSeeThrough,
  motionRef,
  revision,
  onSettled,
  onPush,
}: MechanismProps) => {
  const invalidate = useThree((state) => state.invalidate)
  const blockRefs = useRef<(THREE.Group | null)[]>([])
  const pinionRefs = useRef<(THREE.Group | null)[]>([])
  const crankRef = useRef<THREE.Group>(null)

  const materials = useMemo(createMaterials, [])
  const geometries = useMemo(
    () => ({
      sector: createSectorGearGeometry(),
      full: createFullGearGeometry(),
      pinion: createPinionGeometry(),
    }),
    []
  )
  const pinionMaterials = useMemo(
    () => Array.from({ length: bits - 1 }, createPinionMaterial),
    [bits]
  )

  useEffect(() => () => disposeMaterials(materials), [materials])
  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries)) geometry.dispose()
    },
    [geometries]
  )
  useEffect(
    () => () => {
      for (const material of pinionMaterials) material.dispose()
    },
    [pinionMaterials]
  )

  useEffect(() => {
    materials.block.forEach((material) => {
      material.transparent = isSeeThrough
      material.opacity = isSeeThrough ? SEE_THROUGH_OPACITY : 1
      material.depthWrite = !isSeeThrough
      material.needsUpdate = true
    })
    invalidate()
  }, [isSeeThrough, materials, invalidate])

  // revision は +1 やリセットなど、Canvas の外で motion を書き換えたことの合図
  useEffect(() => {
    invalidate()
  }, [revision, bits, invalidate])

  useFrame((_, delta) => {
    const stepped = stepMotion(
      motionRef.current,
      Math.min(delta, MAX_FRAME_SECONDS)
    )
    motionRef.current = stepped.motion
    if (stepped.hasSettled) onSettled(stepped.motion.base)

    const angles = blockAngles(crankAngleOf(stepped.motion), bits)
    angles.forEach((angle, index) => {
      const group = blockRefs.current[index]
      if (group) group.rotation.x = angle * DEG
    })
    pinionMaterials.forEach((material, index) => {
      const group = pinionRefs.current[index]
      if (group) group.rotation.x = pinionAngle(angles[index + 1]) * DEG
      material.emissiveIntensity = isMeshing(angles[index]) ? CARRY_GLOW : 0
    })
    if (crankRef.current) crankRef.current.rotation.x = angles[0] * DEG
    if (isMoving(stepped.motion)) invalidate()
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > CLICK_TOLERANCE_PX) return
    event.stopPropagation()
    onPush()
  }

  const leftEdge = blockX(bits - 1, bits) - BLOCK_WIDTH / 2
  const rightEdge = blockX(0, bits) + BLOCK_WIDTH / 2
  const leftPostX = leftEdge - POST_MARGIN - POST_THICKNESS / 2
  const rightPostX = rightEdge + POST_MARGIN + POST_THICKNESS / 2
  const frameWidth = rightPostX - leftPostX + POST_THICKNESS
  const postTop = 0.3
  const postHeight = postTop - BASE_TOP
  const rodLength = frameWidth

  return (
    <group onClick={handleClick}>
      {Array.from({ length: bits }, (_, index) => (
        <group
          key={`block-${index}`}
          position={[blockX(index, bits), 0, 0]}
          ref={(node) => {
            blockRefs.current[index] = node
          }}
        >
          <mesh material={materials.block}>
            <boxGeometry args={[BLOCK_WIDTH, BLOCK_SIZE, BLOCK_SIZE]} />
          </mesh>
          <mesh
            geometry={geometries.sector}
            material={materials.darkBrass}
            position={[-BLOCK_WIDTH / 2 - GEAR_LAYER, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
          {index > 0 && (
            <mesh
              geometry={geometries.full}
              material={materials.brass}
              position={[BLOCK_WIDTH / 2, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
            />
          )}
        </group>
      ))}

      {pinionMaterials.map((material, index) => (
        <group
          key={`pinion-${index}`}
          position={[
            blockX(index, bits) -
              BLOCK_WIDTH / 2 -
              BLOCK_GAP +
              (BLOCK_GAP - PINION_LENGTH) / 2,
            PINION_Y,
            PINION_Z,
          ]}
          ref={(node) => {
            pinionRefs.current[index] = node
          }}
        >
          <mesh
            geometry={geometries.pinion}
            material={material}
            rotation={[0, Math.PI / 2, 0]}
          />
        </group>
      ))}

      {/* 軸 2 本: ブロックの軸と、伝達ピニオンが空転する固定軸 */}
      <mesh
        material={materials.brass}
        position={[(leftPostX + rightPostX) / 2, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.035, 0.035, rodLength, 12]} />
      </mesh>
      <mesh
        material={materials.darkBrass}
        position={[(leftPostX + rightPostX) / 2, PINION_Y, PINION_Z]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.025, 0.025, rodLength, 10]} />
      </mesh>

      {/* 台と左右の支柱 */}
      <mesh
        material={materials.frame}
        position={[
          (leftPostX + rightPostX) / 2,
          BASE_TOP - BASE_THICKNESS / 2,
          -0.25,
        ]}
      >
        <boxGeometry args={[frameWidth, BASE_THICKNESS, 1.7]} />
      </mesh>
      {[leftPostX, rightPostX].map((x) => (
        <mesh
          key={`post-${x}`}
          material={materials.frame}
          position={[x, BASE_TOP + postHeight / 2, -0.3]}
        >
          <boxGeometry args={[POST_THICKNESS, postHeight, 1.3]} />
        </mesh>
      ))}

      {/* 右端のハンドル。最下位ブロックと一緒に回る */}
      <group
        position={[rightPostX + POST_THICKNESS / 2 + 0.06, 0, 0]}
        ref={crankRef}
      >
        <mesh material={materials.brass} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 0.06, 24]} />
        </mesh>
        <mesh material={materials.brass} position={[0.02, CRANK_LENGTH / 2, 0]}>
          <boxGeometry args={[0.05, CRANK_LENGTH, 0.09]} />
        </mesh>
        <mesh
          material={materials.darkBrass}
          position={[0.12, CRANK_LENGTH, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.22, 12]} />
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
      minDistance={2.5}
      maxDistance={20}
    />
    <CameraRig bits={props.bits} view={view} />
  </Canvas>
)
