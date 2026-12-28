import { useEffect, useMemo, useState } from 'react'
import { gradeQuestion } from '../lib/grade'
import { splitBlanks } from '../lib/normalize'
import type { FeedbackMode, PracticeMode, ProgressState, Question } from '../types'
import { TYPE_LABEL } from '../types'
import { Icon } from './Icon'
import { MarkdownText } from './MarkdownText'

type SessionAnswer = {
  given: string
  revealed: boolean
  correct?: boolean
  detail?: string
}

type Props = {
  questions: Question[]
  mode: PracticeMode
  feedbackMode: FeedbackMode
  progress: ProgressState
  onExit: () => void
  onOpenSettings: () => void
  onRetryWrong: () => void
  onRecord: (question: Question, given: string, correct: boolean, selfGraded: boolean) => void
  onToggleBookmark: (id: string) => void
  onToggleMastered: (id: string) => void
}

export function Practice({
  questions,
  mode,
  feedbackMode,
  progress,
  onExit,
  onOpenSettings,
  onRetryWrong,
  onRecord,
  onToggleBookmark,
  onToggleMastered,
}: Props) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, SessionAnswer>>({})
  const [draft, setDraft] = useState('')
  const [multi, setMulti] = useState<string[]>([])
  const [blanks, setBlanks] = useState<string[]>([])
  const [order, setOrder] = useState<string[]>([])
  const [navOpen, setNavOpen] = useState(false)
  const [done, setDone] = useState(false)

  const question = questions[index]
  const study = mode === 'study'
  const current = question ? answers[question.id] : undefined
  const revealed = study || Boolean(current?.revealed)

  useEffect(() => {
    if (!question) return
    const previous = answers[question.id]
    setDraft(previous?.given ?? '')
    setMulti(previous?.given ? previous.given.split('') : [])
    const count = Math.max(question.blanks, 1)
    setBlanks(previous?.given ? splitBlanks(previous.given).concat(Array(count).fill('')).slice(0, count) : Array(count).fill(''))
    setOrder([])
    window.scrollTo(0, 0)
    // Restore the in-session draft only when the visible question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavOpen(false)
        return
      }
      if (!question || done) return
      const target = event.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      if (event.key === 'ArrowRight') setIndex((value) => Math.min(questions.length - 1, value + 1))
      if (event.key === 'ArrowLeft') setIndex((value) => Math.max(0, value - 1))
      if (question.type === 'judge') {
        if (event.key.toLowerCase() === 't') submit('T')
        if (event.key.toLowerCase() === 'f') submit('F')
      }
      const choiceKey = event.key.toUpperCase()
      const num = Number(event.key)
      const option = question.options[num - 1]?.key ?? (['A', 'B', 'C', 'D'].includes(choiceKey) ? choiceKey : '')
      if (option && question.options.some((item) => item.key === option)) {
        if (question.type === 'multiple') toggleMulti(option)
        else submit(option)
      }
      if (event.key === 'Enter' && (question.type === 'multiple' || question.type === 'fill' || question.practicalMode === 'open' || question.practicalMode === 'order')) {
        submitCurrent()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const summary = useMemo(() => {
    const answered = questions.filter((item) => answers[item.id]?.revealed)
    const correct = answered.filter((item) => answers[item.id]?.correct)
    return { answered: answered.length, correct: correct.length }
  }, [answers, questions])

  if (!question) {
    return (
      <div className="page">
        <section className="card">
          <h1>没有符合条件的题目</h1>
          <button type="button" className="primary" onClick={onExit}>
            返回首页
          </button>
        </section>
      </div>
    )
  }

  function toggleMulti(key: string) {
    setMulti((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
  }

  function currentGiven(): string {
    if (!question) return ''
    if (question.type === 'multiple') return [...multi].sort().join('')
    if (question.type === 'fill') return blanks.map((item) => item.trim()).join('；')
    if (question.practicalMode === 'order') return order.join('') || draft
    return draft
  }

  function submit(given: string) {
    if (!question || revealed) return
    const result = gradeQuestion(question, given)
    const next: SessionAnswer = {
      given,
      revealed: true,
      correct: result.correct,
      detail: result.detail,
    }
    setAnswers((prev) => ({ ...prev, [question.id]: next }))
    onRecord(question, given, result.correct, false)
  }

  function submitCurrent() {
    submit(currentGiven())
  }

  function selfGrade(correct: boolean) {
    if (!question) return
    const given = current?.given ?? currentGiven()
    setAnswers((prev) => ({
      ...prev,
      [question.id]: { given, revealed: true, correct, detail: correct ? '已自行判定为正确' : '已自行判定为错误' },
    }))
    onRecord(question, given, correct, true)
  }

  function chooseOption(key: string) {
    if (revealed) return
    if (question.type === 'multiple') {
      toggleMulti(key)
      return
    }
    setDraft(key)
    if (feedbackMode === 'instant') submit(key)
  }

  const needsSubmit =
    !revealed &&
    (question.type === 'multiple' ||
      question.type === 'fill' ||
      question.practicalMode === 'open' ||
      question.practicalMode === 'order' ||
      (feedbackMode === 'submit' && (question.type === 'single' || question.practicalMode === 'choice' || question.type === 'judge')))

  const last = index === questions.length - 1
  const primaryLabel = revealed ? (last ? '完成本轮' : '下一题') : needsSubmit ? '提交答案' : last ? '完成本轮' : '下一题'
  const primaryDisabled = !revealed && !needsSubmit

  function runPrimary() {
    if (!revealed && needsSubmit) {
      submitCurrent()
      return
    }
    if (!revealed) return
    if (last) setDone(true)
    else setIndex((value) => value + 1)
  }

  if (done) {
    const missed = summary.answered - summary.correct
    return (
      <div className="page">
        <section className="card summary">
          <p className="eyebrow">本轮结束</p>
          <h1>
            {summary.correct} / {questions.length}
          </h1>
          <p className="lede">
            正确率 {questions.length ? Math.round((summary.correct / questions.length) * 100) : 0}% · 已作答 {summary.answered} 题。
          </p>
          <div className="row wrap">
            {missed > 0 ? (
              <button type="button" className="primary" onClick={onRetryWrong}>
                再练错题
              </button>
            ) : (
              <button type="button" className="primary" onClick={onExit}>
                返回首页
              </button>
            )}
            {missed > 0 ? (
              <button type="button" className="ghost" onClick={onExit}>
                返回首页
              </button>
            ) : null}
          </div>
        </section>
      </div>
    )
  }

  const bookmarked = progress.bookmarkIds.includes(question.id)
  const mastered = progress.masteredIds.includes(question.id)
  const showSelfGrade =
    revealed &&
    (question.type === 'fill' || question.practicalMode === 'open' || question.practicalMode === 'order')
  const answerLetters = (question.answer ?? '').toUpperCase()
  const givenLetters = (current?.given ?? (question.type === 'multiple' ? multi.join('') : draft)).toUpperCase()

  return (
    <div className="page practice-page">
      <div className="practice-top">
        <button type="button" className="ghost" onClick={onExit}>
          <Icon name="exit" size={18} />
          退出
        </button>
        <div className="practice-center">
          <div className="progress-meta">
            第 {index + 1} / {questions.length} 题
          </div>
          <div className="bar">
            <span style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
          </div>
        </div>
        <button type="button" className="ghost" onClick={() => setNavOpen(true)}>
          <Icon name="grid" size={18} />
          题号
        </button>
        <button type="button" className="ghost compact mobile-settings" onClick={onOpenSettings}>
          <Icon name="settings" size={18} />
          设置
        </button>
      </div>

      <article className="card question-card">
        <div className="q-meta">
          <div className="q-meta-main">
            <span className="badge">{TYPE_LABEL[question.type]}</span>
            <span className="meta">
              {question.chapter} · {question.sectionTitle} · {question.answerKey}
            </span>
          </div>
          <div className="q-meta-actions">
            <button
              type="button"
              className="ghost compact"
              onClick={() => onToggleBookmark(question.id)}
              aria-pressed={bookmarked}
            >
              <Icon name="bookmark" solid={bookmarked} size={18} />
              {bookmarked ? '已收藏' : '收藏'}
            </button>
            <button
              type="button"
              className="ghost compact"
              onClick={() => onToggleMastered(question.id)}
              aria-pressed={mastered}
            >
              <Icon name="mastered" solid={mastered} size={18} />
              {mastered ? '已掌握' : '标记已掌握'}
            </button>
          </div>
        </div>

        {question.caseContext ? (
          <blockquote className="case-box">
            <MarkdownText text={question.caseContext} />
          </blockquote>
        ) : null}

        <MarkdownText className="stem" text={question.stem} />

        {question.steps.length > 0 ? (
          <ul className="step-list">
            {question.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        ) : null}

        {question.options.length > 0 ? (
          <div className="options">
            {question.options.map((option, optionIndex) => {
              const selected =
                question.type === 'multiple' ? multi.includes(option.key) : (current?.given ?? draft) === option.key
              const isAnswer = revealed && answerLetters.includes(option.key)
              const isWrongPick = revealed && selected && !isAnswer
              const isMissed = revealed && question.type === 'multiple' && isAnswer && !givenLetters.includes(option.key)
              const state = isWrongPick ? 'wrong' : isMissed ? 'missed' : isAnswer ? 'correct' : selected ? 'selected' : ''
              return (
                <button
                  key={option.key}
                  type="button"
                  className={`option ${state}`}
                  onClick={() => chooseOption(option.key)}
                >
                  <span className="option-key">{option.key}</span>
                  <MarkdownText className="option-text" text={option.text} />
                  <span className="kbd-hint">{optionIndex + 1}</span>
                  <span className="option-mark">
                    {isAnswer ? <Icon name="check" size={18} /> : null}
                    {isWrongPick ? <Icon name="cross" size={18} /> : null}
                  </span>
                </button>
              )
            })}
          </div>
        ) : null}

        {question.type === 'judge' ? (
          <div className="judge-row">
            {(['T', 'F'] as const).map((value) => {
              const selected = current?.given === value
              const isAnswer = revealed && (question.answer ?? '').toUpperCase().startsWith(value)
              const isWrongPick = revealed && selected && !isAnswer
              return (
                <button
                  key={value}
                  type="button"
                  className={`judge ${selected ? 'selected' : ''} ${isAnswer ? 'correct' : ''} ${isWrongPick ? 'wrong' : ''}`}
                  onClick={() => submit(value)}
                >
                  {isAnswer ? <Icon name="check" size={18} /> : null}
                  {isWrongPick ? <Icon name="cross" size={18} /> : null}
                  {value === 'T' ? '正确 (T)' : '错误 (F)'}
                </button>
              )
            })}
          </div>
        ) : null}

        {question.type === 'fill' ? (
          <div className="blank-list">
            {blanks.map((value, blankIndex) => (
              <label key={blankIndex}>
                第 {blankIndex + 1} 空
                <input
                  value={value}
                  disabled={revealed}
                  onChange={(e) =>
                    setBlanks((prev) => prev.map((item, i) => (i === blankIndex ? e.target.value : item)))
                  }
                />
              </label>
            ))}
          </div>
        ) : null}

        {question.practicalMode === 'order' ? (
          <div className="order-box">
            <p className="hint">按正确顺序点击步骤，或在下方直接输入如 ①②③。</p>
            <div className="chip-row">
              {question.steps.map((step) => {
                const mark = step.slice(0, 1)
                return (
                  <button
                    key={step}
                    type="button"
                    className={order.includes(mark) ? 'chip active' : 'chip'}
                    disabled={revealed}
                    onClick={() =>
                      setOrder((prev) => (prev.includes(mark) ? prev.filter((item) => item !== mark) : [...prev, mark]))
                    }
                  >
                    {mark}
                  </button>
                )
              })}
            </div>
            <input
              value={draft}
              disabled={revealed}
              placeholder="也可手动输入顺序"
              onChange={(e) => setDraft(e.target.value)}
            />
            {order.length > 0 ? <p className="hint">当前顺序：{order.join('')}</p> : null}
          </div>
        ) : null}

        {question.practicalMode === 'open' ? (
          <textarea
            rows={4}
            value={draft}
            disabled={revealed}
            placeholder="写下你的答案"
            onChange={(e) => setDraft(e.target.value)}
          />
        ) : null}

        {revealed ? (
          <div className={`feedback ${current?.correct || study ? 'ok' : 'bad'}`}>
            <div className="feedback-title">
              {study || current?.correct ? <Icon name="check" size={18} /> : <Icon name="cross" size={18} />}
              {study ? '参考答案' : current?.correct ? '回答正确' : '回答错误'}
            </div>
            {current?.detail ? <p className="feedback-body">{current.detail}</p> : null}
            <p className="feedback-body">
              标准答案：<b>{question.answer ?? '（缺失）'}</b>
            </p>
            <p className="explain-label">考点 / 解析</p>
            {question.explanation ? (
              <MarkdownText className="feedback-body" text={question.explanation} />
            ) : (
              <p className="hint">本题暂无解析。</p>
            )}
            {showSelfGrade ? (
              <div className="row wrap">
                <button type="button" className="ghost" onClick={() => selfGrade(true)}>
                  我答对了
                </button>
                <button type="button" className="ghost" onClick={() => selfGrade(false)}>
                  我答错了
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="desktop-actions">
          <button type="button" className="ghost" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
            <Icon name="prev" size={18} />
            上一题
          </button>
          <button type="button" className="primary" disabled={primaryDisabled} onClick={runPrimary}>
            {primaryLabel}
            {revealed && !last ? <Icon name="next" size={18} /> : null}
          </button>
        </div>
      </article>

      <div className="thumb-bar">
        <button type="button" className="ghost" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
          <Icon name="prev" size={18} />
          上一题
        </button>
        <button type="button" className="primary" disabled={primaryDisabled} onClick={runPrimary}>
          {primaryLabel}
        </button>
      </div>

      {navOpen ? (
        <div className="overlay" onClick={() => setNavOpen(false)} role="presentation">
          <div className="sheet" onClick={(event) => event.stopPropagation()}>
            <header className="modal-head">
              <h2>题目导航</h2>
              <button type="button" className="icon-btn" onClick={() => setNavOpen(false)} aria-label="关闭">
                <Icon name="close" size={18} />
              </button>
            </header>
            <div className="nav-grid">
              {questions.map((item, itemIndex) => {
                const state = answers[item.id]
                const cls = !state?.revealed ? '' : state.correct ? 'ok' : 'bad'
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-cell ${cls} ${itemIndex === index ? 'current' : ''}`}
                    onClick={() => {
                      setIndex(itemIndex)
                      setNavOpen(false)
                    }}
                  >
                    {itemIndex + 1}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
