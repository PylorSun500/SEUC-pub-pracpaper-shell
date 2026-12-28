import { useEffect, useMemo, useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { DiagnosticsDrawer } from './components/DiagnosticsDrawer'
import { Icon } from './components/Icon'
import { Practice } from './components/Practice'
import { SettingsModal } from './components/SettingsModal'
import { useTheme } from './hooks/useTheme'
import { flattenQuestions, loadDemoBank, shuffle } from './lib/bank'
import { collectBankWarnings } from './parser/parseMarkdown'
import { loadCachedBank, resetQuestionCache, syncQuestionBank } from './lib/sync'
import {
  EMPTY_SYNC,
  exportBackup,
  importBackup,
  loadProgress,
  loadSettings,
  loadSyncMeta,
  saveProgress,
  saveSettings,
  saveSyncMeta,
  toggleId,
} from './lib/storage'
import type {
  AppSettings,
  ParsedFile,
  PracticeMode,
  ProgressState,
  Question,
  QuestionType,
  RepoSettings,
  StatusFilter,
  SyncMeta,
} from './types'
import './index.css'

type View = 'home' | 'practice'

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress())
  const [sync, setSync] = useState<SyncMeta>(() => loadSyncMeta())
  const [files, setFiles] = useState<ParsedFile[]>(() => (loadSettings().source === 'demo' ? loadDemoBank() : []))
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedSections, setSelectedSections] = useState<string[]>([])
  const [view, setView] = useState<View>('home')
  const [session, setSession] = useState<{ questions: Question[]; mode: PracticeMode } | null>(null)
  const [toast, setToast] = useState('')

  useTheme(settings.theme)

  useEffect(() => {
    const locked = settingsOpen || diagnosticsOpen
    document.body.style.overflow = locked ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [settingsOpen, diagnosticsOpen])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  useEffect(() => {
    saveSyncMeta(sync)
  }, [sync])

  useEffect(() => {
    if (settings.source === 'demo') {
      setFiles(loadDemoBank())
      return
    }
    void loadCachedBank().then((cached) => {
      if (cached.length) setFiles(cached)
    })
  }, [settings.source])

  const questions = useMemo(() => flattenQuestions(files), [files])
  const warnings = useMemo(() => collectBankWarnings(files), [files])
  const dark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const filtered = useMemo(() => {
    return questions.filter((question) => {
      if (selectedSections.length && !selectedSections.includes(question.filePath)) return false
      if (selectedTypes.length && !selectedTypes.includes(question.type)) return false
      if (statusFilter === 'unseen' && progress.records[question.id]) return false
      if (statusFilter === 'wrong' && !progress.wrongIds.includes(question.id)) return false
      if (statusFilter === 'bookmarked' && !progress.bookmarkIds.includes(question.id)) return false
      return true
    })
  }, [questions, selectedSections, selectedTypes, statusFilter, progress])

  function showToast(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2400)
  }

  async function handleSync(force: boolean, repo: RepoSettings = settings.repo) {
    setSync((prev) => ({ ...prev, status: 'syncing', message: force ? '正在强制刷新…' : '正在同步…' }))
    try {
      const result = await syncQuestionBank(repo, {
        force,
        onProgress: (message) => setSync((prev) => ({ ...prev, status: 'syncing', message })),
      })
      setFiles(result.files)
      setSync(result.meta)
    } catch (error) {
      const message = error instanceof Error ? error.message : '同步失败'
      setSync((prev) => ({ ...prev, status: 'error', message }))
      showToast(message)
    }
  }

  function startPractice(mode: PracticeMode) {
    let pool = filtered
    if (mode === 'wrong') {
      pool = questions.filter((question) => progress.wrongIds.includes(question.id))
    }
    if (pool.length === 0) {
      showToast(mode === 'wrong' ? '当前没有错题。' : '没有符合筛选条件的题目。')
      return
    }
    const ordered = mode === 'shuffled' ? shuffle(pool) : pool
    setSession({ questions: ordered, mode })
    setView('practice')
    window.scrollTo(0, 0)
  }

  function recordAnswer(question: Question, given: string, correct: boolean, selfGraded: boolean) {
    setProgress((prev) => {
      const records = {
        ...prev.records,
        [question.id]: { questionId: question.id, given, correct, selfGraded, at: Date.now() },
      }
      let wrongIds = prev.wrongIds.filter((id) => id !== question.id)
      let masteredIds = prev.masteredIds
      if (!correct) {
        wrongIds = [...wrongIds, question.id]
        masteredIds = masteredIds.filter((id) => id !== question.id)
      }
      return { ...prev, records, wrongIds, masteredIds }
    })
  }

  function toggleTheme() {
    const nextDark = document.documentElement.dataset.theme !== 'dark'
    setSettings((prev) => ({ ...prev, theme: nextDark ? 'dark' : 'light' }))
  }

  return (
    <div className={`app-shell ${view === 'practice' && session ? 'is-practice' : ''}`}>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setView('home')}>
          <span>刷题本</span>
          <small>公开空壳 · 私有题库</small>
        </button>
        <div className="row">
          <button type="button" className="ghost" onClick={() => setDiagnosticsOpen(true)}>
            <Icon name="check-list" size={18} />
            校验{warnings.length ? ` ${warnings.length}` : ''}
          </button>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={dark ? '切换浅色模式' : '切换深色模式'}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <button type="button" className="ghost" onClick={() => setSettingsOpen(true)}>
            <Icon name="settings" size={18} />
            设置
          </button>
        </div>
      </header>

      {view === 'home' || !session ? (
        <Dashboard
          files={files}
          questions={questions}
          settings={settings}
          progress={progress}
          sync={settings.source === 'demo' ? { ...EMPTY_SYNC, fileCount: files.length, questionCount: questions.length, message: '示例题已就绪，无需同步。' } : sync}
          warningsCount={warnings.length}
          selectedTypes={selectedTypes}
          statusFilter={statusFilter}
          selectedSections={selectedSections}
          onToggleType={(type) =>
            setSelectedTypes((prev) => (prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]))
          }
          onStatusFilter={setStatusFilter}
          onToggleSection={(path) =>
            setSelectedSections((prev) => (prev.includes(path) ? prev.filter((item) => item !== path) : [...prev, path]))
          }
          onSelectChapter={(_chapter, paths) => {
            setSelectedSections((prev) => {
              const allOn = paths.every((path) => prev.includes(path))
              if (allOn) return prev.filter((path) => !paths.includes(path))
              return [...new Set([...prev, ...paths])]
            })
          }}
          onStart={startPractice}
          onSync={(force) => void handleSync(force)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        />
      ) : (
        <Practice
          questions={session.questions}
          mode={session.mode}
          feedbackMode={settings.feedbackMode}
          progress={progress}
          onExit={() => {
            setView('home')
            setSession(null)
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onRetryWrong={() => {
            setView('home')
            setSession(null)
            window.setTimeout(() => startPractice('wrong'), 0)
          }}
          onRecord={recordAnswer}
          onToggleBookmark={(id) =>
            setProgress((prev) => ({
              ...prev,
              bookmarkIds: toggleId(prev.bookmarkIds, id, !prev.bookmarkIds.includes(id)),
            }))
          }
          onToggleMastered={(id) =>
            setProgress((prev) => {
              const on = !prev.masteredIds.includes(id)
              return {
                ...prev,
                masteredIds: toggleId(prev.masteredIds, id, on),
                wrongIds: on ? prev.wrongIds.filter((item) => item !== id) : prev.wrongIds,
              }
            })
          }
        />
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next)
          if (next.source === 'github') {
            void handleSync(false, next.repo)
            showToast('设置已保存，正在同步')
          } else {
            showToast('设置已保存')
          }
        }}
        onClearToken={() => {
          setSettings((prev) => ({ ...prev, repo: { ...prev.repo, token: '' } }))
          showToast('令牌已清除')
        }}
        onClearCache={() => {
          void resetQuestionCache().then(() => {
            if (settings.source === 'github') setFiles([])
            setSync(EMPTY_SYNC)
            showToast('题目缓存已清空')
          })
        }}
        onExport={() => {
          const blob = new Blob([exportBackup(settings, progress)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = 'quiz-practice-backup.json'
          link.click()
          URL.revokeObjectURL(url)
        }}
        onImport={(file) => {
          void file.text().then((raw) => {
            try {
              const data = importBackup(raw)
              if (data.progress) setProgress({ ...progress, ...data.progress })
              if (data.settings) {
                setSettings((prev) => ({
                  ...prev,
                  ...data.settings,
                  repo: { ...prev.repo, ...data.settings?.repo, token: prev.repo.token },
                }))
              }
              showToast('进度已导入')
            } catch {
              showToast('导入失败，请检查 JSON 文件')
            }
          })
        }}
      />

      <DiagnosticsDrawer open={diagnosticsOpen} warnings={warnings} onClose={() => setDiagnosticsOpen(false)} />
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
