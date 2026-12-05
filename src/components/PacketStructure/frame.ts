import { concat, crc32, packBits } from './bytes'
import { ethFields, fcsField, padField } from './netFields'
import { PROTOCOLS, effectiveIp } from './protocols'
import { buildStack } from './stacks'
import type { Clock } from './timing'
import type {
  Field,
  FieldSpec,
  Frame,
  IpVersion,
  Layer,
  LayerId,
  Protocol,
} from './types'
import { type Part, part } from './wrap'

/** L1 で付く前後の固定長 (byte)。キャプチャには出ない */
export const PHY = { preamble: 7, sfd: 1, ifg: 12 } as const
/** FCS を除いた Ethernet の中身の最小長。これに満たないと詰め物が入る */
const MIN_ETH_PAYLOAD = 46

const byteLength = (parts: Part[]) =>
  parts.reduce((s, p) => s + packBits(p.specs).length, 0)

const place = (layer: LayerId, specs: FieldSpec[], startBit: number) =>
  specs.reduce<{ fields: Field[]; bit: number }>(
    (acc, s) => ({
      fields: [
        ...acc.fields,
        { ...s, id: `${layer}.${s.key}`, layer, bitOffset: acc.bit },
      ],
      bit: acc.bit + s.bits,
    }),
    { fields: [], bit: startBit }
  ).fields

const toLayers = (parts: Part[]): Layer[] =>
  parts.reduce<Layer[]>((acc, p) => {
    const prev = acc[acc.length - 1]
    const byteOffset = prev ? prev.byteOffset + prev.byteLength : 0
    return [
      ...acc,
      {
        id: p.id,
        title: p.title,
        osi: p.osi,
        fields: place(p.id, p.specs, byteOffset * 8),
        byteOffset,
        byteLength: packBits(p.specs).length,
      },
    ]
  }, [])

/** 範囲外の step は端に寄せる (プロトコルを切り替えた直後など) */
export const clampStep = (protocol: Protocol, step: number) =>
  Math.min(Math.max(0, step), PROTOCOLS[protocol].steps.length - 1)

export const buildFrame = (
  protocol: Protocol,
  step: number,
  ipVersion: IpVersion,
  clock: Clock
): Frame => {
  const at = clampStep(protocol, step)
  const ipv = effectiveIp(protocol, ipVersion)
  const stack = buildStack(protocol, at, ipv, clock)
  const payload = byteLength(stack.parts)
  const padBytes = Math.max(0, MIN_ETH_PAYLOAD - payload)
  const parts = [
    part('eth', 'Ethernet', 'L2', ethFields(stack.mac, stack.etherType)),
    ...stack.parts,
    ...(padBytes > 0
      ? [part('pad', 'Padding', 'L2', [padField(padBytes)])]
      : []),
  ]
  const body = concat(...parts.map((p) => packBits(p.specs)))
  const fcsSpec = fcsField(crc32(body))
  const layers = toLayers(parts)
  const [fcs] = place('eth', [fcsSpec], body.length * 8)

  return {
    protocol,
    step: at,
    ipVersion: ipv,
    bytes: concat(body, packBits([fcsSpec])),
    layers,
    fcs,
    fields: [...layers.flatMap((l) => l.fields), fcs],
  }
}

/** バイト i に 1 bit でも掛かっているフィールド (LI / VN / Mode のように 1 byte に複数あり得る) */
export const fieldsAtByte = (frame: Frame, i: number): Field[] =>
  frame.fields.filter(
    (f) => f.bitOffset < (i + 1) * 8 && f.bitOffset + f.bits > i * 8
  )

export const byteRange = (f: Field): [number, number] => [
  Math.floor(f.bitOffset / 8),
  Math.ceil((f.bitOffset + f.bits) / 8),
]
