import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  alpha,
} from '@mui/material'
import type { ReactNode } from 'react'
import type { IpVersion, LayerId, Protocol } from './types'

export const LAYER_COLOR: Record<LayerId | 'phy', string> = {
  phy: '#8a8a8a',
  eth: '#3f7cac',
  arp: '#3d9a62',
  ip: '#3d9a62',
  icmp: '#2b8a9a',
  udp: '#cc7a1f',
  tcp: '#cc7a1f',
  ntp: '#9156a6',
  dns: '#9156a6',
  dhcp: '#9156a6',
  http: '#9156a6',
  tls: '#9156a6',
  vxlan: '#9156a6',
  'in-eth': '#3f7cac',
  'in-ip': '#3d9a62',
  'in-icmp': '#2b8a9a',
  'q-ip': '#3d9a62',
  'q-icmp': '#2b8a9a',
  pad: '#8a8a8a',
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

export type Sample = {
  protocol: Protocol
  /** 何通目か (0 始まり) */
  step: number
  /** 選んだ IP バージョン。選べないプロトコルでは表示側で読み替える */
  ipVersion: IpVersion
}
