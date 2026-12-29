import { describe, expect, it } from 'vitest'
import { DEMO_FILES } from '../data/demoMarkdown'
import { gradeQuestion } from '../lib/grade'
import { answersLooselyEqual } from '../lib/normalize'
import { filterMarkdownPaths } from '../lib/paths'
import { normalizeAnswerKey } from './answerKey'
import { classifySection, extractExplanationTag, parseMarkdownFile } from './parseMarkdown'
import { filterSubjectPaths } from '../lib/paths'
import { ENGLISH_DEMO_FILES } from '../data/englishDemoMarkdown'

const SINGLE = `# 掌握计算机

## 一、单项选择题

### 1. 计算机中信息的最小单位是（　）。
- A. 字节
- B. 位
- C. 字
- D. 字长

### 2. 下列属于输出设备的是（　）。
- A. 键盘
- B. 鼠标
- C. 显示器
- D. 扫描仪

## 参考答案

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 选 1 | B | 位（bit）是最小单位。 |
| 选 2 | C | 显示器用于输出。 |
`

const MULTI_AND_JUDGE = `# 系统软件

## 二、多选题

### 1. 下列属于系统软件的有（　）。
- A. 操作系统
- B. 编译程序
- C. 文字处理软件
- D. 数据库管理系统

## 三、判断题（正确写 T，错误写 F）

### 1. CPU 可以直接按字节访问外存中的任意单元。

## 参考答案

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 多 1 | ABD | 文字处理软件属于应用软件。 |
| 判 1 | F | — |
`

const FILL = `# 操作系统

## 四、填空题

### 1. 计算机网络按覆盖范围可分为局域网、城域网和 ______。
答：______

### 2. 常见的两种操作系统类型是 ______ 与 ______。
答：______

## 参考答案

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 填 1 | 广域网 | 按覆盖范围分类。 |
| 填 2 | 实时；分布式 | 多个空用中文分号分隔。 |
`

const PRACTICAL = `# Word 练习

## 四、操作题

### （一）
> 小红使用 WORD 2010 排版实验报告，需要设置标题并调整段落。

#### 1. 将标题设置为“标题 1”样式，应使用（　）。
- A. 开始选项卡
- B. 插入选项卡
- C. 页面布局选项卡
- D. 引用选项卡

#### 6. 请将下列操作按正确顺序排列。
① 选中标题文字
② 打开样式窗格
③ 应用“标题 1”
④ 保存文档

### （二）
> 另一段案例：需要插入页码并导出 PDF。

#### 4. 插入页码应优先打开（　）。
- A. 开始
- B. 插入
- C. 页面布局
- D. 引用

## 参考答案

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 操（一）1 | A | — |
| 操(一)6 | ①②③④ | 先选中再应用样式。 |
| 操 （二） 4 | B | — |
`

const MISMATCH = `# 校验

## 一、单选题

### 1. 示例题干（　）。
- A. 甲
- B. 乙
- C. 丙
- D. 丁

### 2. 另一道没有答案的题（　）。
- A. 甲
- B. 乙
- C. 丙
- D. 丁

## 参考答案

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 选 1 | A | — |
| 选 9 | C | 这行没有对应题目。 |
`

describe('classifySection', () => {
  it('recognizes heading variations', () => {
    expect(classifySection('一、单项选择题')).toBe('single')
    expect(classifySection('一、单选题')).toBe('single')
    expect(classifySection('二、多项选择题')).toBe('multiple')
    expect(classifySection('二、多选题')).toBe('multiple')
    expect(classifySection('三、判断题（正确写 T，错误写 F）')).toBe('judge')
    expect(classifySection('三、填空题')).toBe('fill')
    expect(classifySection('四、填空题')).toBe('fill')
    expect(classifySection('四、操作题')).toBe('practical')
    expect(classifySection('综合应用题')).toBe('practical')
    expect(classifySection('参考答案')).toBe('answers')
  })
})

describe('normalizeAnswerKey', () => {
  it('normalizes practical keys with mixed parentheses and spaces', () => {
    expect(normalizeAnswerKey('选 1')).toBe('选1')
    expect(normalizeAnswerKey('操（一）1')).toBe('操（一）1')
    expect(normalizeAnswerKey('操(一)1')).toBe('操（一）1')
    expect(normalizeAnswerKey('操 （一） 1')).toBe('操（一）1')
  })
})

