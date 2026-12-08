# 架构
## 全局视角
工具层把 `list` 包装成 DSH 工具：只读扫描 `.coder` 并返回结构化报告，不提供写入路径。
```mermaid
flowchart TB
  subgraph 宿主层
    tools["tools 服务"]
  end
  subgraph 工具层
    list["list"]
  end
  subgraph 输出
    report["结构化报告与 text"]
  end
  tools --> list
  list --> report
```
# 流程
## 检查文档
list 调用扫描 `.coder`，逐份诊断后返回报告。
```mermaid
flowchart TD
  A[list 调用] --> B[扫描 .coder]
  B --> C[逐份诊断]
  C --> D[返回报告]
```
# 数据结构
## 工具结果
工具返回结构化字段和可读 text。
```ts
export interface ToolResult {
  ok: boolean
  text: string
}
```
