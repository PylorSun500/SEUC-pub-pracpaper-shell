import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { countTreeNodes, filterTreeForSearch, type ChapterTreeNode } from '../lib/chapterTree'
import { typeFiltersFor, type SubjectId } from '../lib/subjects'
import type {
  AppSettings,
  PracticeMode,
  ProgressState,
  Question,
  QuestionType,
  StatusFilter,
  SyncMeta,
} from '../types'
import { TYPE_LABEL } from '../types'
import { ChapterTree } from './ChapterTree'
import { Icon } from './Icon'

type Props = {
  questions: Question[]
  settings: AppSettings
  progress: ProgressState
  wrongCount: number
  sync: SyncMeta
  warningsCount: number
  subject: SubjectId
  selectedTypes: QuestionType[]
  statusFilter: StatusFilter
  selectedSections: string[]
  chapterTree: ChapterTreeNode[]
  expandedIds: string[]
  onToggleType: (type: QuestionType) => void
  onStatusFilter: (status: StatusFilter) => void
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
  onClearSelection: () => void
  onExpandAll: () => void
  onCollapseAll: () => void
  onStart: (mode: PracticeMode) => void
  onResume: () => void
  onDiscardSession: () => void
  onToggleShuffle: () => void
  resumeProgress: { current: number; total: number } | null
  onSync: (force: boolean) => void
  onOpenSettings: () => void
  onOpenDiagnostics: () => void
}

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'unseen', label: '未做' },
  { id: 'wrong', label: '错题' },
  { id: 'bookmarked', label: '已收藏' },
]
const MODES: { id: PracticeMode; label: string }[] = [
  { id: 'sequential', label: '顺序' },
  { id: 'shuffled', label: '乱序' },
  { id: 'wrong', label: '错题' },
  { id: 'study', label: '背题' },
]

function statsFor(questions: Question[], progress: ProgressState) {
  const practiced = questions.filter((item) => progress.records[item.id]).length
  const correct = questions.filter((item) => progress.records[item.id]?.correct).length
  return {
    total: questions.length,
    practiced,
    accuracy: practiced ? Math.round((correct / practiced) * 100) : 0,
  }
}

