import { curriculum, topicById } from './content/curriculum'
import { problems, type ProblemId } from './content/leetcode'
import type { Lesson, Question, Topic } from './content/types'

export const storageKey = 'pgsql-learning:v1'
export type Theme = 'system' | 'light' | 'dark'
export type LessonStatus = 'Locked' | 'Available' | 'In progress' | 'Completed'
export interface Progress {
  version: 1
  curriculumRevision: 2
  retainedAccess?: string[]
  started: string[]
  completed: string[]
  passedExercises: string[]
  solvedLeetCode: ProblemId[]
  quizzes: Record<string, { attempts: number; best: number }>
  lastLesson: string | null
  lastActivity: string | null
  drafts: Record<string, string>
  theme: Theme
}
export function emptyProgress(): Progress {
  return { version: 1, curriculumRevision: 2, started: [], completed: [], passedExercises: [], solvedLeetCode: [], quizzes: {}, lastLesson: null, lastActivity: null, drafts: {}, theme: 'system' }
}

export function setProblemSolved(progress: Progress, id: ProblemId, solved: boolean): Progress {
  if (progress.solvedLeetCode.includes(id) === solved) return progress
  return { ...progress, lastActivity: new Date().toISOString(),
    solvedLeetCode: solved ? [...progress.solvedLeetCode, id] : progress.solvedLeetCode.filter(item => item !== id) }
}
export const passMark = 80
const stringList = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const idList = (values: string[]) => [...new Set(values.filter(id => topicById.has(id)))]
const retiredExerciseIds = new Set(['project-revenue-days', 'project-customer-rank', 'project-write-daily-metric'])

export function parseProgress(text: string): Progress {
  const raw: unknown = JSON.parse(text)
  if (!object(raw) || raw.version !== 1 || (raw.curriculumRevision !== undefined && raw.curriculumRevision !== 2) ||
    (raw.retainedAccess !== undefined && !stringList(raw.retainedAccess)) || !stringList(raw.started) || !stringList(raw.completed) ||
    !stringList(raw.passedExercises) || !object(raw.quizzes) || !object(raw.drafts) ||
    !(raw.lastLesson === null || typeof raw.lastLesson === 'string') ||
    !(raw.lastActivity === null || (typeof raw.lastActivity === 'string' && Number.isFinite(Date.parse(raw.lastActivity)))) ||
    (raw.theme !== 'system' && raw.theme !== 'dark' && raw.theme !== 'light')) {
    throw new Error('This file is not a supported pgsql-learning progress export.')
  }
  const solved = raw.solvedLeetCode === undefined ? [] : raw.solvedLeetCode
  if (!Array.isArray(solved) || !solved.every((id): id is ProblemId =>
    typeof id === 'number' && Number.isSafeInteger(id) && Object.hasOwn(problems, id))) {
    throw new Error('The file contains an invalid LeetCode problem ID.')
  }
  const quizzes: Progress['quizzes'] = {}
  for (const [id, score] of Object.entries(raw.quizzes)) {
    if (!object(score) || typeof score.attempts !== 'number' || !Number.isSafeInteger(score.attempts) || score.attempts < 1 ||
      typeof score.best !== 'number' || !Number.isInteger(score.best) || score.best < 0 || score.best > 100) {
      throw new Error('The file contains an invalid quiz score.')
    }
    if (topicById.has(id)) quizzes[id] = { attempts: score.attempts, best: score.best }
  }
  const drafts: Record<string, string> = Object.create(null)
  for (const [id, draft] of Object.entries(raw.drafts)) {
    if (typeof draft !== 'string' || draft.length > 40_000) throw new Error('The file contains an invalid SQL draft.')
    drafts[id] = draft
  }
  const claimed = new Set(idList(raw.completed))
  // The former track introduced types after writes. Preserve the two entry
  // points learners had already reached, without marking skipped work as done.
  const retained = raw.curriculumRevision === undefined ? [...raw.started, ...claimed] : raw.retainedAccess ?? []
  const retainedAccess = [...previousGates.keys()].filter(id => retained.includes(id) && claimed.has(previousGates.get(id)!))
  const completed: string[] = []
  for (const topic of curriculum) {
    if (claimed.has(topic.id) && prerequisitesMet(topic, completed, retainedAccess)) completed.push(topic.id)
  }
  return {
    version: 1, curriculumRevision: 2, ...(retainedAccess.length ? { retainedAccess } : {}),
    started: idList([...raw.started, ...completed]), completed,
    passedExercises: [...new Set(raw.passedExercises.filter(id => !retiredExerciseIds.has(id)))],
    quizzes, solvedLeetCode: [...new Set(solved)], lastLesson: raw.lastLesson && topicById.has(raw.lastLesson) ? raw.lastLesson : null,
    lastActivity: raw.lastActivity, drafts, theme: raw.theme,
  }
}

export function readProgress(storage: Pick<Storage, 'getItem'>) {
  const raw = storage.getItem(storageKey)
  return raw === null ? emptyProgress() : parseProgress(raw)
}

const previousGates = new Map([
  ['select-columns', 'postgresql-syntax'],
  ['insert-returning', 'multiple-self-joins'],
])

function prerequisitesMet(topic: Topic, completed: string[], retainedAccess: string[] = []) {
  const previous = previousGates.get(topic.id)
  if (previous && retainedAccess.includes(topic.id) && completed.includes(previous)) return true
  return topic.prerequisites.every(id => completed.includes(id))
}

export function lessonStatus(topic: Topic, progress: Progress): LessonStatus {
  if (progress.completed.includes(topic.id)) return 'Completed'
  if (!prerequisitesMet(topic, progress.completed, progress.retainedAccess)) return 'Locked'
  return progress.started.includes(topic.id) ? 'In progress' : 'Available'
}

export function nextTopic(progress: Progress) {
  const recent = progress.lastLesson ? topicById.get(progress.lastLesson) : undefined
  if (recent && lessonStatus(recent, progress) === 'In progress') return recent
  return curriculum.find(topic => lessonStatus(topic, progress) === 'In progress') ??
    curriculum.find(topic => lessonStatus(topic, progress) === 'Available')
}

export function quizScore(quiz: Question[], answers: number[][]) {
  const correct = quiz.filter((question, index) => {
    const chosen = new Set(answers[index])
    return question.correct.length === chosen.size && question.correct.every(answer => chosen.has(answer))
  }).length
  return { correct, percent: Math.round(100 * correct / quiz.length) }
}

export function applyCompletion(progress: Progress, lesson: Lesson): Progress {
  const topic = topicById.get(lesson.topicId)
  if (!topic || ['Locked', 'Completed'].includes(lessonStatus(topic, progress))) return progress
  if ((progress.quizzes[lesson.topicId]?.best ?? 0) < passMark ||
      !lesson.exercises.every(exercise => progress.passedExercises.includes(exercise.id))) return progress
  return { ...progress, completed: [...progress.completed, lesson.topicId] }
}
