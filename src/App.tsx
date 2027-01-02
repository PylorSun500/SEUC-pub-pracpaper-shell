import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { DiagnosticsDrawer } from './components/DiagnosticsDrawer'
import { Icon } from './components/Icon'
import { Practice } from './components/Practice'
import { SettingsModal } from './components/SettingsModal'
import { SubjectMenu } from './components/SubjectMenu'
import { useTheme } from './hooks/useTheme'
import { apkAsset, compareVersions, fetchLatestRelease } from './lib/appUpdate'
import { flattenQuestions, loadDemoBank, shuffle } from './lib/bank'
import {
  keepSessionOnBankSync,
  reducePracticeSession,
  type PracticeSessionState,
  type PracticeSnapshot,
} from './lib/practiceSessionMachine'
import { shuffleSessionOptions } from './lib/shuffleOptions'
import { buildHomePracticePool, sessionWrongQuestions } from './lib/practicePool'
import { closeTopOverlay, hasOverlay, resolveBackAction } from './lib/backStack'
import { recallSubjectFilters, rememberSubjectFilters } from './lib/filterMemory'
import { buildChapterTree, folderIds, pruneTreePrefs, toggleNodeSelection } from './lib/chapterTree'
import { collectBankWarnings } from './parser/parseMarkdown'
import { loadCachedBank, resetQuestionCache, syncQuestionBank } from './lib/sync'
import {
  EMPTY_SYNC,
  exportBackup,
  importBackup,
  MAX_BACKUP_BYTES,
  hydratePracticeSession,
  loadChapterTreePrefs,
  loadPracticeSession,
  loadProgress,
  loadSettings,
  loadSubjectId,
  loadSyncMeta,
  repoForSubject,
  saveChapterTreePrefs,
  savePracticeSession,
  saveProgress,
  saveSettings,
  saveSubjectId,
  saveSyncMeta,
  toggleId,
} from './lib/storage'
import { AppUpdate } from './native/appUpdate'
import { SUBJECTS, type SubjectId } from './lib/subjects'
import type {
  AppSettings,
  ParsedFile,
  PracticeMode,
  ProgressState,
  Question,
  QuestionType,
  StatusFilter,
  SyncMeta,
} from './types'
import './index.css'

type View = 'home' | 'practice'

