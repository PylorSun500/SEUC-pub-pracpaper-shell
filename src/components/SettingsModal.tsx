import { useEffect, useState } from 'react'
import { SUBJECTS } from '../lib/subjects'
import type { AppSettings, FeedbackMode, SourceMode, ThemeMode } from '../types'
import { Icon } from './Icon'

type Props = {
  open: boolean
  settings: AppSettings
  onClose: () => void
  onSave: (settings: AppSettings) => void
  onClearToken: () => void
  onClearCache: () => void
  onExport: () => void
  onImport: (file: File) => void
  showUpdateCheck?: boolean
  onCheckUpdate?: () => void
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
  onClearToken,
  onClearCache,
  onExport,
  onImport,
  showUpdateCheck = false,
  onCheckUpdate,
}: Props) {
  const [draft, setDraft] = useState(settings)
  const [showToken, setShowToken] = useState(false)
  useEffect(() => {
    if (open) {
      setDraft(settings)
      setShowToken(false)
    }
  }, [open, settings])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null

  const updateSubject = (id: string, patch: Partial<AppSettings['subjects'][string]>) => {
    setDraft((prev) => ({
      ...prev,
      subjects: {
        ...prev.subjects,
        [id]: { ...prev.subjects[id]!, ...patch },
      },
    }))
  }

  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-labelledby="settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="settings-title">连接题库</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭连接题库">
            <Icon name="close" size={18} />
          </button>
        </header>

        <section className="stack">
          <h3>题库来源</h3>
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
        </section>

        <section className="stack">
          <h3>仓库</h3>
          {SUBJECTS.map((subject) => {
            const repo = draft.subjects[subject.id]!
            return (
              <div key={subject.id} className="stack subject-repo">
                <h3>{subject.label}</h3>
                <label>
                  仓库所有者
                  <input value={repo.owner} onChange={(e) => updateSubject(subject.id, { owner: e.target.value })} />
                </label>
                <label>
                  仓库名
                  <input value={repo.repo} onChange={(e) => updateSubject(subject.id, { repo: e.target.value })} />
                </label>
                <label>
                  分支
                  <input value={repo.branch} onChange={(e) => updateSubject(subject.id, { branch: e.target.value })} />
                </label>
                <label>
                  收入路径
                  <textarea
                    rows={2}
                    value={repo.includes.join('\n')}
                    onChange={(e) =>
                      updateSubject(subject.id, {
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
                      updateSubject(subject.id, {
                        excludes: e.target.value.split('\n').map((item) => item.trim()).filter(Boolean),
                      })
                    }
                  />
                </label>
              </div>
            )
          })}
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
          <div className="row wrap">
            <button type="button" className="ghost" onClick={onClearToken}>
              清除令牌
            </button>
            <button type="button" className="ghost" onClick={onClearCache}>
              清除已读题目
            </button>
          </div>
          <div className="guide">
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
              <Icon name="external" size={16} />
              创建只读令牌
            </a>
            <p className="icon-line">
              <Icon name="check-list" size={16} />
              仓库只读
            </p>
          </div>
        </section>

        <section className="stack">
          <h3>练习</h3>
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
          {showUpdateCheck ? (
            <button type="button" className="ghost" onClick={onCheckUpdate}>
              检查更新
            </button>
          ) : null}
          <label>
            答题反馈
            <select
              value={draft.feedbackMode}
              onChange={(e) => setDraft((prev) => ({ ...prev, feedbackMode: e.target.value as FeedbackMode }))}
            >
              <option value="instant">即时反馈</option>
              <option value="submit">提交后显示</option>
            </select>
          </label>
        </section>

        <section className="stack">
          <h3>进度</h3>
          <div className="row wrap">
            <button type="button" className="ghost" onClick={onExport}>
              导出进度
            </button>
            <label className="ghost file-btn">
              导入进度
              <input
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onImport(file)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          <p className="icon-line">
            <Icon name="cross" size={16} />
            导入会覆盖当前进度
          </p>
        </section>

        <footer className="modal-foot">
          <button type="button" className="ghost" onClick={onClose}>
            关闭
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
          >
            保存
          </button>
        </footer>
      </div>
    </div>
  )
}
