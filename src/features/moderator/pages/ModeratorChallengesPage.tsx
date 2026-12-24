import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import {
  FileText,
  FileUp,
  FolderUp,
  Image as ImageIcon,
  Pencil,
  Plus,
  Puzzle,
  Save,
  Trash2,
  Video,
  X,
} from 'lucide-react'
import PageHeading from '../../../components/ui/PageHeading'
import {
  deleteChallenge as deleteChallengeFromDatabase,
  getChallengeAnswer,
  getCompetitionSettings,
  listChallenges,
  saveChallenge as saveChallengeToDatabase,
  saveCompetitionTimes as saveCompetitionTimesToDatabase,
  startCompetition,
  type Challenge,
  type ChallengeAsset,
} from '../../../services/firebase/challenges'

interface ChallengeForm {
  title: string
  instructions: string
  answer: string
  assets: ChallengeAsset[]
  pendingFiles: File[]
}

type ChallengeSaveStage = 'idle' | 'loading-answer' | 'connecting' | 'uploading' | 'saving' | 'cleanup' | 'deleting'

const emptyForm: ChallengeForm = {
  title: '',
  instructions: '',
  answer: '',
  assets: [],
  pendingFiles: [],
}

function getAssetIcon(contentType: string): ReactNode {
  if (contentType.startsWith('image/')) return <ImageIcon size={17} />
  if (contentType.startsWith('video/')) return <Video size={17} />
  return <FileText size={17} />
}

