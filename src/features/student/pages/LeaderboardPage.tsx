import { Medal, Trophy } from 'lucide-react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'

const placeholderEntries = [
  { rank: 1, name: 'Participant Name', className: 'Class', section: '—', levelsSolved: null, points: null },
  { rank: 2, name: 'Participant Name', className: 'Class', section: '—', levelsSolved: null, points: null },
  { rank: 3, name: 'Participant Name', className: 'Class', section: '—', levelsSolved: null, points: null },
  { rank: 4, name: 'Participant Name', className: 'Class', section: '—', levelsSolved: null, points: null },
  { rank: 5, name: 'Participant Name', className: 'Class', section: '—', levelsSolved: null, points: null },
]

function LeaderboardPage() {
  return (
    <div className="content-stack">
      <PageHeading eyebrow="Competition standings" title="Leaderboard" description="Every solved level moves you up. Keep an eye on the live standings." action={<StatusBadge tone="neutral">Standings pending</StatusBadge>} />
      <section className="leaderboard-summary">
        <div className="leaderboard-callout"><span className="leaderboard-callout-icon"><Trophy size={20} /></span><div><p className="eyebrow">Your current standing</p><strong>#—</strong><span>— points · — levels solved</span></div></div>
        <MetricCard label="Participants" value="—" detail="Across all classes" icon={<Medal size={18} />} tone="gold" />
      </section>
      <section className="section-block leaderboard-table-wrap">
        <div className="section-heading-row"><div><p className="eyebrow">All participants</p><h2>Competition standings</h2></div><span className="muted-copy">Crypt@trix 2026</span></div>
        <div className="leaderboard-podium" aria-label="Top three participants">
          {placeholderEntries.slice(0, 3).map((entry, index) => (
            <article className={`leaderboard-podium-card podium-${index + 1}`} key={entry.rank}>
              <span className="podium-rank">{index + 1}</span>
              <Medal size={20} />
              <strong>{entry.name}</strong>
              <span>{entry.className}{entry.section}</span>
              <div><b>—</b><small>points</small></div>
            </article>
          ))}
        </div>
        <p className="eyebrow">Remaining participants</p>
        <div className="table-scroll"><table className="data-table leaderboard-table"><thead><tr><th scope="col">Rank</th><th scope="col">Student</th><th scope="col">Class</th><th scope="col">Levels solved</th><th scope="col">Points</th></tr></thead><tbody>
          {placeholderEntries.slice(3).map((entry) => <tr key={entry.rank}><td><span className="rank-number">{entry.rank}</span></td><td><strong>{entry.name}</strong></td><td>{entry.className}{entry.section}</td><td>— / —</td><td className="points-cell">—</td></tr>)}
        </tbody></table></div>
        <p className="table-footnote">Live standings will appear when competition results are available.</p>
      </section>
    </div>
  )
}

export default LeaderboardPage