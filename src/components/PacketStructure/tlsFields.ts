import { asciiBytes, bytesToBigInt, toHex } from './bytes'
import type { Direction, FieldSpec } from './types'

const SERVER_NAME = 'example.com'
const X25519 = 0x001d

/** 乱数に見える固定のバイト列 (xorshift32)。毎回同じ値にしてサンプルを再現できるようにする */
const noise = (seed: number, length: number) => {
  let x = seed >>> 0
  return Uint8Array.from({ length }, () => {
    x = (x ^ (x << 13)) >>> 0
    x = (x ^ (x >>> 17)) >>> 0
    x = (x ^ (x << 5)) >>> 0
    return x & 0xff
  })
}

const CLIENT_RANDOM = noise(0x2c1f_93a7, 32)
const SERVER_RANDOM = noise(0x7e44_0b19, 32)
const SESSION_ID = noise(0x51d0_6e3b, 32)
const CLIENT_KEY = noise(0x0a9f_c271, 32)
const SERVER_KEY = noise(0x6b32_e85d, 32)

const CIPHER_SUITES: [number, string][] = [
  [0x1301, 'TLS_AES_128_GCM_SHA256'],
  [0x1302, 'TLS_AES_256_GCM_SHA384'],
  [0x1303, 'TLS_CHACHA20_POLY1305_SHA256'],
  [0xc02b, 'ECDHE-ECDSA-AES128-GCM-SHA256'],
  [0xc02f, 'ECDHE-RSA-AES128-GCM-SHA256'],
]
const GROUPS: [number, string][] = [
  [X25519, 'x25519'],
  [0x0017, 'secp256r1'],
  [0x0018, 'secp384r1'],
]
const SIGNATURES: [number, string][] = [
  [0x0403, 'ecdsa_secp256r1_sha256'],
  [0x0804, 'rsa_pss_rsae_sha256'],
  [0x0401, 'rsa_pkcs1_sha256'],
  [0x0807, 'ed25519'],
]
const ALPN = ['h2', 'http/1.1']

const u8 = (v: number) => [v & 0xff]
const u16 = (v: number) => [(v >> 8) & 0xff, v & 0xff]
const u24 = (v: number) => [(v >> 16) & 0xff, ...u16(v)]
const list16 = (items: number[]) => items.flatMap(u16)

const field = (
  key: string,
  name: string,
  bytes: number[] | Uint8Array,
  show: string,
  desc: string
): FieldSpec => ({
  key,
  name,
  bits: bytes.length * 8,
  value: bytesToBigInt(Uint8Array.from(bytes)),
  show,
  desc,
})

/** 拡張 1 つ = 種類 2 byte + 長さ 2 byte + 中身 */
const extension = (
  key: string,
  type: number,
  label: string,
  data: number[],
  show: string,
  desc: string
) =>
  field(
    `ext_${key}`,
    `Ext: ${label}`,
    [...u16(type), ...u16(data.length), ...data],
    show,
    `${desc} (種類 0x${toHex(type, 4)}、中身 ${data.length} byte)`
  )

const keyShare = (key: Uint8Array) => [
  ...u16(X25519),
  ...u16(key.length),
  ...key,
]

const clientExtensions = (): FieldSpec[] => {
  const name = Array.from(asciiBytes(SERVER_NAME))
  const alpn = ALPN.flatMap((p) => [p.length, ...asciiBytes(p)])
  const groups = list16(GROUPS.map(([v]) => v))
  const sigs = list16(SIGNATURES.map(([v]) => v))
  const share = keyShare(CLIENT_KEY)
  return [
    extension(
      'sni',
      0x0000,
      'server_name (SNI)',
      [...u16(name.length + 3), 0, ...u16(name.length), ...name],
      SERVER_NAME,
      '接続したいサイトの名前。1 つの IP で多数のサイトを動かすサーバーが、どの証明書を出すかを決めるのに使う。暗号化前なので経路上から読める (これも隠すのが ECH)。'
    ),
    extension(
      'groups',
      0x000a,
      'supported_groups',
      [...u16(groups.length), ...groups],
      GROUPS.map(([, n]) => n).join(', '),
      '鍵交換に使える楕円曲線の一覧。好きな順に並べる。'
    ),
    extension(
      'sig',
      0x000d,
      'signature_algorithms',
      [...u16(sigs.length), ...sigs],
      `${SIGNATURES[0][1]} ほか ${SIGNATURES.length} 個`,
      `サーバーの証明書の署名として受け付ける方式 (${SIGNATURES.map(([, n]) => n).join('、')})。`
    ),
    extension(
      'alpn',
      0x0010,
      'ALPN',
      [...u16(alpn.length), ...alpn],
      ALPN.join(', '),
      'TLS の上で話すプロトコルの候補。サーバーが 1 つ選び、HTTP/2 か HTTP/1.1 かがここで決まる。'
    ),
    extension(
      'ver',
      0x002b,
      'supported_versions',
      [4, ...u16(0x0304), ...u16(0x0303)],
      'TLS 1.3, TLS 1.2',
      '使える版の一覧。TLS 1.3 はヘッダの版欄ではなく、ここで初めて名乗る。'
    ),
    extension(
      'psk',
      0x002d,
      'psk_key_exchange_modes',
      [1, 1],
      'psk_dhe_ke',
      '前回の接続を使い回して再開するとき、毎回新しい鍵交換も行う方式だけを認める (鍵が漏れても過去の通信を守るため)。'
    ),
    extension(
      'ks',
      0x0033,
      'key_share',
      [...u16(share.length), ...share],
      `x25519 公開鍵 ${CLIENT_KEY.length} byte`,
      '鍵交換の材料 (自分の公開鍵)。TLS 1.3 は最初の 1 通で送ってしまい、サーバーの返事 1 通で共通の鍵ができる。往復を 1 回減らすための工夫。'
    ),
  ]
}

