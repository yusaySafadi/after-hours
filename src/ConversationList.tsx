import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import { useProgressive } from './progressive'
import { usePhone } from './usePhone'
import { ConversationDetail, type Reveal } from './ConversationDetail'
import type { ConversationDetail as Detail } from './core/detail'
import { DEFAULT_SORT, rowsInHour, sortRows, spanText, type ConversationRow, type SortDirection, type SortKey } from './core/conversations'
import { WEEKDAYS, type WeekCell } from './core/heatmap'
import { shortDate } from './dates'
import { listInsight, scopedListInsight } from './core/insights'
import { hourMethod, INSIGHT_METHOD, LIST_METHOD } from './core/methods'
import { Insight } from './Insight'
import { Method } from './Method'
import {
  CONVERSATIONS_TITLE,
  formatCount,
  DETAIL_PLACEHOLDER,
  hourNone,
  HOUR_NAME,
  HOUR_TITLE,
  listSummaryText,
  NO_CONVERSATIONS,
  SHOW_ALL,
  SIZE_NAME,
  SPAN_NAME,
  START_NAME,
  weekCellName,
  weekCellRange,
} from './core/copy'

type Column = { key: SortKey; title: string; name: string }

const COLUMNS: Column[] = [
  { key: 'start', title: 'Start', name: START_NAME },
  { key: 'size', title: 'Size', name: SIZE_NAME },
  { key: 'span', title: 'Span', name: SPAN_NAME },
]

const HOUR_COLUMN: Column = { key: 'hour', title: HOUR_TITLE, name: HOUR_NAME }

const FIRST_DIRECTION: Record<SortKey, SortDirection> = { start: 'desc', size: 'desc', span: 'desc', hour: 'desc' }

const ROW_CHUNK = 150

type RowProps = { row: ConversationRow; index: number; selected: boolean; filtered: boolean; maxSize: number; maxSpan: number; maxHour: number }

const Row = memo(function Row({ row, index, selected, filtered, maxSize, maxSpan, maxHour }: RowProps) {
  return (
    <tr aria-rowindex={index + 2} className={selected ? 'selected' : undefined}>
      <td>
        <button type="button" className="open" data-open={row.key} aria-current={selected ? 'true' : undefined}>
          <span className="start-date">{shortDate(row.startDate)}</span> <span className="start-sep">·</span> <span className="start-time">{row.startTime}</span>
        </button>
      </td>
      <td className="num">
        <span className="bar-value">{formatCount(row.size)}</span>
        <span className="bar" aria-hidden="true">
          <span style={{ width: `${(row.size / maxSize) * 100}%` }} />
        </span>
      </td>
      <td className="num">
        <span className="bar-value">{spanText(row.spanMs)}</span>
        <span className="bar" aria-hidden="true">
          <span style={{ width: `${(row.spanMs / maxSpan) * 100}%` }} />
        </span>
      </td>
      {filtered && (
        <td className="num">
          <span className="bar-value">{formatCount(row.inHour ?? 0)}</span>
          <span className="bar" aria-hidden="true">
            <span style={{ width: `${((row.inHour ?? 0) / maxHour) * 100}%` }} />
          </span>
        </td>
      )}
    </tr>
  )
})

type Props = {
  rows: ConversationRow[]
  cell: WeekCell | null
  counts: Record<number, number> | null
  title: RefObject<HTMLHeadingElement | null>
  onShowAll: () => void
  opened: number | null
  detail: Detail | null
  reveal: Reveal
  onOpen: (key: number) => void
  onClose: () => void
}