describe('parseMarkdownFile', () => {
  it('parses single choice questions and explanations', () => {
    const parsed = parseMarkdownFile('1.计算机基础知识/1.掌握计算机.md', SINGLE)
    expect(parsed.chapter).toBe('1.计算机基础知识')
    expect(parsed.section).toBe('1.掌握计算机')
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.type).toBe('single')
    expect(parsed.questions[0]?.options.map((item) => item.key)).toEqual(['A', 'B', 'C', 'D'])
    expect(parsed.questions[0]?.answer).toBe('B')
    expect(parsed.questions[0]?.explanation).toContain('最小单位')
    expect(parsed.warnings).toHaveLength(0)
  })

  it('parses multiple choice and true/false with dash explanations', () => {
    const parsed = parseMarkdownFile('2.操作系统/1.系统软件.md', MULTI_AND_JUDGE)
    expect(parsed.questions[0]?.type).toBe('multiple')
    expect(parsed.questions[0]?.answer).toBe('ABD')
    expect(parsed.questions[1]?.type).toBe('judge')
    expect(parsed.questions[1]?.answer).toBe('F')
    expect(parsed.questions[1]?.explanation).toBeUndefined()
  })

  it('parses fill-in-the-blank with single and multiple blanks', () => {
    const parsed = parseMarkdownFile('2.操作系统/2.填空.md', FILL)
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.type).toBe('fill')
    expect(parsed.questions[0]?.blanks).toBe(1)
    expect(parsed.questions[0]?.answer).toBe('广域网')
    expect(parsed.questions[1]?.blanks).toBe(2)
    expect(parsed.questions[1]?.answer).toBe('实时；分布式')
  })

  it('parses practical case questions with choices and ordering', () => {
    const parsed = parseMarkdownFile('3.Word 2010/2.Word 2010 选项卡.md', PRACTICAL)
    expect(parsed.questions).toHaveLength(3)
    const choice = parsed.questions[0]
    const order = parsed.questions[1]
    const secondCase = parsed.questions[2]
    expect(choice?.answerKey).toBe('操（一）1')
    expect(choice?.practicalMode).toBe('choice')
    expect(choice?.caseContext).toContain('小红使用 WORD 2010')
    expect(choice?.options).toHaveLength(4)
    expect(choice?.answer).toBe('A')
    expect(choice?.explanation).toBeUndefined()
    expect(order?.practicalMode).toBe('order')
    expect(order?.steps).toHaveLength(4)
    expect(order?.answer).toBe('①②③④')
    expect(secondCase?.answerKey).toBe('操（二）4')
    expect(secondCase?.answer).toBe('B')
    expect(parsed.warnings).toHaveLength(0)
  })

  it('collects mismatch diagnostics without throwing', () => {
    const parsed = parseMarkdownFile('示例/校验.md', MISMATCH)
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.answer).toBe('A')
    expect(parsed.questions[1]?.answer).toBeUndefined()
    expect(parsed.warnings.map((item) => item.message).join('\n')).toContain('选2')
    expect(parsed.warnings.map((item) => item.message).join('\n')).toContain('选9')
  })

  it('parses the built-in demo bank', () => {
    const parsed = parseMarkdownFile(DEMO_FILES[0]!.path, DEMO_FILES[0]!.content)
    const types = new Set(parsed.questions.map((item) => item.type))
    expect(types).toEqual(new Set(['single', 'multiple', 'judge', 'fill', 'practical']))
    expect(parsed.warnings).toHaveLength(0)
    expect(parsed.questions.length).toBeGreaterThanOrEqual(5)
  })
})

describe('filterMarkdownPaths', () => {
  it('keeps chapter markdown and excludes private helper files', () => {
    const filtered = filterMarkdownPaths(
      [
        '-1x计算机学科错题/markdown/1.计算机基础知识/1.掌握计算机.md',
        '-1x计算机学科错题/markdown/必刷2000题/2.进制及进制转换.md',
        '-1x计算机学科错题/markdown/CLAUDE.md',
        '-1x计算机学科错题/markdown/_pdf-export/out.md',
        '-1x计算机学科错题/markdown/.hidden/secret.md',
        '-1x计算机学科错题/markdown/1.计算机基础知识/notes.txt',
        'README.md',
      ],
      '-1x计算机学科错题/markdown',
    )
    expect(filtered).toEqual([
      '1.计算机基础知识/1.掌握计算机.md',
      '必刷2000题/2.进制及进制转换.md',
    ])
  })
})

describe('english parser', () => {
  it('parses record-id topic questions and explanation tags', () => {
    const parsed = parseMarkdownFile(ENGLISH_DEMO_FILES[0]!.path, ENGLISH_DEMO_FILES[0]!.content)
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.answerKey).toBe('20261205-04')
    expect(parsed.questions[0]?.stem).toContain('May I use your MP4')
    expect(parsed.questions[0]?.tag).toBe('1.4.1 情景交际')
    expect(parsed.questions[1]?.tag).toBe('2.1.2 动词短语')
    expect(parsed.warnings).toHaveLength(0)
  })

  it('maps plain numeric answer keys in 专项卷 files', () => {
    const parsed = parseMarkdownFile(ENGLISH_DEMO_FILES[1]!.path, ENGLISH_DEMO_FILES[1]!.content)
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.answer).toBe('B')
    expect(parsed.questions[1]?.answer).toBe('C')
    expect(parsed.questions[0]?.tag).toBe('1.2.1 介词')
    expect(parsed.warnings).toHaveLength(0)
  })

  it('extracts dotted explanation tags', () => {
    expect(extractExplanationTag('1.4.1 实义动词。')).toBe('1.4.1 实义动词')
    expect(extractExplanationTag('2.5.1 虚拟条件句（混合虚拟）。')).toBe('2.5.1 虚拟条件句（混合虚拟）')
    expect(extractExplanationTag('1.4.1 实义动词')).toBe('1.4.1 实义动词')
  })
})

