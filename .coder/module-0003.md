# 架构
## 全局视角
工具层把确定性的读写操作包成 DSH 工具：`list` 只读并返回结构化结果，`update` 写入 `.coder`。写入路径都先校验再落盘。
```mermaid
flowchart TB
  subgraph 宿主层
    tools["tools 服务"]
  end
  subgraph 只读工具
    list["list"]
  end
  subgraph 写入工具
    update["update"]
  end
  subgraph 输出
    docs[".coder 文档"]
  end
  tools --> list
  tools --> update
  update --> docs
```
# 流程
## 写入文档
update 校验 tmp 源与目标后替换或删除文档。
```mermaid
flowchart TD
  A[update 调用] --> B{目标合法?}
  B -- 否 --> C[拒绝并报错]
  B -- 是 --> D[写入 .coder 文档]
```
# 数据结构
## 工具结果
工具返回结构化字段和可读 text；写入工具额外返回路径与 hash。
```ts
export interface ToolResult {
  ok: boolean
  text: string
  hash?: string
}
```
