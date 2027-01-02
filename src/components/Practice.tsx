import { useEffect, useMemo, useRef, useState } from 'react'
import type { PracticeSnapshot, SessionAnswer } from '../lib/practiceSessionMachine'
import { gradeQuestion } from '../lib/grade'
import { blanksForQuestion } from '../lib/fillBlanks'
import { practiceClickAllowed } from '../lib/practiceInputGate'
import { chapterMissBreakdown } from '../lib/summaryReview'
import type { FeedbackMode, PracticeMode, ProgressState, Question } from '../types'
import { TYPE_LABEL } from '../types'
import { Icon } from './Icon'
import { MarkdownText } from './MarkdownText'
import { ActionBar } from './ui/ActionBar'
import { ModalSheet } from './ui/ModalSheet'

function selectionInside(element: HTMLElement): boolean {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false
  const node = selection.anchorNode
  return Boolean(node && element.contains(node))
}

type Props = {
  questions: Question[]
  mode: PracticeMode
  feedbackMode: FeedbackMode
  progress: ProgressState
  initial?: Pick<PracticeSnapshot, 'index' | 'answers' | 'draft' | 'multi' | 'blanks' | 'order' | 'done'>
  onExit: () => void
  onOpenSettings: () => void
  onRetryWrong: () => void
  onRecord: (question: Question, given: string, correct: boolean, selfGraded: boolean) => void
  onToggleBookmark: (id: string) => void
  onToggleMastered: (id: string) => void
  onSessionChange?: (patch: Pick<PracticeSnapshot, 'index' | 'answers' | 'draft' | 'multi' | 'blanks' | 'order' | 'done'>) => void
}

