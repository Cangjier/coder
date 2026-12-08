# 流程
## 检查项目文档
```mermaid
flowchart TD
  A[list 调用] --> B[解析 root]
  B --> C[扫描 .coder/ 文档树]
  C --> D[比对预期文档]
  D --> E[逐份格式诊断]
  E --> F[汇总报告]
```
## 检查文件引用与覆盖
用 file.md 的路径/通配检查项目里的每个文件；同时反向检查 file.md 的标题：具体路径必须存在，通配零命中只给提示。

```mermaid
flowchart LR
  A[读取 file.md] --> B[列出项目文件]
  B --> C[排除 .coder]
  C --> D[逐项通配匹配]
  D --> E[未覆盖文件]
  A --> F[具体路径]
  F --> G{存在?}
  G -- 否 --> H[报 file.path.missing]
  A --> J[通配路径]
  J --> K{命中项目文件?}
  K -- 否 --> L[写入 unused-glob 提示]
  K -- 是 --> I[通过]
  G -- 是 --> I
```
## 检查模块文档
list 解析 modules.md 和存在的 module-NNNN.md，校验模块编码、架构/流程/数据结构分段、子模块引用，以及索引与详情文件是否成对。

```mermaid
flowchart TD
  A[读取 modules.md] --> B[解析 # 0001]
  B --> C[读取存在的 module-NNNN.md]
  C --> D[校验架构/流程/数据结构分段]
  D --> E[校验子模块引用]
  E --> F{索引与详情成对?}
  F -- 否 --> G[报 module.file.missing / module.index.missing]
  F -- 是 --> H[写入 modules / moduleDocs]
```

## 提示大文件拆分
list 读取可选的 .coder/manifest.json 取阈值（默认 20KB），只统计源码扩展名并跳过依赖与产物目录；超过阈值的文件写入提示段，不改变 ok。

```mermaid
flowchart TD
  A[读取 .coder/manifest.json] --> B{JSON 合法?}
  B -- 否 --> C[报 manifest.* 诊断并使用默认值]
  B -- 是 --> D[取 largeCodeFileBytes]
  C --> D
  D --> E[遍历项目源码文件]
  E --> F{大小超过阈值?}
  F -- 是 --> G[写入 hints]
  F -- 否 --> H[跳过]
```

## 加载插件
```mermaid
flowchart TD
  A[加载 coder bundle] --> B[执行 apply]
  B --> C[注册 list]
  B --> E[注册 update]
```
## 检查数据结构
按 `##` 分段检查 data_structure.md 的 ts 围栏和 interface 声明。

```mermaid
flowchart TD
  A[读取 data_structure.md] --> B[按 ## 分段]
  B --> C[收集 ts 围栏]
  C --> D[提取 interface]
  D --> E[记录诊断]
```
## 更新文档
update 从 tmp/ 读取源文件，目标可以是 .coder/ 下的任意文件；逐项校验后一次性替换或删除。

```mermaid
flowchart TD
  A[update 调用] --> B[校验路径、源文件与目标]
  B --> C{全部合法?}
  C -- 否 --> D[拒绝，不写任何文件]
  C -- 是 --> E[替换或删除]
  E --> F[返回 applied]
```
