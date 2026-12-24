import type { Insight as InsightData } from './core/insights'

export function Insight({ insight, testId }: { insight: InsightData | null; testId: string }) {
  if (!insight) return null
  return (
    <p className="insight" data-testid={testId}>
      {insight.headline}
      {insight.supportingText && <span className="insight-support">{insight.supportingText}</span>}
    </p>
  )
}
