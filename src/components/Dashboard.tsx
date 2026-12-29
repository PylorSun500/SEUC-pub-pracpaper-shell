import { useEffect, useMemo, useState } from 'react'
import {
  collectQuestionTags,
  countTreeNodes,
  filterTreeForSearch,
  type ChapterTreeNode,
} from '../lib/chapterTree'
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
  sync: SyncMeta
  warningsCount: number
  selectedTypes: QuestionType[]
  statusFilter: StatusFilter
  selectedSections: string[]
  selectedTags: string[]
  chapterTree: ChapterTreeNode[]
  expandedIds: string[]
  onToggleType: (type: QuestionType) => void
  onToggleTag: (tag: string) => void
  onStatusFilter: (status: StatusFilter) => void
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
  onClearSelection: () => void
  onExpandAll: () => void
  onCollapseAll: () => void
  onStart: (mode: PracticeMode) => void
  onSync: (force: boolean) => void
  onOpenSettings: () => void
  onOpenDiagnostics: () => void
}

const TYPES: QuestionType[] = ['single', 'multiple', 'judge', 'fill', 'practical']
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
  sync,
  warningsCount,
  selectedTypes,
  statusFilter,
  selectedSections,
  selectedTags,
  chapterTree,
  expandedIds,
  onToggleType,
  onToggleTag,
  onStatusFilter,
  onToggleSelect,
  onToggleExpand,
  onClearSelection,
  onExpandAll,
  onCollapseAll,
  onStart,
  onSync,
  onOpenSettings,
  onOpenDiagnostics,
}: Props) {
  const [mode, setMode] = useState<PracticeMode>('sequential')
  const [query, setQuery] = useState('')
  const overall = statsFor(questions, progress)
  const tags = useMemo(() => collectQuestionTags(questions), [questions])
  const nodeCount = useMemo(() => countTreeNodes(chapterTree), [chapterTree])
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
          <button type="button" className="stat-btn" onClick={() => onStart('wrong')}>
            错题 <strong>{progress.wrongIds.length}</strong>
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
        </div>
        <button type="button" className="primary" onClick={() => onStart(mode)}>
          开始练习
        </button>
      </section>

      <section className="card filter-card">
        <h2>筛选</h2>
        <div className="chip-row">
          {TYPES.map((type) => (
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
        {tags.length > 0 ? (
          <div className="chip-row">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={selectedTags.includes(tag) ? 'chip active' : 'chip'}
                onClick={() => onToggleTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        ) : null}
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
            连接题库
          </button>
          <button type="button" className="ghost" onClick={onOpenDiagnostics}>
            <Icon name="check-list" size={18} />
            查看格式{warningsCount ? ` ${warningsCount}` : ''}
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
