# 雅思领航员 · IELTS Co-Pilot

中文界面的 IELTS 自学工具。可以按主题生成词汇、用间隔重复卡片复习、检查英文语法、练习口语 Part 2，并获取写作 Task 2 的分项反馈和原文对照。AI 估分仅供练习参考。

## 本地运行

使用 Node.js 20.19+（20.x）、22.13+（22.x）或 24+。在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。无需配置即可进入仪表盘和本地复习。开发服务器关闭了热更新，以兼容严格的脚本策略，修改代码后请手动刷新。页面刷新会清空会话密钥和未保存的草稿。

## 选择 AI 连接方式

### 个人使用会话密钥

默认使用直连模式。在页面顶部输入个人 Gemini API Key 并点击“设置会话密钥”。客户端只在内存中保留密钥，可随时清除。仅在自己信任的设备、站点和浏览器上使用。浏览器扩展和开发者工具可能看到请求头。清除密钥不会撤回已经发出的请求。

应用仅向 `https://generativelanguage.googleapis.com` 发送带有 `x-goog-api-key` 的请求。默认模型为 `gemini-2.5-flash`，可在构建时用 `VITE_GEMINI_MODEL` 选择 `gemini-2.5-flash-lite` 或 `gemini-2.5-pro`。具体可用性和额度取决于服务提供方。作文、语法文本和词汇主题会随 AI 请求发送，请勿输入隐私信息。

### 共享部署使用代理

将 `.env.example` 复制为 `.env.local`，填写部署者控制的公开接口路径，然后重启开发服务器或重新构建。

```dotenv
VITE_GEMINI_PROXY_URL=/api/ai
```

- 优先使用同源路径。也可以明确配置单个 HTTPS 域名端点，例如 `https://ai.example.org/api/ai`。客户端与构建流程共用地址校验，只接受受限路径和域名字符。拒绝协议相对地址、用户凭据、查询串、片段、IP 字面量、localhost 和常见内部域名。请求禁止重定向。
- 代理模式隐藏密钥输入框。客户端向配置的唯一端点 POST Gemini REST `generateContent` JSON，包含 `systemInstruction`、`contents` 和 `generationConfig`。代理自行选择模型并附加服务端密钥，返回原始 Gemini JSON，模型文本来自 `candidates[0].content.parts[].text`。失败时保留 HTTP 错误状态。跨源代理需允许部署站点的 CORS 预检和 JSON POST。
- 仓库只提供静态前端。部署者需提供代理服务，固定上游、限制模型和请求体大小、校验来源、鉴权、限流，并避免记录密钥及用户原文。客户端无法验证 DNS 的实际解析地址。请在服务端限制网络出口，禁止由客户端指定上游 URL。
- 所有前端构建配置都是公开信息。**不要把密钥或访问令牌写入任何前端环境变量、配置文件或代理 URL。** 服务端密钥仅放在代理的密钥管理环境中。

## 数据和交互

- 浏览器只将复习计划写入本地存储 `ielts-copilot-review-words`。首次读取时将旧数组或 v1 信封迁移为 `{ schemaVersion: 2, words: [...] }`，保留有效的到期日期并归一化去重。新词次日首次复习。按设备本地日历计算到期日，SM-2 的“不记得、记住了、很简单”对应质量分 1、4、5，遗忘后次日重学。
- 禁用存储、容量不足或数据损坏时页面会提示。遇到损坏记录时停止覆盖，先备份该键再修复。多标签页通过存储事件更新仪表盘计数，建议避免在多个标签页同时修改同一计划。
- 语法、写作和口语笔记只保留在当前页面内存中。切换模块前会确认丢弃草稿或未添加的词表，写作和口语换题前也会确认丢弃草稿，换题失败仍保留原稿。口语支持 1 分钟准备与 2 分钟作答计时，不申请麦克风权限。单词朗读依赖设备 Web Speech API。
- 主题、语法文本、题目和作文上限分别为 100、5000、3000、15000 个字符。加载更多时最多传递最近 100 个词。请求默认 30 秒超时，可主动取消。模型输出须通过运行时校验才显示。

## 验证与部署

```sh
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npm run preview
```

- `npm test` 使用 Vitest、jsdom 和 React Testing Library。依赖安装完成后，测试可全离线运行，网络和语音均有替身，无需真实密钥。覆盖率检查包含应用入口、组件和服务，语句与行均须达到 90%。
- GitHub Actions 在 push 和 pull request 时运行 Node 20、22 矩阵。构建后 `scripts/check-build.mjs` 检查模块入口、本地 JS、Tailwind CSS、图标和 CSP，扫描已知 CDN、常见密钥格式和 CI 测试标记，并离线执行生产入口验证挂载。
- 将 `dist/` 部署到 HTTPS 站点根路径。字体使用本机系统字体。直连时 CSP 仅允许连接同源和 Gemini 官方源。同源代理仅允许同源连接，跨源代理仅允许同源和配置的代理源。部署时可同步配置 CSP 响应头，并补充 `frame-ancestors 'none'`、`X-Content-Type-Options: nosniff` 和 `Referrer-Policy: no-referrer`。不要在公共网络暴露开发服务器。
