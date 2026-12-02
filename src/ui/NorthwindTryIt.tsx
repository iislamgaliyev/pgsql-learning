import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { northwindLessons } from '../content/northwind-lessons'
import { northwindCases } from '../content/northwind'
import { datasets } from '../content/datasets'
import { ExpectedResult } from './ExpectedResult'

const SqlLab = lazy(() => import('./SqlLab').then(module => ({ default: module.SqlLab })))

export function NorthwindTryIt({ topicId }: { topicId: string }) {
  const { t } = useI18n()
  const { examples } = northwindLessons[topicId]
  const [selected, setSelected] = useState(0)
  const [openedSecond, setOpenedSecond] = useState(false)
  const investigation = northwindCases.find(item => item.topics.includes(topicId))
  return <>
    <p className="muted">{t("Run both examples on Northwind Traders. Change a value, predict the effect, and compare your result.")}</p>
    <div className="model-switch examples-switch" role="group" aria-label={t("Northwind examples")}>
      {examples.map((item, index) => <button key={item.title} type="button" aria-pressed={selected === index}
        onClick={() => { if (index === 1) setOpenedSecond(true); setSelected(index) }}>{t(item.title)}</button>)}
    </div>
    {examples.map((item, index) => (index === 0 || openedSecond) && <div key={item.title} hidden={index !== selected}>
      <Suspense fallback={<p role="status">{t("Loading Northwind editor…")}</p>}>
        <SqlLab dataset={datasets.northwind} title={item.title} starter={item.sql} />
      </Suspense>
      <details className="lesson-disclosure compare-result">
        <summary>{t("Compare with the expected result")}</summary>
        {'columns' in item.expected && <ExpectedResult {...item.expected} caption={t("Expected output on the original Northwind data")} />}
        <p>{t(item.observation)}</p>
      </details>
    </div>)}
    {investigation && <div className="related-investigation">
      <span>{t("Playground investigation")}</span><Link to={'/playground?dataset=northwind&query=' + investigation.id}>{t(investigation.title)} <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </div>}
  </>
}
