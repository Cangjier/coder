# 架构
## 全局视角
模块校验把模块索引与详情文件解析成条目，再检查编码、说明、分段与交叉引用；它只依赖项目文件列表，不执行模块内容，也不判断模块是否真的实现。
```mermaid
flowchart TB
  subgraph 输入
    text["文档正文"]
  end
  subgraph 解析
    index["模块索引解析"]
    module["模块详情解析"]
  end
  subgraph 输出
    modules["modules / moduleDocs"]
  end
  text --> index
  text --> module
  index --> modules
  module --> modules
```
# 流程
## 检查模块
模块索引按一级标题编码分段，详情文件按一级段落检查；交叉检查索引与详情是否成对、子模块引用是否存在。
```mermaid
flowchart TD
  A[读取 modules.md] --> B[解析模块一级标题编码]
  B --> C{索引与详情成对?}
  C -- 否 --> D[记录 module.* 诊断]
  C -- 是 --> E[写入 modules / moduleDocs]
```
# 数据结构
## 模块摘要
模块条目记录编码、说明与子模块引用数。
```ts
export interface ModuleSummary {
  code: string
  description: string
  submodules: number
}
```
