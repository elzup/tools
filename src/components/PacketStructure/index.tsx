import { Box, Link, Typography } from '@mui/material'
import { useRouter } from 'next/router'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import BitGrid from './BitGrid'
import Encapsulation from './Encapsulation'
import EthernetStrip from './EthernetStrip'
import FieldDetail, { TimestampBreakdown } from './FieldDetail'
import FieldTable from './FieldTable'
import { PHY, buildFrame, clampStep } from './frame'
import HexDump from './HexDump'
import { ON_PATH_ROWS, REFS, layerNote } from './notes'
import { DocTable, type Sample, Section, type Selection } from './parts'
import { LAYER_LEAD, PROTOCOLS, PROTOCOL_ORDER } from './protocols'
import { ProtocolPicker, StepSwitch } from './SampleSwitch'
import TimeSync from './TimeSync'
import { type Clock, DEFAULT_CLOCK } from './timing'
import type { Frame, Layer, Protocol } from './types'

const isProtocol = (v: unknown): v is Protocol =>
  typeof v === 'string' && (PROTOCOL_ORDER as string[]).includes(v)

const NtpExtras = ({
  frame,
  clock,
  onClock,
}: {
  frame: Frame
  clock: Clock
  onClock: (c: Clock) => void
}) => {
  const xmt = frame.fields.find((f) => f.id === 'ntp.xmt')
  return (
    <>
      <Section
        title="NTP のタイムスタンプ形式"
        lead="64bit のうち上位 32bit が 1900-01-01 00:00 UTC からの秒、下位 32bit が 1 秒を 2^32 等分した端数。"
      >
        {xmt && <TimestampBreakdown value={xmt.value} />}
        <DocTable
          head={['項目', '内容']}
          rows={[
            [
              '分解能',
              '2^-32 秒 ≈ 233 ps。実際の精度は時計を読む側 (Precision 欄) で決まる',
            ],
            [
              'UNIX 時刻との差',
              '2,208,988,800 秒 (1900〜1970 の 70 年、うるう年 17 回ぶん)',
            ],
            [
              '2036 年問題',
              '秒は 32bit なので 136 年で一周する。最初の一周は 2036-02-07 06:28:16 UTC で終わり、以降は値が 0 から数え直す。パケットに周回数は載らないので、受け手が「だいたい今何年か」を知っている前提で補う',
            ],
            [
              'うるう秒',
              '数えているのは UTC。うるう秒は LI 欄で前もって予告する',
            ],
            [
              'short 形式',
              'Root Delay / Root Dispersion は 32bit (16bit 秒 + 16bit 端数、分解能 約 15 µs)',
            ],
          ]}
        />
      </Section>
      <Section
        title="4 つの時刻から offset と delay を出す"
        lead="応答パケットには T1 (Origin)、T2 (Receive)、T3 (Transmit) が入る。T4 はパケットに載らず、受け取ったクライアントが自分の時計で記録する。スライダーを動かすとバイト列の値も変わる。"
      >
        <TimeSync clock={clock} onChange={onClock} />
      </Section>
    </>
  )
}

const LayerSection = ({
  layer,
  note,
  sel,
  extra,
}: {
  layer: Layer
  note?: string
  sel: Selection
  extra?: ReactNode
}) => (
  <Section
    no={layer.osi}
    title={`${layer.title} (${layer.byteLength} byte)`}
    lead={LAYER_LEAD[layer.id]}
  >
    {extra}
    <BitGrid layer={layer} sel={sel} />
    <FieldTable fields={layer.fields} sel={sel} />
    {note && (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {note}
      </Typography>
    )}
  </Section>
)

