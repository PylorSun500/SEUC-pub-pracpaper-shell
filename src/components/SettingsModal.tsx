import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { SUBJECTS, type SubjectId } from '../lib/subjects'
import { settingsDraftDirty, shouldConfirmSettingsClose, subjectDraftDirty } from '../lib/settingsDraft'
import type { AppSettings, FeedbackMode, SourceMode, ThemeMode } from '../types'
import { Icon } from './Icon'
import { ActionBar } from './ui/ActionBar'
import { ModalSheet } from './ui/ModalSheet'

type Props = {
  open: boolean
  settings: AppSettings
  subject: SubjectId
  onClose: () => void
  onSave: (settings: AppSettings) => void
  onClearToken: () => void
  onClearCache: () => void
  onExport: () => void
  onImport: (file: File) => void
  showUpdateCheck?: boolean
  onCheckUpdate?: () => void
}

type ConfirmKind = 'discard' | 'token' | 'cache' | 'import' | null

export function SettingsModal({
  open,
  settings,
  subject,
  onClose,
  onSave,
  onClearToken,
  onClearCache,
  onExport,
  onImport,
  showUpdateCheck = false,
  onCheckUpdate,
}: Props) {
  const baseline = useRef(settings)
  const [draft, setDraft] = useState(settings)
  const [showToken, setShowToken] = useState(false)
  const [activeSubject, setActiveSubject] = useState<SubjectId>(subject)
  const [confirm, setConfirm] = useState<ConfirmKind>(null)
  const [pendingImport, setPendingImport] = useState<File | null>(null)
  const [appVersion, setAppVersion] = useState('')
  const [sheetOpen, setSheetOpen] = useState(open)

  if (open !== sheetOpen) {
    setSheetOpen(open)
    if (open) {
      baseline.current = settings
      setDraft(settings)
      setShowToken(false)
      setActiveSubject(subject)
      setConfirm(null)
      setPendingImport(null)
    }
  }

  useEffect(() => {
    if (!open || !showUpdateCheck || !Capacitor.isNativePlatform()) return
    void CapacitorApp.getInfo()
      .then((info) => setAppVersion(info.version))
      .catch(() => setAppVersion(''))
  }, [open, showUpdateCheck])

  if (!open) return null

  const isDirty = settingsDraftDirty(baseline.current, draft)
  const repo = draft.subjects[activeSubject]!

  const updateSubject = (id: string, patch: Partial<AppSettings['subjects'][string]>) => {
    setDraft((prev) => ({
      ...prev,
      subjects: {
        ...prev.subjects,
        [id]: { ...prev.subjects[id]!, ...patch },
      },
    }))
  }

  function requestClose() {
    if (shouldConfirmSettingsClose(settingsDraftDirty(baseline.current, draft))) {
      setConfirm('discard')
      return
    }
    onClose()
  }

  return (
    <>
      <ModalSheet
        position="center"
        title="设置"
        titleId="settings-title"
        onClose={requestClose}
        footer={
          <ActionBar variant="sheet">
            <button type="button" className="ghost" onClick={requestClose}>
              取消
            </button>
            <button
              type="button"
              className="primary"
              disabled={!isDirty}
              onClick={() => {
                onSave({ ...draft, shuffleOptions: settings.shuffleOptions })
                onClose()
              }}
            >
              保存
            </button>
          </ActionBar>
        }
      >
        <section className="settings-group">
          <h3>题库源</h3>
          <div className="segmented">
            {([
              ['demo', '示例'],
              ['github', 'GitHub'],
            ] as [SourceMode, string][]).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={draft.source === value ? 'active' : ''}
                onClick={() => setDraft((prev) => ({ ...prev, source: value }))}
              >
                {label}
              </button>
            ))}
          </div>
          {draft.source === 'github' ? (
            <>
              <div className="segmented settings-subjects" role="tablist" aria-label="科目仓库">
                {SUBJECTS.map((item) => {
                  const dirty = subjectDraftDirty(baseline.current, draft, item.id)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={item.id === activeSubject}
                      className={`${item.id === activeSubject ? 'active' : ''}${dirty ? ' dirty' : ''}`}
                      onClick={() => setActiveSubject(item.id)}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
              <label>
                仓库所有者
                <input value={repo.owner} onChange={(e) => updateSubject(activeSubject, { owner: e.target.value })} />
              </label>
              <label>
                仓库名
                <input value={repo.repo} onChange={(e) => updateSubject(activeSubject, { repo: e.target.value })} />
              </label>
              <label>
                分支
                <input value={repo.branch} onChange={(e) => updateSubject(activeSubject, { branch: e.target.value })} />
              </label>
              <label>
                收入路径
                <textarea
                  rows={2}
                  value={repo.includes.join('\n')}
                  onChange={(e) =>
                    updateSubject(activeSubject, {
                      includes: e.target.value.split('\n').map((item) => item.trim()).filter(Boolean),
                    })
                  }
                />
              </label>
              <label>
                排除路径
                <textarea
                  rows={2}
                  value={repo.excludes.join('\n')}
                  onChange={(e) =>
                    updateSubject(activeSubject, {
                      excludes: e.target.value.split('\n').map((item) => item.trim()).filter(Boolean),
                    })
                  }
                />
              </label>
              <label>
                访问令牌
                <div className="token-field">
                  <input
                    type={showToken ? 'text' : 'password'}
                    autoComplete="off"
                    placeholder="粘贴令牌"
                    value={draft.token}
                    onChange={(e) => setDraft((prev) => ({ ...prev, token: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowToken((value) => !value)}
                    aria-label={showToken ? '隐藏令牌' : '显示令牌'}
                  >
                    <Icon name={showToken ? 'eye-off' : 'eye'} size={18} />
                  </button>
                </div>
              </label>
              <p className="icon-line">
                <Icon name="lock" size={16} />
                仅存于本设备
              </p>
              <a className="settings-link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
                <Icon name="external" size={16} />
                创建只读令牌
              </a>
            </>
          ) : null}
        </section>

        <section className="settings-group">
          <h3>练习偏好</h3>
          <label>
            外观
            <select
              value={draft.theme}
              onChange={(e) => setDraft((prev) => ({ ...prev, theme: e.target.value as ThemeMode }))}
            >
              <option value="system">跟随系统</option>
              <option value="light">浅色</option>
              <option value="dark">深色</option>
            </select>
          </label>
          <label>
            答题反馈
            <select
              value={draft.feedbackMode}
              onChange={(e) => setDraft((prev) => ({ ...prev, feedbackMode: e.target.value as FeedbackMode }))}
            >
              <option value="instant">即时反馈</option>
              <option value="submit">交卷后显示</option>
            </select>
          </label>
        </section>

        <section className="settings-group">
          <div className="settings-group-head">
            <h3>数据与进度</h3>
            <span className="settings-immediate">立即生效</span>
          </div>
          <div className="row wrap">
            <button type="button" className="ghost" onClick={onExport}>
              导出进度
            </button>
            <label className="ghost file-btn">
              <span className="btn-label">导入进度</span>
              <input
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    setPendingImport(file)
                    setConfirm('import')
                  }
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          <div className="row wrap">
            <button type="button" className="ghost danger" onClick={() => setConfirm('cache')}>
              清除已读题目
            </button>
            <button
              type="button"
              className="ghost danger"
              disabled={!settings.token}
              onClick={() => setConfirm('token')}
            >
              清除令牌
            </button>
          </div>
        </section>

        {showUpdateCheck ? (
          <section className="settings-group">
            <h3>应用</h3>
            <p className="settings-version">{appVersion ? `当前版本 ${appVersion}` : '当前版本'}</p>
            <button type="button" className="ghost" onClick={onCheckUpdate}>
              检查更新
            </button>
          </section>
        ) : null}
      </ModalSheet>

      {confirm === 'discard' ? (
        <ModalSheet
          position="center"
          compact
          title="放弃未保存的修改？"
          titleId="discard-settings-title"
          onClose={() => setConfirm(null)}
          footer={
            <ActionBar variant="sheet">
              <button type="button" className="ghost" onClick={() => setConfirm(null)}>
                继续编辑
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => {
                  setConfirm(null)
                  onClose()
                }}
              >
                放弃
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">未保存的设置将丢失</p>
        </ModalSheet>
      ) : null}

      {confirm === 'token' ? (
        <ModalSheet
          position="center"
          compact
          title="清除令牌"
          titleId="clear-token-title"
          onClose={() => setConfirm(null)}
          footer={
            <ActionBar variant="sheet">
              <button type="button" className="ghost" onClick={() => setConfirm(null)}>
                取消
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => {
                  setConfirm(null)
                  onClearToken()
                  setDraft((prev) => ({ ...prev, token: '' }))
                  baseline.current = { ...baseline.current, token: '' }
                }}
              >
                清除令牌
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">本设备保存的访问令牌将删除</p>
        </ModalSheet>
      ) : null}

      {confirm === 'cache' ? (
        <ModalSheet
          position="center"
          compact
          title="清除已读题目"
          titleId="clear-cache-title"
          onClose={() => setConfirm(null)}
          footer={
            <ActionBar variant="sheet">
              <button type="button" className="ghost" onClick={() => setConfirm(null)}>
                取消
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => {
                  setConfirm(null)
                  onClearCache()
                }}
              >
                清除已读题目
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">已读取的题目缓存将删除</p>
        </ModalSheet>
      ) : null}

      {confirm === 'import' ? (
        <ModalSheet
          position="center"
          compact
          title="导入进度"
          titleId="import-progress-title"
          onClose={() => {
            setConfirm(null)
            setPendingImport(null)
          }}
          footer={
            <ActionBar variant="sheet">
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setConfirm(null)
                  setPendingImport(null)
                }}
              >
                取消
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => {
                  if (pendingImport) onImport(pendingImport)
                  setConfirm(null)
                  setPendingImport(null)
                }}
              >
                导入进度
              </button>
            </ActionBar>
          }
        >
          <p className="confirm-copy">导入会覆盖当前进度</p>
        </ModalSheet>
      ) : null}
    </>
  )
}
