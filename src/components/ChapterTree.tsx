import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  nodeSelection,
  statsForQuestions,
  visibleTreeItems,
  type ChapterTreeNode,
} from '../lib/chapterTree'
import type { ProgressState } from '../types'
import { Icon } from './Icon'

type Props = {
  nodes: ChapterTreeNode[]
  selected: string[]
  expanded: string[]
  progress: ProgressState
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
}

export function ChapterTree({
  nodes,
  selected,
  expanded,
  progress,
  onToggleSelect,
  onToggleExpand,
}: Props) {
  const visible = useMemo(() => visibleTreeItems(nodes, expanded), [nodes, expanded])
  const [activeId, setActiveId] = useState(visible[0]?.node.id ?? '')

  useEffect(() => {
    if (!visible.some((item) => item.node.id === activeId)) {
      setActiveId(visible[0]?.node.id ?? '')
    }
  }, [activeId, visible])

  function moveActive(nextId: string) {
    setActiveId(nextId)
    const el = document.getElementById(treeItemId(nextId))
    el?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = visible.findIndex((item) => item.node.id === activeId)
    const current = visible[index]
    if (!current) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = visible[Math.min(visible.length - 1, index + 1)]
      if (next) moveActive(next.node.id)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const next = visible[Math.max(0, index - 1)]
      if (next) moveActive(next.node.id)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      if (current.node.children.length === 0) return
      if (!expanded.includes(current.node.id)) onToggleExpand(current.node.id)
      else if (current.node.children[0]) moveActive(current.node.children[0].id)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      if (current.node.children.length > 0 && expanded.includes(current.node.id)) {
        onToggleExpand(current.node.id)
      } else if (current.parentId) {
        moveActive(current.parentId)
      }
    } else if (event.key === 'Home') {
      event.preventDefault()
      if (visible[0]) moveActive(visible[0].node.id)
    } else if (event.key === 'End') {
      event.preventDefault()
      const last = visible[visible.length - 1]
      if (last) moveActive(last.node.id)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onToggleSelect(current.node.filePaths)
    }
  }

  return (
    <div className="chapter-tree" role="tree" aria-label="章节" onKeyDown={onKeyDown}>
      {visible.map((item) => (
        <TreeRow
          key={item.node.id}
          item={item.node}
          level={item.level}
          active={item.node.id === activeId}
          selected={selected}
          expanded={expanded}
          progress={progress}
          onFocus={() => setActiveId(item.node.id)}
          onToggleSelect={onToggleSelect}
          onToggleExpand={onToggleExpand}
        />
      ))}
    </div>
  )
}

function treeItemId(id: string) {
  return `chapter-tree-${id.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, '-')}`
}

function TreeRow({
  item,
  level,
  active,
  selected,
  expanded,
  progress,
  onFocus,
  onToggleSelect,
  onToggleExpand,
}: {
  item: ChapterTreeNode
  level: number
  active: boolean
  selected: string[]
  expanded: string[]
  progress: ProgressState
  onFocus: () => void
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
}) {
  const hasChildren = item.children.length > 0
  const isExpanded = hasChildren && expanded.includes(item.id)
  const state = nodeSelection(selected, item.filePaths)
  const stats = statsForQuestions(item.questions, progress)

  return (
    <div
      id={treeItemId(item.id)}
      role="treeitem"
      aria-level={level}
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={state === 'all'}
      tabIndex={active ? 0 : -1}
      className={`tree-item ${state === 'all' ? 'selected' : ''} ${state === 'some' ? 'partial' : ''}`}
      style={{ paddingLeft: `${8 + (level - 1) * 14}px` }}
      onFocus={onFocus}
      onClick={() => onToggleSelect(item.filePaths)}
    >
      {hasChildren ? (
        <button
          type="button"
          className={`tree-chevron ${isExpanded ? 'open' : ''}`}
          tabIndex={-1}
          aria-label={isExpanded ? `收起 ${item.name}` : `展开 ${item.name}`}
          onClick={(event) => {
            event.stopPropagation()
            onToggleExpand(item.id)
          }}
        >
          <Icon name="chevron" size={18} />
        </button>
      ) : (
        <span className="tree-chevron spacer" />
      )}
      <span className={`tree-check ${state}`} aria-hidden="true">
        {state === 'all' ? <Icon name="check" size={14} /> : null}
        {state === 'some' ? <span className="tree-check-mix" /> : null}
      </span>
      <span className="tree-name">
        <strong>{item.name}</strong>
        {hasChildren ? <span className="rail-meta">正确率 {stats.accuracy}%</span> : null}
      </span>
      <span className="rail-meta rail-meta-row">
        <span>{stats.total} 题</span>
        <span>
          {stats.practiced}/{stats.total} 已练
        </span>
      </span>
    </div>
  )
}
