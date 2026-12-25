import { forwardRef, type MouseEvent } from 'react'
import { BACK_TO_APP } from './core/methods'
import {
  GUIDE_CHECKED,
  GUIDE_LEDE,
  GUIDE_NEW_TAB,
  GUIDE_NOT_AFFILIATED,
  GUIDE_OPEN_NOTE,
  GUIDE_OPEN_STEPS,
  GUIDE_OPEN_TITLE,
  GUIDE_PLATFORMS,
  GUIDE_SOURCE_LABEL,
  GUIDE_STEPS,
  GUIDE_TITLE,
  GUIDE_WEB_STEP,
  GUIDE_WEB_TITLE,
} from './core/copy'

type Step = { text: string; source: { name: string; url: string } }

function Source({ source }: { source: Step['source'] }) {
  return (
    <span className="guide-source">
      {GUIDE_SOURCE_LABEL}:{' '}
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        {source.name}
      </a>{' '}
      {GUIDE_NEW_TAB}
    </span>
  )
}

export const GuidePage = forwardRef<HTMLHeadingElement, { onBack: (event: MouseEvent<HTMLAnchorElement>) => void }>(function GuidePage({ onBack }, heading) {
  return (
    <section aria-labelledby="guide-title" className="methods guide">
      <p>
        <a href="#home" onClick={onBack}>
          {BACK_TO_APP}
        </a>
      </p>
      <h1 id="guide-title" ref={heading} tabIndex={-1}>
        {GUIDE_TITLE}
      </h1>
      <p className="lede">{GUIDE_LEDE}</p>
      <p className="note">
        {GUIDE_CHECKED}. {GUIDE_NOT_AFFILIATED}
      </p>
      <p className="note">{GUIDE_PLATFORMS}</p>

      <ol>
        {GUIDE_STEPS.map((step) => (
          <li key={step.text} data-testid="guide-step">
            {step.text}
            <Source source={step.source} />
          </li>
        ))}
      </ol>

      <h2>{GUIDE_WEB_TITLE}</h2>
      <p data-testid="guide-step">
        {GUIDE_WEB_STEP.text}
        <Source source={GUIDE_WEB_STEP.source} />
      </p>

      <section aria-labelledby="guide-open" data-testid="guide-open-here">
        <h2 id="guide-open">{GUIDE_OPEN_TITLE}</h2>
        <ol>
          {GUIDE_OPEN_STEPS.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
        <p className="note">{GUIDE_OPEN_NOTE}</p>
      </section>
    </section>
  )
})
