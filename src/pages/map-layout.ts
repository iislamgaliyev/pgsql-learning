import { curriculum, topicById } from '../content/curriculum'
import type { Topic } from '../content/types'

type Lane = 'trunk' | 'left' | 'right'

const chapterLanes: Record<string, Lane> = {
  foundations: 'trunk',
  retrieval: 'trunk',
  filtering: 'trunk',
  aggregation: 'left',
  relationships: 'right',
  modification: 'right',
  structure: 'right',
  advanced: 'left',
  postgresql: 'left',
  reliability: 'right',
}

export interface MapNode {
  topic: Topic
  depth: number
  lane: Lane
  startsChapter: boolean
}

const byId = new Map<string, MapNode>()
for (const topic of curriculum) {
  const prerequisites = topic.prerequisites.map(id => byId.get(id)!)
  byId.set(topic.id, {
    topic,
    depth: Math.max(-1, ...prerequisites.map(node => node.depth)) + 1,
    lane: chapterLanes[topic.chapter],
    startsChapter: prerequisites.every(node => node.topic.chapter !== topic.chapter),
  })
}

export const mapNodes = [...byId.values()].sort((left, right) => left.depth - right.depth ||
  Number(left.lane === 'right') - Number(right.lane === 'right'))

export const mapEdges = mapNodes.flatMap(target => target.topic.prerequisites.map(id => ({
  source: byId.get(id)!,
  target,
})))

export function ancestors(id: string | undefined) {
  const path = new Set<string>()
  function visit(topicId: string) {
    if (path.has(topicId)) return
    path.add(topicId)
    topicById.get(topicId)?.prerequisites.forEach(visit)
  }
  if (id) visit(id)
  return path
}
