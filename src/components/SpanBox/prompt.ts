import { FORMAT_RULES, FORMAT_VERSION } from './format'

const REQUEST_PLACEHOLDER = '<ここに依頼を書く>'

/** 現在のレイアウトと形式の規則を添えた、外部 AI に渡すプロンプトを組み立てる */
export const buildAgentPrompt = (layoutText: string, request: string) =>
  [
    'あなたは SpanBox (グリッド上に矩形ブロックを並べるレイアウトツール) のレイアウトを編集します。',
    `次の形式 (spanbox v${FORMAT_VERSION}) で、編集後のレイアウト全体を出力してください。`,
    '',
    '## 形式',
    ...FORMAT_RULES.map((rule) => `- ${rule}`),
    '- 出力は ```spanbox のコードブロック 1 つだけ。説明文は不要',
    '',
    '## 現在のレイアウト',
    '```spanbox',
    layoutText,
    '```',
    '',
    '## 依頼',
    request.trim() === '' ? REQUEST_PLACEHOLDER : request.trim(),
  ].join('\n')

const FENCE_RE = /```(?:spanbox)?\n([\s\S]*?)```/

/** AI の返答を貼られたときにコードブロックの中身だけ取り出す (無ければそのまま) */
export const extractLayoutText = (reply: string) =>
  reply.match(FENCE_RE)?.[1]?.trimEnd() ?? reply
