import { describe, expect, it } from 'vitest'
import type { ParsedFile, Question } from '../types'
import { parseMarkdownFile } from '../parser/parseMarkdown'
import { ENGLISH_DEMO_FILES } from '../data/englishDemoMarkdown'
import {
  buildChapterTree,
  collectQuestionTags,
  compareNaturalName,
  countTreeNodes,
  filterTreeForSearch,
  folderIds,
  highlightMatch,
  nodeSelection,
  pruneTreePrefs,
  questionMatchesTags,
  toggleNodeSelection,
  visibleTreeItems,
} from './chapterTree'

function file(path: string, title: string, count = 1): ParsedFile {
  const questions: Question[] = Array.from({ length: count }, (_, index) => ({
    id: `${path}::选${index + 1}`,
    filePath: path,
    chapter: 'x',
    section: title,
    sectionTitle: title,
    type: 'single',
    number: index + 1,
    answerKey: `选${index + 1}`,
    stem: '题',
    options: [],
    blanks: 0,
    steps: [],
  }))
  return {
    path,
    chapter: 'x',
    section: title,
    title,
    questions,
    warnings: [],
  }
}

describe('compareNaturalName', () => {
  it('sorts by leading number before locale text', () => {
    const names = ['必刷2000题', '10.网络', '2.操作系统', '1.计算机基础知识']
    expect([...names].sort(compareNaturalName)).toEqual([
      '1.计算机基础知识',
      '2.操作系统',
      '10.网络',
      '必刷2000题',
    ])
  })
})

describe('buildChapterTree', () => {
  it('builds folder and file levels from paths without hardcoded names', () => {
    const tree = buildChapterTree([
      file('2.操作系统/1.掌握操作系统.md', '掌握操作系统', 2),
      file('1.计算机基础知识/2.系统组成.md', '系统组成', 3),
      file('1.计算机基础知识/1.掌握计算机.md', '掌握计算机', 4),
      file('必刷2000题/2.进制及进制转换.md', '进制及进制转换', 1),
    ])

    expect(tree.map((node) => node.name)).toEqual(['1.计算机基础知识', '2.操作系统', '必刷2000题'])
    expect(tree[0]?.children.map((node) => node.id)).toEqual([
      '1.计算机基础知识/1.掌握计算机.md',
      '1.计算机基础知识/2.系统组成.md',
    ])
    expect(tree[0]?.filePaths).toEqual([
      '1.计算机基础知识/1.掌握计算机.md',
      '1.计算机基础知识/2.系统组成.md',
    ])
    expect(tree[0]?.questions).toHaveLength(7)
    expect(folderIds(tree)).toEqual(['1.计算机基础知识', '2.操作系统', '必刷2000题'])
  })

  it('keeps nesting when folders go deeper than two levels', () => {
    const tree = buildChapterTree([
      file('专题/1.卷一/基础/1.入门.md', '入门', 2),
      file('专题/2.卷二/1.提高.md', '提高', 1),
    ])
    expect(tree).toHaveLength(1)
    expect(tree[0]?.name).toBe('专题')
    expect(tree[0]?.children.map((node) => node.name)).toEqual(['1.卷一', '2.卷二'])
    expect(tree[0]?.children[0]?.children[0]?.name).toBe('基础')
    expect(tree[0]?.children[0]?.children[0]?.children[0]?.path).toBe('专题/1.卷一/基础/1.入门.md')
    expect(tree[0]?.filePaths).toHaveLength(2)
  })

  it('hoists markdown and collapses same-name topic files to leaves', () => {
    const topic = parseMarkdownFile(ENGLISH_DEMO_FILES[0]!.path, ENGLISH_DEMO_FILES[0]!.content)
    const paper = parseMarkdownFile(ENGLISH_DEMO_FILES[1]!.path, ENGLISH_DEMO_FILES[1]!.content)
    const tree = buildChapterTree([topic, paper])
    expect(tree.map((node) => node.name)).toEqual(['时态（示例）', '专项卷'])
    expect(tree[1]?.kind).toBe('folder')
    expect(tree[1]?.children.map((node) => node.name)).toEqual(['专项卷一（示例）'])
    expect(tree[0]?.kind).toBe('file')
    expect(tree[0]?.children).toEqual([])
    expect(tree[0]?.path).toBe('markdown/时态/时态.md')
    expect(collectQuestionTags([...topic.questions, ...paper.questions])).toEqual([
      '1.2.1 介词',
      '1.3.4 非谓语',
      '1.4.1 情景交际',
      '2.1.2 动词短语',
    ])
  })

  it('collapses a folder whose only file shares its name', () => {
    const tree = buildChapterTree([file('1.3 代词/1.3 代词.md', '1.3 代词', 2)])
    expect(tree).toHaveLength(1)
    expect(tree[0]?.kind).toBe('file')
    expect(tree[0]?.name).toBe('1.3 代词')
    expect(tree[0]?.children).toEqual([])
  })

  it('places root files as top-level leaves', () => {
    const tree = buildChapterTree([file('独立练习.md', '独立练习', 2)])
    expect(tree).toHaveLength(1)
    expect(tree[0]?.kind).toBe('file')
    expect(tree[0]?.path).toBe('独立练习.md')
  })
})

