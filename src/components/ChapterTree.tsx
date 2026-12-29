import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  highlightMatch,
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
  query?: string
  matchIds?: string[]
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
}

export function ChapterTree({
  nodes,
  selected,
  expanded,
  progress,
  query = '',
  matchIds = [],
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
    <div className="chapter-tree" role="tree" aria-label="章节" aria-multiselectable="true" onKeyDown={onKeyDown}>
      {visible.map((item, index) => (
        <TreeRow
          key={item.node.id}
          item={item.node}
          level={item.level}
          guides={guideFlags(visible, index)}
          active={item.node.id === activeId}
          selected={selected}
          expanded={expanded}
          progress={progress}
          query={query}
          matched={matchIds.includes(item.node.id)}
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

function guideFlags(visible: { level: number }[], index: number): boolean[] {
  const level = visible[index]?.level ?? 1
  const flags: boolean[] = []
  for (let depth = 1; depth < level; depth += 1) {
    let continues = false
    for (let cursor = index + 1; cursor < visible.length; cursor += 1) {
      const nextLevel = visible[cursor]?.level ?? 0
      if (nextLevel <= depth) break
      continues = true
      break
    }
    flags.push(continues)
  }
  return flags
}

function ariaChecked(state: 'none' | 'some' | 'all'): 'true' | 'false' | 'mixed' {
  if (state === 'all') return 'true'
  if (state === 'some') return 'mixed'
  return 'false'
}

function TreeRow({
  item,
  level,
  guides,
  active,
  selected,
  expanded,
  progress,
  query,
  matched,
  onFocus,
  onToggleSelect,
  onToggleExpand,
}: {
  item: ChapterTreeNode
  level: number
  guides: boolean[]
  active: boolean
  selected: string[]
  expanded: string[]
  progress: ProgressState
  query: string
  matched: boolean
  onFocus: () => void
  onToggleSelect: (filePaths: string[]) => void
  onToggleExpand: (id: string) => void
}) {
  const hasChildren = item.children.length > 0
  const isExpanded = hasChildren && expanded.includes(item.id)
  const state = nodeSelection(selected, item.filePaths)
  const stats = statsForQuestions(item.questions, progress)
  const parts = highlightMatch(item.name, matched ? query : '')

  return (
    <div
      id={treeItemId(item.id)}
      role="treeitem"
      aria-level={level}
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-checked={ariaChecked(state)}
      tabIndex={active ? 0 : -1}
      className={`tree-item ${hasChildren ? 'parent' : 'leaf'} ${state === 'all' ? 'selected' : ''} ${state === 'some' ? 'partial' : ''}`}
      style={{ paddingLeft: `${(level - 1) * 16}px` }}
      onFocus={onFocus}
      onClick={() => onToggleSelect(item.filePaths)}
    >
      {guides.map((continues, depth) => (
        <span
          key={depth}
          className={`tree-guide ${continues ? 'continues' : 'end'}`}
          style={{ left: `${depth * 16 + 21}px` }}
        />
      ))}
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
      <span className="tree-name" title={item.name}>
        {parts.map((part, index) =>
          part.match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>,
        )}
      </span>
      <span className="tree-meta">
        {stats.practiced}/{stats.total}
      </span>
    </div>
  )
}
