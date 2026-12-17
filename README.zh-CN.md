# globalnet

[English](README.md) | **简体中文**

一个快速、纯静态的 Cloudflare 边缘数据中心（colo）目录站：[globalnet.loc.cc](https://globalnet.loc.cc)。

Cloudflare 会用三位字母的 IATA 代码标出处理请求的边缘节点，例如 `SIN`、`HKG`。本站收录社区数据 [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list) 中的全部 346 个节点，把它们画在地图上，并为每个节点生成独立页面。

## 核心功能

- **世界地图。** 每个节点是内联 SVG 地图上的一个圆点，点击圆点即可打开对应页面。
- **查找节点。** 按城市、国家或代码筛选表格，也可按区域缩小范围。
- **查看自己所在的节点。** 首页向 Worker 查询处理当前请求的节点，显示结果并在地图上高亮该点。
- **节点详情页。** 每个 `/c/<CODE>/` 页面给出坐标、距离最近的 5 个节点（单位：公里），以及同一国家的其他节点。
- **JSON API。** `/api/colos.json` 返回全部 346 个节点的城市、国家、区域和坐标。
- **第一方统计。** 页面访问量记录在 Cloudflare D1 中，并在 `/stats/` 展示。站点不使用 Cookie，也不加载第三方脚本。

## 优势

- **静态优先。** 构建脚本直接生成 HTML 文件，页面请求由 Workers 从边缘直接返回，不经过应用逻辑。
- **单一数据源。** 每次构建都从上游拉取 JSON，不存在手工维护、会与来源脱节的列表。
- **小而私密。** 整个站点只由一个构建脚本和一个小型 Worker 组成。页面不加载任何外部脚本，内联 JavaScript 只负责发送信标、筛选表格和渲染统计页面。
- **免费额度。** 站点运行在 Cloudflare Workers 免费套餐上，统计使用 D1。

## 快速上手

需要 Node.js 22 或更高版本、Wrangler 4 或更高版本，并已登录拥有该域名的 Cloudflare 账号。

	npm run build
	wrangler deploy
	node scripts/check.mjs

`npm run build` 拉取节点数据并生成 `dist/` 下的站点文件。`wrangler deploy` 上传 Worker 并绑定自定义域名。`node scripts/check.mjs` 用无头 Chrome 打开线上站点，运行 17 项端到端检查。

首次部署前，先创建 D1 数据库并应用表结构：

	wrangler d1 create globalnet-analytics
	wrangler d1 migrations apply globalnet-analytics --remote

把命令输出的 `database_id` 填入 `wrangler.jsonc`。完整步骤和本地开发流程见 [docs/development.md](docs/development.md)。

## 文档

- [docs/README.md](docs/README.md): 文档索引
- [docs/whitepaper.zh-CN.md](docs/whitepaper.zh-CN.md): 愿景、设计、架构与路线图（英文版：[whitepaper.md](docs/whitepaper.md)）
- [docs/architecture.md](docs/architecture.md): 组件与请求流程
- [docs/data-pipeline.md](docs/data-pipeline.md): 数据来源、字段与生成的页面
- [docs/analytics.md](docs/analytics.md): 访问记录存储、机器人过滤与统计查询
- [docs/endpoints.md](docs/endpoints.md): HTTP API 参考
- [docs/development.md](docs/development.md): 环境搭建、构建、部署、本地开发与检查
- [AGENTS.md](AGENTS.md): AI 编程代理指引

## 数据来源

节点数据来自 [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list)。本站与 Cloudflare 无关联。
