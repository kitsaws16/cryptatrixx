import type { ReactNode } from 'react'

interface MetricCardProps {
  label: string
  value: string
  detail: string
  icon: ReactNode
  tone?: 'teal' | 'gold' | 'blue'
}

function MetricCard({ label, value, detail, icon, tone = 'teal' }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-card-top">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon metric-icon-${tone}`} aria-hidden="true">{icon}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-detail">{detail}</span>
    </article>
  )
}

export default MetricCard