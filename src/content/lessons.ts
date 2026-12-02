import type { Lesson } from './types'

const modules = {
  beginner: () => import('./beginner').then(module => module.beginner),
  intermediate: () => import('./intermediate').then(module => module.intermediate),
  advanced: () => import('./advanced').then(module => module.advanced),
}
const beginnerChapters = new Set(['foundations', 'retrieval', 'filtering'])
const intermediateChapters = new Set(['aggregation', 'relationships', 'modification'])

export async function loadLesson(topicId: string, chapter: string): Promise<Lesson> {
  const tier = beginnerChapters.has(chapter) ? 'beginner' : intermediateChapters.has(chapter) ? 'intermediate' : 'advanced'
  const lesson = (await modules[tier]()).find(item => item.topicId === topicId)
  if (!lesson) throw new Error('Lesson content is unavailable.')
  return lesson
}
