# SVG 大纲扩展（Lab1 Phase 2 · 分工 B）

在 VSCode 打开 SVG 文件后，于原生 **Outline（大纲）** 视图展示元素的嵌套层级；有 `id` 的节点显示为 `标签名#id`，无 `id` 的仅显示标签名；点击节点定位到对应源码；编辑后大纲自动更新；XML 不完整时大纲清空而扩展不崩溃。

## 目录结构

```text
vscode-extension/
├── .vscode/
│   ├── launch.json                # F5「Run Extension」调试配置
│   └── tasks.json                 # 启动前自动 npm run compile
├── package.json                   # 扩展清单：激活事件、provider 注册入口
├── tsconfig.json
├── src/
│   ├── extension.ts               # activate()：注册 DocumentSymbolProvider
│   └── outline/
│       ├── OutlineNode.ts         # 纯数据结构（范围、名称、子节点）
│       ├── SvgOutlineParser.ts    # 纯解析逻辑：SVG 文本 → OutlineNode 树
│       └── SvgOutlineProvider.ts  # 适配层：OutlineNode → vscode.DocumentSymbol
├── tests/
│   └── SvgOutlineParser.test.cjs  # 4 个验收场景的自动化测试
├── examples/
│   └── demo.svg                   # 演示用 SVG（嵌套分组 / 有 id / 无 id）
└── screenshots/                   # 验收截图（大纲层级 / 点击定位）
```

分层理由见本文末「Phase 1 代码复用性评估」：`SvgOutlineParser` 不含任何 `vscode` 依赖，因此可在普通 Node 环境独立测试；只有 `SvgOutlineProvider` 依赖 VSCode API 并做类型转换。

## 安装与启动

```bash
cd vscode-extension
npm install
npm run compile        # 编译到 out/，检查是否有类型错误
```

在 VSCode 中打开本扩展目录（**必须打开 `vscode-extension/` 而不是仓库根目录**，否则找不到 `.vscode/launch.json`），按 `F5` 选择「Run Extension」启动「扩展开发宿主」；首次运行需允许信任工作区。`preLaunchTask` 会自动执行一次编译。

开发宿主窗口会自动打开 `examples/` 目录（`launch.json` 的第三个参数），因此在其中直接双击 `demo.svg` 即可，**无需再手动 `Open Folder`**。大纲出现在资源管理器底部的 `OUTLINE` 分区。

> 注意：请勿在开发宿主里 `Open Folder` 打开 `vscode-extension/` 本身——该目录已在主窗口打开，VSCode 的窗口复用机制会把焦点切回主窗口，宿主窗口仍是空白。若确实需要完整工程树，改为打开 `examples/` 这类未被占用的路径，或用 `File > Open File…` 直接打开单个 SVG。
>
> 另：`launch.json` 带 `--disable-extensions`，开发宿主中其他扩展不启用，确保大纲与文件标记只由本扩展产生，不受第三方 XML / SVG 扩展干扰。

> 说明：VSCode 内置的 XML 语言支持只提供着色 / 折叠，**不提供大纲符号**，因此 `.svg` 的 Outline 仅由本扩展填充。若本机另装了第三方 XML 扩展（如 `redhat.vscode-xml`），它的大纲会与本扩展的结果合并显示。

## 验收截图

按下列文件名保存到 `screenshots/`，便于文档与提交对齐：

| 文件 | 内容要求 |
|---|---|
| `screenshots/outline-tree.png` | 同屏可见源码与 Outline 视图，展示 `svg` → `g#flow` → `rect#start` 的嵌套层级 |
| `screenshots/locate-on-click.png` | 在 Outline 点击 `rect#start` 后，编辑器光标 / 选区落在第 4 行的 `rect` 标签名上 |
| `screenshots/broken-xml.png`（可选） | 删掉 `</g>` 后 Outline 清空、右下角无异常弹窗 |

## 运行测试

```bash
cd vscode-extension
npm test
```

测试覆盖 4 个验收场景（见 `tests/SvgOutlineParser.test.cjs`）：

| 场景 | 断言 |
|---|---|
| 1 嵌套分组 | `<g id="flow">` 含 rect/text 时，根节点树层级与源码一致，且 selectionRange 精确落在标签名 |
| 2 无 id 元素 | 无 id 显示标签名，有 id 显示 `标签名#id`，顺序一致 |
| 3 编辑后更新 | 追加 `<circle>` 后重新解析，大纲节点数增加、新节点出现 |
| 4 不完整 XML | 5 种畸形输入（未闭合标签、截断、空文本、非 XML）均返回空树且不抛异常 |