function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function ModeratorChallengesPage() {
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ChallengeForm>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveStage, setSaveStage] = useState<ChallengeSaveStage>('idle')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [longWait, setLongWait] = useState(false)
  const [unlockAt, setUnlockAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [competitionStarted, setCompetitionStarted] = useState(false)
  const [competitionBusy, setCompetitionBusy] = useState(false)
  const [competitionError, setCompetitionError] = useState<string | null>(null)
  const [competitionStatus, setCompetitionStatus] = useState<string | null>(null)
  const activeEditingId = useRef<string | null>(null)

  useEffect(() => {
    if (!saving) return
    const timer = window.setTimeout(() => setLongWait(true), 15000)
    return () => window.clearTimeout(timer)
  }, [saving])

  useEffect(() => {
    let active = true
    void getCompetitionSettings()
      .then((settings) => {
        if (!active) return
        setUnlockAt(toDatetimeLocal(settings.unlockAt))
        setEndsAt(toDatetimeLocal(settings.endsAt))
        setCompetitionStarted(settings.started)
      })
      .catch((error: unknown) => {
        if (active) setCompetitionError(error instanceof Error ? error.message : 'Could not load competition settings.')
      })
    void listChallenges()
      .then((loadedChallenges) => {
        if (active) setChallenges(loadedChallenges)
      })
      .catch((error: unknown) => {
        if (active) {
          setPageError(error instanceof Error ? error.message : 'Could not load challenges from Firestore.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function saveCompetitionTimes() {
    setCompetitionBusy(true)
    setCompetitionError(null)
    setCompetitionStatus(null)
    try {
      const settings = await saveCompetitionTimesToDatabase(unlockAt, endsAt)
      setUnlockAt(toDatetimeLocal(settings.unlockAt))
      setEndsAt(toDatetimeLocal(settings.endsAt))
      setCompetitionStatus('Competition unlock and end times saved.')
    } catch (error) {
      setCompetitionError(error instanceof Error ? error.message : 'Could not save unlock time.')
    } finally {
      setCompetitionBusy(false)
    }
  }

  async function handleStartCompetition() {
    setCompetitionBusy(true)
    setCompetitionError(null)
    setCompetitionStatus(null)
    try {
      const settings = await startCompetition(unlockAt, endsAt)
      setCompetitionStarted(settings.started)
      setCompetitionStatus('Competition start confirmed.')
    } catch (error) {
      setCompetitionError(error instanceof Error ? error.message : 'Could not start competition.')
    } finally {
      setCompetitionBusy(false)
    }
  }

  const editingChallenge = challenges.find((challenge) => challenge.id === editingId)
  const displayTitle = form.title.trim()
    || `Challenge ${editingChallenge?.order ?? challenges.length + 1}`

  function startNewChallenge() {
    activeEditingId.current = null
    setEditingId(null)
    setForm({ ...emptyForm, assets: [], pendingFiles: [] })
    setFormError(null)
  }

  async function editChallenge(challenge: Challenge) {
    activeEditingId.current = challenge.id
    setEditingId(challenge.id)
    setForm({
      title: challenge.title,
      instructions: challenge.instructions,
      answer: '',
      assets: [...challenge.assets],
      pendingFiles: [],
    })
    setFormError(null)
    setPageError(null)
    setSaving(true)
    setLongWait(false)
    setSaveStage('loading-answer')
    try {
      const answer = await getChallengeAnswer(challenge.id)
      if (activeEditingId.current === challenge.id) {
        setForm((current) => ({ ...current, answer }))
      }
    } catch (error) {
      if (activeEditingId.current === challenge.id) {
        setFormError(error instanceof Error ? error.message : 'Could not load the saved answer.')
      }
    } finally {
      setSaving(false)
      setSaveStage('idle')
    }
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    if (selectedFiles.length) {
      setForm((current) => ({ ...current, pendingFiles: [...current.pendingFiles, ...selectedFiles] }))
      setFormError(null)
    }
    event.currentTarget.value = ''
  }

  function removeStoredAsset(assetId: string) {
    setForm((current) => ({
      ...current,
      assets: current.assets.filter((asset) => asset.id !== assetId),
    }))
  }

  function removePendingFile(indexToRemove: number) {
    setForm((current) => ({
      ...current,
      pendingFiles: current.pendingFiles.filter((_, index) => index !== indexToRemove),
    }))
  }

  async function saveChallenge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const answer = form.answer
    if (!answer.trim()) {
      setFormError('Add the correct answer before saving this challenge.')
      return
    }

    const challengeId = editingId ?? crypto.randomUUID()
    const challengeOrder = editingChallenge?.order ?? challenges.length + 1
    setSaving(true)
    setLongWait(false)
    setSaveStage('connecting')
    setUploadProgress(0)
    setFormError(null)
    setPageError(null)
    try {
      const savedChallenge = await saveChallengeToDatabase({
        id: challengeId,
        title: form.title.trim(),
        instructions: form.instructions.trim(),
        answer,
        assets: form.assets,
        previousAssets: editingChallenge?.assets ?? [],
        files: form.pendingFiles,
        order: challengeOrder,
        published: editingChallenge?.published ?? true,
        onProgress: (stage, percentage) => {
          setSaveStage(stage)
          if (percentage !== undefined) setUploadProgress(percentage)
        },
      })
      setChallenges((current) => {
        const withoutSaved = current.filter((challenge) => challenge.id !== savedChallenge.id)
        return [...withoutSaved, savedChallenge].sort((a, b) => a.order - b.order)
      })
      setEditingId(savedChallenge.id)
      setForm({
        title: savedChallenge.title,
        instructions: savedChallenge.instructions,
        answer,
        assets: savedChallenge.assets,
        pendingFiles: [],
      })
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save this challenge.')
      try {
        setChallenges(await listChallenges())
      } catch (refreshError) {
        setPageError(refreshError instanceof Error ? refreshError.message : 'Could not refresh the challenge list.')
      }
    } finally {
      setSaving(false)
      setSaveStage('idle')
    }
  }

  async function removeChallenge(challenge: Challenge) {
    const title = challenge.title || `Challenge ${challenge.order}`
    if (!window.confirm(`Delete "${title}" and its attachments? This cannot be undone.`)) return

    setSaving(true)
    setLongWait(false)
    setSaveStage('deleting')
    setPageError(null)
    setFormError(null)
    try {
      const remainingChallenges = challenges
        .filter((item) => item.id !== challenge.id)
        .map((item, index) => ({ ...item, order: index + 1 }))
      await deleteChallengeFromDatabase(challenge, remainingChallenges)
      setChallenges(remainingChallenges)
      if (editingId === challenge.id) startNewChallenge()
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not delete this challenge.')
      try {
        setChallenges(await listChallenges())
      } catch (refreshError) {
        setPageError(`${error instanceof Error ? error.message : 'Could not delete this challenge.'} ${refreshError instanceof Error ? refreshError.message : 'Could not refresh the challenge list.'}`)
      }
    } finally {
      setSaving(false)
      setSaveStage('idle')
    }
  }

  const saveStatus = {
    idle: 'Challenge data is saved to Firestore when submitted.',
    'loading-answer': 'Loading the saved answer…',
    connecting: 'Checking the Firestore connection…',
    uploading: 'Uploading attachments to Supabase Storage…',
    saving: 'Saving the challenge and answer to Firestore…',
    cleanup: 'Removing deleted attachments…',
    deleting: 'Deleting the challenge and its attachments…',
  }[saveStage]

  return (
    <div className="content-stack">
      <PageHeading
        eyebrow="Moderator workspace"
        title="Challenge editor"
        description={
          competitionStarted
            ? 'The competition is live. New challenges remain available for students and are appended to the challenge sequence.'
            : 'Create and organize the puzzles students will solve.'
        }
        action={<span className="challenge-editor-badge">Firestore + Supabase Storage</span>}
      />

      {pageError && <p className="auth-error" role="alert">{pageError}</p>}
      <section className="section-block competition-unlock-panel">
        <div>
          <p className="eyebrow">Competition start</p>
          <h2>Competition schedule</h2>
          <p>Set the absolute first-challenge unlock and competition end times, then start the competition.</p>
        </div>
        <div className="competition-unlock-controls">
          <label>
            <span>Unlock date and time</span>
            <input
              type="datetime-local"
              value={unlockAt}
              onChange={(event) => setUnlockAt(event.target.value)}
              disabled={competitionBusy}
            />
          </label>
          <label>
            <span>End date and time</span>
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
              disabled={competitionBusy}
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => void saveCompetitionTimes()}
            disabled={competitionBusy || !unlockAt || !endsAt}
          >
            Save times
          </button>
          <button
            className="button button-primary"
            type="button"
            onClick={() => void handleStartCompetition()}
            disabled={competitionBusy || !unlockAt || !endsAt || competitionStarted}
          >
            {competitionStarted ? 'Competition started' : 'Start Competition'}
          </button>
        </div>
        {competitionError && <p className="auth-error" role="alert">{competitionError}</p>}
        {competitionStatus && <p className="form-note" role="status">{competitionStatus}</p>}
      </section>
      <section className="challenge-editor-layout">
        <aside className="section-block challenge-list-panel" aria-label="Challenge list">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Challenge library</p>
              <h2>Your challenges</h2>
            </div>
            <div className="challenge-total" aria-label={`${challenges.length} challenges total`}>
              <strong>{challenges.length}</strong>
              <span>Total</span>
            </div>
          </div>
          <button className="button button-primary challenge-new-button" type="button" onClick={startNewChallenge} disabled={saving}>
            <Plus size={16} /> New challenge
          </button>
          {loading ? (
            <div className="challenge-upload-empty" role="status">Loading challenges…</div>
          ) : challenges.length === 0 ? (
            <div className="challenge-empty-state">
              <span className="challenge-empty-icon"><Puzzle size={19} /></span>
              <strong>No challenges yet</strong>
              <span>Create a challenge to start building your library.</span>
            </div>
          ) : (
            <div className="challenge-list">
              {challenges.map((challenge, index) => (
                <article className={`challenge-list-item${editingId === challenge.id ? ' selected' : ''}`} key={challenge.id}>
                  <button className="challenge-list-select" type="button" disabled={saving} onClick={() => void editChallenge(challenge)}>
                    <span className="challenge-list-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="challenge-list-copy">
                      <strong>{challenge.title || `Challenge ${index + 1}`}</strong>
                      <span>{challenge.assets.length} attachment{challenge.assets.length === 1 ? '' : 's'}</span>
                    </span>
                    <Pencil size={15} />
                  </button>
                  <button
                    className="challenge-delete-button"
                    type="button"
                    disabled={saving}
                    aria-label={`Delete ${challenge.title || `Challenge ${index + 1}`}`}
                    onClick={() => void removeChallenge(challenge)}
                  >
                    <Trash2 size={15} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </aside>

        <form className="section-block challenge-form" onSubmit={(event) => void saveChallenge(event)}>
          <div className="section-heading-row">
            <div>
              <h2>{displayTitle}</h2>
            </div>
            {editingId && (
              <button className="icon-button" type="button" onClick={startNewChallenge} aria-label="Close challenge editor">
                <X size={17} />
              </button>
            )}
          </div>

          <label className="challenge-field">
            <span>Title <span className="field-optional">Optional</span></span>
            <input
              name="challenge-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder={`Leave blank to use “${displayTitle}”`}
              maxLength={100}
            />
            <small>Leave blank to use the challenge number automatically.</small>
          </label>

          <label className="challenge-field">
            <span>Instructions</span>
            <textarea
              value={form.instructions}
              onChange={(event) => setForm((current) => ({ ...current, instructions: event.target.value }))}
              placeholder="Explain the puzzle or what students should do."
              rows={4}
            />
          </label>

          <fieldset className="challenge-attachments">
            <legend>Challenge files</legend>
            <p>Add images, videos, documents, or a folder of supporting files. Uploaded files are public challenge content.</p>
            <div className="challenge-upload-actions">
              <label className="button button-secondary challenge-picker">
                <FileUp size={16} /> Add files
                <input type="file" multiple onChange={addFiles} aria-label="Add challenge files" />
              </label>
              <label className="button button-secondary challenge-picker">
                <FolderUp size={16} /> Add folder
                <input
                  type="file"
                  multiple
                  onChange={addFiles}
                  aria-label="Add a challenge folder"
                  ref={(input) => input?.setAttribute('webkitdirectory', '')}
                />
              </label>
            </div>
            {form.assets.length + form.pendingFiles.length > 0 ? (
              <ul className="challenge-asset-list">
                {form.assets.map((asset) => (
                  <li className="challenge-asset" key={asset.id}>
                    <span className="challenge-asset-icon">{getAssetIcon(asset.contentType)}</span>
                    <span className="challenge-asset-copy">
                      <strong>{asset.relativePath || asset.name}</strong>
                      <span>{formatFileSize(asset.size)}</span>
                    </span>
                    <button className="icon-button" type="button" onClick={() => removeStoredAsset(asset.id)} aria-label={`Remove ${asset.name}`}>
                      <X size={15} />
                    </button>
                  </li>
                ))}
                {form.pendingFiles.map((file, index) => (
                  <li className="challenge-asset" key={`${file.name}-${file.lastModified}-${index}`}>
                    <span className="challenge-asset-icon">{getAssetIcon(file.type)}</span>
                    <span className="challenge-asset-copy">
                      <strong>{file.webkitRelativePath || file.name}</strong>
                      <span>{formatFileSize(file.size)} · Pending upload</span>
                    </span>
                    <button className="icon-button" type="button" onClick={() => removePendingFile(index)} aria-label={`Remove ${file.name}`}>
                      <X size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="challenge-upload-empty">No files attached</div>
            )}
          </fieldset>

          <label className="challenge-field">
            <span>Correct answer</span>
            <input
              type="text"
              value={form.answer}
              onChange={(event) => {
                setForm((current) => ({ ...current, answer: event.target.value }))
                setFormError(null)
              }}
              placeholder="Enter the answer students must submit"
              autoComplete="off"
              required
            />
            <small>The answer is stored separately from student-visible challenge data.</small>
          </label>

          {formError && <p className="auth-error" role="alert">{formError}</p>}
          <div className="challenge-form-footer">
            <span role={saving ? 'status' : undefined}>
              {saveStatus}{saveStage === 'uploading' ? ` ${uploadProgress}%` : ''}
            </span>
            <button className="button button-primary" type="submit" disabled={saving || loading}>
              <Save size={16} /> {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add challenge'}
            </button>
          </div>
          {longWait && saving && (
            <p className="form-note" role="status">
              The current service has not acknowledged this operation yet. Check your connection and keep this page open; avoid submitting again while it is pending.
            </p>
          )}
        </form>
      </section>
    </div>
  )
}

export default ModeratorChallengesPage
