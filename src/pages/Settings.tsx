import { useI18n } from '../i18n/LocaleProvider'
import { LanguageSelect } from '../i18n/LanguageSelect'
import { useRef, useState } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { parseProgress, type Theme } from '../progress'
import { useProgress } from '../progress-context'

export default function Settings() {
  const { t } = useI18n()
  const { progress, update, replace, reset } = useProgress()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [importCounts, setImportCounts] = useState({ lessons: 0, problems: 0 })
  const resetDialog = useRef<HTMLDialogElement>(null)
  const importDialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const pending = useRef<ReturnType<typeof parseProgress> | null>(null)

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'pgsql-learning-progress.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setError('')
    setMessage('Progress exported.')
  }

  async function read(file: File) {
    setError('')
    setMessage('')
    try {
      if (file.size > 5_000_000) throw new Error('Choose a progress JSON file smaller than 5 MB.')
      pending.current = parseProgress(await file.text())
      setImportCounts({ lessons: pending.current.completed.length, problems: pending.current.solvedLeetCode.length })
      importDialog.current?.showModal()
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'This file does not contain valid JSON.' : cause instanceof Error ? cause.message : 'Could not read this file.')
    }
  }

  return <main id="main" className="page reading-width">
    <header className="page-intro"><h1>{t("Settings")}</h1><p className="lede">{t("Choose your language and theme, and manage progress saved in this browser.")}</p></header>
    <section className="panel settings-panel">
      <h2>{t("Language")}</h2>
      <LanguageSelect />
    </section>
    <section className="panel settings-panel">
      <h2>{t("Appearance")}</h2>
      <label className="field"><span id="theme-label">{t("Theme")}</span><select aria-labelledby="theme-label" value={progress.theme} onChange={event => {
        const theme = event.target.value as Theme
        update(value => ({ ...value, theme }))
      }}><option value="system">{t("Match device")}</option><option value="light">{t("Light")}</option><option value="dark">{t("Dark")}</option></select></label>
    </section>
    <section className="panel settings-panel">
      <h2>{t("Learning data")}</h2><p>{t("Your progress is saved in this browser. Export a backup before clearing browser data or switching devices.")}</p>
      <div className="actions">
        <button className="button" onClick={download}><Download size={17} /> {" "}{t("Export Progress")}</button>
        <button className="button" onClick={() => fileInput.current?.click()}><Upload size={17} /> {" "}{t("Import Progress")}</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void read(file)
        }} />
        <button className="button danger" onClick={() => resetDialog.current?.showModal()}><Trash2 size={17} /> {" "}{t("Reset Progress")}</button>
      </div>
      {message && <p className="success-text" role="status">{t(message)}</p>}
      {error && <p className="error-text" role="alert">{t(error)}</p>}
    </section>
    <dialog className="dialog confirm" ref={resetDialog} aria-labelledby="reset-heading">
      <h2 id="reset-heading">{t("Reset your course progress?")}</h2><p>{t("This clears completed lessons, exercise results, quiz scores, solved LeetCode problems, and SQL drafts.")}</p>
      <div className="actions"><button className="button" onClick={() => resetDialog.current?.close()} autoFocus>{t("Cancel")}</button>
        <button className="button danger" onClick={() => { reset(); resetDialog.current?.close(); setError(''); setMessage('Progress reset.') }}>{t("Reset Progress")}</button></div>
    </dialog>
    <dialog className="dialog confirm" ref={importDialog} aria-labelledby="import-heading" onClose={() => { pending.current = null }}>
      <h2 id="import-heading">{t("Replace your saved progress?")}</h2><p>{t("This backup contains {lessons} completed lessons and {problems} solved LeetCode problems. Importing replaces the progress and theme in this browser.", importCounts)}</p>
      <div className="actions"><button className="button" onClick={() => importDialog.current?.close()} autoFocus>{t("Cancel")}</button>
        <button className="button primary" onClick={() => {
          if (pending.current) replace(pending.current)
          importDialog.current?.close()
          setMessage('Progress imported.')
        }}>{t("Import and replace")}</button></div>
    </dialog>
  </main>
}
