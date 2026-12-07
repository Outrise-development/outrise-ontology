# 产品管理 Console 页面 Demo

这是独立 UI 分支 `codex/product-composer-ui` 上的第二个试作页面，用于审阅产品目录与档案交互。打开 <http://127.0.0.1:4330/catalog.html>；已有 [NAVI 素材制作 Demo](http://127.0.0.1:4330/studio.html) 保留并可双向导航。

## 启动

在 `apps/product-console` 下运行 `npm run dev:studio`。`npm run build:studio` 同时构建两个入口，`npm run preview:studio` 预览构建。沿用隔离端口 4330、独立缓存与 `dist-studio`，原 Console 入口及后端不受影响。

## 模板映射

固定参考 [zgg-ai-console-templates / 1ad85c8](https://github.com/zarockfat/zgg-ai-console-templates/tree/1ad85c82014cf7d988961bcfe78c72cdc5d65f9e)：

| 模板 | 本页使用的交互结构 |
| --- | --- |
| [16 素材资产库](https://github.com/zarockfat/zgg-ai-console-templates/tree/1ad85c82014cf7d988961bcfe78c72cdc5d65f9e/templates/16-asset-vault) | 搜索、组合筛选、列表／卡片、结果数量、右侧选中项摘要 |
| [10 SKU 矩阵](https://github.com/zarockfat/zgg-ai-console-templates/tree/1ad85c82014cf7d988961bcfe78c72cdc5d65f9e/templates/10-sku-matrix) | 配色选择、SKU 有效字段、继承与专属来源区分 |
| [08 上架流水线](https://github.com/zarockfat/zgg-ai-console-templates/tree/1ad85c82014cf7d988961bcfe78c72cdc5d65f9e/templates/08-listing-pipeline) | 产品与多个平台草稿的关联入口、按平台查看内容和媒体顺序 |

在现有 React、Ant Design 和 Markdown 协议内重新实现布局与交互，没有复制该库源码、字体或模拟发布逻辑。参考仓库采用 MIT；没有新增运行时依赖。

## 功能和数据边界

- 目录包含现有 INUK 的 NAVI、CRUISER、WUUL3，2 个系列、8 个 SKU、17 份素材和 9 份平台草稿。总素材数按文档 ID 去重，各产品素材数包含适用的共享品牌素材，因此产品行数量不能相加作为总数。
- 可按产品名、型号、SKU 编码搜索，组合产品系列和资料状态筛选，切换列表／卡片。空结果不会继续展示上一款产品或错误导出它。
- 桌面选中产品在右侧显示摘要；较窄窗口直接打开产品档案。档案包含产品资料、SKU 差异、卖点策略、素材和平台方案。
- SKU 调用现有 `resolveFields` 派生有效值与来源，原始 `fields` 仍只含该 SKU 自有值；没有复制上游事实。当前差异视图为选中 SKU 的字段来源矩阵，不是多文档批量编辑器。
- 资料待办只来自 `issues` 中明确的 `status: open`，保留 CRUISER 15/16 英寸和 WUUL3 13/14 英寸争议；没有从自由正文猜测任务，也没有自动确认来源。
- 策略展示适用范围，不隐式合并。素材可放大查看，区分原始素材与既有成品。平台草稿显示虚拟店铺和未经官方校验说明；原来源中尚未核实的声明原样保留。
- 产品和 Listing 可下载原始 MD，字节与当前 fixture 一致。这不是完整资料包导出，也不会更新任何工作区。

`catalog/ui.md` 维护应用文案、字段标签、分区和默认产品顺序；`src/catalog/data.js` 动态加载已有 INUK MD 和媒体，纯投影在 `parse.js`。所有业务来源保持原文和稳定 ID，未引入手写业务 JSON。媒体的原始来源与授权范围沿用 [INUK 资料说明](../examples/inuk/README.md)，不把品牌资产当作开源图片。

这是只读界面 Demo，没有新建／编辑／归档、团队权限、实时 API、确认、平台发布或后端写入。刷新恢复初始筛选与视图；它读取仓库 fixture，不能反映原 Console 的实时修改。没有写入原项目 `.local/workspace` 或数据库。

## 验证（2026-12-06）

- 完整 `npm test`：63/63，通过；新增 5 项数据层测试覆盖真实对象数量、继承与覆盖、明确来源争议、组合搜索和素材完整性。
- `npm run build:studio` 和原 `npm run build`：通过。共享依赖包仍有 Vite 大包提示，源图片沿用原分辨率；本轮不处理生产发布的资源优化。
- 浏览器实测：SKU 编码搜索、无结果及禁用导出、争议筛选、系列筛选、列表／卡片切换、产品档案、SKU 配色切换与继承来源、策略中文标签、平台切换、素材大图、原始 MD 下载。
- 浏览器下载的 WUUL3 MD 与原 fixture 的 SHA-256 一致；检查期间无 JavaScript error 日志、无失效图片。
- 桌面布局、1044px 快速查看和 390px 断点检查通过，无整页横向溢出；手机表格在自身容器内水平滚动。临时浏览器尺寸覆盖已恢复。

原分支及其运行中的 Console 保持不变；本分支交付只增加 Demo 与文档，并在素材制作页的“产品工作台”按钮加入返回目录的链接。
