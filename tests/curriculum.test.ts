import { describe, expect, test } from 'vitest'
import { advanced } from '../src/content/advanced'
import { beginner } from '../src/content/beginner'
import { chapters, curriculum, topicById } from '../src/content/curriculum'
import { datasets } from '../src/content/datasets'
import { intermediate } from '../src/content/intermediate'
import { loadLesson } from '../src/content/lessons'
import { applyCompletion, emptyProgress, lessonStatus, nextTopic, parseProgress, quizScore, readProgress, storageKey } from '../src/progress'

const authored = [...beginner, ...intermediate, ...advanced]
const intro = beginner[0]
const firstTopic = curriculum[0]

describe('curriculum contract', () => {
  test('30 complete lessons with unique IDs, resolvable references and no cycles', async () => {
    expect(chapters).toHaveLength(10)
    expect(curriculum).toHaveLength(30)
    expect(new Set(curriculum.map(topic => topic.id)).size).toBe(curriculum.length)
    expect(new Set(curriculum.map(topic => topic.slug)).size).toBe(curriculum.length)
    expect(new Set(authored.map(lesson => lesson.topicId))).toEqual(new Set(topicById.keys()))
    expect(new Set(authored.flatMap(lesson => lesson.exercises.map(exercise => exercise.id))).size).toBe(60)

    const visited = new Set<string>()
    for (const topic of curriculum) {
      expect(chapters.some(chapter => chapter.id === topic.chapter)).toBe(true)
      expect(new Set(topic.objectives).size).toBeGreaterThanOrEqual(2)
      expect(topic.objectives.every(item => item.trim())).toBe(true)
      // The published order must be topological, which also rules out cycles.
      for (const id of topic.prerequisites) expect(visited.has(id)).toBe(true)
      visited.add(topic.id)
      const content = await loadLesson(topic.id, topic.chapter)
      expect(datasets[content.dataset]).toBeDefined()
      expect(content.exercises).toHaveLength(2)
      expect(content.quiz).toHaveLength(10)
      expect(new Set(content.quiz.map(question => question.prompt)).size).toBe(10)
      expect(content.quiz.some(question => question.sql?.trim())).toBe(true)
      expect(content.reference).toBeTruthy()
      expect(content.guide.sections.length).toBeGreaterThanOrEqual(2)
      for (const [heading, ...paragraphs] of content.guide.sections) {
        expect(heading.trim()).toBeTruthy()
        expect(paragraphs.every(paragraph => paragraph.trim())).toBe(true)
        expect(paragraphs.length).toBeGreaterThan(0)
      }
      const { model, check } = content.guide
      expect(model.title.trim()).toBeTruthy()
      expect(model.instruction.trim()).toBeTruthy()
      expect(model.cases.length).toBeGreaterThanOrEqual(2)
      expect(new Set(model.cases.map(item => item.label)).size).toBe(model.cases.length)
      for (const alternative of model.parameter?.alternatives ?? []) {
        expect(alternative.cases.map(item => item.label)).toEqual(model.cases.map(item => item.label))
        expect(alternative.value).not.toBe(model.parameter!.initial)
      }
      expect(check.question.trim()).toBeTruthy()
      expect(check.options.length).toBeGreaterThanOrEqual(2)
      expect(check.options[check.correct]).toBeDefined()
      expect(check.options.every(([label, feedback]) => label.trim() && feedback.trim())).toBe(true)
      expect(content.guide.prediction.question.trim()).toBeTruthy()
      expect(content.guide.prediction.explanation.trim()).toBeTruthy()
      const { definition, terms, rule, sql, explanation } = content.concept
      expect(new Set(terms.map(([term]) => term)).size).toBe(terms.length)
      expect(terms.length).toBeGreaterThanOrEqual(2)
      expect(terms.every(([term, meaning]) => term.trim() && meaning.trim())).toBe(true)
      for (const field of [definition, rule, sql, explanation, content.application, content.syntax, content.mistake, content.example.sql, content.example.explanation]) {
        expect(field.trim()).not.toBe('')
      }
      for (const exercise of content.exercises) {
        for (const value of [exercise.title, exercise.scenario, exercise.task, exercise.starter, exercise.solution, exercise.explanation, ...exercise.hints]) {
          expect(value.trim()).not.toBe('')
        }
      }
      for (const question of content.quiz) {
        expect(question.explanation).toBeTruthy()
        expect(new Set(question.options).size).toBe(question.options.length)
        expect(question.correct.length).toBeGreaterThan(0)
        expect(new Set(question.correct).size).toBe(question.correct.length)
        expect(question.correct.every(index => question.options[index])).toBe(true)
      }
    }
  })
})

