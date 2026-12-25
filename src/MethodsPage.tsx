import { forwardRef, type MouseEvent } from 'react'
import { GUIDE_HASH, GUIDE_LINK } from './core/copy'
import { wordsUsed } from './core/glossary'
import { BACK_TO_APP, METHODS_PAGE_LEDE, METHODS_PAGE_TITLE, methodsSections, WORDS_TITLE } from './core/methods'

export const MethodsPage = forwardRef<HTMLHeadingElement, { onBack: (event: MouseEvent<HTMLAnchorElement>) => void }>(function MethodsPage({ onBack }, heading) {
  const words = wordsUsed()
  return (
    <section aria-labelledby="methods-title" className="methods">
      <p>
        <a href="#home" onClick={onBack}>
          {BACK_TO_APP}
        </a>
      </p>
      <h1 id="methods-title" ref={heading} tabIndex={-1}>
        {METHODS_PAGE_TITLE}
      </h1>
      <p className="lede">{METHODS_PAGE_LEDE}</p>
      <p>
        <a href={GUIDE_HASH}>{GUIDE_LINK}</a>
      </p>

      {methodsSections().map(({ id, title, lines }) => (
        <section key={id} aria-labelledby={`methods-${id}`} data-testid="methods-section">
          <h2 id={`methods-${id}`}>{title}</h2>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      ))}

      <section aria-labelledby="methods-words">
        <h2 id="methods-words">{WORDS_TITLE}</h2>
        <dl>
          {words.map(({ term, definition }) => (
            <div key={term} data-testid="methods-term">
              <dt>{term}</dt>
              <dd>{definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </section>
  )
})
