import {
  Box,
  ButtonBase,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  alpha,
} from '@mui/material'
import { Fragment } from 'react'
import { clampStep } from './frame'
import { LAYER_COLOR, type Sample } from './parts'
import {
  GROUPS,
  PROTOCOLS,
  PROTOCOL_ORDER,
  type ProtocolGroup,
  type StackCells,
  effectiveIp,
} from './protocols'
import type { IpVersion, Protocol } from './types'

const GROUP_COLOR: Record<ProtocolGroup, string> = {
  udp: LAYER_COLOR.udp,
  tcp: LAYER_COLOR.tcp,
  ip: LAYER_COLOR.ip,
  eth: LAYER_COLOR.eth,
}

/** 表の行。下の層ほど下に置き、どのプロトコルも Ethernet の上に積む */
const ROWS: { key: keyof StackCells | 'eth'; label: string; color: string }[] =
  [
    { key: 'app', label: 'アプリ', color: LAYER_COLOR.ntp },
    { key: 'l4', label: 'TCP / UDP', color: LAYER_COLOR.udp },
    { key: 'icmp', label: 'ICMP', color: LAYER_COLOR.icmp },
    { key: 'ip', label: 'IP / ARP', color: LAYER_COLOR.ip },
    { key: 'eth', label: 'Ethernet', color: LAYER_COLOR.eth },
  ]
const HEAD_H = 26
const CELL_H = 22
const GAP = 3
const inGroup = (g: ProtocolGroup) =>
  PROTOCOL_ORDER.filter((p) => PROTOCOLS[p].group === g)

type PickerProps = { value: Protocol; onChange: (p: Protocol) => void }

const StackColumn = ({
  protocol,
  isSelected,
  onClick,
}: {
  protocol: Protocol
  isSelected: boolean
  onClick: () => void
}) => {
  const cells = PROTOCOLS[protocol].cells
  return (
    <ButtonBase
      aria-pressed={isSelected}
      onClick={onClick}
      sx={{
        minWidth: 62,
        flexShrink: 0,
        display: 'grid',
        gridTemplateRows: `${HEAD_H}px repeat(${ROWS.length}, ${CELL_H}px)`,
        gap: `${GAP}px`,
        p: '3px',
        border: 2,
        borderColor: isSelected ? 'primary.main' : 'transparent',
        borderRadius: 1.5,
        bgcolor: (t) =>
          isSelected ? alpha(t.palette.primary.main, 0.08) : 'transparent',
        '&:hover': {
          bgcolor: (t) =>
            alpha(t.palette.primary.main, isSelected ? 0.12 : 0.05),
        },
        '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' },
      }}
    >
      <Typography
        sx={{
          px: 0.5,
          whiteSpace: 'nowrap',
          fontSize: 12.5,
          fontWeight: isSelected ? 700 : 500,
          alignSelf: 'center',
        }}
      >
        {PROTOCOLS[protocol].label}
      </Typography>
      {ROWS.map((row) => {
        const text = row.key === 'eth' ? 'Eth' : cells[row.key]
        return (
          <Box
            key={row.key}
            sx={{
              borderRadius: 0.5,
              fontSize: 10.5,
              lineHeight: `${CELL_H}px`,
              textAlign: 'center',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              ...(text
                ? { bgcolor: row.color, color: '#fff', fontWeight: 700 }
                : { border: 1, borderStyle: 'dashed', borderColor: 'divider' }),
            }}
          >
            {text}
          </Box>
        )
      })}
    </ButtonBase>
  )
}

/** 列 = プロトコル、行 = 層。どの層を使うかの比較表そのものを押して選ぶ (幅のある画面用) */
const StackTable = ({ value, onChange }: PickerProps) => (
  <Box
    role="group"
    aria-label="プロトコル"
    sx={{
      display: { xs: 'none', md: 'flex' },
      gap: 1.5,
      overflowX: 'auto',
      pb: 0.5,
    }}
  >
    <Box
      sx={{
        flexShrink: 0,
        display: 'grid',
        gridTemplateRows: `18px ${HEAD_H}px repeat(${ROWS.length}, ${CELL_H}px)`,
        gap: `${GAP}px`,
        pt: '5px',
      }}
    >
      <span />
      <span />
      {ROWS.map((row) => (
        <Typography
          key={row.key}
          color="text.secondary"
          sx={{ fontSize: 11, lineHeight: `${CELL_H}px`, whiteSpace: 'nowrap' }}
        >
          {row.label}
        </Typography>
      ))}
    </Box>
    {GROUPS.map((g) => (
      <Box key={g.id} sx={{ flexShrink: 0 }}>
        <Typography
          color="text.secondary"
          sx={{
            fontSize: 11,
            height: 18,
            mb: '3px',
            pl: 0.75,
            ml: 0.5,
            borderLeft: 2,
            borderColor: GROUP_COLOR[g.id],
            whiteSpace: 'nowrap',
          }}
        >
          {g.label}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.25 }}>
          {inGroup(g.id).map((p) => (
            <StackColumn
              key={p}
              protocol={p}
              isSelected={p === value}
              onClick={() => onChange(p)}
            />
          ))}
        </Box>
      </Box>
    ))}
  </Box>
)

