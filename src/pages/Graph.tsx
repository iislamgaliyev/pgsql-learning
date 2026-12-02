import { useI18n } from '../i18n/LocaleProvider'
import { BookOpen, ChevronRight, Flag, GitFork, Layers3 } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { chapters } from '../content/curriculum'
import { lessonStatus, type Progress } from '../progress'
import { Status } from '../ui/TopicPreview'
import { ancestors, mapEdges, mapNodes } from './map-layout'

interface Bounds {
  x: number
  top: number
  bottom: number
}
interface Diagram {
  width: number
  height: number
  bounds: Map<string, Bounds>
  gaps: Map<number, number>
}

function readDiagram(tree: HTMLElement): Diagram {
  const frame = tree.getBoundingClientRect()
  const bounds = new Map<string, Bounds>()
  const rows = new Map<number, { top: number; bottom: number }>()
  for (const lesson of tree.querySelectorAll<HTMLElement>('[data-tree-id]')) {
    const rect = lesson.getBoundingClientRect()
    const depth = Number(lesson.dataset.depth)
    const top = rect.top - frame.top
    const bottom = rect.bottom - frame.top
    bounds.set(lesson.dataset.treeId!, { x: rect.left - frame.left + rect.width / 2, top, bottom })
    const row = rows.get(depth)
    rows.set(depth, { top: Math.min(top, row?.top ?? top), bottom: Math.max(bottom, row?.bottom ?? bottom) })
  }
  const gaps = new Map<number, number>()
  for (const [depth, row] of rows) {
    const next = rows.get(depth + 1)
    if (next) gaps.set(depth, (row.bottom + next.top) / 2)
  }
  return { width: frame.width, height: frame.height, bounds, gaps }
}

function makeEdge(diagram: Diagram, { source, target }: (typeof mapEdges)[number]) {
  const from = diagram.bounds.get(source.topic.id)
  const to = diagram.bounds.get(target.topic.id)
  if (!from || !to) return
  const start = `M ${from.x} ${from.bottom}`
  const end = `V ${to.top}`
  let path = start + end

  if (from.x !== to.x) {
    const exit = diagram.gaps.get(source.depth)!
    const entry = diagram.gaps.get(target.depth - 1)!
    if (target.depth === source.depth + 1 || target.lane === 'trunk') {
      // Forks and joins meet in the gap between lessons, clear of the cards.
      path = `${start} V ${entry} H ${to.x} ${end}`
    } else {
      // A prerequisite that skips rows travels through the center gutter.
      path = `${start} V ${exit} H ${diagram.width / 2} V ${entry} H ${to.x} ${end}`
    }
  }

  return path + ` M ${to.x - 4} ${to.top - 5} L ${to.x} ${to.top} L ${to.x + 4} ${to.top - 5}`
}

export default function Graph({ progress, selectedId, currentId, onSelect }: {
  progress: Progress
  selectedId: string | undefined
  currentId: string | undefined
  onSelect(id: string): void
}) {
  const { t } = useI18n()
  const tree = useRef<HTMLOListElement>(null)
  const [diagram, setDiagram] = useState<Diagram>()
  const path = ancestors(selectedId ?? currentId)

  useLayoutEffect(() => {
    if (!tree.current) return
    const element = tree.current
    const measure = () => setDiagram(readDiagram(element))
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    for (const card of element.querySelectorAll('[data-tree-id]')) observer.observe(card)
    measure()
    return () => observer.disconnect()
  }, [])

  return <section className="tree-board" aria-label={t("Course prerequisite tree")}>
    <div className="tree-start"><Flag size={15} aria-hidden="true" /> {" "}{t("Start here")}</div>
    <div className="tree-plot">
      {diagram && <svg className="tree-connectors" viewBox={`0 0 ${diagram.width} ${diagram.height}`} aria-hidden="true">
        {mapEdges.map(edge => {
          const source = edge.source.topic.id
          const target = edge.target.topic.id
          const active = path.has(source) && path.has(target)
          const completed = progress.completed.includes(source) && progress.completed.includes(target)
          return { edge, source, target, weight: active ? 2 : completed ? 1 : 0 }
        }).sort((left, right) => left.weight - right.weight).map(({ edge, source, target, weight }) =>
          <path key={source + '/' + target} data-source={source} data-target={target} d={makeEdge(diagram, edge)}
            className={weight === 2 ? 'tree-edge-active' : weight === 1 ? 'tree-edge-complete' : undefined} />)}
      </svg>}
      <ol ref={tree} className="course-tree" aria-label={t("Lessons in prerequisite order")}>
        {mapNodes.map(({ topic, depth, lane, startsChapter }) => {
          const status = lessonStatus(topic, progress)
          const current = topic.id === currentId
          const selected = topic.id === selectedId
          const Icon = startsChapter && lane !== 'trunk' ? GitFork : startsChapter ? Layers3 : BookOpen
          const chapter = chapters.find(item => item.id === topic.chapter)
          const placement = { gridRow: depth + 1 } satisfies CSSProperties
          return <li key={topic.id} style={placement} className={`tree-position tree-position-${lane}`}>
            <button type="button" id={`map-lesson-${topic.id}`} className="tree-card" data-tree-id={topic.id} data-depth={depth}
              data-current={current || undefined} data-selected={selected || undefined} data-status={status} aria-haspopup="dialog"
              aria-label={t(topic.title) + ', ' + t(status) + (current ? ', ' + t('current lesson') : '')}
              onClick={() => onSelect(topic.id)}>
              <span className="tree-icon" aria-hidden="true"><Icon size={19} /></span>
              <span className="tree-card-copy">
                {startsChapter && <span className="tree-chapter">{chapter?.title && t(chapter.title)}</span>}
                <strong>{t(topic.title)}</strong>
                <span className="tree-card-meta"><Status status={status} />
                  {current ? <span className="tree-current">{t("Current lesson")}</span> : <span className="tree-time">{topic.minutes} {" "}{t("min")}</span>}
                </span>
              </span>
              <ChevronRight className="tree-chevron" size={17} aria-hidden="true" />
            </button>
          </li>
        })}
      </ol>
    </div>
  </section>
}
