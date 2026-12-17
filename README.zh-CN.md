# globalnet

[English](README.md) | **简体中文**

一个快速、静态的 Cloudflare 边缘数据中心（colo）目录，托管在 [globalnet.loc.cc](https://globalnet.loc.cc)。

Cloudflare 会用三字母 IATA 代码（如 `SIN`、`HKG`）回答每个请求，标明处理它的边缘节点。本站列出社区数据 [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list) 中的全部 346 个位置，在地图上标出其中有坐标的 310 个，并为每个位置生成独立页面。

## 功能

- **世界地图。** 每个有坐标的 colo 都是内联 SVG 地图上的一个点，点击即可打开它的页面。
- **查找位置。** 按城市、国家或代码筛选表格，并按区域缩小范围。
- **查看你所在的 colo。** 首页向 Worker 询问是哪个 colo 处理了你的请求，显示结果并在地图上高亮它。
- **colo 页面。** 每个 `/c/<CODE>/` 页面列出坐标、最近的 5 个 colo 及公里距离，以及同国的其他 colo。上游没有坐标的 colo 会明确标注，并跳过距离列表。
- **JSON API。** `/api/colos.json` 返回全部 346 个位置的城市、国家、区域以及已知时的坐标。
- **第一方统计。** 页面访问记录保存在 Cloudflare D1 中，并在 `/stats/` 展示。页面不设置 cookie，也不引用外部资源；线上唯一可能出现的外部脚本是 Cloudflare 在区域级别自动注入的 Web Analytics（若在控制台开启）。

## 为什么与众不同

- **静态优先。** 构建脚本写出纯 HTML 文件，Cloudflare 直接从边缘提供，页面请求不运行 Worker 代码。
- **单一数据源。** 每次构建都重新抓取上游 JSON，没有手工维护的列表会与来源产生偏差；上游缺失的字段在构建时归一化。
- **小巧且私密。** 整个站点由一个构建脚本和一个小 Worker 生成并提供。生成的页面不引用任何外部资源，内联 JavaScript 只负责发送信标、筛选表格和渲染统计页。
- **免费额度。** 站点运行在 Cloudflare Workers 免费计划上，统计使用 D1。

## 快速开始

需要 Node.js 22 或更高版本、Wrangler 4 或更高版本，并已登录拥有该域名的 Cloudflare 账号。

	npm run build
	wrangler deploy
	npm run check
	node scripts/check.mjs

`npm run build` 抓取 colo 数据并把站点写入 `dist/`。`wrangler deploy` 上传 Worker 并绑定自定义域名。`npm run check` 对构建产物运行仓库检查。`node scripts/check.mjs` 在无头 Chrome 中打开线上站点并运行 [docs/development.md](docs/development.md) 中列出的端到端检查。

首次部署需要创建 D1 数据库并应用表结构：

	wrangler d1 create globalnet-analytics
	wrangler d1 migrations apply globalnet-analytics --remote

把输出的 `database_id` 填入 `wrangler.jsonc`。完整的环境搭建和本地工作流见 [docs/development.md](docs/development.md)。

## 文档

- [docs/README.md](docs/README.md)：文档索引
- [docs/whitepaper.md](docs/whitepaper.md)：愿景、设计、架构与路线图（另有[简体中文](docs/whitepaper.zh-CN.md)）
- [docs/architecture.md](docs/architecture.md)：组件与请求流程
- [docs/data-pipeline.md](docs/data-pipeline.md)：数据源、字段与生成的页面
- [docs/analytics.md](docs/analytics.md)：访问存储、爬虫过滤与统计查询
- [docs/endpoints.md](docs/endpoints.md)：HTTP API 参考
- [docs/development.md](docs/development.md)：环境搭建、构建、部署、本地开发与检查
- [AGENTS.md](AGENTS.md)：AI 编程代理指南

## 数据来源

colo 数据来自 [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list)。本站与 Cloudflare 无关联。
