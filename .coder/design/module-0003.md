# 架构
## 全局视角
工具层把确定性的读写操作包成 DSH 工具：`list` / `render` 只读并返回结构化结果，`lock` / `unlock` / `update` 写入 `.coder`。写入路径都先校验再落盘，上锁时拒绝绕过 update。
```mermaid
flowchart TB
  subgraph 宿主层
    tools["tools 服务"]
  end
  subgraph 只读工具
    list["list"]
    render["render"]
  end
  subgraph 写入工具
    lock["lock / unlock"]
    update["update"]
  end
  subgraph 输出
    html["design.html"]
    docs[".coder 文档"]
  end
  tools --> list
  tools --> render
  tools --> lock
  tools --> update
  render --> html
  lock --> docs
  update --> docs
```
# 流程
## 渲染页面
render 复用 list 的扫描结果，读取预期文档、存在的模块详情与成员文档，生成单页 design.html。
```mermaid
flowchart LR
  A[render 调用] --> B[扫描 .coder]
  B --> C[读取预期文档、模块详情与成员文档]
  C --> D[生成 HTML]
  D --> E[写入 design.html]
```
# 数据结构
## 工具结果
工具返回结构化字段和可读 text；写入工具额外返回路径。
```ts
export interface ToolResult {
  ok: boolean
  text: string
  output?: string
}
```
## 渲染结果
渲染结果记录输出路径、字节数和当前文档健康状态。
```ts
export interface RenderOutcome {
  output: string
  bytes: number
  healthy: boolean
  missing: string[]
  illegal: string[]
}
```
