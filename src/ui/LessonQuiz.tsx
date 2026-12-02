import { useI18n } from '../i18n/LocaleProvider'
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, RotateCcw, Trophy, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Lesson, Topic } from '../content/types'
import { applyCompletion, lessonStatus, passMark, quizScore } from '../progress'
import { useProgress } from '../progress-context'

type Screen = 'questions' | 'results' | 'review'

export function LessonQuiz({ lesson, topic }: { lesson: Lesson; topic: Topic }) {
  const { t } = useI18n()
  const { progress, update } = useProgress()
  const questions = lesson.quiz
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []))
  const [index, setIndex] = useState(0)
  const [screen, setScreen] = useState<Screen>('questions')
  const focusHeading = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const questionId = useId()
  const instructionId = useId()

  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    heading.current?.focus()
  }, [index, screen])

  const question = questions[index]
  const selected = answers[index]
  const answered = answers.filter(answer => answer.length).length
  const last = index === questions.length - 1
  const reviewing = screen === 'review'
  const multiple = question.correct.length > 1
  const offset = (topic.id.length + index) % question.options.length
  const order = question.options.map((_, position) => (position + offset) % question.options.length)
  const score = quizScore(questions, answers)
  const passed = score.percent >= passMark
  const best = progress.quizzes[topic.id]?.best
  const answerIsCorrect = selected.length === question.correct.length && question.correct.every(option => selected.includes(option))

  function goTo(position: number) {
    focusHeading.current = true
    setIndex(position)
  }

  function show(next: Screen, position = 0) {
    goTo(position)
    setScreen(next)
  }

  function select(option: number) {
    setAnswers(previous => previous.map((answer, position) => {
      if (position !== index) return answer
      if (!multiple) return [option]
      return answer.includes(option) ? answer.filter(item => item !== option) : [...answer, option]
    }))
  }

  function submit() {
    if (screen !== 'questions' || answered !== questions.length) return
    update(value => {
      if (lessonStatus(topic, value) === 'Locked') return value
      const previous = value.quizzes[topic.id]
      return applyCompletion({
        ...value, lastActivity: new Date().toISOString(),
        quizzes: { ...value.quizzes, [topic.id]: { attempts: (previous?.attempts ?? 0) + 1, best: Math.max(previous?.best ?? 0, score.percent) } },
      }, lesson)
    })
    show('results')
  }

  const ResultIcon = passed ? Trophy : RotateCcw

  return <div className="quiz-widget">
    {screen === 'results' ? <div className="quiz-result" data-passed={passed}>
      <div className="quiz-result-icon"><ResultIcon size={25} aria-hidden="true" /></div>
      <div>
        <h3 ref={heading} tabIndex={-1}>{t(passed ? 'Quiz passed' : 'Quiz complete')}</h3>
        <p className="quiz-score"><strong>{score.percent}%</strong> <span>{t('{count} of {total} correct', { count: score.correct, total: questions.length })}</span></p>
        <p>{passed ? t('You met the quiz requirement for this lesson.') : t('Score {score}% or higher to pass. Review the explanations and try again.', { score: passMark })}</p>
        {best !== undefined && <p className="quiz-best">{t('Best score {score}%', { score: best })}</p>}
        <div className="actions">
          <button type="button" className="button primary" onClick={() => show('review')}><BookOpen size={16} /> {" "}{t("Review answers")}</button>
          <button type="button" className="button" onClick={() => { setAnswers(questions.map(() => [])); show('questions') }}><RotateCcw size={16} /> {" "}{t("Retry quiz")}</button>
        </div>
      </div>
    </div> : <>
      <header className="quiz-widget-header">
        <div className="quiz-widget-title">
          <span className="quiz-widget-icon"><CircleHelp size={19} aria-hidden="true" /></span>
          <div><strong>{reviewing ? t('Answer review') : t('Question {number} of {total}', { number: index + 1, total: questions.length })}</strong>
            <span>{reviewing ? t('Question {number} of {total}', { number: index + 1, total: questions.length }) : t('Pass with {score}% or higher', { score: passMark })}</span></div>
        </div>
        <span className="quiz-widget-count">{reviewing ? t('{score}% scored', { score: score.percent }) : t('{count}/{total} answered', { count: answered, total: questions.length })}</span>
        <div className="quiz-steps" aria-hidden="true">
          {answers.map((answer, position) => <span key={position} data-answered={answer.length > 0 || undefined} data-current={position === index || undefined} />)}
        </div>
      </header>
      <div className="quiz-widget-body">
        <h3 ref={heading} id={questionId} tabIndex={-1}>{t(question.prompt)}</h3>
        {question.sql && <pre className="syntax quiz-sql" tabIndex={0} aria-label={t("SQL example")}><code>{question.sql}</code></pre>}
        <p className="quiz-instruction" id={instructionId}>{t(multiple ? 'Select all that apply.' : 'Choose one answer.')}</p>
        <fieldset className="quiz-options" aria-labelledby={questionId} aria-describedby={instructionId} disabled={reviewing}>
          {order.map(option => {
            const chosen = selected.includes(option)
            const correct = question.correct.includes(option)
            const feedback = reviewing ? correct ? 'correct' : chosen ? 'incorrect' : undefined : undefined
            return <label key={option} className="quiz-option" data-feedback={feedback}>
              <input type={multiple ? 'checkbox' : 'radio'} name={questionId + '-' + index} checked={chosen}
                onChange={() => select(option)} />
              <span>{t(question.options[option])}</span>
              {feedback === 'correct' && <><Check size={17} aria-hidden="true" /><span className="sr-only">{t("Correct answer")}</span></>}
              {feedback === 'incorrect' && <><X size={17} aria-hidden="true" /><span className="sr-only">{t("Incorrect answer")}</span></>}
            </label>
          })}
        </fieldset>
        {reviewing && <div className="quiz-explanation" data-correct={answerIsCorrect}>
          <strong>{t(answerIsCorrect ? 'Correct' : 'Incorrect')}</strong><p>{t(question.explanation)}</p>
        </div>}
      </div>
      <footer className="quiz-widget-footer">
        <button type="button" className="button" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={16} /> {" "}{t("Previous")}</button>
        {reviewing && !last && <button type="button" className="text-button quiz-return" onClick={() => show('results')}>{t("Back to results")}</button>}
        {last
          ? reviewing
            ? <button type="button" className="button primary" onClick={() => show('results')}>{t("Back to results")}</button>
            : <button type="button" className="button primary" disabled={answered !== questions.length} onClick={submit}>{t("Submit quiz")}{" "} <Check size={16} /></button>
          : <button type="button" className="button primary" disabled={!reviewing && !selected.length} onClick={() => goTo(index + 1)}>{t("Next")}{" "} <ArrowRight size={16} /></button>}
      </footer>
    </>}
  </div>
}
