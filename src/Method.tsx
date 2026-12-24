import type { ReactNode } from 'react'
import { METHOD_TITLE } from './core/methods'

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
    </details>
  )
}
