import { renderToString } from 'react-dom/server'
import PacketStructure from '../../components/PacketStructure'
import BitGrid from '../../components/PacketStructure/BitGrid'
import Encapsulation from '../../components/PacketStructure/Encapsulation'
import EthernetStrip from '../../components/PacketStructure/EthernetStrip'
import FieldDetail from '../../components/PacketStructure/FieldDetail'
import FieldTable from '../../components/PacketStructure/FieldTable'
import { buildFrame } from '../../components/PacketStructure/frame'
import HexDump from '../../components/PacketStructure/HexDump'
import type { Selection } from '../../components/PacketStructure/parts'
import { DEFAULT_CLOCK } from '../../components/PacketStructure/timing'
import {
  PROTOCOLS,
  PROTOCOL_ORDER,
} from '../../components/PacketStructure/protocols'
import {
  ProtocolPicker,
  StepSwitch,
} from '../../components/PacketStructure/SampleSwitch'

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {}, replace: () => Promise.resolve(true) }),
}))

const sel: Selection = {
  selectedId: null,
  hoverId: null,
  onSelect: () => {},
  onHover: () => {},
}

const CASES = PROTOCOL_ORDER.flatMap((p) =>
  PROTOCOLS[p].steps.flatMap((_, step) =>
    PROTOCOLS[p].ipVersions.map((v) => [p, step, v] as const)
  )
)

describe('PacketStructure の描画', () => {
  it('ページ全体が既定の NTP で描ける', () => {
    const html = renderToString(<PacketStructure />)
    expect(html).toContain('Transmit Timestamp')
    expect(html).toContain('4 つの時刻から offset と delay を出す')
  })

  it('プロトコルの表と手順の切り替えが全プロトコルぶん描ける', () => {
    for (const p of PROTOCOL_ORDER) {
      const html = renderToString(
        <>
          <ProtocolPicker value={p} onChange={() => {}} />
          <StepSwitch
            sample={{ protocol: p, step: 0, ipVersion: 6 }}
            onChange={() => {}}
          />
        </>
      )
      for (const s of PROTOCOLS[p].steps) expect(html).toContain(s.label)
      expect(html).toContain(PROTOCOLS[p].label)
    }
  })

  it.each(CASES)('%s %i 通目 IPv%i の各図が描ける', (p, step, v) => {
    const frame = buildFrame(p, step, v, DEFAULT_CLOCK)
    const html = renderToString(
      <>
        <Encapsulation frame={frame} />
        <HexDump
          frame={frame}
          sel={{ ...sel, selectedId: frame.fields[0].id }}
        />
        {frame.layers.map((l) => (
          <BitGrid key={l.id} layer={l} sel={sel} />
        ))}
        <FieldTable fields={frame.fields} sel={sel} />
        {frame.fields.map((f) => (
          <FieldDetail key={f.id} field={f} frame={frame} />
        ))}
        <EthernetStrip frame={frame} sel={sel} />
      </>
    )
    for (const f of frame.fields) expect(html).toContain(f.name)
  })
})
