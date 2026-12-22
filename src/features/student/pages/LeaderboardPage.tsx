import { Medal, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import { listPublishedChallenges, listStandingsProgress } from '../../../services/firebase/challenges'
import { listLeaderboardProfiles, type LeaderboardProfile } from '../../../services/firebase/firestore'
import { useAuth } from '../../auth/useAuth'

interface Standing {
  profile: LeaderboardProfile
  points: number
  levelsSolved: number
}

function LeaderboardPage() {
  const { user } = useAuth()
  const [profiles, setProfiles] = useState<LeaderboardProfile[]>([])
  const [levelCount, setLevelCount] = useState(0)
  const [standings, setStandings] = useState<Standing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      const failures: string[] = []
      const [profilesResult, progressResult, challengesResult] = await Promise.allSettled([
        listLeaderboardProfiles(),
        listStandingsProgress(),
        listPublishedChallenges(),
      ])
      if (!active) return
      if (profilesResult.status === 'rejected') failures.push(profilesResult.reason instanceof Error ? profilesResult.reason.message : 'Could not load public profiles.')
      if (progressResult.status === 'rejected') failures.push(progressResult.reason instanceof Error ? progressResult.reason.message : 'Could not load saved progress.')
      if (challengesResult.status === 'rejected') failures.push(challengesResult.reason instanceof Error ? challengesResult.reason.message : 'Could not load challenges.')

      const loadedProfiles = profilesResult.status === 'fulfilled' ? profilesResult.value : []
      const progress = progressResult.status === 'fulfilled' ? progressResult.value : []
      const challenges = challengesResult.status === 'fulfilled' ? challengesResult.value : []
      setProfiles(loadedProfiles)
      setLevelCount(challenges.length)
      setStandings(loadedProfiles.map((profile) => {
        const rows = progress.filter((row) => row.studentUid === profile.uid)
        return {
          profile,
          points: rows.reduce((total, row) => total + row.pointsAwarded, 0),
          levelsSolved: rows.filter((row) => row.solved).length,
        }
      }).sort((a, b) => b.points - a.points || b.levelsSolved - a.levelsSolved || a.profile.name.localeCompare(b.profile.name)))
      setError(failures.length ? failures.join(' ') : null)
      setLoading(false)
    })()
    return () => { active = false }
  }, [])

  const ownStanding = useMemo(() => standings.find((entry) => entry.profile.uid === user?.uid), [standings, user?.uid])
  const topThree = standings.slice(0, 3)
  const remaining = standings.slice(3)
  const ownRank = ownStanding ? standings.findIndex((entry) => entry.profile.uid === user?.uid) + 1 : null

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Competition standings"
        title="Leaderboard"
        description="Every solved level moves you up. Keep an eye on the live standings."
        action={<StatusBadge tone={loading ? 'neutral' : 'success'}>{loading ? 'Loading' : 'Live standings'}</StatusBadge>}
      />
      {error && <p className="auth-error" role="alert">{error}</p>}
      <section className="leaderboard-summary">
        <div
          className={`leaderboard-callout${ownStanding?.profile.photoURL ? ' has-participant-photo' : ''}`}
          style={ownStanding?.profile.photoURL ? {
            backgroundImage: `linear-gradient(90deg, rgba(16, 11, 12, .94), rgba(16, 11, 12, .66)), url(${JSON.stringify(ownStanding.profile.photoURL)})`,
          } : undefined}
        >
          <span className="leaderboard-callout-icon"><Trophy size={20} /></span>
          <div>
            <p className="eyebrow">Your current standing</p>
            <strong>{ownRank ? `#${ownRank}` : '#—'}</strong>
            <span>{ownStanding?.points.toLocaleString() ?? '—'} points · {ownStanding?.levelsSolved ?? 0} levels solved</span>
          </div>
        </div>
        <MetricCard label="Participants" value={String(profiles.length)} detail="Across all classes" icon={<Medal size={18} />} tone="gold" />
      </section>
      <section className="section-block leaderboard-table-wrap">
        <div className="section-heading-row">
          <div><p className="eyebrow">All participants</p><h2>Competition standings</h2></div>
          <span className="muted-copy">Cryptix 2026</span>
        </div>
        <div className="leaderboard-podium" aria-label="Top three participants">
          {topThree.map((entry, index) => (
            <article
              className={`leaderboard-podium-card podium-${index + 1}${entry.profile.photoURL ? ' has-participant-photo' : ''}`}
              key={entry.profile.uid}
              style={entry.profile.photoURL ? {
                backgroundImage: `linear-gradient(rgba(16, 11, 12, .62), rgba(16, 11, 12, .88)), url(${JSON.stringify(entry.profile.photoURL)})`,
              } : undefined}
            >
              <span className="podium-rank">{index + 1}</span>
              <Medal size={20} />
              <strong>{entry.profile.name}</strong>
              <span>Class {entry.profile.className}{entry.profile.section}</span>
              <div><b>{entry.points}</b><small>points</small></div>
            </article>
          ))}
        </div>
        {remaining.length > 0 && (
          <>
            <p className="eyebrow">Remaining participants</p>
            <div className="table-scroll">
              <table className="data-table leaderboard-table">
                <thead><tr><th scope="col">Rank</th><th scope="col">Student</th><th scope="col">Class</th><th scope="col">Levels solved</th><th scope="col">Points</th></tr></thead>
                <tbody>
                  {remaining.map((entry, index) => (
                    <tr key={entry.profile.uid}>
                      <td><span className="rank-number">{index + 4}</span></td>
                      <td><strong>{entry.profile.name}</strong></td>
                      <td>{entry.profile.className}{entry.profile.section}</td>
                      <td>{entry.levelsSolved} / {levelCount}</td>
                      <td className="points-cell">{entry.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="table-footnote">Standings are calculated from saved participant progress.</p>
      </section>
    </div>
  )
}

export default LeaderboardPage
