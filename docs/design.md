coder 的设计目标是提供一系列确定性工具，驱动 dsh 实现符合需求的代码项目。主要方法是维护 `.coder/` 下的一系列结构化文档。

# DESIGN

设计文档直接放在 `.coder/` 下，包括 `file.md`、`architecture.md`、`flow.md`、`data_structure.md`、`modules.md` 和可选的 `module-NNNN.md`；`.coder/manifest.json` 是可选的配置。

## file.md

对目录和文件进行定义，明确其工作范围。路径可以用通配表达：`*` 匹配一个路径段内的任意字符，`**` 匹配零层或多层目录，`?` 匹配一个字符。

```md
# 目录/文件相对路径
目录/文件定义，只描述正向预期。
```

如：

```md
# src
源代码目录
## src/main.ts
功能入口
# docs
文档目录
# tmp/**
临时文件目录及文件
```

`# tmp/**` 同时表达目录 `tmp` 和它下面的文件，不需要再分别写 `tmp` 和 `tmp/**`。

`list` 会检查 file.md 是否覆盖项目里的所有文件，`.coder` 自身及其内容除外。

## architecture.md

用多张 Mermaid 图描述架构：先全局视角，再重点局部视角。

- `## 全局视角` 必须是第一个视角，图用 `flowchart`/`graph` 并以 `subgraph` 表达分层。
- 后面是若干 `## 局部视角：<名称>`，每个视角聚焦一个局部问题。
- 每个视角一段说明 + 一张 Mermaid 图；图类型为 `flowchart`/`graph`。
- 图是否准确描述代码无法机械校验，`list` 只校验结构。

## flow.md

针对主要场景，绘制其流程。

## data_structure.md

描述关键数据结构，用 `ts` 围栏和 TypeScript `interface` 表达。只记录跨模块传递的关键结构；解析器内部的行、围栏等中间结构留在代码里。

## modules.md 与 module-NNNN.md

模块文档是设计文档的枝干/叶子：`architecture.md` 是顶层设计，`modules.md` 是模块索引，`module-NNNN.md` 把复杂模块的架构、流程和数据结构拆出来。

`modules.md` 用 4 位编码组织，每个编码后面是模块说明：

```md
# 0001
文档检查：扫描 .coder 文档树并逐份诊断。
```

`module-NNNN.md` 复用设计文档的结构，把三类内容放在一级标题下：

````md
# 架构
## 全局视角
模块的全局结构。
```mermaid
flowchart TB
  subgraph 层
    A[扫描]
  end
```
## 局部视角：校验
可选，模块需要时再写。
```mermaid
flowchart LR
  A --> B
```
# 流程
## 检查文档
```mermaid
flowchart TD
  A --> B
```
# 数据结构
## 模块条目
```ts
export interface ModuleEntry {
  code: string
}
```
# 子模块
## 0002
子模块说明。
````

- `modules.md` 是预期文档；空文件合法，表示还没有需要拆分的模块。
- `modules.md` 只用一级标题写 4 位模块编码；编码唯一，每个编码后面至少一行说明。
- 模块索引里的每个编码都要有 `module-NNNN.md`；存在的模块详情也必须出现在索引里。
- `module-NNNN.md` 必填 `# 架构`、`# 流程`、`# 数据结构`，可选 `# 子模块`；一级段落按这个顺序出现。
- `# 架构` 的 `## 全局视角` 必须有说明和一张带 `subgraph` 的 Mermaid 图；`## 局部视角：<名称>` 可选，写了就按 architecture.md 的规则检查。
- `# 流程` 和 `# 数据结构` 分别复用 flow.md、data_structure.md 的规则。
- `# 子模块` 用 `## 0002` 加说明表达；子模块编码必须指向存在的模块，不能引用自己，也不能重复。

## manifest.json

`.coder/manifest.json` 是可选配置，空文件等同默认值。目前只支持一个键：

```json
{ "largeCodeFileBytes": 20480 }
```

- `largeCodeFileBytes` 是正整数，单位字节，默认 `20480`（20KB）；源码文件超过该值时 `list` 给出拆分提示。
- JSON 不合法、顶层不是对象、出现未知键或值不是正整数时分别报 `manifest.invalid`、`manifest.unknown`、`manifest.value`。
- 配置只影响 `list` 的大文件提示，不改变文档检查规则。

