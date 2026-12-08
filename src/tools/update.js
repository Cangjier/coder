/**
 * `update` 工具：用 `tmp/` 下的源文件替换 `.coder/` 里的文档，或删除 `.coder/`
 * 里不再需要的文档。
 *
 * 所有检查都是确定性的：先校验路径与源文件，再一次性替换或删除；失败时不做
 * 部分写入。工具不提交 git，也不维护额外状态。
 *
 * @module coder/tools/update
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'

import { CoderError, DOCS_DIR } from '../docs.js'
import { resolveRoot } from './root.js'

/** 源文件必须位于项目根目录的 tmp/ 下。 */
const SOURCE_PREFIX = 'tmp/'

/**
 * 校验 update 的目标路径：`.coder/` 下的任意相对文件路径。
 *
 * @param {string} target - 目标路径，使用 `/` 分隔。
 * @returns {string|null} 问题；合法时为 null。
 */
function targetIssue(target) {
  if (target.includes('\\')) return 'target 必须使用 / 分隔。'
  if (path.posix.isAbsolute(target)) return `target 必须是相对于项目根目录的路径：${target}`
  const segments = target.split('/')
  if (segments.includes('') || segments.includes('.') || segments.includes('..')) {
    return `target 不能包含空路径段、. 或 ..：${target}`
  }
  if (!target.startsWith(`${DOCS_DIR}/`)) {
    return `target 必须位于 ${DOCS_DIR}/ 下；收到：${target}`
  }
  return null
}

/**
 * 校验并读取一组 updates。
 *
 * @param {string} root - 项目根目录。
 * @param {unknown} updates - 工具参数。
 * @returns {Promise<object[]>} 规范化后的更新项。
 * @throws {CoderError} 路径、源文件或目标不合法时。
 */
async function normalizeUpdates(root, updates) {
  if (!Array.isArray(updates) || updates.length === 0) {
    throw new CoderError('updates 必须是非空数组，每项包含 target，以及 source 或 delete: true。')
  }

  const tmpRoot = path.resolve(root, 'tmp')
  let realTmp
  try {
    realTmp = await fs.realpath(tmpRoot)
  } catch {
    throw new CoderError(`源目录不存在：${tmpRoot}。update 的源文件必须放在 tmp/ 下。`)
  }

  const normalized = []
  const targets = new Set()
  for (const item of updates) {
    if (item === null || typeof item !== 'object') {
      throw new CoderError('updates 的每一项必须是 { source, target } 或 { target, delete: true } 对象。')
    }
    const { source, target, delete: remove } = item
    if (typeof target !== 'string') {
      throw new CoderError('updates 的 target 必须是字符串。')
    }
    if (remove !== undefined && typeof remove !== 'boolean') {
      throw new CoderError('updates 的 delete 必须是布尔值。')
    }
    if (target.includes('\\')) {
      throw new CoderError('路径必须使用 / 分隔。')
    }
    const issue = targetIssue(target)
    if (issue !== null) {
      throw new CoderError(issue)
    }
    if (targets.has(target)) {
      throw new CoderError(`target 重复：${target}`)
    }
    targets.add(target)

    const targetAbsolute = path.resolve(root, ...target.split('/'))
    const targetStat = await fs.lstat(targetAbsolute).catch(() => null)

    if (remove === true) {
      if (source !== undefined && source !== null) {
        throw new CoderError('delete 项不需要 source。')
      }
      if (targetStat === null || !targetStat.isFile()) {
        throw new CoderError(`要删除的 target 不存在或不是普通文件：${target}`)
      }
      normalized.push({ source: null, target, targetAbsolute, content: null, delete: true })
      continue
    }

    if (typeof source !== 'string') {
      throw new CoderError('没有 delete: true 的更新项必须提供 source。')
    }
    if (source.includes('\\')) {
      throw new CoderError('路径必须使用 / 分隔。')
    }
    const sourceSegments = source.split('/')
    if (
      path.posix.isAbsolute(source) ||
      sourceSegments.includes('') ||
      sourceSegments.includes('.') ||
      sourceSegments.includes('..') ||
      !source.startsWith(SOURCE_PREFIX)
    ) {
      throw new CoderError(`source 必须是 tmp/ 下的相对路径：${source}`)
    }

    const sourceAbsolute = path.resolve(root, ...source.split('/'))
    const sourceStat = await fs.lstat(sourceAbsolute).catch(() => null)
    if (sourceStat === null || !sourceStat.isFile()) {
      throw new CoderError(`源文件不存在或不是普通文件：${source}`)
    }
    const realSource = await fs.realpath(sourceAbsolute)
    if (realSource !== realTmp && !realSource.startsWith(`${realTmp}${path.sep}`)) {
      throw new CoderError(`源文件必须位于 tmp/ 下：${source}`)
    }
    if (targetStat !== null && !targetStat.isFile()) {
      throw new CoderError(`target 已存在但不是普通文件：${target}`)
    }
    const content = await fs.readFile(sourceAbsolute)
    normalized.push({ source, target, targetAbsolute, content, delete: false })
  }
  return normalized
}

