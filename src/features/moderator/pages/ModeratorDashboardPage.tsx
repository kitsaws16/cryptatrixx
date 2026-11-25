import { Activity, ArrowUpRight, Clock3, Users } from 'lucide-react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import { competition, recentParticipants } from '../../../data/mockData'

function ModeratorDashboardPage() {
  return (
    <div className="content-stack">
      <PageHeading eyebrow="Moderator workspace" title="Competition overview" description="A live snapshot of participation and progress." action={<StatusBadge tone="success">Competition live</StatusBadge>} />
      <section className="metric-grid" aria-label="Competition summary">
        <MetricCard label="Participants" value={String(competition.participants)} detail="Registered students" icon={<Users size={18} />} tone="teal" />
        <MetricCard label="Currently active" value="42" detail="Active in the last hour" icon={<Activity size={18} />} tone="blue" />
        <MetricCard label="Levels" value={String(competition.levels)} detail="Progressive challenges" icon={<Clock3 size={18} />} tone="gold" />
      </section>
      <section className="moderator-dashboard-grid">
        <div className="section-block participant-section" id="participants">
          <div className="section-heading-row"><div><p className="eyebrow">Recent activity</p><h2>Participant progress</h2></div><a className="text-link" href="/mod/leaderboard">View leaderboard <ArrowUpRight size={15} /></a></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th scope="col">Participant</th><th scope="col">Progress</th><th scope="col">Points</th><th scope="col">Status</th></tr></thead><tbody>
            {recentParticipants.map((participant) => <tr key={participant.name}><td><strong>{participant.name}</strong><span className="table-secondary">Class {participant.className}</span></td><td>{participant.levelsSolved} / {competition.levels} levels</td><td className="points-cell">{participant.points.toLocaleString()}</td><td><StatusBadge tone="success">{participant.status}</StatusBadge></td></tr>)}
          </tbody></table></div>
          <p className="table-footnote">Showing a sample of {competition.participants} participants.</p>
        </div>
        <aside className="competition-panel">
          <p className="eyebrow">Competition controls</p>
          <div className="competition-panel-title"><h2>{competition.title}</h2><StatusBadge tone="success">Live</StatusBadge></div>
          <p className="competition-description">The competition is open to students. Progress is displayed here using preview data.</p>
          <div className="competition-detail"><span>Scheduled end</span><strong>{competition.endsAt}</strong></div>
          <div className="competition-detail"><span>Available levels</span><strong>{competition.levels}</strong></div>
          <div className="competition-detail"><span>Participants</span><strong>{competition.participants}</strong></div>
          <div className="control-notice"><Clock3 size={16} /><span>Competition controls will be connected in a later phase.</span></div>
        </aside>
      </section>
    </div>
  )
}

export default ModeratorDashboardPage