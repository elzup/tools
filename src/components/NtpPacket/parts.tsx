import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  alpha,
} from '@mui/material'
import type { ReactNode } from 'react'
import type { Direction, IpVersion, LayerId } from './types'

export const LAYER_COLOR: Record<LayerId | 'phy', string> = {
  phy: '#8a8a8a',
  eth: '#3f7cac',
  ip: '#3d9a62',
  udp: '#cc7a1f',
  ntp: '#9156a6',
}

export type Emphasis = 'none' | 'hover' | 'selected'

/** 文字色はテーマのまま、背景の濃さだけで状態を表す (どの状態でも文字が読める) */
export const fieldSx = (color: string, emphasis: Emphasis, base = 0.12) => ({
  backgroundColor: alpha(
    color,
    base + (emphasis === 'selected' ? 0.3 : emphasis === 'hover' ? 0.14 : 0)
  ),
  outline: emphasis === 'selected' ? `2px solid ${color}` : 'none',
  outlineOffset: -2,
  cursor: 'pointer',
})

export const emphasisOf = (
  id: string,
  selectedId: string | null,
  hoverId: string | null
): Emphasis =>
  id === selectedId ? 'selected' : id === hoverId ? 'hover' : 'none'

export type Selection = {
  selectedId: string | null
  hoverId: string | null
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
}

export const Section = ({
  no,
  title,
  lead,
  children,
}: {
  no?: string
  title: string
  lead?: ReactNode
  children: ReactNode
}) => (
  <Box component="section" sx={{ mb: 5 }}>
    <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
      {no && (
        <Typography
          component="span"
          color="primary"
          sx={{ mr: 1, fontFamily: 'monospace', fontWeight: 700 }}
        >
          {no}
        </Typography>
      )}
      {title}
    </Typography>
    {lead && (
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {lead}
      </Typography>
    )}
    {children}
  </Box>
)

export const DocTable = ({
  head,
  rows,
}: {
  head: string[]
  rows: ReactNode[][]
}) => (
  <TableContainer component={Paper} variant="outlined">
    <Table size="small">
      <TableHead>
        <TableRow>
          {head.map((cell) => (
            <TableCell key={cell}>
              <Typography variant="body2" fontWeight={700}>
                {cell}
              </Typography>
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row, r) => (
          <TableRow key={r}>
            {row.map((cell, i) => (
              <TableCell key={i} sx={{ whiteSpace: 'normal' }}>
                <Typography variant="body2" fontWeight={i === 0 ? 700 : 400}>
                  {cell}
                </Typography>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
)

export const SampleSwitch = ({
  direction,
  ipVersion,
  onDirection,
  onIpVersion,
}: {
  direction: Direction
  ipVersion: IpVersion
  onDirection: (d: Direction) => void
  onIpVersion: (v: IpVersion) => void
}) => (
  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
    <ToggleButtonGroup
      size="small"
      exclusive
      value={direction}
      onChange={(_, v: Direction | null) => v && onDirection(v)}
    >
      <ToggleButton value="request">リクエスト (client → server)</ToggleButton>
      <ToggleButton value="response">レスポンス (server → client)</ToggleButton>
    </ToggleButtonGroup>
    <ToggleButtonGroup
      size="small"
      exclusive
      value={ipVersion}
      onChange={(_, v: IpVersion | null) => v && onIpVersion(v)}
    >
      <ToggleButton value={4}>IPv4</ToggleButton>
      <ToggleButton value={6}>IPv6</ToggleButton>
    </ToggleButtonGroup>
  </Box>
)
