import { useEffect, useLayoutEffect, useRef, type Ref } from 'react'
import { usePhone } from './usePhone'
import { problemText, type Analysis, type WeekCell } from './core/analyze'
import { ConversationList } from './ConversationList'
import type { Reveal } from './ConversationDetail'
import { DUPLICATE_RULE, formatCount, RESULT_DEMO_TITLE, RESULT_TITLE } from './core/copy'
import { totalFormula } from './core/formulas'
import { Formula } from './Formula'
import { TOTAL_METHOD } from './core/methods'
import { Method } from './Method'
import type { ConversationDetail } from './core/detail'
import { Coverage } from './Coverage'
import { dayText } from './dates'
import { Heatmap } from './Heatmap'
import { TimeZonePicker } from './TimeZonePicker'
import { Timeline } from './Timeline'

type Props = {
  hidden: boolean
  heading: Ref<HTMLHeadingElement>
  result: Analysis
  demo: boolean
  focusWeek: string | null
  timeZone: string
  onZone: (timeZone: string) => void
  cell: WeekCell | null
  onCell: (cell: WeekCell | null) => void
  opened: number | null
  detail: ConversationDetail | null
  reveal: Reveal
  onOpen: (key: number) => void
  onClose: () => void
  onClear: () => void
}

export function Result({ hidden: away, heading, result, demo, focusWeek, timeZone, onZone, cell, onCell, opened, detail, reveal, onOpen, onClose, onClear }: Props) {
  const listTitle = useRef<HTMLHeadingElement>(null)
  const phone = usePhone()
  const onDetail = phone && opened !== null
  const listScroll = useRef<number | null>(null)

  useEffect(() => {
    if (phone && cell) onCell(null)
  }, [phone, cell, onCell])

  // Hiding the list shortens the page and the browser clamps scrollY, so the position is kept from scroll events while the list shows. A conversation can also open from browser history, not only from a click.
  const hidden = useRef(false)
  hidden.current = onDetail
  // Another page owns the window scroll while this view is hidden, and it restores this view's position itself on the way back.
  const awayRef = useRef(away)
  awayRef.current = away
  useEffect(() => {
    const keep = () => {
      if (!hidden.current && !awayRef.current) listScroll.current = window.scrollY
    }
    addEventListener('scroll', keep, { passive: true })
    return () => removeEventListener('scroll', keep)
  }, [])

  useLayoutEffect(() => {
    if (awayRef.current) return
    if (onDetail) window.scrollTo(0, 0)
    else if (listScroll.current !== null) window.scrollTo(0, listScroll.current)
  }, [onDetail])

  const pick = (next: WeekCell) => {
    onCell(next)
    listTitle.current?.focus()
  }

  const showAll = () => {
    const back = cell && document.querySelector<HTMLElement>(`[data-cell="${cell.row}-${cell.hour}"]`)
    onCell(null)
    if (back) back.focus()
    else document.getElementById('week-title')?.focus()
  }

  return (
    <section aria-labelledby="title" className={onDetail ? 'on-detail' : undefined} hidden={away}>
      <h1 id="title" ref={heading} tabIndex={-1} className="sr-only">
        {demo ? RESULT_DEMO_TITLE : RESULT_TITLE}
      </h1>
      <p className="number" data-testid="total">{formatCount(result.totalMessages)}</p>
      <p className="lede">
        messages sent{rangeText(result)}
        <Formula label="the total">{totalFormula(result.totalMessages, result.conversationCount)}</Formula>
      </p>
      <p className="note">
        Counted from the chat report, in {formatCount(result.conversationCount)} conversations. {DUPLICATE_RULE}
      </p>
      <Method lines={TOTAL_METHOD} />
      {result.unknownTypeCount > 0 && (
        <p className="note">
          {formatCount(result.unknownTypeCount)} of them have no message type in the export. They are counted as unknown type.
        </p>
      )}
      {result.problems.length > 0 && (
        <div className="problems">
          <h2>Skipped while reading</h2>
          <ul>
            {result.problems.map((problem) => (
              <li key={`${problem.report}-${problem.reason}`}>{problemText(problem)}</li>
            ))}
          </ul>
        </div>
      )}
      <TimeZonePicker timeZone={timeZone} onChange={onZone} />
      <Heatmap week={result.week} timeZone={result.timeZone} active={cell} onPick={pick} />
      <Timeline timeline={result.timeline} focusWeek={focusWeek} />
      <ConversationList rows={result.conversations} cell={cell ? result.hourCell : null} counts={cell ? result.hourCounts : null} title={listTitle} onShowAll={showAll} opened={opened} detail={detail} reveal={reveal} onOpen={onOpen} onClose={onClose} />

      <Coverage result={result} />
      <button type="button" className="choice quiet" onClick={onClear}>
        Clear and close
      </button>
    </section>
  )
}

function rangeText({ firstDate, lastDate }: Analysis) {
  if (firstDate === null || lastDate === null) return ''
  return ` between ${dayText(firstDate)} and ${dayText(lastDate)}`
}