const PacketStructure = () => {
  const router = useRouter()
  const [sample, setSample] = useState<Sample>({
    protocol: 'ntp',
    step: 1,
    ipVersion: 4,
  })
  const [clock, setClock] = useState<Clock>(DEFAULT_CLOCK)
  const [selectedId, setSelectedId] = useState<string | null>(
    PROTOCOLS.ntp.focus
  )
  const [hoverId, setHoverId] = useState<string | null>(null)

  // ?p=dns のように直接開けるようにする。静的書き出しなので query はマウント後に読む
  const queryProtocol = router.query.p
  useEffect(() => {
    if (!isProtocol(queryProtocol)) return
    setSample((s) => ({ ...s, protocol: queryProtocol }))
    setSelectedId(PROTOCOLS[queryProtocol].focus)
  }, [queryProtocol])

  const changeSample = (next: Sample) => {
    if (next.protocol !== sample.protocol) {
      setSelectedId(PROTOCOLS[next.protocol].focus)
      router.replace(
        { query: { ...router.query, p: next.protocol } },
        undefined,
        { shallow: true }
      )
    }
    setSample({ ...next, step: clampStep(next.protocol, next.step) })
  }

  const frame = useMemo(
    () => buildFrame(sample.protocol, sample.step, sample.ipVersion, clock),
    [sample, clock]
  )
  const meta = PROTOCOLS[sample.protocol]
  // 1 通目と 2 通目で欄の並びが違う (TLS の拡張など) ので、無くなった欄を選んでいたら既定の欄に戻す
  const activeId = frame.fields.some((f) => f.id === selectedId)
    ? selectedId
    : meta.focus
  const sel: Selection = {
    selectedId: activeId,
    hoverId,
    onSelect: setSelectedId,
    onHover: setHoverId,
  }
  const eth = frame.layers.find((l) => l.id === 'eth')
  const pad = frame.layers.find((l) => l.id === 'pad')
  const upper = frame.layers.filter((l) => l.id !== 'eth' && l.id !== 'pad')
  const wire = PHY.preamble + PHY.sfd + frame.bytes.length + PHY.ifg
  const refs = [
    ...REFS[sample.protocol],
    ...(sample.protocol === 'arp' ? [] : REFS.common),
  ]
  const stepSwitch = <StepSwitch sample={sample} onChange={changeSample} />

  if (!eth) return null

  return (
    <Box>
      <Typography variant="body1" sx={{ mb: 1 }}>
        パケットは、上の層のデータを下の層が自分のヘッダで包む入れ子になっている。
        プロトコルを選ぶと、その 1 通を Ethernet から順に分解して、どの byte
        がどの層のどの欄かを示す。
        図・表・バイト列はすべて同じサンプルから描いていて、どこをクリックしても他の図の同じ場所が光る。
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        アドレスは文書用の予約範囲 (192.0.2.0/24 など)。チェックサムと FCS
        は表示中のバイト列から実際に計算している。
      </Typography>
      <ProtocolPicker
        value={sample.protocol}
        onChange={(protocol) => changeSample({ ...sample, protocol })}
      />
      {stepSwitch}
      <Typography variant="body2" sx={{ mb: 3 }}>
        <b>{meta.label}</b>: {meta.summary}
      </Typography>

      <Section
        title="入れ子の全体像"
        lead={`${meta.label} の ${meta.steps[frame.step].label} は Ethernet フレームにすると ${frame.bytes.length} byte。回線にはプリアンブルと間隔を足した ${wire} byte ぶんの信号が出る。`}
      >
        <Encapsulation frame={frame} />
      </Section>

      <Section
        title="実際のバイト列"
        lead="色は層。1 byte に複数の欄がある所 (IP 先頭の Version / IHL など) はクリックするたびに次の欄へ移る。点線下線は FCS。"
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'auto 1fr' },
            gap: 2,
            alignItems: 'start',
          }}
        >
          <HexDump frame={frame} sel={sel} />
          <FieldDetail
            field={frame.fields.find((f) => f.id === activeId)}
            frame={frame}
          />
        </Box>
      </Section>

      {[...upper].reverse().map((layer) => (
        <Box key={layer.id}>
          <LayerSection
            layer={layer}
            note={layerNote(sample.protocol, layer.id)}
            sel={sel}
            extra={
              layer.id === 'ip' || layer.id === 'arp' ? stepSwitch : undefined
            }
          />
          {layer.id === 'ntp' && (
            <NtpExtras frame={frame} clock={clock} onClock={setClock} />
          )}
        </Box>
      ))}

      <Section
        no="L2"
        title={`Ethernet フレーム (${frame.bytes.length} byte) と L1`}
        lead={LAYER_LEAD.eth}
      >
        <EthernetStrip frame={frame} sel={sel} />
        <FieldTable
          fields={[...eth.fields, ...(pad?.fields ?? []), frame.fcs]}
          sel={sel}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          FCS 込みで最低 64 byte 必要で、足りなければ詰め物が入る
          {pad
            ? ` (このサンプルでは ${pad.byteLength} byte)`
            : ' (このサンプルは足りているので不要)'}
          。 L1 (物理層) は、受信側がビットの区切りを掴むための Preamble (0x55 =
          01010101 × 7) と、フレーム開始の印 SFD (0xD5) を前に付け、
          フレームの後には最低 12 byte 分の無信号 (IFG) を空ける。1000BASE-T
          なら 1 byte = 8 ns なので、このフレームは回線を約 {wire * 8} ns
          占有する。
        </Typography>
      </Section>

      {!meta.isOnLink && (
        <Section
          title="経路上で書き換わるもの"
          lead="相手に届くまでの途中で変わる欄と変わらない欄。"
        >
          <DocTable head={['欄', '途中で何が起きるか']} rows={ON_PATH_ROWS} />
        </Section>
      )}

      <Typography variant="body2" color="text.secondary">
        参考:{' '}
        {refs.map(([name, label, href], i) => (
          <span key={name}>
            {i > 0 && ' / '}
            <Link href={href} target="_blank" rel="noopener noreferrer">
              {name}
            </Link>{' '}
            {label}
          </span>
        ))}
      </Typography>
    </Box>
  )
}

export default PacketStructure
