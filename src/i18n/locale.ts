import { messages } from './messages'

export const languages = {
  en: 'English',
  uz: 'O‘zbekcha',
  ru: 'Русский',
} as const
export type Locale = keyof typeof languages
export const languageStorageKey = 'pgsql-learning:language'
export const defaultLocale: Locale = 'en'

export function resolveLocale(value: string | null): Locale {
  return value && Object.hasOwn(languages, value) ? value as Locale : defaultLocale
}

type Values = Record<string, string | number>
export type CourseMessages = Record<string, string>
export type Translate = (text: string, values?: Values) => string
export function translate(locale: Locale, text: string, values?: Values, course: CourseMessages = {}) {
  const message = locale === 'en' ? text : messages.get(text)?.[locale] ??
    (Object.hasOwn(course, text) ? course[text] : text)
  return values ? message.replace(/\{([a-zA-Z]+)\}/g, (placeholder, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder) : message
}
