import { Medal, Trophy, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import { listModeratorChallengeProgress, listPublishedChallenges, type ModeratorChallengeProgress } from '../../../services/firebase/challenges'
import { listParticipants, type ParticipantProfile } from '../../../services/firebase/firestore'

function ModeratorLeaderboardPage() {
  const [participants, setParticipants] = useState<ParticipantProfile[]>([])
  const [progress, setProgress] = useState<ModeratorChallengeProgress[]>([])
  const [levelCount, setLevelCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([listParticipants(), listModeratorChallengeProgress(), listPublishedChallenges()])
      .then(([loadedParticipants, loadedProgress, challenges]) => {
        if (!active) return
        setParticipants(loadedParticipants)
        setProgress(loadedProgress)
        setLevelCount(challenges.length)
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load standings.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const standings = useMemo(() => {
    return participants.map((participant) => {
      const rows = progress.filter((row) => row.studentUid === participant.uid)
      return {
        participant,
        points: rows.reduce((total, row) => total + row.pointsAwarded, 0),
        levelsSolved: rows.filter((row) => row.solved).length,
      }
    }).sort((a, b) => b.points - a.points || b.levelsSolved - a.levelsSolved || a.participant.name.localeCompare(b.participant.name))
  }, [participants, progress])

  const topThree = standings.slice(0, 3)
  const remaining = standings.slice(3)
  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Competition standings"
        title="Participant leaderboard"
        description="Monitor live rankings and participant progress across all classes."
        action={<StatusBadge tone="success">{loading ? 'Loading' : 'Live standings'}</StatusBadge>}
      />
      {error && <p className="auth-error" role="alert">{error}</p>}
      <section className="leaderboard-summary">
        <div
          className={`leaderboard-callout${standings[0]?.participant.photoURL ? ' has-participant-photo' : ''}`}
          style={standings[0]?.participant.photoURL ? {
            backgroundImage: `linear-gradient(90deg, rgba(16, 11, 12, .94), rgba(16, 11, 12, .66)), url(${JSON.stringify(standings[0].participant.photoURL)})`,
          } : undefined}
        >
          <span className="leaderboard-callout-icon"><Trophy size={20} /></span>
          <div>
            <p className="eyebrow">Leading participant</p>
            <strong>{standings[0]?.participant.name ?? '—'}</strong>
            <span>{standings[0]?.points.toLocaleString() ?? '—'} points · {standings[0]?.levelsSolved ?? 0} levels solved</span>
          </div>
        </div>
        <MetricCard
          label="Participants"
          value={String(participants.length)}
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
          <span className="muted-copy">Cryptix 2026</span>
        </div>
        <div className="leaderboard-podium" aria-label="Top three participants">
          {topThree.map((entry, index) => (
            <article
              className={`leaderboard-podium-card podium-${index + 1}${entry.participant.photoURL ? ' has-participant-photo' : ''}`}
              key={entry.participant.uid}
              style={entry.participant.photoURL ? {
                backgroundImage: `linear-gradient(rgba(16, 11, 12, .62), rgba(16, 11, 12, .88)), url(${JSON.stringify(entry.participant.photoURL)})`,
              } : undefined}
            >
              <span className="podium-rank">{index + 1}</span>
              <Medal size={20} />
              <strong>{entry.participant.name}</strong>
              <span>Class {entry.participant.className}{entry.participant.section}</span>
              <div><b>{entry.points}</b><small>points</small></div>
            </article>
          ))}
        </div>
        <p className="eyebrow">Remaining participants</p>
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
              {remaining.map((entry, index) => (
                <tr key={index}>
                  <td>
                    <span className="rank-number">{index + 4}</span>
                  </td>
                  <td><strong>{entry.participant.name}</strong></td>
                  <td>{entry.participant.className}{entry.participant.section}</td>
                  <td>{entry.levelsSolved} / {levelCount}</td>
                  <td className="points-cell">{entry.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-footnote">Standings are calculated from saved participant progress.</p>
      </section>
    </div>
  )
}

export default ModeratorLeaderboardPage
