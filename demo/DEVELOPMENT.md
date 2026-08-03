# demo 项目开发说明

本项目是一个**实时 Markdown 预览工具**：编辑 `plan.md`，浏览器会自动刷新显示渲染后的内容。

## 目录结构

```
demo/
├── index.html    # 前端页面（负责渲染 markdown 与建立 SSE 实时连接）
├── server.mjs    # Node.js 后端（HTTP 静态服务 + /api/md + SSE /events）
├── plan.md       # 被渲染的 Markdown 内容（可自由编辑）
└── DEVELOPMENT.md # 本说明文档
```

## 运行方式

需要已安装 Node.js（>= 14，因为使用了 `node:fs`、`node:path` 等命名空间导入）。

```bash
cd demo
node server.mjs
```

启动后访问：

- 预览页面：http://localhost:3000
- 原始 Markdown API：http://localhost:3000/api/md
- SSE 实时推送：http://localhost:3000/events

## 模块职责

### server.mjs（后端）

- 端口固定为 `3000`（可改 `PORT` 常量）。
- `MIME`：文件类型 → Content-Type 的映射表。
- `/api/md`：读取并返回 `plan.md` 的原始文本。
- `/events`：SSE（Server-Sent Events）端点。浏览器建立连接后加入 `clients` Set；`broadcast()` 会把最新内容推送给所有在线客户端。
- `watch(PLAN_FILE, ...)`：监听 `plan.md` 文件变化，防抖 50ms 后自动广播。
- `serveStatic()`：静态文件服务，支持目录访问 `index.html`，带路径穿越防护（`file.startsWith(ROOT)`）。

### index.html（前端）
- 使用 CDN 引入 `marked` 库解析 markdown。
- 页面右上角有状态指示点（绿点=已连接/实时，灰点=断开/失败）。
- `render(md)`：把 markdown 安全渲染进 `#content`；图片加载失败时自动隐藏。
- `load()`：首次通过 `fetch('/api/md')` 拉取内容。
- `new EventSource('/events')`：订阅实时更新，收到消息后重新渲染。

### plan.md（内容）
纯 Markdown。注意：正文结尾若残留无关文字（如示例中的 `# 修改测试标题`）说明曾有外部修改覆盖，开发时应清理置换。

## 开发约定 / 注意事项

- 保持「后端仅负责文件读写与推送，前端负责渲染」的职责划分，不要在后端拼接 HTML。
- SSE 依赖持续连接，改动 `/events` 或 `clients` 管理逻辑时要保证连接被正确加入/清理（避免内存泄漏）。
- 修改 `serveStatic` 的路径解析时务必保留路径穿越校验，否则存在目录遍历安全风险。
- 前端依赖 CDN 的 `marked`；若需离线可用，应考虑下载到本地并在挂载时做本地回退。
- 文档标题、配色（CSS 变量如 `--accent`）如需定制，统一在 `index.html` 顶部 `<style>` 中修改。

## 验证清单

1. `node server.mjs` 无报错，控制台打印启动信息。
2. 访问 `http://localhost:3000` 能渲染出 `plan.md` 内容。
3. 修改 `plan.md` 保存后，页面自动刷新为新内容，右上角显示「已更新 + 时间」。
4. 打开多个标签页，均可收到同一份更新广播。
5. 访问不存在的路径返回 404，`../` 之类的穿越路径返回 403。