import { useI18n } from '../i18n/LocaleProvider'
import { useSearchParams } from 'react-router-dom'
import { datasets } from '../content/datasets'
import { topicById } from '../content/curriculum'
import { practiceByLesson } from '../content/extra-practice'
import { northwindCases } from '../content/northwind'
import type { DatasetId } from '../content/types'
import { ExpectedResult } from '../ui/ExpectedResult'
import { SqlLab } from '../ui/SqlLab'
import { PlaygroundNav } from '../ui/PlaygroundNav'

export default function Playground() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const requested = params.get('dataset') ?? ''
  const datasetId: DatasetId = Object.hasOwn(datasets, requested) ? requested as DatasetId : 'shop'
  const dataset = datasets[datasetId]
  const topic = topicById.get(params.get('homework') ?? '')
  const material = topic && practiceByLesson[topic.id]
  const homework = topic && material?.local?.dataset === datasetId
    ? { ...material.local, topicId: topic.id, prompt: material.homework } : undefined
  const query = params.get('query')
  const options = dataset.examples.map((example, i) => ({
    id: datasetId === 'northwind' ? northwindCases[i].id : String(i), title: example.title, sql: example.sql,
  }))
  const example = homework || query === 'blank' ? undefined : (options.find(item => item.id === query) ?? options[0])
  const startingQuery = homework ? 'homework-' + homework.topicId : (example?.id ?? 'blank')
  const practice = datasetId === 'northwind' ? northwindCases.find(item => item.id === example?.id) : undefined

  return <main id="main" className="page playground">
    <PlaygroundNav />
    <header className="page-intro"><h1>{t("SQL playground")}</h1><p className="lede">{t("Experiment with PostgreSQL in a separate practice database. Your queries here leave course progress intact.")}</p></header>
    <div className="filters">
      <label className="field"><span id="dataset-label">{t("Dataset")}</span><select aria-labelledby="dataset-label" value={datasetId} onChange={event => setParams({ dataset: event.target.value })}>
        {Object.values(datasets).map(item => <option key={item.id} value={item.id}>{t(item.name)}</option>)}
      </select></label>
      <label className="field"><span id="query-label">{t("Starting query")}</span><select aria-labelledby="query-label" value={startingQuery} onChange={event => setParams({ dataset: datasetId, query: event.target.value })}>
        {homework && <option value={startingQuery}>{t(homework.title)}</option>}
        {options.map(item => <option key={item.id} value={item.id}>{t(item.title)}</option>)}
        <option value="blank">{t("Blank editor")}</option>
      </select></label>
    </div>
    <p className="muted">{t(dataset.description)} {" "}{t("Choosing another dataset or starting query opens a fresh database.")}</p>
    {homework && <section className="northwind-brief" aria-label={t("Playground homework")}>
      <h2>{t(homework.title)}</h2><p>{t(homework.prompt)}</p>
    </section>}
    {practice && <section className="northwind-brief" key={practice.id} aria-label={t("Northwind practice")}>
      <h2>{t(practice.title)}</h2><p>{t(practice.task)}</p>
      <details><summary>{t("Compare with a worked answer")}</summary>
        <pre className="syntax"><code>{practice.solution}</code></pre>
        <ExpectedResult columns={practice.columns} rows={practice.rows} />
        <p>{t(practice.explanation)}</p>
      </details>
    </section>}
    <SqlLab key={dataset.id + '/' + startingQuery} title={t("Playground editor")} dataset={dataset} starter={homework?.starter ?? example?.sql ?? ''} />
  </main>
}