## 实现要点

- **解析位置来源**：使用仓库已依赖的 `saxes` 流式解析器。实测其 `opentagstart` 事件的 `line`/`column` 停在标签名结束符之后一位，据此反推标签名 `[start, end)`；`closetag` 停在 `>` 之后，作为元素 range 终点。行列均为 0 基，与 VSCode `Position` 一致。
- **点击定位**：`DocumentSymbol.range` 覆盖整个元素，`selectionRange` 覆盖标签名；VSCode 依据 `selectionRange` 定位。
- **编辑自动更新**：`DocumentSymbolProvider` 由 VSCode 在文档变化时自动重新调用，`provideDocumentSymbols` 每次基于当前文本重新解析，无需手动监听变更。
- **容错**：`saxes` 在 XML 不完整时触发 `error` 事件而非抛异常；解析器捕获后置空大纲。未闭合元素残留于栈时同样返回空树，扩展不会崩溃。

## 与分工 A 的集成

A 负责的 SVG 文件标记（`FileDecorationProvider`）在同一扩展工程的 `activate()` 中另行注册，两个 provider 共用 `package.json` 与 `src/extension.ts` 入口。集成后打开 SVG 文件应同时看到：`[]` 文件标记 + Outline 大纲。

## Phase 1 代码复用性评估（A.3 分工 B 负责部分）

对 Phase 1 的三类代码逐一评估能否用于 VSCode 扩展：

### 1. 解析代码（`src/io/SvgReader.ts`）——不可直接复用

`SvgReader` 把 SVG 文本解析成严格的领域模型（`Shape` 树），但它有三点与大纲需求冲突：

- **目标不同**：它服务于"编辑后能无损存回"，会跳过未知元素、警告不支持的属性、拒绝非默认 `viewBox`、自动补 id；而大纲要求忠实展示所有元素（含未知元素、无 id 元素），不能过滤或补全。复用它会导致大纲与源码不一致。
- **IO 耦合**：它从文件路径 `fs.readFileSync` 读取并返回错误字符串；大纲拿到的是 `vscode.TextDocument` 的文本内容，没有文件路径 IO。
- **无位置信息**：它只构建图形对象，不保留每个元素在源码中的行列位置；而大纲的核心需求就是"点击节点定位源码"。

**实际做法**：复用其底层技术选择——仓库已依赖的 `saxes` 解析器（Phase 1 用它做严格校验），但重新实现一套面向大纲的轻量解析（`SvgOutlineParser`），只提取标签名、id 和位置，不做领域建模与校验。

### 2. 模型代码（`src/model/*`）——不可复用

`Shape` / `Group` / `Rect` 等是封装了几何属性与编辑行为的领域模型，字段私有、带 `move`/`scale`/`validate` 等方法。大纲只需要"名称 + 层级 + 位置"三样东西，套用这套模型会带来大量无关状态（fill、坐标、撤销相关），且它同样不记录源码位置。**实际做法**：另定义极简的 `OutlineNode`（见 `OutlineNode.ts`）。

### 3. 遍历代码（`SvgDocument.orderedShapes()` / `allDescendants()` / `buildTree()`）——思路可借鉴，代码不可复用

`allDescendants()` 与 `buildTree()` 的递归深度优先遍历思路与大纲一致，可借鉴。但它们绑定在 `Shape`/`Group` 类型上、产出的是缩进文本树（`treeLabel()` 字符串），而大纲需要产出 `OutlineNode` 树并携带范围信息。因此**算法思路复用、代码不复用**：在 `SvgOutlineParser` 中通过 `stack` 在 `opentagstart`/`closetag` 事件里即时建树，等价于一次深度优先遍历，但未调用任何 Phase 1 的类。

### 结论

Phase 1 中真正复用的只有**依赖库 `saxes`（位置事件）**和**递归遍历的设计思路**；解析、模型、遍历三类源码均因"目标、IO 形态、位置信息"差异而不适合直接搬进 VSCode 扩展。这也说明 Phase 1 的模型层与 IO 层耦合较紧，若一开始就为解析保留"仅产出语法树 + 位置"的独立层，此处复用会更充分。
