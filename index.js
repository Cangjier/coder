/**
 * `coder`：给 coder 文档树一个确定性入口。
 *
 * 插件注册两个工具：
 *
 *   list    扫描项目根目录下的 `.coder/` 文档树，罗列全部文档，标出非法和
 *           缺失的预期文档，并按 `docs/design.md` 的格式约定逐份诊断；
 *           模块索引会和详情文件交叉检查。
 *
 *   update  用 `tmp/` 下的源文件替换 `.coder` 下的任意文档，或删除不再需要的
 *           文档；先整体校验，再一次性写入。
 *
 * 文档目录、预期文档和格式规则都是固化的，插件不接受配置。
 * 本包是纯 ESM、零运行时依赖：不 import 任何 `@deepseek-ai/*` 或第三方包，
 * 只使用 Node 内置模块。
 *
 * @module coder
 */

import { createListTool } from './src/tools/list.js'
import { createUpdateTool } from './src/tools/update.js'

/** 稳定的 Cordis 插件名（也是 cordis.patch.yml 里那一行的 id）。 */
export const name = 'coder'

/** 注册工具之前需要 `tools` 服务。 */
export const inject = ['tools']

/**
 * 挂载插件。
 *
 * 一个工具注册失败不影响另一个；失败只记日志，不把异常抛回加载器。
 *
 * @param {object} ctx - Cordis 插件上下文。
 * @returns {void}
 */
export function apply(ctx) {
  try {
    ctx.inject(['tools'], (toolsCtx) => {
      const registered = []
      const definitions = [
        createListTool(ctx.logger),
        createUpdateTool(ctx.logger),
      ]
      for (const definition of definitions) {
        try {
          toolsCtx.tools.register(definition)
          registered.push(definition.name)
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          ctx.logger.error(`coder: 注册工具 ${definition.name} 失败：${message}`)
        }
      }
      if (registered.length === 0) {
        ctx.logger.error('coder: 所有工具都没有注册上，插件实际上不可用')
      } else {
        ctx.logger.info(`coder: 已注册工具 ${registered.join(', ')}`)
      }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    ctx.logger.error(`coder: 无法注册工具（缺少 tools 服务）：${message}`)
  }
}
