import { useMemo, useState } from 'react'
import { DEFAULT_SORT, sortRows, spanText, type ConversationRow, type SortDirection, type SortKey } from './core/conversations'
import { CONVERSATIONS_TITLE, DETAIL_PLACEHOLDER, NO_CONVERSATIONS, SIZE_CAPTION, SPAN_CAPTION, START_CAPTION } from './core/copy'

const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })

function startText({ startDate, startTime }: ConversationRow) {
  const [year, month, day] = startDate.split('-').map(Number)
  return `${dateFormat.format(Date.UTC(year, month - 1, day))}, ${startTime}`
}

const COLUMNS: { key: SortKey; title: string; caption: string }[] = [
  { key: 'start', title: 'Start', caption: START_CAPTION },
  { key: 'size', title: 'Size', caption: SIZE_CAPTION },
  { key: 'span', title: 'Span', caption: SPAN_CAPTION },
]

const FIRST_DIRECTION: Record<SortKey, SortDirection> = { start: 'desc', size: 'desc', span: 'desc' }

export function ConversationList({ rows }: { rows: ConversationRow[] }) {
  const [sort, setSort] = useState(DEFAULT_SORT)
  const sorted = useMemo(() => sortRows(rows, sort.key, sort.direction), [rows, sort])
  const maxSize = useMemo(() => Math.max(1, ...rows.map((r) => r.size)), [rows])
  const maxSpan = useMemo(() => Math.max(1, ...rows.map((r) => r.spanMs)), [rows])

  const choose = (key: SortKey) =>
    setSort((now) => (now.key === key ? { key, direction: now.direction === 'desc' ? 'asc' : 'desc' } : { key, direction: FIRST_DIRECTION[key] }))

  return (
    <section className="conversations" aria-labelledby="conversations-title" data-testid="conversations">
      <h2 id="conversations-title">{CONVERSATIONS_TITLE}</h2>
      {rows.length === 0 ? (
        <p className="note">{NO_CONVERSATIONS}</p>
      ) : (
        <div className="conversations-split">
          <div className="conversations-scroll">
            <table className="conversation-table">
              <thead>
                <tr>
                  {COLUMNS.map(({ key, title, caption }) => {
                    const active = sort.key === key
                    return (
                      <th key={key} scope="col" aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className="sort" onClick={() => choose(key)}>
                          {title}
                          <span aria-hidden="true">{active ? (sort.direction === 'asc' ? ' \u2191' : ' \u2193') : ''}</span>
                        </button>
                        <span className="caption">{caption}</span>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <tr key={row.key}>
                    <td>{startText(row)}</td>
                    <td>
                      <span className="bar-value">{row.size}</span>
                      <span className="bar" aria-hidden="true">
                        <span style={{ width: `${(row.size / maxSize) * 100}%` }} />
                      </span>
                    </td>
                    <td>
                      <span className="bar-value">{spanText(row.spanMs)}</span>
                      <span className="bar" aria-hidden="true">
                        <span style={{ width: `${(row.spanMs / maxSpan) * 100}%` }} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="conversation-detail" data-testid="conversation-detail">
            <p className="note">{DETAIL_PLACEHOLDER}</p>
          </div>
        </div>
      )}
    </section>
  )
}
