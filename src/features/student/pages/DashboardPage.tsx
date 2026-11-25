import { ArrowRight, Check, FileDown, Puzzle, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  getStudentChallengeProgress,
  listPublishedChallenges,
  type Challenge,
  type StudentChallengeProgress,
} from '../../../services/firebase/challenges'
import { useAuth } from '../../auth/AuthContext'

function DashboardPage() {
  const { profile } = useAuth()
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [progress, setProgress] = useState<StudentChallengeProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([listPublishedChallenges(), getStudentChallengeProgress()])
      .then(([loadedChallenges, loadedProgress]) => {
        if (active) {
          setChallenges(loadedChallenges)
          setProgress(loadedProgress)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load challenges and progress.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const nextChallenge = challenges.find((challenge) => !progress?.byChallengeId[challenge.id]?.solved)
  const allChallengesSolved = challenges.length > 0 && !nextChallenge
  const attachmentCount = challenges.reduce((total, challenge) => total + challenge.assets.length, 0)

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow={`Class ${profile?.className}${profile?.section} · Student dashboard`}
        title={`Good morning, ${profile?.name.split(' ')[0]}.`}
        description="Your next challenge is waiting. Pick up where you left off."
        action={<StatusBadge tone="success">Competition live</StatusBadge>}
      />
      <section className="metric-grid" aria-label="Your competition summary">
        <MetricCard
          label="Published challenges"
          value={loading ? '…' : String(challenges.length)}
          detail="Set by moderators"
          icon={<Puzzle size={18} />}
          tone="teal"
        />
        <MetricCard
          label="Your points"
          value={loading ? '…' : progress ? progress.totalPoints.toLocaleString() : '—'}
          detail="Earned by solving challenges"
          icon={<Trophy size={18} />}
          tone="gold"
        />
        <MetricCard
          label="Challenge files"
          value={loading ? '…' : String(attachmentCount)}
          detail="Resources provided by moderators"
          icon={<FileDown size={18} />}
          tone="blue"
        />
      </section>
      <section className="dashboard-grid">
        <div className="section-block level-overview">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Your journey</p>
              <h2>Challenges</h2>
            </div>
            <span className="muted-copy">
              {loading ? 'Loading…' : `${challenges.length} published`}
            </span>
          </div>
          {loading ? (
            <div className="challenge-empty-state" role="status">
              <span>Loading challenges…</span>
            </div>
          ) : loadError ? (
            <p className="auth-error" role="alert">{loadError}</p>
          ) : challenges.length === 0 ? (
            <div className="challenge-empty-state">
              <span className="challenge-empty-icon"><Puzzle size={19} /></span>
              <strong>No challenges published yet</strong>
              <span>Check back after a moderator publishes a challenge.</span>
            </div>
          ) : (
            <div className="level-list">
              {challenges.map((challenge, challengeIndex) => {
                const challengeProgress = progress?.byChallengeId[challenge.id]
                const locked = challenges
                  .slice(0, challengeIndex)
                  .some((previous) => !progress?.byChallengeId[previous.id]?.solved)
                const status = challengeProgress?.solved ? 'Solved' : locked ? 'Locked' : 'Available'
                return (
                  <Link
                    className={`level-row${challengeProgress?.solved ? ' level-row-complete' : locked ? ' level-row-locked' : ' level-row-current'}`}
                    to={`/level/${challenge.id}`}
                    key={challenge.id}
                  >
                    <span className="level-number">{challengeProgress?.solved ? <Check size={17} /> : String(challenge.order).padStart(2, '0')}</span>
                    <span className="level-row-copy">
                      <strong>{challenge.title || `Challenge ${challenge.order}`}</strong>
                      <span>Challenge {String(challenge.order).padStart(2, '0')}</span>
                    </span>
                    <StatusBadge tone={challengeProgress?.solved ? 'success' : locked ? 'neutral' : 'accent'}>{status}</StatusBadge>
                    <ArrowRight className="level-row-arrow" size={17} />
                  </Link>
                )
              })}
            </div>
          )}
        </div>
        <aside className="next-challenge-panel">
          <div className="next-challenge-top">
            <span className="challenge-symbol">
              {nextChallenge ? String(nextChallenge.order).padStart(2, '0') : '—'}
            </span>
            <StatusBadge tone={nextChallenge ? 'accent' : 'neutral'}>
              {loading ? 'Loading' : nextChallenge ? 'Up next' : allChallengesSolved ? 'Complete' : 'No challenges'}
            </StatusBadge>
          </div>
          <p className="eyebrow">{nextChallenge ? `Challenge ${String(nextChallenge.order).padStart(2, '0')}` : 'Your next challenge'}</p>
          <h2>{nextChallenge?.title || (nextChallenge ? `Challenge ${nextChallenge.order}` : allChallengesSolved ? 'Every challenge solved' : 'Nothing published yet')}</h2>
          <p>
            {nextChallenge?.instructions || (allChallengesSolved
              ? 'You have solved every published challenge.'
              : 'New challenges published by moderators will appear here.')}
          </p>
          {nextChallenge && (
            <Link className="button button-primary" to={`/level/${nextChallenge.id}`}>
              Open challenge <ArrowRight size={17} />
            </Link>
          )}
          <div className="challenge-meta">
            <span>{nextChallenge ? 'Attachments' : 'Points earned'}</span>
            <strong>{nextChallenge ? nextChallenge.assets.length : progress?.totalPoints ?? 0}</strong>
          </div>
        </aside>
      </section>
    </div>
  )
}

export default DashboardPage