const POLITICS = `# 3.8 发展全过程人民民主

## 一、单项选择题

### 20261229-01　示例单选题干（　）。
- A. 选项甲
- B. 选项乙
- C. 选项丙
- D. 选项丁

## 二、多项选择题

### 20261229-02　示例多选题干（　）。
- A. 选项甲
- B. 选项乙
- C. 选项丙
- D. 选项丁

## 三、主观题

### 20261229-03　示例主观题干。

---

## 参考答案

### 客观题

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 20261229-01 | B | 3.8.1 示例考点。单选解析。 |
| 20261229-02 | ABD | 3.8.2 示例考点。多选解析。 |

### 主观题

| 题号 | 答案 | 考点 / 解析 |
| --- | --- | --- |
| 20261229-03 | 略 | 主观题答案。 |
`

describe('politics parser', () => {
  it('parses single and multiple choice and ignores rules and subjective sections', () => {
    const parsed = parseMarkdownFile('3x 习概/3.8 发展全过程人民民主.md', POLITICS)
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]?.type).toBe('single')
    expect(parsed.questions[0]?.answerKey).toBe('20261229-01')
    expect(parsed.questions[0]?.answer).toBe('B')
    expect(parsed.questions[0]?.options[3]?.text).toBe('选项丁')
    expect(parsed.questions[0]?.tag).toBe('3.8.1 示例考点')
    expect(parsed.questions[1]?.type).toBe('multiple')
    expect(parsed.questions[1]?.answer).toBe('ABD')
    expect(parsed.questions[1]?.options[3]?.text).toBe('选项丁')
    expect(parsed.questions[1]?.tag).toBe('3.8.2 示例考点')
    expect(parsed.warnings).toHaveLength(0)
  })

  it('classifies subjective headings as skipped sections', () => {
    expect(classifySection('三、主观题')).toBe('skip')
    expect(classifySection('参考答案')).toBe('answers')
  })
})

describe('politics paths', () => {
  it('keeps markdown chapters and drops notes outside the tree root', () => {
    const filtered = filterSubjectPaths(
      [
        '-1x政治题库/markdown/3x 习概/3.8 发展全过程人民民主.md',
        '-1x政治题库/README.md',
        '-1x政治题库/考点目录.md',
        '-1x政治题库/参考答案/争议题库.md',
        'README.md',
        '政治大题目录/习概/8. 发展全过程人民民主.md',
      ],
      ['-1x政治题库/markdown'],
      ['README.md', '考点目录.md', '参考答案'],
    )
    expect(filtered).toEqual(['-1x政治题库/markdown/3x 习概/3.8 发展全过程人民民主.md'])
  })
})

describe('filterSubjectPaths', () => {
  it('keeps english include paths and drops excluded files', () => {
    const filtered = filterSubjectPaths(
      [
        '-1x英语错题/markdown/时态/时态.md',
        '-1x英语错题/专项卷/卷一.md',
        '-1x英语错题/README.md',
        '-1x英语错题/参考答案/卷一.md',
        '-1x英语错题/词组搭配.md',
        'other/notes.md',
      ],
      ['-1x英语错题/markdown', '-1x英语错题/专项卷'],
      ['README.md', '参考答案', '词组搭配.md'],
    )
    expect(filtered).toEqual(['-1x英语错题/专项卷/卷一.md', '-1x英语错题/markdown/时态/时态.md'])
  })
})

describe('grading', () => {
  it('grades multiple choice with missed and extra options', () => {
    const parsed = parseMarkdownFile('x.md', MULTI_AND_JUDGE)
    const question = parsed.questions[0]!
    expect(gradeQuestion(question, 'ABD').correct).toBe(true)
    const wrong = gradeQuestion(question, 'ABC')
    expect(wrong.correct).toBe(false)
    expect(wrong.detail).toContain('漏选 D')
    expect(wrong.detail).toContain('多选 C')
  })

  it('normalizes fill answers with fullwidth punctuation', () => {
    expect(answersLooselyEqual('实时；分布式', '实时; 分布式')).toBe(true)
    expect(answersLooselyEqual('(1011)₂', '1011')).toBe(true)
  })
})
