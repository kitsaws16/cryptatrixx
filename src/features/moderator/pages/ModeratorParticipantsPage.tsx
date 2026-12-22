import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import PageHeading from '../../../components/ui/PageHeading'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  listModeratorChallengeProgress,
  listPublishedChallenges,
  updateParticipantHints,
  type Challenge,
  type ModeratorChallengeProgress,
} from '../../../services/firebase/challenges'
import { listParticipants, type ParticipantProfile } from '../../../services/firebase/firestore'

function formatDuration(startedAt: string | null, endedAt: string | null = null, now = 0): string {
  if (!startedAt) return 'Not started'
  const start = Date.parse(startedAt)
  const end = endedAt ? Date.parse(endedAt) : now
  if (!Number.isFinite(start) || (endedAt && !Number.isFinite(end))) return 'Unavailable'
  const seconds = Math.max(0, Math.floor((end - start) / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60
  return hours > 0
    ? `${hours}h ${minutes}m ${remainingSeconds}s`
    : `${minutes}m ${remainingSeconds}s`
}

function ModeratorParticipantsPage() {
  const [participants, setParticipants] = useState<ParticipantProfile[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [progress, setProgress] = useState<ModeratorChallengeProgress[]>([])
  const [hintsDraft, setHintsDraft] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [now, setNow] = useState(0)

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
    void Promise.all([listParticipants(), listPublishedChallenges(), listModeratorChallengeProgress()])
      .then(([loadedParticipants, loadedChallenges, loadedProgress]) => {
        if (!active) return
        setParticipants(loadedParticipants)
        setChallenges(loadedChallenges)
        setProgress(loadedProgress)
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load participants.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const progressByParticipant = useMemo(() => {
    const grouped = new Map<string, ModeratorChallengeProgress[]>()
    for (const row of progress) {
      grouped.set(row.studentUid, [...(grouped.get(row.studentUid) ?? []), row])
    }
    return grouped
  }, [progress])

  function getParticipantProgress(participantUid: string): ModeratorChallengeProgress[] {
    return progressByParticipant.get(participantUid) ?? []
  }

  function getCurrentChallenge(participantUid: string): Challenge | undefined {
    const participantProgress = getParticipantProgress(participantUid)
    return challenges.find((challenge) => !participantProgress.some(
      (row) => row.challengeId === challenge.id && row.solved,
    ))
  }

  function getHintsKey(participantUid: string, challengeId: string): string {
    return `${participantUid}:${challengeId}`
  }

  async function saveHints(participantUid: string, challenge: Challenge) {
    const key = getHintsKey(participantUid, challenge.id)
    const value = hintsDraft[key] ?? String(
      getParticipantProgress(participantUid).find((row) => row.challengeId === challenge.id)?.hintsTaken ?? 0,
    )
    const hintsTaken = Number(value)
    if (!Number.isInteger(hintsTaken) || hintsTaken < 0) {
      setSaveError('Hint count must be a non-negative whole number.')
      return
    }
    setSaveError(null)
    try {
      await updateParticipantHints(participantUid, challenge.id, hintsTaken)
      setProgress((current) => {
        const existing = current.find(
          (row) => row.studentUid === participantUid && row.challengeId === challenge.id,
        )
        if (existing) {
          return current.map((row) => row.studentUid === participantUid && row.challengeId === challenge.id
            ? { ...row, hintsTaken }
            : row)
        }
        return [...current, {
          studentUid: participantUid,
          challengeId: challenge.id,
          attemptCount: 0,
          solved: false,
          pointsAwarded: 0,
          solvedAt: null,
          startedAt: null,
          hintsTaken,
        }]
      })
    } catch (saveHintError) {
      setSaveError(saveHintError instanceof Error ? saveHintError.message : 'Could not save hint count.')
    }
  }

  function handleHintKeyDown(event: KeyboardEvent<HTMLInputElement>, participantUid: string, challenge: Challenge) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveHints(participantUid, challenge)
    }
  }

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Moderator workspace"
        title="Participants"
        description="Monitor live challenge progress and record hints given through WhatsApp."
        action={<StatusBadge tone="success">Live progress</StatusBadge>}
      />
      {error && <p className="auth-error" role="alert">{error}</p>}
      {saveError && <p className="auth-error" role="alert">{saveError}</p>}
      {loading ? (
        <section className="section-block challenge-empty-state" role="status">Loading participants…</section>
      ) : (
        <section className="participant-card-grid" aria-label="Participant progress">
          {participants.map((participant) => {
            const participantProgress = getParticipantProgress(participant.uid)
            const currentChallenge = getCurrentChallenge(participant.uid)
            const currentIndex = currentChallenge ? challenges.findIndex((challenge) => challenge.id === currentChallenge.id) : -1
            const previousChallenge = currentIndex > 0
              ? challenges[currentIndex - 1]
              : currentIndex === -1 && challenges.length > 0
                ? challenges[challenges.length - 1]
                : undefined
            const previousRow = previousChallenge
              ? participantProgress.find((row) => row.challengeId === previousChallenge.id)
              : undefined
            const currentRow = currentChallenge
              ? participantProgress.find((row) => row.challengeId === currentChallenge.id)
              : undefined
            const hintsKey = currentChallenge
              ? getHintsKey(participant.uid, currentChallenge.id)
              : ''
            return (
              <article className="participant-progress-card" key={participant.uid}>
                <div className="participant-card-heading">
                  <div className="participant-avatar" aria-hidden="true">
                    {participant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                  </div>
                  <div>
                    <strong>{participant.name}</strong>
                    <span>Class {participant.className}{participant.section}</span>
                  </div>
                  <StatusBadge tone={currentChallenge ? 'accent' : 'success'}>
                    {currentChallenge ? 'In progress' : 'Completed'}
                  </StatusBadge>
                </div>
                <div className="participant-card-current">
                  <span>Current level</span>
                  <strong>{currentChallenge ? `Level ${currentChallenge.order}: ${currentChallenge.title || 'Untitled'}` : 'All challenges completed'}</strong>
                </div>
                <dl className="participant-card-stats">
                  <div>
                    <dt>Previous level</dt>
                    <dd>{previousRow?.solvedAt ? formatDuration(previousRow.startedAt, previousRow.solvedAt, now) : '—'}</dd>
                  </div>
                  <div>
                    <dt>Current timer</dt>
                    <dd>{currentChallenge ? formatDuration(currentRow?.startedAt ?? null, null, now) : '—'}</dd>
                  </div>
                  <div>
                    <dt>Hints</dt>
                    <dd>
                      {currentChallenge ? (
                        <input
                          className="participant-hint-input"
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`Hints taken by ${participant.name}`}
                          value={hintsDraft[hintsKey] ?? String(currentRow?.hintsTaken ?? 0)}
                          onChange={(event) => setHintsDraft((current) => ({
                            ...current,
                            [hintsKey]: event.target.value,
                          }))}
                          onBlur={() => void saveHints(participant.uid, currentChallenge)}
                          onKeyDown={(event) => handleHintKeyDown(event, participant.uid, currentChallenge)}
                        />
                      ) : '—'}
                    </dd>
                  </div>
                </dl>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}

export default ModeratorParticipantsPage
