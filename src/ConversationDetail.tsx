import type { Ref } from 'react'
import type { Category, ConversationDetail as Detail } from './core/detail'
import { spanText } from './core/conversations'
import {
  CATEGORIES_FACT,
  DETAIL_CLOSE,
  DETAIL_FACTS_TITLE,
  DETAIL_LOADING,
  DETAIL_TIMELINE_TITLE,
  formatCount,
  GAP_FACT,
  messageCountText,
  NO_GAP,
  SIZE_FACT,
  SPAN_FACT,
} from './core/copy'
import { dayText } from './dates'

const ICONS: Record<Category, string> = {
  Text: 'M4 5h16v11H9l-5 4z',
  Albums: 'M3 7h13v13H3zM8 3h13v13',
  'Photos and video': 'M3 6h18v13H3zM10 9.5v6l5-3z',
  Location: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  Other: 'M5 12h.01M12 12h.01M19 12h.01',
}

function CategoryIcon({ category }: { category: Category }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[category]} />
    </svg>
  )
}

type Props = {
  detail: Detail | null
  heading: Ref<HTMLHeadingElement>
  onClose: () => void
}

export function ConversationDetail({ detail, heading, onClose }: Props) {
  if (!detail) {
    return (
      <p role="status" className="note">
        {DETAIL_LOADING}
      </p>
    )
  }
  const first = detail.messages[0]
  return (
    <>
      <h3 ref={heading} tabIndex={-1}>
        {dayText(first.date)}, {first.time}
      </h3>
      <button type="button" className="choice quiet" onClick={onClose}>
        {DETAIL_CLOSE}
      </button>
      <h4>{DETAIL_FACTS_TITLE}</h4>
      <dl className="facts">
        <dt>{SIZE_FACT}</dt>
        <dd>{messageCountText(detail.size)}</dd>
        <dt>{SPAN_FACT}</dt>
        <dd>{spanText(detail.spanMs)}</dd>
        <dt>{GAP_FACT}</dt>
        <dd>{detail.longestGapMs === null ? NO_GAP : spanText(detail.longestGapMs)}</dd>
        <dt>{CATEGORIES_FACT}</dt>
        <dd>
          <ul>
            {detail.categories.map(({ category, count }) => (
              <li key={category}>
                <CategoryIcon category={category} /> {category}: {formatCount(count)}
              </li>
            ))}
          </ul>
        </dd>
      </dl>
      <h4>{DETAIL_TIMELINE_TITLE}</h4>
      <div className="scroll bounded detail-scroll" tabIndex={0} role="region" aria-label="Scrollable message timeline">
        <ol className="message-timeline">
          {detail.messages.map((message, i) => (
            <li key={i}>
              <CategoryIcon category={message.category} />
              <span className="what">{message.category}</span>
              <span className="when">
                {dayText(message.date)}, {message.time}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}
