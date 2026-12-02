import { describe, expect, test } from 'vitest'
import { advanced } from '../src/content/advanced'
import { beginner } from '../src/content/beginner'
import { chapters, curriculum } from '../src/content/curriculum'
import { decisions } from '../src/content/decisions'
import { practiceByLesson } from '../src/content/extra-practice'
import { intermediate } from '../src/content/intermediate'
import { northwindLessons } from '../src/content/northwind-lessons'
import type { Lesson } from '../src/content/types'
import { resolveLocale, translate, type CourseMessages } from '../src/i18n/locale'
import { messages } from '../src/i18n/messages'

const lessons = [...beginner, ...intermediate, ...advanced]
const parts = import.meta.glob<CourseMessages>('../src/i18n/course/*/*.json', { eager: true, import: 'default' })

function authoredText(lesson: Lesson): string[] {
  const { concept, guide, topicId } = lesson
  const { model, prediction, check } = guide
  const cases = [...model.cases, ...model.parameter?.alternatives.flatMap(item => item.cases) ?? []]
  const decision = decisions[topicId]
  const northwind = northwindLessons[topicId]
  const practice = practiceByLesson[topicId]
  return [
    concept.definition, concept.rule, concept.explanation, ...concept.terms.flat(),
    lesson.application, lesson.mistake, lesson.example.explanation,
    guide.opening, ...guide.sections.flat(), model.title, model.instruction,
    ...cases.flatMap(item => [item.label, item.explanation, ...('reason' in item.result ? [item.result.reason] : [])]),
    ...(guide.figure ? [guide.figure.alt, guide.figure.caption] : []),
    ...(model.parameter ? [model.parameter.label, model.parameter.initial, ...model.parameter.alternatives.map(item => item.value)] : []),
    prediction.question, prediction.explanation, check.question, ...check.options.flat(),
    ...lesson.exercises.flatMap(item => [item.title, item.scenario, item.task, ...item.hints, item.explanation]),
    ...lesson.quiz.flatMap(item => [item.prompt, ...item.options, item.explanation]),
    decision.question, decision.explanation, ...Object.values(decision.perspectives),
    northwind.scenario, northwind.brief, northwind.probe,
    ...northwind.examples.flatMap(item => [item.title, item.observation]),
    practice.homework, ...practice.problems.map(item => item.focus), ...(practice.local ? [practice.local.title] : []),
  ]
}

describe('language catalogs', () => {
  test('defaults to English for missing or unsupported settings and interpolates translations', () => {
    for (const value of [null, '', 'fr', 'ru-RU', 'constructor', '__proto__']) expect(resolveLocale(value)).toBe('en')
    expect(resolveLocale('uz')).toBe('uz')
    expect(resolveLocale('ru')).toBe('ru')
    expect(translate('en', 'Question {number} of {total}', { number: 2, total: 10 })).toBe('Question 2 of 10')
    expect(translate('ru', 'Question {number} of {total}', { number: 2, total: 10 })).toBe('Вопрос 2 из 10')
    expect(translate('uz', 'Question {number} of {total}', { number: 2, total: 10 })).toBe('10 savoldan 2-savol')
  })

  for (const locale of ['uz', 'ru'] as const) {
    test('covers all lesson reading, labs, and quizzes in ' + locale, () => {
      const catalog: CourseMessages = Object.assign({}, ...Object.entries(parts).filter(([path]) =>
        path.includes('/course/' + locale + '/')).map(([, fields]) => fields))
      const sources = [
        ...chapters.map(chapter => chapter.title),
        ...curriculum.flatMap(topic => [topic.title, topic.description, ...topic.objectives]),
        ...lessons.flatMap(authoredText),
      ]
      for (const source of new Set(sources)) {
        expect(messages.has(source) || Boolean(catalog[source]?.trim()), source).toBe(true)
        const localized = translate(locale, source, undefined, catalog)
        const inlineCode = (text: string) => (text.match(/`[^`]+`/g) ?? []).sort()
        expect(inlineCode(localized), source).toEqual(inlineCode(source))
        expect(localized, source).not.toMatch(/[Qq][XxQq][QqXx]\s*\d|[Xx][Yy][Zz]\s*\d|[Zz][Zz][Qq]\s*\d|<unk>|�/)
      }
      for (const lesson of lessons) {
        for (const question of lesson.quiz) {
          const options = question.options.map(option => translate(locale, option, undefined, catalog).toLocaleLowerCase(locale))
          expect(new Set(options).size, question.prompt).toBe(options.length)
        }
      }
    })
  }
})
