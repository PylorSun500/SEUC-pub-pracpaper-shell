import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { countTreeNodes, filterTreeForSearch, statsForQuestions, type ChapterTreeNode } from '../lib/chapterTree'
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
import { ActionBar } from './ui/ActionBar'
import { ModalSheet } from './ui/ModalSheet'

type Props = {
  questions: Question[]
  settings: AppSettings
  progress: ProgressState
  matchedCount: number
  sync: SyncMeta
  subject: SubjectId
  selectedTypes: QuestionType[]
  statusFilter: StatusFilter
  selectedSections: string[]
  chapterTree: ChapterTreeNode[]
  expandedIds: string[]
  onToggleType: (type: QuestionType) => void
  onStatusFilter: (status: StatusFilter) => void
  onClearFilters: () => void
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
  { id: 'study', label: '背题' },
]

function syncStatusLabel(settings: AppSettings, sync: SyncMeta): string {
  if (settings.source === 'demo') return '示例题库'
  if (sync.status === 'syncing') return '读取中'
  if (sync.status === 'error') return sync.message || '读取失败'
  if (sync.lastSyncedAt) return '已同步'
  return '未读取'
}

export function Dashboard({
  questions,
  settings,
  progress,
  matchedCount,
  sync,
  subject,
  selectedTypes,
  statusFilter,
  selectedSections,
  chapterTree,
  expandedIds,
  onToggleType,
  onStatusFilter,
  onClearFilters,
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
}: Props) {
  const [mode, setMode] = useState<PracticeMode>('sequential')
  const [query, setQuery] = useState('')
  const [confirmNew, setConfirmNew] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [holdProgress, setHoldProgress] = useState(0)
  const holdTimer = useRef<number | null>(null)
  const holdFrame = useRef<number | null>(null)
  const holdStart = useRef<{ x: number; y: number; at: number } | null>(null)
  const suppressClickRef = useRef(false)
  const overall = statsForQuestions(questions, progress)
  const wrongCount = questions.filter((item) => progress.wrongIds.includes(item.id)).length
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
  const filtersActive = selectedTypes.length > 0 || statusFilter !== 'all' || selectedSectionCount > 0
  const github = settings.source === 'github'
  const syncing = sync.status === 'syncing'
  const statusLabel = syncStatusLabel(settings, sync)

  useEffect(() => {
    setQuery('')
  }, [chapterTree])

  useEffect(() => {
    return () => {
      if (holdTimer.current) window.clearTimeout(holdTimer.current)
      if (holdFrame.current) window.cancelAnimationFrame(holdFrame.current)
    }
  }, [])

  function clearHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    if (holdFrame.current) window.cancelAnimationFrame(holdFrame.current)
    holdTimer.current = null
    holdFrame.current = null
    holdStart.current = null
    setHoldProgress(0)
  }

  function requestStart() {
    if (matchedCount === 0) return
    if (resumeProgress) {
      setConfirmNew(true)
      return
    }
    onStart(mode)
  }

  function onContinuePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    suppressClickRef.current = false
    holdStart.current = { x: event.clientX, y: event.clientY, at: performance.now() }
    const tick = () => {
      const start = holdStart.current
      if (!start) return
      const progressValue = Math.min(1, (performance.now() - start.at) / 2000)
      setHoldProgress(progressValue)
      if (progressValue < 1) holdFrame.current = window.requestAnimationFrame(tick)
    }
    holdFrame.current = window.requestAnimationFrame(tick)
    holdTimer.current = window.setTimeout(() => {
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
    if (suppressClickRef.current) {
      event.preventDefault()
      suppressClickRef.current = false
      return
    }
    onResume()
  }

  return (
    <div className={`page home-page${resumeProgress ? ' has-paused-session' : ''}`}>
      <section className="card bank-row">
        <div className="bank-row-info">
          <div className="bank-row-main">
            <p className="bank-source">{settings.source === 'demo' ? '示例' : 'GitHub'}</p>
            <p className={`bank-status${sync.status === 'error' ? ' is-error' : ''}`}>{statusLabel}</p>
          </div>
          <div className="bank-stats">
            <span>{overall.total} 题</span>
            <span aria-hidden="true">·</span>
            <span>正确率 {overall.accuracy}%</span>
            <span aria-hidden="true">·</span>
            <button type="button" className="text-btn" onClick={() => onStatusFilter('wrong')}>
              错题 {wrongCount}
            </button>
          </div>
        </div>
        <div className="bank-actions">
          <button
            type="button"
            className="ghost compact"
            disabled={!github || syncing}
            onClick={() => onSync(false)}
          >
            <Icon name="sync" size={16} />
            {syncing ? '读取中' : '同步'}
          </button>
          {github ? (
            <button type="button" className="ghost compact" disabled={syncing} onClick={() => onSync(true)}>
              重新读取
            </button>
          ) : null}
        </div>
      </section>

      <section className="card filter-card">
        <div className="filter-head">
          <h2>筛选与练习方式</h2>
          {filtersActive ? (
            <button type="button" className="text-btn" onClick={onClearFilters}>
              清空筛选
            </button>
          ) : null}
        </div>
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

      <div className="home-dock">
        {resumeProgress ? (
          <div className="paused-strip">
            <span>未完成练习</span>
            <button type="button" className="text-btn" onClick={() => setConfirmDelete(true)}>
              删除断点
            </button>
          </div>
        ) : null}
        <ActionBar variant="fixed">
          {resumeProgress ? (
            <>
              <button type="button" className="ghost" onClick={requestStart} disabled={matchedCount === 0}>
                新开练习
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
            </>
          ) : (
            <button type="button" className="primary" disabled={matchedCount === 0} onClick={requestStart}>
              {matchedCount === 0 ? '没有题目' : `开始练习 · ${matchedCount} 题`}
            </button>
          )}
        </ActionBar>
      </div>

      {confirmNew ? (
        <ModalSheet
          position="center"
          compact
          title="新开练习"
          titleId="new-practice-title"
          onClose={() => setConfirmNew(false)}
          footer={
            <ActionBar variant="sheet">
              <button type="button" className="ghost" onClick={() => setConfirmNew(false)}>
                取消
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setConfirmNew(false)
                  onStart(mode)
                }}
              >
                新开练习
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">当前练习将作废</p>
        </ModalSheet>
      ) : null}

      {confirmDelete ? (
        <ModalSheet
          position="center"
          compact
          title="删除断点"
          titleId="delete-session-title"
          onClose={() => setConfirmDelete(false)}
          footer={
            <ActionBar variant="sheet">
              <button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>
                取消
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setConfirmDelete(false)
                  onDiscardSession()
                }}
              >
                删除断点
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">删除后将无法继续这次练习</p>
        </ModalSheet>
      ) : null}
    </div>
  )
}