export function ConversationList({ rows: all, cell, counts, title, onShowAll, opened, detail, reveal, onOpen, onClose }: Props) {
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)

  useEffect(() => {
    if (moveFocus.current && detail) {
      moveFocus.current = false
      detailHeading.current?.focus()
    }
  }, [detail])

  const open = (key: number) => {
    moveFocus.current = true
    onOpen(key)
  }

  const phone = usePhone()
  const phoneRef = useRef(phone)
  phoneRef.current = phone
  const closing = useRef<number | null>(null)

  // Closing can also come from the browser's back button, so focus returns here instead of in the click handler.
  useEffect(() => {
    if (opened !== null) {
      closing.current = opened
      moveFocus.current = true
      return
    }
    if (closing.current === null) return
    const row = document.querySelector<HTMLElement>(`[data-open="${closing.current}"]`)
    closing.current = null
    if (row) row.focus({ preventScroll: phoneRef.current })
    else title.current?.focus()
  }, [opened, title])

  const close = () => {
    moveFocus.current = false
    onClose()
  }

  const [chosen, setSort] = useState(DEFAULT_SORT)
  const filtered = cell !== null && counts !== null
  const rows = useMemo(() => (counts ? rowsInHour(all, counts) : all), [all, counts])
  const insight = useMemo(() => (cell ? (counts ? scopedListInsight(rows) : null) : listInsight(rows)), [cell, counts, rows])
  const columns = filtered ? [...COLUMNS, HOUR_COLUMN] : COLUMNS
  const sort = chosen.key === 'hour' && !filtered ? DEFAULT_SORT : chosen
  const sorted = useMemo(() => sortRows(rows, sort.key, sort.direction), [rows, sort])
  const maxSize = useMemo(() => rows.reduce((max, r) => Math.max(max, r.size), 1), [rows])
  const maxSpan = useMemo(() => rows.reduce((max, r) => Math.max(max, r.spanMs), 1), [rows])
  const maxHour = useMemo(() => rows.reduce((max, r) => Math.max(max, r.inHour ?? 0), 1), [rows])

  const { shown, generation } = useProgressive(sorted, ROW_CHUNK, `${sort.key}:${sort.direction}:${filtered ? `${cell.row}-${cell.hour}` : ''}`)

  // An open explanation takes the first Escape itself.
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || opened === null || document.querySelector(':popover-open')) return
    close()
  }

  const openClicked = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-open]')
    if (button) open(Number(button.dataset.open))
  }

  const choose = (key: SortKey) =>
    setSort(() => (sort.key === key ? { key, direction: sort.direction === 'desc' ? 'asc' : 'desc' } : { key, direction: FIRST_DIRECTION[key] }))

  const name = cell ? weekCellName(WEEKDAYS[cell.row], cell.hour) : ''
  const range = cell ? weekCellRange(WEEKDAYS[cell.row], cell.hour) : ''
  const messagesSent = useMemo(() => all.reduce((sum, row) => sum + row.size, 0), [all])

  return (
    <section className="conversations" aria-labelledby="conversations-title" data-testid="conversations" onKeyDown={escape}>
      <h2 id="conversations-title" ref={title} tabIndex={-1}>
        {CONVERSATIONS_TITLE}
      </h2>
      {cell && (
        <div className="filter" data-testid="hour-filter">
          <span className="filter-name">{range}</span>
          <button type="button" className="choice link" onClick={onShowAll}>
            {SHOW_ALL}
          </button>
          <span role="status" className="note">
            {counts && rows.length === 0 && hourNone(name)}
          </span>
        </div>
      )}
      {!cell && all.length > 0 && (
        <p className="list-summary" data-testid="list-summary">
          {listSummaryText(all.length, messagesSent)}
        </p>
      )}
      <div aria-live="polite">
        <Insight insight={insight} testId="insight-list" />
      </div>
      <Method lines={[...LIST_METHOD, ...(cell ? hourMethod(name) : []), ...(insight ? INSIGHT_METHOD[insight.methodId] : [])]} />
      <div className="conversations-split">
        {rows.length === 0 ? (
          <p className="note">{filtered ? hourNone(name) : NO_CONVERSATIONS}</p>
        ) : (
          <div className="scroll bounded" tabIndex={0} role="region" aria-label="Scrollable conversation list">
            <table className="conversation-table" aria-rowcount={sorted.length + 1} onClick={openClicked}>
              <thead>
                <tr>
                  {columns.map(({ key, title: heading, name: full }) => {
                    const active = sort.key === key
                    return (
                      <th key={key} scope="col" className={key === 'start' ? undefined : 'num'} aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className="sort" aria-label={`${heading} (${full})`} onClick={() => choose(key)}>
                          {heading}
                          <span aria-hidden="true">{active ? (sort.direction === 'asc' ? ' \u2191' : ' \u2193') : ''}</span>
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody key={generation}>
                {sorted.slice(0, shown).map((row, i) => (
                  <Row key={row.key} row={row} index={i} selected={row.key === opened} filtered={filtered} maxSize={maxSize} maxSpan={maxSpan} maxHour={maxHour} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(rows.length > 0 || opened !== null) && (
          <div className={opened === null ? 'conversation-detail' : 'conversation-detail has-detail'} data-testid="conversation-detail">
            <div className="fade" key={opened ?? 'none'}>
              {opened === null ? <p className="note">{DETAIL_PLACEHOLDER}</p> : <ConversationDetail detail={detail} heading={detailHeading} reveal={reveal} onClose={close} phone={phone} />}
            </div>

          </div>
        )}
      </div>
    </section>
  )
}
