# 《恩人来了！》开发协作

适用于整个仓库。开始前查看 `git status -sb`、[需求与更新日志](docs/炉石主播局-总需求与更新日志.md)和[分支规范](docs/开发与分支管理规范.md)。默认在 `dev` 工作，保留用户未提交的修改。未经明确授权，不合并到 `main`、删除分支、强推或部署生产服务。

## 修改入口

- `src/table.js` 是单机和服务端共用的规则引擎，`src/bots.js` 负责电脑策略。修改计分前先核对规则和需求，检查预览、锁分与电脑估值是否一致。
- `online/server.cjs` 管理房间、座位、观战、同步和静态页面。不要在观战或他人快照中暴露回座凭证、牌堆顺序或「发现」候选。
- `src/online.js` 负责客户端同步，`src/ui.js` 负责牌桌和教程。页面模板在 `src/page.html`。修改输入文件后执行 `node build.cjs`，检查生成的根目录 HTML 差异，不直接编辑生成页。
- 功能变化同步更新需求和日志。规则变化还要更新 `docs/恩人来了-炉石主播局规则书.html` 和打印版 PDF，再重建入口。

## 按影响范围测试

在项目根目录使用 Node.js 22+。表内每个脚本用 `node tests/文件名` 运行。模拟整局使用 `node tests/games.cjs 1500`。

| 范围 | 测试脚本 |
| --- | --- |
| 牌表、计分和模拟 | `tryout.mjs`、`table.cjs`、`games.cjs` |
| 房间、主动托管与同步 | `rooms.cjs`、`autoplay.cjs`、`delta.cjs`、`fast-draw.cjs`、`long-poll.cjs` |
| 首页、邀请与缓存 | `web-cache.cjs` |
| 浏览器联机与回座 | `online.cjs`、`finish.cjs`、`autoplay-browser.cjs`、`kick.cjs`、`reconnect.cjs`、`recovery.cjs`、`spectate.cjs` |
| 浏览器交互与展示 | `browser.cjs`、`render.cjs`、`art.cjs`、`bonds.cjs`、`wheel.cjs`、`share.cjs` |
| 声音与事件反馈 | `audio.cjs`、`music-focus.cjs`、`fx.cjs`、`signals.cjs`、`online-signals.cjs` |

后三组需要可解析的 Playwright 和 Chrome。多数脚本支持 `CHROME_PATH`，`fx.cjs` 使用 Windows 默认 Chrome 路径。完整卡图和分享测试需要本地素材与离线包。报告实际运行、失败和跳过的项目，不把旧版结果当成本次验证。

## 发布前后

1. 核对 `src/page.html`、`online/server.cjs`、`build.cjs`、`online/release.cjs`、`online/install.sh.in`、相关测试和文档的版本。保留历史条目及兼容资源地址。
2. 按[安装说明](docs/恩人来了-子站安装与试玩.md)准备素材，打包后核对 SHA-256 并执行安装包自检。素材、成品和凭据均不得提交。
3. 生产房间仅保存在内存中。确认允许重启后才安装。不要变更其他站点、扩大 sudo 权限或要求用户在聊天中发送密码。
4. 核对服务器本机与公网健康接口、首页版本和媒体加载，更新发布记录。每项改动验证后单独提交，只推送已确认的分支。
