import type { QuestionType } from '../types'

export type SubjectId = 'it' | 'english' | 'politics'

export type SubjectRepo = {
  owner: string
  repo: string
  branch: string
  includes: string[]
  excludes: string[]
  treeRoot: string
}

export type SubjectDefinition = {
  id: SubjectId
  label: string
  defaults: SubjectRepo
}

const ALL_TYPES: QuestionType[] = ['single', 'multiple', 'judge', 'fill', 'practical']

export const SUBJECTS: SubjectDefinition[] = [
  {
    id: 'it',
    label: '信息技术',
    defaults: {
      owner: 'PylorSun500',
      repo: 'SEUC-Computer-Science',
      branch: 'main',
      includes: ['-1x计算机学科错题/markdown'],
      excludes: [],
      treeRoot: '-1x计算机学科错题/markdown',
    },
  },
  {
    id: 'english',
    label: '英语',
    defaults: {
      owner: 'PylorSun500',
      repo: 'note-eng-2027',
      branch: 'main',
      includes: ['-1x英语错题/markdown', '-1x英语错题/专项卷'],
      excludes: ['README.md', '参考答案', '词组搭配.md'],
      treeRoot: '-1x英语错题',
    },
  },
  {
    id: 'politics',
    label: '政治',
    defaults: {
      owner: 'PylorSun500',
      repo: 'note-pol-2027',
      branch: 'master',
      includes: ['-1x政治题库/markdown'],
      excludes: ['README.md', '考点目录.md', '参考答案'],
      treeRoot: '-1x政治题库/markdown',
    },
  },
]

export const DEFAULT_SUBJECT: SubjectId = 'it'

export function subjectById(id: string): SubjectDefinition {
  return SUBJECTS.find((item) => item.id === id) ?? SUBJECTS[0]!
}

export function typeFiltersFor(subject: SubjectId): QuestionType[] {
  if (subject === 'english') return []
  if (subject === 'politics') return ['single', 'multiple']
  return ALL_TYPES
}

export function defaultSubjectRepos(): Record<SubjectId, SubjectRepo> {
  return Object.fromEntries(
    SUBJECTS.map((subject) => [
      subject.id,
      {
        ...subject.defaults,
        includes: [...subject.defaults.includes],
        excludes: [...subject.defaults.excludes],
      },
    ]),
  ) as Record<SubjectId, SubjectRepo>
}