/** 狭い画面では表が入らないので、何の上に載るかで段を分けたボタンにする */
const GroupRows = ({ value, onChange }: PickerProps) => (
  <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1 }}>
    {GROUPS.map((g) => (
      <Box
        key={g.id}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '7.5em 1fr' },
          alignItems: 'center',
          gap: 0.5,
        }}
      >
        <Typography
          color="text.secondary"
          sx={{
            fontSize: 13,
            pl: 0.75,
            borderLeft: 3,
            borderColor: GROUP_COLOR[g.id],
          }}
        >
          {g.label}
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={PROTOCOLS[value].group === g.id ? value : null}
          onChange={(_, v: Protocol | null) => v && onChange(v)}
          sx={{ flexWrap: 'wrap' }}
        >
          {inGroup(g.id).map((p) => (
            <ToggleButton key={p} value={p} sx={{ px: 1.5 }}>
              {PROTOCOLS[p].label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
    ))}
  </Box>
)

export const ProtocolPicker = (props: PickerProps) => (
  <Box sx={{ mb: 2 }}>
    <StackTable {...props} />
    <GroupRows {...props} />
  </Box>
)

type StepProps = { sample: Sample; onChange: (s: Sample) => void }

const StepChip = ({
  no,
  label,
  isSelected,
  onClick,
}: {
  no: number
  label: string
  isSelected: boolean
  onClick: () => void
}) => (
  <ButtonBase
    aria-pressed={isSelected}
    onClick={onClick}
    sx={{
      gap: 0.75,
      pl: 0.5,
      pr: 1.25,
      py: 0.5,
      minHeight: 34,
      borderRadius: 999,
      border: 1,
      borderColor: isSelected ? 'primary.main' : 'divider',
      bgcolor: (t) =>
        isSelected ? alpha(t.palette.primary.main, 0.08) : 'background.paper',
      fontSize: 14,
      fontWeight: isSelected ? 700 : 400,
      whiteSpace: 'nowrap',
      '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.12) },
      '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' },
    }}
  >
    <Box
      component="span"
      sx={{
        width: 24,
        height: 24,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        fontSize: 12,
        fontWeight: 700,
        bgcolor: isSelected ? 'primary.main' : 'action.selected',
        color: isSelected ? 'primary.contrastText' : 'text.primary',
      }}
    >
      {no}
    </Box>
    {label}
  </ButtonBase>
)

/** 何通目かを番号付きの手順で選び、‹ › で 1 通ずつ進める。IP バージョンもここで切り替える */
export const StepSwitch = ({ sample, onChange }: StepProps) => {
  const meta = PROTOCOLS[sample.protocol]
  const step = clampStep(sample.protocol, sample.step)
  const go = (next: number) =>
    onChange({ ...sample, step: clampStep(sample.protocol, next) })
  const current = meta.steps[step]
  const [from, to] =
    current.from === 'client' ? meta.peers : [meta.peers[1], meta.peers[0]]
  const ipv = effectiveIp(sample.protocol, sample.ipVersion)
  const last = meta.steps.length - 1
  return (
    <Box sx={{ mb: 2 }}>
      <Box
        role="group"
        aria-label="何通目か"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 0.75,
        }}
      >
        <IconButton
          size="small"
          aria-label="前の 1 通"
          disabled={step === 0}
          onClick={() => go(step - 1)}
          sx={{ border: 1, borderColor: 'divider', width: 34, height: 34 }}
        >
          ‹
        </IconButton>
        {meta.steps.map((s, i) => (
          <Fragment key={s.label}>
            {i > 0 && (
              <Typography color="text.secondary" sx={{ fontSize: 12 }}>
                →
              </Typography>
            )}
            <StepChip
              no={i + 1}
              label={s.label}
              isSelected={i === step}
              onClick={() => go(i)}
            />
          </Fragment>
        ))}
        <IconButton
          size="small"
          aria-label="次の 1 通"
          disabled={step === last}
          onClick={() => go(step + 1)}
          sx={{ border: 1, borderColor: 'divider', width: 34, height: 34 }}
        >
          ›
        </IconButton>
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          mt: 1,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          {from} → {to}
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          aria-label="IP のバージョン"
          value={ipv}
          onChange={(_, v: IpVersion | null) =>
            v && onChange({ ...sample, ipVersion: v })
          }
          sx={{
            '& .MuiToggleButton-root': { px: 1.5, py: 0.25 },
            '& .MuiToggleButtonGroup-firstButton': {
              borderTopLeftRadius: 999,
              borderBottomLeftRadius: 999,
            },
            '& .MuiToggleButtonGroup-lastButton': {
              borderTopRightRadius: 999,
              borderBottomRightRadius: 999,
            },
          }}
        >
          {([4, 6] as const).map((v) => (
            <ToggleButton
              key={v}
              value={v}
              disabled={!meta.ipVersions.includes(v)}
            >
              IPv{v}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {meta.ipNote && (
          <Typography variant="caption" color="text.secondary">
            {meta.ipNote}
          </Typography>
        )}
      </Box>
    </Box>
  )
}