export function Practice({
  questions,
  mode,
  feedbackMode,
  progress,
  initial,
  onExit,
  onOpenSettings,
  onRetryWrong,
  onRecord,
  onToggleBookmark,
  onToggleMastered,
  onSessionChange,
}: Props) {
  const [index, setIndex] = useState(initial?.index ?? 0)
  const [answers, setAnswers] = useState<Record<string, SessionAnswer>>(initial?.answers ?? {})
  const [draft, setDraft] = useState(initial?.draft ?? '')
  const [multi, setMulti] = useState<string[]>(initial?.multi ?? [])
  const [blanks, setBlanks] = useState<string[]>(() => {
    const first = questions[initial?.index ?? 0]
    if (!first) return initial?.blanks ?? []
    return blanksForQuestion(first, initial?.blanks ?? [], initial?.answers[first.id]?.given ?? '')
  })
  const [order, setOrder] = useState<string[]>(initial?.order ?? [])
  const [navOpen, setNavOpen] = useState(false)
  const [done, setDone] = useState(initial?.done ?? false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const skipRestore = useRef(Boolean(initial))
  const mountedAt = useRef(Date.now())
  const freshPointerDown = useRef(false)

  function inputAllowed() {
    return practiceClickAllowed(mountedAt.current, Date.now(), freshPointerDown.current)
  }

  const question = questions[index]
  const study = mode === 'study'
  const current = question ? answers[question.id] : undefined
  const revealed = study || Boolean(current?.revealed)

  useEffect(() => {
    onSessionChange?.({ index, answers, draft, multi, blanks, order, done })
  }, [index, answers, draft, multi, blanks, order, done, onSessionChange])

  useEffect(() => {
    if (!question) return
    if (skipRestore.current) {
      skipRestore.current = false
      setBlanks((current) => blanksForQuestion(question, current, answers[question.id]?.given ?? ''))
      window.scrollTo(0, 0)
      return
    }
    const previous = answers[question.id]
    setDraft(previous?.given ?? '')
    setMulti(previous?.given ? previous.given.split('') : [])
    setBlanks(blanksForQuestion(question, [], previous?.given ?? ''))
    setOrder([])
    window.scrollTo(0, 0)
    // Restore the in-session draft only when the visible question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return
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

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => {
      setKeyboardOpen(viewport.height < window.innerHeight * 0.78)
    }
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    update()
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])

  function onTextFocus(event: { currentTarget: HTMLElement }) {
    setInputFocused(true)
    event.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  function onTextBlur() {
    setInputFocused(false)
  }

  const summary = useMemo(() => {
    const answered = questions.filter((item) => answers[item.id]?.revealed)
    const correct = answered.filter((item) => answers[item.id]?.correct)
    return { answered: answered.length, correct: correct.length }
  }, [answers, questions])

  if (!question) {
    return (
      <div className="page">
        <section className="card">
          <h1>没有题目</h1>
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
    if (!inputAllowed()) return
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
      [question.id]: { given, revealed: true, correct },
    }))
    onRecord(question, given, correct, true)
  }

  function chooseOption(key: string) {
    if (!inputAllowed() || revealed) return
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
    if (!inputAllowed()) return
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
    const misses = chapterMissBreakdown(questions, answers)
    const perfect = missed === 0 && summary.answered === questions.length
    return (
      <div className="page practice-page summary-page">
        <div className="practice-top summary-top">
          <div className="practice-center">
            <div className="progress-meta">本轮结束</div>
          </div>
        </div>
        <section className="card summary">
          {perfect ? <p className="summary-perfect">全对</p> : null}
          <h1>
            {summary.correct} / {questions.length}
          </h1>
          <p className="stat-split">
            <span>正确率 {questions.length ? Math.round((summary.correct / questions.length) * 100) : 0}%</span>
            <span>已作答 {summary.answered} 题</span>
          </p>
          {misses.length > 0 ? (
            <ul className="miss-list">
              {misses.map((item) => (
                <li key={item.chapter}>
                  <span>{item.chapter}</span>
                  <strong>{item.wrong}</strong>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        <ActionBar variant="fixed">
          {missed > 0 ? (
            <>
              <button type="button" className="ghost" onClick={onExit}>
                返回首页
              </button>
              <button type="button" className="primary" onClick={onRetryWrong}>
                再练错题 · {missed} 题
              </button>
            </>
          ) : (
            <button type="button" className="primary" onClick={onExit}>
              返回首页
            </button>
          )}
        </ActionBar>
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
    <div
      className={`page practice-page${keyboardOpen || inputFocused ? ' keyboard-open' : ''}`}
      onPointerDown={() => {
        freshPointerDown.current = true
      }}
    >
      <div className="practice-top">
        <button type="button" className="ghost" onClick={onExit}>
          <Icon name="exit" size={18} />
          <span className="btn-label">退出</span>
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
          <span className="btn-label">题号</span>
        </button>
        <button type="button" className="ghost practice-settings" onClick={onOpenSettings} aria-label="设置">
          <Icon name="settings" size={18} />
        </button>
      </div>

      <article className="card question-card">
        <div className="q-meta">
          <div className="q-meta-main">
            <span className="badge">{TYPE_LABEL[question.type]}</span>
            <span className="meta meta-row">
              <span>{question.chapter}</span>
              <span>{question.sectionTitle}</span>
              <span>{question.answerKey}</span>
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
              <span className="btn-label">{bookmarked ? '已收藏' : '收藏'}</span>
            </button>
            <button
              type="button"
              className="ghost compact"
              onClick={() => onToggleMastered(question.id)}
              aria-pressed={mastered}
            >
              <Icon name="mastered" solid={mastered} size={18} />
              <span className="btn-label">{mastered ? '已掌握' : '标记已掌握'}</span>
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
                  onClick={(event) => {
                    if (selectionInside(event.currentTarget)) return
                    chooseOption(option.key)
                  }}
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
                  onClick={() => {
                    if (!inputAllowed()) return
                    submit(value)
                  }}
                >
                  {isAnswer ? <Icon name="check" size={18} /> : null}
                  {isWrongPick ? <Icon name="cross" size={18} /> : null}
                  <span className="btn-label">{value === 'T' ? '正确 T' : '错误 F'}</span>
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
                  onFocus={onTextFocus}
                  onBlur={onTextBlur}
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
              placeholder="①②③"
              onFocus={onTextFocus}
              onBlur={onTextBlur}
              onChange={(e) => setDraft(e.target.value)}
            />
          </div>
        ) : null}

        {question.practicalMode === 'open' ? (
          <textarea
            rows={4}
            value={draft}
            disabled={revealed}
            placeholder="答案"
            onFocus={onTextFocus}
            onBlur={onTextBlur}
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
            <p className="explain-label">答案</p>
            <p className="feedback-body">
              <b>{question.answer ?? '无'}</b>
            </p>
            {question.explanation ? (
              <>
                <p className="explain-label">解析</p>
                <MarkdownText className="feedback-body" text={question.explanation} />
              </>
            ) : null}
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
            <span className="btn-label">上一题</span>
          </button>
          <button type="button" className="primary" disabled={primaryDisabled} onClick={runPrimary}>
            <span className="btn-label">{primaryLabel}</span>
            {revealed && !last ? <Icon name="next" size={18} /> : null}
          </button>
        </div>
      </article>

      {keyboardOpen || inputFocused ? null : (
      <ActionBar variant="fixed">
        <button type="button" className="ghost" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
          <Icon name="prev" size={18} />
          <span className="btn-label">上一题</span>
        </button>
        <button type="button" className="primary" disabled={primaryDisabled} onClick={runPrimary}>
          <span className="btn-label">{primaryLabel}</span>
        </button>
      </ActionBar>
      )}

      {navOpen ? (
        <ModalSheet
          position="center"
          compact
          title="题号"
          titleId="question-nav-title"
          onClose={() => setNavOpen(false)}
          headerEnd={
            <button type="button" className="icon-btn" onClick={() => setNavOpen(false)} aria-label="关闭题号">
              <Icon name="close" size={18} />
            </button>
          }
        >
          <div className="nav-legend">
            <span><i className="nav-swatch" />未做</span>
            <span className="ok"><i className="nav-swatch ok" />对</span>
            <span className="bad"><i className="nav-swatch bad" />错</span>
            <span className="bookmarked"><i className="nav-swatch bookmarked" />收藏</span>
            <span className="current"><i className="nav-swatch current" />当前</span>
          </div>
          <div className="nav-grid">
            {questions.map((item, itemIndex) => {
              const state = answers[item.id]
              const cls = !state?.revealed ? '' : state.correct ? 'ok' : 'bad'
              const marked = progress.bookmarkIds.includes(item.id)
              const label = [
                `第 ${itemIndex + 1} 题`,
                !state?.revealed ? '未做' : state.correct ? '对' : '错',
                marked ? '收藏' : '',
                itemIndex === index ? '当前' : '',
              ]
                .filter(Boolean)
                .join('，')
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-cell ${cls} ${itemIndex === index ? 'current' : ''} ${marked ? 'bookmarked' : ''}`}
                  aria-label={label}
                  aria-current={itemIndex === index ? 'true' : undefined}
                  onClick={() => {
                    setIndex(itemIndex)
                    setNavOpen(false)
                  }}
                >
                  <span>{itemIndex + 1}</span>
                  {state?.revealed && state.correct ? <Icon name="check" size={12} /> : null}
                  {state?.revealed && state.correct === false ? <Icon name="cross" size={12} /> : null}
                </button>
              )
            })}
          </div>
        </ModalSheet>
      ) : null}
    </div>
  )
}
