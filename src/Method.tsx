import { METHOD_TITLE } from './core/methods'

export function Method({ lines, title = METHOD_TITLE }: { lines: string[]; title?: string }) {
  return (
    <details className="method">
      <summary>{title}</summary>
      {lines.map((line) => (
        <p key={line}>
          {line}
        </p>
      ))}
    </details>
  )
}
