import { Collapse } from '@mui/material'
import {
  faChevronDown,
  faChevronUp,
  faCircleInfo,
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { type ReactNode, useState } from 'react'
import styled from 'styled-components'

const Toggle = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: #607d8b;
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
  &:hover {
    color: #0d47a1;
    background: #e3f2fd;
  }
  &:focus-visible {
    outline: 2px solid #1976d2;
    outline-offset: 1px;
  }
`

const Body = styled.div`
  margin: 4px 0 8px;
  padding: 8px 12px;
  border-left: 3px solid #bbdefb;
  background: #f8fbff;
  border-radius: 0 6px 6px 0;
  color: #546e7a;
  font-size: 12.5px;
  line-height: 1.65;
`

export const HelpNote = ({
  label = '解説',
  children,
}: {
  label?: string
  children: ReactNode
}) => {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <Toggle
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <FontAwesomeIcon icon={faCircleInfo} style={{ fontSize: 11.5 }} />
        {label}
        <FontAwesomeIcon
          icon={open ? faChevronUp : faChevronDown}
          style={{ fontSize: 9.5 }}
        />
      </Toggle>
      <Collapse in={open} mountOnEnter unmountOnExit>
        <Body>{children}</Body>
      </Collapse>
    </div>
  )
}
