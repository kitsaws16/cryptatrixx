import { Activity, ArrowUpRight, Clock3, Users } from 'lucide-react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'

const placeholderParticipants = [
  { name: 'Participant Name', className: 'Class —', progress: '—', points: '—', status: 'Pending' },
  { name: 'Participant Name', className: 'Class —', progress: '—', points: '—', status: 'Pending' },
  { name: 'Participant Name', className: 'Class —', progress: '—', points: '—', status: 'Pending' },
]

function ModeratorDashboardPage() {
  return (
    <div className="content-stack">
      <PageHeading eyebrow="Moderator workspace" title="Competition overview" description="A live snapshot of participation and progress." action={<StatusBadge tone="neutral">Status pending</StatusBadge>} />
      <section className="metric-grid" aria-label="Competition summary">
        <MetricCard label="Participants" value="—" detail="Registered students" icon={<Users size={18} />} tone="teal" />
        <MetricCard label="Currently active" value="—" detail="Active in the last hour" icon={<Activity size={18} />} tone="blue" />
        <MetricCard label="Levels" value="—" detail="Progressive challenges" icon={<Clock3 size={18} />} tone="gold" />
      </section>
      <section className="moderator-dashboard-grid">
        <div className="section-block participant-section" id="participants">
          <div className="section-heading-row"><div><p className="eyebrow">Recent activity</p><h2>Participant progress</h2></div><a className="text-link" href="/mod/leaderboard">View leaderboard <ArrowUpRight size={15} /></a></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th scope="col">Participant</th><th scope="col">Progress</th><th scope="col">Points</th><th scope="col">Status</th></tr></thead><tbody>
            {placeholderParticipants.map((participant, index) => <tr key={index}><td><strong>{participant.name}</strong><span className="table-secondary">{participant.className}</span></td><td>{participant.progress}</td><td className="points-cell">{participant.points}</td><td><StatusBadge tone="neutral">{participant.status}</StatusBadge></td></tr>)}
          </tbody></table></div>
          <p className="table-footnote">Participant activity will appear when progress is available.</p>
        </div>
        <aside className="competition-panel">
          <p className="eyebrow">Competition controls</p>
          <div className="competition-panel-title"><h2>Competition Name</h2><StatusBadge tone="neutral">Status pending</StatusBadge></div>
          <p className="competition-description">Competition details and participant progress will appear here.</p>
          <div className="competition-detail"><span>Scheduled end</span><strong>—</strong></div>
          <div className="competition-detail"><span>Available levels</span><strong>—</strong></div>
          <div className="competition-detail"><span>Participants</span><strong>—</strong></div>
          <div className="control-notice"><Clock3 size={16} /><span>Competition controls will be connected in a later phase.</span></div>
        </aside>
      </section>
    </div>
  )
}

export default ModeratorDashboardPage