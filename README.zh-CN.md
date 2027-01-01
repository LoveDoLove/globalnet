# Globalnet

[English](README.md) | **简体中文**

[**探索 Globalnet →**](https://globalnet.loc.cc)

Globalnet 是独立的 Cloudflare 边缘节点探索工具，以静态页面为主，将社区维护的节点清单转化为可搜索的地理目录、节点详情和当前请求的连接诊断。它不是 Cloudflare 官方服务，也不是实时可用性监控。

## 核心功能

- **地理地图：** 自托管 Natural Earth 陆地轮廓，显示有有效坐标的节点；地区、国家和搜索筛选与地图同步，支持选择、缩放、适配和重置。无坐标节点仍可搜索。
- **位置目录：** 按城市、国家、ISO 代码、IATA 风格的节点代码或地区搜索，支持无障碍控件与分页。可复制筛选链接或导出 CSV，也提供完整 JSON 与 CSV。
- **你的连接：** 显示 Cloudflare 提供的请求服务节点、访客国家代码、HTTP 协议、TLS 版本，以及可用时的客户端 TCP RTT。路由位置不代表访客实际位置，也不保证地理最近节点。
- **节点详情：** 地区、国家、有效坐标及最多五个地理邻近位置，使用大圆距离，不是网络延迟测量。
- **流量：** [/stats/](https://globalnet.loc.cc/stats/) 提供第一方已接受的访问记录、路径和机器人分类统计。没有 Cookie、后台探测、循环网络请求或第三方运行时地图服务。

节点总数与快照日期在构建时从校验后的上游数据计算，不硬编码。官方网络信息参考 [Cloudflare network](https://www.cloudflare.com/network/)，实时服务状态请查看 [Cloudflare Status](https://www.cloudflarestatus.com/)。

## 技术架构

- Node.js 22+，原生 HTML/CSS/JS，无包依赖。
- 生成静态页面及自托管资源，通过 Cloudflare Workers Assets 提供。
- 小型 Worker 保留连接诊断与分析 API。
- 现有 D1 存储已接受的访问记录，无须迁移数据库架构。

## 快速开始

需要 Node.js 22+；本地 Worker 与部署需要 Wrangler 4+。

```sh
npm run build
npm run check
npm run dev
CHROME_PATH=/usr/bin/google-chrome node scripts/check.mjs http://localhost:8787
```

构建后使用 `npm run deploy` 部署到已有且获授权的 Cloudflare Worker。UI 发布无需新建或替换现有 D1 数据库。首次部署与本地测试详见 [docs/development.md](docs/development.md)。

## 数据和文档

- 社区节点清单：[Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list)。
- 地图：[Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域 1:110m 陆地数据。
- [API 参考](docs/endpoints.md)、[数据流程](docs/data-pipeline.md)、[架构](docs/architecture.md)、[统计与隐私](docs/analytics.md)、[开发](docs/development.md)、[中文白皮书](docs/whitepaper.zh-CN.md)。