export default function App() {
  const [subject, setSubject] = useState<SubjectId>(() => loadSubjectId())
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress(loadSubjectId()))
  const [sync, setSync] = useState<SyncMeta>(() => loadSyncMeta(loadSubjectId()))
  const [files, setFiles] = useState<ParsedFile[]>(() =>
    loadSettings().source === 'demo' ? loadDemoBank(loadSubjectId()) : [],
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [updateOffer, setUpdateOffer] = useState<{ version: string; url: string } | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const nativeApp = Capacitor.isNativePlatform()
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(() => recallSubjectFilters(loadSubjectId()).selectedTypes)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => recallSubjectFilters(loadSubjectId()).statusFilter)
  const [treePrefs, setTreePrefs] = useState(() => loadChapterTreePrefs(loadSubjectId()))
  const [view, setView] = useState<View>('home')
  const [sessionState, setSessionState] = useState<PracticeSessionState>(() => hydratePracticeSession(loadSubjectId()))
  const sessionRef = useRef(sessionState)
  const subjectRef = useRef(subject)
  const [toast, setToast] = useState('')
  const [practiceEpoch, setPracticeEpoch] = useState(0)
  const homeScrollY = useRef(0)
  const viewRef = useRef<View>('home')
  const backRef = useRef<() => void>(() => {})
  sessionRef.current = sessionState
  subjectRef.current = subject
  viewRef.current = view
  const session = sessionState.status === 'active' ? sessionState.snapshot : null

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
    saveProgress(subject, progress)
  }, [progress, subject])

  useEffect(() => {
    saveSyncMeta(subject, sync)
  }, [sync, subject])

  useEffect(() => {
    saveSubjectId(subject)
  }, [subject])

  useEffect(() => {
    if (settings.source === 'demo') {
      setFiles(loadDemoBank(subject))
      return
    }
    void loadCachedBank(subject).then((cached) => {
      setFiles(cached)
    })
  }, [settings.source, subject])

  const questions = useMemo(() => flattenQuestions(files), [files])
  const chapterTree = useMemo(() => buildChapterTree(files), [files])
  const prunedTree = useMemo(
    () => pruneTreePrefs(treePrefs.selected, treePrefs.expanded, chapterTree),
    [treePrefs, chapterTree],
  )
  const warnings = useMemo(() => collectBankWarnings(files), [files])

  useEffect(() => {
    saveChapterTreePrefs(subject, { selected: prunedTree.selected, expanded: prunedTree.expanded })
  }, [prunedTree, subject])
  const dark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const filtered = useMemo(
    () =>
      buildHomePracticePool(questions, {
        subject,
        selectedPaths: prunedTree.selected,
        selectedTypes,
        statusFilter,
        progress,
      }),
    [questions, subject, prunedTree.selected, selectedTypes, statusFilter, progress],
  )

  function showToast(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2400)
  }

  async function checkForUpdate() {
    if (!nativeApp) return
    const release = await fetchLatestRelease()
    if (!release) return
    const asset = apkAsset(release)
    if (!asset) return
    try {
      const info = await CapacitorApp.getInfo()
      if (compareVersions(release.tag_name, info.version) > 0) {
        setUpdateOffer({ version: release.tag_name.replace(/^v/i, ''), url: asset.browser_download_url })
      } else {
        setUpdateOffer(null)
      }
    } catch {
      // Stay quiet when the installed version cannot be read.
    }
  }

  async function downloadUpdate() {
    if (!updateOffer || updateBusy) return
    setUpdateBusy(true)
    try {
      await AppUpdate.installApk({ url: updateOffer.url })
    } catch {
      showToast('无法安装')
    } finally {
      setUpdateBusy(false)
    }
  }

  useEffect(() => {
    void checkForUpdate()
  }, [nativeApp])

  function commitSession(next: PracticeSessionState, nextSubject: SubjectId = subjectRef.current) {
    sessionRef.current = next
    setSessionState(next)
    savePracticeSession(nextSubject, next)
  }

  function persistSession() {
    savePracticeSession(subjectRef.current, sessionRef.current)
  }

  function flushSession() {
    const current = sessionRef.current
    if (current.status === 'active') {
      const paused = reducePracticeSession(current, { type: 'PAUSE' })
      commitSession(paused)
      setView('home')
      return
    }
    persistSession()
  }

  function handleBack() {
    const snapshot = sessionRef.current.snapshot
    const action = resolveBackAction({
      overlayOpen: hasOverlay(),
      practiceActive: viewRef.current === 'practice' && sessionRef.current.status === 'active',
      summaryOpen: viewRef.current === 'practice' && Boolean(snapshot?.done),
    })
    if (action === 'close-overlay') {
      closeTopOverlay()
      return
    }
    if (action === 'leave-summary') {
      commitSession(reducePracticeSession(sessionRef.current, { type: 'COMPLETE' }))
      setView('home')
      return
    }
    if (action === 'pause-practice') {
      flushSession()
      return
    }
    if (nativeApp) void CapacitorApp.exitApp()
  }
  backRef.current = handleBack

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') persistSession()
    }
    const onPageHide = () => persistSession()
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onPageHide)
    let disposed = false
    let removeNative: (() => void) | undefined
    if (nativeApp) {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) persistSession()
      }).then((handle) => {
        if (disposed) {
          void handle.remove()
          return
        }
        removeNative = () => {
          void handle.remove()
        }
      })
    }
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onPageHide)
      removeNative?.()
    }
  }, [nativeApp])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') backRef.current()
    }
    window.addEventListener('keydown', onKey)
    let disposed = false
    let removeNative: (() => void) | undefined
    if (nativeApp) {
      void CapacitorApp.addListener('backButton', () => {
        backRef.current()
      }).then((handle) => {
        if (disposed) {
          void handle.remove()
          return
        }
        removeNative = () => {
          void handle.remove()
        }
      })
    }
    return () => {
      disposed = true
      window.removeEventListener('keydown', onKey)
      removeNative?.()
    }
  }, [nativeApp])

  useEffect(() => {
    if (view !== 'home') return
    window.scrollTo(0, homeScrollY.current)
  }, [view])

  function switchSubject(next: SubjectId) {
    if (next === subject) return
    rememberSubjectFilters(subject, { selectedTypes, statusFilter })
    if (sessionRef.current.status === 'active') {
      commitSession(reducePracticeSession(sessionRef.current, { type: 'PAUSE' }))
    }
    const restored = recallSubjectFilters(next)
    setSubject(next)
    setProgress(loadProgress(next))
    setSync(loadSyncMeta(next))
    setTreePrefs(loadChapterTreePrefs(next))
    setSelectedTypes(restored.selectedTypes)
    setStatusFilter(restored.statusFilter)
    setView('home')
    const loaded = loadPracticeSession(next)
    sessionRef.current = loaded
    setSessionState(loaded)
  }

  async function handleSync(force: boolean, nextSettings: AppSettings = settings, nextSubject: SubjectId = subject) {
    setSync((prev) => ({ ...prev, status: 'syncing', message: force ? '正在重新读取' : '正在读取' }))
    try {
      const result = await syncQuestionBank(nextSubject, repoForSubject(nextSettings, nextSubject), {
        force,
        onProgress: (message) => setSync((prev) => ({ ...prev, status: 'syncing', message })),
      })
      setFiles(result.files)
      setSync(result.meta)
      commitSession(keepSessionOnBankSync(sessionRef.current), nextSubject)
    } catch (error) {
      const message = error instanceof Error ? error.message : '读取失败'
      setSync((prev) => ({ ...prev, status: 'error', message }))
      showToast(message)
    }
  }

  function beginSession(pool: Question[], mode: PracticeMode) {
    if (pool.length === 0) {
      showToast('没有题目')
      return
    }
    const ordered = mode === 'shuffled' ? shuffle(pool) : pool
    const questionsForSession = shuffleSessionOptions(ordered, settings.shuffleOptions)
    commitSession(
      reducePracticeSession(sessionRef.current, {
        type: 'START_NEW',
        snapshot: {
          questions: questionsForSession,
          mode,
          index: 0,
          shuffleOptions: settings.shuffleOptions,
          answers: {},
          draft: '',
          multi: [],
          blanks: [],
          order: [],
          done: false,
        },
      }),
    )
    setPracticeEpoch((value) => value + 1)
    if (viewRef.current === 'home') homeScrollY.current = window.scrollY
    setView('practice')
    window.scrollTo(0, 0)
  }

  function startPractice(mode: PracticeMode) {
    beginSession(filtered, mode)
  }

  function retrySessionWrong() {
    const snapshot = sessionRef.current.snapshot
    if (!snapshot) return
    const pool = sessionWrongQuestions(snapshot.questions, snapshot.answers, questions)
    commitSession(reducePracticeSession(sessionRef.current, { type: 'COMPLETE' }))
    beginSession(pool, 'sequential')
  }

  function resumePractice() {
    const resumed = reducePracticeSession(sessionRef.current, { type: 'RESUME' })
    if (resumed.status !== 'active') return
    commitSession(resumed)
    setPracticeEpoch((value) => value + 1)
    homeScrollY.current = window.scrollY
    setView('practice')
    window.scrollTo(0, 0)
  }

  function discardSession() {
    commitSession(reducePracticeSession(sessionRef.current, { type: 'DISCARD' }))
    showToast('已删除当前练习')
  }

  const persistPractice = useCallback((patch: Pick<PracticeSnapshot, 'index' | 'answers' | 'draft' | 'multi' | 'blanks' | 'order' | 'done'>) => {
    const current = sessionRef.current
    if (current.status !== 'active') return
    commitSession(reducePracticeSession(current, { type: 'UPDATE_SESSION', patch }))
  }, [])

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

  const subjectSwitch = (
    <div className="segmented subject-switch" role="tablist" aria-label="科目">
      {SUBJECTS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={subject === item.id ? 'active' : ''}
          onClick={() => switchSubject(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className={`app-shell ${view === 'practice' && session ? 'is-practice' : ''}`}>
      {updateOffer ? (
        <div className="update-bar">
          <span>有新版本 {updateOffer.version}</span>
          <button type="button" className="primary" disabled={updateBusy} onClick={() => void downloadUpdate()}>
            {updateBusy ? '下载中' : '下载'}
          </button>
        </div>
      ) : null}

      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => {
            if (sessionRef.current.status === 'active') flushSession()
            else setView('home')
          }}
        >
          <span>刷题本</span>
        </button>
        {subjectSwitch}
        <SubjectMenu subject={subject} onSwitch={switchSubject} />
        <div className="topbar-actions">
          <button
            type="button"
            className="ghost topbar-action topbar-format"
            onClick={() => setDiagnosticsOpen(true)}
            aria-label={warnings.length ? `格式，${warnings.length} 个问题` : '格式'}
          >
            <Icon name="check-list" size={18} />
            <span className="topbar-action-label">格式</span>
            {warnings.length ? <span className="warn-badge">{warnings.length}</span> : null}
          </button>
          <button type="button" className="icon-btn theme-toggle" onClick={toggleTheme} aria-label={dark ? '浅色外观' : '深色外观'}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <button type="button" className="ghost topbar-action" onClick={() => setSettingsOpen(true)} aria-label="设置">
            <Icon name="settings" size={18} />
            <span className="topbar-action-label">设置</span>
          </button>
        </div>
      </header>

      {view === 'home' || !session ? (
        <Dashboard
          questions={questions}
          settings={settings}
          progress={progress}
          matchedCount={filtered.length}
          sync={settings.source === 'demo' ? { ...EMPTY_SYNC, fileCount: files.length, questionCount: questions.length } : sync}
          subject={subject}
          selectedTypes={selectedTypes}
          statusFilter={statusFilter}
          selectedSections={prunedTree.selected}
          chapterTree={chapterTree}
          expandedIds={prunedTree.expanded}
          onToggleType={(type) =>
            setSelectedTypes((prev) => {
              const next = prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
              rememberSubjectFilters(subject, { selectedTypes: next, statusFilter })
              return next
            })
          }
          onStatusFilter={(status) => {
            setStatusFilter(status)
            rememberSubjectFilters(subject, { selectedTypes, statusFilter: status })
          }}
          onClearFilters={() => {
            setSelectedTypes([])
            setStatusFilter('all')
            rememberSubjectFilters(subject, { selectedTypes: [], statusFilter: 'all' })
            setTreePrefs((prev) => ({ ...prev, selected: [] }))
          }}
          onToggleSelect={(filePaths) =>
            setTreePrefs((prev) => ({
              ...prev,
              selected: toggleNodeSelection(prev.selected, filePaths),
            }))
          }
          onToggleExpand={(id) =>
            setTreePrefs((prev) => {
              const expanded = prunedTree.expanded
              return {
                ...prev,
                expanded: expanded.includes(id) ? expanded.filter((item) => item !== id) : [...expanded, id],
              }
            })
          }
          onClearSelection={() => setTreePrefs((prev) => ({ ...prev, selected: [] }))}
          onExpandAll={() => setTreePrefs((prev) => ({ ...prev, expanded: folderIds(chapterTree) }))}
          onCollapseAll={() => setTreePrefs((prev) => ({ ...prev, expanded: [] }))}
          onStart={startPractice}
          onResume={resumePractice}
          onDiscardSession={discardSession}
          onToggleShuffle={() => setSettings((prev) => ({ ...prev, shuffleOptions: !prev.shuffleOptions }))}
          resumeProgress={
            sessionState.status === 'paused' && sessionState.snapshot
              ? { current: sessionState.snapshot.index + 1, total: sessionState.snapshot.questions.length }
              : null
          }
          onSync={(force) => void handleSync(force)}
        />
      ) : (
        <>
          <Practice
            key={practiceEpoch}
            questions={session.questions}
            mode={session.mode}
            feedbackMode={settings.feedbackMode}
            progress={progress}
            initial={session}
            onSessionChange={persistPractice}
            onExit={() => {
              if (sessionRef.current.snapshot?.done) {
                commitSession(reducePracticeSession(sessionRef.current, { type: 'COMPLETE' }))
                setView('home')
                return
              }
              flushSession()
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onRetryWrong={retrySessionWrong}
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
        </>
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        subject={subject}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next)
          if (next.source === 'github') {
            void handleSync(false, next, subject)
            showToast('正在读取题库')
          } else {
            showToast('已保存')
          }
        }}
        onClearToken={() => {
          setSettings((prev) => ({ ...prev, token: '' }))
          showToast('已清除令牌')
        }}
        onClearCache={() => {
          void resetQuestionCache(subject).then(() => {
            if (settings.source === 'github') setFiles([])
            setSync(EMPTY_SYNC)
            showToast('已清除题目')
          })
        }}
        onExport={() => {
          const progressBySubject = Object.fromEntries(SUBJECTS.map((item) => [item.id, loadProgress(item.id)]))
          progressBySubject[subject] = progress
          const blob = new Blob([exportBackup(settings, progressBySubject)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = 'quiz-practice-backup.json'
          link.click()
          URL.revokeObjectURL(url)
        }}
        showUpdateCheck={nativeApp}
        onCheckUpdate={() => void checkForUpdate()}
        onImport={(file) => {
          if (file.size > MAX_BACKUP_BYTES) {
            showToast('导入失败')
            return
          }
          void file
            .text()
            .then((raw) => {
              try {
                const data = importBackup(raw)
                if (data.progressBySubject) {
                  for (const item of SUBJECTS) {
                    const next = data.progressBySubject[item.id]
                    if (next) saveProgress(item.id, next)
                  }
                  setProgress(data.progressBySubject[subject] ?? progress)
                } else if (data.progress) {
                  setProgress(data.progress)
                }
                if (data.settings) {
                  setSettings((prev) => ({ ...data.settings!, token: prev.token }))
                }
                showToast('已导入进度')
              } catch {
                showToast('导入失败')
              }
            })
            .catch(() => showToast('导入失败'))
        }}
      />

      <DiagnosticsDrawer open={diagnosticsOpen} warnings={warnings} onClose={() => setDiagnosticsOpen(false)} />
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