const serverExtensions = (): FieldSpec[] => {
  const share = keyShare(SERVER_KEY)
  return [
    extension(
      'ver',
      0x002b,
      'supported_versions',
      u16(0x0304),
      'TLS 1.3',
      'サーバーが選んだ版。これがあるので TLS 1.3 で話すと決まる。'
    ),
    extension(
      'ks',
      0x0033,
      'key_share',
      share,
      `x25519 公開鍵 ${SERVER_KEY.length} byte`,
      'サーバーの公開鍵。クライアントの公開鍵と組み合わせて双方が同じ秘密を計算し、ここから先の通信を暗号化する。'
    ),
  ]
}

const bodyBytes = (fields: FieldSpec[]) =>
  fields.reduce((s, f) => s + f.bits / 8, 0)

/** ClientHello / ServerHello の本体 (ハンドシェイクのヘッダより後ろ) */
const helloBody = (isClient: boolean): FieldSpec[] => {
  const exts = isClient ? clientExtensions() : serverExtensions()
  const extLen = bodyBytes(exts)
  const suites = list16(CIPHER_SUITES.map(([v]) => v))
  return [
    field(
      'ver',
      isClient ? 'Client Version' : 'Server Version',
      u16(0x0303),
      '0x0303 (TLS 1.2)',
      'TLS 1.3 でも 1.2 を名乗る。知らない版を見ると通信を止めてしまう古い中継機器を通り抜けるため。本当の版は supported_versions 拡張で決める。'
    ),
    field(
      'random',
      'Random',
      isClient ? CLIENT_RANDOM : SERVER_RANDOM,
      '32 byte',
      '鍵を作る材料になる乱数。毎回変わるので、同じやり取りを録音して再生する攻撃を防ぐ。'
    ),
    field(
      'sidlen',
      'Session ID Length',
      u8(SESSION_ID.length),
      `${SESSION_ID.length}`,
      '直後の Session ID の長さ。'
    ),
    field(
      'sid',
      'Legacy Session ID',
      SESSION_ID,
      `${SESSION_ID.length} byte`,
      isClient
        ? 'TLS 1.3 では使わないが、中継機器に TLS 1.2 の再接続に見せかけるため乱数を入れる (middlebox 互換モード)。'
        : 'クライアントが送った値をそのまま返す。'
    ),
    ...(isClient
      ? [
          field(
            'cslen',
            'Cipher Suites Length',
            u16(suites.length),
            `${suites.length}`,
            '直後の暗号スイート一覧の byte 数 (1 個 2 byte)。'
          ),
          field(
            'cs',
            'Cipher Suites',
            suites,
            `0x1301 ほか ${CIPHER_SUITES.length} 個`,
            `使える暗号の組み合わせを好きな順に並べる (${CIPHER_SUITES.map(([, n]) => n).join('、')})。0x13 で始まる 3 つが TLS 1.3 用。`
          ),
          field(
            'complen',
            'Compression Length',
            u8(1),
            '1',
            '直後の圧縮方式一覧の byte 数。'
          ),
        ]
      : [
          field(
            'cs',
            'Cipher Suite',
            u16(CIPHER_SUITES[0][0]),
            `0x1301 ${CIPHER_SUITES[0][1]}`,
            'クライアントの候補から選んだ 1 つ。ここから先の暗号化と改ざん検知はこの方式で行う。'
          ),
        ]),
    field(
      'comp',
      'Compression Method',
      u8(0),
      '0 (なし)',
      '圧縮は脆弱性 (CRIME 攻撃) の原因になったので使わない。0 = 無圧縮だけ。'
    ),
    field(
      'extlen',
      'Extensions Length',
      u16(extLen),
      `${extLen}`,
      '後ろに続く拡張全体の byte 数。'
    ),
    ...exts,
  ]
}

export const tlsFields = (dir: Direction): FieldSpec[] => {
  const isClient = dir === 'request'
  const body = helloBody(isClient)
  const bodyLen = bodyBytes(body)
  const recordVersion = isClient ? 0x0301 : 0x0303
  return [
    field(
      'rtype',
      'Content Type',
      u8(22),
      '22 Handshake',
      'レコードの中身の種類。22 = ハンドシェイク、23 = 暗号化したデータ、21 = アラート。暗号化が始まった後も、この 5 byte のヘッダだけは平文で見える。'
    ),
    field(
      'rver',
      'Record Version',
      u16(recordVersion),
      `0x${toHex(recordVersion, 4)} (TLS 1.${recordVersion === 0x0301 ? 0 : 2})`,
      '互換のために残っている古い版の値。ClientHello は TLS 1.0 を名乗ることが多い。中身の版とは関係ない。'
    ),
    field(
      'rlen',
      'Record Length',
      u16(4 + bodyLen),
      `${4 + bodyLen}`,
      'このレコードの中身 (ハンドシェイクのヘッダ 4 byte + 本体) の byte 数。最大 16 KB。'
    ),
    field(
      'htype',
      'Handshake Type',
      u8(isClient ? 1 : 2),
      isClient ? '1 ClientHello' : '2 ServerHello',
      'ハンドシェイクのメッセージの種類。1 = ClientHello、2 = ServerHello、11 = Certificate など。'
    ),
    field(
      'hlen',
      'Handshake Length',
      u24(bodyLen),
      `${bodyLen}`,
      '本体の byte 数 (3 byte)。'
    ),
    ...body,
  ]
}

/** ClientHello のレコード全体の byte 数。応答の確認応答番号がこの分だけ進む */
export const TLS_CLIENT_HELLO_BYTES = bodyBytes(tlsFields('request'))
