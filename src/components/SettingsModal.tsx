import { useEffect, useState } from 'react'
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

  const updateRepo = (patch: Partial<AppSettings['repo']>) => {
    setDraft((prev) => ({ ...prev, repo: { ...prev.repo, ...patch } }))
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
          <h2 id="settings-title">设置</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭设置">
            <Icon name="close" size={18} />
          </button>
        </header>

        <section className="stack">
          <h3>数据源</h3>
          <div className="segmented">
            {([
              ['demo', '示例模式'],
              ['github', 'GitHub 私有题库'],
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
          <p className="hint">示例模式使用内置虚构题目。连接 GitHub 后，题目只在浏览器中读取，不会写进本站文件。</p>
        </section>

        <section className="stack">
          <h3>仓库连接</h3>
          <label>
            <span>
              仓库所有者 <span className="field-hint">(Owner)</span>
            </span>
            <input value={draft.repo.owner} onChange={(e) => updateRepo({ owner: e.target.value })} />
          </label>
          <label>
            <span>
              仓库名 <span className="field-hint">(Repo)</span>
            </span>
            <input value={draft.repo.repo} onChange={(e) => updateRepo({ repo: e.target.value })} />
          </label>
          <label>
            <span>
              分支 <span className="field-hint">(Branch)</span>
            </span>
            <input value={draft.repo.branch} onChange={(e) => updateRepo({ branch: e.target.value })} />
          </label>
          <label>
            题库路径
            <input value={draft.repo.basePath} onChange={(e) => updateRepo({ basePath: e.target.value })} />
          </label>
          <label>
            <span>
              个人访问令牌 <span className="field-hint">(Fine-grained PAT)</span>
            </span>
            <div className="token-field">
              <input
                type={showToken ? 'text' : 'password'}
                autoComplete="off"
                placeholder="粘贴 Fine-grained PAT"
                value={draft.repo.token}
                onChange={(e) => updateRepo({ token: e.target.value })}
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
          <p className="hint">仅保存在本机浏览器</p>
          <div className="row wrap">
            <button type="button" className="ghost" onClick={onClearToken}>
              清除令牌
            </button>
            <button type="button" className="ghost" onClick={onClearCache}>
              清空题目缓存
            </button>
          </div>
          <div className="guide">
            <h3>令牌设置说明</h3>
            <ol>
              <li>打开 GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens。</li>
              <li>
                只授权仓库 <code>{draft.repo.owner}/{draft.repo.repo}</code>。
              </li>
              <li>
                权限仅勾选 <strong>Contents: Read-only</strong>。
              </li>
              <li>生成后粘贴到上方。令牌只存在本机 localStorage，请求只发往 api.github.com。</li>
            </ol>
          </div>
        </section>

        <section className="stack">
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
              <option value="submit">提交后显示</option>
            </select>
          </label>
        </section>

        <section className="stack">
          <h3>本地进度</h3>
          <div className="row wrap">
            <button type="button" className="ghost" onClick={onExport}>
              导出 JSON
            </button>
            <label className="ghost file-btn">
              导入 JSON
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
          <p className="hint">导出文件不含令牌，便于在其他设备恢复错题、收藏和作答记录。</p>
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
            保存并同步
          </button>
        </footer>
      </div>
    </div>
  )
}
