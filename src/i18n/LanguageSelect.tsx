import { useId } from 'react'
import { Languages } from 'lucide-react'
import { languages, resolveLocale } from './locale'
import { useI18n } from './LocaleProvider'

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { locale, requested, loading, setLocale, t } = useI18n()
  const id = useId()
  return <label className={compact ? 'language-switch' : 'field'}>
    {compact && <Languages size={16} aria-hidden="true" />}
    <span id={id} className={compact ? 'sr-only' : undefined}>{t('Language')}</span>
    <select value={loading ? requested : locale} aria-labelledby={id} aria-busy={loading || undefined}
      onChange={event => setLocale(resolveLocale(event.target.value))}>
      {Object.entries(languages).map(([value, name]) => <option key={value} value={value} lang={value}>{name}</option>)}
    </select>
  </label>
}
