import { ArrowLeft, ArrowRight, Download, LockKeyhole } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  getCompetitionSettings,
  getStudentChallengeProgress,
  listPublishedChallenges,
  startChallengeTimer,
  submitChallengeAnswer,
  type Challenge,
  type CompetitionSettings,
  type StudentChallengeProgress,
} from '../../../services/firebase/challenges'

interface AnswerFeedback {
  tone: 'correct' | 'incorrect' | 'error'
  message: string
}

function getDownloadUrl(publicUrl: string, fileName: string): string | null {
  try {
    const url = new URL(publicUrl)
    if (url.protocol !== 'https:') return null
    url.searchParams.set('download', fileName)
    return url.toString()
  } catch {
    return null
  }
}

function LevelPage() {
  const { levelId } = useParams()
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [progress, setProgress] = useState<StudentChallengeProgress | null>(null)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [competitionSettings, setCompetitionSettings] = useState<CompetitionSettings | null>(null)
  const [now, setNow] = useState(0)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [cooldownMessage, setCooldownMessage] = useState('')

  const cooldownRemaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const onCooldown = cooldownRemaining > 0

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(Date.now()), 0)
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const [loadedChallenges, loadedProgress, loadedSettings] = await Promise.all([
          listPublishedChallenges(),
          getStudentChallengeProgress(),
          getCompetitionSettings(),
        ])
        const activeChallenge = loadedChallenges.find((item) => item.id === levelId)
          ?? loadedChallenges.find((item) => String(item.order) === levelId)
        const firstChallengeLocked = activeChallenge?.order === 1
          && (!loadedSettings.started
            || (loadedSettings.unlockAt !== null && Date.parse(loadedSettings.unlockAt) > Date.now()))
        if (activeChallenge && !firstChallengeLocked) await startChallengeTimer(activeChallenge.id)
        if (active) {
          setChallenges(loadedChallenges)
          setProgress(loadedProgress)
          setCompetitionSettings(loadedSettings)
        }
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load this challenge.')
        }
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [levelId])

  if (loading) {
    return (
      <div className="content-stack">
        <PageHeading eyebrow="Challenge archive" title="Loading challenges…" />
        <div className="challenge-empty-state" role="status">Loading published challenges…</div>
      </div>
    )
  }

  if (loadError || !progress) {
    return (
      <div className="content-stack">
        <PageHeading eyebrow="Challenge archive" title="Could not load challenges" />
        <p className="auth-error" role="alert">{loadError || 'Could not load your challenge progress.'}</p>
        <Link className="button button-secondary" to="/dashboard"><ArrowLeft size={17} /> Back to overview</Link>
      </div>
    )
  }

  if (challenges.length === 0) {
    return (
      <div className="content-stack">
        <PageHeading eyebrow="Challenge archive" title="No challenges published yet" description="Published challenges from moderators will appear here." />
        <Link className="button button-secondary" to="/dashboard"><ArrowLeft size={17} /> Back to overview</Link>
      </div>
    )
  }

  const challenge = challenges.find((item) => item.id === levelId)
    ?? challenges.find((item) => String(item.order) === levelId)
  const challengeIndex = challenge ? challenges.indexOf(challenge) : -1

  if (!challenge || challengeIndex < 0) {
    return (
      <div className="content-stack">
        <PageHeading eyebrow="Challenge archive" title="That challenge does not exist." description="It may have been unpublished or removed." />
        <Link className="button button-secondary" to="/dashboard"><ArrowLeft size={17} /> Back to overview</Link>
      </div>
    )
  }

  const activeChallenge = challenge
  const challengeProgress = progress.byChallengeId[activeChallenge.id]
  const previousChallenge = challenges[challengeIndex - 1]
  const nextChallenge = challenges[challengeIndex + 1]
  const locked = challenges
    .slice(0, challengeIndex)
    .some((previous) => !progress.byChallengeId[previous.id]?.solved)
  const firstChallengeLockedByCompetition = activeChallenge.order === 1
    && (!competitionSettings?.started
      || (competitionSettings.unlockAt !== null && Date.parse(competitionSettings.unlockAt) > now))
  const competitionEnded = competitionSettings?.started === true
    && competitionSettings.endsAt !== null
    && Date.parse(competitionSettings.endsAt) <= now
  const competitionRemaining = competitionSettings?.started === true
    && competitionSettings.endsAt !== null
    && now > 0
    ? Math.max(0, Date.parse(competitionSettings.endsAt) - now)
    : null
  const remainingHours = competitionRemaining === null ? 0 : Math.floor(competitionRemaining / 3_600_000)
  const remainingMinutes = competitionRemaining === null ? 0 : Math.floor((competitionRemaining % 3_600_000) / 60_000)
  const remainingSeconds = competitionRemaining === null ? 0 : Math.floor((competitionRemaining % 60_000) / 1000)
  const competitionCountdown = competitionRemaining === null
    ? null
    : `${String(remainingHours).padStart(2, '0')}:${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  const unlockRemaining = competitionSettings?.unlockAt
    ? Math.max(0, Date.parse(competitionSettings.unlockAt) - now)
    : 0
  const countdownHours = Math.floor(unlockRemaining / 3_600_000)
  const countdownMinutes = Math.floor((unlockRemaining % 3_600_000) / 60_000)
  const countdownSeconds = Math.floor((unlockRemaining % 60_000) / 1000)
  const challengeTitle = challenge.title || `Challenge ${challenge.order}`
  const attemptCount = challengeProgress?.attemptCount ?? 0
  const attemptProgress = Math.min((attemptCount / 3) * 100, 100)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (onCooldown) {
      setCooldownMessage(`Please wait ${cooldownRemaining} second${cooldownRemaining === 1 ? '' : 's'} before submitting again.`)
      return
    }
    if (submitting || locked || challengeProgress?.solved) return

    setSubmitting(true)
    setFeedback(null)
    try {
      const result = await submitChallengeAnswer(activeChallenge.id, answer)
      setProgress((current) => {
        return {
          byChallengeId: {
            ...current?.byChallengeId,
            [activeChallenge.id]: {
              challengeId: activeChallenge.id,
              attemptCount: result.attemptNumber,
              solved: result.correct,
              pointsAwarded: result.pointsAwarded,
            },
          },
          totalPoints: result.totalPoints,
        }
      })
      setAnswer('')
      setCooldownUntil(now + 3000)
      setCooldownMessage('Please wait 3 seconds before submitting again.')
      setFeedback(result.correct
        ? {
          tone: 'correct',
          message: result.alreadySolved
            ? `You already solved this challenge and earned ${result.pointsAwarded} points.`
            : `Correct! You earned ${result.pointsAwarded} points.`,
        }
        : {
          tone: 'incorrect',
          message: `Not quite. This was attempt ${result.attemptNumber}. Check your answer and try again.`,
        })
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Could not submit your answer. Please try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow={`Challenge ${String(activeChallenge.order).padStart(2, '0')} / ${challenges.length}`}
        title={challengeTitle}
        description="Read the moderator’s instructions and review any attached files."
        action={
          <>
            {competitionCountdown && !competitionEnded && (
              <StatusBadge tone="warning">Ends in {competitionCountdown}</StatusBadge>
            )}
            <StatusBadge tone={challengeProgress?.solved ? 'success' : locked || competitionEnded ? 'neutral' : 'accent'}>
              {competitionEnded ? 'Competition ended' : challengeProgress?.solved ? 'Solved' : locked ? 'Locked' : 'Available'}
            </StatusBadge>
          </>
        }
      />
      {competitionEnded ? (
        <section className="locked-state">
          <span className="locked-state-icon"><LockKeyhole size={21} /></span>
          <div>
            <h2>The competition has ended</h2>
            <p>Challenge submissions and timers are now closed.</p>
          </div>
        </section>
      ) : firstChallengeLockedByCompetition ? (
        <section className="locked-state">
          <span className="locked-state-icon"><LockKeyhole size={21} /></span>
          <div>
            <h2>{competitionSettings?.started ? 'First challenge unlock countdown' : 'Competition has not started'}</h2>
            <p>
              {competitionSettings?.started
                ? `Unlocks in ${String(countdownHours).padStart(2, '0')}:${String(countdownMinutes).padStart(2, '0')}:${String(countdownSeconds).padStart(2, '0')}`
                : 'The moderator has not started the competition yet.'}
            </p>
          </div>
        </section>
      ) : locked ? (
        <section className="locked-state">
          <span className="locked-state-icon"><LockKeyhole size={21} /></span>
          <div>
            <h2>This challenge is still locked</h2>
            <p>Solve the previous challenge to unlock this one.</p>
          </div>
          {previousChallenge && (
            <Link className="button button-secondary" to={`/level/${previousChallenge.id}`}>
              Go to previous challenge <ArrowRight size={16} />
            </Link>
          )}
        </section>
      ) : (
        <div className="puzzle-layout">
          <section className="puzzle-panel">
            <div className="puzzle-panel-heading">
              <div>
                <p className="eyebrow">The challenge</p>
                <h2>Instructions</h2>
              </div>
            </div>
            <p className="puzzle-instruction">Study the challenge carefully and use the provided materials.</p>
            <div className="cipher-text challenge-instructions">
              {activeChallenge.instructions || 'The moderator has not added instructions for this challenge yet.'}
            </div>
              {activeChallenge.assets.length > 0 && (
              <section className="challenge-materials" aria-labelledby="challenge-files-heading">
                <div className="section-heading-row">
                  <div>
                    <p className="eyebrow">Resources</p>
                    <h3 id="challenge-files-heading">Challenge files</h3>
                  </div>
                  <span className="muted-copy">{activeChallenge.assets.length} file{activeChallenge.assets.length === 1 ? '' : 's'}</span>
                </div>
                <ul className="challenge-asset-list">
                  {activeChallenge.assets.map((asset) => {
                    const downloadUrl = asset.publicUrl
                      ? getDownloadUrl(asset.publicUrl, asset.name)
                      : null
                    return (
                      <li className="challenge-asset" key={asset.id}>
                        <span className="challenge-asset-icon"><Download size={16} /></span>
                        <span className="challenge-asset-copy">
                          <strong>{asset.relativePath || asset.name}</strong>
                          <span>{asset.contentType}</span>
                        </span>
                        {downloadUrl ? (
                          <a className="challenge-download-link" href={downloadUrl} download={asset.name}>
                            <Download size={15} /> Download
                          </a>
                        ) : (
                          <span className="muted-copy">Download unavailable</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
            {challengeProgress?.solved ? (
              <p className="answer-feedback answer-feedback-correct" role="status">
                Challenge solved. You earned {challengeProgress.pointsAwarded} points.
              </p>
            ) : (
              <form className="answer-form" onSubmit={(event) => void handleSubmit(event)}>
                <label htmlFor="answer">Your answer</label>
                <div className="answer-entry">
                  <input
                    id="answer"
                    type="text"
                    placeholder="Enter your solution"
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    disabled={submitting}
                    maxLength={5000}
                    required
                    aria-describedby="answer-note"
                  />
                  <button className="button button-primary" type="submit" disabled={submitting || onCooldown || answer.length === 0}>
                    {submitting ? 'Checking…' : onCooldown ? `Wait ${cooldownRemaining}s` : 'Check answer'} <ArrowRight size={16} />
                  </button>
                </div>
                {onCooldown && (
                  <p className="form-note answer-cooldown" role="status">
                    {cooldownMessage || `Please wait ${cooldownRemaining} second${cooldownRemaining === 1 ? '' : 's'} before submitting again.`}
                  </p>
                )}
                {feedback && (
                  <p
                    className={`answer-feedback answer-feedback-${feedback.tone}`}
                    role={feedback.tone === 'error' ? 'alert' : 'status'}
                  >
                    {feedback.message}
                  </p>
                )}
                <p className="form-note" id="answer-note">
                  Answers are case- and whitespace-sensitive. Your attempts are recorded.
                  {challengeProgress?.attemptCount ? ` Attempts so far: ${challengeProgress.attemptCount}.` : ''}
                </p>
              </form>
            )}
          </section>
          <aside className="puzzle-side-panel">
            <p className="eyebrow">Your progress</p>
            <div className="progress-count">
              <strong>{attemptCount}</strong>
              <span>{attemptCount < 3 ? `of 3 minimum attempts` : 'attempts · 3 minimum reached'}</span>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Minimum attempts used"
              aria-valuemin={0}
              aria-valuemax={3}
              aria-valuenow={Math.min(attemptCount, 3)}
            >
              <span style={{ width: `${attemptProgress}%` }} />
            </div>
            <div className="puzzle-side-detail">
              <span>Challenge points</span>
              <strong>{challengeProgress?.pointsAwarded ?? 0}</strong>
            </div>
            <div className="puzzle-side-detail">
              <span>Total points</span>
              <strong>{progress.totalPoints}</strong>
            </div>
            <p className="puzzle-side-note">First correct submission earns 1,000 points; later correct submissions earn 700.</p>
          </aside>
        </div>
      )}
      <div className="level-pagination">
        <Link to={previousChallenge ? `/level/${previousChallenge.id}` : '/dashboard'} className="text-link">
          <ArrowLeft size={16} /> {previousChallenge ? 'Previous challenge' : 'Overview'}
        </Link>
        {nextChallenge && (
          <Link to={`/level/${nextChallenge.id}`} className="text-link">
            Next challenge <ArrowRight size={16} />
          </Link>
        )}
        {!nextChallenge && (
          <Link to="/dashboard" className="text-link">
            Challenges overview <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </div>
  )
}

export default LevelPage
