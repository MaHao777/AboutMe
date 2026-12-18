# 马浩 · Ma Hao

基于 Astro、TypeScript 和 Three.js 的个人网站。首页实时渲染黑洞，滚动可切换关于我、科研项目、工程实践、生活随笔和联系我五个章节。点击条目可打开全屏阅读层。

## 本地运行

使用 Node.js 24 安装依赖并启动开发服务。

```powershell
npm ci
npm run dev
```

首页为 `/`，五个章节的地址分别为 `/profile/`、`/research/`、`/internship/`、`/life/` 和 `/contact/`。`/about/` 提供无需 JavaScript 或 WebGL 的阅读版。

## 内容结构

| 栏目 | 内容 |
| --- | --- |
| 基本信息 | 教育信息、获奖信息、语言能力、综合能力 |
| 科研经历 | 波前复原、条纹锁定、微弱目标检测 |
| 实习经历 | 自动配置功能、自动化测试软件、ROS2 通讯节点 |
| 兴趣爱好 | 音乐和钢琴、篮球、写作 |
| 联系方式 | QQ、微信、GitHub、Gmail |

## 检查与构建

```powershell
node --test scripts/cosmos-accretion.test.mjs
npm run lint
npm run check
npm run build
npm run preview
```

构建输出位于 `dist/`。部署时通过 `SITE_URL` 设置站点地址。

## 历史归档

飞船探索版保存在标签 `archive/cosmos-flight-2026-12-18`（`5cc1649`）。原 `/cosmos/` 页面已从构建中移除。更早的主页保存在 `archive/pre-cosmos-2026-10-30`（`b00b5d4`）。
