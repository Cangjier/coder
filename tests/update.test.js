/**
 * update 的行为测试：tmp 源文件、替换、新建、删除与输入校验。
 */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { inspectDocs } from '../src/docs.js'
import { createUpdateTool } from '../src/tools/update.js'
import { MODULES_EMPTY } from './fixtures.js'

const FILE_OK = `# .git/**
git 目录
# tmp/**
update 源文件暂存目录
`

const ARCHITECTURE_OK = `# 架构
## 全局视角
说明。
\`\`\`mermaid
flowchart TB
  subgraph 宿主层
    A[Host]
  end
\`\`\`
## 局部视角：扫描
说明。
\`\`\`mermaid
flowchart LR
  A --> B
\`\`\`
`

const FLOW_OK = `# 流程
## 检查
\`\`\`mermaid
flowchart TD
  A --> B
\`\`\`
`

const DATA_OK = `# 数据结构
## 诊断
说明。
\`\`\`ts
export interface Diagnostic {
  doc: string
}
\`\`\`
`

const logger = { info: () => {}, warn: () => {}, error: () => {} }
const UPDATES = [{ source: 'tmp/new-flow.md', target: '.coder/flow.md' }]

let tempRoot

before(() => {
  tempRoot = mkdtempSync(join(tmpdir(), 'coder-update-'))
})

after(() => {
  rmSync(tempRoot, { recursive: true, force: true })
})

/**
 * @param {string} root - 项目根目录。
 * @param {...string} args - git 参数。
 * @returns {string} stdout。
 */
function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' })
}

/**
 * 写一个带 git 初始提交的合法项目。
 * @param {string} [label] - 目录前缀。
 * @returns {string} 项目根目录。
 */
function writeProject(label = 'project') {
  const root = mkdtempSync(join(tempRoot, `${label}-`))
  mkdirSync(join(root, '.coder'), { recursive: true })
  writeFileSync(join(root, '.coder', 'file.md'), FILE_OK)
  writeFileSync(join(root, '.coder', 'architecture.md'), ARCHITECTURE_OK)
  writeFileSync(join(root, '.coder', 'flow.md'), FLOW_OK)
  writeFileSync(join(root, '.coder', 'data_structure.md'), DATA_OK)
  writeFileSync(join(root, '.coder', 'modules.md'), MODULES_EMPTY)
  git(root, 'init', '-q')
  git(root, 'config', 'user.email', 'coder@example.test')
  git(root, 'config', 'user.name', 'coder test')
  git(root, 'add', '-A')
  git(root, 'commit', '-qm', 'init')
  mkdirSync(join(root, 'tmp'))
  return root
}

/**
 * @param {string} root - 项目根目录。
 * @returns {string} 当前 flow.md。
 */
function flowOf(root) {
  return readFileSync(join(root, '.coder', 'flow.md'), 'utf8')
}

/**
 * @param {string} root - 项目根目录。
 * @returns {string} commit 数。
 */
function commitCount(root) {
  return git(root, 'rev-list', '--count', 'HEAD').trim()
}

describe('update 文档', () => {
  it('直接从 tmp 替换，不提交', async () => {
    const root = writeProject()
    writeFileSync(join(root, 'tmp', 'new-flow.md'), `${FLOW_OK}\n替换更新\n`)
    const before = commitCount(root)

    const result = await createUpdateTool(logger).execute(
      { root, updates: UPDATES },
      { cwd: root },
    )

    assert.match(flowOf(root), /替换更新/)
    assert.equal(commitCount(root), before)
  })

  it('允许用 tmp 源文件替换 manifest 配置', async () => {
    const root = writeProject()
    writeFileSync(join(root, '.coder', 'manifest.json'), '{ "largeCodeFileBytes": 20480 }\n')
    writeFileSync(join(root, 'tmp', 'new-manifest.json'), '{ "largeCodeFileBytes": 40960 }\n')

    const result = await createUpdateTool(logger).execute(
      { root, updates: [{ source: 'tmp/new-manifest.json', target: '.coder/manifest.json' }] },
      { cwd: root },
    )

    assert.match(readFileSync(join(root, '.coder', 'manifest.json'), 'utf8'), /40960/)
    const report = await inspectDocs({ root })
    assert.equal(report.ok, true)
    assert.equal(report.manifest.largeCodeFileBytes, 40960)
  })

  it('允许新建 .coder 下不存在的目标文件', async () => {
    const root = writeProject()
    writeFileSync(join(root, 'tmp', 'new-manifest.json'), '{ "largeCodeFileBytes": 20480 }\n')

    const result = await createUpdateTool(logger).execute(
      { root, updates: [{ source: 'tmp/new-manifest.json', target: '.coder/manifest.json' }] },
      { cwd: root },
    )

    assert.match(readFileSync(join(root, '.coder', 'manifest.json'), 'utf8'), /largeCodeFileBytes/)
    const report = await inspectDocs({ root })
    assert.equal(report.ok, true)
  })

  it('按 delete 删除目标文件', async () => {
    const root = writeProject()
    writeFileSync(join(root, '.coder', 'manifest.json'), '{ "largeCodeFileBytes": 20480 }\n')
    const target = '.coder/manifest.json'
    const result = await createUpdateTool(logger).execute(
      { root, updates: [{ target, delete: true }] },
      { cwd: root },
    )

    assert.deepEqual(result.applied, [{ target, delete: true }])
    assert.equal(existsSync(join(root, '.coder', 'manifest.json')), false)
    const report = await inspectDocs({ root })
    assert.equal(report.ok, true)
  })

  it('拒绝 tmp 之外的源文件和非法目标', async () => {
    const root = writeProject()
    writeFileSync(join(root, 'tmp', 'x.md'), 'x')
    const tool = createUpdateTool(logger)
    await assert.rejects(
      () => tool.execute({ root, updates: [{ source: 'other/x.md', target: '.coder/flow.md' }] }, { cwd: root }),
      /tmp\//,
    )
    await assert.rejects(
      () => tool.execute({ root, updates: [{ source: 'tmp/x.md', target: 'docs/out.md' }] }, { cwd: root }),
      /target 必须位于/,
    )
    await assert.rejects(
      () => tool.execute({ root, updates: [{ source: 'tmp/x.md', target: '.coder/../outside.md' }] }, { cwd: root }),
      /target 不能包含/,
    )
    await assert.rejects(
      () => tool.execute(
        { root, updates: [{ source: 'tmp/x.md', target: '.coder/flow.md', delete: true }] },
        { cwd: root },
      ),
      /delete 项不需要 source/,
    )
    await assert.rejects(
      () => tool.execute({ root, updates: [{ target: '.coder/nope.md', delete: true }] }, { cwd: root }),
      /不存在/,
    )
  })
})
