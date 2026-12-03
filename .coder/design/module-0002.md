# 架构
## 全局视角
诊断与模块校验把文档文本解析成条目，再检查编码、字段、作用范围与交叉引用；它只依赖项目文件列表，不执行诊断步骤，也不判断任务是否真的完成。
```mermaid
flowchart TB
  subgraph 输入
    text["文档正文"]
    files["项目文件列表"]
  end
  subgraph 解析
    diag["诊断码解析"]
    module["模块索引与子模块"]
  end
  subgraph 输出
    codes["diagnoses"]
    modules["modules / moduleDocs"]
  end
  text --> diag
  text --> module
  files --> diag
  diag --> codes
  module --> modules
```
# 流程
## 检查诊断码
诊断码按一级标题分段，校验前缀、作用范围、诊断方式和步骤；作用范围与步骤里的通配必须命中项目文件。
```mermaid
flowchart TD
  A[读取 error.md / warn.md] --> B[解析 # E0001 / # W0001]
  B --> C[校验编码、作用范围与诊断方式]
  C --> D[校验步骤格式与编号]
  D --> E[匹配项目文件]
  E --> F[写入 diagnoses]
```
## 检查模块
模块索引按一级标题编码分段，并检查索引与详情是否成对、子模块引用是否存在。
```mermaid
flowchart TD
  A[读取 modules.md] --> B[解析模块一级标题编码]
  B --> C{索引与详情成对?}
  C -- 否 --> D[记录 module.* 诊断]
  C -- 是 --> E[写入 modules / moduleDocs]
```
# 数据结构
## 诊断摘要
诊断码条目记录作用范围、诊断方式和步骤命中数。
```ts
export interface DiagnosisSummary {
  code: string
  severity: 'error' | 'warn'
  scope: string | null
  method: string | null
  steps: number
  matches: number | null
}
```
