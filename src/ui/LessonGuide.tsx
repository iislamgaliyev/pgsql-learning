import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Code2, CornerDownRight, NotebookPen } from 'lucide-react'
import categoriesImage from '../content/figures/categories.png'
import pricePlanImage from '../content/figures/price-plan.png'
import { datasets, type Dataset } from '../content/datasets'
import type { Lesson, ModelCase, TeachingGuide } from '../content/types'
import { ExpectedResult } from './ExpectedResult'
import { decisions } from '../content/decisions'
import { readRole } from '../content/professional'
import { RolePicker } from './RolePicker'

const SqlLab = lazy(() => import('./SqlLab').then(module => ({ default: module.SqlLab })))
const figures = { categories: categoriesImage, 'price-plan': pricePlanImage }

function InlineSql({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`)/g).map((part, index) => part.startsWith('`') ? <code key={index}>{part.slice(1, -1)}</code> : part)}</>
}

function Reading({ section }: { section: TeachingGuide['sections'][number] }) {
  const { t } = useI18n()
  const [heading, ...paragraphs] = section
  return <section className="guide-reading">
    <h3>{t(heading)}</h3>
    {paragraphs.map(paragraph => <p key={paragraph}><InlineSql text={t(paragraph)} /></p>)}
  </section>
}

function CaseResult({ current, dataset }: { current: ModelCase; dataset: Dataset }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  return <div className="model-case">
    {'sqlstate' in current.result
      ? <div className="model-rejection"><strong>{t("PostgreSQL rejected the statement")}</strong>
          <code>SQLSTATE {current.result.sqlstate}</code><p>{t(current.result.reason)}</p></div>
      : <ExpectedResult {...current.result} caption={t(current.label) + ' · ' + t(dataset.name)} />}
    <p className="model-observation" aria-live="polite"><CornerDownRight size={16} aria-hidden="true" /><span>{t(current.explanation)}</span></p>
    <details className="model-source">
      <summary>{t("Inspect the SQL")}</summary>
      {editing ? <Suspense fallback={<p role="status">{t("Loading SQL editor…")}</p>}>
        <SqlLab dataset={dataset} title={t('Explore {case}', { case: t(current.label) })} starter={current.sql} />
      </Suspense> : <>
        <pre className="syntax"><code>{current.sql}</code></pre>
        <button type="button" className="text-button" onClick={() => setEditing(true)}><Code2 size={16} /> {" "}{t("Open in SQL editor")}</button>
      </>}
    </details>
  </div>
}

function ExploreModel({ model, dataset }: { model: TeachingGuide['model']; dataset: Dataset }) {
  const { t } = useI18n()
  const [selected, setSelected] = useState(0)
  const [parameter, setParameter] = useState(model.parameter?.initial)
  const heading = useId()
  const cases = model.parameter?.alternatives.find(option => option.value === parameter)?.cases ?? model.cases
  const current = cases[selected]
  return <section className="model-explorer" id="lesson-model" aria-labelledby={heading}>
    <h3 id={heading}>{t(model.title)}</h3>
    <p>{t(model.instruction)}</p>
    {model.parameter && <label className="model-parameter">
      <span>{t(model.parameter.label)}</span>
      <select value={parameter} onChange={event => setParameter(event.target.value)}>
        {[model.parameter.initial, ...model.parameter.alternatives.map(option => option.value)].map(value => <option key={value} value={value}>{t(value)}</option>)}
      </select>
    </label>}
    <div className={'model-switch' + (model.sequence ? ' model-sequence' : '')} role="group" aria-label={t("Choose a case")}>
      {cases.map((item, index) => <button type="button" key={item.label} aria-pressed={index === selected}
        onClick={() => setSelected(index)}>{model.sequence && <span className="model-step" aria-hidden="true">{index + 1}</span>}{t(item.label)}</button>)}
    </div>
    <CaseResult key={(parameter ?? '') + current.label} current={current} dataset={dataset} />
  </section>
}

function ReasoningCheck({ check }: { check: TeachingGuide['check'] }) {
  const { t } = useI18n()
  const [selected, setSelected] = useState<number | null>(null)
  const heading = useId()
  const question = useId()
  const correct = selected === check.correct
  return <section className="reasoning-check" id="lesson-check" aria-labelledby={heading}>
    <h3 id={heading}>{t("Check your reasoning")}{" "} <span>{t("Ungraded")}</span></h3>
    <p id={question}>{t(check.question)}</p>
    <div className="check-options" role="group" aria-labelledby={question}>
      {check.options.map(([label], index) => <button type="button" key={label} aria-pressed={selected === index}
        onClick={() => setSelected(index)}>{t(label)}<ArrowRight size={15} aria-hidden="true" /></button>)}
    </div>
    <div role="status">{selected !== null && <p className={'check-feedback ' + (correct ? 'is-correct' : 'retry')}>
      {correct ? <Check size={17} aria-hidden="true" /> : <CornerDownRight size={17} aria-hidden="true" />}
      <span><strong>{t(correct ? 'Correct.' : 'Try again.')} </strong>{t(check.options[selected][1])}</span>
    </p>}</div>
  </section>
}

export function LessonConcept({ lesson }: { lesson: Lesson }) {
  const { t } = useI18n()
  const { definition, terms, rule, sql, explanation } = lesson.concept
  return <div className="concept-reading">
    <p className="concept-definition"><InlineSql text={t(definition)} /></p>
    <dl className="concept-terms">{terms.map(([term, meaning]) => <div key={term}>
      <dt><InlineSql text={t(term)} /></dt>
      <dd><InlineSql text={t(meaning)} /></dd>
    </div>)}</dl>
    <p><InlineSql text={t(rule)} /></p>
    <figure className="concept-statement">
      <figcaption>{t("Read the SQL")}</figcaption>
      <pre className="syntax"><code>{sql}</code></pre>
      <details><summary>{t("Explain the SQL")}</summary><p><InlineSql text={t(explanation)} /></p></details>
    </figure>
  </div>
}

export function WorkedCase({ lesson }: { lesson: Lesson }) {
  const { t } = useI18n()
  const { opening, sections, model, figure } = lesson.guide
  const [editing, setEditing] = useState(false)
  return <details className="lesson-disclosure worked-case">
    <summary>{t("Worked case ·")}{" "} {t(datasets[lesson.dataset].name)}</summary>
    <p>{t(opening)}</p>
    <Reading section={sections[0]} />
    <ExploreModel model={model} dataset={datasets[lesson.dataset]} />
    <details className="lesson-disclosure">
      <summary>{t("Explore the case in detail")}</summary>
      {sections.slice(1).map(section => <Reading section={section} key={section[0]} />)}
      <pre className="syntax"><code>{lesson.syntax}</code></pre>
      <p>{t(lesson.example.explanation)}</p>
      {editing ? <Suspense fallback={<p role="status">{t("Loading SQL editor…")}</p>}>
        <SqlLab dataset={datasets[lesson.dataset]} title={t("Worked example")} starter={lesson.example.sql} />
      </Suspense> : <button className="text-button" onClick={() => setEditing(true)}><Code2 size={16} /> {" "}{t('Explore in {dataset}', { dataset: t(datasets[lesson.dataset].name) })}</button>}
    </details>
    {figure && <figure className="guide-figure">
      <img src={figures[figure.image]} alt={t(figure.alt)} width={figure.width} height={figure.height} loading="lazy" />
      <figcaption>{t(figure.caption)}</figcaption>
    </figure>}
  </details>
}

export function LessonWhy({ lesson }: { lesson: Lesson }) {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const role = readRole(params.get('role'))
  const decision = decisions[lesson.topicId]
  return <>
    <div className="guide-reading"><h3>{t(decision.question)}</h3>
      <p>{t(decision.explanation)}</p><p>{t(lesson.application)}</p>
    </div>
    <div className="lesson-decision">
      <RolePicker role={role} label={t("Professional perspective")} onChange={id => {
        const next = new URLSearchParams(params)
        next.set('role', id)
        setParams(next, { replace: true })
      }} />
      <p className="decision-perspective" aria-live="polite">{t(decision.perspectives[role])}</p>
      <Link to={'/paths/' + role}>{t("Explore this role path")}</Link>
    </div>
  </>
}

export function LessonPitfalls({ lesson, probe }: { lesson: Lesson; probe: string }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const { check, prediction } = lesson.guide
  return <>
    <dl className="pitfall-notes">
      <div><dt>{t("Common mistake")}</dt><dd>{t(lesson.mistake)}</dd></div>
      <div><dt>{t("How to check")}</dt><dd>{t(probe)}</dd></div>
    </dl>
    <ReasoningCheck check={check} />
    <section className="prediction" aria-labelledby="prediction-heading">
      <h3 id="prediction-heading">{t("Predict the result")}</h3>
      <p>{t(prediction.question)}</p>
      {editing ? <Suspense fallback={<p role="status">{t("Loading SQL editor…")}</p>}>
        <SqlLab dataset={datasets[lesson.dataset]} title={t("Prediction experiment")} starter={prediction.sql} />
      </Suspense> : <>
        <pre className="syntax"><code>{prediction.sql}</code></pre>
        <button className="text-button" type="button" onClick={() => setEditing(true)}><NotebookPen size={16} /> {" "}{t("Edit and run")}</button>
      </>}
      <details className="prediction-answer"><summary>{t("Reveal the result and reasoning")}</summary>
        <ExpectedResult columns={prediction.columns} rows={prediction.rows} />
        <p>{t(prediction.explanation)}</p>
      </details>
    </section>
  </>
}
