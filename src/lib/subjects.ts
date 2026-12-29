export type SubjectId = 'it' | 'english'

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
]

export const DEFAULT_SUBJECT: SubjectId = 'it'

export function subjectById(id: string): SubjectDefinition {
  return SUBJECTS.find((item) => item.id === id) ?? SUBJECTS[0]!
}

export function defaultSubjectRepos(): Record<SubjectId, SubjectRepo> {
  return {
    it: { ...SUBJECTS[0]!.defaults, includes: [...SUBJECTS[0]!.defaults.includes], excludes: [...SUBJECTS[0]!.defaults.excludes] },
    english: { ...SUBJECTS[1]!.defaults, includes: [...SUBJECTS[1]!.defaults.includes], excludes: [...SUBJECTS[1]!.defaults.excludes] },
  }
}