describe('progress', () => {
  test('only the introductory lesson starts available', () => {
    const progress = emptyProgress()
    expect(curriculum.filter(topic => lessonStatus(topic, progress) === 'Available')).toEqual([firstTopic])
    expect(nextTopic(progress)).toBe(firstTopic)
  })

  test('requires every exercise and a passing quiz, then preserves completion', () => {
    const progress = { ...emptyProgress(), started: [intro.topicId], passedExercises: intro.exercises.map(exercise => exercise.id) }
    expect(lessonStatus(firstTopic, progress)).toBe('In progress')
    expect(applyCompletion(progress, intro).completed).toEqual([])
    const passing = { ...progress, quizzes: { [intro.topicId]: { attempts: 1, best: 80 } } }
    expect(applyCompletion({ ...passing, passedExercises: passing.passedExercises.slice(0, 1) }, intro).completed).toEqual([])
    const complete = applyCompletion(passing, intro)
    expect(lessonStatus(firstTopic, complete)).toBe('Completed')
    expect(nextTopic(complete)?.id).toBe('postgresql-syntax')
    expect(applyCompletion({ ...complete, quizzes: {} }, intro).completed).toEqual([intro.topicId])
  })

  test('teaches types before retrieval and preserves prior work across the reorder', () => {
    const topic = topicById.get('select-columns')!
    const base = { ...emptyProgress(), completed: ['relational-tables', 'postgresql-syntax'] }
    expect(nextTopic(base)?.id).toBe('create-table')
    expect(lessonStatus(topic, base)).toBe('Locked')
    expect(lessonStatus(topic, { ...base, completed: [...base.completed, 'create-table'] })).toBe('Available')

    const { curriculumRevision, ...old } = base
    const started = parseProgress(JSON.stringify({ ...old, started: ['select-columns'] }))
    expect(lessonStatus(topic, started)).toBe('In progress')
    expect(parseProgress(JSON.stringify(started))).toEqual(started)
    const finished = parseProgress(JSON.stringify({ ...old, completed: [...old.completed, 'select-columns', 'aliases-distinct'] }))
    expect(finished.completed).toEqual([...old.completed, 'select-columns', 'aliases-distinct'])
    expect(lessonStatus(topicById.get('create-table')!, finished)).toBe('Available')
    expect(parseProgress(JSON.stringify(finished))).toEqual(finished)
    const joinsEnd = curriculum.findIndex(item => item.id === 'multiple-self-joins')
    const throughJoins = curriculum.slice(0, joinsEnd + 1).map(item => item.id)
    const writes = topicById.get('insert-returning')!
    expect(lessonStatus(writes, { ...base, completed: throughJoins })).toBe('Locked')
    const priorWriter = parseProgress(JSON.stringify({ ...old, completed: throughJoins.filter(id => id !== 'create-table'), started: ['insert-returning'] }))
    expect(lessonStatus(writes, priorWriter)).toBe('In progress')
    expect(lessonStatus(topicById.get('constraints')!, priorWriter)).toBe('Available')
  })

  test('requires both branches at a junction', () => {
    const topic = topicById.get('subqueries')!
    const progress = { ...emptyProgress(), completed: ['case-aggregation'] }
    expect(lessonStatus(topic, progress)).toBe('Locked')
    expect(lessonStatus(topic, { ...progress, completed: [...progress.completed, 'multiple-self-joins'] })).toBe('Available')
  })

  test('grades multiple-choice answers as exact sets', () => {
    const answers = intro.quiz.map(question => [...question.correct].reverse())
    expect(quizScore(intro.quiz, answers)).toEqual({ correct: 10, percent: 100 })
    answers[1] = []
    answers[2] = [0]
    expect(quizScore(intro.quiz, answers)).toEqual({ correct: 8, percent: 80 })
    answers[6] = [0, 1, 2]
    expect(quizScore(intro.quiz, answers)).toEqual({ correct: 7, percent: 70 })
  })

  test('round-trips versioned progress and rejects malformed data', () => {
    const progress = { ...emptyProgress(), started: [intro.topicId], lastLesson: intro.topicId,
      drafts: { 'read-categories': 'SELECT name FROM categories' }, theme: 'dark' as const }
    const encoded = JSON.stringify(progress)
    expect(parseProgress(encoded)).toEqual(progress)
    expect(readProgress({ getItem: key => key === storageKey ? encoded : null })).toEqual(progress)
    expect(readProgress({ getItem: () => null })).toEqual(emptyProgress())
    expect(() => parseProgress('oops')).toThrow()
    expect(() => parseProgress(JSON.stringify({ ...progress, version: 7 }))).toThrow(/supported/)
    expect(() => parseProgress(JSON.stringify({ ...progress, quizzes: { [intro.topicId]: { attempts: 1, best: 900 } } }))).toThrow(/score/)
    expect(parseProgress(JSON.stringify({ ...progress, completed: ['jsonb'] })).completed).toEqual([])
  })

  test('loads former project backups and counts only the remaining lessons and exercises', () => {
    const lessons = curriculum.map(topic => topic.id)
    const passed = intro.exercises[0].id
    const prior = { ...emptyProgress(),
      completed: [...lessons, 'commerce-project'],
      lastLesson: 'commerce-project',
      quizzes: { 'commerce-project': { attempts: 1, best: 80 }, [intro.topicId]: { attempts: 1, best: 90 } },
      passedExercises: [passed, 'project-revenue-days', 'project-customer-rank', 'project-write-daily-metric'],
      solvedLeetCode: [1251, 3570],
      drafts: { 'project-revenue-days': 'SELECT 1;' },
    }
    const restored = parseProgress(JSON.stringify(prior))
    expect(restored.completed).toEqual(lessons)
    expect(restored.lastLesson).toBeNull()
    expect(restored.quizzes).toEqual({ [intro.topicId]: { attempts: 1, best: 90 } })
    expect(restored.passedExercises).toEqual([passed])
    expect(restored.solvedLeetCode).toEqual(prior.solvedLeetCode)
    expect(restored.drafts).toEqual(prior.drafts)
    expect(nextTopic(restored)).toBeUndefined()
  })
})
