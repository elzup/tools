import { Box, Link, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import BitGrid from './BitGrid'
import Encapsulation from './Encapsulation'
import EthernetStrip from './EthernetStrip'
import FieldDetail, { TimestampBreakdown } from './FieldDetail'
import FieldTable from './FieldTable'
import { PHY, buildFrame } from './frame'
import HexDump from './HexDump'
import { DocTable, SampleSwitch, Section, type Selection } from './parts'
import TimeSync from './TimeSync'
import { type Clock, DEFAULT_CLOCK } from './timing'
import type { Direction, IpVersion, LayerId } from './types'

const ON_PATH_ROWS = [
  [
    '宛先 / 送信元 MAC',
    'ルーターを越えるたびに付け替わる。L2 はリンク 1 本ぶんの配送しか受け持たない',
  ],
  ['FCS', 'フレームの中身が変わるので、送り出す機器が毎回計算し直す'],
  [
    'TTL / Hop Limit',
    'ルーターごとに 1 減る。0 になったら捨てて ICMP で知らせる',
  ],
  [
    'IPv4 Header Checksum',
    'TTL が変わるので毎ホップ再計算。IPv6 はこの手間を省くためにヘッダチェックサムを持たない',
  ],
  [
    '送信元 IP / ポート',
    'NAT を通ると書き換わり、IPv4 チェックサムと UDP チェックサムも合わせて直される',
  ],
  [
    'NTP メッセージ',
    '経路上では変わらない。改ざんされると offset がそのまま狂うので、NTS (RFC 8915) で認証できる',
  ],
]

const REFS = [
  ['RFC 5905', 'NTPv4', 'https://www.rfc-editor.org/rfc/rfc5905'],
  [
    'RFC 8915',
    'Network Time Security',
    'https://www.rfc-editor.org/rfc/rfc8915',
  ],
  ['RFC 768', 'UDP', 'https://www.rfc-editor.org/rfc/rfc768'],
  ['RFC 791', 'IPv4', 'https://www.rfc-editor.org/rfc/rfc791'],
  ['RFC 8200', 'IPv6', 'https://www.rfc-editor.org/rfc/rfc8200'],
  [
    'RFC 1071',
    'インターネットチェックサムの計算',
    'https://www.rfc-editor.org/rfc/rfc1071',
  ],
]

const LAYER_LEAD: Record<LayerId, string> = {
  ntp: '固定 48 byte。時刻そのものは後半の 4 つの 64bit タイムスタンプに入り、前半はサーバーの素性と信用度を表す。',
  udp: '8 byte だけ。ポート番号で「どのプログラム宛てか」を分け、長さとチェックサムを持つ。再送も順序保証も無いが、時刻を測る NTP には遅れて届く再送の方が害になるので UDP が合っている。',
  ip: '宛先までの経路をまたいで届けるための住所。送信元と宛先は端から端まで変わらない。',
  eth: '同じリンク上の隣の機器まで運ぶための封筒。最小 64 byte (FCS 込み) に満たなければ詰め物が入るが、NTP は IPv4 でも 94 byte あるので不要。',
}

const NtpPacket = () => {
  const [direction, setDirection] = useState<Direction>('response')
  const [ipVersion, setIpVersion] = useState<IpVersion>(4)
  const [clock, setClock] = useState<Clock>(DEFAULT_CLOCK)
  const [selectedId, setSelectedId] = useState<string | null>('ntp.xmt')
  const [hoverId, setHoverId] = useState<string | null>(null)

  const frame = useMemo(
    () => buildFrame(direction, ipVersion, clock),
    [direction, ipVersion, clock]
  )
  const sel: Selection = {
    selectedId,
    hoverId,
    onSelect: setSelectedId,
    onHover: setHoverId,
  }
  const layer = (id: LayerId) => frame.layers.find((l) => l.id === id)
  const ntp = layer('ntp')
  const udp = layer('udp')
  const ip = layer('ip')
  const eth = layer('eth')
  const xmt = frame.fields.find((f) => f.id === 'ntp.xmt')
  const wire = PHY.preamble + PHY.sfd + frame.bytes.length + PHY.ifg
  const switcher = (
    <SampleSwitch
      direction={direction}
      ipVersion={ipVersion}
      onDirection={setDirection}
      onIpVersion={setIpVersion}
    />
  )

  if (!ntp || !udp || !ip || !eth) return null

  return (
    <Box>
      <Typography variant="body1" sx={{ mb: 1 }}>
        NTP の時刻問い合わせは 48 byte のメッセージ 1 つ。これが
        UDP、IP、Ethernet の順に封筒へ入れられ、回線には {wire} byte
        ぶんの信号として出ていく。 下の図と表はすべて同じ 1
        つのサンプルパケットから描いていて、どこをクリックしても他の図の同じ場所が光る。
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        アドレスは文書用の予約範囲 (192.0.2.0/24 など)。チェックサムと FCS
        は表示中のバイト列から実際に計算している。
      </Typography>
      {switcher}

      <Section
        title="入れ子の全体像"
        lead={`NTP の ${ntp.byteLength} byte に対して、下の層が足すヘッダは合計 ${wire - ntp.byteLength} byte。`}
      >
        <Encapsulation frame={frame} />
      </Section>

      <Section
        title="実際のバイト列"
        lead="色は層。1 byte に複数フィールドがある所 (NTP 先頭の LI / VN / Mode など) はクリックするたびに次のフィールドへ移る。点線下線は FCS。"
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
            field={frame.fields.find((f) => f.id === selectedId)}
            frame={frame}
          />
        </Box>
      </Section>

      <Section
        no="L7"
        title={`NTP メッセージ (${ntp.byteLength} byte)`}
        lead={LAYER_LEAD.ntp}
      >
        <BitGrid layer={ntp} sel={sel} />
        <FieldTable fields={ntp.fields} sel={sel} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          48 byte の後ろに拡張フィールド (NTS の認証情報など)
          や、旧来の対称鍵認証 (Key ID 4 byte + MAC) が続くことがある。
          リクエストでは Transmit 以外ほぼ 0 で、応答で初めて全部が埋まる。
        </Typography>
      </Section>

      <Section
        title="タイムスタンプの形式"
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
        <TimeSync clock={clock} onChange={setClock} />
      </Section>

      <Section
        no="L4"
        title={`UDP ヘッダ (${udp.byteLength} byte)`}
        lead={LAYER_LEAD.udp}
      >
        <BitGrid layer={udp} sel={sel} />
        <FieldTable fields={udp.fields} sel={sel} />
      </Section>

      <Section
        no="L3"
        title={`IPv${ipVersion} ヘッダ (${ip.byteLength} byte)`}
        lead={LAYER_LEAD.ip}
      >
        {switcher}
        <BitGrid layer={ip} sel={sel} />
        <FieldTable fields={ip.fields} sel={sel} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          IPv6 はヘッダが 40 byte に増える (アドレスが 4 倍)
          一方、チェックサムと断片化の欄を捨てて固定長にしている。
        </Typography>
      </Section>

      <Section
        no="L2"
        title={`Ethernet フレーム (${frame.bytes.length} byte) と L1`}
        lead={LAYER_LEAD.eth}
      >
        <EthernetStrip frame={frame} sel={sel} />
        <FieldTable fields={[...eth.fields, frame.fcs]} sel={sel} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          L1 (物理層) は、受信側がビットの区切りを掴むための Preamble (0x55 =
          01010101 × 7) と、フレーム開始の印 SFD (0xD5) を前に付け、
          フレームの後には最低 12 byte 分の無信号 (IFG) を空ける。1000BASE-T
          なら 1 byte = 8 ns なので、このフレームは回線を約 {wire * 8} ns
          占有する。
        </Typography>
      </Section>

      <Section
        title="経路上で書き換わるもの"
        lead="サーバーまでの途中で変わる欄と変わらない欄。"
      >
        <DocTable head={['欄', '途中で何が起きるか']} rows={ON_PATH_ROWS} />
      </Section>

      <Typography variant="body2" color="text.secondary">
        参考:{' '}
        {REFS.map(([name, label, href], i) => (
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

export default NtpPacket
