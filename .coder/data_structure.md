# 数据结构

只记录跨模块传递的关键结构：诊断、模块条目、大文件提示、manifest 配置、文档条目与检查报告。解析器内部的行、围栏等中间结构留在代码里，由 `src/markdown.js` 自己维护。

## 诊断

`list` 返回诊断；每条诊断能定位到文档和行，并带一个稳定的规则代码。

```ts
export type DiagnosticSeverity = 'error'

export interface Diagnostic {
  /** 展示用文档路径，例如 .coder/file.md */
  doc: string
  /** 1-based 行号 */
  line: number
  /** 稳定规则代码，例如 file.coverage.missing */
  rule: string
  severity: DiagnosticSeverity
  /** 给人看的原因与改法 */
  message: string
}
```

## 模块条目

`modules.md` 解析出的索引条目，以及存在的模块详情；模块详情里的子模块用编码引用另一个模块。

```ts
export interface ModuleEntry {
  /** 展示用文档路径，例如 .coder/modules.md */
  doc: string
  /** 编码标题所在行 */
  line: number
  /** 0001 */
  code: string
  /** 模块说明 */
  description: string
}

export interface ModuleSubmodule {
  doc: string
  line: number
  /** 0002 */
  code: string
  description: string
}

export interface ModuleDoc {
  /** 展示用文档路径，例如 .coder/module-0001.md */
  doc: string
  /** 相对于 .coder/ 的路径 */
  relative: string
  /** 模块自己的 4 位编码 */
  code: string | null
  submodules: ModuleSubmodule[]
}
```

## 提示

`list` 的提示分两类：超过阈值的源码文件（阈值来自可选的 `.coder/manifest.json`，默认 20KB），以及 file.md 里没有命中任何项目文件的通配。提示不进入诊断，也不影响 `ok`。

```ts
export interface LargeFileHint {
  kind: 'large-code'
  /** 项目内相对路径 */
  path: string
  /** 文件字节数 */
  bytes: number
  /** 生效的阈值（字节） */
  threshold: number
}

export interface UnusedGlobHint {
  kind: 'unused-glob'
  /** 展示用文档路径 */
  doc: string
  /** 通配标题所在行 */
  line: number
  /** 没有命中项目文件的通配 */
  path: string
}

export type Hint = LargeFileHint | UnusedGlobHint

export interface Manifest {
  /** 大代码文件阈值（字节），默认 20480 */
  largeCodeFileBytes: number
}
```

## 文档条目

`.coder/` 下扫描到的每个文件都变成一条文档条目，预期、可选、非法和缺失共用同一种形状。

```ts
export type DocumentKind =
  | 'file'
  | 'architecture'
  | 'flow'
  | 'data'
  | 'modules'
  | `module-${string}`
  | 'generic'

export type DocumentStatus = 'expected' | 'optional' | 'illegal' | 'missing'

export interface DocumentEntry {
  /** 展示用路径，例如 .coder/flow.md */
  path: string
  /** 相对于 .coder/ 的路径，例如 flow.md */
  relative: string
  /** 绝对路径 */
  absolute: string
  status: DocumentStatus
  /** 预期文档在磁盘上是否存在；非法文档为 true */
  exists: boolean
  kind: DocumentKind
}
```

## 检查报告

`list` 的返回值。

```ts
export interface Summary {
  /** 预期文档总数 */
  expected: number
  /** 找到的预期文档数 */
  found: number
  /** 非法文档数 */
  illegal: number
  /** 可选文档数 */
  optional: number
  /** 缺失文档数 */
  missing: number
  /** 诊断条数 */
  diagnostics: number
  /** 模块索引条目数 */
  modules: number
  /** 存在的模块详情数 */
  moduleFiles: number
  /** 提示数 */
  hints: number
}

export interface Report {
  /** 没有非法文档、缺失文档和诊断时为 true */
  ok: boolean
  /** 项目根目录的绝对路径 */
  root: string
  /** .coder/ 的绝对路径 */
  docsRoot: string
  docsRootExists: boolean
  documents: DocumentEntry[]
  /** 非法文档的展示用路径 */
  illegal: string[]
  /** 缺失文档的展示用路径 */
  missing: string[]
  diagnostics: Diagnostic[]
  /** modules.md 解析出的模块索引 */
  modules: ModuleEntry[]
  /** 存在的模块详情 */
  moduleDocs: ModuleDoc[]
  /** 大文件与空通配的提示 */
  hints: Hint[]
  /** 生效的 manifest 配置 */
  manifest: Manifest
  summary: Summary
  /** 可直接阅读的汇总文本 */
  text: string
}
```

## 更新

`update` 的输入是一组「tmp 源文件 → .coder 目标文件」；工具先整体校验，再一次性替换或删除。

```ts
export interface UpdateItem {
  /** tmp/ 下的源文件，相对项目根目录 */
  source: string
  /** .coder 下的目标文件 */
  target: string
}

export interface UpdateRequest {
  files: UpdateItem[]
}

export interface UpdateResult {
  /** 实际执行的替换与删除项 */
  applied: { source?: string, target: string, delete?: boolean }[]
}
```
