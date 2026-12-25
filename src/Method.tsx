import type { ReactNode } from 'react'
import { METHOD_TITLE, METHODS_HASH, METHODS_LINK } from './core/methods'

export function Method({ lines, title = METHOD_TITLE, children }: { lines: string[]; title?: string; children?: ReactNode }) {
  return (
    <details className="method">
      <summary>{title}</summary>
      {children}
      {lines.map((line) => (
        <p key={line}>
          {line}
        </p>
      ))}
      <p>
        <a href={METHODS_HASH}>{METHODS_LINK}</a>
      </p>
    </details>
  )
}
