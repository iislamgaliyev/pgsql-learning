import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultLocale, languageStorageKey, resolveLocale, translate, type Locale, type Translate } from './locale'
import type { CourseMessages } from './locale'

const LocaleContext = createContext<{
  locale: Locale
  requested: Locale
  loading: boolean
  failed: boolean
  setLocale(locale: Locale): void
  t: Translate
} | null>(null)

const courseLoaders = import.meta.glob<CourseMessages>('./course/*/*.json', { import: 'default' })
const english = { locale: defaultLocale, course: {} as CourseMessages }

async function loadCourse(locale: Exclude<Locale, 'en'>): Promise<CourseMessages> {
  const lists = Object.entries(courseLoaders).filter(([path]) => path.startsWith('./course/' + locale + '/'))
  const parts = await Promise.all(lists.map(([, load]) => load()))
  return Object.assign({}, ...parts)
}

function readLocale() {
  try { return resolveLocale(window.localStorage.getItem(languageStorageKey)) } catch { return defaultLocale }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState(() => ({ locale: readLocale() }))
  const [{ locale, course }, setActive] = useState(english)
  const [failure, setFailure] = useState<typeof request>()
  const requested = request.locale
  const failed = failure === request
  const loading = requested !== locale && !failed

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  useEffect(() => {
    let current = true
    if (request.locale === 'en') setActive(english)
    else {
      void loadCourse(request.locale).then(course => {
        if (current) setActive({ locale: request.locale, course })
      }).catch(() => {
        if (current) setFailure(request)
      })
    }
    return () => { current = false }
  }, [request])
  useEffect(() => {
    function synchronize(event: StorageEvent) {
      if (event.key === languageStorageKey || event.key === null) setRequest({ locale: readLocale() })
    }
    window.addEventListener('storage', synchronize)
    return () => window.removeEventListener('storage', synchronize)
  }, [])

  const t: Translate = useMemo(() => (text, values) => translate(locale, text, values, course), [locale, course])
  const value = {
    locale, requested, loading, failed, t,
    setLocale(next: Locale) {
      setRequest({ locale: next })
      try { window.localStorage.setItem(languageStorageKey, next) } catch { /* Keep the choice in memory. */ }
    },
  }
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useI18n() {
  const value = useContext(LocaleContext)
  if (!value) throw new Error('The language provider is unavailable.')
  return value
}
