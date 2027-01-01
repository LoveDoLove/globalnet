# Globalnet — Cloudflare 边缘网络探索器

[English](README.md) · **简体中文**

**探索 Cloudflare 边缘节点、了解当前请求的服务节点，直观认识互联网的地理分布。**

面向开发者、网络爱好者与研究人员的独立静态优先网络地图。通过交互式世界地图浏览社区维护的 Cloudflare 节点清单，查看地理信息并导出数据。

[**在线体验**](https://globalnet.loc.cc/) · [探索亚太地区](https://globalnet.loc.cc/?region=Asia+Pacific&selected=KUL) · [流量统计](https://globalnet.loc.cc/stats/) · [JSON API](https://globalnet.loc.cc/api/colos.json) · [文档](docs/README.md)

[![Globalnet 亚太地图与吉隆坡选中节点](docs/media/explorer.webp)](https://globalnet.loc.cc/?region=Asia+Pacific&selected=KUL)

## 为什么选择 Globalnet？

| 功能 | 用途 |
| --- | --- |
| **交互式世界地图** | 搜索、按国家或地区筛选、缩放、平移、适配结果并选择节点。缺失坐标会明确提示，不编造位置。 |
| **位置目录** | 按城市、国家、节点代码和地区查找，查看节点详情与地理邻近位置。 |
| **连接诊断** | 查看当前请求的 Cloudflare 服务节点、访客国家代码、HTTP 协议、TLS 与可用的正值 TCP RTT。 |
| **分享与导出** | 复制筛选视图、下载筛选 CSV，或获取完整 JSON 和 CSV 数据。 |
| **流量统计** | 查看汇总后的有效页面访问记录、地理信息和机器人分类。 |

- **轻量快速：** 静态生成 HTML、原生 CSS 和 JavaScript、零 npm 包依赖、自托管地图。
- **注重隐私：** 应用不使用 Cookie、持久访客标识、第三方运行时地图服务或周期性探测。
- **数据真实：** 数量基于当前校验后的清单；地理坐标不代表机房实际地址、路由远近或实时运行状态。

Globalnet **并非 Cloudflare 官方服务**，也不是可用性监控。官方网络信息与事件请查看 [Cloudflare Network](https://www.cloudflare.com/network/) 和 [Cloudflare Status](https://www.cloudflarestatus.com/)。

## 快速开始

需要 Git、Node.js 22+ 和用于获取数据清单的网络连接。无需安装 npm 依赖。

```sh
git clone https://github.com/LoveDoLove/globalnet.git
cd globalnet
npm run build
npm run check
```

本地 Worker 开发需要 PATH 中的 Wrangler 4+。先初始化**本地** D1 数据库，再启动开发服务器：

```sh
wrangler d1 migrations apply DB --local
npm run dev
```

打开 [http://localhost:8787](http://localhost:8787)。浏览器回归检查及自有或获授权 Cloudflare 环境的安全部署，请参阅[开发与部署](docs/development.md)。

## 文档

| 文档 | 内容 |
| --- | --- |
| [使用指南](docs/usage.md) | 筛选、地图操作、诊断、分享和下载 |
| [API 参考](docs/endpoints.md) | 公开 JSON/CSV、诊断与流量接口 |
| [架构](docs/architecture.md) | 静态优先构建、Workers Assets 与 D1 |
| [数据流程](docs/data-pipeline.md) | 校验、坐标处理和来源署名 |
| [统计与隐私](docs/analytics.md) | 指标、限制与应用存储的数据 |
| [开发与部署](docs/development.md) | 本地配置、检查与部署安全 |
| [中文白皮书](docs/whitepaper.zh-CN.md) | 设计决策与边界 |
| [参与贡献与项目曝光](docs/contributing.md) | 问题反馈、代码贡献与项目可发现性 |

## 数据来源

- 节点清单：[Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list)，构建时获取并校验。
- 地图轮廓：[Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域 1:110m 陆地数据。
- 当前请求元数据：[Cloudflare Workers Request API](https://developers.cloudflare.com/workers/runtime-apis/request/)。

如果 Globalnet 对你有帮助，欢迎为仓库点 Star，或者分享给从事网络相关工作的朋友。