## list

dsh 调用 `list` 时，将会罗列 `.coder/` 下所有文档。`module-NNNN.md` 和 `manifest.json` 是可选文档，存在时检查内容格式，不存在不报缺失；其余不在预期集合、也不在可选白名单里的文档提示为非法文档。同时诊断每一个文档的内容格式，存在问题的，罗列诊断记录。如果缺失预期文档，将罗列所有缺失的文档。`list` 还会检查 `file.md` 是否覆盖项目里的所有文件，`.coder` 自身及其内容除外；`.coder` 自身或它下面的路径出现在 `file.md` 中会报错。`architecture.md`、`flow.md`、`data_structure.md` 和 `modules.md` 按各自的格式约定检查，`module-NNNN.md` 复用前三者的规则并检查子模块引用。反向校验 file.md 的引用：具体路径不存在报 `file.path.missing`，通配零命中只写入 `hints`（`kind: 'unused-glob'`）。大代码文件也不进入 diagnostics：超过 `manifest.json` 阈值（默认 20KB）的源码文件写入 `hints`（`kind: 'large-code'`）和 text 的「提示：」段，`ok` 不受影响。text 只打印各类数量，不罗列全部文档路径，只额外列出非法与缺失文档的路径；结构化结果仍包含完整的 `documents`。

### 预期文档

| 文档 | 作用 |
| --- | --- |
| `.coder/file.md` | 目录与文件定义 |
| `.coder/architecture.md` | 多视角架构图 |
| `.coder/flow.md` | 主要场景流程 |
| `.coder/data_structure.md` | 关键数据结构 |
| `.coder/modules.md` | 模块索引 |

`.coder/module-NNNN.md` 和 `.coder/manifest.json` 是可选白名单：存在时检查内容格式，不存在不报缺失。预期文档集合是固化的，不接受配置。

### 格式约定

`list` 对文档格式的诊断是确定性的，规则如下。

#### file.md

- 每一项以一级或二级 ATX 标题开始：`# <相对路径>` 表示目录或独立文件，`## <相对路径>` 表示某个目录下的文件。
- 路径相对于项目根目录，使用 `/` 分隔；不能为空，不能以 `/` 开头，不能包含 `.` 或 `..` 路径段，不能以 `/` 结尾。
- 路径支持 `*`（段内任意字符）、`**`（跨段零层或多层）、`?`（段内一个字符）。
- `tmp/**` 同时表达目录 `tmp` 和它下面的文件，不需要再写 `tmp`。
- 除 `.coder` 及其内容外，项目里的每个文件必须至少被一个路径/通配匹配；未覆盖的文件报 `file.coverage.missing`。
- 反向也要成立：不含 `*` / `?` 的具体路径必须真实存在，否则报 `file.path.missing`；存在即可，不区分目录和文件。
- 通配路径（含 `*` / `?` / `**`）零命中项目文件时不报错，只写入 `hints` 与「提示：」段（`kind: 'unused-glob'`），因为 `tmp/**` 这类目录可能还没创建。
- `.coder` 自身或它下面的路径不能出现在 file.md 中；出现报 `file.entry.coder`。
- 同一个路径只能出现一次。
- 每个标题后至少有一行非空说明。
- 说明只描述正向预期，不写「不要 / 禁止 / 不允许 / 不得 / 不能」之类的反向约束。
- 二级标题的父路径必须已经以一级标题出现过。

#### architecture.md

- 至少一个 `## 全局视角`，且必须是第一个视角；它的图必须包含 `subgraph`。
- 至少一个 `## 局部视角：<名称>`。
- 每个视角必须有非空说明，且恰好一张 Mermaid 图。
- 图必须以 `flowchart` 或 `graph` 开头，内容非空。

#### flow.md

- 每个主要场景使用 `## <场景名>`。
- 场景下至少有一个语言标记为 `mermaid` 的围栏代码块，且代码块内容非空。

#### data_structure.md

- 每个关键数据结构使用 `## <名称>` 分段。
- 每段至少有一个语言标记为 `ts`（或 `typescript`）的围栏代码块，且代码块内容非空。
- 每个 `ts` 围栏至少有一个 `interface <名称>` 声明；全篇的 interface 名称唯一。
- 只描述跨模块的关键结构；局部临时结构留在代码里。