/**
 * 把源文件内容写入目标文件，或删除目标文件。
 *
 * @param {object[]} updates - 规范化后的更新项。
 * @returns {Promise<void>}
 */
async function applyUpdates(updates) {
  for (const item of updates) {
    if (item.delete === true) {
      await fs.rm(item.targetAbsolute)
      continue
    }
    await fs.mkdir(path.dirname(item.targetAbsolute), { recursive: true })
    await fs.writeFile(item.targetAbsolute, item.content)
  }
}

/**
 * 把一项更新整理成结果里展示的形状。
 *
 * @param {object} item - 规范化后的更新项。
 * @returns {{source?: string, target: string, delete?: boolean}} 展示用条目。
 */
function describeUpdate(item) {
  return item.delete === true
    ? { target: item.target, delete: true }
    : { source: item.source, target: item.target }
}

/**
 * 构造 `update` 工具。
 *
 * @param {object} logger - 插件 logger。
 * @returns {object} 工具定义。
 */
export function createUpdateTool(logger) {
  return {
    name: 'update',
    description: [
      'Replace or delete .coder/ documents. Source files are staged under tmp/.',
      'updates is a non-empty array. Each item is either { source, target } or { target, delete: true }: source must be a file under the project tmp/ directory, target is any file under .coder/, and target may be an existing file or a new file; missing parent directories are created. A { target, delete: true } item removes an existing .coder/ file.',
      'The tool validates every item first, then applies all replacements and deletions in one pass. It does not commit git and keeps no extra state; a failure leaves the tree unchanged.',
    ].join(' '),
    parameters: {
      type: 'object',
      properties: {
        root: {
          type: 'string',
          description:
            'Project root that contains the .coder/ docs directory and the tmp/ staging directory. Defaults to the session working directory.',
        },
        updates: {
          type: 'array',
          description:
            'Files to replace or delete. Each item maps a tmp/ source file to one .coder/ target file, or deletes a .coder/ target with delete: true.',
          items: {
            type: 'object',
            properties: {
              source: {
                type: 'string',
                description:
                  'Source file path relative to the project root; must start with tmp/. Omit when delete is true.',
              },
              target: {
                type: 'string',
                description: 'Target path under .coder/, for example .coder/flow.md.',
              },
              delete: {
                type: 'boolean',
                description:
                  'Delete the target instead of replacing it. The target must already exist as a regular file.',
              },
            },
            required: ['target'],
            additionalProperties: false,
          },
        },
      },
      required: ['updates'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return [{ type: 'text', text: typeof value?.text === 'string' ? value.text : JSON.stringify(value, null, 2) }]
      },
    },
    isConcurrencySafe: () => false,

    /**
     * @param {object} args - 工具参数。
     * @param {object} context - 工具执行上下文。
     * @returns {Promise<object>} 更新结果。
     */
    async execute(args, context) {
      const root = resolveRoot(args, context)
      const updates = await normalizeUpdates(root, args?.updates)
      await applyUpdates(updates)
      const applied = updates.filter((item) => item.delete !== true).length
      const removed = updates.length - applied
      logger.info(`coder: update applied ${applied} files and deleted ${removed} files`)
      return {
        applied: updates.map(describeUpdate),
        text: [
          `已替换 ${applied} 个文件、删除 ${removed} 个文件。`,
          updates.map((item) => `- ${item.target}${item.delete === true ? '（删除）' : ''}`).join('\n'),
        ].join('\n'),
      }
    },
  }
}
