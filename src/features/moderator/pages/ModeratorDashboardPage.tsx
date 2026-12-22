import { Activity, ArrowUpRight, Clock3, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  getCompetitionSettings,
  listModeratorChallengeProgress,
  listPublishedChallenges,
  type ModeratorChallengeProgress,
} from '../../../services/firebase/challenges'
import { listParticipants, type ParticipantProfile } from '../../../services/firebase/firestore'

function ModeratorDashboardPage() {
  const [participants, setParticipants] = useState<ParticipantProfile[]>([])
  const [progress, setProgress] = useState<ModeratorChallengeProgress[]>([])
  const [levelCount, setLevelCount] = useState(0)
  const [endsAt, setEndsAt] = useState<string | null>(null)
  const [started, setStarted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let active = true
    void Promise.all([
      listParticipants(),
      listModeratorChallengeProgress(),
      listPublishedChallenges(),
      getCompetitionSettings(),
    ]).then(([loadedParticipants, loadedProgress, challenges, settings]) => {
      if (!active) return
      setParticipants(loadedParticipants)
      setProgress(loadedProgress)
      setLevelCount(challenges.length)
      setEndsAt(settings.endsAt)
      setStarted(settings.started)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load dashboard data.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [])

  const progressByParticipant = useMemo(() => {
    const grouped = new Map<string, ModeratorChallengeProgress[]>()
    for (const row of progress) grouped.set(row.studentUid, [...(grouped.get(row.studentUid) ?? []), row])
    return grouped
  }, [progress])

  const activeCount = progress.filter((row) => row.startedAt && !row.solved).length
  const recentParticipants = participants.slice(0, 5).map((participant) => {
    const participantProgress = progressByParticipant.get(participant.uid) ?? []
    const solvedCount = participantProgress.filter((row) => row.solved).length
    const points = participantProgress.reduce((total, row) => total + row.pointsAwarded, 0)
    const status = solvedCount === levelCount && levelCount > 0
      ? 'Complete'
      : participantProgress.some((row) => row.startedAt)
        ? 'Active'
        : 'Not started'
    return { participant, solvedCount, points, status }
  })
  const competitionEnded = Boolean(endsAt && Date.parse(endsAt) <= now)
  const competitionStatus = competitionEnded ? 'Ended' : started ? 'Live' : 'Not started'

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Moderator workspace"
        title="Competition overview"
        description="A live snapshot of participation and progress."
        action={<StatusBadge tone={competitionEnded ? 'neutral' : started ? 'success' : 'neutral'}>{competitionStatus}</StatusBadge>}
      />
      {error && <p className="auth-error" role="alert">{error}</p>}
      <section className="metric-grid" aria-label="Competition summary">
        <MetricCard label="Participants" value={loading ? '…' : String(participants.length)} detail="Registered students" icon={<Users size={18} />} tone="teal" />
        <MetricCard label="Currently active" value={loading ? '…' : String(activeCount)} detail="Challenges currently in progress" icon={<Activity size={18} />} tone="blue" />
        <MetricCard label="Levels" value={loading ? '…' : String(levelCount)} detail="Published challenges" icon={<Clock3 size={18} />} tone="gold" />
      </section>
      <section className="moderator-dashboard-grid">
        <div className="section-block participant-section" id="participants">
          <div className="section-heading-row">
            <div><p className="eyebrow">Recent activity</p><h2>Participant progress</h2></div>
            <a className="text-link" href="/mod/leaderboard">View leaderboard <ArrowUpRight size={15} /></a>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th scope="col">Participant</th><th scope="col">Progress</th><th scope="col">Points</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {recentParticipants.map(({ participant, solvedCount, points, status }) => (
                  <tr key={participant.uid}>
                    <td><strong>{participant.name}</strong><span className="table-secondary">Class {participant.className}{participant.section}</span></td>
                    <td>{solvedCount} / {levelCount} levels</td>
                    <td className="points-cell">{points.toLocaleString()}</td>
                    <td><StatusBadge tone={status === 'Active' ? 'accent' : status === 'Complete' ? 'success' : 'neutral'}>{status}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-footnote">{participants.length === 0 ? 'No participant profiles available.' : `Showing ${recentParticipants.length} of ${participants.length} participants.`}</p>
        </div>
        <aside className="competition-panel">
          <p className="eyebrow">Competition overview</p>
          <div className="competition-panel-title"><h2>CRYPTIX</h2><StatusBadge tone={competitionEnded ? 'neutral' : started ? 'success' : 'neutral'}>{competitionStatus}</StatusBadge></div>
          <p className="competition-description">Competition schedule and participant progress are loaded from live competition data.</p>
          <div className="competition-detail"><span>Scheduled end</span><strong>{endsAt ? new Date(endsAt).toLocaleString() : '—'}</strong></div>
          <div className="competition-detail"><span>Available levels</span><strong>{levelCount}</strong></div>
          <div className="competition-detail"><span>Participants</span><strong>{participants.length}</strong></div>
          <div className="control-notice"><Clock3 size={16} /><span>Manage schedule and challenges in the Challenges page.</span></div>
        </aside>
      </section>
    </div>
  )
}

export default ModeratorDashboardPage
