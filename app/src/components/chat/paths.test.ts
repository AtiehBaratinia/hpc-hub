// 2026-11-29 reports: a path in the agent's reply ("I put the file at ...") is a link that opens it in Code
import { describe, expect, it } from 'vitest'

import { inline } from './model'
import { findPaths, resolve, spot } from './paths'

const paths = (text: string) => findPaths(text).map((f) => f.text)

describe('paths in a reply', () => {
  it('finds absolute, home and relative paths', () => {
    expect(paths('I put it at /home/jdoe/survey/train.py for you')).toEqual(['/home/jdoe/survey/train.py'])
    expect(paths('see ~/notes/plan.md and /project/lab/jdoe/data')).toEqual(['~/notes/plan.md', '/project/lab/jdoe/data'])
    expect(paths('Open reports/out.html, then ./src/app.py and ../conf2027/main.tex')).toEqual(
      ['reports/out.html', './src/app.py', '../conf2027/main.tex'])
    expect(paths('the workflow is in .github/workflows/test.yml')).toEqual(['.github/workflows/test.yml'])
  })

  it('keeps a line and column', () => {
    expect(findPaths('fails at src/app.py:42.')[0]).toMatchObject({ text: 'src/app.py:42', spot: { path: 'src/app.py', line: 42 } })
    expect(spot('/home/jdoe/a.py:7:3')).toEqual({ path: '/home/jdoe/a.py', line: 7, col: 3 })
    expect(spot('src/app.py#L12-L20')).toEqual({ path: 'src/app.py', line: 12 })
  })

  it('leaves out the punctuation after it', () => {
    expect(paths('It is in src/app.py.')).toEqual(['src/app.py'])
    expect(paths('(see draft-a/main.tex), or "ab12/run.slurm";')).toEqual(['draft-a/main.tex', 'ab12/run.slurm'])
    expect(paths('Done: ~/survey/out.csv!')).toEqual(['~/survey/out.csv'])
  })

  it('never takes part of an address', () => {
    expect(paths('file:///home/jdoe/a.py and ftp://host.example/x/y.txt')).toEqual([])
    expect(paths('go to example.com/docs/index.html')).toEqual([])
    expect(inline('See https://example.edu/a/b.py.').map((p) => p.kind)).toEqual(['plain', 'link', 'plain'])
  })

  it('leaves Windows paths and words with slashes as they are', () => {
    expect(paths('C:\\Users\\jdoe\\app.py and C:/Users/jdoe/app.py')).toEqual([])
    expect(inline('C:\\Users\\jdoe\\app.py')).toEqual([{ kind: 'plain', text: 'C:\\Users\\jdoe\\app.py' }])
    expect(paths('and/or, TCP/IP, 1/2.5, 11/29/2026, w/o')).toEqual([])
    expect(paths('send /model opus or /clear')).toEqual([])
  })

  it('a whole `code` piece can be a path, a bare name only with a file extension', () => {
    expect(inline('Wrote `src/app.py:3`')[1]).toEqual({ kind: 'path', text: 'src/app.py:3', spot: { path: 'src/app.py', line: 3 }, code: true })
    expect(inline('`train.py`')[0]).toMatchObject({ kind: 'path', spot: { path: 'train.py' } })
    expect(inline('`os.path.join` `math.log` `sbatch run.slurm` `--mem=32G`').every((p) => p.kind !== 'path')).toBe(true)
  })

  it('a markdown link to a file is a path; plain text around paths stays text', () => {
    expect(inline('[app.py](src/app.py#L12)')).toEqual([{ kind: 'path', text: 'app.py', spot: { path: 'src/app.py', line: 12 } }])
    expect(inline('Saved to /home/jdoe/a.txt.')).toEqual([{ kind: 'plain', text: 'Saved to ' },
      { kind: 'path', text: '/home/jdoe/a.txt', spot: { path: '/home/jdoe/a.txt' } }, { kind: 'plain', text: '.' }])
  })
})

describe('resolve', () => {
  it("joins a relative path to the chat's folder", () => {
    expect(resolve('src/app.py', '/home/jdoe/survey')).toBe('/home/jdoe/survey/src/app.py')
    expect(resolve('./src/../out.html', '/home/jdoe/survey/')).toBe('/home/jdoe/survey/out.html')
    expect(resolve('../draft-a/main.tex', '/project/lab/jdoe/conf2027')).toBe('/project/lab/jdoe/draft-a/main.tex')
  })
  it('leaves absolute and home paths, and uses home when the folder is not known', () => {
    expect(resolve('/home/jdoe/a.py', '/project/lab')).toBe('/home/jdoe/a.py')
    expect(resolve('~/a.py', '/project/lab')).toBe('~/a.py')
    expect(resolve('src/app.py', '')).toBe('~/src/app.py')
  })
})

// 2026-11-29 report: Claude wrote the page's path as **`/scratch/.../page.html`** and it was not a link
describe('paths inside bold', () => {
  it('a `code` path inside bold is a bold link', () => {
    expect(inline('The page is ready: **`/scratch/jdoe/.claude/worktrees/draft-a/docs/results.html`**')).toEqual([
      { kind: 'plain', text: 'The page is ready: ' },
      { kind: 'path', text: '/scratch/jdoe/.claude/worktrees/draft-a/docs/results.html', code: true, bold: true,
        spot: { path: '/scratch/jdoe/.claude/worktrees/draft-a/docs/results.html' } }])
  })

  it('a bare path inside bold is a link and the words around it stay bold', () => {
    expect(inline('**Saved to reports/out.html now**')).toEqual([
      { kind: 'bold', text: 'Saved to ' },
      { kind: 'path', text: 'reports/out.html', spot: { path: 'reports/out.html' }, bold: true },
      { kind: 'bold', text: ' now' }])
  })

  it('code and links inside bold keep their kind', () => {
    expect(inline('**run `--mem=32G` and see https://example.com/x**').map((p) => [p.kind, p.bold ?? false]))
      .toEqual([['bold', false], ['code', true], ['bold', false], ['link', true]])
  })

  it('bold with only words is one bold piece as before', () => {
    expect(inline('**50 GB**')).toEqual([{ kind: 'bold', text: '50 GB' }])
  })
})
