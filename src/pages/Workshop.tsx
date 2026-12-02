import { useI18n } from '../i18n/LocaleProvider'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { paths, readRole, roles, type RoleId } from '../content/professional'
import { workshops } from '../content/workshops'
import { datasets } from '../content/datasets'
import { ExpectedResult } from '../ui/ExpectedResult'
import { SqlLab } from '../ui/SqlLab'

function Investigation({ role, index }: { role: RoleId; index: number }) {
  const { t } = useI18n()
  const [worked, setWorked] = useState(false)
  const lab = workshops[role]
  const step = lab.investigations[index]
  return <section className="workshop-step" aria-labelledby="investigation-title">
    <h2 id="investigation-title">{t(step.name)}</h2><p>{t(step.task)}</p>
    <SqlLab dataset={datasets[lab.dataset]} title={t("Workshop editor")} starter={step.starter} />
    <details className="workshop-answer"><summary>{t("Compare with the worked investigation")}</summary>
      <ExpectedResult columns={step.columns} rows={step.rows} /><p>{t(step.reasoning)}</p>
      {worked ? <SqlLab title={t("Worked investigation")} starter={step.solution} dataset={datasets[lab.dataset]} /> : <>
        <pre className="syntax"><code>{step.solution}</code></pre>
        <button className="button small" onClick={() => setWorked(true)}>{t("Try the worked SQL in a fresh database")}</button>
      </>}
    </details>
  </section>
}

function RoleWorkshop({ role }: { role: RoleId }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const lab = workshops[role]
  return <main id="main" className="page professional-page workshop-page">
    <div className="breadcrumb"><Link to={'/paths/' + role}>{t('{role} path', { role: t(roles[role]) })}</Link><span>/</span><span>{t("Workshop")}</span></div>
    <header className="page-intro"><h1>{t(paths[role].workshop)}</h1><p className="lede">{t(lab.premise)}</p></header>
    <p className="workshop-model">{t(lab.model)}</p>
    <div className="segmented" role="group" aria-label={t("Workshop investigations")}>{lab.investigations.map((step, i) =>
      <button key={step.name} aria-pressed={i === index} onClick={() => setIndex(i)}>{t('Investigation {number}', { number: i + 1 })}</button>)}</div>
    <p className="muted workshop-note">{t("Each investigation opens a fresh practice database.")}</p>
    <Investigation key={index} role={role} index={index} />
    <section className="workshop-handoff"><h2>{t("Explain your result")}</h2><p>{t(lab.handoff)}</p>
      <a href={'https://www.postgresql.org/docs/current/' + lab.reference} target="_blank" rel="noreferrer">{t("PostgreSQL documentation")}</a></section>
  </main>
}
export default function Workshop() {
  const { t } = useI18n()
  const { role } = useParams()
  if (!role || !Object.hasOwn(roles, role)) return <main id="main" className="page"><h1>{t("Workshop not found")}</h1><Link to="/paths/developer">{t("Browse role paths")}</Link></main>
  return <RoleWorkshop key={role} role={readRole(role)} />
}
