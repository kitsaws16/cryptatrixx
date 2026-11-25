import { Medal, Trophy, Users } from 'lucide-react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import { competition, leaderboard } from '../../../data/mockData'

function ModeratorLeaderboardPage() {
  const leaders = [...leaderboard].sort((a, b) => b.points - a.points)

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Competition standings"
        title="Participant leaderboard"
        description="Monitor live rankings and participant progress across all classes."
        action={<StatusBadge tone="success">Updated just now</StatusBadge>}
      />
      <section className="leaderboard-summary">
        <div className="leaderboard-callout">
          <span className="leaderboard-callout-icon"><Trophy size={20} /></span>
          <div>
            <p className="eyebrow">Leading participant</p>
            <strong>{leaders[0]?.name}</strong>
            <span>{leaders[0]?.points.toLocaleString()} points · {leaders[0]?.levelsSolved} levels solved</span>
          </div>
        </div>
        <MetricCard
          label="Participants"
          value={String(competition.participants)}
          detail="Across all classes"
          icon={<Users size={18} />}
          tone="gold"
        />
      </section>
      <section className="section-block leaderboard-table-wrap">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">All participants</p>
            <h2>Live standings</h2>
          </div>
          <span className="muted-copy">Crypt@trix 2026</span>
        </div>
        <div className="table-scroll">
          <table className="data-table leaderboard-table">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Student</th>
                <th scope="col">Class</th>
                <th scope="col">Levels solved</th>
                <th scope="col">Points</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((entry, index) => (
                <tr key={entry.name}>
                  <td>
                    <span className={`rank-number ${index < 3 ? 'rank-highlight' : ''}`}>
                      {index < 3 && <Medal size={15} />}
                      {index + 1}
                    </span>
                  </td>
                  <td><strong>{entry.name}</strong></td>
                  <td>{entry.className}{entry.section}</td>
                  <td>{entry.levelsSolved} / {competition.levels}</td>
                  <td className="points-cell">{entry.points.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-footnote">Standings use mock data in this preview.</p>
      </section>
    </div>
  )
}

export default ModeratorLeaderboardPage
