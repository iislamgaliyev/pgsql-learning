import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { emptyProgress, parseProgress, readProgress, storageKey, type Progress } from './progress'

interface ProgressContextValue {
  progress: Progress
  storageMessage: string
  update: (change: (value: Progress) => Progress) => void
  replace: (value: Progress) => void
  reset: () => void
}

const ProgressContext = createContext<ProgressContextValue | null>(null)

function initialState() {
  try {
    return { progress: readProgress(window.localStorage), message: '' }
  } catch (error) {
    return { progress: emptyProgress(), message: error instanceof DOMException
      ? 'Browser storage is unavailable. Export your progress before closing this tab.'
      : 'Saved progress could not be read. You can import a valid backup in Settings.' }
  }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(initialState)
  const [progress, setProgress] = useState(initial.progress)
  const [storageMessage, setStorageMessage] = useState(initial.message)
  const current = useRef(progress)
  const unsaved = useRef(false)

  const replace = useCallback((value: Progress) => {
    current.current = value
    setProgress(value)
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
      unsaved.current = false
      setStorageMessage('')
    } catch {
      unsaved.current = true
      setStorageMessage('Browser storage is unavailable. Export your progress before closing this tab.')
    }
  }, [])

  const update = useCallback((change: (value: Progress) => Progress) => {
    let latest = current.current
    if (!unsaved.current) {
      try { latest = readProgress(window.localStorage) } catch { /* Keep the in-memory state. */ }
    }
    const next = change(latest)
    if (next !== latest) replace(next)
  }, [replace])

  const reset = useCallback(() => {
    update(value => ({ ...emptyProgress(), theme: value.theme }))
  }, [update])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return
      try {
        const value = event.newValue === null ? emptyProgress() : parseProgress(event.newValue)
        if (unsaved.current) return
        current.current = value
        setProgress(value)
        setStorageMessage('')
      } catch { /* Invalid external writes do not interrupt a study session. */ }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    const syncTheme = () => {
      document.documentElement.dataset.theme = progress.theme === 'system' ? (scheme.matches ? 'dark' : 'light') : progress.theme
    }
    syncTheme()
    scheme.addEventListener('change', syncTheme)
    return () => scheme.removeEventListener('change', syncTheme)
  }, [progress.theme])

  const value = useMemo(() => ({ progress, storageMessage, update, replace, reset }), [progress, storageMessage, update, replace, reset])
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const context = useContext(ProgressContext)
  if (!context) throw new Error('Progress is unavailable outside the app provider.')
  return context
}
