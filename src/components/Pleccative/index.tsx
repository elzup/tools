import { Typography } from '@mui/material'
import { useRef, useState } from 'react'
import styled from 'styled-components'
import type { SpaceFilter } from '../../lib/pleccative/space4pow7'
import type { Grid, TableSize } from '../../lib/pleccative/types'
import { EditorSection } from './EditorSection'
import { FlowSection } from './FlowSection'
import { ShareView } from './ShareView'
import { type SpaceFilterRequest, SpaceExplorer } from './SpaceExplorer'
import { SummarySection } from './SummarySection'
import { usePleccativeEditor } from './usePleccativeEditor'

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 32px;
  padding-bottom: 40px;
`

const Section = styled.section`
  scroll-margin-top: 24px;
`

const PleccativeTool = () => {
  const editor = usePleccativeEditor()
  const editorRef = useRef<HTMLElement>(null)
  const explorerRef = useRef<HTMLElement>(null)
  const [filterRequest, setFilterRequest] = useState<SpaceFilterRequest | null>(
    null
  )
  const [shareOpen, setShareOpen] = useState(false)
  const openShare = () => setShareOpen(true)

  const loadIntoEditor = (grid: Grid, size: TableSize) => {
    editor.loadTable(grid, size)
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const applyFilterFromFlow = (filter: SpaceFilter) => {
    setFilterRequest({ filter, nonce: Date.now() })
    explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <Wrap>
      <Section>
        <Typography variant="h6">1. 代表パターンとこれまでの分類</Typography>
        <SummarySection onLoad={loadIntoEditor} onOpenShare={openShare} />
      </Section>

      <Section ref={editorRef}>
        <Typography variant="h6" gutterBottom>
          2. 掛け算表エディタと機械評価
        </Typography>
        <EditorSection editor={editor} onOpenShare={openShare} />
      </Section>

      <Section>
        <Typography variant="h6" gutterBottom>
          3. 構造の分類ツリーと表の編集による変化
        </Typography>
        <FlowSection editor={editor} onApplyFilter={applyFilterFromFlow} />
      </Section>

      <Section ref={explorerRef}>
        <Typography variant="h6" gutterBottom>
          4. 4^7 = 16,384 パターンの全数評価
        </Typography>
        <SpaceExplorer onLoad={loadIntoEditor} filterRequest={filterRequest} />
      </Section>

      <ShareView
        open={shareOpen}
        savedTables={editor.savedTables}
        onClose={() => setShareOpen(false)}
      />
    </Wrap>
  )
}

export default PleccativeTool
