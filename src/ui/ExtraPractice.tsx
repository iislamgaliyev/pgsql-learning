import { useI18n } from '../i18n/LocaleProvider'
import { ArrowUpRight, Check, LockKeyhole, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { localHomeworkPath, type Assignment, type LessonPractice } from '../content/extra-practice'
import { problems, problemUrl, type ProblemId } from '../content/leetcode'
import { setProblemSolved } from '../progress'
import { useProgress } from '../progress-context'

export function ProblemRow({ id, assignment }: { id: ProblemId; assignment?: Assignment }) {
  const { t } = useI18n()
  const { progress, update } = useProgress()
  const solved = progress.solvedLeetCode.includes(id)
  const { title, difficulty, premium } = problems[id]
  return <li className="catalog-row">
    <div className="catalog-problem">
      <a className="problem-title" href={problemUrl(id)} target="_blank" rel="noopener noreferrer">
        <span className="problem-number">#{id}</span> <span lang="en">{title}</span> <ArrowUpRight size={14} aria-hidden="true" />
        <span className="sr-only"> {" "}{t("on LeetCode (opens in a new tab)")}</span>
      </a>
      <div className="catalog-labels"><span className={'difficulty difficulty-' + difficulty.toLowerCase()}>{t(difficulty)}</span>
        {premium && <span className="premium-label"><LockKeyhole size={12} aria-hidden="true" /> {" "}{t("Premium")}</span>}
        {assignment && <span>{t(assignment.use)}</span>}
      </div>
      {assignment && <p>{t(assignment.focus)}</p>}
    </div>
    <button className="solve-toggle" aria-pressed={solved} aria-label={t('Mark solved: {problem}', { problem: '#' + id + ' ' + title })}
      onClick={() => update(value => setProblemSolved(value, id, !solved))}>
      <span className="solve-box" aria-hidden="true">{solved && <Check size={12} />}</span>{t(solved ? 'Solved' : 'Mark solved')}
    </button>
  </li>
}

export function LocalHomework({ topicId, material }: {
  topicId: string
  material: LessonPractice
}) {
  const { t } = useI18n()
  if (!material.local) return null
  return <div className="local-assignment">
    <strong>{t(material.local.title)}</strong>
    <p>{t(material.homework)}</p>
    <Link className="button small" to={localHomeworkPath(topicId, material.local)}>
      <Terminal size={16} aria-hidden="true" /> {" "}{t("Open in playground")}
    </Link>
  </div>
}

export function LeetCodePractice({ topicId, material }: { topicId: string; material: LessonPractice }) {
  const { t } = useI18n()
  return <>
    <ul className="problem-list">{material.problems.map(assignment =>
      <ProblemRow key={assignment.id} id={assignment.id} assignment={assignment} />)}</ul>
    {material.local ? <LocalHomework material={material} topicId={topicId} /> :
      <div className="practice-homework"><strong>{t("For homework")}</strong><p>{t(material.homework)}</p></div>}
  </>
}