export function Dashboard({
  questions,
  settings,
  progress,
  wrongCount,
  sync,
  warningsCount,
  subject,
  selectedTypes,
  statusFilter,
  selectedSections,
  chapterTree,
  expandedIds,
  onToggleType,
  onStatusFilter,
  onToggleSelect,
  onToggleExpand,
  onClearSelection,
  onExpandAll,
  onCollapseAll,
  onStart,
  onResume,
  onDiscardSession,
  onToggleShuffle,
  resumeProgress,
  onSync,
  onOpenSettings,
  onOpenDiagnostics,
}: Props) {
  const [mode, setMode] = useState<PracticeMode>('sequential')
  const [query, setQuery] = useState('')
  const [confirmNew, setConfirmNew] = useState(false)
  const [pendingMode, setPendingMode] = useState<PracticeMode>('sequential')
  const [holdProgress, setHoldProgress] = useState(0)
  const holdTimer = useRef<number | null>(null)
  const holdFrame = useRef<number | null>(null)
  const holdStart = useRef<{ x: number; y: number; at: number } | null>(null)
  const holdFired = useRef(false)
  const suppressClickRef = useRef(false)
  const overall = statsFor(questions, progress)
  const nodeCount = useMemo(() => countTreeNodes(chapterTree), [chapterTree])
  const typeFilters = typeFiltersFor(subject)
  const showTypeFilters = typeFilters.length > 0
  const searching = query.trim().length > 0
  const searchResult = useMemo(
    () => (searching ? filterTreeForSearch(chapterTree, query) : null),
    [chapterTree, query, searching],
  )
  const visibleTree = searchResult?.nodes ?? chapterTree
  const visibleExpanded = searchResult?.expanded ?? expandedIds
  const selectedSectionCount = selectedSections.length

  useEffect(() => {
    setQuery('')
  }, [chapterTree])

  useEffect(() => {
    if (!confirmNew) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmNew(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmNew])

  function clearHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    if (holdFrame.current) window.cancelAnimationFrame(holdFrame.current)
    holdTimer.current = null
    holdFrame.current = null
    holdStart.current = null
    setHoldProgress(0)
  }

  function requestStart(next: PracticeMode) {
    if (resumeProgress) {
      setPendingMode(next)
      setConfirmNew(true)
      return
    }
    onStart(next)
  }

  function onContinuePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    holdFired.current = false
    suppressClickRef.current = false
    holdStart.current = { x: event.clientX, y: event.clientY, at: performance.now() }
    const tick = () => {
      const start = holdStart.current
      if (!start) return
      const progress = Math.min(1, (performance.now() - start.at) / 2000)
      setHoldProgress(progress)
      if (progress < 1) holdFrame.current = window.requestAnimationFrame(tick)
    }
    holdFrame.current = window.requestAnimationFrame(tick)
    holdTimer.current = window.setTimeout(() => {
      holdFired.current = true
      suppressClickRef.current = true
      clearHold()
      onDiscardSession()
    }, 2000)
  }

  function onContinuePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = holdStart.current
    if (!start) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      suppressClickRef.current = true
      clearHold()
    }
  }

  function onContinuePointerUp() {
    clearHold()
  }

  function onContinueClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (suppressClickRef.current || holdFired.current) {
      event.preventDefault()
      suppressClickRef.current = false
      holdFired.current = false
      return
    }
    onResume()
  }

  return (
    <div className="page">
      <section className="hero card">
        <div>
          <p className="eyebrow">{settings.source === 'demo' ? '示例' : 'GitHub'}</p>
        </div>
        <div className="stat-row">
          <span className="stat-pill">
            <strong>{overall.total}</strong> 题
          </span>
          <span className="stat-pill">
            正确率 <strong>{overall.accuracy}%</strong>
          </span>
          <button type="button" className="stat-btn" onClick={() => requestStart('wrong')}>
            错题 <strong>{wrongCount}</strong>
          </button>
        </div>
      </section>

      <section className="card home-cta">
        <h2>开始练习</h2>
        <div className="mode-row" role="tablist" aria-label="练习顺序">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={mode === item.id ? 'mode-pill active' : 'mode-pill'}
              onClick={() => setMode(item.id)}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            className="shuffle-toggle"
            role="switch"
            aria-checked={settings.shuffleOptions}
            onClick={onToggleShuffle}
          >
            选项打乱
            <span className={settings.shuffleOptions ? 'switch on' : 'switch'} aria-hidden="true" />
          </button>
        </div>
        {resumeProgress ? (
          <div className="start-row">
            <button type="button" className="ghost" onClick={() => requestStart(mode)}>
              开始练习
            </button>
            <button
              type="button"
              className="primary continue-btn"
              onPointerDown={onContinuePointerDown}
              onPointerMove={onContinuePointerMove}
              onPointerUp={onContinuePointerUp}
              onPointerCancel={clearHold}
              onPointerLeave={clearHold}
              onClick={onContinueClick}
              onContextMenu={(event) => event.preventDefault()}
            >
              <span className="continue-fill" style={{ width: `${holdProgress * 100}%` }} />
              <span className="continue-label">
                继续练习 · {resumeProgress.current}/{resumeProgress.total}
              </span>
            </button>
          </div>
        ) : (
          <button type="button" className="primary" onClick={() => onStart(mode)}>
            开始练习
          </button>
        )}
      </section>

      {confirmNew ? (
        <div className="overlay" onClick={() => setConfirmNew(false)} role="presentation">
          <div className="modal confirm-modal" role="dialog" aria-labelledby="new-practice-title" onClick={(event) => event.stopPropagation()}>
            <header className="modal-head">
              <h2 id="new-practice-title">新开练习</h2>
            </header>
            <p className="confirm-copy">当前练习将作废</p>
            <footer className="modal-foot">
              <button type="button" className="ghost" onClick={() => setConfirmNew(false)}>
                取消
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setConfirmNew(false)
                  onStart(pendingMode)
                }}
              >
                新开练习
              </button>
            </footer>
          </div>
        </div>
      ) : null}

      <section className="card filter-card">
        <h2>筛选</h2>
        {showTypeFilters ? (
          <div className="chip-row">
            {typeFilters.map((type) => (
              <button
                key={type}
                type="button"
                className={selectedTypes.includes(type) ? 'chip active' : 'chip'}
                onClick={() => onToggleType(type)}
              >
                {TYPE_LABEL[type]}
              </button>
            ))}
          </div>
        ) : null}
        <div className="chip-row">
          {STATUSES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={statusFilter === item.id ? 'chip active' : 'chip'}
              onClick={() => onStatusFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section className="card sync-card">
        <div>
          <h2>题库</h2>
          {sync.message ? (
            <p className="icon-line">
              <Icon name={sync.status === 'error' ? 'cross' : 'sync'} size={16} />
              {sync.message}
            </p>
          ) : null}
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="ghost"
            disabled={settings.source !== 'github' || sync.status === 'syncing'}
            onClick={() => onSync(false)}
          >
            <Icon name="sync" size={18} />
            {sync.status === 'syncing' ? '读取中' : '读取题库'}
          </button>
          <button
            type="button"
            className="ghost"
            disabled={settings.source !== 'github' || sync.status === 'syncing'}
            onClick={() => onSync(true)}
          >
            重新读取
          </button>
          <button type="button" className="ghost" onClick={onOpenSettings}>
            <Icon name="settings" size={18} />
            设置
          </button>
          <button type="button" className="ghost" onClick={onOpenDiagnostics}>
            <Icon name="check-list" size={18} />
            查看格式
            {warningsCount ? <span className="warn-badge">{warningsCount}</span> : null}
          </button>
        </div>
      </section>

      <section className="card rail">
        <div className="rail-head">
          <h2>章节</h2>
          <div className="rail-tools">
            <span className="rail-scope">{selectedSectionCount === 0 ? '全部' : selectedSectionCount}</span>
            {selectedSectionCount > 0 ? (
              <button type="button" className="ghost compact" onClick={onClearSelection}>
                清空
              </button>
            ) : null}
            <button type="button" className="ghost compact" onClick={onExpandAll} aria-label="全部展开">
              展开
            </button>
            <button type="button" className="ghost compact" onClick={onCollapseAll} aria-label="全部收起">
              收起
            </button>
          </div>
        </div>
        {nodeCount > 20 ? (
          <div className="tree-search">
            <input
              value={query}
              placeholder="搜索"
              aria-label="搜索章节"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button
                type="button"
                className="icon-btn"
                aria-label="清除搜索"
                onClick={() => setQuery('')}
              >
                <Icon name="close" size={18} />
              </button>
            ) : null}
          </div>
        ) : null}
        <ChapterTree
          nodes={visibleTree}
          selected={selectedSections}
          expanded={visibleExpanded}
          progress={progress}
          query={query}
          matchIds={searchResult?.matchIds ?? []}
          onToggleSelect={onToggleSelect}
          onToggleExpand={onToggleExpand}
        />
      </section>
    </div>
  )
}
