import { useState } from 'react'
import { groupByChapter } from '../lib/bank'
import type {
  AppSettings,
  ParsedFile,
  PracticeMode,
  ProgressState,
  Question,
  QuestionType,
  StatusFilter,
  SyncMeta,
} from '../types'
import { TYPE_LABEL } from '../types'
import { Icon } from './Icon'

type Props = {
  files: ParsedFile[]
  questions: Question[]
  settings: AppSettings
  progress: ProgressState
  sync: SyncMeta
  warningsCount: number
  selectedTypes: QuestionType[]
  statusFilter: StatusFilter
  selectedSections: string[]
  onToggleType: (type: QuestionType) => void
  onStatusFilter: (status: StatusFilter) => void
  onToggleSection: (path: string) => void
  onSelectChapter: (chapter: string, paths: string[]) => void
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
  files,
  questions,
  settings,
  progress,
  sync,
  warningsCount,
  selectedTypes,
  statusFilter,
  selectedSections,
  onToggleType,
  onStatusFilter,
  onToggleSection,
  onSelectChapter,
  onStart,
  onSync,
  onOpenSettings,
  onOpenDiagnostics,
}: Props) {
  const [mode, setMode] = useState<PracticeMode>('sequential')
  const grouped = groupByChapter(files)
  const overall = statsFor(questions, progress)
  const lastSynced = sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleString('zh-CN') : '尚未同步'

  return (
    <div className="page">
      <section className="hero card">
        <div>
          <p className="eyebrow">{settings.source === 'demo' ? '示例模式' : 'GitHub 私有题库'}</p>
          <h1>按章节刷题，进度留在本机</h1>
          <p className="lede">公开页面不含真实题目。连接仓库后，浏览器会按文件 sha 增量同步 Markdown 题库。</p>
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
        <div className="mode-row" role="tablist" aria-label="练习方式">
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

      <section className="card">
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
      </section>

      <section className="card sync-card">
        <div>
          <h2>题库同步</h2>
          <p className="hint">
            {settings.source === 'demo'
              ? '当前使用内置示例题，可随时在设置中切换到 GitHub。'
              : `上次同步：${lastSynced} · 文件 ${sync.fileCount} · 题目 ${sync.questionCount}`}
          </p>
          {sync.message ? <p className="hint">{sync.message}</p> : null}
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="ghost"
            disabled={settings.source !== 'github' || sync.status === 'syncing'}
            onClick={() => onSync(false)}
          >
            <Icon name="sync" size={18} />
            {sync.status === 'syncing' ? '同步中…' : '立即同步'}
          </button>
          <button
            type="button"
            className="ghost"
            disabled={settings.source !== 'github' || sync.status === 'syncing'}
            onClick={() => onSync(true)}
          >
            强制刷新
          </button>
          <button type="button" className="ghost" onClick={onOpenSettings}>
            <Icon name="settings" size={18} />
            仓库设置
          </button>
          <button type="button" className="ghost" onClick={onOpenDiagnostics}>
            <Icon name="check-list" size={18} />
            格式校验{warningsCount ? ` ${warningsCount}` : ''}
          </button>
        </div>
      </section>

      <section className="card rail">
        <h2>章节</h2>
        {grouped.map((group) => {
          const chapterQuestions = group.sections.flatMap((section) => section.questions)
          const chapterStats = statsFor(chapterQuestions, progress)
          const paths = group.sections.map((section) => section.path)
          const allSelected = paths.length > 0 && paths.every((path) => selectedSections.includes(path))
          return (
            <div key={group.chapter} className="rail-group">
              <button
                type="button"
                className={allSelected ? 'rail-row selected' : 'rail-row'}
                onClick={() => onSelectChapter(group.chapter, paths)}
              >
                <span className="rail-name">
                  <strong>{group.chapter}</strong>
                  <span className="rail-meta">正确率 {chapterStats.accuracy}%</span>
                </span>
                <span className="rail-meta">
                  {chapterStats.practiced}/{chapterStats.total} 已练
                </span>
              </button>
              {group.sections.map((section) => {
                const sectionStats = statsFor(section.questions, progress)
                const checked = selectedSections.includes(section.path)
                return (
                  <button
                    key={section.path}
                    type="button"
                    className={checked ? 'rail-section selected' : 'rail-section'}
                    onClick={() => onToggleSection(section.path)}
                  >
                    <span className="rail-row" style={{ padding: 0, background: 'transparent', border: 0 }}>
                      <span className="rail-name">
                        <strong>{section.title || section.section}</strong>
                      </span>
                      <span className="rail-meta">
                        {sectionStats.total} 题 · 已练 {sectionStats.practiced}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </section>
    </div>
  )
}
