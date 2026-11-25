import { Medal, Trophy } from 'lucide-react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import { leaderboard } from '../../../data/mockData'

function LeaderboardPage() {
  const ownEntry = leaderboard.find((entry) => entry.isCurrentStudent)

  return (
    <div className="content-stack">
      <PageHeading eyebrow="Competition standings" title="Leaderboard" description="Every solved level moves you up. Keep an eye on the live standings." action={<StatusBadge tone="success">Updated just now</StatusBadge>} />
      <section className="leaderboard-summary">
        <div className="leaderboard-callout"><span className="leaderboard-callout-icon"><Trophy size={20} /></span><div><p className="eyebrow">Your current standing</p><strong>#{ownEntry?.rank ?? '-'}</strong><span>{ownEntry?.points.toLocaleString() ?? '0'} points · {ownEntry?.levelsSolved ?? 0} levels solved</span></div></div>
        <MetricCard label="Participants" value="128" detail="Across all classes" icon={<Medal size={18} />} tone="gold" />
      </section>
      <section className="section-block leaderboard-table-wrap">
        <div className="section-heading-row"><div><p className="eyebrow">All participants</p><h2>Competition standings</h2></div><span className="muted-copy">Crypt@trix 2026</span></div>
        <div className="table-scroll"><table className="data-table leaderboard-table"><thead><tr><th scope="col">Rank</th><th scope="col">Student</th><th scope="col">Class</th><th scope="col">Levels solved</th><th scope="col">Points</th></tr></thead><tbody>
          {leaderboard.map((entry) => <tr className={entry.isCurrentStudent ? 'current-row' : ''} key={entry.rank}><td><span className={`rank-number ${entry.rank <= 3 ? 'rank-highlight' : ''}`}>{entry.rank <= 3 && <Medal size={15} />}{entry.rank}</span></td><td><strong>{entry.name}</strong>{entry.isCurrentStudent && <StatusBadge tone="accent">You</StatusBadge>}</td><td>{entry.className}{entry.section}</td><td>{entry.levelsSolved} / 5</td><td className="points-cell">{entry.points.toLocaleString()}</td></tr>)}
        </tbody></table></div>
        <p className="table-footnote">Standings use mock data in this preview.</p>
      </section>
    </div>
  )
}

export default LeaderboardPage