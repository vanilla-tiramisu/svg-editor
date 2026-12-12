# SVG 文件标记与大纲（Lab1 Phase 2）

Explorer 给 `.svg` 文件显示 `[]`。打开 SVG 文本后，原生 **Outline（大纲）** 展示元素层级，有 `id` 时显示 `标签名#id`，其余节点显示标签名。点击节点可以定位源码。编辑后大纲自动更新，XML 不完整时暂时清空。

## 目录结构

```text
vscode-extension/
├── .vscode/
│   ├── launch.json                # F5「Run Extension」调试配置
│   └── tasks.json                 # 启动前自动 npm run compile
├── package.json                   # 扩展清单、激活事件和入口
├── tsconfig.json
├── src/
│   ├── extension.ts               # activate() 注册两个 provider
│   ├── badge/                     # 文件标记
│   ├── test/                      # VS Code 扩展宿主测试
│   └── outline/
│       ├── OutlineNode.ts         # 纯数据结构（范围、名称、子节点）
│       ├── SvgOutlineParser.ts    # 纯解析逻辑：SVG 文本 → OutlineNode 树
│       └── SvgOutlineProvider.ts  # 适配层：OutlineNode → vscode.DocumentSymbol
├── tests/
│   └── SvgOutlineParser.test.cjs  # 4 个验收场景的自动化测试
├── examples/
│   ├── demo.svg、shapes.svg       # 两个演示 SVG
│   └── notes.txt、folder.svg/     # 文件类型检查的反例
└── screenshots/                   # 文件标记、大纲及联合验收截图
```

`SvgOutlineParser` 可以在普通 Node 环境独立测试。`SvgOutlineProvider` 将解析结果转换为 VS Code 的 `DocumentSymbol`。[A.3 设计分析](../doc/README.md#五phase-2-a3-vs-code-扩展分析与提交)

## 安装与启动

```bash
cd vscode-extension
npm ci
npm run compile        # 编译到 out/，检查是否有类型错误
```

在 VSCode 中打开本扩展目录（**必须打开 `vscode-extension/` 而不是仓库根目录**，否则找不到 `.vscode/launch.json`），按 `F5` 选择「Run Extension」启动「扩展开发宿主」；首次运行需允许信任工作区。`preLaunchTask` 会自动执行一次编译。

开发宿主窗口会自动打开 `examples/`。此时 Explorer 中 `demo.svg`、`shapes.svg` 都有 `[]`，普通文本文件和名为 `folder.svg` 的目录均没有标记。如果隐藏了 Badge，请启用 **Explorer: Decorations Badges**。接着以文本方式打开 `demo.svg`，展开 Explorer 底部的 **Outline**，点击 `rect#start` 定位到第 4 行。

> 注意：请勿在开发宿主里 `Open Folder` 打开 `vscode-extension/` 本身——该目录已在主窗口打开，VSCode 的窗口复用机制会把焦点切回主窗口，宿主窗口仍是空白。若确实需要完整工程树，改为打开 `examples/` 这类未被占用的路径，或用 `File > Open File…` 直接打开单个 SVG。
>
> 另：`launch.json` 带 `--disable-extensions`，开发宿主中其他扩展不启用，确保大纲与文件标记只由本扩展产生，不受第三方 XML / SVG 扩展干扰。

> 说明：VSCode 内置的 XML 语言支持只提供着色 / 折叠，**不提供大纲符号**，因此 `.svg` 的 Outline 仅由本扩展填充。若本机另装了第三方 XML 扩展（如 `redhat.vscode-xml`），它的大纲会与本扩展的结果合并显示。

## 验收截图

| 截图 | 验收效果 |
|---|---|
| [文件标记](screenshots/svg-badge.png) | 打开 SVG 编辑器前，只有两个 SVG 文件有 `[]` |
| [Badge 和 Outline 同屏](screenshots/badge-and-outline.png) | 两个功能在同一个宿主运行，点击 `rect#start` 定位到第 4 行 |
| [大纲层级](screenshots/outline-tree.png)、[点击定位](screenshots/locate-on-click.png) | `svg` → `g#flow` → `rect#start`，选区落在 `rect` 标签名上 |
| [编辑刷新](screenshots/edit-refresh.png)、[不完整 XML](screenshots/broken-xml.png) | 修改源码后大纲更新，XML 不完整时大纲清空 |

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

在 `vscode-extension/` 目录编译后，以下 PowerShell 命令可启动独立的扩展宿主测试。测试覆盖实际文件系统上的 Badge 判断、文件内容保持一致，以及已注册大纲的层级、源码范围、编辑刷新和不完整 XML。

```powershell
npm.cmd run compile
$testProfile = Join-Path $env:TEMP ("svg-extension-test-" + [guid]::NewGuid())
code --user-data-dir="$testProfile" --disable-extensions --disable-workspace-trust --extensionDevelopmentPath="$PWD" --extensionTestsPath="$PWD/out/test/extensionHost.js" "$PWD/examples"
```

## 实现要点

- **解析位置来源**：使用仓库已依赖的 `saxes` 流式解析器。实测其 `opentagstart` 事件的 `line`/`column` 停在标签名结束符之后一位，据此反推标签名 `[start, end)`；`closetag` 停在 `>` 之后，作为元素 range 终点。行列均为 0 基，与 VSCode `Position` 一致。
- **点击定位**：`DocumentSymbol.range` 覆盖整个元素，`selectionRange` 覆盖标签名；VSCode 依据 `selectionRange` 定位。
- **编辑自动更新**：`DocumentSymbolProvider` 由 VSCode 在文档变化时自动重新调用，`provideDocumentSymbols` 每次基于当前文本重新解析，无需手动监听变更。
- **容错**：`saxes` 在 XML 不完整时触发 `error` 事件而非抛异常；解析器捕获后置空大纲。未闭合元素残留于栈时同样返回空树，扩展不会崩溃。
