# index.js
插件入口：导出 name、inject 与 apply，注册 `list`、`update` 两个工具。
# package.json
包清单：声明 coder bundle、导出文件与测试脚本。
# cordis.patch.yml
bundle 补丁：插入 id 为 coder 的 Host 插件行。
# README.md
插件说明：检查目标、使用方式与固化约定。
# icon.svg
插件图标：文档与勾选标记。
# src
源码目录。
## src/docs.js
文档扫描与格式诊断：扫描 .coder/ 文档树，比对预期文档与可选文档，执行设计与模块文档的确定性检查，反向校验 file.md 引用，读取 .coder/manifest.json，并汇总条目、交叉引用与大文件提示。
## src/glob.js
通配匹配：支持 *、**、? 的路径匹配与文件覆盖检查。
## src/markdown.js
Markdown 结构扫描：提取标题、围栏、行号和未闭合围栏。
## src/design.js
设计文档结构检查：architecture.md、flow.md 与 data_structure.md 的视角、场景与 ts interface 规则，供模块详情复用。
## src/module.js
模块文档：解析 modules.md 与可选的 module-NNNN.md，校验模块编码、说明、架构/流程/数据结构分段与子模块引用。
# src/tools
工具定义目录。
## src/tools/list.js
`list` 工具：读取项目根目录、调用检查器、输出结构化报告与可读汇总。
## src/tools/root.js
所有工具共用的项目根目录解析。
## src/tools/update.js
`update` 工具：校验 tmp 源与 .coder 目标，一次性替换或删除。
# tests
测试目录。
## tests/docs.test.js
覆盖扫描、缺失、非法、file.md 引用与覆盖、五份文档的格式诊断，以及 manifest.json 与大文件提示。
## tests/module.test.js
覆盖模块索引、模块详情、子模块引用与索引交叉检查。
## tests/fixtures.js
多份测试共用的合法文档样本。
## tests/glob.test.js
覆盖 *、**、? 与 tmp/** 的匹配行为。
## tests/plugin.test.js
覆盖插件装配、工具注册与工具端到端调用。
## tests/update.test.js
覆盖源与目标校验、替换、新建与删除。
# docs
插件设计文档目录。
## docs/design.md
coder 的设计说明：文档约定、list 行为与格式规则。
# locale
显示文案目录。
## locale/en.json
英文标题与描述。
## locale/zh.json
中文标题与描述。
# tmp/**
update 的源文件暂存目录。
# .git/**
git 元数据目录。
