import { useI18n } from '../i18n/LocaleProvider'
import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, BriefcaseBusiness, Flag, Lightbulb, SquareTerminal, TriangleAlert } from 'lucide-react'
import { northwindLessons } from '../content/northwind-lessons'

const sections = {
  concept: { label: 'Concept', icon: BookOpen },
  why: { label: 'Why', icon: Lightbulb },
  'use-case': { label: 'Use case', icon: BriefcaseBusiness },
  'try-it': { label: 'Try it', icon: SquareTerminal },
  pitfalls: { label: 'Pitfalls', icon: TriangleAlert },
  challenge: { label: 'Challenge', icon: Flag },
}
type SectionId = keyof typeof sections
const sectionIds = Object.keys(sections) as SectionId[]

function jumpTo(id: SectionId) {
  const section = document.getElementById('lesson-' + id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start' })
}

export function LessonOutline({ preview, children }: { preview: boolean; children: ReactNode }) {
  const { t } = useI18n()
  const [active, setActive] = useState<SectionId>('concept')
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let current: SectionId = 'concept'
      for (const id of sectionIds) {
        const top = document.getElementById('lesson-' + id)?.getBoundingClientRect().top
        if (top === undefined || top > Math.min(160, window.innerHeight / 4)) break
        current = id
      }
      setActive(current)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])
  return <nav className="lesson-nav" aria-label={t(preview ? 'In this preview' : 'In this lesson')}>
    <span className="overline">{t(preview ? 'In this preview' : 'In this lesson')}</span>
    <div className="outline-items">{sectionIds.map(id => {
      const { icon: Icon, label } = sections[id]
      return <button key={id} type="button" className="outline-link" aria-current={active === id ? 'location' : undefined}
        onClick={() => jumpTo(id)}><Icon size={16} aria-hidden="true" />{t(label)}</button>
    })}</div>
    {children}
  </nav>
}

export function LessonSection({ id, children }: { id: SectionId; children: ReactNode }) {
  const { t } = useI18n()
  const { icon: Icon, label } = sections[id]
  return <section id={'lesson-' + id} className="lesson-part learning-section" tabIndex={-1} aria-labelledby={'heading-' + id}>
    <h2 id={'heading-' + id} className="section-heading"><Icon size={17} aria-hidden="true" />{t(label)}</h2>
    {children}
  </section>
}

const tables = [
  ['products', 'One catalog item', 'product_id'],
  ['categories', 'One product category', 'category_id'],
  ['customers', 'One customer account', 'customer_id'],
  ['orders', 'One customer order', 'order_id'],
  ['order_details', 'One product on an order', 'order_id + product_id'],
]

export function NorthwindBrief({ topicId }: { topicId: string }) {
  const { t } = useI18n()
  const { scenario, brief, examples } = northwindLessons[topicId]
  const queryWords = examples.flatMap(item => item.sql.toLowerCase().match(/[a-z_]+/g) ?? [])
  const sources = tables.filter(([name]) => queryWords.includes(name))
  return <div className="field-brief">
    <span className="brief-source">Northwind Traders</span>
    <h3>{t(scenario)}</h3><p>{t(brief)}</p>
    <dl className="brief-tables" aria-label={t("Source tables")}>{sources.map(([name, grain, key]) =>
      <div key={name}><dt><code>{name}</code></dt><dd>{t(grain)}<small>{t("Key ·")}{" "} {key}</small></dd></div>)}</dl>
  </div>
}
