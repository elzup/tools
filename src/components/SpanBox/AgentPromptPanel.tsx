import { useState } from 'react'
import { FaCopy } from 'react-icons/fa'
import styled from 'styled-components'
import { useLocalStorage } from '../../utils/useLocalStorage'
import { buildAgentPrompt } from './prompt'

type Props = {
  layoutText: string
  /** 返答を貼り付けるために TEXT パネルへ切り替える */
  onOpenText: () => void
}

// コピー完了表示を出しておく時間。短すぎると押したか分からない
const COPIED_FEEDBACK_MS = 1500

/** 形式の規則と現在のレイアウトを含むプロンプトを組み立てて、外部 AI に渡せるようにする */
export const AgentPromptPanel = ({ layoutText, onOpenText }: Props) => {
  const [request, setRequest] = useLocalStorage('spanbox:aiRequest', '')
  const [copied, setCopied] = useState(false)
  const prompt = buildAgentPrompt(layoutText, request)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS)
    } catch (error) {
      console.error('spanbox: prompt copy failed', error)
    }
  }

  return (
    <>
      <Caption>依頼</Caption>
      <RequestInput
        value={request}
        onChange={(event) => setRequest(event.target.value)}
        placeholder="例: スマホ向けに @bp sm 16x60 を追加して縦積みにして"
        rows={3}
      />
      <Actions>
        <ActionButton type="button" onClick={copy}>
          <FaCopy />
          {copied ? 'Copied' : 'プロンプトをコピー'}
        </ActionButton>
        <ActionButton type="button" onClick={onOpenText}>
          返答を TEXT に貼る
        </ActionButton>
      </Actions>
      <Caption>プレビュー</Caption>
      <Preview value={prompt} readOnly spellCheck={false} />
    </>
  )
}

const Caption = styled.span`
  color: #566174;
  font-size: 0.72rem;
  font-weight: 700;
`

const RequestInput = styled.textarea`
  box-sizing: border-box;
  width: 100%;
  border: 1px solid #c7d0dd;
  border-radius: 6px;
  padding: 6px 8px;
  font-size: 0.8rem;
  resize: vertical;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`

const ActionButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid #c7d0dd;
  border-radius: 6px;
  background: #ffffff;
  color: #202631;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    background: #f0f4fa;
  }
`

const Preview = styled.textarea`
  box-sizing: border-box;
  width: 100%;
  flex: 1;
  min-height: 0;
  border: 1px solid #c7d0dd;
  border-radius: 6px;
  padding: 8px 10px;
  background: #f6f8fb;
  color: #202631;
  font-family: 'SF Mono', Monaco, 'Cascadia Code', monospace;
  font-size: 0.72rem;
  line-height: 1.5;
  resize: none;
`