describe('tree selection', () => {
  const paths = ['a.md', 'b.md', 'c.md']

  it('reports none, some, and all', () => {
    expect(nodeSelection([], paths)).toBe('none')
    expect(nodeSelection(['b.md'], paths)).toBe('some')
    expect(nodeSelection(paths, paths)).toBe('all')
  })

  it('selects all descendants, then clears them when already complete', () => {
    expect(toggleNodeSelection(['b.md'], paths).sort()).toEqual(paths)
    expect(toggleNodeSelection(paths, paths)).toEqual([])
  })
})

describe('visibleTreeItems', () => {
  it('hides children of collapsed folders', () => {
    const tree = buildChapterTree([
      file('1.章/1.节.md', '节'),
      file('2.章/1.节.md', '节'),
    ])
    expect(visibleTreeItems(tree, ['1.章']).map((item) => item.node.id)).toEqual([
      '1.章',
      '1.章/1.节.md',
      '2.章',
    ])
  })
})

describe('pruneTreePrefs', () => {
  it('drops missing paths and defaults expansion when unset', () => {
    const tree = buildChapterTree([file('1.章/1.节.md', '节')])
    expect(pruneTreePrefs(['gone.md', '1.章/1.节.md'], null, tree)).toEqual({
      selected: ['1.章/1.节.md'],
      expanded: ['1.章'],
    })
  })

  it('expands only top-level folders by default', () => {
    const tree = buildChapterTree([file('专题/1.卷一/基础/1.入门.md', '入门')])
    expect(pruneTreePrefs([], null, tree).expanded).toEqual(['专题'])
  })
})

describe('tag filtering', () => {
  it('keeps untagged questions when no tag is selected and filters by selected tags', () => {
    const tagged = { tag: '1.4.1 实义动词' } as Question
    const plain = { tag: undefined } as Question
    expect(questionMatchesTags(tagged, [])).toBe(true)
    expect(questionMatchesTags(plain, [])).toBe(true)
    expect(questionMatchesTags(tagged, ['1.4.1 实义动词'])).toBe(true)
    expect(questionMatchesTags(tagged, ['1.4.1'])).toBe(true)
    expect(questionMatchesTags(tagged, ['2.1.2 动词短语'])).toBe(false)
    expect(questionMatchesTags(plain, ['1.4.1 实义动词'])).toBe(false)
  })
})

describe('tree search', () => {
  it('keeps matching nodes with ancestors and highlights the query', () => {
    const tree = buildChapterTree([
      file('示例章节/1.综合练习.md', '综合练习'),
      file('示例章节/2.判断补充.md', '判断补充'),
      file('2.示例进阶/1.基础/1.补充练习.md', '补充练习'),
    ])
    expect(countTreeNodes(tree)).toBe(6)
    const result = filterTreeForSearch(tree, '综合')
    expect(result.matchIds).toEqual(['示例章节/1.综合练习.md'])
    expect(result.expanded).toEqual(['示例章节'])
    expect(result.nodes.map((node) => node.name)).toEqual(['示例章节'])
    expect(result.nodes[0]?.children.map((node) => node.name)).toEqual(['综合练习'])
    expect(highlightMatch('综合练习', '综合')).toEqual([
      { text: '综合', match: true },
      { text: '练习', match: false },
    ])
  })

  it('returns no nodes when nothing matches', () => {
    const tree = buildChapterTree([file('示例章节/1.综合练习.md', '综合练习')])
    expect(filterTreeForSearch(tree, '不存在').nodes).toEqual([])
  })
})
