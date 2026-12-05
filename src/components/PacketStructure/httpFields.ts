import { asciiBytes, bytesToBigInt } from './bytes'
import type { Direction, FieldSpec } from './types'

const CRLF = '\r\n'
const BODY = '<!doctype html>\n<title>Example Domain</title>\n'

type Line = { key: string; name: string; text: string; desc: string }

const REQUEST: Line[] = [
  {
    key: 'start',
    name: 'Request Line',
    text: 'GET / HTTP/1.1',
    desc: 'メソッド・パス・版を空白で区切った最初の行。GET は「取ってきて」、/ はサイトの一番上。',
  },
  {
    key: 'host',
    name: 'Host',
    text: 'Host: example.com',
    desc: 'どのサイト宛てか。1 つの IP で多数のサイトを動かすサーバーが、これで振り分ける。HTTP/1.1 では必須。',
  },
  {
    key: 'ua',
    name: 'User-Agent',
    text: 'User-Agent: curl/8.11.1',
    desc: '送ったソフトの名前と版。ブラウザならもっと長い文字列になる。',
  },
  {
    key: 'accept',
    name: 'Accept',
    text: 'Accept: */*',
    desc: '受け取れる形式。*/* は何でもよい。',
  },
]

const RESPONSE: Line[] = [
  {
    key: 'start',
    name: 'Status Line',
    text: 'HTTP/1.1 200 OK',
    desc: '版・状態コード・説明。200 は成功。404 なら見つからない、500 ならサーバー側の失敗。',
  },
  {
    key: 'ctype',
    name: 'Content-Type',
    text: 'Content-Type: text/html; charset=UTF-8',
    desc: '本文の形式と文字コード。ブラウザはこれを見て HTML として描くか、画像として表示するかを決める。',
  },
  {
    key: 'clen',
    name: 'Content-Length',
    text: `Content-Length: ${asciiBytes(BODY).length}`,
    desc: '本文のバイト数。受け手はこれで本文の終わりを知り、同じ接続で次のリクエストを続けられる。',
  },
]

const lineField = (l: Line): FieldSpec => {
  const bytes = asciiBytes(l.text + CRLF)
  return {
    key: l.key,
    name: l.name,
    bits: bytes.length * 8,
    value: bytesToBigInt(bytes),
    show: `${l.text} ␍␊`,
    desc: `${l.desc} 行末は CR LF (0x0D 0x0A)。`,
  }
}

const endField: FieldSpec = {
  key: 'end',
  name: '空行',
  bits: 16,
  value: bytesToBigInt(asciiBytes(CRLF)),
  show: '␍␊',
  desc: 'ヘッダの終わり。CR LF だけの行が来たら、そこから後ろが本文になる。',
}

const bodyField = (): FieldSpec => {
  const bytes = asciiBytes(BODY)
  return {
    key: 'body',
    name: 'Body',
    bits: bytes.length * 8,
    value: bytesToBigInt(bytes),
    show: BODY.split('\n').join('⏎'),
    desc: '本文。長さは Content-Length のとおり。大きいページは何個もの TCP セグメントに分かれて届き、受け手の TCP が順番に並べ直してからアプリに渡す。',
  }
}

export const httpFields = (dir: Direction): FieldSpec[] =>
  dir === 'request'
    ? [...REQUEST.map(lineField), endField]
    : [...RESPONSE.map(lineField), endField, bodyField()]

/** リクエスト全体の byte 数。応答の確認応答番号がこの分だけ進む */
export const HTTP_REQUEST_BYTES = httpFields('request').reduce(
  (s, f) => s + f.bits / 8,
  0
)