#### modules.md 与 module-NNNN.md

- `modules.md` 可以留空；非空时只用一级标题写 `\d{4}` 模块编码，编码唯一、不能有正文前导。
- 每个模块编码后面至少有一行说明；`##` 及其他标题级别报 `modules.heading.level`。
- `modules.md` 里登记的每个编码都要有 `module-NNNN.md`，否则报 `module.file.missing`。
- 存在的 `module-NNNN.md` 必须出现在 `modules.md` 里，否则报 `module.index.missing`。
- `module-NNNN.md` 的一级段落依次是 `# 架构`、`# 流程`、`# 数据结构`，`# 子模块` 可选；必填段落缺失、重复、未知或顺序错误都会报 `module.section.*`。
- `# 架构` 至少有一个 `## 全局视角`，必须有说明和一张以 `flowchart`/`graph` 开头、包含 `subgraph` 的 Mermaid 图；`## 局部视角：<名称>` 可选，写了就按 architecture.md 的规则检查。
- `# 流程` 按 flow.md 的规则检查：每个 `## <场景>` 至少一张非空 Mermaid 图。
- `# 数据结构` 按 data_structure.md 的规则检查：每个 `## <名称>` 至少一个非空 `ts` 围栏，并含 `interface`。
- `# 子模块` 用 `## NNNN` 加说明表达；编码必须是 4 位数字、不能引用自己、不能重复，且必须指向存在的模块文件，否则报 `module.submodule.*`。

#### manifest.json

- 文件可选；不存在或为空时使用默认配置。
- 内容必须是 JSON 对象；解析失败或顶层不是对象报 `manifest.invalid`。
- 只允许 `largeCodeFileBytes` 一个键，其他键报 `manifest.unknown`。
- `largeCodeFileBytes` 必须是正整数（字节），否则报 `manifest.value`。

### 输出

`list` 返回一份结构化结果，并在 `text` 中给出可直接阅读的汇总：

- `documents`：`.coder/` 下发现的全部文档，状态为 `expected`、`optional`、`illegal` 或 `missing`。
- `illegal` / `missing`：非法文档与缺失文档的路径清单；可选的模块详情也不计入缺失。
- `modules`：`modules.md` 里解析出的模块索引，包含 `code`、`line`、`description`。
- `moduleDocs`：存在的模块详情，包含 `code`、`path`、`submodules`。
- `summary.modules` / `summary.moduleFiles`：模块与模块详情数量。
- `summary.optional`：存在的可选文档数量。
- `text`：只打印各类数量，不罗列全部文档路径；非法与缺失文档的路径单独列出。
- `diagnostics`：每条诊断包含 `doc`、`line`（能定位时）、`rule` 与 `message`。
- `hints`：提示列表，`kind: 'large-code'` 含 `path`、`bytes`、`threshold`，`kind: 'unused-glob'` 含 `doc`、`line`、`path`；`summary.hints` 是提示数量，不影响 `ok`。
- `manifest`：生效的配置，包含 `largeCodeFileBytes`。
- `ok`：没有非法文档、没有缺失文档、也没有任何诊断时为 `true`。

## update

`update` 用 `tmp/` 下的源文件替换 `.coder/` 下的文档，或删除 `.coder/` 下不再需要的文档。

输入 `updates` 是非空数组，每项 `{ source, target }` 或 `{ target, delete: true }`：

- `source` 必须位于项目根目录的 `tmp/` 下，是普通文件，使用 `/` 分隔；`delete: true` 的项不需要 `source`。
- 使用 git 的项目在 file.md 中用 `# .git/**` 覆盖 git 目录，用 `# tmp/**` 覆盖暂存目录，避免覆盖检查把这些文件报成未描述。
- `target` 是 `.coder/` 下的任意文件，例如 `.coder/flow.md`。
- 替换项的 `target` 可以已经存在，也可以缺失；缺失时创建它和必要的父目录。已存在时必须是普通文件。
- 删除项的 `target` 必须已经存在且是普通文件；删除后父目录保留。
- 同一目标只能出现一次。
- 工具先校验全部项；任何一项不合法就拒绝，不写任何文件。
- 全部合法时直接替换或删除目标，不提交 git。
