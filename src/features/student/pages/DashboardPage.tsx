import { ArrowRight, Clock3, FileDown, Puzzle, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MetricCard from '../../../components/ui/MetricCard'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  getCompetitionSettings,
  getStudentChallengeProgress,
  listPublishedChallenges,
  type Challenge,
  type CompetitionSettings,
  type StudentChallengeProgress,
} from '../../../services/firebase/challenges'
import { useAuth } from '../../auth/useAuth'

function DashboardPage() {
  const { profile } = useAuth()
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [progress, setProgress] = useState<StudentChallengeProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [competitionSettings, setCompetitionSettings] = useState<CompetitionSettings | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([listPublishedChallenges(), getStudentChallengeProgress(), getCompetitionSettings()])
      .then(([loadedChallenges, loadedProgress, settings]) => {
        if (active) {
          setChallenges(loadedChallenges)
          setProgress(loadedProgress)
          setCompetitionSettings(settings)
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
        eyebrow="Student dashboard"
        title={`Good morning, ${profile?.name.split(' ')[0]}.`}
        description="Your next challenge is waiting. Pick up where you left off."
        action={<StatusBadge tone="success">Competition live</StatusBadge>}
      />
      <section className="metric-grid" aria-label="Your competition summary">
        <MetricCard
          label="Challenges"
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
          label="Challenge assets"
          value={loading ? '…' : String(attachmentCount)}
          detail="Resources provided by moderators"
          icon={<FileDown size={18} />}
          tone="blue"
        />
      </section>
      <section className="student-overview-grid">
        <aside className="competition-panel student-next-panel">
          <p className="eyebrow">Competition controls</p>
          <div className="competition-panel-title">
            <h2>CRYPTIX</h2>
            <StatusBadge tone={competitionSettings?.started ? 'success' : 'neutral'}>
              {loading ? 'Loading' : competitionSettings?.started ? 'Live' : 'Not started'}
            </StatusBadge>
          </div>
          <p className="competition-description">
            {loadError
              ?? nextChallenge?.instructions
              ?? (allChallengesSolved
                ? 'You have solved every challenge.'
                : 'Your next challenge will appear here when competition data is available.')}
          </p>
          <div className="competition-detail">
            <span>Next challenge</span>
            <strong>{nextChallenge ? nextChallenge.title || `Challenge ${nextChallenge.order}` : '—'}</strong>
          </div>
          <div className="competition-detail">
            <span>Available levels</span>
            <strong>{loading ? '—' : challenges.length}</strong>
          </div>
          <div className="competition-detail">
            <span>Points earned</span>
            <strong>{loading ? '—' : progress?.totalPoints ?? 0}</strong>
          </div>
          {nextChallenge ? (
            <Link className="button button-primary student-next-button" to={`/level/${nextChallenge.id}`}>
              Open challenge <ArrowRight size={17} />
            </Link>
          ) : (
            <div className="control-notice"><Clock3 size={16} /><span>{allChallengesSolved ? 'Competition challenges completed.' : 'No challenges are available yet.'}</span></div>
          )}
        </aside>
      </section>
    </div>
  )
}

export default DashboardPage
