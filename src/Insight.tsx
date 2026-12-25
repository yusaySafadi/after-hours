import type { Insight as InsightData } from './core/insights'
import { Formula } from './Formula'

export function Insight({ insight, testId, formula }: { insight: InsightData | null; testId: string; formula?: { label: string; text: string } | null }) {
  if (!insight) return null
  const text = (
    <p className="insight" data-testid={testId}>
      {insight.headline}
      {insight.supportingText && <span className="insight-support">{insight.supportingText}</span>}
    </p>
  )
  if (!formula) return text
  return (
    <div className="insight-row">
      {text}
      <Formula label={formula.label}>{formula.text}</Formula>
    </div>
  )
}
